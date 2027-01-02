<template>
  <AppPage :class="{ 'is-mobile-island': isMobile }">
    <div class="island-root">
      <n-card :bordered="false" class="island-card">
        <template #header>
          <n-space align="center" size="small" wrap class="island-head-tags">
            <span class="island-title">🏝️ 化学小岛</span>
            <n-tag size="small" type="success">
              已通关 {{ aggregate.cleared }} 关
            </n-tag>
            <n-tag size="small" type="warning">
              小岛积分 {{ aggregate.score }}
            </n-tag>
            <n-tag size="small" type="info">
              排名 {{ myRank || '未上榜' }}
            </n-tag>
            <n-tag size="small" class="island-tag-secondary">
              总积分 {{ points }}
            </n-tag>
            <n-tag size="small" type="warning">
              ✦ 星尘 {{ build.dust }}
            </n-tag>
            <n-tag size="small" type="info" class="island-tag-secondary">
              🏛️ 基地 Lv.{{ build.base_level }}
            </n-tag>
            <n-tag size="small" type="warning" class="island-tag-secondary">
              ⭐ 星级 {{ totalStars }} / 54
            </n-tag>
          </n-space>
        </template>
        <template #header-extra>
          <n-space align="center" size="small" wrap class="island-head-actions">
            <n-tag v-if="checkin.streak" size="small" type="warning">
              🔥 连续 {{ checkin.streak }} 天
            </n-tag>
            <n-tag v-if="daily.streak" size="small" type="info">
              ⚡ 试炼连胜 {{ daily.streak }} 天
            </n-tag>
            <n-button size="small" quaternary class="quest-top-btn" title="查看今日委托与成长手册" @click="scrollToQuests">
              📋 委托<n-tag v-if="questBadge > 0" size="tiny" type="error" class="quest-top-badge" style="margin-left:4px">
                {{ questBadge }}
              </n-tag>
            </n-button>
            <n-button size="small" quaternary :aria-pressed="soundOn" :title="soundOn ? '关闭音效' : '开启音效'" @click="toggleSound">
              {{ soundOn ? '🔊 音效' : '🔇 静音' }}
            </n-button>
            <n-button
              type="primary" size="small"
              :disabled="checkin.checked_today" :loading="checkingIn"
              @click="doCheckin"
            >
              {{ checkin.checked_today ? '今日已打卡' : `每日打卡 +${checkin.points_per_checkin}` }}
            </n-button>
          </n-space>
        </template>

        <div v-if="visiting" class="visit-banner">
          <div class="visit-info">
            <b>🏝️ 正在参观 {{ visiting.owner.name }} 的小岛</b>
            <span class="visit-stats">
              ✨ 魅力值 {{ visiting.stats.prosperity }} · ⭐ {{ visiting.stats.star_total }} 星 · 🏗️ 总等级 {{ visiting.build.total_level }} · 🐉 讨伐 {{ visiting.stats.boss_kills }} 次 · 🃏 卡牌 {{ visiting.stats.cards_owned }} / 36
            </span>
            <span class="visit-showcase">
              出战元素：
              <template v-if="visiting.squad_showcase && visiting.squad_showcase.length">
                <b v-for="c in visiting.squad_showcase" :key="c.no" class="visit-card-chip">{{ c.symbol }} {{ c.name }} Lv.{{ c.level }}</b>
              </template>
              <span v-else class="muted">岛主还未编队</span>
            </span>
          </div>
          <n-space align="center" size="small" wrap>
            <n-button size="small" type="warning" class="visit-bless-btn" :disabled="visiting.blessed_by_me || visitBusy" :loading="visitBusy" @click="blessHost">
              {{ visiting.blessed_by_me ? '今日已送祝福' : '💝 送祝福' }}
            </n-button>
            <n-button size="small" class="visit-leave-btn" @click="leaveVisit">
              🏠 返回我的小岛
            </n-button>
          </n-space>
        </div>
        <div class="island-map-scroll">
          <div class="island-scene-shell">
            <IslandScene
              :nodes="displayNodes"
              :buildings="displayBuildings"
              :base-level="displayBaseLevel"
              :selected-key="selectedKey"
              :gift-available="visiting ? false : build.gift_available"
              :night="isNight"
              :boss-available="!visiting && bossAvailable"
              :boss-color="bossColor"
              :boss-name="bossName"
              :squad="displaySquad"
              @select="selectNode"
              @gift="collectGift"
              @base="scrollToBuild"
              @boss="startBoss"
              @cards="scrollToCards"
            />
          </div>
        </div>
        <div v-if="isMobile && selected" class="mobile-level-bar">
          <div class="mlb-site">
            <span class="mlb-icon" :style="{ background: `${selected.color}22`, borderColor: selected.color }">{{ selected.icon }}</span>
            <div class="mlb-text">
              <b>{{ selected.name }}</b>
              <small>{{ visiting ? '参观模式 · 返回后可挑战' : (selected.unlocked ? '选一关直接开战' : '先完成上一站任意一关') }}</small>
            </div>
          </div>
          <div class="mlb-levels">
            <button
              v-for="lv in selected.levels" :key="lv.level" type="button" class="mlb-btn"
              :class="{ cleared: lv.status === 'cleared' }"
              :disabled="!selected.unlocked || !!visiting || startingKey === `${selected.key}:${lv.level}`"
              @click="startLevel(lv.level)"
            >
              <span>{{ levelName(lv.level) }}</span>
              <small>{{ lv.status === 'cleared' ? `${'★'.repeat(lv.stars || 0) || '已通关'}` : '挑战' }}</small>
            </button>
          </div>
        </div>
        <div class="island-map-hint">
          {{ isMobile ? '👆 拖动旋转 · 双指缩放 · 点站点或下方标签选站' : '← 左右滑动查看全岛 →' }}
        </div>
        <div class="island-legend">
          <span>✦ 星尘 <b>{{ build.dust }}</b></span>
          <span>🏛️ 研究基地 Lv.{{ build.base_level }} · 星尘产出 +{{ build.bonus_percent }}%</span>
          <span v-if="build.dust_bonus_percent">🃏⚗️ 卡牌与工坊加成 +{{ build.dust_bonus_percent }}%</span>
          <span>⭐ 关卡星级 {{ totalStars }} / 54</span>
          <span>🏗️ 岛屿总等级 {{ build.total_level }}</span>
          <span v-if="visiting">👀 参观模式 · 点击上方按钮返回自己的小岛</span>
          <template v-else>
            <span v-if="!build.gift_available">🌙 今日漂流瓶已拾取</span>
            <span v-else>🍾 海面有只漂流瓶，快去捡</span>
            <span v-if="bossName">🐉 今日领主：{{ bossName }} · {{ bossCleared ? '已讨伐 ✅' : '盘踞海面，点击漩涡讨伐' }}</span>
          </template>
        </div>
        <div v-if="!visiting && activeRuns.length" class="resume-strip" data-testid="resume-strip">
          <div class="resume-head">
            <span class="resume-title">▶️ 继续冒险 · 未完成的战局（{{ activeRuns.length }}）</span>
            <span class="muted resume-hint">战局自动保存在云端，中途退出也不会丢题</span>
          </div>
          <div class="resume-list">
            <div v-for="run in activeRuns" :key="run.session" class="resume-card" :data-mode="run.mode" :data-session="run.session">
              <button type="button" class="resume-go" :disabled="resumeBusy" @click="resumeRun(run)">
                <span class="resume-name">{{ run.title }}</span>
                <span class="resume-meta">{{ run.progress_text }}<template v-if="!run.game_over"> · 剩 {{ run.state.hearts_left }} ❤️</template></span>
              </button>
              <n-popconfirm positive-text="放弃" negative-text="取消" @positive-click="abandonRun(run)">
                <template #trigger>
                  <button type="button" class="resume-drop" title="放弃这局未完成战局" aria-label="放弃未完成战局">
                    ×
                  </button>
                </template>
                放弃「{{ run.title }}」这局进度？（不影响已结算的关卡星级与奖励）
              </n-popconfirm>
            </div>
          </div>
        </div>
      </n-card>

      <!-- 元素图鉴战队 + 元素领主 -->
      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16" class="island-cards-grid">
        <n-gi>
          <IslandElementCards
            ref="cardsRef"
            :dust="build.dust"
            :nodes="nodes"
            @open-summon="summonShow = true"
            @dust-change="onDustChange"
            @squad-updated="onSquadUpdated"
          />
        </n-gi>
        <n-gi>
          <IslandBossPanel ref="bossRef" @fight="startBoss" @status="onBossStatus" />
        </n-gi>
      </n-grid>

      <!-- 炼金工坊 -->
      <IslandAlchemy :dust="build.dust" @dust-change="onDustChange" @discovered="onAlchemyDiscovered" @mixed="onAlchemyMixed" />

      <!-- 第 11 轮：元素秘境 · 3D 晶洞共鸣（新玩法） -->
      <IslandRealm :sound-on="soundOn" @dust-change="onDustChange" />

      <!-- 每日委托与成长手册（第 10 轮） -->
      <IslandQuestsPanel ref="questsRef" :initial="questsInitial" @change="onQuestChange" @cta="onGuideCta" />

      <n-grid :cols="1" :x-gap="16" :y-gap="16" class="island-build-grid">
        <n-gi>
          <n-card id="island-build-card" title="🏗️ 岛屿建设" :bordered="false">
            <template #header-extra>
              <n-tag size="small" type="warning">
                ✦ {{ build.dust }}
              </n-tag>
            </template>
            <div class="build-base">
              <div>
                <b>🏛️ 研究基地 Lv.{{ build.base_level }} / {{ build.base_max_level }}</b>
                <div class="muted">
                  每升一级全岛星尘产出 +10%（当前 +{{ build.bonus_percent }}%）
                </div>
              </div>
              <n-button
                size="small" type="primary"
                :disabled="!build.base_next_cost || build.dust < build.base_next_cost"
                :loading="buildBusy === 'base'"
                @click="upgradeBase"
              >
                {{ build.base_next_cost ? `升级 · 需 ${build.base_next_cost} ✦` : '已满级' }}
              </n-button>
            </div>
            <div v-for="node in nodes" :key="node.key" class="build-row-item">
              <div class="build-meta">
                <span class="build-icon">{{ node.icon }}</span>
                <div>
                  <b>
                    {{ node.name }}
                    <template v-if="build.buildings[node.key]?.built">Lv.{{ build.buildings[node.key].level }}</template>
                  </b>
                  <div class="muted">
                    <template v-if="!build.buildings[node.key]?.built">
                      尚未建成 · 首次通关本站任意一关自动建成（+10 ✦）
                    </template>
                    <template v-else>
                      产出 {{ build.buildings[node.key].rate }} ✦/时 · 待收 {{ build.buildings[node.key].pending }} ✦（最多累计 {{ build.buildings[node.key].cap }}）
                    </template>
                  </div>
                </div>
              </div>
              <n-space size="small" align="center" :wrap="false">
                <n-button
                  size="tiny" type="success"
                  :disabled="!build.buildings[node.key]?.pending"
                  :loading="buildBusy === `harvest:${node.key}`"
                  @click="harvest(node)"
                >
                  收取 {{ build.buildings[node.key]?.pending || 0 }}
                </n-button>
                <n-button
                  size="tiny"
                  :disabled="!build.buildings[node.key]?.built || !build.buildings[node.key]?.next_cost || build.dust < (build.buildings[node.key]?.next_cost || 0)"
                  :loading="buildBusy === `upgrade:${node.key}`"
                  @click="upgradeBuilding(node)"
                >
                  {{ build.buildings[node.key]?.built ? (build.buildings[node.key]?.next_cost ? `升级 · ${build.buildings[node.key].next_cost} ✦` : '已满级') : '未建成' }}
                </n-button>
              </n-space>
            </div>
          </n-card>
        </n-gi>
      </n-grid>

      <n-card :bordered="false" class="daily-card">
        <n-space align="center" justify="space-between" wrap class="quick-row">
          <div>
            <div class="selected-name">
              ⚡ 每日岛主试炼 · 跨站 5 题
            </div>
            <div class="muted">
              <template v-if="daily.record">
                今日最佳 {{ daily.record.best_score }} 分 · 已挑战 {{ daily.record.attempts }} 次 · 连续达标 {{ daily.streak }} 天
              </template>
              <template v-else>
                每天一套全服同题（服务端题库判题），达标 60 分可得 +{{ daily.points_per_clear }} 积分 + 15 ✦ 星尘 + 5 ✨ 精华
              </template>
            </div>
          </div>
          <n-space align="center" size="small" class="daily-actions">
            <n-tag v-if="daily.record && daily.record.points_awarded" size="small" type="success">
              ✅ 今日已达标
            </n-tag>
            <n-button size="small" @click="openDailyBoard">
              🏆 试炼榜
            </n-button>
            <n-button type="warning" size="small" class="daily-start-btn" :loading="dailyLoading" @click="startDaily">
              {{ daily.record ? '再冲一次' : '开始试炼' }}
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <n-card :bordered="false" class="tower-card">
        <n-space align="center" justify="space-between" wrap class="quick-row">
          <div>
            <div class="selected-name">
              🗼 题塔挑战 · 20 层递进
            </div>
            <div class="muted">
              全岛化学题库混编 20 题，难度越爬越高；每答对 1 题登 1 层，爱心用完即止。层数×10 + 连对×5 + 剩余爱心×10 计入塔榜，首次突破 10 层 +15✦、登顶 20 层 +25✦；每日登至 10 层再领 +10✦ +2✨ 登塔礼！
            </div>
          </div>
          <n-space align="center" size="small" class="daily-actions">
            <n-tag v-if="tower.best_floor" size="small" type="success">
              🗼 最佳 {{ tower.best_floor }} 层
            </n-tag>
            <n-tag v-if="tower.runs" size="small" type="info">
              已挑战 {{ tower.runs }} 次
            </n-tag>
            <n-button size="small" @click="openTowerBoard">
              🏆 题塔榜
            </n-button>
            <n-button type="error" size="small" class="daily-start-btn" :loading="startingKey === 'tower'" @click="startTower">
              开始登塔
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <n-card :bordered="false" class="wrong-card">
        <n-space align="center" justify="space-between" wrap class="quick-row">
          <div>
            <div class="selected-name">
              📕 错题重练 · 云端同步错题本
            </div>
            <div class="muted">
              <template v-if="wrongList.length">
                答错的题会自动收进这里并同步到账号，换设备也能继续练；重练答对后自动移出 · 待复习 {{ wrongList.length }} 题
              </template>
              <template v-else>
                答错的题会自动收进这里并同步到账号，重练答对后自动移出；当前没有待复习错题
              </template>
            </div>
            <div v-if="wrongSyncState === 'syncing' || wrongSyncState === 'offline'" class="wrong-sync-tip">
              {{ wrongSyncState === 'syncing' ? '正在同步错题本…' : '暂未连上云端，错题已保存在本机' }}
            </div>
          </div>
          <n-space align="center" size="small" class="wrong-actions">
            <n-popconfirm v-if="wrongList.length" positive-text="清空" negative-text="取消" @positive-click="clearWrongList">
              <template #trigger>
                <n-button size="tiny" quaternary>
                  清空
                </n-button>
              </template>
              确认清空全部 {{ wrongList.length }} 道错题？本机和云端会一起清空。
            </n-popconfirm>
            <n-button type="info" size="small" :disabled="!wrongList.length" @click="startReview">
              开始重练
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16" class="island-levels-grid">
        <n-gi>
          <n-card title="关卡挑战" :bordered="false">
            <template #header-extra>
              <n-button v-if="recommendation" size="small" type="warning" ghost @click="openRecommendation">
                今日推荐：{{ recommendation.node_name }} · 第 {{ recommendation.level }} 关
              </n-button>
            </template>
            <template v-if="selected">
              <n-space align="center" size="small" style="margin-bottom:12px">
                <span class="selected-icon" :style="{ background: `${selected.color}22`, borderColor: selected.color }">{{ selected.icon }}</span>
                <div>
                  <div class="selected-name">
                    {{ selected.name }}
                  </div>
                  <div class="muted">
                    {{ selected.desc }}
                  </div>
                </div>
              </n-space>
              <n-alert v-if="NODE_TIPS[selected.key]" type="info" :show-icon="false" style="margin-bottom:12px">
                📖 {{ NODE_TIPS[selected.key] }}
              </n-alert>
              <n-alert v-if="!selected.unlocked" type="warning" :show-icon="false" style="margin-bottom:12px">
                先完成上一站至少一个关卡，才能登上这一站。
              </n-alert>
              <n-space vertical>
                <div v-for="lv in selected.levels" :key="lv.level" class="level-row" :data-level="lv.level">
                  <div>
                    <b>{{ levelName(lv.level) }}</b>
                    <div class="muted">
                      <template v-if="lv.status === 'cleared'">
                        已通关 · 最好 {{ lv.best_score }} 分<template v-if="lv.stars >= 3">
                          · 已满星 ⭐
                        </template><template v-else>
                          · 再升 1 星得 +5 ✦ +3 ✨
                        </template>
                      </template>
                      <template v-else-if="lv.attempts">
                        已尝试 {{ lv.attempts }} 次 · 最好 {{ lv.best_score }} 分
                      </template>
                      <template v-else-if="lv.status === 'playing'">
                        练习中 · 最好 {{ lv.best_score }} 分
                      </template>
                      <template v-else>
                        尚未挑战
                      </template>
                    </div>
                  </div>
                  <n-space align="center">
                    <span v-if="lv.status === 'cleared'" class="level-stars">{{ '★'.repeat(lv.stars || 0) }}{{ '☆'.repeat(3 - (lv.stars || 0)) }}</span>
                    <n-tag v-if="lv.status === 'cleared'" size="small" type="success">
                      已通关
                    </n-tag>
                    <n-button
                      size="small" :disabled="!selected.unlocked"
                      :loading="startingKey === `${selected.key}:${lv.level}`"
                      @click="startLevel(lv.level)"
                    >
                      {{ lv.status === 'cleared' ? (lv.stars >= 3 ? '再挑战' : `冲 ${Math.min(3, (lv.stars || 0) + 1)}★`) : '挑战' }}
                    </n-button>
                  </n-space>
                </div>
              </n-space>
              <div class="muted level-note">
                每关 5 题 · 答对 3 / 4 / 5 题 = 1★ / 2★ / 3★ · 首通 +10✦ +5✨ · 每升 1 星再 +5✦ +3✨ · 通关解锁下一站
              </div>
            </template>
            <n-empty v-else description="点击上方小岛上的站点" />
          </n-card>
        </n-gi>

        <n-gi>
          <n-card title="小岛榜单" :bordered="false" class="island-board-card">
            <template #header-extra>
              <n-space align="center" size="small">
                <n-radio-group v-model:value="boardRange" size="small" @update:value="loadBoard">
                  <n-radio-button value="all">
                    总榜
                  </n-radio-button>
                  <n-radio-button value="week">
                    本周
                  </n-radio-button>
                </n-radio-group>
                <n-button size="small" class="visit-entry-btn" @click="openVisitCandidates">
                  🏝️ 去串门
                </n-button>
                <n-button size="small" :loading="loading" @click="load">
                  刷新
                </n-button>
              </n-space>
            </template>
            <n-spin :show="boardLoading">
              <n-list v-if="leaderboard.length" size="small">
                <n-list-item v-for="(row, i) in leaderboard" :key="row.user_id">
                  <n-space align="center" style="width:100%">
                    <span class="rank" :class="`rank-${i + 1}`">{{ i + 1 }}</span>
                    <n-avatar round :size="26" :src="row.avatar">
                      {{ (row.name || 'U').slice(0, 1) }}
                    </n-avatar>
                    <span class="board-name">{{ row.name }}</span>
                    <span class="board-meta">通关 {{ row.cleared }} · {{ row.score }} 分 · 打卡 {{ row.checkins }}</span>
                    <n-button size="tiny" quaternary class="visit-row-btn" @click="visitIsland(row.user_id)">
                      拜访
                    </n-button>
                  </n-space>
                </n-list-item>
              </n-list>
              <n-empty v-else :description="boardRange === 'week' ? '本周还没有人上榜，来当第一个岛主' : '还没有人上榜，来当第一个岛主'" />
            </n-spin>
            <div class="muted" style="margin-top:10px">
              <template v-if="boardRange === 'week'">
                本周榜只统计近 7 天内的通关与打卡：{{ boardRank ? `我的本周排名第 ${boardRank} 名` : '我本周还未上榜' }}。
              </template>
              <template v-else>
                排名先按通关关卡数，再按最好成绩，最后按打卡次数：{{ myRank ? `我的总榜排名第 ${myRank} 名` : '我暂未上榜' }}。
              </template>
            </div>
          </n-card>
        </n-gi>
      </n-grid>

      <n-card :bordered="false" title="小岛成就" class="island-achievements-card">
        <template #header-extra>
          <n-tag size="small" type="success">
            已获得 {{ achievements.earned }} / {{ achievements.total }}
          </n-tag>
        </template>
        <n-grid :cols="isMobile ? 2 : 4" :x-gap="12" :y-gap="12">
          <n-gi v-for="item in achievements.items" :key="item.key">
            <div class="achievement" :class="{ done: item.done }">
              <span class="ach-icon">{{ item.icon }}</span>
              <div class="ach-main">
                <b>{{ item.name }}</b>
                <div class="muted">
                  {{ item.desc }}
                </div>
              </div>
            </div>
          </n-gi>
        </n-grid>
        <n-divider />
        <div class="muted" style="margin-bottom:8px">
          近 14 天打卡
        </div>
        <div class="checkin-strip">
          <div v-for="d in checkinDays" :key="d.date" class="checkin-day" :class="{ checked: d.checked, today: d.is_today }">
            <span class="cd-label">{{ d.label }}</span>
            <span class="cd-dot">{{ d.checked ? '✓' : '·' }}</span>
            <span class="cd-week">{{ d.weekday }}</span>
          </div>
        </div>
      </n-card>
    </div>

    <!-- 答题弹窗 -->
    <n-modal v-model:show="quiz.show" preset="card" class="island-quiz-modal" :title="quiz.title" style="width:min(640px,94vw)" :mask-closable="false" @update:show="onQuizModalShow">
      <template #header-extra>
        <n-button v-if="!quiz.done && quiz.session" size="tiny" quaternary class="quiz-park-btn" title="保留进度并暂时返回小岛" @click="parkQuiz">
          💾 暂存退出
        </n-button>
      </template>
      <template v-if="!quiz.done">
        <n-space align="center" justify="space-between" style="margin-bottom:12px" wrap>
          <n-tag size="small" type="info">
            第 {{ quiz.index + 1 }} / {{ quiz.questions.length }} 题
          </n-tag>
          <n-tag v-if="quiz.kind === 'tower'" size="small" type="error">
            🗼 已登 {{ quiz.correctCount }} / {{ quiz.questions.length }} 层
          </n-tag>
          <n-space size="small" align="center" wrap>
            <span class="hearts" :aria-label="`剩余爱心 ${quiz.hearts} / ${quiz.maxHearts}`">{{ '❤️'.repeat(quiz.hearts) }}{{ '🤍'.repeat(Math.max(0, quiz.maxHearts - quiz.hearts)) }}</span>
            <n-tag v-if="quiz.combo >= 2" size="small" type="warning">
              连对 x{{ quiz.combo }}
            </n-tag>
            <n-tag v-if="quiz.shieldOn" size="small" type="success">
              🛡️ 护心盾生效中
            </n-tag>
            <n-tag v-else-if="quiz.shield > 0" size="small" type="info">
              🛡️ 护心盾 ×{{ quiz.shield }}
            </n-tag>
            <span class="muted">答对 {{ quiz.correctCount }} 题</span>
          </n-space>
        </n-space>
        <div v-if="quiz.kind === 'boss'" class="boss-hud">
          <div v-if="!bossArenaFallback" class="boss-arena-wrap">
            <IslandBossArena3D
              v-show="!arenaCollapsed"
              :key="quiz.session || 'boss-arena'"
              ref="bossArenaRef"
              :boss-id="quiz.bossId"
              :boss-name="quiz.bossName"
              :boss-color="quiz.bossColor"
              :phase="quiz.bossPhase"
              :armor-left="quiz.armorLeft"
              :armor-max="quiz.armorMax"
              :squad="mySquad"
              :skill-effect="currentBossSkill ? currentBossSkill.effect : ''"
              :round-key="`${quiz.index}:${currentQuestion?.question_id || ''}:${currentQuestion?.content || ''}`"
              :shield-on="quiz.shieldOn"
              @fallback="bossArenaFallback = true"
            />
            <button
              type="button"
              class="arena-toggle-btn"
              :aria-expanded="!arenaCollapsed"
              @click="arenaCollapsed = !arenaCollapsed"
            >
              {{ arenaCollapsed ? '🕶️ 展开 3D 战场' : '▾ 收起 3D 战场' }}
            </button>
          </div>
          <div class="boss-hud-head">
            <BossAvatar :boss-id="quiz.bossId" :color="quiz.bossColor" :phase="quiz.bossPhase" :size="76" />
            <div class="boss-hud-meta">
              <div class="boss-hud-name">
                <b>🐉 {{ quiz.bossName }}</b>
                <n-tag v-if="quiz.bossPractice" size="tiny" type="warning">
                  切磋模式
                </n-tag>
                <n-tag v-if="quiz.bossDefeated" size="tiny" type="success">
                  已讨伐 🎉
                </n-tag>
                <n-tag v-else-if="quiz.bossPhase === 2" size="tiny" type="error">
                  🔥 狂暴阶段
                </n-tag>
                <n-tag v-else size="tiny" type="info">
                  领主战
                </n-tag>
                <span class="boss-hud-hp-text">{{ quiz.bossHp }} / {{ quiz.bossMaxHp }}</span>
              </div>
              <div class="boss-hud-hp-track" :data-hp="quiz.bossHp">
                <div class="boss-hud-hp-fill" :style="{ width: `${bossHudPercent}%`, background: `linear-gradient(90deg, ${quiz.bossColor || '#22d3ee'}, #fde68a)` }" />
                <span v-for="pop in damagePops" :key="pop.id" class="damage-pop">-{{ pop.amount }}</span>
              </div>
              <div v-if="quiz.armorLeft > 0" class="armor-bar-wrap" data-testid="boss-armor">
                <span class="armor-label">🛡️ 元素护甲 {{ quiz.armorLeft }} / {{ quiz.armorMax }}</span>
                <div class="armor-bar-track">
                  <div class="armor-bar-fill" :style="{ width: `${armorBarPercent}%` }" />
                </div>
              </div>
            </div>
          </div>
          <div v-if="!quiz.answered && !quiz.bossDefeated" class="speed-bar-wrap">
            <span class="speed-label">⚡ 速度加成 {{ speedBonusNow }}% · 20 秒内作答伤害更高</span>
            <div class="speed-bar">
              <div class="speed-fill" :style="{ width: `${speedBarPercent}%` }" />
            </div>
          </div>
        </div>
        <div v-if="quiz.kind === 'boss' && currentBossSkill && !quiz.bossDefeated" class="boss-skill-banner" :data-effect="currentBossSkill.effect">
          <b>⚠️ 领主技能 · {{ currentBossSkill.badge }}</b>
          <span>{{ currentBossSkill.desc }}</span>
        </div>
        <div v-if="quiz.session && quiz.kind !== 'review'" class="energy-panel" data-testid="energy-panel">
          <div class="energy-head">
            <span class="energy-title">⚡ 元素能量 <b class="energy-num">{{ quiz.energy }} / {{ quiz.maxEnergy }}</b></span>
            <span class="energy-orbs" aria-hidden="true">
              <i v-for="n in quiz.maxEnergy" :key="n" class="energy-orb" :class="{ active: n <= quiz.energy }" />
            </span>
            <span class="muted energy-tip">答对 +1⚡ · 战技不耗道具次数</span>
          </div>
          <div class="skill-btns">
            <n-button
              v-for="sk in availableSkills" :key="sk.key" size="tiny" class="skill-btn"
              :data-skill="sk.key" :type="canCastSkill(sk) ? 'warning' : 'default'" ghost
              :disabled="!canCastSkill(sk)" :loading="skillBusy === sk.key"
              :title="sk.desc" @click="useSkill(sk.key)"
            >
              {{ sk.icon }} {{ sk.name }}（{{ sk.cost }}⚡）
            </n-button>
          </div>
        </div>
        <div v-if="quiz.kind !== 'boss' && passHint" class="pass-hint">
          {{ passHint }}
        </div>
        <div v-if="quiz.reaction && quiz.lastCorrect" class="reaction-banner" :data-combo="quiz.combo">
          ⚡ 连对 x{{ quiz.combo }} · {{ quiz.reaction }}反应！
        </div>
        <div class="quiz-content" :class="{ 'is-wrong-shake': wrongShake }">
          {{ currentQuestion?.content }}
        </div>
        <n-space v-if="!quiz.answered" size="small" style="margin-top:12px" wrap>
          <n-button size="tiny" class="power-eliminate-btn" :disabled="quiz.eliminate <= 0 || quiz.eliminated.length > 0 || powerBusy || currentJamLocked" :loading="powerBusy" @click="useIslandPower('eliminate')">
            🔍 排除两项 ×{{ quiz.eliminate }}
          </n-button>
          <span v-if="currentJamLocked && quiz.eliminate > 0" class="jam-lock-tip">⚡ 本题电磁干扰封锁排除</span>
          <n-button size="tiny" :disabled="quiz.shield <= 0 || quiz.shieldOn || powerBusy" :loading="powerBusy" @click="useIslandPower('shield')">
            🛡️ 护心盾 ×{{ quiz.shield }}
          </n-button>
          <n-button size="tiny" :disabled="quiz.swaps <= 0 || quiz.kind === 'review' || powerBusy" :loading="powerBusy" @click="useIslandPower('swap')">
            ⏭️ 换一题 ×{{ quiz.swaps }}
          </n-button>
        </n-space>
        <n-space vertical style="margin-top:14px">
          <n-button
            v-for="(opt, i) in currentQuestion?.options || []" :key="i"
            class="quiz-option-btn" :data-opt="i"
            block :disabled="quiz.answered || quiz.eliminated.includes(i)" :type="optionType(i)" :ghost="!quiz.judged"
            @click="choose(i)"
          >
            {{ letter(i) }}. {{ opt }}
          </n-button>
        </n-space>
        <n-alert v-if="quiz.judgeFailed" type="warning" :show-icon="false" style="margin-top:12px">
          <div>判题服务暂时没响应，本题还没有计分也不会扣爱心。网络恢复后点「重试判题」即可（已答过同一题会直接回放结果，不会重复判分）。</div>
          <n-button size="tiny" type="warning" style="margin-top:8px" :loading="quiz.judging" @click="retryJudgement">
            重试判题
          </n-button>
        </n-alert>
        <n-alert v-else-if="quiz.answered && quiz.judged" :type="quiz.lastCorrect ? 'success' : 'error'" :show-icon="false" style="margin-top:12px">
          {{ quiz.lastCorrect ? '答对了！' : '答错了。' }}<template v-if="quiz.kind === 'boss' && quiz.lastCorrect && quiz.lastDamage">
            造成 <b>{{ quiz.lastDamage }}</b> 点生命伤害<template v-if="quiz.lastArmorDamage > 0">
              （另破甲 {{ quiz.lastArmorDamage }}）
            </template>！
          </template><template v-if="quiz.lastSkillNote">
            <div class="skill-note-line">
              ⚔️ {{ quiz.lastSkillNote }}
            </div>
          </template>
          <template v-if="currentQuestion?.explanation">
            {{ currentQuestion.explanation }}
          </template>
        </n-alert>
        <n-alert v-if="quiz.kind === 'boss' && quiz.bossDefeated && !quiz.bossKilledShown" type="success" :show-icon="false" style="margin-top:8px">
          🎉 领主已被讨伐！点击下方按钮查看结算与奖励。
        </n-alert>
        <div class="kbd-hint">
          快捷键：数字 1–{{ keyHintMax }} 或字母 A–{{ letter(Math.max(0, keyHintMax - 1)) }} 选选项<template v-if="quiz.answered && quiz.judged">
            ，Enter 下一题
          </template>
        </div>
      </template>
      <template v-else>
        <div class="quiz-result">
          <div class="result-score" :class="{ 'is-pop': scorePop }">
            {{ quiz.score }} 分
          </div>
          <div class="result-stars" :class="{ 'is-burst': starBurst }">
            {{ '★'.repeat(resultStars) }}{{ '☆'.repeat(3 - resultStars) }}
          </div>
          <div v-if="quiz.cleared && starBurst" class="star-confetti" aria-hidden="true">
            <span v-for="n in 10" :key="n" class="confetti-dot" :style="confettiStyle(n)" />
          </div>
          <n-tag :type="quiz.cleared ? 'success' : 'warning'" size="large">
            {{ resultTitle }}
          </n-tag>
          <p class="muted">
            答对 {{ quiz.correctCount }} / {{ quiz.questions.length }} 题 · 最高连对 {{ quiz.maxCombo }}<template v-if="quiz.kind === 'level' || quiz.kind === 'daily'">
              · 通过线 60 分（1★≥60 · 2★≥80 · 3★=100）
            </template><template v-else-if="quiz.kind === 'tower'">
              · 每答对 1 题登 1 层，爱心用完即止
            </template>
          </p>
          <p v-if="quiz.kind === 'tower' && quiz.settle" class="result-gains">
            🗼 本局登至 <b>{{ quiz.settle.floor }}</b> 层 · 历史最佳 {{ quiz.settle.best_floor }} 层<template v-if="quiz.settle.new_record">
              · 🎊 新纪录！
            </template><template v-if="quiz.settle.dust_awarded">
              · +{{ quiz.settle.dust_awarded }} ✦ 星尘
            </template><template v-if="quiz.settle.essence_awarded">
              · +{{ quiz.settle.essence_awarded }} ✨ 精华
            </template>            <template v-if="quiz.settle.milestone_awarded">
              · 🏆 里程碑 +{{ quiz.settle.milestone_awarded }} ✦
            </template><template v-if="quiz.settle.daily_bonus">
              · 🎁 今日登塔礼 +10 ✦ +2 ✨
            </template><span v-if="quiz.settle.grind_dust_left != null" class="muted">（今日补给剩余 {{ quiz.settle.grind_dust_left }} ✦）</span>
          </p>
          <p v-if="quiz.kind === 'level' && quiz.settle" class="result-gains">
            <template v-if="quiz.settle.first_clear">
              🌱 首次通关，站点已建成 Lv.1！
            </template>
            <template v-if="quiz.settle.dust_awarded">
              · +{{ quiz.settle.dust_awarded }} ✦ 星尘
            </template>
            <template v-if="quiz.settle.essence_awarded">
              · +{{ quiz.settle.essence_awarded }} ✨ 精华
            </template>
            <template v-if="quiz.settle.star_gain > 0">
              · 升 {{ quiz.settle.star_gain }} 星！
            </template>
            <template v-if="!quiz.settle.dust_awarded && quiz.settle.stars < 3">
              · 再冲更高星级可继续领升星奖励
            </template>
          </p>
          <p v-if="quiz.kind === 'daily' && quiz.settle" class="result-gains">
            ⚡ +{{ quiz.settle.dust_awarded || 0 }} ✦ 星尘 · +{{ quiz.settle.essence_awarded || 0 }} ✨ 精华 · 连续达标 {{ quiz.settle.streak ?? daily.streak }} 天
          </p>
          <p v-if="quiz.kind === 'boss' && quiz.settle?.boss" class="result-gains">
            ⚔️ 本局对 {{ quiz.bossName }} 造成 <b>{{ quiz.settle.boss.run_damage }}</b> 点伤害 · <template v-if="quiz.bossPractice">
              切磋虚拟血量剩 {{ quiz.bossHp }} HP（今日首杀奖励已领过）
            </template><template v-else>
              领主剩余 {{ quiz.settle.boss.hp_left }} HP<template v-if="quiz.settle.boss.cleared">
                · 🎉 今日已讨伐！
              </template>
            </template><template v-if="quiz.settle.dust_awarded">
              · +{{ quiz.settle.dust_awarded }} ✦ 补给
            </template><span v-if="quiz.settle.grind_dust_left != null" class="muted">（今日补给剩余 {{ quiz.settle.grind_dust_left }} ✦）</span>
          </p>
          <n-alert v-if="quiz.kind === 'daily' && quiz.award > 0" type="success" :show-icon="false">
            ⚡ 每日试炼达标，获得 +{{ quiz.award }} 积分！
          </n-alert>
          <n-alert v-if="quiz.kind === 'review' && !wrongList.length" type="success" :show-icon="false">
            🎉 错题本已清空，所有错题都已掌握！
          </n-alert>
          <n-alert v-else-if="quiz.kind === 'review'" type="info" :show-icon="false">
            📕 错题本还剩 {{ wrongList.length }} 题，答对的题已自动移出。
          </n-alert>
          <n-collapse v-if="quiz.review.length" style="width:100%;text-align:left">
            <n-collapse-item title="查看本局题目回顾" name="review">
              <div v-for="(row, i) in quiz.review" :key="i" class="review-row">
                <div><b>第 {{ i + 1 }} 题</b> {{ row.content }}</div>
                <div class="muted">
                  你的选择：{{ row.picked >= 0 ? `${letter(row.picked)}. ${row.options[row.picked] || ''}` : '未作答' }}
                  · 正确答案：{{ letter(row.answer) }}. {{ row.options[row.answer] || '' }}
                </div>
                <div v-if="row.explanation" class="muted">
                  解析：{{ row.explanation }}
                </div>
              </div>
            </n-collapse-item>
          </n-collapse>
          <n-alert v-if="saveFailed" type="warning" :show-icon="false">
            <div>本局成绩暂时没有保存到云端{{ quiz.saveError ? `（${quiz.saveError}）` : '' }}。网络恢复后可重试保存，本地已答记录不会重复计分。</div>
          </n-alert>
          <n-space justify="center" wrap>
            <n-button class="quiz-back-btn" @click="closeQuiz()">
              返回小岛
            </n-button>
            <n-button v-if="quiz.kind !== 'review'" class="quiz-go-quests-btn" secondary type="info" @click="closeQuizToQuests">
              🎯 看今日委托
            </n-button>
            <n-button v-if="saveFailed" type="warning" :loading="savingResult" @click="persistQuizResult">
              重试保存
            </n-button>
            <n-button type="primary" :disabled="savingResult || (quiz.kind === 'review' && !wrongList.length)" @click="retryQuiz">
              {{ quiz.kind === 'review' ? '继续重练' : '再挑战一次' }}
            </n-button>
          </n-space>
        </div>
      </template>
      <template v-if="!quiz.done && ((quiz.kind === 'boss' && quiz.bossDefeated) || (quiz.answered && quiz.judged))" #footer>
        <n-button v-if="quiz.kind === 'boss' && quiz.bossDefeated && !(quiz.answered && quiz.judged)" class="quiz-skill-settle-btn" type="primary" :disabled="savingResult" @click="nextQuestion">
          查看结算与奖励
        </n-button>
        <n-button v-if="quiz.answered && quiz.judged" class="quiz-next-btn" type="primary" :disabled="savingResult" @click="nextQuestion">
          {{ (quiz.kind === 'boss' && quiz.bossDefeated) ? '查看结算' : (quiz.hearts <= 0 ? '查看结果（爱心用完）' : quiz.index + 1 >= quiz.questions.length ? '查看结果' : '下一题') }}
        </n-button>
      </template>
    </n-modal>

    <n-modal v-model:show="dailyBoard.show" preset="card" title="🏆 每日岛主试炼榜" style="width:min(520px,94vw)">
      <div class="muted" style="margin-bottom:10px">
        按连续达标天数、累计达标天数、最好成绩依次排名；达标线 60 分。
      </div>
      <n-spin :show="dailyBoard.loading">
        <n-list v-if="dailyBoard.items.length" size="small">
          <n-list-item v-for="(row, i) in dailyBoard.items" :key="row.user_id">
            <n-space align="center" style="width:100%">
              <span class="rank" :class="`rank-${i + 1}`">{{ i + 1 }}</span>
              <n-avatar round :size="24" :src="row.avatar">
                {{ (row.name || 'U').slice(0, 1) }}
              </n-avatar>
              <span class="board-name">{{ row.name }}</span>
              <span class="board-meta">🔥 连续 {{ row.streak }} 天 · 累计 {{ row.cleared_days }} 天 · 最好 {{ row.best_score }} 分</span>
            </n-space>
          </n-list-item>
        </n-list>
        <n-empty v-else description="还没有人达标，今天就是你的机会" />
      </n-spin>
      <div v-if="dailyBoard.myRank" class="muted" style="margin-top:10px">
        我的排名：第 {{ dailyBoard.myRank }} 名（连续达标 {{ dailyBoard.myStreak }} 天）
      </div>
    </n-modal>

    <n-modal v-model:show="towerBoard.show" preset="card" title="🗼 题塔挑战榜" style="width:min(520px,94vw)">
      <template #header-extra>
        <n-space size="small">
          <n-button size="tiny" :type="towerBoard.range === 'all' ? 'primary' : 'default'" @click="switchTowerRange('all')">
            总榜
          </n-button>
          <n-button size="tiny" :type="towerBoard.range === 'week' ? 'primary' : 'default'" @click="switchTowerRange('week')">
            本周
          </n-button>
        </n-space>
      </template>
      <div class="muted" style="margin-bottom:10px">
        按历史最佳分数排名（层数×10 + 最高连对×5 + 剩余爱心×10），同分先到先得。
      </div>
      <n-spin :show="towerBoard.loading">
        <n-list v-if="towerBoard.items.length" size="small">
          <n-list-item v-for="(row, i) in towerBoard.items" :key="row.user_id">
            <n-space align="center" style="width:100%">
              <span class="rank" :class="`rank-${i + 1}`">{{ i + 1 }}</span>
              <n-avatar round :size="24" :src="row.avatar">
                {{ (row.name || 'U').slice(0, 1) }}
              </n-avatar>
              <span class="board-name">{{ row.name }}</span>
              <span class="board-meta">🗼 {{ row.best_floor }} 层 · {{ row.best_score }} 分 · {{ row.runs }} 次</span>
            </n-space>
          </n-list-item>
        </n-list>
        <n-empty v-else description="题塔还没有人留下足迹，去当第一个登塔人！" />
      </n-spin>
      <div v-if="towerBoard.myRank" class="muted" style="margin-top:10px">
        我的排名：第 {{ towerBoard.myRank }} 名（最佳 {{ towerBoard.me?.best_floor ?? tower.best_floor }} 层）
      </div>
    </n-modal>

    <!-- 串门候选列表 -->
    <n-modal v-model:show="visitListShow" preset="card" title="🏝️ 串门 · 去好友的小岛看看" style="width:min(600px,94vw)">
      <div class="muted visit-rules">
        参观好友真实建设进度的小岛，为 TA 送祝福：你 +{{ visitMeta.rules.visitor_dust }} ✦ 星尘，岛主 +{{ visitMeta.rules.host_dust }} ✦（岛主每日最多收 {{ visitMeta.dailyCap }} 份星尘祝福）。今日你已收到 {{ visitMeta.myReceivedToday }} / {{ visitMeta.dailyCap }} 份祝福。
      </div>
      <n-space align="center" size="small" class="visit-search-row">
        <n-input
          v-model:value="visitKeyword" size="small" clearable class="visit-search-input"
          placeholder="搜索好友昵称 / 用户名 / 数字 ID 串门" :maxlength="40"
          @keyup.enter="searchVisitList" @clear="openVisitCandidates"
        />
        <n-button size="small" type="primary" secondary :loading="visitSearchBusy" @click="searchVisitList">
          🔍 查找岛主
        </n-button>
      </n-space>
      <n-list v-if="visitList.length" size="small">
        <n-list-item v-for="row in visitList" :key="row.user_id">
          <div class="visit-row">
            <n-avatar round :size="32" :src="row.avatar || undefined">
              {{ (row.name || 'U').slice(0, 1) }}
            </n-avatar>
            <div class="visit-row-main">
              <b>{{ row.name }}</b>
              <span class="muted">🏗️ 总等级 {{ row.total_level }} · ⭐ {{ row.star_total }} 星 · 🐉 {{ row.boss_kills }} 讨伐 · 🃏 {{ row.cards_owned }} 卡牌</span>
              <span class="visit-prosperity">✨ 魅力 {{ row.prosperity }}</span>
            </div>
            <n-button size="small" class="visit-go-btn" type="primary" ghost @click="visitIsland(row.user_id)">
              去参观
            </n-button>
          </div>
        </n-list-item>
      </n-list>
      <n-empty v-else description="还没有其他岛主上岛，晚点再来串门吧" />
    </n-modal>

    <!-- 元素祈愿 -->
    <IslandSummonModal v-model:show="summonShow" :dust="build.dust" @pulled="onSummonPulled" @go-cards="scrollToCards" @squad-changed="onSummonSquadChanged" />
  </AppPage>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'
import BossAvatar from './components/boss/BossAvatar.vue'
import IslandAlchemy from './components/IslandAlchemy.vue'
import IslandBossArena3D from './components/IslandBossArena3D.vue'
import IslandBossPanel from './components/IslandBossPanel.vue'
import IslandElementCards from './components/IslandElementCards.vue'
import IslandQuestsPanel from './components/IslandQuestsPanel.vue'
import IslandRealm from './components/IslandRealm.vue'
import IslandScene from './components/IslandScene.vue'
import IslandSummonModal from './components/IslandSummonModal.vue'

/* ============================================================
 * 题目配置：六站 × 三关，共 90 道化学题
 * key = `${nodeKey}:${level}`，level 为 1/2/3
 * 每题：{ content, options: [...], answer: 0, explanation }
 * 每关 5 题，按基础关 / 进阶关 / 挑战关递进，均附解析；可继续增补题目扩展。
 * ============================================================ */
const NODE_QUESTIONS = {
  'element_forest:1': [
    { content: '下列元素符号表示铁的是？', options: ['Fe', 'Cu', 'Ag', 'Au'], answer: 0, explanation: 'Fe 是铁，Cu 是铜，Ag 是银，Au 是金。' },
    { content: '空气中体积分数最大的气体是？', options: ['氧气', '氮气', '二氧化碳', '稀有气体'], answer: 1, explanation: '氮气约占空气体积的 78%，氧气约 21%。' },
    { content: '下列物质中属于纯净物的是？', options: ['空气', '蒸馏水', '食盐水', '生铁'], answer: 1, explanation: '蒸馏水只由水一种物质组成，其余都是混合物。' },
    { content: '下列元素符号书写正确的是？', options: ['CU（铜）', 'mg（镁）', 'Na（钠）', 'AL（铝）'], answer: 2, explanation: '元素符号第一个字母大写、第二个小写：Cu、Mg、Na、Al。' },
    { content: '地壳中含量最多的元素是？', options: ['硅', '铝', '氧', '铁'], answer: 2, explanation: '地壳中元素含量前四位为氧、硅、铝、铁。' },
    { content: '氯离子的符号是？', options: ['Cl-', 'Cl+', 'Cl2', 'Cl'], answer: 0, explanation: '氯原子得一个电子形成 Cl-。' },
    { content: '铜的元素符号是？', options: ['Cu', 'Ca', 'Co', 'Cr'], answer: 0, explanation: 'Cu 是铜，Ca 是钙，Co 是钴，Cr 是铬。' },
    { content: '汞在常温下呈什么状态？', options: ['液态', '固态', '气态', '等离子态'], answer: 0, explanation: '汞（水银）是常温下唯一呈液态的金属。' },
    { content: '下列元素符号表示铝的是？', options: ['Al', 'Ar', 'Ag', 'Au'], answer: 0, explanation: 'Al 是铝，Ar 是氩，Ag 是银，Au 是金。' },
    { content: '化学式 CO₂ 读作？', options: ['二氧化碳', '一氧化碳', '氧气', '碳酸钙'], answer: 0, explanation: 'CO₂ 由一个碳原子和两个氧原子构成，读作二氧化碳；CO 才是一氧化碳。' },
    { content: '下列物质中属于混合物的是？', options: ['蒸馏水', '食醋', '氧气', '氯化钠'], answer: 1, explanation: '食醋含醋酸、水等多种物质，属于混合物；其余均由一种物质组成。' },
    { content: '硫的元素符号是？', options: ['S', 'Si', 'Sn', 'Sb'], answer: 0, explanation: 'S 是硫；Si 是硅，Sn 是锡，Sb 是锑。' },
    { content: '人体中含量最多的元素是？', options: ['氧', '碳', '氢', '氮'], answer: 0, explanation: '人体质量约 65% 为氧元素，主要来自水与有机物。' },
    { content: '下列符号表示氯元素的是？', options: ['Cl', 'CL', 'Cl₂', 'cL'], answer: 0, explanation: '元素符号首个字母大写、第二个小写，氯元素写作 Cl；Cl₂ 表示一个氯分子。' },
    { content: '液态氧属于？', options: ['单质', '氧化物', '混合物', '化合物'], answer: 0, explanation: '液态氧只是氧气降温液化，仍由氧元素一种元素组成，属于单质。' },
    { content: '下列物质中属于化合物的是？', options: ['氧气', '二氧化碳', '空气', '铁粉'], answer: 1, explanation: '二氧化碳由碳、氧两种元素组成，是化合物；氧气与铁粉是单质，空气是混合物。' },
    { content: '元素符号 H 表示的元素是？', options: ['氧', '氢'], answer: 1, explanation: '元素符号「H」表示氢元素（原子序数 1）。' },
    { content: '符号 H 对应的元素名称是？', options: ['氧', '氢'], answer: 1, explanation: '元素符号「H」表示氢元素（原子序数 1）。' },
    { content: '化学上常用符号 H 表示的元素是？', options: ['氧', '氢'], answer: 1, explanation: '元素符号「H」表示氢元素（原子序数 1）。' },
    { content: '元素氢的符号是？', options: ['He', 'H', 'Pt', 'O'], answer: 1, explanation: '氢的元素符号是 H（原子序数 1），注意第一个字母大写、第二个字母小写。' },
    { content: '氢对应的元素符号为？', options: ['He', 'H', 'Pt', 'O'], answer: 1, explanation: '氢的元素符号是 H（原子序数 1），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 He 表示的元素是？', options: ['氦', '氧'], answer: 0, explanation: '元素符号「He」表示氦元素（原子序数 2）。' },
    { content: '符号 He 对应的元素名称是？', options: ['氦', '氧'], answer: 0, explanation: '元素符号「He」表示氦元素（原子序数 2）。' },
    { content: '化学上常用符号 He 表示的元素是？', options: ['氦', '氧'], answer: 0, explanation: '元素符号「He」表示氦元素（原子序数 2）。' },
    { content: '氦元素的元素符号是？', options: ['Ba', 'He', 'Hg', 'N'], answer: 1, explanation: '氦的元素符号是 He（原子序数 2），注意第一个字母大写、第二个字母小写。' },
    { content: '元素氦的符号是？', options: ['Ba', 'He', 'Hg', 'N'], answer: 1, explanation: '氦的元素符号是 He（原子序数 2），注意第一个字母大写、第二个字母小写。' },
    { content: '氦对应的元素符号为？', options: ['Ba', 'He', 'Hg', 'N'], answer: 1, explanation: '氦的元素符号是 He（原子序数 2），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Li 表示的元素是？', options: ['锂', '氧'], answer: 0, explanation: '元素符号「Li」表示锂元素（原子序数 3）。' },
    { content: '符号 Li 对应的元素名称是？', options: ['锂', '氧'], answer: 0, explanation: '元素符号「Li」表示锂元素（原子序数 3）。' },
    { content: '化学上常用符号 Li 表示的元素是？', options: ['锂', '氧'], answer: 0, explanation: '元素符号「Li」表示锂元素（原子序数 3）。' },
    { content: '锂元素的元素符号是？', options: ['He', 'F', 'C', 'Li'], answer: 3, explanation: '锂的元素符号是 Li（原子序数 3），注意第一个字母大写、第二个字母小写。' },
    { content: '元素锂的符号是？', options: ['He', 'F', 'C', 'Li'], answer: 3, explanation: '锂的元素符号是 Li（原子序数 3），注意第一个字母大写、第二个字母小写。' },
    { content: '锂对应的元素符号为？', options: ['He', 'F', 'C', 'Li'], answer: 3, explanation: '锂的元素符号是 Li（原子序数 3），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Be 表示的元素是？', options: ['铍', '氧'], answer: 0, explanation: '元素符号「Be」表示铍元素（原子序数 4）。' },
    { content: '符号 Be 对应的元素名称是？', options: ['铍', '氧'], answer: 0, explanation: '元素符号「Be」表示铍元素（原子序数 4）。' },
    { content: '化学上常用符号 Be 表示的元素是？', options: ['铍', '氧'], answer: 0, explanation: '元素符号「Be」表示铍元素（原子序数 4）。' },
    { content: '铍元素的元素符号是？', options: ['He', 'O', 'Ne', 'Be'], answer: 3, explanation: '铍的元素符号是 Be（原子序数 4），注意第一个字母大写、第二个字母小写。' },
    { content: '元素铍的符号是？', options: ['He', 'O', 'Ne', 'Be'], answer: 3, explanation: '铍的元素符号是 Be（原子序数 4），注意第一个字母大写、第二个字母小写。' },
    { content: '铍对应的元素符号为？', options: ['He', 'O', 'Ne', 'Be'], answer: 3, explanation: '铍的元素符号是 Be（原子序数 4），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 B 表示的元素是？', options: ['氧', '硼'], answer: 1, explanation: '元素符号「B」表示硼元素（原子序数 5）。' },
    { content: '符号 B 对应的元素名称是？', options: ['氧', '硼'], answer: 1, explanation: '元素符号「B」表示硼元素（原子序数 5）。' },
    { content: '化学上常用符号 B 表示的元素是？', options: ['氧', '硼'], answer: 1, explanation: '元素符号「B」表示硼元素（原子序数 5）。' },
    { content: '硼元素的元素符号是？', options: ['Hg', 'Br', 'Zn', 'B'], answer: 3, explanation: '硼的元素符号是 B（原子序数 5），注意第一个字母大写、第二个字母小写。' },
    { content: '元素硼的符号是？', options: ['Hg', 'Br', 'Zn', 'B'], answer: 3, explanation: '硼的元素符号是 B（原子序数 5），注意第一个字母大写、第二个字母小写。' },
    { content: '硼对应的元素符号为？', options: ['Hg', 'Br', 'Zn', 'B'], answer: 3, explanation: '硼的元素符号是 B（原子序数 5），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 C 表示的元素是？', options: ['氧', '碳'], answer: 1, explanation: '元素符号「C」表示碳元素（原子序数 6）。' },
    { content: '符号 C 对应的元素名称是？', options: ['氧', '碳'], answer: 1, explanation: '元素符号「C」表示碳元素（原子序数 6）。' },
    { content: '化学上常用符号 C 表示的元素是？', options: ['氧', '碳'], answer: 1, explanation: '元素符号「C」表示碳元素（原子序数 6）。' },
    { content: '元素碳的符号是？', options: ['Zn', 'He', 'C', 'Li'], answer: 2, explanation: '碳的元素符号是 C（原子序数 6），注意第一个字母大写、第二个字母小写。' },
    { content: '碳对应的元素符号为？', options: ['Zn', 'He', 'C', 'Li'], answer: 2, explanation: '碳的元素符号是 C（原子序数 6），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 N 表示的元素是？', options: ['氧', '氮'], answer: 1, explanation: '元素符号「N」表示氮元素（原子序数 7）。' },
    { content: '符号 N 对应的元素名称是？', options: ['氧', '氮'], answer: 1, explanation: '元素符号「N」表示氮元素（原子序数 7）。' },
    { content: '化学上常用符号 N 表示的元素是？', options: ['氧', '氮'], answer: 1, explanation: '元素符号「N」表示氮元素（原子序数 7）。' },
    { content: '氮元素的元素符号是？', options: ['Si', 'Cl', 'Ag', 'N'], answer: 3, explanation: '氮的元素符号是 N（原子序数 7），注意第一个字母大写、第二个字母小写。' },
    { content: '元素氮的符号是？', options: ['Si', 'Cl', 'Ag', 'N'], answer: 3, explanation: '氮的元素符号是 N（原子序数 7），注意第一个字母大写、第二个字母小写。' },
    { content: '氮对应的元素符号为？', options: ['Si', 'Cl', 'Ag', 'N'], answer: 3, explanation: '氮的元素符号是 N（原子序数 7），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 O 表示的元素是？', options: ['氧', '磷', '碳', '硅'], answer: 0, explanation: '元素符号「O」表示氧元素（原子序数 8）。' },
    { content: '符号 O 对应的元素名称是？', options: ['氧', '磷', '碳', '硅'], answer: 0, explanation: '元素符号「O」表示氧元素（原子序数 8）。' },
    { content: '化学上常用符号 O 表示的元素是？', options: ['氧', '磷', '碳', '硅'], answer: 0, explanation: '元素符号「O」表示氧元素（原子序数 8）。' },
    { content: '元素氧的符号是？', options: ['Au', 'Al', 'Fe', 'O'], answer: 3, explanation: '氧的元素符号是 O（原子序数 8），注意第一个字母大写、第二个字母小写。' },
    { content: '氧对应的元素符号为？', options: ['Au', 'Al', 'Fe', 'O'], answer: 3, explanation: '氧的元素符号是 O（原子序数 8），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 F 表示的元素是？', options: ['氟', '氧'], answer: 0, explanation: '元素符号「F」表示氟元素（原子序数 9）。' },
    { content: '符号 F 对应的元素名称是？', options: ['氟', '氧'], answer: 0, explanation: '元素符号「F」表示氟元素（原子序数 9）。' },
    { content: '化学上常用符号 F 表示的元素是？', options: ['氟', '氧'], answer: 0, explanation: '元素符号「F」表示氟元素（原子序数 9）。' },
    { content: '氟元素的元素符号是？', options: ['Ag', 'Sn', 'I', 'F'], answer: 3, explanation: '氟的元素符号是 F（原子序数 9），注意第一个字母大写、第二个字母小写。' },
    { content: '元素氟的符号是？', options: ['Ag', 'Sn', 'I', 'F'], answer: 3, explanation: '氟的元素符号是 F（原子序数 9），注意第一个字母大写、第二个字母小写。' },
    { content: '氟对应的元素符号为？', options: ['Ag', 'Sn', 'I', 'F'], answer: 3, explanation: '氟的元素符号是 F（原子序数 9），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Ne 表示的元素是？', options: ['氖', '氧'], answer: 0, explanation: '元素符号「Ne」表示氖元素（原子序数 10）。' },
    { content: '符号 Ne 对应的元素名称是？', options: ['氖', '氧'], answer: 0, explanation: '元素符号「Ne」表示氖元素（原子序数 10）。' },
    { content: '化学上常用符号 Ne 表示的元素是？', options: ['氖', '氧'], answer: 0, explanation: '元素符号「Ne」表示氖元素（原子序数 10）。' },
    { content: '氖元素的元素符号是？', options: ['Fe', 'Ar', 'K', 'Ne'], answer: 3, explanation: '氖的元素符号是 Ne（原子序数 10），注意第一个字母大写、第二个字母小写。' },
    { content: '元素氖的符号是？', options: ['Fe', 'Ar', 'K', 'Ne'], answer: 3, explanation: '氖的元素符号是 Ne（原子序数 10），注意第一个字母大写、第二个字母小写。' },
    { content: '氖对应的元素符号为？', options: ['Fe', 'Ar', 'K', 'Ne'], answer: 3, explanation: '氖的元素符号是 Ne（原子序数 10），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Na 表示的元素是？', options: ['钠', '氧'], answer: 0, explanation: '元素符号「Na」表示钠元素（原子序数 11）。' },
    { content: '符号 Na 对应的元素名称是？', options: ['钠', '氧'], answer: 0, explanation: '元素符号「Na」表示钠元素（原子序数 11）。' },
    { content: '化学上常用符号 Na 表示的元素是？', options: ['钠', '氧'], answer: 0, explanation: '元素符号「Na」表示钠元素（原子序数 11）。' },
    { content: '钠元素的元素符号是？', options: ['Fe', 'Mn', 'Na', 'Pt'], answer: 2, explanation: '钠的元素符号是 Na（原子序数 11），注意第一个字母大写、第二个字母小写。' },
    { content: '元素钠的符号是？', options: ['Fe', 'Mn', 'Na', 'Pt'], answer: 2, explanation: '钠的元素符号是 Na（原子序数 11），注意第一个字母大写、第二个字母小写。' },
    { content: '钠对应的元素符号为？', options: ['Fe', 'Mn', 'Na', 'Pt'], answer: 2, explanation: '钠的元素符号是 Na（原子序数 11），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Mg 表示的元素是？', options: ['镁', '氧'], answer: 0, explanation: '元素符号「Mg」表示镁元素（原子序数 12）。' },
    { content: '符号 Mg 对应的元素名称是？', options: ['镁', '氧'], answer: 0, explanation: '元素符号「Mg」表示镁元素（原子序数 12）。' },
    { content: '化学上常用符号 Mg 表示的元素是？', options: ['镁', '氧'], answer: 0, explanation: '元素符号「Mg」表示镁元素（原子序数 12）。' },
    { content: '镁元素的元素符号是？', options: ['Fe', 'Pb', 'Mg', 'Be'], answer: 2, explanation: '镁的元素符号是 Mg（原子序数 12），注意第一个字母大写、第二个字母小写。' },
    { content: '元素镁的符号是？', options: ['Fe', 'Pb', 'Mg', 'Be'], answer: 2, explanation: '镁的元素符号是 Mg（原子序数 12），注意第一个字母大写、第二个字母小写。' },
    { content: '镁对应的元素符号为？', options: ['Fe', 'Pb', 'Mg', 'Be'], answer: 2, explanation: '镁的元素符号是 Mg（原子序数 12），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Al 表示的元素是？', options: ['铝', '氧'], answer: 0, explanation: '元素符号「Al」表示铝元素（原子序数 13）。' },
    { content: '符号 Al 对应的元素名称是？', options: ['铝', '氧'], answer: 0, explanation: '元素符号「Al」表示铝元素（原子序数 13）。' },
    { content: '化学上常用符号 Al 表示的元素是？', options: ['铝', '氧'], answer: 0, explanation: '元素符号「Al」表示铝元素（原子序数 13）。' },
    { content: '铝元素的元素符号是？', options: ['N', 'K', 'Al', 'He'], answer: 2, explanation: '铝的元素符号是 Al（原子序数 13），注意第一个字母大写、第二个字母小写。' },
    { content: '元素铝的符号是？', options: ['N', 'K', 'Al', 'He'], answer: 2, explanation: '铝的元素符号是 Al（原子序数 13），注意第一个字母大写、第二个字母小写。' },
    { content: '铝对应的元素符号为？', options: ['N', 'K', 'Al', 'He'], answer: 2, explanation: '铝的元素符号是 Al（原子序数 13），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Si 表示的元素是？', options: ['硅', '氧'], answer: 0, explanation: '元素符号「Si」表示硅元素（原子序数 14）。' },
    { content: '符号 Si 对应的元素名称是？', options: ['硅', '氧'], answer: 0, explanation: '元素符号「Si」表示硅元素（原子序数 14）。' },
    { content: '化学上常用符号 Si 表示的元素是？', options: ['硅', '氧'], answer: 0, explanation: '元素符号「Si」表示硅元素（原子序数 14）。' },
    { content: '硅元素的元素符号是？', options: ['Si', 'F', 'Al', 'Ne'], answer: 0, explanation: '硅的元素符号是 Si（原子序数 14），注意第一个字母大写、第二个字母小写。' },
    { content: '元素硅的符号是？', options: ['Si', 'F', 'Al', 'Ne'], answer: 0, explanation: '硅的元素符号是 Si（原子序数 14），注意第一个字母大写、第二个字母小写。' },
    { content: '硅对应的元素符号为？', options: ['Si', 'F', 'Al', 'Ne'], answer: 0, explanation: '硅的元素符号是 Si（原子序数 14），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 P 表示的元素是？', options: ['磷', '氧'], answer: 0, explanation: '元素符号「P」表示磷元素（原子序数 15）。' },
    { content: '符号 P 对应的元素名称是？', options: ['磷', '氧'], answer: 0, explanation: '元素符号「P」表示磷元素（原子序数 15）。' },
    { content: '化学上常用符号 P 表示的元素是？', options: ['磷', '氧'], answer: 0, explanation: '元素符号「P」表示磷元素（原子序数 15）。' },
    { content: '磷元素的元素符号是？', options: ['Hg', 'P', 'Pb', 'Be'], answer: 1, explanation: '磷的元素符号是 P（原子序数 15），注意第一个字母大写、第二个字母小写。' },
    { content: '元素磷的符号是？', options: ['Hg', 'P', 'Pb', 'Be'], answer: 1, explanation: '磷的元素符号是 P（原子序数 15），注意第一个字母大写、第二个字母小写。' },
    { content: '磷对应的元素符号为？', options: ['Hg', 'P', 'Pb', 'Be'], answer: 1, explanation: '磷的元素符号是 P（原子序数 15），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 S 表示的元素是？', options: ['氧', '硫'], answer: 1, explanation: '元素符号「S」表示硫元素（原子序数 16）。' },
    { content: '符号 S 对应的元素名称是？', options: ['氧', '硫'], answer: 1, explanation: '元素符号「S」表示硫元素（原子序数 16）。' },
    { content: '化学上常用符号 S 表示的元素是？', options: ['氧', '硫'], answer: 1, explanation: '元素符号「S」表示硫元素（原子序数 16）。' },
    { content: '硫元素的元素符号是？', options: ['S', 'Pb', 'Mg', 'Au'], answer: 0, explanation: '硫的元素符号是 S（原子序数 16），注意第一个字母大写、第二个字母小写。' },
    { content: '元素硫的符号是？', options: ['S', 'Pb', 'Mg', 'Au'], answer: 0, explanation: '硫的元素符号是 S（原子序数 16），注意第一个字母大写、第二个字母小写。' },
    { content: '硫对应的元素符号为？', options: ['S', 'Pb', 'Mg', 'Au'], answer: 0, explanation: '硫的元素符号是 S（原子序数 16），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Cl 表示的元素是？', options: ['氯', '氧'], answer: 0, explanation: '元素符号「Cl」表示氯元素（原子序数 17）。' },
    { content: '符号 Cl 对应的元素名称是？', options: ['氯', '氧'], answer: 0, explanation: '元素符号「Cl」表示氯元素（原子序数 17）。' },
    { content: '化学上常用符号 Cl 表示的元素是？', options: ['氯', '氧'], answer: 0, explanation: '元素符号「Cl」表示氯元素（原子序数 17）。' },
    { content: '氯元素的元素符号是？', options: ['Cl', 'N', 'Ca', 'H'], answer: 0, explanation: '氯的元素符号是 Cl（原子序数 17），注意第一个字母大写、第二个字母小写。' },
    { content: '元素氯的符号是？', options: ['Cl', 'N', 'Ca', 'H'], answer: 0, explanation: '氯的元素符号是 Cl（原子序数 17），注意第一个字母大写、第二个字母小写。' },
    { content: '氯对应的元素符号为？', options: ['Cl', 'N', 'Ca', 'H'], answer: 0, explanation: '氯的元素符号是 Cl（原子序数 17），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Ar 表示的元素是？', options: ['氩', '氧'], answer: 0, explanation: '元素符号「Ar」表示氩元素（原子序数 18）。' },
    { content: '符号 Ar 对应的元素名称是？', options: ['氩', '氧'], answer: 0, explanation: '元素符号「Ar」表示氩元素（原子序数 18）。' },
    { content: '化学上常用符号 Ar 表示的元素是？', options: ['氩', '氧'], answer: 0, explanation: '元素符号「Ar」表示氩元素（原子序数 18）。' },
    { content: '氩元素的元素符号是？', options: ['Al', 'Ar', 'F', 'Ca'], answer: 1, explanation: '氩的元素符号是 Ar（原子序数 18），注意第一个字母大写、第二个字母小写。' },
    { content: '元素氩的符号是？', options: ['Al', 'Ar', 'F', 'Ca'], answer: 1, explanation: '氩的元素符号是 Ar（原子序数 18），注意第一个字母大写、第二个字母小写。' },
    { content: '氩对应的元素符号为？', options: ['Al', 'Ar', 'F', 'Ca'], answer: 1, explanation: '氩的元素符号是 Ar（原子序数 18），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 K 表示的元素是？', options: ['氧', '钾'], answer: 1, explanation: '元素符号「K」表示钾元素（原子序数 19）。' },
    { content: '符号 K 对应的元素名称是？', options: ['氧', '钾'], answer: 1, explanation: '元素符号「K」表示钾元素（原子序数 19）。' },
    { content: '化学上常用符号 K 表示的元素是？', options: ['氧', '钾'], answer: 1, explanation: '元素符号「K」表示钾元素（原子序数 19）。' },
    { content: '钾元素的元素符号是？', options: ['Hg', 'Pt', 'K', 'B'], answer: 2, explanation: '钾的元素符号是 K（原子序数 19），注意第一个字母大写、第二个字母小写。' },
    { content: '元素钾的符号是？', options: ['Hg', 'Pt', 'K', 'B'], answer: 2, explanation: '钾的元素符号是 K（原子序数 19），注意第一个字母大写、第二个字母小写。' },
    { content: '钾对应的元素符号为？', options: ['Hg', 'Pt', 'K', 'B'], answer: 2, explanation: '钾的元素符号是 K（原子序数 19），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Ca 表示的元素是？', options: ['氧', '钙'], answer: 1, explanation: '元素符号「Ca」表示钙元素（原子序数 20）。' },
    { content: '符号 Ca 对应的元素名称是？', options: ['氧', '钙'], answer: 1, explanation: '元素符号「Ca」表示钙元素（原子序数 20）。' },
    { content: '化学上常用符号 Ca 表示的元素是？', options: ['氧', '钙'], answer: 1, explanation: '元素符号「Ca」表示钙元素（原子序数 20）。' },
    { content: '钙元素的元素符号是？', options: ['Au', 'Ca', 'Sn', 'Al'], answer: 1, explanation: '钙的元素符号是 Ca（原子序数 20），注意第一个字母大写、第二个字母小写。' },
    { content: '元素钙的符号是？', options: ['Au', 'Ca', 'Sn', 'Al'], answer: 1, explanation: '钙的元素符号是 Ca（原子序数 20），注意第一个字母大写、第二个字母小写。' },
    { content: '钙对应的元素符号为？', options: ['Au', 'Ca', 'Sn', 'Al'], answer: 1, explanation: '钙的元素符号是 Ca（原子序数 20），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Mn 表示的元素是？', options: ['氧', '锰'], answer: 1, explanation: '元素符号「Mn」表示锰元素（原子序数 25）。' },
    { content: '符号 Mn 对应的元素名称是？', options: ['氧', '锰'], answer: 1, explanation: '元素符号「Mn」表示锰元素（原子序数 25）。' },
    { content: '化学上常用符号 Mn 表示的元素是？', options: ['氧', '锰'], answer: 1, explanation: '元素符号「Mn」表示锰元素（原子序数 25）。' },
    { content: '锰元素的元素符号是？', options: ['F', 'Li', 'Pt', 'Mn'], answer: 3, explanation: '锰的元素符号是 Mn（原子序数 25），注意第一个字母大写、第二个字母小写。' },
    { content: '元素锰的符号是？', options: ['F', 'Li', 'Pt', 'Mn'], answer: 3, explanation: '锰的元素符号是 Mn（原子序数 25），注意第一个字母大写、第二个字母小写。' },
    { content: '锰对应的元素符号为？', options: ['F', 'Li', 'Pt', 'Mn'], answer: 3, explanation: '锰的元素符号是 Mn（原子序数 25），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Fe 表示的元素是？', options: ['氧', '铁'], answer: 1, explanation: '元素符号「Fe」表示铁元素（原子序数 26）。' },
    { content: '符号 Fe 对应的元素名称是？', options: ['氧', '铁'], answer: 1, explanation: '元素符号「Fe」表示铁元素（原子序数 26）。' },
    { content: '化学上常用符号 Fe 表示的元素是？', options: ['氧', '铁'], answer: 1, explanation: '元素符号「Fe」表示铁元素（原子序数 26）。' },
    { content: '铁元素的元素符号是？', options: ['Ag', 'Zn', 'Fe', 'Pt'], answer: 2, explanation: '铁的元素符号是 Fe（原子序数 26），注意第一个字母大写、第二个字母小写。' },
    { content: '元素铁的符号是？', options: ['Ag', 'Zn', 'Fe', 'Pt'], answer: 2, explanation: '铁的元素符号是 Fe（原子序数 26），注意第一个字母大写、第二个字母小写。' },
    { content: '铁对应的元素符号为？', options: ['Ag', 'Zn', 'Fe', 'Pt'], answer: 2, explanation: '铁的元素符号是 Fe（原子序数 26），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Cu 表示的元素是？', options: ['铜', '氧'], answer: 0, explanation: '元素符号「Cu」表示铜元素（原子序数 29）。' },
    { content: '符号 Cu 对应的元素名称是？', options: ['铜', '氧'], answer: 0, explanation: '元素符号「Cu」表示铜元素（原子序数 29）。' },
    { content: '化学上常用符号 Cu 表示的元素是？', options: ['铜', '氧'], answer: 0, explanation: '元素符号「Cu」表示铜元素（原子序数 29）。' },
    { content: '铜元素的元素符号是？', options: ['Cu', 'Ar', 'Al', 'Au'], answer: 0, explanation: '铜的元素符号是 Cu（原子序数 29），注意第一个字母大写、第二个字母小写。' },
    { content: '元素铜的符号是？', options: ['Cu', 'Ar', 'Al', 'Au'], answer: 0, explanation: '铜的元素符号是 Cu（原子序数 29），注意第一个字母大写、第二个字母小写。' },
    { content: '铜对应的元素符号为？', options: ['Cu', 'Ar', 'Al', 'Au'], answer: 0, explanation: '铜的元素符号是 Cu（原子序数 29），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Zn 表示的元素是？', options: ['锌', '氧'], answer: 0, explanation: '元素符号「Zn」表示锌元素（原子序数 30）。' },
    { content: '符号 Zn 对应的元素名称是？', options: ['锌', '氧'], answer: 0, explanation: '元素符号「Zn」表示锌元素（原子序数 30）。' },
    { content: '化学上常用符号 Zn 表示的元素是？', options: ['锌', '氧'], answer: 0, explanation: '元素符号「Zn」表示锌元素（原子序数 30）。' },
    { content: '锌元素的元素符号是？', options: ['Ba', 'Na', 'Pb', 'Zn'], answer: 3, explanation: '锌的元素符号是 Zn（原子序数 30），注意第一个字母大写、第二个字母小写。' },
    { content: '元素锌的符号是？', options: ['Ba', 'Na', 'Pb', 'Zn'], answer: 3, explanation: '锌的元素符号是 Zn（原子序数 30），注意第一个字母大写、第二个字母小写。' },
    { content: '锌对应的元素符号为？', options: ['Ba', 'Na', 'Pb', 'Zn'], answer: 3, explanation: '锌的元素符号是 Zn（原子序数 30），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Br 表示的元素是？', options: ['溴', '氧'], answer: 0, explanation: '元素符号「Br」表示溴元素（原子序数 35）。' },
    { content: '符号 Br 对应的元素名称是？', options: ['溴', '氧'], answer: 0, explanation: '元素符号「Br」表示溴元素（原子序数 35）。' },
    { content: '化学上常用符号 Br 表示的元素是？', options: ['溴', '氧'], answer: 0, explanation: '元素符号「Br」表示溴元素（原子序数 35）。' },
    { content: '溴元素的元素符号是？', options: ['Br', 'C', 'Ag', 'Mg'], answer: 0, explanation: '溴的元素符号是 Br（原子序数 35），注意第一个字母大写、第二个字母小写。' },
    { content: '元素溴的符号是？', options: ['Br', 'C', 'Ag', 'Mg'], answer: 0, explanation: '溴的元素符号是 Br（原子序数 35），注意第一个字母大写、第二个字母小写。' },
    { content: '溴对应的元素符号为？', options: ['Br', 'C', 'Ag', 'Mg'], answer: 0, explanation: '溴的元素符号是 Br（原子序数 35），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Ag 表示的元素是？', options: ['氧', '银'], answer: 1, explanation: '元素符号「Ag」表示银元素（原子序数 47）。' },
    { content: '符号 Ag 对应的元素名称是？', options: ['氧', '银'], answer: 1, explanation: '元素符号「Ag」表示银元素（原子序数 47）。' },
    { content: '化学上常用符号 Ag 表示的元素是？', options: ['氧', '银'], answer: 1, explanation: '元素符号「Ag」表示银元素（原子序数 47）。' },
    { content: '银元素的元素符号是？', options: ['S', 'Ag', 'I', 'C'], answer: 1, explanation: '银的元素符号是 Ag（原子序数 47），注意第一个字母大写、第二个字母小写。' },
    { content: '元素银的符号是？', options: ['S', 'Ag', 'I', 'C'], answer: 1, explanation: '银的元素符号是 Ag（原子序数 47），注意第一个字母大写、第二个字母小写。' },
    { content: '银对应的元素符号为？', options: ['S', 'Ag', 'I', 'C'], answer: 1, explanation: '银的元素符号是 Ag（原子序数 47），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Sn 表示的元素是？', options: ['锡', '氧'], answer: 0, explanation: '元素符号「Sn」表示锡元素（原子序数 50）。' },
    { content: '符号 Sn 对应的元素名称是？', options: ['锡', '氧'], answer: 0, explanation: '元素符号「Sn」表示锡元素（原子序数 50）。' },
    { content: '化学上常用符号 Sn 表示的元素是？', options: ['锡', '氧'], answer: 0, explanation: '元素符号「Sn」表示锡元素（原子序数 50）。' },
    { content: '锡元素的元素符号是？', options: ['Mn', 'Si', 'Pb', 'Sn'], answer: 3, explanation: '锡的元素符号是 Sn（原子序数 50），注意第一个字母大写、第二个字母小写。' },
    { content: '元素锡的符号是？', options: ['Mn', 'Si', 'Pb', 'Sn'], answer: 3, explanation: '锡的元素符号是 Sn（原子序数 50），注意第一个字母大写、第二个字母小写。' },
    { content: '锡对应的元素符号为？', options: ['Mn', 'Si', 'Pb', 'Sn'], answer: 3, explanation: '锡的元素符号是 Sn（原子序数 50），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 I 表示的元素是？', options: ['氧', '碘'], answer: 1, explanation: '元素符号「I」表示碘元素（原子序数 53）。' },
    { content: '符号 I 对应的元素名称是？', options: ['氧', '碘'], answer: 1, explanation: '元素符号「I」表示碘元素（原子序数 53）。' },
    { content: '化学上常用符号 I 表示的元素是？', options: ['氧', '碘'], answer: 1, explanation: '元素符号「I」表示碘元素（原子序数 53）。' },
    { content: '碘元素的元素符号是？', options: ['I', 'Mg', 'Mn', 'Na'], answer: 0, explanation: '碘的元素符号是 I（原子序数 53），注意第一个字母大写、第二个字母小写。' },
    { content: '元素碘的符号是？', options: ['I', 'Mg', 'Mn', 'Na'], answer: 0, explanation: '碘的元素符号是 I（原子序数 53），注意第一个字母大写、第二个字母小写。' },
    { content: '碘对应的元素符号为？', options: ['I', 'Mg', 'Mn', 'Na'], answer: 0, explanation: '碘的元素符号是 I（原子序数 53），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Ba 表示的元素是？', options: ['氧', '钡'], answer: 1, explanation: '元素符号「Ba」表示钡元素（原子序数 56）。' },
    { content: '符号 Ba 对应的元素名称是？', options: ['氧', '钡'], answer: 1, explanation: '元素符号「Ba」表示钡元素（原子序数 56）。' },
    { content: '化学上常用符号 Ba 表示的元素是？', options: ['氧', '钡'], answer: 1, explanation: '元素符号「Ba」表示钡元素（原子序数 56）。' },
    { content: '钡元素的元素符号是？', options: ['Ba', 'Hg', 'Sn', 'B'], answer: 0, explanation: '钡的元素符号是 Ba（原子序数 56），注意第一个字母大写、第二个字母小写。' },
    { content: '元素钡的符号是？', options: ['Ba', 'Hg', 'Sn', 'B'], answer: 0, explanation: '钡的元素符号是 Ba（原子序数 56），注意第一个字母大写、第二个字母小写。' },
    { content: '钡对应的元素符号为？', options: ['Ba', 'Hg', 'Sn', 'B'], answer: 0, explanation: '钡的元素符号是 Ba（原子序数 56），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Pt 表示的元素是？', options: ['氧', '铂'], answer: 1, explanation: '元素符号「Pt」表示铂元素（原子序数 78）。' },
    { content: '符号 Pt 对应的元素名称是？', options: ['氧', '铂'], answer: 1, explanation: '元素符号「Pt」表示铂元素（原子序数 78）。' },
    { content: '化学上常用符号 Pt 表示的元素是？', options: ['氧', '铂'], answer: 1, explanation: '元素符号「Pt」表示铂元素（原子序数 78）。' },
    { content: '铂元素的元素符号是？', options: ['Mg', 'Pt', 'Ba', 'S'], answer: 1, explanation: '铂的元素符号是 Pt（原子序数 78），注意第一个字母大写、第二个字母小写。' },
    { content: '元素铂的符号是？', options: ['Mg', 'Pt', 'Ba', 'S'], answer: 1, explanation: '铂的元素符号是 Pt（原子序数 78），注意第一个字母大写、第二个字母小写。' },
    { content: '铂对应的元素符号为？', options: ['Mg', 'Pt', 'Ba', 'S'], answer: 1, explanation: '铂的元素符号是 Pt（原子序数 78），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Au 表示的元素是？', options: ['金', '氧'], answer: 0, explanation: '元素符号「Au」表示金元素（原子序数 79）。' },
    { content: '符号 Au 对应的元素名称是？', options: ['金', '氧'], answer: 0, explanation: '元素符号「Au」表示金元素（原子序数 79）。' },
    { content: '化学上常用符号 Au 表示的元素是？', options: ['金', '氧'], answer: 0, explanation: '元素符号「Au」表示金元素（原子序数 79）。' },
    { content: '金元素的元素符号是？', options: ['Au', 'Ag', 'B', 'He'], answer: 0, explanation: '金的元素符号是 Au（原子序数 79），注意第一个字母大写、第二个字母小写。' },
    { content: '元素金的符号是？', options: ['Au', 'Ag', 'B', 'He'], answer: 0, explanation: '金的元素符号是 Au（原子序数 79），注意第一个字母大写、第二个字母小写。' },
    { content: '金对应的元素符号为？', options: ['Au', 'Ag', 'B', 'He'], answer: 0, explanation: '金的元素符号是 Au（原子序数 79），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Hg 表示的元素是？', options: ['氧', '汞'], answer: 1, explanation: '元素符号「Hg」表示汞元素（原子序数 80）。' },
    { content: '符号 Hg 对应的元素名称是？', options: ['氧', '汞'], answer: 1, explanation: '元素符号「Hg」表示汞元素（原子序数 80）。' },
    { content: '化学上常用符号 Hg 表示的元素是？', options: ['氧', '汞'], answer: 1, explanation: '元素符号「Hg」表示汞元素（原子序数 80）。' },
    { content: '汞元素的元素符号是？', options: ['Hg', 'H', 'I', 'P'], answer: 0, explanation: '汞的元素符号是 Hg（原子序数 80），注意第一个字母大写、第二个字母小写。' },
    { content: '元素汞的符号是？', options: ['Hg', 'H', 'I', 'P'], answer: 0, explanation: '汞的元素符号是 Hg（原子序数 80），注意第一个字母大写、第二个字母小写。' },
    { content: '汞对应的元素符号为？', options: ['Hg', 'H', 'I', 'P'], answer: 0, explanation: '汞的元素符号是 Hg（原子序数 80），注意第一个字母大写、第二个字母小写。' },
    { content: '元素符号 Pb 表示的元素是？', options: ['氧', '铅'], answer: 1, explanation: '元素符号「Pb」表示铅元素（原子序数 82）。' },
    { content: '符号 Pb 对应的元素名称是？', options: ['氧', '铅'], answer: 1, explanation: '元素符号「Pb」表示铅元素（原子序数 82）。' },
    { content: '化学上常用符号 Pb 表示的元素是？', options: ['氧', '铅'], answer: 1, explanation: '元素符号「Pb」表示铅元素（原子序数 82）。' },
    { content: '铅元素的元素符号是？', options: ['Br', 'Cl', 'Li', 'Pb'], answer: 3, explanation: '铅的元素符号是 Pb（原子序数 82），注意第一个字母大写、第二个字母小写。' },
    { content: '元素铅的符号是？', options: ['Br', 'Cl', 'Li', 'Pb'], answer: 3, explanation: '铅的元素符号是 Pb（原子序数 82），注意第一个字母大写、第二个字母小写。' },
    { content: '铅对应的元素符号为？', options: ['Br', 'Cl', 'Li', 'Pb'], answer: 3, explanation: '铅的元素符号是 Pb（原子序数 82），注意第一个字母大写、第二个字母小写。' },
    { content: '下列表示氦元素的符号中，正确的是？', options: ['he', 'He', 'hE', 'HE'], answer: 1, explanation: '氦的元素符号是 He。' },
    { content: '下列表示锂元素的符号中，正确的是？', options: ['li', 'Li', 'lI', 'LI'], answer: 1, explanation: '锂的元素符号是 Li。' },
    { content: '下列表示铍元素的符号中，正确的是？', options: ['Be', 'be', 'BE', 'bE'], answer: 0, explanation: '铍的元素符号是 Be。' },
    { content: '下列表示氖元素的符号中，正确的是？', options: ['Ne', 'NE', 'nE', 'ne'], answer: 0, explanation: '氖的元素符号是 Ne。' },
    { content: '下列表示钠元素的符号中，正确的是？', options: ['nA', 'Na', 'NA', 'na'], answer: 1, explanation: '钠的元素符号是 Na。' },
    { content: '下列表示镁元素的符号中，正确的是？', options: ['MG', 'mg', 'mG', 'Mg'], answer: 3, explanation: '镁的元素符号是 Mg。' },
    { content: '下列表示铝元素的符号中，正确的是？', options: ['AL', 'al', 'aL', 'Al'], answer: 3, explanation: '铝的元素符号是 Al。' },
    { content: '下列表示硅元素的符号中，正确的是？', options: ['sI', 'SI', 'Si', 'si'], answer: 2, explanation: '硅的元素符号是 Si。' },
    { content: '下列表示氯元素的符号中，正确的是？', options: ['CL', 'cL', 'Cl', 'cl'], answer: 2, explanation: '氯的元素符号是 Cl。' },
    { content: '下列表示氩元素的符号中，正确的是？', options: ['Ar', 'AR', 'aR', 'ar'], answer: 0, explanation: '氩的元素符号是 Ar。' },
    { content: '下列表示钙元素的符号中，正确的是？', options: ['cA', 'Ca', 'CA', 'ca'], answer: 1, explanation: '钙的元素符号是 Ca。' },
    { content: '下列表示锰元素的符号中，正确的是？', options: ['Mn', 'MN', 'mn', 'mN'], answer: 0, explanation: '锰的元素符号是 Mn。' },
    { content: '下列表示铁元素的符号中，正确的是？', options: ['fE', 'Fe', 'fe', 'FE'], answer: 1, explanation: '铁的元素符号是 Fe。' },
    { content: '下列表示铜元素的符号中，正确的是？', options: ['Cu', 'cU', 'CU', 'cu'], answer: 0, explanation: '铜的元素符号是 Cu。' },
    { content: '下列表示锌元素的符号中，正确的是？', options: ['zn', 'Zn', 'ZN', 'zN'], answer: 1, explanation: '锌的元素符号是 Zn。' },
    { content: '下列表示溴元素的符号中，正确的是？', options: ['Br', 'bR', 'br', 'BR'], answer: 0, explanation: '溴的元素符号是 Br。' },
    { content: '下列表示银元素的符号中，正确的是？', options: ['aG', 'ag', 'AG', 'Ag'], answer: 3, explanation: '银的元素符号是 Ag。' },
    { content: '下列表示锡元素的符号中，正确的是？', options: ['Sn', 'SN', 'sn', 'sN'], answer: 0, explanation: '锡的元素符号是 Sn。' },
    { content: '下列表示钡元素的符号中，正确的是？', options: ['Ba', 'BA', 'ba', 'bA'], answer: 0, explanation: '钡的元素符号是 Ba。' },
    { content: '下列表示铂元素的符号中，正确的是？', options: ['PT', 'pt', 'pT', 'Pt'], answer: 3, explanation: '铂的元素符号是 Pt。' },
    { content: '下列表示金元素的符号中，正确的是？', options: ['Au', 'aU', 'au', 'AU'], answer: 0, explanation: '金的元素符号是 Au。' },
    { content: '下列表示汞元素的符号中，正确的是？', options: ['HG', 'Hg', 'hG', 'hg'], answer: 1, explanation: '汞的元素符号是 Hg。' },
    { content: '下列表示铅元素的符号中，正确的是？', options: ['pb', 'Pb', 'PB', 'pB'], answer: 1, explanation: '铅的元素符号是 Pb。' },
    { content: '碳元素的相对原子质量约为？', options: ['16', '23', '14', '12'], answer: 3, explanation: '碳的相对原子质量约为 12（C，原子序数 6），该值是比值、单位为 1。' },
    { content: '查表可知，碳的相对原子质量约是？', options: ['16', '23', '14', '12'], answer: 3, explanation: '碳的相对原子质量约为 12（C，原子序数 6），该值是比值、单位为 1。' },
    { content: '氢元素的相对原子质量约为？', options: ['2', '1.5', '1', '0.5'], answer: 2, explanation: '氢的相对原子质量约为 1（H，原子序数 1），该值是比值、单位为 1。' },
    { content: '查表可知，氢的相对原子质量约是？', options: ['2', '1.5', '1', '0.5'], answer: 2, explanation: '氢的相对原子质量约为 1（H，原子序数 1），该值是比值、单位为 1。' },
    { content: '氧元素的相对原子质量约为？', options: ['12', '32', '14', '16'], answer: 3, explanation: '氧的相对原子质量约为 16（O，原子序数 8），该值是比值、单位为 1。' },
    { content: '查表可知，氧的相对原子质量约是？', options: ['12', '32', '14', '16'], answer: 3, explanation: '氧的相对原子质量约为 16（O，原子序数 8），该值是比值、单位为 1。' },
    { content: '氮元素的相对原子质量约为？', options: ['14', '12', '24', '16'], answer: 0, explanation: '氮的相对原子质量约为 14（N，原子序数 7），该值是比值、单位为 1。' },
    { content: '查表可知，氮的相对原子质量约是？', options: ['14', '12', '24', '16'], answer: 0, explanation: '氮的相对原子质量约为 14（N，原子序数 7），该值是比值、单位为 1。' },
    { content: '钠元素的相对原子质量约为？', options: ['22', '35.5', '23', '24'], answer: 2, explanation: '钠的相对原子质量约为 23（Na，原子序数 11），该值是比值、单位为 1。' },
    { content: '查表可知，钠的相对原子质量约是？', options: ['22', '35.5', '23', '24'], answer: 2, explanation: '钠的相对原子质量约为 23（Na，原子序数 11），该值是比值、单位为 1。' },
    { content: '镁元素的相对原子质量约为？', options: ['16', '23', '35.5', '24'], answer: 3, explanation: '镁的相对原子质量约为 24（Mg，原子序数 12），该值是比值、单位为 1。' },
    { content: '查表可知，镁的相对原子质量约是？', options: ['16', '23', '35.5', '24'], answer: 3, explanation: '镁的相对原子质量约为 24（Mg，原子序数 12），该值是比值、单位为 1。' },
    { content: '铝元素的相对原子质量约为？', options: ['28', '29', '27', '32'], answer: 2, explanation: '铝的相对原子质量约为 27（Al，原子序数 13），该值是比值、单位为 1。' },
    { content: '查表可知，铝的相对原子质量约是？', options: ['28', '29', '27', '32'], answer: 2, explanation: '铝的相对原子质量约为 27（Al，原子序数 13），该值是比值、单位为 1。' },
    { content: '硫元素的相对原子质量约为？', options: ['35.5', '27', '65', '32'], answer: 3, explanation: '硫的相对原子质量约为 32（S，原子序数 16），该值是比值、单位为 1。' },
    { content: '查表可知，硫的相对原子质量约是？', options: ['35.5', '27', '65', '32'], answer: 3, explanation: '硫的相对原子质量约为 32（S，原子序数 16），该值是比值、单位为 1。' },
    { content: '氯元素的相对原子质量约为？', options: ['40', '32', '64', '35.5'], answer: 3, explanation: '氯的相对原子质量约为 35.5（Cl，原子序数 17），该值是比值、单位为 1。' },
    { content: '查表可知，氯的相对原子质量约是？', options: ['40', '32', '64', '35.5'], answer: 3, explanation: '氯的相对原子质量约为 35.5（Cl，原子序数 17），该值是比值、单位为 1。' },
    { content: '钾元素的相对原子质量约为？', options: ['24', '65', '39', '35.5'], answer: 2, explanation: '钾的相对原子质量约为 39（K，原子序数 19），该值是比值、单位为 1。' },
    { content: '查表可知，钾的相对原子质量约是？', options: ['24', '65', '39', '35.5'], answer: 2, explanation: '钾的相对原子质量约为 39（K，原子序数 19），该值是比值、单位为 1。' },
    { content: '钙元素的相对原子质量约为？', options: ['42', '65', '40', '35.5'], answer: 2, explanation: '钙的相对原子质量约为 40（Ca，原子序数 20），该值是比值、单位为 1。' },
    { content: '查表可知，钙的相对原子质量约是？', options: ['42', '65', '40', '35.5'], answer: 2, explanation: '钙的相对原子质量约为 40（Ca，原子序数 20），该值是比值、单位为 1。' },
    { content: '铁元素的相对原子质量约为？', options: ['56', '39', '57', '65'], answer: 0, explanation: '铁的相对原子质量约为 56（Fe，原子序数 26），该值是比值、单位为 1。' },
    { content: '查表可知，铁的相对原子质量约是？', options: ['56', '39', '57', '65'], answer: 0, explanation: '铁的相对原子质量约为 56（Fe，原子序数 26），该值是比值、单位为 1。' },
    { content: '铜元素的相对原子质量约为？', options: ['64', '35.5', '40', '66'], answer: 0, explanation: '铜的相对原子质量约为 64（Cu，原子序数 29），该值是比值、单位为 1。' },
    { content: '查表可知，铜的相对原子质量约是？', options: ['64', '35.5', '40', '66'], answer: 0, explanation: '铜的相对原子质量约为 64（Cu，原子序数 29），该值是比值、单位为 1。' },
    { content: '锌元素的相对原子质量约为？', options: ['65', '35.5', '40', '56'], answer: 0, explanation: '锌的相对原子质量约为 65（Zn，原子序数 30），该值是比值、单位为 1。' },
    { content: '查表可知，锌的相对原子质量约是？', options: ['65', '35.5', '40', '56'], answer: 0, explanation: '锌的相对原子质量约为 65（Zn，原子序数 30），该值是比值、单位为 1。' },
    { content: '银元素的相对原子质量约为？', options: ['110', '65', '109', '108'], answer: 3, explanation: '银的相对原子质量约为 108（Ag，原子序数 47），该值是比值、单位为 1。' },
    { content: '查表可知，银的相对原子质量约是？', options: ['110', '65', '109', '108'], answer: 3, explanation: '银的相对原子质量约为 108（Ag，原子序数 47），该值是比值、单位为 1。' },
    { content: '地壳中含量最多的金属元素是？', options: ['钠', '钙', '铝', '铁'], answer: 2, explanation: '地壳中金属元素含量前几位是铝、铁、钙、钠，铝排第一。' },
    { content: '空气中体积分数约占 21% 的气体是？', options: ['稀有气体', '氮气', '氧气', '二氧化碳'], answer: 2, explanation: '空气中氧气约占 21%，氮气约占 78%。' },
    { content: '密度最小的气体是？', options: ['氧气', '氢气', '氮气', '氦气'], answer: 1, explanation: '氢气相对分子质量只有 2，是密度最小的气体。' },
    { content: '天然存在的最硬物质是？', options: ['石英', '石墨', '玻璃', '金刚石'], answer: 3, explanation: '金刚石是天然存在最硬的物质，可用于切割玻璃、做钻头。' },
    { content: '地壳中含量第二多的元素是？', options: ['硅', '钙', '铁', '铝'], answer: 0, explanation: '地壳中元素含量：氧 > 硅 > 铝 > 铁，硅排第二。' },
    { content: '地壳中含量第二多的金属元素是？', options: ['钙', '铝', '铁', '钠'], answer: 2, explanation: '地壳中金属元素含量铝第一、铁第二。' },
    { content: '铁制品生锈的条件是？', options: ['同时与氧气和水接触', '只与氧气接触', '只与水接触', '与氮气接触'], answer: 0, explanation: '铁生锈需要氧气和水共同作用，缺一不可。' },
    { content: '下列气体不属于空气污染物的是？', options: ['二氧化硫', '二氧化碳', '二氧化氮', 'PM2.5'], answer: 1, explanation: '空气污染物主要是 SO₂、NO₂、CO、臭氧和可吸入颗粒物；CO₂ 目前不计入空气污染物。' },
    { content: '导致温室效应增强的主要气体是？', options: ['二氧化碳', '氮气', '氧气', '稀有气体'], answer: 0, explanation: 'CO₂ 能吸收地面反射的热辐射，含量升高使温室效应增强。' },
  ],
  'element_forest:2': [
    { content: '下列元素中属于金属元素的是？', options: ['钠', '氧', '氯', '硫'], answer: 0, explanation: '钠是金属元素，氧、氯、硫均为非金属元素。' },
    { content: '化合物中氧元素通常显的化合价是？', options: ['-2', '+2', '-1', '0'], answer: 0, explanation: '氧在大多数化合物中显 -2 价，过氧化物中为 -1 价。' },
    { content: '下列物质属于单质的是？', options: ['水', '氧气', '二氧化碳', '氯化钠'], answer: 1, explanation: '氧气由氧元素一种元素组成，属于单质。' },
    { content: '氯化钠的化学式是？', options: ['NaCl', 'NaOH', 'HCl', 'Na₂CO₃'], answer: 0, explanation: '钠显 +1 价、氯显 -1 价，按 1:1 组成 NaCl。' },
    { content: '二氧化碳中碳元素的化合价为？', options: ['+2', '+4', '-4', '0'], answer: 1, explanation: '氧为 -2 价，化合物化合价代数和为 0，故碳为 +4 价。' },
    { content: '下列元素中非金属性最强的是？', options: ['氟', '氯', '溴', '碘'], answer: 0, explanation: '同主族从上到下非金属性减弱，氟最强。' },
    { content: '单质氧的化学式是？', options: ['O2', 'O', 'O3', 'O4'], answer: 0, explanation: '氧气由 O2 分子构成；O3 是臭氧。' },
    { content: '表示 2 个氢原子的是？', options: ['2H', 'H2', '2H2', 'H2O'], answer: 0, explanation: '元素符号前加数字表示原子个数；H2 表示一个氢分子。' },
    { content: '下列属于同一种元素的是？', options: ['H2O 与 H2', 'CO 与 CO2', 'O2 与 O3', 'Fe2O3 与 Fe3O4'], answer: 0, explanation: '元素是质子数相同的一类原子的总称，H2O 与 H2 都含氢元素；其余各组互为不同化合物或同素异形体，不算同种元素。' },
    { content: '钾的元素符号是？', options: ['K', 'P', 'Ka', 'Pt'], answer: 0, explanation: 'K 来自拉丁文 Kalium，是钾。' },
    { content: '水（H₂O）中氧元素的化合价是？', options: ['-2', '-1', '+1', '+2'], answer: 0, explanation: '氢显 +1 价，化合物化合价代数和为 0，故氧显 -2 价。' },
    { content: '下列化学式书写正确的是？', options: ['NaCl', 'Na₂Cl', 'NaCl₂', 'Na₃Cl'], answer: 0, explanation: '钠 +1 价、氯 -1 价，按 1:1 结合写作 NaCl。' },
    { content: '已知铁显 +3 价、氧显 -2 价，氧化铁的化学式为？', options: ['Fe₂O₃', 'FeO', 'Fe₃O₂', 'FeO₂'], answer: 0, explanation: 'Fe³⁺ 与 O²⁻ 按 2:3 结合使化合价代数和为 0，得 Fe₂O₃。' },
    { content: '下列物质既是纯净物又是化合物的是？', options: ['液态氧', '蒸馏水', '食盐水', '空气'], answer: 1, explanation: '蒸馏水是纯净的 H₂O，由两种元素组成；液态氧是单质，食盐水与空气是混合物。' },
    { content: '过氧化氢（H₂O₂）中氧元素的化合价是？', options: ['-1', '-2', '+1', '0'], answer: 0, explanation: '过氧化物中氢为 +1 价，故氧为 -1 价，不同于普通氧化物的 -2 价。' },
    { content: '下列元素中属于非金属元素的是？', options: ['汞', '溴', '钙', '铝'], answer: 1, explanation: '溴（Br）是非金属，也是常温下唯一呈液态的非金属单质；汞、钙、铝均为金属。' },
    { content: '符号「3Fe」表示的含义是？', options: ['3 个铁原子', '3 个铁元素', '3 个铁分子', '铁的相对原子质量为 3'], answer: 0, explanation: '元素符号前的数字表示原子个数，元素只论种类不论个数。' },
    { content: '高锰酸钾（KMnO₄）中锰元素的化合价是？', options: ['+7', '+6', '+4', '+2'], answer: 0, explanation: 'K 为 +1、O 为 -2，设 Mn 为 x：+1 + x + 4×(-2) = 0，得 x = +7。' },
    { content: '符号 2H 的含义是？', options: ['1 个氢分子', '2 个氢原子', '2 个氢分子', '2 个氢元素'], answer: 1, explanation: '符号前数字表示原子个数，元素只论种类不论个数。' },
    { content: '符号 H₂ 的含义是？', options: ['1 个氢分子（由 2 个氢原子构成）', '1 个氢原子', '2 个氢分子', '2 个氢原子'], answer: 0, explanation: 'H₂ 表示一个氢分子；右下角数字表示分子中的原子个数。' },
    { content: '符号 2H₂ 的含义是？', options: ['4 个氢原子', '2 个氢原子', '1 个氢分子', '2 个氢分子'], answer: 3, explanation: '符号前的 2 表示 2 个分子，每个分子含 2 个原子。' },
    { content: '符号 2O 的含义是？', options: ['2 个氧分子', '1 个氧分子', '2 个氧原子', '2 个氧元素'], answer: 2, explanation: '符号前数字表示原子个数，元素只论种类不论个数。' },
    { content: '符号 O₂ 的含义是？', options: ['2 个氧原子', '2 个氧分子', '1 个氧分子（由 2 个氧原子构成）', '1 个氧原子'], answer: 2, explanation: 'O₂ 表示一个氧分子；右下角数字表示分子中的原子个数。' },
    { content: '符号 2O₂ 的含义是？', options: ['2 个氧原子', '4 个氧原子', '1 个氧分子', '2 个氧分子'], answer: 3, explanation: '符号前的 2 表示 2 个分子，每个分子含 2 个原子。' },
    { content: '符号 2N 的含义是？', options: ['1 个氮分子', '2 个氮原子', '2 个氮分子', '2 个氮元素'], answer: 1, explanation: '符号前数字表示原子个数，元素只论种类不论个数。' },
    { content: '符号 N₂ 的含义是？', options: ['2 个氮原子', '1 个氮原子', '2 个氮分子', '1 个氮分子（由 2 个氮原子构成）'], answer: 3, explanation: 'N₂ 表示一个氮分子；右下角数字表示分子中的原子个数。' },
    { content: '符号 2N₂ 的含义是？', options: ['4 个氮原子', '2 个氮分子', '1 个氮分子', '2 个氮原子'], answer: 1, explanation: '符号前的 2 表示 2 个分子，每个分子含 2 个原子。' },
    { content: '符号 2Cl 的含义是？', options: ['2 个氯元素', '2 个氯分子', '1 个氯分子', '2 个氯原子'], answer: 3, explanation: '符号前数字表示原子个数，元素只论种类不论个数。' },
    { content: '符号 Cl₂ 的含义是？', options: ['2 个氯分子', '2 个氯原子', '1 个氯原子', '1 个氯分子（由 2 个氯原子构成）'], answer: 3, explanation: 'Cl₂ 表示一个氯分子；右下角数字表示分子中的原子个数。' },
    { content: '符号 2Cl₂ 的含义是？', options: ['2 个氯分子', '4 个氯原子', '1 个氯分子', '2 个氯原子'], answer: 0, explanation: '符号前的 2 表示 2 个分子，每个分子含 2 个原子。' },
    { content: '符号 2Na 的含义是？', options: ['1 个钠原子', '2 个钠原子', '2 个钠元素', '钠的相对原子质量为 2', '2 个钠分子'], answer: 1, explanation: '元素符号前面的数字表示原子个数，2Na 表示 2 个钠原子；元素只论种类不论个数。' },
    { content: '符号 3Na 的含义是？', options: ['钠的相对原子质量为 3', '3 个钠原子', '1 个钠原子', '3 个钠分子', '3 个钠元素'], answer: 1, explanation: '元素符号前面的数字表示原子个数，3Na 表示 3 个钠原子；元素只论种类不论个数。' },
    { content: '符号 4Na 的含义是？', options: ['4 个钠元素', '4 个钠原子', '钠的相对原子质量为 4', '1 个钠原子', '4 个钠分子'], answer: 1, explanation: '元素符号前面的数字表示原子个数，4Na 表示 4 个钠原子；元素只论种类不论个数。' },
    { content: '符号 2K 的含义是？', options: ['2 个钾原子', '1 个钾原子', '2 个钾元素', '2 个钾分子', '钾的相对原子质量为 2'], answer: 0, explanation: '元素符号前面的数字表示原子个数，2K 表示 2 个钾原子；元素只论种类不论个数。' },
    { content: '符号 3K 的含义是？', options: ['3 个钾原子', '3 个钾元素', '3 个钾分子', '钾的相对原子质量为 3', '1 个钾原子'], answer: 0, explanation: '元素符号前面的数字表示原子个数，3K 表示 3 个钾原子；元素只论种类不论个数。' },
    { content: '符号 4K 的含义是？', options: ['钾的相对原子质量为 4', '4 个钾分子', '4 个钾原子', '4 个钾元素', '1 个钾原子'], answer: 2, explanation: '元素符号前面的数字表示原子个数，4K 表示 4 个钾原子；元素只论种类不论个数。' },
    { content: '符号 2Fe 的含义是？', options: ['1 个铁原子', '2 个铁原子', '铁的相对原子质量为 2', '2 个铁分子', '2 个铁元素'], answer: 1, explanation: '元素符号前面的数字表示原子个数，2Fe 表示 2 个铁原子；元素只论种类不论个数。' },
    { content: '符号 3Fe 的含义是？', options: ['3 个铁元素', '铁的相对原子质量为 3', '1 个铁原子', '3 个铁原子', '3 个铁分子'], answer: 3, explanation: '元素符号前面的数字表示原子个数，3Fe 表示 3 个铁原子；元素只论种类不论个数。' },
    { content: '符号 4Fe 的含义是？', options: ['铁的相对原子质量为 4', '4 个铁元素', '4 个铁分子', '4 个铁原子', '1 个铁原子'], answer: 3, explanation: '元素符号前面的数字表示原子个数，4Fe 表示 4 个铁原子；元素只论种类不论个数。' },
    { content: '符号 2Ca 的含义是？', options: ['2 个钙元素', '2 个钙分子', '钙的相对原子质量为 2', '2 个钙原子', '1 个钙原子'], answer: 3, explanation: '元素符号前面的数字表示原子个数，2Ca 表示 2 个钙原子；元素只论种类不论个数。' },
    { content: '符号 3Ca 的含义是？', options: ['1 个钙原子', '3 个钙分子', '钙的相对原子质量为 3', '3 个钙原子', '3 个钙元素'], answer: 3, explanation: '元素符号前面的数字表示原子个数，3Ca 表示 3 个钙原子；元素只论种类不论个数。' },
    { content: '符号 4Ca 的含义是？', options: ['1 个钙原子', '4 个钙原子', '4 个钙元素', '4 个钙分子', '钙的相对原子质量为 4'], answer: 1, explanation: '元素符号前面的数字表示原子个数，4Ca 表示 4 个钙原子；元素只论种类不论个数。' },
    { content: '符号 2Mg 的含义是？', options: ['2 个镁元素', '2 个镁原子', '1 个镁原子', '镁的相对原子质量为 2', '2 个镁分子'], answer: 1, explanation: '元素符号前面的数字表示原子个数，2Mg 表示 2 个镁原子；元素只论种类不论个数。' },
    { content: '符号 3Mg 的含义是？', options: ['3 个镁分子', '3 个镁元素', '3 个镁原子', '1 个镁原子', '镁的相对原子质量为 3'], answer: 2, explanation: '元素符号前面的数字表示原子个数，3Mg 表示 3 个镁原子；元素只论种类不论个数。' },
    { content: '符号 4Mg 的含义是？', options: ['4 个镁分子', '1 个镁原子', '镁的相对原子质量为 4', '4 个镁元素', '4 个镁原子'], answer: 4, explanation: '元素符号前面的数字表示原子个数，4Mg 表示 4 个镁原子；元素只论种类不论个数。' },
    { content: '符号 2Al 的含义是？', options: ['2 个铝元素', '1 个铝原子', '2 个铝原子', '铝的相对原子质量为 2', '2 个铝分子'], answer: 2, explanation: '元素符号前面的数字表示原子个数，2Al 表示 2 个铝原子；元素只论种类不论个数。' },
    { content: '符号 3Al 的含义是？', options: ['3 个铝元素', '铝的相对原子质量为 3', '1 个铝原子', '3 个铝分子', '3 个铝原子'], answer: 4, explanation: '元素符号前面的数字表示原子个数，3Al 表示 3 个铝原子；元素只论种类不论个数。' },
    { content: '符号 4Al 的含义是？', options: ['1 个铝原子', '4 个铝原子', '4 个铝分子', '4 个铝元素', '铝的相对原子质量为 4'], answer: 1, explanation: '元素符号前面的数字表示原子个数，4Al 表示 4 个铝原子；元素只论种类不论个数。' },
    { content: '符号 2Cu 的含义是？', options: ['2 个铜原子', '2 个铜分子', '2 个铜元素', '铜的相对原子质量为 2', '1 个铜原子'], answer: 0, explanation: '元素符号前面的数字表示原子个数，2Cu 表示 2 个铜原子；元素只论种类不论个数。' },
    { content: '符号 3Cu 的含义是？', options: ['3 个铜元素', '1 个铜原子', '3 个铜分子', '3 个铜原子', '铜的相对原子质量为 3'], answer: 3, explanation: '元素符号前面的数字表示原子个数，3Cu 表示 3 个铜原子；元素只论种类不论个数。' },
    { content: '符号 4Cu 的含义是？', options: ['4 个铜分子', '1 个铜原子', '4 个铜元素', '铜的相对原子质量为 4', '4 个铜原子'], answer: 4, explanation: '元素符号前面的数字表示原子个数，4Cu 表示 4 个铜原子；元素只论种类不论个数。' },
    { content: '符号 2Zn 的含义是？', options: ['2 个锌分子', '2 个锌原子', '1 个锌原子', '锌的相对原子质量为 2', '2 个锌元素'], answer: 1, explanation: '元素符号前面的数字表示原子个数，2Zn 表示 2 个锌原子；元素只论种类不论个数。' },
    { content: '符号 3Zn 的含义是？', options: ['3 个锌原子', '3 个锌元素', '3 个锌分子', '1 个锌原子', '锌的相对原子质量为 3'], answer: 0, explanation: '元素符号前面的数字表示原子个数，3Zn 表示 3 个锌原子；元素只论种类不论个数。' },
    { content: '符号 4Zn 的含义是？', options: ['1 个锌原子', '锌的相对原子质量为 4', '4 个锌分子', '4 个锌元素', '4 个锌原子'], answer: 4, explanation: '元素符号前面的数字表示原子个数，4Zn 表示 4 个锌原子；元素只论种类不论个数。' },
    { content: '「2 个氢分子」用化学符号表示为？', options: ['H', 'H₂', '2H₂', '2H'], answer: 2, explanation: '2 个氢分子即 2H₂；H₂ 是 1 个分子，2H 是 2 个原子。' },
    { content: '「2 个氧分子」用化学符号表示为？', options: ['O₂', 'O', '2O₂', '2O'], answer: 2, explanation: '2 个氧分子即 2O₂；O₂ 是 1 个分子，2O 是 2 个原子。' },
    { content: '「2 个氮分子」用化学符号表示为？', options: ['N₂', '2N', '2N₂', 'N'], answer: 2, explanation: '2 个氮分子即 2N₂；N₂ 是 1 个分子，2N 是 2 个原子。' },
    { content: '「2 个氯分子」用化学符号表示为？', options: ['2Cl', 'Cl', 'Cl₂', '2Cl₂'], answer: 3, explanation: '2 个氯分子即 2Cl₂；Cl₂ 是 1 个分子，2Cl 是 2 个原子。' },
    { content: '下列物质中属于单质的是？', options: ['氧气', '洁净的空气', '氧化铜', '汽水'], answer: 0, explanation: '氧气由同种元素组成的纯净物，是单质；其余不是单质。' },
    { content: '氧气属于？', options: ['氧化物', '单质', '混合物', '化合物'], answer: 1, explanation: '氧气是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '氮气属于？', options: ['单质', '混合物', '化合物', '氧化物'], answer: 0, explanation: '氮气是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '氢气属于？', options: ['单质', '氧化物', '混合物', '化合物'], answer: 0, explanation: '氢气是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '铁属于？', options: ['化合物', '单质', '氧化物', '混合物'], answer: 1, explanation: '铁是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '铜属于？', options: ['化合物', '氧化物', '单质', '混合物'], answer: 2, explanation: '铜是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '硫属于？', options: ['单质', '化合物', '氧化物', '混合物'], answer: 0, explanation: '硫是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '红磷属于？', options: ['单质', '氧化物', '化合物', '混合物'], answer: 0, explanation: '红磷是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '氦气属于？', options: ['混合物', '化合物', '单质', '氧化物'], answer: 2, explanation: '氦气是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '金刚石属于？', options: ['混合物', '氧化物', '单质', '化合物'], answer: 2, explanation: '金刚石是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '石墨属于？', options: ['混合物', '化合物', '氧化物', '单质'], answer: 3, explanation: '石墨是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '水银属于？', options: ['化合物', '单质', '混合物', '氧化物'], answer: 1, explanation: '水银是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '液氧属于？', options: ['化合物', '氧化物', '混合物', '单质'], answer: 3, explanation: '液氧是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '臭氧属于？', options: ['氧化物', '化合物', '混合物', '单质'], answer: 3, explanation: '臭氧是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '锌属于？', options: ['氧化物', '混合物', '化合物', '单质'], answer: 3, explanation: '锌是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '银属于？', options: ['混合物', '化合物', '氧化物', '单质'], answer: 3, explanation: '银是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '白磷属于？', options: ['单质', '氧化物', '化合物', '混合物'], answer: 0, explanation: '白磷是单质。单质与化合物是纯净物下的两类，混合物不属于其中。' },
    { content: '下列属于化合物的是？', options: ['牛奶', '盐酸', '自来水', '碳酸钙'], answer: 3, explanation: '碳酸钙由不同种元素组成的纯净物，是化合物；其余不是化合物。' },
    { content: '碳酸钙属于？', options: ['单质', '氧化物', '混合物', '化合物'], answer: 3, explanation: '碳酸钙由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '氯酸钾属于？', options: ['单质', '化合物', '混合物', '氧化物'], answer: 1, explanation: '氯酸钾由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '高锰酸钾属于？', options: ['混合物', '氧化物', '单质', '化合物'], answer: 3, explanation: '高锰酸钾由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '硫酸属于？', options: ['单质', '化合物', '氧化物', '混合物'], answer: 1, explanation: '硫酸由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '氢氧化钠属于？', options: ['单质', '氧化物', '化合物', '混合物'], answer: 2, explanation: '氢氧化钠由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '碳酸钠属于？', options: ['化合物', '单质', '氧化物', '混合物'], answer: 0, explanation: '碳酸钠由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '硫酸铜属于？', options: ['单质', '混合物', '氧化物', '化合物'], answer: 3, explanation: '硫酸铜由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '乙醇属于？', options: ['氧化物', '化合物', '单质', '混合物'], answer: 1, explanation: '乙醇由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '甲烷属于？', options: ['化合物', '混合物', '单质', '氧化物'], answer: 0, explanation: '甲烷由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '氨气属于？', options: ['化合物', '氧化物', '混合物', '单质'], answer: 0, explanation: '氨气由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '熟石灰属于？', options: ['化合物', '单质', '氧化物', '混合物'], answer: 0, explanation: '熟石灰由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '胆矾属于？', options: ['单质', '混合物', '化合物', '氧化物'], answer: 2, explanation: '胆矾由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '醋酸属于？', options: ['混合物', '氧化物', '化合物', '单质'], answer: 2, explanation: '醋酸由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '硝酸钾属于？', options: ['化合物', '混合物', '氧化物', '单质'], answer: 0, explanation: '硝酸钾由不同种元素组成，是化合物（不是氧化物）。' },
    { content: '下列属于氧化物的是？', options: ['红磷', '水', '氯化钙', '碳酸钙'], answer: 1, explanation: '水由两种元素组成且其中一种是氧元素，是氧化物；氯酸盐、高锰酸钾等虽含氧但由三种元素组成，不是氧化物。' },
    { content: '下列不属于氧化物的是？', options: ['一氧化碳', '氯酸钾', '三氧化硫', '过氧化氢'], answer: 1, explanation: '氯酸钾虽含氧元素，但由三种元素组成，不属于氧化物（氧化物必须由两种元素组成，其一为氧）。' },
    { content: '「冰水混合物」属于？', options: ['单质', '混合物', '纯净物', '氧化物'], answer: 2, explanation: '冰和水都是 H₂O，冰水混合物其实只含一种物质，属于纯净物。' },
    { content: '「冰水混合物」由几种物质组成？', options: ['两种物质', '一种物质（都是 H₂O）', '三种物质', '无法确定'], answer: 1, explanation: '冰是固态的水，与液态水是同一种物质 H₂O，故只由一种物质组成。' },
    { content: '「洁净的空气」属于？', options: ['混合物', '纯净物', '氧化物', '单质'], answer: 0, explanation: '无论多么洁净，空气都由氮气、氧气等多种物质组成，是混合物。' },
    { content: '从微观角度看，纯净物（由分子构成）的特点是？', options: ['由原子直接构成', '由离子构成', '由同种分子构成', '由不同种分子构成'], answer: 2, explanation: '由分子构成的纯净物只含同种分子；混合物含多种分子。' },
    { content: '在氧气（O₂）中，氧元素的化合价是？', options: ['+2', '0', '-2', '-1'], answer: 1, explanation: '单质中元素的化合价为 0，故 O₂ 中氧为 0 价。' },
    { content: '已知钾显+1价、氯显-1价，氯化钾的化学式是？', options: ['K₂CO₃', 'AlCl₃', 'FeCl₂', 'KCl'], answer: 3, explanation: '钾显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KCl。' },
    { content: '钾显+1价，氯显-1价，二者形成的化合物氯化钾的化学式为？', options: ['K₂CO₃', 'AlCl₃', 'FeCl₂', 'KCl'], answer: 3, explanation: '钾显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KCl。' },
    { content: '氯化钾由钾和氯组成，已知钾显+1价、氯显-1价，其化学式是？', options: ['K₂CO₃', 'AlCl₃', 'FeCl₂', 'KCl'], answer: 3, explanation: '钾显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KCl。' },
    { content: '已知钾显+1价、硝酸根显-1价，硝酸钾的化学式是？', options: ['KNO₃', 'NaNO₃', 'K₂SO₄', 'Al(NO₃)₃'], answer: 0, explanation: '钾显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KNO₃。' },
    { content: '钾显+1价，硝酸根显-1价，二者形成的化合物硝酸钾的化学式为？', options: ['KNO₃', 'NaNO₃', 'K₂SO₄', 'Al(NO₃)₃'], answer: 0, explanation: '钾显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KNO₃。' },
    { content: '硝酸钾由钾和硝酸根组成，已知钾显+1价、硝酸根显-1价，其化学式是？', options: ['KNO₃', 'NaNO₃', 'K₂SO₄', 'Al(NO₃)₃'], answer: 0, explanation: '钾显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KNO₃。' },
    { content: '已知钾显+1价、氢氧根显-1价，氢氧化钾的化学式是？', options: ['KOH', 'KNO₃', 'Fe(OH)₂', 'Mg(OH)₂'], answer: 0, explanation: '钾显+1价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KOH。' },
    { content: '钾显+1价，氢氧根显-1价，二者形成的化合物氢氧化钾的化学式为？', options: ['KOH', 'KNO₃', 'Fe(OH)₂', 'Mg(OH)₂'], answer: 0, explanation: '钾显+1价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KOH。' },
    { content: '氢氧化钾由钾和氢氧根组成，已知钾显+1价、氢氧根显-1价，其化学式是？', options: ['KOH', 'KNO₃', 'Fe(OH)₂', 'Mg(OH)₂'], answer: 0, explanation: '钾显+1价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 KOH。' },
    { content: '已知钾显+1价、硫酸根显-2价，硫酸钾的化学式是？', options: ['ZnSO₄', 'K₂SO₄', 'CuSO₄', 'K₂O'], answer: 1, explanation: '钾显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂SO₄。' },
    { content: '钾显+1价，硫酸根显-2价，二者形成的化合物硫酸钾的化学式为？', options: ['ZnSO₄', 'K₂SO₄', 'CuSO₄', 'K₂O'], answer: 1, explanation: '钾显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂SO₄。' },
    { content: '硫酸钾由钾和硫酸根组成，已知钾显+1价、硫酸根显-2价，其化学式是？', options: ['ZnSO₄', 'K₂SO₄', 'CuSO₄', 'K₂O'], answer: 1, explanation: '钾显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂SO₄。' },
    { content: '已知钾显+1价、碳酸根显-2价，碳酸钾的化学式是？', options: ['K₂CO₃', '(NH₄)₂CO₃', 'KCl', 'MgCO₃'], answer: 0, explanation: '钾显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂CO₃。' },
    { content: '钾显+1价，碳酸根显-2价，二者形成的化合物碳酸钾的化学式为？', options: ['K₂CO₃', '(NH₄)₂CO₃', 'KCl', 'MgCO₃'], answer: 0, explanation: '钾显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂CO₃。' },
    { content: '碳酸钾由钾和碳酸根组成，已知钾显+1价、碳酸根显-2价，其化学式是？', options: ['K₂CO₃', '(NH₄)₂CO₃', 'KCl', 'MgCO₃'], answer: 0, explanation: '钾显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂CO₃。' },
    { content: '已知钾显+1价、氧显-2价，氧化钾的化学式是？', options: ['K₂O', 'KCl', 'BaO', 'Ag₂O'], answer: 0, explanation: '钾显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂O。' },
    { content: '钾显+1价，氧显-2价，二者形成的化合物氧化钾的化学式为？', options: ['K₂O', 'KCl', 'BaO', 'Ag₂O'], answer: 0, explanation: '钾显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂O。' },
    { content: '氧化钾由钾和氧组成，已知钾显+1价、氧显-2价，其化学式是？', options: ['K₂O', 'KCl', 'BaO', 'Ag₂O'], answer: 0, explanation: '钾显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂O。' },
    { content: '已知钾显+1价、硫显-2价，硫化钾的化学式是？', options: ['K₂S', 'Al₂S₃', 'KOH', 'CaS'], answer: 0, explanation: '钾显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂S。' },
    { content: '钾显+1价，硫显-2价，二者形成的化合物硫化钾的化学式为？', options: ['K₂S', 'Al₂S₃', 'KOH', 'CaS'], answer: 0, explanation: '钾显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂S。' },
    { content: '硫化钾由钾和硫组成，已知钾显+1价、硫显-2价，其化学式是？', options: ['K₂S', 'Al₂S₃', 'KOH', 'CaS'], answer: 0, explanation: '钾显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 K₂S。' },
    { content: '已知钠显+1价、氯显-1价，氯化钠的化学式是？', options: ['Na₂O', 'CaCl₂', 'KCl', 'NaCl'], answer: 3, explanation: '钠显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaCl。' },
    { content: '钠显+1价，氯显-1价，二者形成的化合物氯化钠的化学式为？', options: ['Na₂O', 'CaCl₂', 'KCl', 'NaCl'], answer: 3, explanation: '钠显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaCl。' },
    { content: '氯化钠由钠和氯组成，已知钠显+1价、氯显-1价，其化学式是？', options: ['Na₂O', 'CaCl₂', 'KCl', 'NaCl'], answer: 3, explanation: '钠显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaCl。' },
    { content: '已知钠显+1价、硝酸根显-1价，硝酸钠的化学式是？', options: ['NaOH', 'NaNO₃', 'NH₄NO₃', 'Mg(NO₃)₂'], answer: 1, explanation: '钠显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaNO₃。' },
    { content: '钠显+1价，硝酸根显-1价，二者形成的化合物硝酸钠的化学式为？', options: ['NaOH', 'NaNO₃', 'NH₄NO₃', 'Mg(NO₃)₂'], answer: 1, explanation: '钠显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaNO₃。' },
    { content: '硝酸钠由钠和硝酸根组成，已知钠显+1价、硝酸根显-1价，其化学式是？', options: ['NaOH', 'NaNO₃', 'NH₄NO₃', 'Mg(NO₃)₂'], answer: 1, explanation: '钠显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaNO₃。' },
    { content: '已知钠显+1价、氢氧根显-1价，氢氧化钠的化学式是？', options: ['Ca(OH)₂', 'Na₂SO₄', 'Ba(OH)₂', 'NaOH'], answer: 3, explanation: '钠显+1价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaOH。' },
    { content: '钠显+1价，氢氧根显-1价，二者形成的化合物氢氧化钠的化学式为？', options: ['Ca(OH)₂', 'Na₂SO₄', 'Ba(OH)₂', 'NaOH'], answer: 3, explanation: '钠显+1价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaOH。' },
    { content: '氢氧化钠由钠和氢氧根组成，已知钠显+1价、氢氧根显-1价，其化学式是？', options: ['Ca(OH)₂', 'Na₂SO₄', 'Ba(OH)₂', 'NaOH'], answer: 3, explanation: '钠显+1价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NaOH。' },
    { content: '已知钠显+1价、硫酸根显-2价，硫酸钠的化学式是？', options: ['(NH₄)₂SO₄', 'Na₂SO₄', 'NaNO₃', 'ZnSO₄'], answer: 1, explanation: '钠显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂SO₄。' },
    { content: '钠显+1价，硫酸根显-2价，二者形成的化合物硫酸钠的化学式为？', options: ['(NH₄)₂SO₄', 'Na₂SO₄', 'NaNO₃', 'ZnSO₄'], answer: 1, explanation: '钠显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂SO₄。' },
    { content: '硫酸钠由钠和硫酸根组成，已知钠显+1价、硫酸根显-2价，其化学式是？', options: ['(NH₄)₂SO₄', 'Na₂SO₄', 'NaNO₃', 'ZnSO₄'], answer: 1, explanation: '钠显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂SO₄。' },
    { content: '已知钠显+1价、碳酸根显-2价，碳酸钠的化学式是？', options: ['Na₂CO₃', 'NaNO₃', 'BaCO₃', 'CaCO₃'], answer: 0, explanation: '钠显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂CO₃。' },
    { content: '钠显+1价，碳酸根显-2价，二者形成的化合物碳酸钠的化学式为？', options: ['Na₂CO₃', 'NaNO₃', 'BaCO₃', 'CaCO₃'], answer: 0, explanation: '钠显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂CO₃。' },
    { content: '碳酸钠由钠和碳酸根组成，已知钠显+1价、碳酸根显-2价，其化学式是？', options: ['Na₂CO₃', 'NaNO₃', 'BaCO₃', 'CaCO₃'], answer: 0, explanation: '钠显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂CO₃。' },
    { content: '已知钠显+1价、氧显-2价，氧化钠的化学式是？', options: ['Na₂SO₄', 'Na₂O', 'Al₂O₃', 'K₂O'], answer: 1, explanation: '钠显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂O。' },
    { content: '钠显+1价，氧显-2价，二者形成的化合物氧化钠的化学式为？', options: ['Na₂SO₄', 'Na₂O', 'Al₂O₃', 'K₂O'], answer: 1, explanation: '钠显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂O。' },
    { content: '氧化钠由钠和氧组成，已知钠显+1价、氧显-2价，其化学式是？', options: ['Na₂SO₄', 'Na₂O', 'Al₂O₃', 'K₂O'], answer: 1, explanation: '钠显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂O。' },
    { content: '已知钠显+1价、硫显-2价，硫化钠的化学式是？', options: ['CaS', 'NaOH', 'ZnS', 'Na₂S'], answer: 3, explanation: '钠显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂S。' },
    { content: '钠显+1价，硫显-2价，二者形成的化合物硫化钠的化学式为？', options: ['CaS', 'NaOH', 'ZnS', 'Na₂S'], answer: 3, explanation: '钠显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂S。' },
    { content: '硫化钠由钠和硫组成，已知钠显+1价、硫显-2价，其化学式是？', options: ['CaS', 'NaOH', 'ZnS', 'Na₂S'], answer: 3, explanation: '钠显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Na₂S。' },
    { content: '已知银显+1价、氯显-1价，氯化银的化学式是？', options: ['MgCl₂', 'CuCl₂', 'Ag₂S', 'AgCl'], answer: 3, explanation: '银显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AgCl。' },
    { content: '银显+1价，氯显-1价，二者形成的化合物氯化银的化学式为？', options: ['MgCl₂', 'CuCl₂', 'Ag₂S', 'AgCl'], answer: 3, explanation: '银显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AgCl。' },
    { content: '氯化银由银和氯组成，已知银显+1价、氯显-1价，其化学式是？', options: ['MgCl₂', 'CuCl₂', 'Ag₂S', 'AgCl'], answer: 3, explanation: '银显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AgCl。' },
    { content: '已知银显+1价、硝酸根显-1价，硝酸银的化学式是？', options: ['AgCl', 'Ca(NO₃)₂', 'AgNO₃', 'Al(NO₃)₃'], answer: 2, explanation: '银显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AgNO₃。' },
    { content: '银显+1价，硝酸根显-1价，二者形成的化合物硝酸银的化学式为？', options: ['AgCl', 'Ca(NO₃)₂', 'AgNO₃', 'Al(NO₃)₃'], answer: 2, explanation: '银显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AgNO₃。' },
    { content: '硝酸银由银和硝酸根组成，已知银显+1价、硝酸根显-1价，其化学式是？', options: ['AgCl', 'Ca(NO₃)₂', 'AgNO₃', 'Al(NO₃)₃'], answer: 2, explanation: '银显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AgNO₃。' },
    { content: '已知银显+1价、硫酸根显-2价，硫酸银的化学式是？', options: ['Ag₂SO₄', 'Na₂SO₄', 'AgCl', 'CaSO₄'], answer: 0, explanation: '银显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂SO₄。' },
    { content: '银显+1价，硫酸根显-2价，二者形成的化合物硫酸银的化学式为？', options: ['Ag₂SO₄', 'Na₂SO₄', 'AgCl', 'CaSO₄'], answer: 0, explanation: '银显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂SO₄。' },
    { content: '硫酸银由银和硫酸根组成，已知银显+1价、硫酸根显-2价，其化学式是？', options: ['Ag₂SO₄', 'Na₂SO₄', 'AgCl', 'CaSO₄'], answer: 0, explanation: '银显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂SO₄。' },
    { content: '已知银显+1价、碳酸根显-2价，碳酸银的化学式是？', options: ['Ag₂S', 'Al₂(CO₃)₃', 'BaCO₃', 'Ag₂CO₃'], answer: 3, explanation: '银显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂CO₃。' },
    { content: '银显+1价，碳酸根显-2价，二者形成的化合物碳酸银的化学式为？', options: ['Ag₂S', 'Al₂(CO₃)₃', 'BaCO₃', 'Ag₂CO₃'], answer: 3, explanation: '银显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂CO₃。' },
    { content: '碳酸银由银和碳酸根组成，已知银显+1价、碳酸根显-2价，其化学式是？', options: ['Ag₂S', 'Al₂(CO₃)₃', 'BaCO₃', 'Ag₂CO₃'], answer: 3, explanation: '银显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂CO₃。' },
    { content: '已知银显+1价、氧显-2价，氧化银的化学式是？', options: ['BaO', 'Ag₂O', 'Ag₂S', 'MgO'], answer: 1, explanation: '银显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂O。' },
    { content: '银显+1价，氧显-2价，二者形成的化合物氧化银的化学式为？', options: ['BaO', 'Ag₂O', 'Ag₂S', 'MgO'], answer: 1, explanation: '银显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂O。' },
    { content: '氧化银由银和氧组成，已知银显+1价、氧显-2价，其化学式是？', options: ['BaO', 'Ag₂O', 'Ag₂S', 'MgO'], answer: 1, explanation: '银显+1价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂O。' },
    { content: '已知银显+1价、硫显-2价，硫化银的化学式是？', options: ['Ag₂S', 'BaS', 'Ag₂CO₃', 'MgS'], answer: 0, explanation: '银显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂S。' },
    { content: '银显+1价，硫显-2价，二者形成的化合物硫化银的化学式为？', options: ['Ag₂S', 'BaS', 'Ag₂CO₃', 'MgS'], answer: 0, explanation: '银显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂S。' },
    { content: '硫化银由银和硫组成，已知银显+1价、硫显-2价，其化学式是？', options: ['Ag₂S', 'BaS', 'Ag₂CO₃', 'MgS'], answer: 0, explanation: '银显+1价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ag₂S。' },
    { content: '已知钙显+2价、氯显-1价，氯化钙的化学式是？', options: ['CaCl₂', 'BaCl₂', 'Ca(NO₃)₂', 'AlCl₃'], answer: 0, explanation: '钙显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaCl₂。' },
    { content: '钙显+2价，氯显-1价，二者形成的化合物氯化钙的化学式为？', options: ['CaCl₂', 'BaCl₂', 'Ca(NO₃)₂', 'AlCl₃'], answer: 0, explanation: '钙显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaCl₂。' },
    { content: '氯化钙由钙和氯组成，已知钙显+2价、氯显-1价，其化学式是？', options: ['CaCl₂', 'BaCl₂', 'Ca(NO₃)₂', 'AlCl₃'], answer: 0, explanation: '钙显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaCl₂。' },
    { content: '已知钙显+2价、硝酸根显-1价，硝酸钙的化学式是？', options: ['Cu(NO₃)₂', 'Ca(NO₃)₂', 'CaNO₃2', 'AgNO₃'], answer: 1, explanation: '钙显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ca(NO₃)₂。' },
    { content: '钙显+2价，硝酸根显-1价，二者形成的化合物硝酸钙的化学式为？', options: ['Cu(NO₃)₂', 'Ca(NO₃)₂', 'CaNO₃2', 'AgNO₃'], answer: 1, explanation: '钙显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ca(NO₃)₂。' },
    { content: '硝酸钙由钙和硝酸根组成，已知钙显+2价、硝酸根显-1价，其化学式是？', options: ['Cu(NO₃)₂', 'Ca(NO₃)₂', 'CaNO₃2', 'AgNO₃'], answer: 1, explanation: '钙显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ca(NO₃)₂。' },
    { content: '已知钙显+2价、氢氧根显-1价，氢氧化钙的化学式是？', options: ['Fe(OH)₂', 'Ca(OH)₂', 'NaOH', 'CaOH₂'], answer: 1, explanation: '钙显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ca(OH)₂。' },
    { content: '钙显+2价，氢氧根显-1价，二者形成的化合物氢氧化钙的化学式为？', options: ['Fe(OH)₂', 'Ca(OH)₂', 'NaOH', 'CaOH₂'], answer: 1, explanation: '钙显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ca(OH)₂。' },
    { content: '氢氧化钙由钙和氢氧根组成，已知钙显+2价、氢氧根显-1价，其化学式是？', options: ['Fe(OH)₂', 'Ca(OH)₂', 'NaOH', 'CaOH₂'], answer: 1, explanation: '钙显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ca(OH)₂。' },
    { content: '已知钙显+2价、硫酸根显-2价，硫酸钙的化学式是？', options: ['CaO', 'FeSO₄', 'CaSO₄', 'BaSO₄'], answer: 2, explanation: '钙显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaSO₄。' },
    { content: '钙显+2价，硫酸根显-2价，二者形成的化合物硫酸钙的化学式为？', options: ['CaO', 'FeSO₄', 'CaSO₄', 'BaSO₄'], answer: 2, explanation: '钙显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaSO₄。' },
    { content: '硫酸钙由钙和硫酸根组成，已知钙显+2价、硫酸根显-2价，其化学式是？', options: ['CaO', 'FeSO₄', 'CaSO₄', 'BaSO₄'], answer: 2, explanation: '钙显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaSO₄。' },
    { content: '已知钙显+2价、碳酸根显-2价，碳酸钙的化学式是？', options: ['CaCO₃', 'Al₂(CO₃)₃', 'CuCO₃', 'Ca(NO₃)₂'], answer: 0, explanation: '钙显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaCO₃。' },
    { content: '钙显+2价，碳酸根显-2价，二者形成的化合物碳酸钙的化学式为？', options: ['CaCO₃', 'Al₂(CO₃)₃', 'CuCO₃', 'Ca(NO₃)₂'], answer: 0, explanation: '钙显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaCO₃。' },
    { content: '碳酸钙由钙和碳酸根组成，已知钙显+2价、碳酸根显-2价，其化学式是？', options: ['CaCO₃', 'Al₂(CO₃)₃', 'CuCO₃', 'Ca(NO₃)₂'], answer: 0, explanation: '钙显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaCO₃。' },
    { content: '已知钙显+2价、氧显-2价，氧化钙的化学式是？', options: ['ZnO', 'Ca(NO₃)₂', 'CaO', 'Fe₂O₃'], answer: 2, explanation: '钙显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaO。' },
    { content: '钙显+2价，氧显-2价，二者形成的化合物氧化钙的化学式为？', options: ['ZnO', 'Ca(NO₃)₂', 'CaO', 'Fe₂O₃'], answer: 2, explanation: '钙显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaO。' },
    { content: '氧化钙由钙和氧组成，已知钙显+2价、氧显-2价，其化学式是？', options: ['ZnO', 'Ca(NO₃)₂', 'CaO', 'Fe₂O₃'], answer: 2, explanation: '钙显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaO。' },
    { content: '已知钙显+2价、硫显-2价，硫化钙的化学式是？', options: ['CaS', 'CaSO₄', 'Ag₂S', 'FeS'], answer: 0, explanation: '钙显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaS。' },
    { content: '钙显+2价，硫显-2价，二者形成的化合物硫化钙的化学式为？', options: ['CaS', 'CaSO₄', 'Ag₂S', 'FeS'], answer: 0, explanation: '钙显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaS。' },
    { content: '硫化钙由钙和硫组成，已知钙显+2价、硫显-2价，其化学式是？', options: ['CaS', 'CaSO₄', 'Ag₂S', 'FeS'], answer: 0, explanation: '钙显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CaS。' },
    { content: '已知镁显+2价、氯显-1价，氯化镁的化学式是？', options: ['NH₄Cl', 'MgCl₂', 'MgS', 'AlCl₃'], answer: 1, explanation: '镁显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgCl₂。' },
    { content: '镁显+2价，氯显-1价，二者形成的化合物氯化镁的化学式为？', options: ['NH₄Cl', 'MgCl₂', 'MgS', 'AlCl₃'], answer: 1, explanation: '镁显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgCl₂。' },
    { content: '氯化镁由镁和氯组成，已知镁显+2价、氯显-1价，其化学式是？', options: ['NH₄Cl', 'MgCl₂', 'MgS', 'AlCl₃'], answer: 1, explanation: '镁显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgCl₂。' },
    { content: '已知镁显+2价、硝酸根显-1价，硝酸镁的化学式是？', options: ['NH₄NO₃', 'Ca(NO₃)₂', 'MgNO₃2', 'Mg(NO₃)₂'], answer: 3, explanation: '镁显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Mg(NO₃)₂。' },
    { content: '镁显+2价，硝酸根显-1价，二者形成的化合物硝酸镁的化学式为？', options: ['NH₄NO₃', 'Ca(NO₃)₂', 'MgNO₃2', 'Mg(NO₃)₂'], answer: 3, explanation: '镁显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Mg(NO₃)₂。' },
    { content: '硝酸镁由镁和硝酸根组成，已知镁显+2价、硝酸根显-1价，其化学式是？', options: ['NH₄NO₃', 'Ca(NO₃)₂', 'MgNO₃2', 'Mg(NO₃)₂'], answer: 3, explanation: '镁显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Mg(NO₃)₂。' },
    { content: '已知镁显+2价、氢氧根显-1价，氢氧化镁的化学式是？', options: ['MgOH₂', 'Fe(OH)₃', 'Cu(OH)₂', 'Mg(OH)₂'], answer: 3, explanation: '镁显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Mg(OH)₂。' },
    { content: '镁显+2价，氢氧根显-1价，二者形成的化合物氢氧化镁的化学式为？', options: ['MgOH₂', 'Fe(OH)₃', 'Cu(OH)₂', 'Mg(OH)₂'], answer: 3, explanation: '镁显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Mg(OH)₂。' },
    { content: '氢氧化镁由镁和氢氧根组成，已知镁显+2价、氢氧根显-1价，其化学式是？', options: ['MgOH₂', 'Fe(OH)₃', 'Cu(OH)₂', 'Mg(OH)₂'], answer: 3, explanation: '镁显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Mg(OH)₂。' },
    { content: '已知镁显+2价、硫酸根显-2价，硫酸镁的化学式是？', options: ['MgSO₄', 'CaSO₄', 'ZnSO₄', 'MgCO₃'], answer: 0, explanation: '镁显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgSO₄。' },
    { content: '镁显+2价，硫酸根显-2价，二者形成的化合物硫酸镁的化学式为？', options: ['MgSO₄', 'CaSO₄', 'ZnSO₄', 'MgCO₃'], answer: 0, explanation: '镁显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgSO₄。' },
    { content: '硫酸镁由镁和硫酸根组成，已知镁显+2价、硫酸根显-2价，其化学式是？', options: ['MgSO₄', 'CaSO₄', 'ZnSO₄', 'MgCO₃'], answer: 0, explanation: '镁显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgSO₄。' },
    { content: '已知镁显+2价、碳酸根显-2价，碳酸镁的化学式是？', options: ['CaCO₃', 'MgCO₃', 'MgSO₄', 'K₂CO₃'], answer: 1, explanation: '镁显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgCO₃。' },
    { content: '镁显+2价，碳酸根显-2价，二者形成的化合物碳酸镁的化学式为？', options: ['CaCO₃', 'MgCO₃', 'MgSO₄', 'K₂CO₃'], answer: 1, explanation: '镁显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgCO₃。' },
    { content: '碳酸镁由镁和碳酸根组成，已知镁显+2价、碳酸根显-2价，其化学式是？', options: ['CaCO₃', 'MgCO₃', 'MgSO₄', 'K₂CO₃'], answer: 1, explanation: '镁显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgCO₃。' },
    { content: '已知镁显+2价、氧显-2价，氧化镁的化学式是？', options: ['CaO', 'MgCl₂', 'MgO', 'Na₂O'], answer: 2, explanation: '镁显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgO。' },
    { content: '镁显+2价，氧显-2价，二者形成的化合物氧化镁的化学式为？', options: ['CaO', 'MgCl₂', 'MgO', 'Na₂O'], answer: 2, explanation: '镁显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgO。' },
    { content: '氧化镁由镁和氧组成，已知镁显+2价、氧显-2价，其化学式是？', options: ['CaO', 'MgCl₂', 'MgO', 'Na₂O'], answer: 2, explanation: '镁显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgO。' },
    { content: '已知镁显+2价、硫显-2价，硫化镁的化学式是？', options: ['ZnS', 'Mg(NO₃)₂', 'MgS', 'FeS'], answer: 2, explanation: '镁显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgS。' },
    { content: '镁显+2价，硫显-2价，二者形成的化合物硫化镁的化学式为？', options: ['ZnS', 'Mg(NO₃)₂', 'MgS', 'FeS'], answer: 2, explanation: '镁显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgS。' },
    { content: '硫化镁由镁和硫组成，已知镁显+2价、硫显-2价，其化学式是？', options: ['ZnS', 'Mg(NO₃)₂', 'MgS', 'FeS'], answer: 2, explanation: '镁显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 MgS。' },
    { content: '已知钡显+2价、氯显-1价，氯化钡的化学式是？', options: ['CaCl₂', 'NaCl', 'BaO', 'BaCl₂'], answer: 3, explanation: '钡显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaCl₂。' },
    { content: '钡显+2价，氯显-1价，二者形成的化合物氯化钡的化学式为？', options: ['CaCl₂', 'NaCl', 'BaO', 'BaCl₂'], answer: 3, explanation: '钡显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaCl₂。' },
    { content: '氯化钡由钡和氯组成，已知钡显+2价、氯显-1价，其化学式是？', options: ['CaCl₂', 'NaCl', 'BaO', 'BaCl₂'], answer: 3, explanation: '钡显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaCl₂。' },
    { content: '已知钡显+2价、硝酸根显-1价，硝酸钡的化学式是？', options: ['BaNO₃2', 'AgNO₃', 'Ba(NO₃)₂', 'NaNO₃'], answer: 2, explanation: '钡显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ba(NO₃)₂。' },
    { content: '钡显+2价，硝酸根显-1价，二者形成的化合物硝酸钡的化学式为？', options: ['BaNO₃2', 'AgNO₃', 'Ba(NO₃)₂', 'NaNO₃'], answer: 2, explanation: '钡显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ba(NO₃)₂。' },
    { content: '硝酸钡由钡和硝酸根组成，已知钡显+2价、硝酸根显-1价，其化学式是？', options: ['BaNO₃2', 'AgNO₃', 'Ba(NO₃)₂', 'NaNO₃'], answer: 2, explanation: '钡显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ba(NO₃)₂。' },
    { content: '已知钡显+2价、氢氧根显-1价，氢氧化钡的化学式是？', options: ['Ba(OH)₂', 'Mg(OH)₂', 'Ca(OH)₂', 'BaOH₂'], answer: 0, explanation: '钡显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ba(OH)₂。' },
    { content: '钡显+2价，氢氧根显-1价，二者形成的化合物氢氧化钡的化学式为？', options: ['Ba(OH)₂', 'Mg(OH)₂', 'Ca(OH)₂', 'BaOH₂'], answer: 0, explanation: '钡显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ba(OH)₂。' },
    { content: '氢氧化钡由钡和氢氧根组成，已知钡显+2价、氢氧根显-1价，其化学式是？', options: ['Ba(OH)₂', 'Mg(OH)₂', 'Ca(OH)₂', 'BaOH₂'], answer: 0, explanation: '钡显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Ba(OH)₂。' },
    { content: '已知钡显+2价、硫酸根显-2价，硫酸钡的化学式是？', options: ['CuSO₄', '(NH₄)₂SO₄', 'BaSO₄', 'Ba(NO₃)₂'], answer: 2, explanation: '钡显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaSO₄。' },
    { content: '钡显+2价，硫酸根显-2价，二者形成的化合物硫酸钡的化学式为？', options: ['CuSO₄', '(NH₄)₂SO₄', 'BaSO₄', 'Ba(NO₃)₂'], answer: 2, explanation: '钡显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaSO₄。' },
    { content: '硫酸钡由钡和硫酸根组成，已知钡显+2价、硫酸根显-2价，其化学式是？', options: ['CuSO₄', '(NH₄)₂SO₄', 'BaSO₄', 'Ba(NO₃)₂'], answer: 2, explanation: '钡显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaSO₄。' },
    { content: '已知钡显+2价、碳酸根显-2价，碳酸钡的化学式是？', options: ['Ba(NO₃)₂', 'Fe₂(CO₃)₃', 'BaCO₃', 'Ag₂CO₃'], answer: 2, explanation: '钡显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaCO₃。' },
    { content: '钡显+2价，碳酸根显-2价，二者形成的化合物碳酸钡的化学式为？', options: ['Ba(NO₃)₂', 'Fe₂(CO₃)₃', 'BaCO₃', 'Ag₂CO₃'], answer: 2, explanation: '钡显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaCO₃。' },
    { content: '碳酸钡由钡和碳酸根组成，已知钡显+2价、碳酸根显-2价，其化学式是？', options: ['Ba(NO₃)₂', 'Fe₂(CO₃)₃', 'BaCO₃', 'Ag₂CO₃'], answer: 2, explanation: '钡显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaCO₃。' },
    { content: '已知钡显+2价、氧显-2价，氧化钡的化学式是？', options: ['Fe₂O₃', 'Ba(NO₃)₂', 'CuO', 'BaO'], answer: 3, explanation: '钡显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaO。' },
    { content: '钡显+2价，氧显-2价，二者形成的化合物氧化钡的化学式为？', options: ['Fe₂O₃', 'Ba(NO₃)₂', 'CuO', 'BaO'], answer: 3, explanation: '钡显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaO。' },
    { content: '氧化钡由钡和氧组成，已知钡显+2价、氧显-2价，其化学式是？', options: ['Fe₂O₃', 'Ba(NO₃)₂', 'CuO', 'BaO'], answer: 3, explanation: '钡显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaO。' },
    { content: '已知钡显+2价、硫显-2价，硫化钡的化学式是？', options: ['Ba(NO₃)₂', 'Ag₂S', 'Na₂S', 'BaS'], answer: 3, explanation: '钡显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaS。' },
    { content: '钡显+2价，硫显-2价，二者形成的化合物硫化钡的化学式为？', options: ['Ba(NO₃)₂', 'Ag₂S', 'Na₂S', 'BaS'], answer: 3, explanation: '钡显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaS。' },
    { content: '硫化钡由钡和硫组成，已知钡显+2价、硫显-2价，其化学式是？', options: ['Ba(NO₃)₂', 'Ag₂S', 'Na₂S', 'BaS'], answer: 3, explanation: '钡显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 BaS。' },
    { content: '已知锌显+2价、氯显-1价，氯化锌的化学式是？', options: ['KCl', 'NaCl', 'ZnCl₂', 'ZnCO₃'], answer: 2, explanation: '锌显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnCl₂。' },
    { content: '锌显+2价，氯显-1价，二者形成的化合物氯化锌的化学式为？', options: ['KCl', 'NaCl', 'ZnCl₂', 'ZnCO₃'], answer: 2, explanation: '锌显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnCl₂。' },
    { content: '氯化锌由锌和氯组成，已知锌显+2价、氯显-1价，其化学式是？', options: ['KCl', 'NaCl', 'ZnCl₂', 'ZnCO₃'], answer: 2, explanation: '锌显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnCl₂。' },
    { content: '已知锌显+2价、硝酸根显-1价，硝酸锌的化学式是？', options: ['ZnNO₃2', 'Fe(NO₃)₂', 'Ba(NO₃)₂', 'Zn(NO₃)₂'], answer: 3, explanation: '锌显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Zn(NO₃)₂。' },
    { content: '锌显+2价，硝酸根显-1价，二者形成的化合物硝酸锌的化学式为？', options: ['ZnNO₃2', 'Fe(NO₃)₂', 'Ba(NO₃)₂', 'Zn(NO₃)₂'], answer: 3, explanation: '锌显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Zn(NO₃)₂。' },
    { content: '硝酸锌由锌和硝酸根组成，已知锌显+2价、硝酸根显-1价，其化学式是？', options: ['ZnNO₃2', 'Fe(NO₃)₂', 'Ba(NO₃)₂', 'Zn(NO₃)₂'], answer: 3, explanation: '锌显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Zn(NO₃)₂。' },
    { content: '已知锌显+2价、氢氧根显-1价，氢氧化锌的化学式是？', options: ['Zn(OH)₂', 'Al(OH)₃', 'ZnOH₂', 'Ca(OH)₂'], answer: 0, explanation: '锌显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Zn(OH)₂。' },
    { content: '锌显+2价，氢氧根显-1价，二者形成的化合物氢氧化锌的化学式为？', options: ['Zn(OH)₂', 'Al(OH)₃', 'ZnOH₂', 'Ca(OH)₂'], answer: 0, explanation: '锌显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Zn(OH)₂。' },
    { content: '氢氧化锌由锌和氢氧根组成，已知锌显+2价、氢氧根显-1价，其化学式是？', options: ['Zn(OH)₂', 'Al(OH)₃', 'ZnOH₂', 'Ca(OH)₂'], answer: 0, explanation: '锌显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Zn(OH)₂。' },
    { content: '已知锌显+2价、硫酸根显-2价，硫酸锌的化学式是？', options: ['ZnSO₄', 'ZnCl₂', 'FeSO₄', '(NH₄)₂SO₄'], answer: 0, explanation: '锌显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnSO₄。' },
    { content: '锌显+2价，硫酸根显-2价，二者形成的化合物硫酸锌的化学式为？', options: ['ZnSO₄', 'ZnCl₂', 'FeSO₄', '(NH₄)₂SO₄'], answer: 0, explanation: '锌显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnSO₄。' },
    { content: '硫酸锌由锌和硫酸根组成，已知锌显+2价、硫酸根显-2价，其化学式是？', options: ['ZnSO₄', 'ZnCl₂', 'FeSO₄', '(NH₄)₂SO₄'], answer: 0, explanation: '锌显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnSO₄。' },
    { content: '已知锌显+2价、碳酸根显-2价，碳酸锌的化学式是？', options: ['CaCO₃', 'ZnO', 'ZnCO₃', 'K₂CO₃'], answer: 2, explanation: '锌显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnCO₃。' },
    { content: '锌显+2价，碳酸根显-2价，二者形成的化合物碳酸锌的化学式为？', options: ['CaCO₃', 'ZnO', 'ZnCO₃', 'K₂CO₃'], answer: 2, explanation: '锌显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnCO₃。' },
    { content: '碳酸锌由锌和碳酸根组成，已知锌显+2价、碳酸根显-2价，其化学式是？', options: ['CaCO₃', 'ZnO', 'ZnCO₃', 'K₂CO₃'], answer: 2, explanation: '锌显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnCO₃。' },
    { content: '已知锌显+2价、氧显-2价，氧化锌的化学式是？', options: ['Zn(NO₃)₂', 'ZnO', 'BaO', 'Na₂O'], answer: 1, explanation: '锌显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnO。' },
    { content: '锌显+2价，氧显-2价，二者形成的化合物氧化锌的化学式为？', options: ['Zn(NO₃)₂', 'ZnO', 'BaO', 'Na₂O'], answer: 1, explanation: '锌显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnO。' },
    { content: '氧化锌由锌和氧组成，已知锌显+2价、氧显-2价，其化学式是？', options: ['Zn(NO₃)₂', 'ZnO', 'BaO', 'Na₂O'], answer: 1, explanation: '锌显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnO。' },
    { content: '已知锌显+2价、硫显-2价，硫化锌的化学式是？', options: ['ZnS', 'Al₂S₃', 'Zn(NO₃)₂', 'FeS'], answer: 0, explanation: '锌显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnS。' },
    { content: '锌显+2价，硫显-2价，二者形成的化合物硫化锌的化学式为？', options: ['ZnS', 'Al₂S₃', 'Zn(NO₃)₂', 'FeS'], answer: 0, explanation: '锌显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnS。' },
    { content: '硫化锌由锌和硫组成，已知锌显+2价、硫显-2价，其化学式是？', options: ['ZnS', 'Al₂S₃', 'Zn(NO₃)₂', 'FeS'], answer: 0, explanation: '锌显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 ZnS。' },
    { content: '已知铜显+2价、氯显-1价，氯化铜的化学式是？', options: ['MgCl₂', 'FeCl₂', 'CuCl₂', 'CuS'], answer: 2, explanation: '铜显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuCl₂。' },
    { content: '铜显+2价，氯显-1价，二者形成的化合物氯化铜的化学式为？', options: ['MgCl₂', 'FeCl₂', 'CuCl₂', 'CuS'], answer: 2, explanation: '铜显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuCl₂。' },
    { content: '氯化铜由铜和氯组成，已知铜显+2价、氯显-1价，其化学式是？', options: ['MgCl₂', 'FeCl₂', 'CuCl₂', 'CuS'], answer: 2, explanation: '铜显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuCl₂。' },
    { content: '已知铜显+2价、硝酸根显-1价，硝酸铜的化学式是？', options: ['Cu(NO₃)₂', 'CuNO₃2', 'NaNO₃', 'Ba(NO₃)₂'], answer: 0, explanation: '铜显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Cu(NO₃)₂。' },
    { content: '铜显+2价，硝酸根显-1价，二者形成的化合物硝酸铜的化学式为？', options: ['Cu(NO₃)₂', 'CuNO₃2', 'NaNO₃', 'Ba(NO₃)₂'], answer: 0, explanation: '铜显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Cu(NO₃)₂。' },
    { content: '硝酸铜由铜和硝酸根组成，已知铜显+2价、硝酸根显-1价，其化学式是？', options: ['Cu(NO₃)₂', 'CuNO₃2', 'NaNO₃', 'Ba(NO₃)₂'], answer: 0, explanation: '铜显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Cu(NO₃)₂。' },
    { content: '已知铜显+2价、氢氧根显-1价，氢氧化铜的化学式是？', options: ['Cu(OH)₂', 'Zn(OH)₂', 'Ca(OH)₂', 'CuOH₂'], answer: 0, explanation: '铜显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Cu(OH)₂。' },
    { content: '铜显+2价，氢氧根显-1价，二者形成的化合物氢氧化铜的化学式为？', options: ['Cu(OH)₂', 'Zn(OH)₂', 'Ca(OH)₂', 'CuOH₂'], answer: 0, explanation: '铜显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Cu(OH)₂。' },
    { content: '氢氧化铜由铜和氢氧根组成，已知铜显+2价、氢氧根显-1价，其化学式是？', options: ['Cu(OH)₂', 'Zn(OH)₂', 'Ca(OH)₂', 'CuOH₂'], answer: 0, explanation: '铜显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Cu(OH)₂。' },
    { content: '已知铜显+2价、硫酸根显-2价，硫酸铜的化学式是？', options: ['CuSO₄', 'Cu(OH)₂', 'MgSO₄', 'Na₂SO₄'], answer: 0, explanation: '铜显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuSO₄。' },
    { content: '铜显+2价，硫酸根显-2价，二者形成的化合物硫酸铜的化学式为？', options: ['CuSO₄', 'Cu(OH)₂', 'MgSO₄', 'Na₂SO₄'], answer: 0, explanation: '铜显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuSO₄。' },
    { content: '硫酸铜由铜和硫酸根组成，已知铜显+2价、硫酸根显-2价，其化学式是？', options: ['CuSO₄', 'Cu(OH)₂', 'MgSO₄', 'Na₂SO₄'], answer: 0, explanation: '铜显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuSO₄。' },
    { content: '已知铜显+2价、碳酸根显-2价，碳酸铜的化学式是？', options: ['CuCO₃', 'Na₂CO₃', 'Fe₂(CO₃)₃', 'CuO'], answer: 0, explanation: '铜显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuCO₃。' },
    { content: '铜显+2价，碳酸根显-2价，二者形成的化合物碳酸铜的化学式为？', options: ['CuCO₃', 'Na₂CO₃', 'Fe₂(CO₃)₃', 'CuO'], answer: 0, explanation: '铜显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuCO₃。' },
    { content: '碳酸铜由铜和碳酸根组成，已知铜显+2价、碳酸根显-2价，其化学式是？', options: ['CuCO₃', 'Na₂CO₃', 'Fe₂(CO₃)₃', 'CuO'], answer: 0, explanation: '铜显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuCO₃。' },
    { content: '已知铜显+2价、氧显-2价，氧化铜的化学式是？', options: ['BaO', 'CuO', 'Fe₂O₃', 'CuSO₄'], answer: 1, explanation: '铜显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuO。' },
    { content: '铜显+2价，氧显-2价，二者形成的化合物氧化铜的化学式为？', options: ['BaO', 'CuO', 'Fe₂O₃', 'CuSO₄'], answer: 1, explanation: '铜显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuO。' },
    { content: '氧化铜由铜和氧组成，已知铜显+2价、氧显-2价，其化学式是？', options: ['BaO', 'CuO', 'Fe₂O₃', 'CuSO₄'], answer: 1, explanation: '铜显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuO。' },
    { content: '已知铜显+2价、硫显-2价，硫化铜的化学式是？', options: ['Al₂S₃', 'CaS', 'CuSO₄', 'CuS'], answer: 3, explanation: '铜显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuS。' },
    { content: '铜显+2价，硫显-2价，二者形成的化合物硫化铜的化学式为？', options: ['Al₂S₃', 'CaS', 'CuSO₄', 'CuS'], answer: 3, explanation: '铜显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuS。' },
    { content: '硫化铜由铜和硫组成，已知铜显+2价、硫显-2价，其化学式是？', options: ['Al₂S₃', 'CaS', 'CuSO₄', 'CuS'], answer: 3, explanation: '铜显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 CuS。' },
    { content: '已知铁显+3价、氯显-1价，氯化铁的化学式是？', options: ['AgCl', 'Fe₂(CO₃)₃', 'CaCl₂', 'FeCl₃'], answer: 3, explanation: '铁显+3价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCl₃。' },
    { content: '铁显+3价，氯显-1价，二者形成的化合物氯化铁的化学式为？', options: ['AgCl', 'Fe₂(CO₃)₃', 'CaCl₂', 'FeCl₃'], answer: 3, explanation: '铁显+3价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCl₃。' },
    { content: '氯化铁由铁和氯组成，已知铁显+3价、氯显-1价，其化学式是？', options: ['AgCl', 'Fe₂(CO₃)₃', 'CaCl₂', 'FeCl₃'], answer: 3, explanation: '铁显+3价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCl₃。' },
    { content: '已知铁显+3价、硝酸根显-1价，硝酸铁的化学式是？', options: ['NaNO₃', 'Cu(NO₃)₂', 'Fe(NO₃)₃', 'FeNO₃3'], answer: 2, explanation: '铁显+3价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(NO₃)₃。' },
    { content: '铁显+3价，硝酸根显-1价，二者形成的化合物硝酸铁的化学式为？', options: ['NaNO₃', 'Cu(NO₃)₂', 'Fe(NO₃)₃', 'FeNO₃3'], answer: 2, explanation: '铁显+3价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(NO₃)₃。' },
    { content: '硝酸铁由铁和硝酸根组成，已知铁显+3价、硝酸根显-1价，其化学式是？', options: ['NaNO₃', 'Cu(NO₃)₂', 'Fe(NO₃)₃', 'FeNO₃3'], answer: 2, explanation: '铁显+3价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(NO₃)₃。' },
    { content: '已知铁显+3价、氢氧根显-1价，氢氧化铁的化学式是？', options: ['Cu(OH)₂', 'KOH', 'Fe(OH)₃', 'FeOH₃'], answer: 2, explanation: '铁显+3价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(OH)₃。' },
    { content: '铁显+3价，氢氧根显-1价，二者形成的化合物氢氧化铁的化学式为？', options: ['Cu(OH)₂', 'KOH', 'Fe(OH)₃', 'FeOH₃'], answer: 2, explanation: '铁显+3价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(OH)₃。' },
    { content: '氢氧化铁由铁和氢氧根组成，已知铁显+3价、氢氧根显-1价，其化学式是？', options: ['Cu(OH)₂', 'KOH', 'Fe(OH)₃', 'FeOH₃'], answer: 2, explanation: '铁显+3价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(OH)₃。' },
    { content: '已知铁显+3价、硫酸根显-2价，硫酸铁的化学式是？', options: ['BaSO₄', 'Fe₂SO₄3', 'Na₂SO₄', 'Fe₂(SO₄)₃'], answer: 3, explanation: '铁显+3价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂(SO₄)₃。' },
    { content: '铁显+3价，硫酸根显-2价，二者形成的化合物硫酸铁的化学式为？', options: ['BaSO₄', 'Fe₂SO₄3', 'Na₂SO₄', 'Fe₂(SO₄)₃'], answer: 3, explanation: '铁显+3价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂(SO₄)₃。' },
    { content: '硫酸铁由铁和硫酸根组成，已知铁显+3价、硫酸根显-2价，其化学式是？', options: ['BaSO₄', 'Fe₂SO₄3', 'Na₂SO₄', 'Fe₂(SO₄)₃'], answer: 3, explanation: '铁显+3价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂(SO₄)₃。' },
    { content: '已知铁显+3价、碳酸根显-2价，碳酸铁的化学式是？', options: ['Fe₂(CO₃)₃', 'K₂CO₃', 'Fe₂CO₃3', 'BaCO₃'], answer: 0, explanation: '铁显+3价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂(CO₃)₃。' },
    { content: '铁显+3价，碳酸根显-2价，二者形成的化合物碳酸铁的化学式为？', options: ['Fe₂(CO₃)₃', 'K₂CO₃', 'Fe₂CO₃3', 'BaCO₃'], answer: 0, explanation: '铁显+3价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂(CO₃)₃。' },
    { content: '碳酸铁由铁和碳酸根组成，已知铁显+3价、碳酸根显-2价，其化学式是？', options: ['Fe₂(CO₃)₃', 'K₂CO₃', 'Fe₂CO₃3', 'BaCO₃'], answer: 0, explanation: '铁显+3价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂(CO₃)₃。' },
    { content: '已知铁显+3价、氧显-2价，氧化铁的化学式是？', options: ['Fe₂(SO₄)₃', 'ZnO', 'Fe₂O₃', 'CaO'], answer: 2, explanation: '铁显+3价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂O₃。' },
    { content: '铁显+3价，氧显-2价，二者形成的化合物氧化铁的化学式为？', options: ['Fe₂(SO₄)₃', 'ZnO', 'Fe₂O₃', 'CaO'], answer: 2, explanation: '铁显+3价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂O₃。' },
    { content: '氧化铁由铁和氧组成，已知铁显+3价、氧显-2价，其化学式是？', options: ['Fe₂(SO₄)₃', 'ZnO', 'Fe₂O₃', 'CaO'], answer: 2, explanation: '铁显+3价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe₂O₃。' },
    { content: '已知亚铁显+2价、氯显-1价，氯化亚铁的化学式是？', options: ['BaCl₂', 'FeCl₂', 'ZnCl₂', 'FeCO₃'], answer: 1, explanation: '亚铁显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCl₂。' },
    { content: '亚铁显+2价，氯显-1价，二者形成的化合物氯化亚铁的化学式为？', options: ['BaCl₂', 'FeCl₂', 'ZnCl₂', 'FeCO₃'], answer: 1, explanation: '亚铁显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCl₂。' },
    { content: '氯化亚铁由亚铁和氯组成，已知亚铁显+2价、氯显-1价，其化学式是？', options: ['BaCl₂', 'FeCl₂', 'ZnCl₂', 'FeCO₃'], answer: 1, explanation: '亚铁显+2价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCl₂。' },
    { content: '已知亚铁显+2价、硝酸根显-1价，硝酸亚铁的化学式是？', options: ['Zn(NO₃)₂', 'FeNO₃2', 'Fe(NO₃)₂', 'Ba(NO₃)₂'], answer: 2, explanation: '亚铁显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(NO₃)₂。' },
    { content: '亚铁显+2价，硝酸根显-1价，二者形成的化合物硝酸亚铁的化学式为？', options: ['Zn(NO₃)₂', 'FeNO₃2', 'Fe(NO₃)₂', 'Ba(NO₃)₂'], answer: 2, explanation: '亚铁显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(NO₃)₂。' },
    { content: '硝酸亚铁由亚铁和硝酸根组成，已知亚铁显+2价、硝酸根显-1价，其化学式是？', options: ['Zn(NO₃)₂', 'FeNO₃2', 'Fe(NO₃)₂', 'Ba(NO₃)₂'], answer: 2, explanation: '亚铁显+2价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(NO₃)₂。' },
    { content: '已知亚铁显+2价、氢氧根显-1价，氢氧化亚铁的化学式是？', options: ['Fe(OH)₂', 'Ba(OH)₂', 'NaOH', 'FeOH₂'], answer: 0, explanation: '亚铁显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(OH)₂。' },
    { content: '亚铁显+2价，氢氧根显-1价，二者形成的化合物氢氧化亚铁的化学式为？', options: ['Fe(OH)₂', 'Ba(OH)₂', 'NaOH', 'FeOH₂'], answer: 0, explanation: '亚铁显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(OH)₂。' },
    { content: '氢氧化亚铁由亚铁和氢氧根组成，已知亚铁显+2价、氢氧根显-1价，其化学式是？', options: ['Fe(OH)₂', 'Ba(OH)₂', 'NaOH', 'FeOH₂'], answer: 0, explanation: '亚铁显+2价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Fe(OH)₂。' },
    { content: '已知亚铁显+2价、硫酸根显-2价，硫酸亚铁的化学式是？', options: ['FeSO₄', 'CaSO₄', 'Al₂(SO₄)₃', 'Fe(NO₃)₂'], answer: 0, explanation: '亚铁显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeSO₄。' },
    { content: '亚铁显+2价，硫酸根显-2价，二者形成的化合物硫酸亚铁的化学式为？', options: ['FeSO₄', 'CaSO₄', 'Al₂(SO₄)₃', 'Fe(NO₃)₂'], answer: 0, explanation: '亚铁显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeSO₄。' },
    { content: '硫酸亚铁由亚铁和硫酸根组成，已知亚铁显+2价、硫酸根显-2价，其化学式是？', options: ['FeSO₄', 'CaSO₄', 'Al₂(SO₄)₃', 'Fe(NO₃)₂'], answer: 0, explanation: '亚铁显+2价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeSO₄。' },
    { content: '已知亚铁显+2价、碳酸根显-2价，碳酸亚铁的化学式是？', options: ['Al₂(CO₃)₃', 'FeCO₃', 'FeO', 'Ag₂CO₃'], answer: 1, explanation: '亚铁显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCO₃。' },
    { content: '亚铁显+2价，碳酸根显-2价，二者形成的化合物碳酸亚铁的化学式为？', options: ['Al₂(CO₃)₃', 'FeCO₃', 'FeO', 'Ag₂CO₃'], answer: 1, explanation: '亚铁显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCO₃。' },
    { content: '碳酸亚铁由亚铁和碳酸根组成，已知亚铁显+2价、碳酸根显-2价，其化学式是？', options: ['Al₂(CO₃)₃', 'FeCO₃', 'FeO', 'Ag₂CO₃'], answer: 1, explanation: '亚铁显+2价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeCO₃。' },
    { content: '已知亚铁显+2价、氧显-2价，氧化亚铁的化学式是？', options: ['CuO', 'FeSO₄', 'FeO', 'ZnO'], answer: 2, explanation: '亚铁显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeO。' },
    { content: '亚铁显+2价，氧显-2价，二者形成的化合物氧化亚铁的化学式为？', options: ['CuO', 'FeSO₄', 'FeO', 'ZnO'], answer: 2, explanation: '亚铁显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeO。' },
    { content: '氧化亚铁由亚铁和氧组成，已知亚铁显+2价、氧显-2价，其化学式是？', options: ['CuO', 'FeSO₄', 'FeO', 'ZnO'], answer: 2, explanation: '亚铁显+2价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeO。' },
    { content: '已知亚铁显+2价、硫显-2价，硫化亚铁的化学式是？', options: ['Ag₂S', 'CaS', 'FeS', 'FeSO₄'], answer: 2, explanation: '亚铁显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeS。' },
    { content: '亚铁显+2价，硫显-2价，二者形成的化合物硫化亚铁的化学式为？', options: ['Ag₂S', 'CaS', 'FeS', 'FeSO₄'], answer: 2, explanation: '亚铁显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeS。' },
    { content: '硫化亚铁由亚铁和硫组成，已知亚铁显+2价、硫显-2价，其化学式是？', options: ['Ag₂S', 'CaS', 'FeS', 'FeSO₄'], answer: 2, explanation: '亚铁显+2价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 FeS。' },
    { content: '已知铝显+3价、氯显-1价，氯化铝的化学式是？', options: ['BaCl₂', 'AlCl₃', 'Al(OH)₃', 'FeCl₂'], answer: 1, explanation: '铝显+3价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AlCl₃。' },
    { content: '铝显+3价，氯显-1价，二者形成的化合物氯化铝的化学式为？', options: ['BaCl₂', 'AlCl₃', 'Al(OH)₃', 'FeCl₂'], answer: 1, explanation: '铝显+3价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AlCl₃。' },
    { content: '氯化铝由铝和氯组成，已知铝显+3价、氯显-1价，其化学式是？', options: ['BaCl₂', 'AlCl₃', 'Al(OH)₃', 'FeCl₂'], answer: 1, explanation: '铝显+3价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 AlCl₃。' },
    { content: '已知铝显+3价、硝酸根显-1价，硝酸铝的化学式是？', options: ['AlNO₃3', 'AgNO₃', 'KNO₃', 'Al(NO₃)₃'], answer: 3, explanation: '铝显+3价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al(NO₃)₃。' },
    { content: '铝显+3价，硝酸根显-1价，二者形成的化合物硝酸铝的化学式为？', options: ['AlNO₃3', 'AgNO₃', 'KNO₃', 'Al(NO₃)₃'], answer: 3, explanation: '铝显+3价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al(NO₃)₃。' },
    { content: '硝酸铝由铝和硝酸根组成，已知铝显+3价、硝酸根显-1价，其化学式是？', options: ['AlNO₃3', 'AgNO₃', 'KNO₃', 'Al(NO₃)₃'], answer: 3, explanation: '铝显+3价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al(NO₃)₃。' },
    { content: '已知铝显+3价、氢氧根显-1价，氢氧化铝的化学式是？', options: ['AlOH₃', 'Zn(OH)₂', 'Cu(OH)₂', 'Al(OH)₃'], answer: 3, explanation: '铝显+3价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al(OH)₃。' },
    { content: '铝显+3价，氢氧根显-1价，二者形成的化合物氢氧化铝的化学式为？', options: ['AlOH₃', 'Zn(OH)₂', 'Cu(OH)₂', 'Al(OH)₃'], answer: 3, explanation: '铝显+3价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al(OH)₃。' },
    { content: '氢氧化铝由铝和氢氧根组成，已知铝显+3价、氢氧根显-1价，其化学式是？', options: ['AlOH₃', 'Zn(OH)₂', 'Cu(OH)₂', 'Al(OH)₃'], answer: 3, explanation: '铝显+3价、氢氧根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al(OH)₃。' },
    { content: '已知铝显+3价、硫酸根显-2价，硫酸铝的化学式是？', options: ['Al₂(SO₄)₃', 'ZnSO₄', 'Ag₂SO₄', 'Al₂SO₄3'], answer: 0, explanation: '铝显+3价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂(SO₄)₃。' },
    { content: '铝显+3价，硫酸根显-2价，二者形成的化合物硫酸铝的化学式为？', options: ['Al₂(SO₄)₃', 'ZnSO₄', 'Ag₂SO₄', 'Al₂SO₄3'], answer: 0, explanation: '铝显+3价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂(SO₄)₃。' },
    { content: '硫酸铝由铝和硫酸根组成，已知铝显+3价、硫酸根显-2价，其化学式是？', options: ['Al₂(SO₄)₃', 'ZnSO₄', 'Ag₂SO₄', 'Al₂SO₄3'], answer: 0, explanation: '铝显+3价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂(SO₄)₃。' },
    { content: '已知铝显+3价、碳酸根显-2价，碳酸铝的化学式是？', options: ['Al₂(CO₃)₃', 'BaCO₃', 'Al₂CO₃3', 'CaCO₃'], answer: 0, explanation: '铝显+3价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂(CO₃)₃。' },
    { content: '铝显+3价，碳酸根显-2价，二者形成的化合物碳酸铝的化学式为？', options: ['Al₂(CO₃)₃', 'BaCO₃', 'Al₂CO₃3', 'CaCO₃'], answer: 0, explanation: '铝显+3价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂(CO₃)₃。' },
    { content: '碳酸铝由铝和碳酸根组成，已知铝显+3价、碳酸根显-2价，其化学式是？', options: ['Al₂(CO₃)₃', 'BaCO₃', 'Al₂CO₃3', 'CaCO₃'], answer: 0, explanation: '铝显+3价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂(CO₃)₃。' },
    { content: '已知铝显+3价、氧显-2价，氧化铝的化学式是？', options: ['Ag₂O', 'Al₂S₃', 'Al₂O₃', 'FeO'], answer: 2, explanation: '铝显+3价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂O₃。' },
    { content: '铝显+3价，氧显-2价，二者形成的化合物氧化铝的化学式为？', options: ['Ag₂O', 'Al₂S₃', 'Al₂O₃', 'FeO'], answer: 2, explanation: '铝显+3价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂O₃。' },
    { content: '氧化铝由铝和氧组成，已知铝显+3价、氧显-2价，其化学式是？', options: ['Ag₂O', 'Al₂S₃', 'Al₂O₃', 'FeO'], answer: 2, explanation: '铝显+3价、氧显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂O₃。' },
    { content: '已知铝显+3价、硫显-2价，硫化铝的化学式是？', options: ['CuS', 'Al(OH)₃', 'Al₂S₃', 'CaS'], answer: 2, explanation: '铝显+3价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂S₃。' },
    { content: '铝显+3价，硫显-2价，二者形成的化合物硫化铝的化学式为？', options: ['CuS', 'Al(OH)₃', 'Al₂S₃', 'CaS'], answer: 2, explanation: '铝显+3价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂S₃。' },
    { content: '硫化铝由铝和硫组成，已知铝显+3价、硫显-2价，其化学式是？', options: ['CuS', 'Al(OH)₃', 'Al₂S₃', 'CaS'], answer: 2, explanation: '铝显+3价、硫显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 Al₂S₃。' },
    { content: '已知铵根显+1价、氯显-1价，氯化铵根的化学式是？', options: ['NH₄Cl', 'KCl', 'MgCl₂', 'NH₄NO₃'], answer: 0, explanation: '铵根显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NH₄Cl。' },
    { content: '铵根显+1价，氯显-1价，二者形成的化合物氯化铵根的化学式为？', options: ['NH₄Cl', 'KCl', 'MgCl₂', 'NH₄NO₃'], answer: 0, explanation: '铵根显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NH₄Cl。' },
    { content: '氯化铵根由铵根和氯组成，已知铵根显+1价、氯显-1价，其化学式是？', options: ['NH₄Cl', 'KCl', 'MgCl₂', 'NH₄NO₃'], answer: 0, explanation: '铵根显+1价、氯显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NH₄Cl。' },
    { content: '已知铵根显+1价、硝酸根显-1价，硝酸铵根的化学式是？', options: ['NH₄NO₃', '(NH₄)₂SO₄', 'Ba(NO₃)₂', 'Mg(NO₃)₂'], answer: 0, explanation: '铵根显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NH₄NO₃。' },
    { content: '铵根显+1价，硝酸根显-1价，二者形成的化合物硝酸铵根的化学式为？', options: ['NH₄NO₃', '(NH₄)₂SO₄', 'Ba(NO₃)₂', 'Mg(NO₃)₂'], answer: 0, explanation: '铵根显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NH₄NO₃。' },
    { content: '硝酸铵根由铵根和硝酸根组成，已知铵根显+1价、硝酸根显-1价，其化学式是？', options: ['NH₄NO₃', '(NH₄)₂SO₄', 'Ba(NO₃)₂', 'Mg(NO₃)₂'], answer: 0, explanation: '铵根显+1价、硝酸根显-1价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 NH₄NO₃。' },
    { content: '已知铵根显+1价、硫酸根显-2价，硫酸铵根的化学式是？', options: ['BaSO₄', '(NH₄)₂SO₄', 'NH₄Cl', 'Na₂SO₄'], answer: 1, explanation: '铵根显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 (NH₄)₂SO₄。' },
    { content: '铵根显+1价，硫酸根显-2价，二者形成的化合物硫酸铵根的化学式为？', options: ['BaSO₄', '(NH₄)₂SO₄', 'NH₄Cl', 'Na₂SO₄'], answer: 1, explanation: '铵根显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 (NH₄)₂SO₄。' },
    { content: '硫酸铵根由铵根和硫酸根组成，已知铵根显+1价、硫酸根显-2价，其化学式是？', options: ['BaSO₄', '(NH₄)₂SO₄', 'NH₄Cl', 'Na₂SO₄'], answer: 1, explanation: '铵根显+1价、硫酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 (NH₄)₂SO₄。' },
    { content: '已知铵根显+1价、碳酸根显-2价，碳酸铵根的化学式是？', options: ['(NH₄)₂CO₃', 'Fe₂(CO₃)₃', 'K₂CO₃', 'NH₄Cl'], answer: 0, explanation: '铵根显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 (NH₄)₂CO₃。' },
    { content: '铵根显+1价，碳酸根显-2价，二者形成的化合物碳酸铵根的化学式为？', options: ['(NH₄)₂CO₃', 'Fe₂(CO₃)₃', 'K₂CO₃', 'NH₄Cl'], answer: 0, explanation: '铵根显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 (NH₄)₂CO₃。' },
    { content: '碳酸铵根由铵根和碳酸根组成，已知铵根显+1价、碳酸根显-2价，其化学式是？', options: ['(NH₄)₂CO₃', 'Fe₂(CO₃)₃', 'K₂CO₃', 'NH₄Cl'], answer: 0, explanation: '铵根显+1价、碳酸根显-2价，按化合价十字交叉并化简，使各元素化合价代数和为零，化学式为 (NH₄)₂CO₃。' },
    { content: '水的相对分子质量是？', options: ['17', '36', '19', '18'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 1×16 = 18。' },
    { content: '计算：水（H₂O）的相对分子质量为？', options: ['17', '36', '19', '18'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 1×16 = 18。' },
    { content: '水的式量是？', options: ['17', '36', '19', '18'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 1×16 = 18。' },
    { content: '二氧化碳的相对分子质量是？', options: ['60', '28', '88', '44'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 2×16 = 44。' },
    { content: '计算：二氧化碳（CO₂）的相对分子质量为？', options: ['60', '28', '88', '44'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 2×16 = 44。' },
    { content: '二氧化碳的式量是？', options: ['60', '28', '88', '44'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 2×16 = 44。' },
    { content: '一氧化碳的相对分子质量是？', options: ['28', '14', '56', '42'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 1×16 = 28。' },
    { content: '计算：一氧化碳（CO）的相对分子质量为？', options: ['28', '14', '56', '42'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 1×16 = 28。' },
    { content: '一氧化碳的式量是？', options: ['28', '14', '56', '42'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 1×16 = 28。' },
    { content: '计算：氧气（O₂）的相对分子质量为？', options: ['48', '16', '32', '64'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×16 = 32。' },
    { content: '氧气的式量是？', options: ['48', '16', '32', '64'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×16 = 32。' },
    { content: '臭氧的相对分子质量是？', options: ['48', '32', '96', '64'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：3×16 = 48。' },
    { content: '计算：臭氧（O₃）的相对分子质量为？', options: ['48', '32', '96', '64'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：3×16 = 48。' },
    { content: '臭氧的式量是？', options: ['48', '32', '96', '64'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：3×16 = 48。' },
    { content: '氢气的相对分子质量是？', options: ['3', '1', '4', '2'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 = 2。' },
    { content: '计算：氢气（H₂）的相对分子质量为？', options: ['3', '1', '4', '2'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 = 2。' },
    { content: '氢气的式量是？', options: ['3', '1', '4', '2'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 = 2。' },
    { content: '氮气的相对分子质量是？', options: ['14', '56', '42', '28'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 = 28。' },
    { content: '计算：氮气（N₂）的相对分子质量为？', options: ['14', '56', '42', '28'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 = 28。' },
    { content: '氮气的式量是？', options: ['14', '56', '42', '28'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 = 28。' },
    { content: '氨气的相对分子质量是？', options: ['16', '34', '17', '18'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 3×1 = 17。' },
    { content: '计算：氨气（NH₃）的相对分子质量为？', options: ['16', '34', '17', '18'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 3×1 = 17。' },
    { content: '氨气的式量是？', options: ['16', '34', '17', '18'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 3×1 = 17。' },
    { content: '甲烷的相对分子质量是？', options: ['32', '16', '17', '15'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 4×1 = 16。' },
    { content: '计算：甲烷（CH₄）的相对分子质量为？', options: ['32', '16', '17', '15'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 4×1 = 16。' },
    { content: '甲烷的式量是？', options: ['32', '16', '17', '15'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×12 + 4×1 = 16。' },
    { content: '氯化氢的相对分子质量是？', options: ['54.75', '36.5', '18.25', '73'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×1 + 1×35.5 = 36.5。' },
    { content: '计算：氯化氢（HCl）的相对分子质量为？', options: ['54.75', '36.5', '18.25', '73'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×1 + 1×35.5 = 36.5。' },
    { content: '氯化氢的式量是？', options: ['54.75', '36.5', '18.25', '73'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×1 + 1×35.5 = 36.5。' },
    { content: '氯化钠的相对分子质量是？', options: ['117', '87.75', '29.25', '58.5'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×35.5 = 58.5。' },
    { content: '计算：氯化钠（NaCl）的相对分子质量为？', options: ['117', '87.75', '29.25', '58.5'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×35.5 = 58.5。' },
    { content: '氯化钠的式量是？', options: ['117', '87.75', '29.25', '58.5'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×35.5 = 58.5。' },
    { content: '氢氧化钠的相对分子质量是？', options: ['80', '20', '40', '60'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×16 + 1×1 = 40。' },
    { content: '计算：氢氧化钠（NaOH）的相对分子质量为？', options: ['80', '20', '40', '60'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×16 + 1×1 = 40。' },
    { content: '氢氧化钠的式量是？', options: ['80', '20', '40', '60'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×16 + 1×1 = 40。' },
    { content: '硫酸的相对分子质量是？', options: ['82', '97', '98', '99'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 1×32 + 4×16 = 98。' },
    { content: '计算：硫酸（H₂SO₄）的相对分子质量为？', options: ['82', '97', '98', '99'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 1×32 + 4×16 = 98。' },
    { content: '硫酸的式量是？', options: ['82', '97', '98', '99'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 1×32 + 4×16 = 98。' },
    { content: '碳酸钠的相对分子质量是？', options: ['122', '129', '106', '90'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×23 + 1×12 + 3×16 = 106。' },
    { content: '计算：碳酸钠（Na₂CO₃）的相对分子质量为？', options: ['122', '129', '106', '90'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×23 + 1×12 + 3×16 = 106。' },
    { content: '碳酸钠的式量是？', options: ['122', '129', '106', '90'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×23 + 1×12 + 3×16 = 106。' },
    { content: '碳酸钙的相对分子质量是？', options: ['116', '200', '84', '100'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 1×12 + 3×16 = 100。' },
    { content: '计算：碳酸钙（CaCO₃）的相对分子质量为？', options: ['116', '200', '84', '100'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 1×12 + 3×16 = 100。' },
    { content: '碳酸钙的式量是？', options: ['116', '200', '84', '100'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 1×12 + 3×16 = 100。' },
    { content: '氧化钙的相对分子质量是？', options: ['84', '28', '112', '56'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 1×16 = 56。' },
    { content: '计算：氧化钙（CaO）的相对分子质量为？', options: ['84', '28', '112', '56'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 1×16 = 56。' },
    { content: '氧化钙的式量是？', options: ['84', '28', '112', '56'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 1×16 = 56。' },
    { content: '氧化铁的相对分子质量是？', options: ['216', '160', '144', '104'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×56 + 3×16 = 160。' },
    { content: '计算：氧化铁（Fe₂O₃）的相对分子质量为？', options: ['216', '160', '144', '104'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×56 + 3×16 = 160。' },
    { content: '氧化铁的式量是？', options: ['216', '160', '144', '104'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×56 + 3×16 = 160。' },
    { content: '四氧化三铁的相对分子质量是？', options: ['288', '216', '232', '176'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：3×56 + 4×16 = 232。' },
    { content: '计算：四氧化三铁（Fe₃O₄）的相对分子质量为？', options: ['288', '216', '232', '176'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：3×56 + 4×16 = 232。' },
    { content: '四氧化三铁的式量是？', options: ['288', '216', '232', '176'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：3×56 + 4×16 = 232。' },
    { content: '氧化铜的相对分子质量是？', options: ['40', '80', '120', '160'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×16 = 80。' },
    { content: '计算：氧化铜（CuO）的相对分子质量为？', options: ['40', '80', '120', '160'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×16 = 80。' },
    { content: '氧化铜的式量是？', options: ['40', '80', '120', '160'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×16 = 80。' },
    { content: '二氧化硫的相对分子质量是？', options: ['64', '128', '80', '48'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×32 + 2×16 = 64。' },
    { content: '计算：二氧化硫（SO₂）的相对分子质量为？', options: ['64', '128', '80', '48'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×32 + 2×16 = 64。' },
    { content: '二氧化硫的式量是？', options: ['64', '128', '80', '48'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×32 + 2×16 = 64。' },
    { content: '三氧化硫的相对分子质量是？', options: ['64', '160', '80', '96'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×32 + 3×16 = 80。' },
    { content: '计算：三氧化硫（SO₃）的相对分子质量为？', options: ['64', '160', '80', '96'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×32 + 3×16 = 80。' },
    { content: '三氧化硫的式量是？', options: ['64', '160', '80', '96'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×32 + 3×16 = 80。' },
    { content: '硝酸的相对分子质量是？', options: ['47', '63', '79', '126'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×1 + 1×14 + 3×16 = 63。' },
    { content: '计算：硝酸（HNO₃）的相对分子质量为？', options: ['47', '63', '79', '126'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×1 + 1×14 + 3×16 = 63。' },
    { content: '硝酸的式量是？', options: ['47', '63', '79', '126'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×1 + 1×14 + 3×16 = 63。' },
    { content: '氯酸钾的相对分子质量是？', options: ['138.5', '122.5', '106.5', '245'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×35.5 + 3×16 = 122.5。' },
    { content: '计算：氯酸钾（KClO₃）的相对分子质量为？', options: ['138.5', '122.5', '106.5', '245'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×35.5 + 3×16 = 122.5。' },
    { content: '氯酸钾的式量是？', options: ['138.5', '122.5', '106.5', '245'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×35.5 + 3×16 = 122.5。' },
    { content: '高锰酸钾的相对分子质量是？', options: ['174', '316', '158', '142'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×55 + 4×16 = 158。' },
    { content: '计算：高锰酸钾（KMnO₄）的相对分子质量为？', options: ['174', '316', '158', '142'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×55 + 4×16 = 158。' },
    { content: '高锰酸钾的式量是？', options: ['174', '316', '158', '142'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×55 + 4×16 = 158。' },
    { content: '氧化镁的相对分子质量是？', options: ['20', '40', '80', '60'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 1×16 = 40。' },
    { content: '计算：氧化镁（MgO）的相对分子质量为？', options: ['20', '40', '80', '60'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 1×16 = 40。' },
    { content: '氧化镁的式量是？', options: ['20', '40', '80', '60'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 1×16 = 40。' },
    { content: '氧化铝的相对分子质量是？', options: ['102', '86', '129', '118'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：2×27 + 3×16 = 102。' },
    { content: '计算：氧化铝（Al₂O₃）的相对分子质量为？', options: ['102', '86', '129', '118'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：2×27 + 3×16 = 102。' },
    { content: '氧化铝的式量是？', options: ['102', '86', '129', '118'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：2×27 + 3×16 = 102。' },
    { content: '二氧化硅的相对分子质量是？', options: ['120', '44', '60', '76'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×28 + 2×16 = 60。' },
    { content: '计算：二氧化硅（SiO₂）的相对分子质量为？', options: ['120', '44', '60', '76'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×28 + 2×16 = 60。' },
    { content: '二氧化硅的式量是？', options: ['120', '44', '60', '76'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×28 + 2×16 = 60。' },
    { content: '过氧化氢的相对分子质量是？', options: ['35', '34', '18', '50'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 2×16 = 34。' },
    { content: '计算：过氧化氢（H₂O₂）的相对分子质量为？', options: ['35', '34', '18', '50'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 2×16 = 34。' },
    { content: '过氧化氢的式量是？', options: ['35', '34', '18', '50'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×1 + 2×16 = 34。' },
    { content: '硫酸铜的相对分子质量是？', options: ['176', '320', '144', '160'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×32 + 4×16 = 160。' },
    { content: '计算：硫酸铜（CuSO₄）的相对分子质量为？', options: ['176', '320', '144', '160'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×32 + 4×16 = 160。' },
    { content: '硫酸铜的式量是？', options: ['176', '320', '144', '160'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×32 + 4×16 = 160。' },
    { content: '五水硫酸铜（胆矾）的相对分子质量是？', options: ['266', '250', '251', '249'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×32 + 9×16 + 10×1 = 250。' },
    { content: '计算：五水硫酸铜（胆矾）（CuSO₄·5H₂O）的相对分子质量为？', options: ['266', '250', '251', '249'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×32 + 9×16 + 10×1 = 250。' },
    { content: '五水硫酸铜（胆矾）的式量是？', options: ['266', '250', '251', '249'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 1×32 + 9×16 + 10×1 = 250。' },
    { content: '碳酸氢钠的相对分子质量是？', options: ['168', '84', '100', '68'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×1 + 1×12 + 3×16 = 84。' },
    { content: '计算：碳酸氢钠（NaHCO₃）的相对分子质量为？', options: ['168', '84', '100', '68'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×1 + 1×12 + 3×16 = 84。' },
    { content: '碳酸氢钠的式量是？', options: ['168', '84', '100', '68'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×23 + 1×1 + 1×12 + 3×16 = 84。' },
    { content: '氢氧化钙的相对分子质量是？', options: ['74', '73', '75', '90'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 2×16 + 2×1 = 74。' },
    { content: '计算：氢氧化钙（Ca(OH)₂）的相对分子质量为？', options: ['74', '73', '75', '90'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 2×16 + 2×1 = 74。' },
    { content: '氢氧化钙的式量是？', options: ['74', '73', '75', '90'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 2×16 + 2×1 = 74。' },
    { content: '氯化铁的相对分子质量是？', options: ['198', '127', '162.5', '325'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 3×35.5 = 162.5。' },
    { content: '计算：氯化铁（FeCl₃）的相对分子质量为？', options: ['198', '127', '162.5', '325'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 3×35.5 = 162.5。' },
    { content: '氯化铁的式量是？', options: ['198', '127', '162.5', '325'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 3×35.5 = 162.5。' },
    { content: '氯化亚铁的相对分子质量是？', options: ['162.5', '91.5', '127', '254'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 2×35.5 = 127。' },
    { content: '计算：氯化亚铁（FeCl₂）的相对分子质量为？', options: ['162.5', '91.5', '127', '254'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 2×35.5 = 127。' },
    { content: '氯化亚铁的式量是？', options: ['162.5', '91.5', '127', '254'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 2×35.5 = 127。' },
    { content: '硫酸亚铁的相对分子质量是？', options: ['152', '168', '304', '136'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 1×32 + 4×16 = 152。' },
    { content: '计算：硫酸亚铁（FeSO₄）的相对分子质量为？', options: ['152', '168', '304', '136'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 1×32 + 4×16 = 152。' },
    { content: '硫酸亚铁的式量是？', options: ['152', '168', '304', '136'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 1×32 + 4×16 = 152。' },
    { content: '氯化钾的相对分子质量是？', options: ['111.75', '149', '74.5', '37.25'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×35.5 = 74.5。' },
    { content: '计算：氯化钾（KCl）的相对分子质量为？', options: ['111.75', '149', '74.5', '37.25'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×35.5 = 74.5。' },
    { content: '氯化钾的式量是？', options: ['111.75', '149', '74.5', '37.25'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×35.5 = 74.5。' },
    { content: '硝酸钾的相对分子质量是？', options: ['101', '202', '117', '85'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×14 + 3×16 = 101。' },
    { content: '计算：硝酸钾（KNO₃）的相对分子质量为？', options: ['101', '202', '117', '85'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×14 + 3×16 = 101。' },
    { content: '硝酸钾的式量是？', options: ['101', '202', '117', '85'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×14 + 3×16 = 101。' },
    { content: '氯化铵的相对分子质量是？', options: ['53.5', '107', '52.5', '54.5'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 4×1 + 1×35.5 = 53.5。' },
    { content: '计算：氯化铵（NH₄Cl）的相对分子质量为？', options: ['53.5', '107', '52.5', '54.5'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 4×1 + 1×35.5 = 53.5。' },
    { content: '氯化铵的式量是？', options: ['53.5', '107', '52.5', '54.5'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 4×1 + 1×35.5 = 53.5。' },
    { content: '硝酸铵的相对分子质量是？', options: ['66', '94', '96', '80'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 + 4×1 + 3×16 = 80。' },
    { content: '计算：硝酸铵（NH₄NO₃）的相对分子质量为？', options: ['66', '94', '96', '80'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 + 4×1 + 3×16 = 80。' },
    { content: '硝酸铵的式量是？', options: ['66', '94', '96', '80'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 + 4×1 + 3×16 = 80。' },
    { content: '硫酸钡的相对分子质量是？', options: ['217', '249', '233', '466'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×137 + 1×32 + 4×16 = 233。' },
    { content: '计算：硫酸钡（BaSO₄）的相对分子质量为？', options: ['217', '249', '233', '466'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×137 + 1×32 + 4×16 = 233。' },
    { content: '硫酸钡的式量是？', options: ['217', '249', '233', '466'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×137 + 1×32 + 4×16 = 233。' },
    { content: '硫酸锌的相对分子质量是？', options: ['322', '177', '145', '161'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×32 + 4×16 = 161。' },
    { content: '计算：硫酸锌（ZnSO₄）的相对分子质量为？', options: ['322', '177', '145', '161'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×32 + 4×16 = 161。' },
    { content: '硫酸锌的式量是？', options: ['322', '177', '145', '161'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×32 + 4×16 = 161。' },
    { content: '氯化镁的相对分子质量是？', options: ['130.5', '190', '95', '59.5'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 2×35.5 = 95。' },
    { content: '计算：氯化镁（MgCl₂）的相对分子质量为？', options: ['130.5', '190', '95', '59.5'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 2×35.5 = 95。' },
    { content: '氯化镁的式量是？', options: ['130.5', '190', '95', '59.5'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 2×35.5 = 95。' },
    { content: '氧化钠的相对分子质量是？', options: ['39', '85', '124', '62'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×23 + 1×16 = 62。' },
    { content: '计算：氧化钠（Na₂O）的相对分子质量为？', options: ['39', '85', '124', '62'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×23 + 1×16 = 62。' },
    { content: '氧化钠的式量是？', options: ['39', '85', '124', '62'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×23 + 1×16 = 62。' },
    { content: '氯化钙的相对分子质量是？', options: ['146.5', '222', '75.5', '111'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 2×35.5 = 111。' },
    { content: '计算：氯化钙（CaCl₂）的相对分子质量为？', options: ['146.5', '222', '75.5', '111'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 2×35.5 = 111。' },
    { content: '氯化钙的式量是？', options: ['146.5', '222', '75.5', '111'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×40 + 2×35.5 = 111。' },
    { content: '乙酸的相对分子质量是？', options: ['48', '61', '60', '59'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×12 + 4×1 + 2×16 = 60。' },
    { content: '计算：乙酸（CH₃COOH）的相对分子质量为？', options: ['48', '61', '60', '59'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×12 + 4×1 + 2×16 = 60。' },
    { content: '乙酸的式量是？', options: ['48', '61', '60', '59'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×12 + 4×1 + 2×16 = 60。' },
    { content: '乙醇的相对分子质量是？', options: ['47', '58', '34', '46'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×12 + 6×1 + 1×16 = 46。' },
    { content: '计算：乙醇（C₂H₅OH）的相对分子质量为？', options: ['47', '58', '34', '46'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×12 + 6×1 + 1×16 = 46。' },
    { content: '乙醇的式量是？', options: ['47', '58', '34', '46'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×12 + 6×1 + 1×16 = 46。' },
    { content: '葡萄糖的相对分子质量是？', options: ['180', '181', '179', '196'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：6×12 + 12×1 + 6×16 = 180。' },
    { content: '计算：葡萄糖（C₆H₁2O₆）的相对分子质量为？', options: ['180', '181', '179', '196'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：6×12 + 12×1 + 6×16 = 180。' },
    { content: '葡萄糖的式量是？', options: ['180', '181', '179', '196'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：6×12 + 12×1 + 6×16 = 180。' },
    { content: '二氧化氮的相对分子质量是？', options: ['62', '30', '92', '46'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 2×16 = 46。' },
    { content: '计算：二氧化氮（NO₂）的相对分子质量为？', options: ['62', '30', '92', '46'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 2×16 = 46。' },
    { content: '二氧化氮的式量是？', options: ['62', '30', '92', '46'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 2×16 = 46。' },
    { content: '一氧化氮的相对分子质量是？', options: ['45', '30', '60', '15'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 1×16 = 30。' },
    { content: '计算：一氧化氮（NO）的相对分子质量为？', options: ['45', '30', '60', '15'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 1×16 = 30。' },
    { content: '一氧化氮的式量是？', options: ['45', '30', '60', '15'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×14 + 1×16 = 30。' },
    { content: '硫酸铝的相对分子质量是？', options: ['369', '374', '315', '342'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×27 + 3×32 + 12×16 = 342。' },
    { content: '计算：硫酸铝（Al₂(SO₄)₃）的相对分子质量为？', options: ['369', '374', '315', '342'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×27 + 3×32 + 12×16 = 342。' },
    { content: '硫酸铝的式量是？', options: ['369', '374', '315', '342'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×27 + 3×32 + 12×16 = 342。' },
    { content: '硝酸铜的相对分子质量是？', options: ['188', '204', '174', '172'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 2×14 + 6×16 = 188。' },
    { content: '计算：硝酸铜（Cu(NO₃)₂）的相对分子质量为？', options: ['188', '204', '174', '172'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 2×14 + 6×16 = 188。' },
    { content: '硝酸铜的式量是？', options: ['188', '204', '174', '172'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×64 + 2×14 + 6×16 = 188。' },
    { content: '氢氧化铁的相对分子质量是？', options: ['91', '106', '123', '107'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 3×16 + 3×1 = 107。' },
    { content: '计算：氢氧化铁（Fe(OH)₃）的相对分子质量为？', options: ['91', '106', '123', '107'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 3×16 + 3×1 = 107。' },
    { content: '氢氧化铁的式量是？', options: ['91', '106', '123', '107'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×56 + 3×16 + 3×1 = 107。' },
    { content: '硫酸铵的相对分子质量是？', options: ['116', '132', '146', '133'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 + 8×1 + 1×32 + 4×16 = 132。' },
    { content: '计算：硫酸铵（(NH₄)₂SO₄）的相对分子质量为？', options: ['116', '132', '146', '133'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 + 8×1 + 1×32 + 4×16 = 132。' },
    { content: '硫酸铵的式量是？', options: ['116', '132', '146', '133'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：2×14 + 8×1 + 1×32 + 4×16 = 132。' },
    { content: '氯化银的相对分子质量是？', options: ['71.75', '287', '215.25', '143.5'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×108 + 1×35.5 = 143.5。' },
    { content: '计算：氯化银（AgCl）的相对分子质量为？', options: ['71.75', '287', '215.25', '143.5'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×108 + 1×35.5 = 143.5。' },
    { content: '氯化银的式量是？', options: ['71.75', '287', '215.25', '143.5'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×108 + 1×35.5 = 143.5。' },
    { content: '五氧化二磷的相对分子质量是？', options: ['111', '158', '142', '173'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×31 + 5×16 = 142。' },
    { content: '计算：五氧化二磷（P₂O₅）的相对分子质量为？', options: ['111', '158', '142', '173'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×31 + 5×16 = 142。' },
    { content: '五氧化二磷的式量是？', options: ['111', '158', '142', '173'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：2×31 + 5×16 = 142。' },
    { content: '硫化锌的相对分子质量是？', options: ['194', '48.5', '145.5', '97'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×32 = 97。' },
    { content: '计算：硫化锌（ZnS）的相对分子质量为？', options: ['194', '48.5', '145.5', '97'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×32 = 97。' },
    { content: '硫化锌的式量是？', options: ['194', '48.5', '145.5', '97'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×32 = 97。' },
    { content: '氧化锌的相对分子质量是？', options: ['121.5', '81', '162', '40.5'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×16 = 81。' },
    { content: '计算：氧化锌（ZnO）的相对分子质量为？', options: ['121.5', '81', '162', '40.5'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×16 = 81。' },
    { content: '氧化锌的式量是？', options: ['121.5', '81', '162', '40.5'], answer: 1, explanation: '相对分子质量 = 各原子相对原子质量之和：1×65 + 1×16 = 81。' },
    { content: '氧化汞的相对分子质量是？', options: ['108.5', '434', '217', '325.5'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×201 + 1×16 = 217。' },
    { content: '计算：氧化汞（HgO）的相对分子质量为？', options: ['108.5', '434', '217', '325.5'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×201 + 1×16 = 217。' },
    { content: '氧化汞的式量是？', options: ['108.5', '434', '217', '325.5'], answer: 2, explanation: '相对分子质量 = 各原子相对原子质量之和：1×201 + 1×16 = 217。' },
    { content: '二氧化锰的相对分子质量是？', options: ['87', '174', '71', '103'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×55 + 2×16 = 87。' },
    { content: '计算：二氧化锰（MnO₂）的相对分子质量为？', options: ['87', '174', '71', '103'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×55 + 2×16 = 87。' },
    { content: '二氧化锰的式量是？', options: ['87', '174', '71', '103'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×55 + 2×16 = 87。' },
    { content: '锰酸钾的相对分子质量是？', options: ['181', '158', '213', '197'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×39 + 1×55 + 4×16 = 197。' },
    { content: '计算：锰酸钾（K₂MnO₄）的相对分子质量为？', options: ['181', '158', '213', '197'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×39 + 1×55 + 4×16 = 197。' },
    { content: '锰酸钾的式量是？', options: ['181', '158', '213', '197'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：2×39 + 1×55 + 4×16 = 197。' },
    { content: '硝酸镁的相对分子质量是？', options: ['148', '164', '132', '162'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 2×14 + 6×16 = 148。' },
    { content: '计算：硝酸镁（Mg(NO₃)₂）的相对分子质量为？', options: ['148', '164', '132', '162'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 2×14 + 6×16 = 148。' },
    { content: '硝酸镁的式量是？', options: ['148', '164', '132', '162'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×24 + 2×14 + 6×16 = 148。' },
    { content: '氢氧化钾的相对分子质量是？', options: ['56', '112', '84', '28'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×16 + 1×1 = 56。' },
    { content: '计算：氢氧化钾（KOH）的相对分子质量为？', options: ['56', '112', '84', '28'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×16 + 1×1 = 56。' },
    { content: '氢氧化钾的式量是？', options: ['56', '112', '84', '28'], answer: 0, explanation: '相对分子质量 = 各原子相对原子质量之和：1×39 + 1×16 + 1×1 = 56。' },
    { content: '磷酸的相对分子质量是？', options: ['99', '82', '114', '98'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：3×1 + 1×31 + 4×16 = 98。' },
    { content: '计算：磷酸（H₃PO₄）的相对分子质量为？', options: ['99', '82', '114', '98'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：3×1 + 1×31 + 4×16 = 98。' },
    { content: '磷酸的式量是？', options: ['99', '82', '114', '98'], answer: 3, explanation: '相对分子质量 = 各原子相对原子质量之和：3×1 + 1×31 + 4×16 = 98。' },
    { content: '海水中含量最多的元素是？', options: ['钠', '氧', '氯', '氢'], answer: 1, explanation: '海水绝大部分是水，故含量最多的元素是氧。' },
    { content: '海水中含量最多的金属元素是？', options: ['钠', '镁', '钾', '钙'], answer: 0, explanation: '海水中溶解大量氯化钠，含量最多的金属元素是钠。' },
    { content: '太阳（宇宙）中含量最丰富的元素是？', options: ['碳', '氢', '氦', '氧'], answer: 1, explanation: '太阳和宇宙中最丰富的元素是氢，其次是氦。' },
    { content: '密度最小的金属是？', options: ['钠', '锂', '铝', '镁'], answer: 1, explanation: '锂是最轻的金属，密度比水还小。' },
    { content: '导电性最好的金属是？', options: ['银', '铜', '铝', '金'], answer: 0, explanation: '银导电性最好，铜次之；因价格原因，导线多用铜或铝。' },
    { content: '常温下唯一呈液态的金属是？', options: ['钠', '水', '溴', '汞'], answer: 3, explanation: '汞（水银）常温下是唯一的液态金属；溴是液态非金属。' },
    { content: '常温下唯一呈液态的非金属单质是？', options: ['汞', '溴', '水', '碘'], answer: 1, explanation: '溴常温下是深红棕色液体，是唯一的液态非金属单质。' },
    { content: '形成化合物种类最多的元素是？', options: ['硅', '碳', '氢', '氧'], answer: 1, explanation: '碳原子成键能力强，形成的化合物种类最多（有机物都含碳）。' },
    { content: '生物细胞中含量最多的元素是？', options: ['氢', '氮', '氧', '碳'], answer: 2, explanation: '细胞中含量最多的元素是氧（约占 65%），其次依次为碳、氢、氮。' },
    { content: '空气中稀有气体占的体积分数约为？', options: ['0.94%', '21%', '0.03%', '78%'], answer: 0, explanation: '空气中各成分体积分数：氮气 78%、氧气 21%、稀有气体 0.94%、二氧化碳 0.03%。' },
    { content: '空气中二氧化碳占的体积分数约为？', options: ['0.94%', '0.03%', '21%', '78%'], answer: 1, explanation: '空气中二氧化碳仅约占 0.03%，但含量上升会引起温室效应增强。' },
    { content: '相对原子质量以哪种原子质量的 1/12 作为标准？', options: ['氧原子', '氢原子', '氮原子', '碳-12 原子'], answer: 3, explanation: '以碳-12 原子质量的 1/12 为标准，其他原子质量与它的比值即相对原子质量。' },
    { content: '铝制品耐腐蚀的原因是？', options: ['铝表面生成一层致密的氧化铝薄膜', '氧化铝极易溶于水', '铝的化学性质很不活泼', '铝不能与氧气反应'], answer: 0, explanation: '铝与氧气反应生成致密的 Al₂O₃ 薄膜，阻止内部铝进一步被氧化，因此抗腐蚀性好。' },
    { content: '下列防止铁制品生锈的做法中不合理的是？', options: ['用湿布擦拭保持表面湿润', '涂油或刷漆隔绝空气', '保持表面干燥洁净', '镀上耐腐蚀的金属层'], answer: 0, explanation: '保持湿润会加速生锈；干燥、涂油、刷漆、镀金属都能隔绝氧气和水，防止生锈。' },
    { content: '为了减缓温室效应，下列做法合理的是？', options: ['大量焚烧秸秆', '提倡多开燃油汽车', '多植树造林，减少化石燃料的使用', '把工厂废气直接排放到高空'], answer: 2, explanation: '增加植被吸收 CO₂、减少化石燃料燃烧排放都能减缓温室效应。' },
  ],
  'element_forest:3': [
    { content: '下列物质中，属于氧化物的是？', options: ['O₂', 'H₂O', 'KMnO₄', 'NaCl'], answer: 1, explanation: '氧化物是由两种元素组成且其中一种为氧的化合物；O₂ 是单质，KMnO₄ 含三种元素。' },
    { content: '已知镁元素显 +2 价，则氧化镁的化学式为？', options: ['MgO', 'Mg₂O', 'MgO₂', 'Mg₂O₂'], answer: 0, explanation: 'Mg²⁺ 与 O²⁻ 按 1:1 结合，化学式为 MgO。' },
    { content: '下列物质中氮元素化合价最高的是？', options: ['NH₃', 'N₂', 'HNO₃', 'NO'], answer: 2, explanation: 'NH₃ 中 N 为 -3，N₂ 中为 0，NO 中为 +2，HNO₃ 中为 +5，最高。' },
    { content: '「2H₂O」中数字「2」表示的含义正确的是？', options: ['2 个氢原子', '2 个水分子', '2 个氢分子', '水中含 2 个氢元素'], answer: 1, explanation: '化学式前的系数表示分子个数，2H₂O 表示 2 个水分子。' },
    { content: '生铁和钢性能不同的主要原因是？', options: ['含碳量不同', '含铁量不同', '颜色不同', '产地不同'], answer: 0, explanation: '生铁含碳量约 2%～4.3%，钢约 0.03%～2%，含碳量差异决定性能。' },
    { content: '铝的化合价通常为？', options: ['+3', '+1', '+2', '-3'], answer: 0, explanation: '铝最外层 3 个电子，常见 +3 价。' },
    { content: '元素周期表中原子序数等于？', options: ['质子数', '中子数', '电子层数', '最外层电子数'], answer: 0, explanation: '原子序数 = 核电荷数 = 质子数 = 核外电子数。' },
    { content: '下列符号中表示 2 个水分子的是？', options: ['2H2O', 'H2O2', '(H2O)2', '2H2O2'], answer: 0, explanation: '化学式前加系数表示分子个数。' },
    { content: '离子化合物 NaCl 中钠元素的化合价为？', options: ['+1', '+2', '-1', '0'], answer: 0, explanation: '钠失去 1 个电子成 Na+，化合价 +1。' },
    { content: '相对原子质量以为基准的是？', options: ['碳-12 原子质量的 1/12', '氢原子质量', '氧原子质量', '氮原子质量'], answer: 0, explanation: '相对原子质量以碳-12 原子质量的 1/12 为标准。' },
    { content: '下列各组元素中都属于非金属的是？', options: ['C、S、P', 'Na、Mg、Al', 'Fe、Cu、Zn', 'K、Ca、Ba'], answer: 0, explanation: '碳、硫、磷都是非金属，其余组均为金属。' },
    { content: '下列物质中，属于氧化物且不含金属元素的是？', options: ['CO₂', 'CaO', 'NaCl', 'H₂SO₄'], answer: 0, explanation: 'CO₂ 由碳、氧两种元素组成，是非金属氧化物；CaO 含金属，NaCl 不含氧，H₂SO₄ 含三种元素。' },
    { content: '某元素 R 的氯化物化学式为 RCl₃，则 R 的化合价为？', options: ['+3', '-3', '+1', '+2'], answer: 0, explanation: '氯在氯化物中显 -1 价，3 个 Cl 共 -3，故 R 显 +3 价。' },
    { content: '下列各组物质中，前者为单质、后者为氧化物的是？', options: ['O₂ 与 H₂O', 'CO 与 CO₂', 'H₂O 与 O₂', 'NaCl 与 CaO'], answer: 0, explanation: 'O₂ 是单质、H₂O 是氧化物；CO 也是氧化物，NaCl 是盐。' },
    { content: '已知 X 显 +2 价、Y 显 -1 价，X 与 Y 形成化合物的化学式是？', options: ['XY₂', 'X₂Y', 'XY', 'XY₃'], answer: 0, explanation: '(+2) + 2×(-1) = 0，故化学式为 XY₂。' },
    { content: '下列含硫物质中，硫元素化合价最高的是？', options: ['H₂SO₄', 'SO₂', 'H₂S', 'S'], answer: 0, explanation: 'H₂SO₄ 中 S 为 +6，SO₂ 中为 +4，H₂S 中为 -2，单质 S 中为 0，最高是 +6。' },
    { content: 'Fe₂O₃ 与 Fe₃O₄ 中，氧元素质量分数更高的是？', options: ['Fe₂O₃', 'Fe₃O₄', '两者相等', '无法判断'], answer: 0, explanation: 'Fe₂O₃ 中氧占 48/160 = 30%，Fe₃O₄ 中占 64/232 ≈ 27.6%，故 Fe₂O₃ 更高。' },
    { content: '某金属氧化物化学式为 MO，氧元素质量分数为 20%，则 M 的相对原子质量为？', options: ['64', '40', '56', '24'], answer: 0, explanation: '16/(M+16) = 20% → M = 64（对应铜，CuO）。' },
    { content: '下列物质中，由同一种分子构成的是？', options: ['纯净的水', '空气', '食盐水', '石灰石'], answer: 0, explanation: '纯净的水只含 H₂O 分子；其余均由多种物质混合而成。' },
    { content: '二氧化碳（CO₂）中C元素的质量分数约为？', options: ['38.2%', '27.3%', '16.4%', '13.6%'], answer: 1, explanation: '质量分数 = （C原子个数×相对原子质量）÷相对分子质量 × 100% = (1×12) ÷ 44 × 100% ≈ 27.3%。' },
    { content: '计算二氧化碳（CO₂）中C元素的质量分数：', options: ['38.2%', '27.3%', '16.4%', '13.6%'], answer: 1, explanation: '质量分数 = （C原子个数×相对原子质量）÷相对分子质量 × 100% = (1×12) ÷ 44 × 100% ≈ 27.3%。' },
    { content: '氯化钠（NaCl）中Cl元素的质量分数约为？', options: ['39.3%', '85%', '36.4%', '60.7%'], answer: 3, explanation: '质量分数 = （Cl原子个数×相对原子质量）÷相对分子质量 × 100% = (1×35.5) ÷ 58.5 × 100% ≈ 60.7%。' },
    { content: '计算氯化钠（NaCl）中Cl元素的质量分数：', options: ['39.3%', '85%', '36.4%', '60.7%'], answer: 3, explanation: '质量分数 = （Cl原子个数×相对原子质量）÷相对分子质量 × 100% = (1×35.5) ÷ 58.5 × 100% ≈ 60.7%。' },
    { content: '氧化铁（Fe₂O₃）中Fe元素的质量分数约为？', options: ['35%', '42%', '98%', '70%'], answer: 3, explanation: '质量分数 = （Fe原子个数×相对原子质量）÷相对分子质量 × 100% = (2×56) ÷ 160 × 100% ≈ 70%。' },
    { content: '计算氧化铁（Fe₂O₃）中Fe元素的质量分数：', options: ['35%', '42%', '98%', '70%'], answer: 3, explanation: '质量分数 = （Fe原子个数×相对原子质量）÷相对分子质量 × 100% = (2×56) ÷ 160 × 100% ≈ 70%。' },
    { content: '氧化镁（MgO）中Mg元素的质量分数约为？', options: ['60%', '30%', '84%', '36%'], answer: 0, explanation: '质量分数 = （Mg原子个数×相对原子质量）÷相对分子质量 × 100% = (1×24) ÷ 40 × 100% ≈ 60%。' },
    { content: '计算氧化镁（MgO）中Mg元素的质量分数：', options: ['60%', '30%', '84%', '36%'], answer: 0, explanation: '质量分数 = （Mg原子个数×相对原子质量）÷相对分子质量 × 100% = (1×24) ÷ 40 × 100% ≈ 60%。' },
    { content: '碳酸钙（CaCO₃）中Ca元素的质量分数约为？', options: ['40%', '48%', '24%', '20%'], answer: 0, explanation: '质量分数 = （Ca原子个数×相对原子质量）÷相对分子质量 × 100% = (1×40) ÷ 100 × 100% ≈ 40%。' },
    { content: '计算碳酸钙（CaCO₃）中Ca元素的质量分数：', options: ['40%', '48%', '24%', '20%'], answer: 0, explanation: '质量分数 = （Ca原子个数×相对原子质量）÷相对分子质量 × 100% = (1×40) ÷ 100 × 100% ≈ 40%。' },
    { content: '氯化钾（KCl）中K元素的质量分数约为？', options: ['52.3%', '31.4%', '26.2%', '47.7%'], answer: 0, explanation: '质量分数 = （K原子个数×相对原子质量）÷相对分子质量 × 100% = (1×39) ÷ 74.5 × 100% ≈ 52.3%。' },
    { content: '计算氯化钾（KCl）中K元素的质量分数：', options: ['52.3%', '31.4%', '26.2%', '47.7%'], answer: 0, explanation: '质量分数 = （K原子个数×相对原子质量）÷相对分子质量 × 100% = (1×39) ÷ 74.5 × 100% ≈ 52.3%。' },
    { content: '三氧化硫（SO₃）中S元素的质量分数约为？', options: ['20%', '60%', '40%', '56%'], answer: 2, explanation: '质量分数 = （S原子个数×相对原子质量）÷相对分子质量 × 100% = (1×32) ÷ 80 × 100% ≈ 40%。' },
    { content: '计算三氧化硫（SO₃）中S元素的质量分数：', options: ['20%', '60%', '40%', '56%'], answer: 2, explanation: '质量分数 = （S原子个数×相对原子质量）÷相对分子质量 × 100% = (1×32) ÷ 80 × 100% ≈ 40%。' },
    { content: '硝酸铵（NH₄NO₃）中N元素的质量分数约为？', options: ['60%', '35%', '17.5%', '49%'], answer: 1, explanation: '质量分数 = （N原子个数×相对原子质量）÷相对分子质量 × 100% = (2×14) ÷ 80 × 100% ≈ 35%。' },
    { content: '计算硝酸铵（NH₄NO₃）中N元素的质量分数：', options: ['60%', '35%', '17.5%', '49%'], answer: 1, explanation: '质量分数 = （N原子个数×相对原子质量）÷相对分子质量 × 100% = (2×14) ÷ 80 × 100% ≈ 35%。' },
    { content: '碳酸钙（CaCO₃）中O元素的质量分数约为？', options: ['28.8%', '67.2%', '40%', '48%'], answer: 3, explanation: '质量分数 = （O原子个数×相对原子质量）÷相对分子质量 × 100% = (3×16) ÷ 100 × 100% ≈ 48%。' },
    { content: '计算碳酸钙（CaCO₃）中O元素的质量分数：', options: ['28.8%', '67.2%', '40%', '48%'], answer: 3, explanation: '质量分数 = （O原子个数×相对原子质量）÷相对分子质量 × 100% = (3×16) ÷ 100 × 100% ≈ 48%。' },
    { content: '氧化铝（Al₂O₃）中Al元素的质量分数约为？', options: ['52.9%', '26.5%', '74.1%', '31.8%'], answer: 0, explanation: '质量分数 = （Al原子个数×相对原子质量）÷相对分子质量 × 100% = (2×27) ÷ 102 × 100% ≈ 52.9%。' },
    { content: '计算氧化铝（Al₂O₃）中Al元素的质量分数：', options: ['52.9%', '26.5%', '74.1%', '31.8%'], answer: 0, explanation: '质量分数 = （Al原子个数×相对原子质量）÷相对分子质量 × 100% = (2×27) ÷ 102 × 100% ≈ 52.9%。' },
    { content: '硫酸亚铁（FeSO₄）中Fe元素的质量分数约为？', options: ['22.1%', '36.8%', '51.6%', '18.4%'], answer: 1, explanation: '质量分数 = （Fe原子个数×相对原子质量）÷相对分子质量 × 100% = (1×56) ÷ 152 × 100% ≈ 36.8%。' },
    { content: '计算硫酸亚铁（FeSO₄）中Fe元素的质量分数：', options: ['22.1%', '36.8%', '51.6%', '18.4%'], answer: 1, explanation: '质量分数 = （Fe原子个数×相对原子质量）÷相对分子质量 × 100% = (1×56) ÷ 152 × 100% ≈ 36.8%。' },
    { content: '高锰酸钾（KMnO₄）中Mn元素的质量分数约为？', options: ['20.9%', '34.8%', '24.7%', '40.5%'], answer: 1, explanation: '质量分数 = （Mn原子个数×相对原子质量）÷相对分子质量 × 100% = (1×55) ÷ 158 × 100% ≈ 34.8%。' },
    { content: '计算高锰酸钾（KMnO₄）中Mn元素的质量分数：', options: ['20.9%', '34.8%', '24.7%', '40.5%'], answer: 1, explanation: '质量分数 = （Mn原子个数×相对原子质量）÷相对分子质量 × 100% = (1×55) ÷ 158 × 100% ≈ 34.8%。' },
    { content: '氯化钠（NaCl）中Na元素的质量分数约为？', options: ['23.6%', '19.7%', '39.3%', '60.7%'], answer: 2, explanation: '质量分数 = （Na原子个数×相对原子质量）÷相对分子质量 × 100% = (1×23) ÷ 58.5 × 100% ≈ 39.3%。' },
    { content: '计算氯化钠（NaCl）中Na元素的质量分数：', options: ['23.6%', '19.7%', '39.3%', '60.7%'], answer: 2, explanation: '质量分数 = （Na原子个数×相对原子质量）÷相对分子质量 × 100% = (1×23) ÷ 58.5 × 100% ≈ 39.3%。' },
    { content: '硝酸钾（KNO₃）中N元素的质量分数约为？', options: ['13.9%', '19.4%', '6.9%', '8.3%'], answer: 0, explanation: '质量分数 = （N原子个数×相对原子质量）÷相对分子质量 × 100% = (1×14) ÷ 101 × 100% ≈ 13.9%。' },
    { content: '计算硝酸钾（KNO₃）中N元素的质量分数：', options: ['13.9%', '19.4%', '6.9%', '8.3%'], answer: 0, explanation: '质量分数 = （N原子个数×相对原子质量）÷相对分子质量 × 100% = (1×14) ÷ 101 × 100% ≈ 13.9%。' },
    { content: '二氧化硫（SO₂）中S元素的质量分数约为？', options: ['70%', '50%', '30%', '25%'], answer: 1, explanation: '质量分数 = （S原子个数×相对原子质量）÷相对分子质量 × 100% = (1×32) ÷ 64 × 100% ≈ 50%。' },
    { content: '计算二氧化硫（SO₂）中S元素的质量分数：', options: ['70%', '50%', '30%', '25%'], answer: 1, explanation: '质量分数 = （S原子个数×相对原子质量）÷相对分子质量 × 100% = (1×32) ÷ 64 × 100% ≈ 50%。' },
    { content: '硫酸（H₂SO₄）中S元素的质量分数约为？', options: ['32.7%', '45.7%', '16.3%', '19.6%'], answer: 0, explanation: '质量分数 = （S原子个数×相对原子质量）÷相对分子质量 × 100% = (1×32) ÷ 98 × 100% ≈ 32.7%。' },
    { content: '计算硫酸（H₂SO₄）中S元素的质量分数：', options: ['32.7%', '45.7%', '16.3%', '19.6%'], answer: 0, explanation: '质量分数 = （S原子个数×相对原子质量）÷相对分子质量 × 100% = (1×32) ÷ 98 × 100% ≈ 32.7%。' },
    { content: '尿素（CO(NH2)2）（CO(NH₂)₂）中N元素的质量分数约为？', options: ['46.7%', '26.7%', '65.3%', '23.3%'], answer: 0, explanation: '质量分数 = （N原子个数×相对原子质量）÷相对分子质量 × 100% = (2×14) ÷ 60 × 100% ≈ 46.7%。' },
    { content: '计算尿素（CO(NH2)2）（CO(NH₂)₂）中N元素的质量分数：', options: ['46.7%', '26.7%', '65.3%', '23.3%'], answer: 0, explanation: '质量分数 = （N原子个数×相对原子质量）÷相对分子质量 × 100% = (2×14) ÷ 60 × 100% ≈ 46.7%。' },
  ],
  'periodic_lighthouse:1': [
    { content: '氧元素的元素符号是？', options: ['O', 'H', 'C', 'N'], answer: 0, explanation: 'O 表示氧，H 氢、C 碳、N 氮。' },
    { content: '原子中带正电的粒子是？', options: ['质子', '电子', '中子', '分子'], answer: 0, explanation: '质子带正电，电子带负电，中子不带电。' },
    { content: '地壳中含量居第一位的金属元素是？', options: ['铁', '铝', '钙', '钠'], answer: 1, explanation: '地壳中含量前四位是氧、硅、铝、铁，铝是含量最高的金属元素。' },
    { content: '氢元素的元素符号是？', options: ['He', 'H', 'Hg', 'Ho'], answer: 1, explanation: 'H 表示氢；He 是氦，Hg 是汞。' },
    { content: '一个水分子中含有的氢原子个数是？', options: ['1', '2', '3', '4'], answer: 1, explanation: 'H₂O 的下标 2 表示一个水分子含 2 个氢原子。' },
    { content: '氢原子的核电荷数是？', options: ['1', '2', '0', '8'], answer: 0, explanation: '氢原子质子数为 1，核电荷数即 1。' },
    { content: '元素周期表有多少个周期（目前）？', options: ['7', '8', '6', '9'], answer: 0, explanation: '目前元素周期表共有 7 个周期。' },
    { content: '第一周期的元素有？', options: ['氢和氦', '氢、氦、锂', '锂和铍', '只有氢'], answer: 0, explanation: '第一周期只有氢和氦两种元素。' },
    { content: '氦的元素符号是？', options: ['He', 'H', 'Hg', 'Ha'], answer: 0, explanation: 'He 是氦，稀有气体。' },
    { content: '碳元素的元素符号是？', options: ['C', 'Ca', 'Cl', 'Cu'], answer: 0, explanation: 'C 是碳；Ca 钙、Cl 氯、Cu 铜。' },
    { content: '元素周期表中原子序数为 8 的元素是？', options: ['氧', '氮', '氟', '碳'], answer: 0, explanation: '氧的原子序数为 8；氮为 7、氟为 9、碳为 6。' },
    { content: '钠的元素符号是？', options: ['Na', 'Ne', 'N', 'Ni'], answer: 0, explanation: 'Na 来自拉丁文 Natrium，是钠；Ne 氖、N 氮、Ni 镍。' },
    { content: '原子序数为 1 的元素是？', options: ['氢', '氦', '锂', '氧'], answer: 0, explanation: '氢原子核内只有 1 个质子，原子序数为 1，排在周期表第一位。' },
    { content: '元素周期表第一列（除氢外）的元素大多是？', options: ['金属元素', '非金属元素', '稀有气体', '人工合成元素'], answer: 0, explanation: '第一主族除氢外为碱金属，都是活泼金属元素。' },
    { content: '核外电子带什么电荷？', options: ['负电', '正电', '不带电', '随元素种类改变'], answer: 0, explanation: '电子带负电，质子带正电，中子不带电。' },
    { content: '元素周期表中同一族元素从上到下，电子层数怎样变化？', options: ['逐渐增多', '逐渐减少', '保持不变', '先增多后减少'], answer: 0, explanation: '同族元素最外层电子数相同，每往下一周期就多一个电子层。' },
    { content: '氯元素的原子序数是？', options: ['17', '16', '18', '35'], answer: 0, explanation: '氯原子核内有 17 个质子，原子序数为 17；35 近似其相对原子质量。' },
    { content: '周期表中原子序数是 1 的元素名称是？', options: ['铅', '氧', '氢', '金'], answer: 2, explanation: '氢的原子序数（质子数）为 1。' },
    { content: '质子数为 1 的元素是？', options: ['铅', '氧', '氢', '金'], answer: 2, explanation: '氢的原子序数（质子数）为 1。' },
    { content: '氢元素的原子序数是？', options: ['3', '2', '0', '1'], answer: 3, explanation: '氢的原子序数 = 质子数 = 1。' },
    { content: '氢原子的质子数（原子序数）为？', options: ['3', '2', '0', '1'], answer: 3, explanation: '氢的原子序数 = 质子数 = 1。' },
    { content: '元素氢在周期表中按原子序数排列所处的序号是？', options: ['3', '2', '0', '1'], answer: 3, explanation: '氢的原子序数 = 质子数 = 1。' },
    { content: '原子序数为 2 的元素是？', options: ['铍', '氢', '锂', '氦'], answer: 3, explanation: '氦的原子序数（质子数）为 2。' },
    { content: '周期表中原子序数是 2 的元素名称是？', options: ['铍', '氢', '锂', '氦'], answer: 3, explanation: '氦的原子序数（质子数）为 2。' },
    { content: '质子数为 2 的元素是？', options: ['铍', '氢', '锂', '氦'], answer: 3, explanation: '氦的原子序数（质子数）为 2。' },
    { content: '氦元素的原子序数是？', options: ['0', '2', '1', '4'], answer: 1, explanation: '氦的原子序数 = 质子数 = 2。' },
    { content: '氦原子的质子数（原子序数）为？', options: ['0', '2', '1', '4'], answer: 1, explanation: '氦的原子序数 = 质子数 = 2。' },
    { content: '元素氦在周期表中按原子序数排列所处的序号是？', options: ['0', '2', '1', '4'], answer: 1, explanation: '氦的原子序数 = 质子数 = 2。' },
    { content: '原子序数为 3 的元素是？', options: ['铍', '锂', '硼', '氦'], answer: 1, explanation: '锂的原子序数（质子数）为 3。' },
    { content: '周期表中原子序数是 3 的元素名称是？', options: ['铍', '锂', '硼', '氦'], answer: 1, explanation: '锂的原子序数（质子数）为 3。' },
    { content: '质子数为 3 的元素是？', options: ['铍', '锂', '硼', '氦'], answer: 1, explanation: '锂的原子序数（质子数）为 3。' },
    { content: '锂元素的原子序数是？', options: ['2', '3', '4', '5'], answer: 1, explanation: '锂的原子序数 = 质子数 = 3。' },
    { content: '锂原子的质子数（原子序数）为？', options: ['2', '3', '4', '5'], answer: 1, explanation: '锂的原子序数 = 质子数 = 3。' },
    { content: '元素锂在周期表中按原子序数排列所处的序号是？', options: ['2', '3', '4', '5'], answer: 1, explanation: '锂的原子序数 = 质子数 = 3。' },
    { content: '原子序数为 4 的元素是？', options: ['硼', '氦', '碳', '铍'], answer: 3, explanation: '铍的原子序数（质子数）为 4。' },
    { content: '周期表中原子序数是 4 的元素名称是？', options: ['硼', '氦', '碳', '铍'], answer: 3, explanation: '铍的原子序数（质子数）为 4。' },
    { content: '质子数为 4 的元素是？', options: ['硼', '氦', '碳', '铍'], answer: 3, explanation: '铍的原子序数（质子数）为 4。' },
    { content: '铍元素的原子序数是？', options: ['3', '4', '5', '6'], answer: 1, explanation: '铍的原子序数 = 质子数 = 4。' },
    { content: '铍原子的质子数（原子序数）为？', options: ['3', '4', '5', '6'], answer: 1, explanation: '铍的原子序数 = 质子数 = 4。' },
    { content: '元素铍在周期表中按原子序数排列所处的序号是？', options: ['3', '4', '5', '6'], answer: 1, explanation: '铍的原子序数 = 质子数 = 4。' },
    { content: '原子序数为 5 的元素是？', options: ['氮', '硼', '碳', '锂'], answer: 1, explanation: '硼的原子序数（质子数）为 5。' },
    { content: '周期表中原子序数是 5 的元素名称是？', options: ['氮', '硼', '碳', '锂'], answer: 1, explanation: '硼的原子序数（质子数）为 5。' },
    { content: '质子数为 5 的元素是？', options: ['氮', '硼', '碳', '锂'], answer: 1, explanation: '硼的原子序数（质子数）为 5。' },
    { content: '硼元素的原子序数是？', options: ['4', '3', '5', '6'], answer: 2, explanation: '硼的原子序数 = 质子数 = 5。' },
    { content: '硼原子的质子数（原子序数）为？', options: ['4', '3', '5', '6'], answer: 2, explanation: '硼的原子序数 = 质子数 = 5。' },
    { content: '元素硼在周期表中按原子序数排列所处的序号是？', options: ['4', '3', '5', '6'], answer: 2, explanation: '硼的原子序数 = 质子数 = 5。' },
    { content: '原子序数为 6 的元素是？', options: ['硼', '铍', '碳', '氧'], answer: 2, explanation: '碳的原子序数（质子数）为 6。' },
    { content: '周期表中原子序数是 6 的元素名称是？', options: ['硼', '铍', '碳', '氧'], answer: 2, explanation: '碳的原子序数（质子数）为 6。' },
    { content: '质子数为 6 的元素是？', options: ['硼', '铍', '碳', '氧'], answer: 2, explanation: '碳的原子序数（质子数）为 6。' },
    { content: '碳元素的原子序数是？', options: ['7', '6', '8', '4'], answer: 1, explanation: '碳的原子序数 = 质子数 = 6。' },
    { content: '碳原子的质子数（原子序数）为？', options: ['7', '6', '8', '4'], answer: 1, explanation: '碳的原子序数 = 质子数 = 6。' },
    { content: '元素碳在周期表中按原子序数排列所处的序号是？', options: ['7', '6', '8', '4'], answer: 1, explanation: '碳的原子序数 = 质子数 = 6。' },
    { content: '原子序数为 7 的元素是？', options: ['氧', '硼', '氮', '氟'], answer: 2, explanation: '氮的原子序数（质子数）为 7。' },
    { content: '周期表中原子序数是 7 的元素名称是？', options: ['氧', '硼', '氮', '氟'], answer: 2, explanation: '氮的原子序数（质子数）为 7。' },
    { content: '质子数为 7 的元素是？', options: ['氧', '硼', '氮', '氟'], answer: 2, explanation: '氮的原子序数（质子数）为 7。' },
    { content: '氮元素的原子序数是？', options: ['6', '5', '9', '7'], answer: 3, explanation: '氮的原子序数 = 质子数 = 7。' },
    { content: '氮原子的质子数（原子序数）为？', options: ['6', '5', '9', '7'], answer: 3, explanation: '氮的原子序数 = 质子数 = 7。' },
    { content: '元素氮在周期表中按原子序数排列所处的序号是？', options: ['6', '5', '9', '7'], answer: 3, explanation: '氮的原子序数 = 质子数 = 7。' },
    { content: '原子序数为 8 的元素是？', options: ['氧', '碳', '氟', '氮'], answer: 0, explanation: '氧的原子序数（质子数）为 8。' },
    { content: '周期表中原子序数是 8 的元素名称是？', options: ['氧', '碳', '氟', '氮'], answer: 0, explanation: '氧的原子序数（质子数）为 8。' },
    { content: '质子数为 8 的元素是？', options: ['氧', '碳', '氟', '氮'], answer: 0, explanation: '氧的原子序数（质子数）为 8。' },
    { content: '氧元素的原子序数是？', options: ['10', '9', '8', '7'], answer: 2, explanation: '氧的原子序数 = 质子数 = 8。' },
    { content: '氧原子的质子数（原子序数）为？', options: ['10', '9', '8', '7'], answer: 2, explanation: '氧的原子序数 = 质子数 = 8。' },
    { content: '元素氧在周期表中按原子序数排列所处的序号是？', options: ['10', '9', '8', '7'], answer: 2, explanation: '氧的原子序数 = 质子数 = 8。' },
    { content: '原子序数为 9 的元素是？', options: ['氮', '氟', '氧', '钠'], answer: 1, explanation: '氟的原子序数（质子数）为 9。' },
    { content: '周期表中原子序数是 9 的元素名称是？', options: ['氮', '氟', '氧', '钠'], answer: 1, explanation: '氟的原子序数（质子数）为 9。' },
    { content: '质子数为 9 的元素是？', options: ['氮', '氟', '氧', '钠'], answer: 1, explanation: '氟的原子序数（质子数）为 9。' },
    { content: '氟元素的原子序数是？', options: ['7', '10', '9', '8'], answer: 2, explanation: '氟的原子序数 = 质子数 = 9。' },
    { content: '氟原子的质子数（原子序数）为？', options: ['7', '10', '9', '8'], answer: 2, explanation: '氟的原子序数 = 质子数 = 9。' },
    { content: '元素氟在周期表中按原子序数排列所处的序号是？', options: ['7', '10', '9', '8'], answer: 2, explanation: '氟的原子序数 = 质子数 = 9。' },
    { content: '原子序数为 10 的元素是？', options: ['钠', '镁', '氖', '氟'], answer: 2, explanation: '氖的原子序数（质子数）为 10。' },
    { content: '周期表中原子序数是 10 的元素名称是？', options: ['钠', '镁', '氖', '氟'], answer: 2, explanation: '氖的原子序数（质子数）为 10。' },
    { content: '质子数为 10 的元素是？', options: ['钠', '镁', '氖', '氟'], answer: 2, explanation: '氖的原子序数（质子数）为 10。' },
    { content: '氖元素的原子序数是？', options: ['9', '10', '8', '12'], answer: 1, explanation: '氖的原子序数 = 质子数 = 10。' },
    { content: '氖原子的质子数（原子序数）为？', options: ['9', '10', '8', '12'], answer: 1, explanation: '氖的原子序数 = 质子数 = 10。' },
    { content: '元素氖在周期表中按原子序数排列所处的序号是？', options: ['9', '10', '8', '12'], answer: 1, explanation: '氖的原子序数 = 质子数 = 10。' },
    { content: '原子序数为 11 的元素是？', options: ['铝', '氖', '钠', '氟'], answer: 2, explanation: '钠的原子序数（质子数）为 11。' },
    { content: '周期表中原子序数是 11 的元素名称是？', options: ['铝', '氖', '钠', '氟'], answer: 2, explanation: '钠的原子序数（质子数）为 11。' },
    { content: '质子数为 11 的元素是？', options: ['铝', '氖', '钠', '氟'], answer: 2, explanation: '钠的原子序数（质子数）为 11。' },
    { content: '钠元素的原子序数是？', options: ['9', '12', '11', '13'], answer: 2, explanation: '钠的原子序数 = 质子数 = 11。' },
    { content: '钠原子的质子数（原子序数）为？', options: ['9', '12', '11', '13'], answer: 2, explanation: '钠的原子序数 = 质子数 = 11。' },
    { content: '元素钠在周期表中按原子序数排列所处的序号是？', options: ['9', '12', '11', '13'], answer: 2, explanation: '钠的原子序数 = 质子数 = 11。' },
    { content: '原子序数为 12 的元素是？', options: ['氖', '硅', '铝', '镁'], answer: 3, explanation: '镁的原子序数（质子数）为 12。' },
    { content: '周期表中原子序数是 12 的元素名称是？', options: ['氖', '硅', '铝', '镁'], answer: 3, explanation: '镁的原子序数（质子数）为 12。' },
    { content: '质子数为 12 的元素是？', options: ['氖', '硅', '铝', '镁'], answer: 3, explanation: '镁的原子序数（质子数）为 12。' },
    { content: '镁元素的原子序数是？', options: ['14', '13', '12', '11'], answer: 2, explanation: '镁的原子序数 = 质子数 = 12。' },
    { content: '镁原子的质子数（原子序数）为？', options: ['14', '13', '12', '11'], answer: 2, explanation: '镁的原子序数 = 质子数 = 12。' },
    { content: '元素镁在周期表中按原子序数排列所处的序号是？', options: ['14', '13', '12', '11'], answer: 2, explanation: '镁的原子序数 = 质子数 = 12。' },
    { content: '原子序数为 13 的元素是？', options: ['铝', '磷', '钠', '硅'], answer: 0, explanation: '铝的原子序数（质子数）为 13。' },
    { content: '周期表中原子序数是 13 的元素名称是？', options: ['铝', '磷', '钠', '硅'], answer: 0, explanation: '铝的原子序数（质子数）为 13。' },
    { content: '质子数为 13 的元素是？', options: ['铝', '磷', '钠', '硅'], answer: 0, explanation: '铝的原子序数（质子数）为 13。' },
    { content: '铝元素的原子序数是？', options: ['11', '15', '14', '13'], answer: 3, explanation: '铝的原子序数 = 质子数 = 13。' },
    { content: '铝原子的质子数（原子序数）为？', options: ['11', '15', '14', '13'], answer: 3, explanation: '铝的原子序数 = 质子数 = 13。' },
    { content: '元素铝在周期表中按原子序数排列所处的序号是？', options: ['11', '15', '14', '13'], answer: 3, explanation: '铝的原子序数 = 质子数 = 13。' },
    { content: '原子序数为 14 的元素是？', options: ['硅', '磷', '镁', '硫'], answer: 0, explanation: '硅的原子序数（质子数）为 14。' },
    { content: '周期表中原子序数是 14 的元素名称是？', options: ['硅', '磷', '镁', '硫'], answer: 0, explanation: '硅的原子序数（质子数）为 14。' },
    { content: '质子数为 14 的元素是？', options: ['硅', '磷', '镁', '硫'], answer: 0, explanation: '硅的原子序数（质子数）为 14。' },
    { content: '硅元素的原子序数是？', options: ['14', '13', '15', '12'], answer: 0, explanation: '硅的原子序数 = 质子数 = 14。' },
    { content: '硅原子的质子数（原子序数）为？', options: ['14', '13', '15', '12'], answer: 0, explanation: '硅的原子序数 = 质子数 = 14。' },
    { content: '元素硅在周期表中按原子序数排列所处的序号是？', options: ['14', '13', '15', '12'], answer: 0, explanation: '硅的原子序数 = 质子数 = 14。' },
    { content: '原子序数为 15 的元素是？', options: ['硫', '铝', '磷', '硅'], answer: 2, explanation: '磷的原子序数（质子数）为 15。' },
    { content: '周期表中原子序数是 15 的元素名称是？', options: ['硫', '铝', '磷', '硅'], answer: 2, explanation: '磷的原子序数（质子数）为 15。' },
    { content: '质子数为 15 的元素是？', options: ['硫', '铝', '磷', '硅'], answer: 2, explanation: '磷的原子序数（质子数）为 15。' },
    { content: '磷元素的原子序数是？', options: ['15', '14', '13', '16'], answer: 0, explanation: '磷的原子序数 = 质子数 = 15。' },
    { content: '磷原子的质子数（原子序数）为？', options: ['15', '14', '13', '16'], answer: 0, explanation: '磷的原子序数 = 质子数 = 15。' },
    { content: '元素磷在周期表中按原子序数排列所处的序号是？', options: ['15', '14', '13', '16'], answer: 0, explanation: '磷的原子序数 = 质子数 = 15。' },
    { content: '原子序数为 16 的元素是？', options: ['硅', '硫', '氩', '氯'], answer: 1, explanation: '硫的原子序数（质子数）为 16。' },
    { content: '周期表中原子序数是 16 的元素名称是？', options: ['硅', '硫', '氩', '氯'], answer: 1, explanation: '硫的原子序数（质子数）为 16。' },
    { content: '质子数为 16 的元素是？', options: ['硅', '硫', '氩', '氯'], answer: 1, explanation: '硫的原子序数（质子数）为 16。' },
    { content: '硫元素的原子序数是？', options: ['15', '14', '16', '18'], answer: 2, explanation: '硫的原子序数 = 质子数 = 16。' },
    { content: '硫原子的质子数（原子序数）为？', options: ['15', '14', '16', '18'], answer: 2, explanation: '硫的原子序数 = 质子数 = 16。' },
    { content: '元素硫在周期表中按原子序数排列所处的序号是？', options: ['15', '14', '16', '18'], answer: 2, explanation: '硫的原子序数 = 质子数 = 16。' },
    { content: '原子序数为 17 的元素是？', options: ['氯', '氩', '磷', '硫'], answer: 0, explanation: '氯的原子序数（质子数）为 17。' },
    { content: '周期表中原子序数是 17 的元素名称是？', options: ['氯', '氩', '磷', '硫'], answer: 0, explanation: '氯的原子序数（质子数）为 17。' },
    { content: '质子数为 17 的元素是？', options: ['氯', '氩', '磷', '硫'], answer: 0, explanation: '氯的原子序数（质子数）为 17。' },
    { content: '氯原子的质子数（原子序数）为？', options: ['15', '16', '19', '17'], answer: 3, explanation: '氯的原子序数 = 质子数 = 17。' },
    { content: '元素氯在周期表中按原子序数排列所处的序号是？', options: ['15', '16', '19', '17'], answer: 3, explanation: '氯的原子序数 = 质子数 = 17。' },
    { content: '原子序数为 18 的元素是？', options: ['氯', '氩', '钙', '钾'], answer: 1, explanation: '氩的原子序数（质子数）为 18。' },
    { content: '周期表中原子序数是 18 的元素名称是？', options: ['氯', '氩', '钙', '钾'], answer: 1, explanation: '氩的原子序数（质子数）为 18。' },
    { content: '质子数为 18 的元素是？', options: ['氯', '氩', '钙', '钾'], answer: 1, explanation: '氩的原子序数（质子数）为 18。' },
    { content: '氩元素的原子序数是？', options: ['20', '17', '18', '19'], answer: 2, explanation: '氩的原子序数 = 质子数 = 18。' },
    { content: '氩原子的质子数（原子序数）为？', options: ['20', '17', '18', '19'], answer: 2, explanation: '氩的原子序数 = 质子数 = 18。' },
    { content: '元素氩在周期表中按原子序数排列所处的序号是？', options: ['20', '17', '18', '19'], answer: 2, explanation: '氩的原子序数 = 质子数 = 18。' },
    { content: '原子序数为 19 的元素是？', options: ['氩', '氯', '钙', '钾'], answer: 3, explanation: '钾的原子序数（质子数）为 19。' },
    { content: '周期表中原子序数是 19 的元素名称是？', options: ['氩', '氯', '钙', '钾'], answer: 3, explanation: '钾的原子序数（质子数）为 19。' },
    { content: '质子数为 19 的元素是？', options: ['氩', '氯', '钙', '钾'], answer: 3, explanation: '钾的原子序数（质子数）为 19。' },
    { content: '钾元素的原子序数是？', options: ['18', '19', '20', '17'], answer: 1, explanation: '钾的原子序数 = 质子数 = 19。' },
    { content: '钾原子的质子数（原子序数）为？', options: ['18', '19', '20', '17'], answer: 1, explanation: '钾的原子序数 = 质子数 = 19。' },
    { content: '元素钾在周期表中按原子序数排列所处的序号是？', options: ['18', '19', '20', '17'], answer: 1, explanation: '钾的原子序数 = 质子数 = 19。' },
    { content: '原子序数为 20 的元素是？', options: ['钙', '溴', '氯', '镁'], answer: 0, explanation: '钙的原子序数（质子数）为 20。' },
    { content: '周期表中原子序数是 20 的元素名称是？', options: ['钙', '溴', '氯', '镁'], answer: 0, explanation: '钙的原子序数（质子数）为 20。' },
    { content: '质子数为 20 的元素是？', options: ['钙', '溴', '氯', '镁'], answer: 0, explanation: '钙的原子序数（质子数）为 20。' },
    { content: '钙元素的原子序数是？', options: ['21', '22', '20', '19'], answer: 2, explanation: '钙的原子序数 = 质子数 = 20。' },
    { content: '钙原子的质子数（原子序数）为？', options: ['21', '22', '20', '19'], answer: 2, explanation: '钙的原子序数 = 质子数 = 20。' },
    { content: '元素钙在周期表中按原子序数排列所处的序号是？', options: ['21', '22', '20', '19'], answer: 2, explanation: '钙的原子序数 = 质子数 = 20。' },
    { content: '原子序数为 25 的元素是？', options: ['硅', '氯', '锰', '钠'], answer: 2, explanation: '锰的原子序数（质子数）为 25。' },
    { content: '周期表中原子序数是 25 的元素名称是？', options: ['硅', '氯', '锰', '钠'], answer: 2, explanation: '锰的原子序数（质子数）为 25。' },
    { content: '质子数为 25 的元素是？', options: ['硅', '氯', '锰', '钠'], answer: 2, explanation: '锰的原子序数（质子数）为 25。' },
    { content: '锰元素的原子序数是？', options: ['24', '26', '27', '25'], answer: 3, explanation: '锰的原子序数 = 质子数 = 25。' },
    { content: '锰原子的质子数（原子序数）为？', options: ['24', '26', '27', '25'], answer: 3, explanation: '锰的原子序数 = 质子数 = 25。' },
    { content: '元素锰在周期表中按原子序数排列所处的序号是？', options: ['24', '26', '27', '25'], answer: 3, explanation: '锰的原子序数 = 质子数 = 25。' },
    { content: '原子序数为 26 的元素是？', options: ['钙', '铍', '铁', '氟'], answer: 2, explanation: '铁的原子序数（质子数）为 26。' },
    { content: '周期表中原子序数是 26 的元素名称是？', options: ['钙', '铍', '铁', '氟'], answer: 2, explanation: '铁的原子序数（质子数）为 26。' },
    { content: '质子数为 26 的元素是？', options: ['钙', '铍', '铁', '氟'], answer: 2, explanation: '铁的原子序数（质子数）为 26。' },
    { content: '铁元素的原子序数是？', options: ['25', '26', '24', '28'], answer: 1, explanation: '铁的原子序数 = 质子数 = 26。' },
    { content: '铁原子的质子数（原子序数）为？', options: ['25', '26', '24', '28'], answer: 1, explanation: '铁的原子序数 = 质子数 = 26。' },
    { content: '元素铁在周期表中按原子序数排列所处的序号是？', options: ['25', '26', '24', '28'], answer: 1, explanation: '铁的原子序数 = 质子数 = 26。' },
    { content: '原子序数为 29 的元素是？', options: ['铜', '铁', '溴', '氩'], answer: 0, explanation: '铜的原子序数（质子数）为 29。' },
    { content: '周期表中原子序数是 29 的元素名称是？', options: ['铜', '铁', '溴', '氩'], answer: 0, explanation: '铜的原子序数（质子数）为 29。' },
    { content: '质子数为 29 的元素是？', options: ['铜', '铁', '溴', '氩'], answer: 0, explanation: '铜的原子序数（质子数）为 29。' },
    { content: '铜元素的原子序数是？', options: ['28', '31', '29', '27'], answer: 2, explanation: '铜的原子序数 = 质子数 = 29。' },
    { content: '铜原子的质子数（原子序数）为？', options: ['28', '31', '29', '27'], answer: 2, explanation: '铜的原子序数 = 质子数 = 29。' },
    { content: '元素铜在周期表中按原子序数排列所处的序号是？', options: ['28', '31', '29', '27'], answer: 2, explanation: '铜的原子序数 = 质子数 = 29。' },
    { content: '原子序数为 30 的元素是？', options: ['汞', '锌', '氖', '铅'], answer: 1, explanation: '锌的原子序数（质子数）为 30。' },
    { content: '周期表中原子序数是 30 的元素名称是？', options: ['汞', '锌', '氖', '铅'], answer: 1, explanation: '锌的原子序数（质子数）为 30。' },
    { content: '质子数为 30 的元素是？', options: ['汞', '锌', '氖', '铅'], answer: 1, explanation: '锌的原子序数（质子数）为 30。' },
    { content: '锌元素的原子序数是？', options: ['29', '30', '31', '28'], answer: 1, explanation: '锌的原子序数 = 质子数 = 30。' },
    { content: '锌原子的质子数（原子序数）为？', options: ['29', '30', '31', '28'], answer: 1, explanation: '锌的原子序数 = 质子数 = 30。' },
    { content: '元素锌在周期表中按原子序数排列所处的序号是？', options: ['29', '30', '31', '28'], answer: 1, explanation: '锌的原子序数 = 质子数 = 30。' },
    { content: '原子序数为 35 的元素是？', options: ['硅', '氢', '溴', '磷'], answer: 2, explanation: '溴的原子序数（质子数）为 35。' },
    { content: '周期表中原子序数是 35 的元素名称是？', options: ['硅', '氢', '溴', '磷'], answer: 2, explanation: '溴的原子序数（质子数）为 35。' },
    { content: '质子数为 35 的元素是？', options: ['硅', '氢', '溴', '磷'], answer: 2, explanation: '溴的原子序数（质子数）为 35。' },
    { content: '溴元素的原子序数是？', options: ['36', '35', '34', '37'], answer: 1, explanation: '溴的原子序数 = 质子数 = 35。' },
    { content: '溴原子的质子数（原子序数）为？', options: ['36', '35', '34', '37'], answer: 1, explanation: '溴的原子序数 = 质子数 = 35。' },
    { content: '元素溴在周期表中按原子序数排列所处的序号是？', options: ['36', '35', '34', '37'], answer: 1, explanation: '溴的原子序数 = 质子数 = 35。' },
    { content: '原子序数为 47 的元素是？', options: ['银', '铍', '碳', '磷'], answer: 0, explanation: '银的原子序数（质子数）为 47。' },
    { content: '周期表中原子序数是 47 的元素名称是？', options: ['银', '铍', '碳', '磷'], answer: 0, explanation: '银的原子序数（质子数）为 47。' },
    { content: '质子数为 47 的元素是？', options: ['银', '铍', '碳', '磷'], answer: 0, explanation: '银的原子序数（质子数）为 47。' },
    { content: '银元素的原子序数是？', options: ['46', '47', '48', '49'], answer: 1, explanation: '银的原子序数 = 质子数 = 47。' },
    { content: '银原子的质子数（原子序数）为？', options: ['46', '47', '48', '49'], answer: 1, explanation: '银的原子序数 = 质子数 = 47。' },
    { content: '元素银在周期表中按原子序数排列所处的序号是？', options: ['46', '47', '48', '49'], answer: 1, explanation: '银的原子序数 = 质子数 = 47。' },
    { content: '原子序数为 50 的元素是？', options: ['钾', '银', '钡', '锡'], answer: 3, explanation: '锡的原子序数（质子数）为 50。' },
    { content: '周期表中原子序数是 50 的元素名称是？', options: ['钾', '银', '钡', '锡'], answer: 3, explanation: '锡的原子序数（质子数）为 50。' },
    { content: '质子数为 50 的元素是？', options: ['钾', '银', '钡', '锡'], answer: 3, explanation: '锡的原子序数（质子数）为 50。' },
    { content: '锡元素的原子序数是？', options: ['48', '52', '49', '50'], answer: 3, explanation: '锡的原子序数 = 质子数 = 50。' },
    { content: '锡原子的质子数（原子序数）为？', options: ['48', '52', '49', '50'], answer: 3, explanation: '锡的原子序数 = 质子数 = 50。' },
    { content: '元素锡在周期表中按原子序数排列所处的序号是？', options: ['48', '52', '49', '50'], answer: 3, explanation: '锡的原子序数 = 质子数 = 50。' },
    { content: '原子序数为 53 的元素是？', options: ['锡', '铂', '碘', '铜'], answer: 2, explanation: '碘的原子序数（质子数）为 53。' },
    { content: '周期表中原子序数是 53 的元素名称是？', options: ['锡', '铂', '碘', '铜'], answer: 2, explanation: '碘的原子序数（质子数）为 53。' },
    { content: '质子数为 53 的元素是？', options: ['锡', '铂', '碘', '铜'], answer: 2, explanation: '碘的原子序数（质子数）为 53。' },
    { content: '碘元素的原子序数是？', options: ['52', '51', '55', '53'], answer: 3, explanation: '碘的原子序数 = 质子数 = 53。' },
    { content: '碘原子的质子数（原子序数）为？', options: ['52', '51', '55', '53'], answer: 3, explanation: '碘的原子序数 = 质子数 = 53。' },
    { content: '元素碘在周期表中按原子序数排列所处的序号是？', options: ['52', '51', '55', '53'], answer: 3, explanation: '碘的原子序数 = 质子数 = 53。' },
    { content: '原子序数为 56 的元素是？', options: ['氦', '磷', '钡', '铜'], answer: 2, explanation: '钡的原子序数（质子数）为 56。' },
    { content: '周期表中原子序数是 56 的元素名称是？', options: ['氦', '磷', '钡', '铜'], answer: 2, explanation: '钡的原子序数（质子数）为 56。' },
    { content: '质子数为 56 的元素是？', options: ['氦', '磷', '钡', '铜'], answer: 2, explanation: '钡的原子序数（质子数）为 56。' },
    { content: '钡元素的原子序数是？', options: ['54', '57', '56', '55'], answer: 2, explanation: '钡的原子序数 = 质子数 = 56。' },
    { content: '钡原子的质子数（原子序数）为？', options: ['54', '57', '56', '55'], answer: 2, explanation: '钡的原子序数 = 质子数 = 56。' },
    { content: '元素钡在周期表中按原子序数排列所处的序号是？', options: ['54', '57', '56', '55'], answer: 2, explanation: '钡的原子序数 = 质子数 = 56。' },
    { content: '原子序数为 78 的元素是？', options: ['铂', '铍', '氖', '铅'], answer: 0, explanation: '铂的原子序数（质子数）为 78。' },
    { content: '周期表中原子序数是 78 的元素名称是？', options: ['铂', '铍', '氖', '铅'], answer: 0, explanation: '铂的原子序数（质子数）为 78。' },
    { content: '质子数为 78 的元素是？', options: ['铂', '铍', '氖', '铅'], answer: 0, explanation: '铂的原子序数（质子数）为 78。' },
    { content: '铂元素的原子序数是？', options: ['78', '76', '77', '80'], answer: 0, explanation: '铂的原子序数 = 质子数 = 78。' },
    { content: '铂原子的质子数（原子序数）为？', options: ['78', '76', '77', '80'], answer: 0, explanation: '铂的原子序数 = 质子数 = 78。' },
    { content: '元素铂在周期表中按原子序数排列所处的序号是？', options: ['78', '76', '77', '80'], answer: 0, explanation: '铂的原子序数 = 质子数 = 78。' },
    { content: '原子序数为 79 的元素是？', options: ['锰', '金', '磷', '硫'], answer: 1, explanation: '金的原子序数（质子数）为 79。' },
    { content: '周期表中原子序数是 79 的元素名称是？', options: ['锰', '金', '磷', '硫'], answer: 1, explanation: '金的原子序数（质子数）为 79。' },
    { content: '质子数为 79 的元素是？', options: ['锰', '金', '磷', '硫'], answer: 1, explanation: '金的原子序数（质子数）为 79。' },
    { content: '金元素的原子序数是？', options: ['79', '77', '78', '80'], answer: 0, explanation: '金的原子序数 = 质子数 = 79。' },
    { content: '金原子的质子数（原子序数）为？', options: ['79', '77', '78', '80'], answer: 0, explanation: '金的原子序数 = 质子数 = 79。' },
    { content: '元素金在周期表中按原子序数排列所处的序号是？', options: ['79', '77', '78', '80'], answer: 0, explanation: '金的原子序数 = 质子数 = 79。' },
    { content: '原子序数为 80 的元素是？', options: ['汞', '金', '铅', '铂'], answer: 0, explanation: '汞的原子序数（质子数）为 80。' },
    { content: '周期表中原子序数是 80 的元素名称是？', options: ['汞', '金', '铅', '铂'], answer: 0, explanation: '汞的原子序数（质子数）为 80。' },
    { content: '质子数为 80 的元素是？', options: ['汞', '金', '铅', '铂'], answer: 0, explanation: '汞的原子序数（质子数）为 80。' },
    { content: '汞元素的原子序数是？', options: ['82', '80', '79', '78'], answer: 1, explanation: '汞的原子序数 = 质子数 = 80。' },
    { content: '汞原子的质子数（原子序数）为？', options: ['82', '80', '79', '78'], answer: 1, explanation: '汞的原子序数 = 质子数 = 80。' },
    { content: '元素汞在周期表中按原子序数排列所处的序号是？', options: ['82', '80', '79', '78'], answer: 1, explanation: '汞的原子序数 = 质子数 = 80。' },
    { content: '原子序数为 82 的元素是？', options: ['铍', '铝', '铅', '氟'], answer: 2, explanation: '铅的原子序数（质子数）为 82。' },
    { content: '周期表中原子序数是 82 的元素名称是？', options: ['铍', '铝', '铅', '氟'], answer: 2, explanation: '铅的原子序数（质子数）为 82。' },
    { content: '质子数为 82 的元素是？', options: ['铍', '铝', '铅', '氟'], answer: 2, explanation: '铅的原子序数（质子数）为 82。' },
    { content: '铅元素的原子序数是？', options: ['82', '81', '83', '80'], answer: 0, explanation: '铅的原子序数 = 质子数 = 82。' },
    { content: '铅原子的质子数（原子序数）为？', options: ['82', '81', '83', '80'], answer: 0, explanation: '铅的原子序数 = 质子数 = 82。' },
    { content: '元素铅在周期表中按原子序数排列所处的序号是？', options: ['82', '81', '83', '80'], answer: 0, explanation: '铅的原子序数 = 质子数 = 82。' },
    { content: '下列元素中属于稀有气体元素的是？', options: ['铂', '氟', '硫', '氩'], answer: 3, explanation: '氩是稀有气体元素（0 族），最外层已达稳定结构。' },
    { content: '编制元素周期表的科学家是？', options: ['门捷列夫', '道尔顿', '阿伏伽德罗', '拉瓦锡'], answer: 0, explanation: '1869 年俄国化学家门捷列夫编制出元素周期表，并成功预言了未知元素。' },
    { content: '现代元素周期表按什么顺序排列元素？', options: ['中子数递增', '相对原子质量递增', '密度递增', '原子序数递增'], answer: 3, explanation: '现代周期表按原子序数（质子数）递增排列，原子序数 = 质子数 = 核电荷数。' },
    { content: '元素周期表共有几个周期？', options: ['6 个', '8 个', '9 个', '7 个'], answer: 3, explanation: '元素周期表共有 7 个横行（周期）和 18 个纵列（16 个族）。' },
    { content: '第一周期包含几种元素？', options: ['2 种', '32 种', '8 种', '18 种'], answer: 0, explanation: '第一周期只有氢、氦 2 种元素；第二、三周期各 8 种。' },
    { content: '第二周期包含几种元素？', options: ['2 种', '32 种', '8 种', '18 种'], answer: 2, explanation: '第二周期从锂到氖共 8 种元素。' },
    { content: '原子序数等于原子的？', options: ['中子数', '电子层数', '质量数', '质子数'], answer: 3, explanation: '原子序数 = 核电荷数 = 质子数（中性原子中 = 核外电子数）。' },
    { content: '元素所在的周期数等于其原子的？', options: ['最外层电子数', '质子数', '电子层数', '中子数'], answer: 2, explanation: '周期数 = 电子层数；主族序数 = 最外层电子数。' },
    { content: '主族元素的族序数等于其原子的？', options: ['相对原子质量', '最外层电子数', '电子层数', '中子数'], answer: 1, explanation: '主族序数 = 最外层电子数（0 族与 Ⅷ 族除外）。' },
    { content: '碱金属元素位于元素周期表的？', options: ['0 族', '第 ⅦA 族', '第 ⅠA 族', '第 ⅣA 族'], answer: 2, explanation: '第 ⅠA 族除氢外都是碱金属：锂、钠、钾、铷、铯、钫。' },
    { content: '稀有气体元素位于元素周期表的？', options: ['第 ⅦA 族', '第 ⅠA 族', '第 ⅣA 族', '0 族'], answer: 3, explanation: '0 族即最右一列，原子最外层已达稳定结构。' },
    { content: '卤族元素（氟、氯、溴、碘）位于？', options: ['0 族', '第 ⅦA 族', '第 ⅣA 族', '第 ⅠA 族'], answer: 1, explanation: '第 ⅦA 族最外层 7 个电子，易得 1 个电子，统称卤族元素。' },
    { content: '同一主族的元素化学性质通常？', options: ['相似', '完全相反', '完全相同', '毫无关系'], answer: 0, explanation: '最外层电子数相同使成键方式相似，化学性质相似但不完全相同。' },
    { content: '稀有气体化学性质稳定的原因是？', options: ['核内中子数多', '相对原子质量大', '最外层达到稳定结构', '电子层数多'], answer: 2, explanation: '稀有气体最外层为 8 个电子（氦为 2 个），是稳定结构，一般不与其他物质反应。' },
    { content: '金属元素的原子最外层电子数一般？', options: ['多于 4 个', '少于 4 个', '等于 8 个', '等于 1 个'], answer: 1, explanation: '金属原子最外层电子一般少于 4 个，易失去电子形成阳离子。' },
    { content: '非金属元素的原子最外层电子数一般？', options: ['等于 8 个', '等于 1 个', '多于 4 个', '少于 4 个'], answer: 2, explanation: '非金属原子最外层电子一般多于 4 个，易得到电子形成阴离子。' },
    { content: '原子结构示意图中圆圈内的数字表示？', options: ['中子数', '电子数', '质子数', '质量数'], answer: 2, explanation: '圆圈内数字表示核内质子数，弧线上的数字表示该层电子数。' },
    { content: '原子结构示意图中弧线上的数字表示？', options: ['质子数', '中子数', '该电子层上的电子数', '原子序数'], answer: 2, explanation: '每条弧线代表一个电子层，弧线上数字为该层容纳的电子数。' },
    { content: '钠原子的核外电子排布是 2、8、1，在化学反应中容易？', options: ['得到 1 个电子形成 Na⁻', '失去 1 个电子形成 Na⁺', '失去 8 个电子', '不发生电子得失'], answer: 1, explanation: '最外层 1 个电子容易失去，使次外层变为最外层，达到 8 电子稳定结构。' },
    { content: '决定元素化学性质的主要是原子的？', options: ['中子数', '核内质子数', '最外层电子数', '电子层数'], answer: 2, explanation: '化学反应主要涉及最外层电子的得失或偏移，故最外层电子数决定化学性质。' },
    { content: '决定原子质量大小的主要是？', options: ['核外电子', '质子和中子', '最外层电子', '电子层数'], answer: 1, explanation: '质子与中子质量约为电子的 1836 倍，原子质量几乎全部集中在原子核上。' },
  ],
  'periodic_lighthouse:2': [
    { content: '在原子中，原子序数一定等于？', options: ['中子数', '质子数', '相对原子质量', '电子层数'], answer: 1, explanation: '原子序数 = 核电荷数 = 质子数 = 核外电子数（中性原子）。' },
    { content: '某元素原子序数为 12，其核外电子数为？', options: ['10', '12', '14', '24'], answer: 1, explanation: '中性原子中核外电子数等于原子序数，即 12。' },
    { content: '元素周期表中，周期数等于原子的？', options: ['最外层电子数', '电子层数', '质子数', '中子数'], answer: 1, explanation: '周期数 = 核外电子层数；主族序数 = 最外层电子数。' },
    { content: '钠原子的核外电子排布为 2、8、1，它位于第几周期？', options: ['第一周期', '第二周期', '第三周期', '第四周期'], answer: 2, explanation: '有 3 个电子层，所以位于第三周期。' },
    { content: '最外层电子数为 8（氦为 2）的原子，其化学性质通常？', options: ['非常活泼', '比较稳定', '易失电子', '易得电子'], answer: 1, explanation: '达到相对稳定结构，稀有气体元素的化学性质很稳定。' },
    { content: '同周期的元素原子具有相同的？', options: ['电子层数', '质子数', '最外层电子数', '相对原子质量'], answer: 0, explanation: '同一周期电子层数相同，从左到右最外层电子数递增。' },
    { content: '稀有气体原子最外层电子数（He 除外）为？', options: ['8', '2', '1', '7'], answer: 0, explanation: '稀有气体（He 除外）最外层 8 电子稳定结构。' },
    { content: '钠原子最容易失去的电子在？', options: ['最外层', '最内层', '次外层', '原子核内'], answer: 0, explanation: '金属原子化学反应中最外层电子容易失去。' },
    { content: '氯原子最外层有 7 个电子，容易？', options: ['得 1 个电子', '失 7 个电子', '得 7 个电子', '不失不得'], answer: 0, explanation: '最外层 7 电子倾向得 1 个电子形成 8 电子稳定结构。' },
    { content: '镁原子的核外电子排布是？', options: ['2、8、2', '2、2、8', '8、2、2', '2、10'], answer: 0, explanation: '镁 12 个电子，分三层排布 2、8、2。' },
    { content: '门捷列夫编制元素周期表的主要依据是？', options: ['相对原子质量与性质规律', '元素的颜色', '元素的产地', '发现时间'], answer: 0, explanation: '门捷列夫按相对原子质量递增排列，并留空预言未知元素。' },
    { content: '某原子质子数为 11、中子数为 12，则其质量数为？', options: ['23', '11', '12', '22'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 11 + 12 = 23。' },
    { content: '镁原子的核外电子排布为 2、8、2，其最外层电子数是？', options: ['2', '8', '10', '12'], answer: 0, explanation: '排布中最外侧一层的数字为 2，故最外层有 2 个电子。' },
    { content: '主族元素的最外层电子数一般等于？', options: ['主族序数', '周期数', '中子数', '质量数'], answer: 0, explanation: '主族元素中，主族序数 = 最外层电子数，周期数 = 电子层数。' },
    { content: '氯原子（原子序数 17）的核外电子排布是？', options: ['2、8、7', '2、8、8', '2、7、8', '2、8、6'], answer: 0, explanation: '17 个电子按 2、8、7 分层排布，最外层 7 个电子。' },
    { content: '同周期元素从左到右，原子半径一般怎样变化？', options: ['逐渐减小', '逐渐增大', '保持不变', '先增大后减小'], answer: 0, explanation: '电子层数相同而核电荷数增大，原子核对电子吸引增强，半径逐渐减小（稀有气体除外）。' },
    { content: '下列元素中位于元素周期表第三周期的是？', options: ['铝', '碳', '氢', '氦'], answer: 0, explanation: '铝原子核外有 3 个电子层（2、8、3），位于第三周期。' },
    { content: '原子核外第一电子层最多可容纳的电子数是？', options: ['2', '8', '18', '32'], answer: 0, explanation: '各电子层最多容纳 2n² 个电子，第一层（n=1）最多 2 个。' },
    { content: '元素的化学性质主要取决于原子的？', options: ['最外层电子数', '中子数', '原子核体积', '相对原子质量'], answer: 0, explanation: '化学反应主要涉及最外层电子的得失或共用，故最外层电子数决定化学性质。' },
    { content: '原子序数为 5 的硼原子，核外电子排布是？', options: ['2、4', '3、2', '2、3', '2、2'], answer: 2, explanation: '5 个电子按每层最多 2、8、8…分层排布：2、3（最外层 3 个）。' },
    { content: '硼原子（原子序数 5）最外层电子数是？', options: ['5', '4', '3', '8'], answer: 2, explanation: '核外电子排布为 2、3，最外层 3 个电子。' },
    { content: '原子序数为 6 的碳原子，核外电子排布是？', options: ['2、5', '2、4', '2、3', '4、2'], answer: 1, explanation: '6 个电子按每层最多 2、8、8…分层排布：2、4（最外层 4 个）。' },
    { content: '碳原子（原子序数 6）最外层电子数是？', options: ['5', '6', '8', '4'], answer: 3, explanation: '核外电子排布为 2、4，最外层 4 个电子。' },
    { content: '原子序数为 7 的氮原子，核外电子排布是？', options: ['5、2', '2、5', '2、4', '2、6'], answer: 1, explanation: '7 个电子按每层最多 2、8、8…分层排布：2、5（最外层 5 个）。' },
    { content: '氮原子（原子序数 7）最外层电子数是？', options: ['8', '5', '4', '6'], answer: 1, explanation: '核外电子排布为 2、5，最外层 5 个电子。' },
    { content: '原子序数为 8 的氧原子，核外电子排布是？', options: ['2、7', '2、6', '2、5', '6、2'], answer: 1, explanation: '8 个电子按每层最多 2、8、8…分层排布：2、6（最外层 6 个）。' },
    { content: '氧原子（原子序数 8）最外层电子数是？', options: ['7', '6', '8', '5'], answer: 1, explanation: '核外电子排布为 2、6，最外层 6 个电子。' },
    { content: '原子序数为 9 的氟原子，核外电子排布是？', options: ['7、2', '2、8', '2、6', '2、7'], answer: 3, explanation: '9 个电子按每层最多 2、8、8…分层排布：2、7（最外层 7 个）。' },
    { content: '氟原子（原子序数 9）最外层电子数是？', options: ['7', '8', '9', '6'], answer: 0, explanation: '核外电子排布为 2、7，最外层 7 个电子。' },
    { content: '原子序数为 12 的镁原子，核外电子排布是？', options: ['2、8、3', '2、8、2', '8、2、2', '2、8、1'], answer: 1, explanation: '12 个电子按每层最多 2、8、8…分层排布：2、8、2（最外层 2 个）。' },
    { content: '镁原子（原子序数 12）最外层电子数是？', options: ['2', '8', '3', '12'], answer: 0, explanation: '核外电子排布为 2、8、2，最外层 2 个电子。' },
    { content: '原子序数为 13 的铝原子，核外电子排布是？', options: ['2、8、4', '8、2、3', '2、8、2', '2、8、3'], answer: 3, explanation: '13 个电子按每层最多 2、8、8…分层排布：2、8、3（最外层 3 个）。' },
    { content: '铝原子（原子序数 13）最外层电子数是？', options: ['4', '3', '13', '8'], answer: 1, explanation: '核外电子排布为 2、8、3，最外层 3 个电子。' },
    { content: '原子序数为 14 的硅原子，核外电子排布是？', options: ['2、8、4', '8、2、4', '2、8、5', '2、8、3'], answer: 0, explanation: '14 个电子按每层最多 2、8、8…分层排布：2、8、4（最外层 4 个）。' },
    { content: '硅原子（原子序数 14）最外层电子数是？', options: ['3', '14', '5', '4'], answer: 3, explanation: '核外电子排布为 2、8、4，最外层 4 个电子。' },
    { content: '原子序数为 15 的磷原子，核外电子排布是？', options: ['8、2、5', '2、8、4', '2、8、6', '2、8、5'], answer: 3, explanation: '15 个电子按每层最多 2、8、8…分层排布：2、8、5（最外层 5 个）。' },
    { content: '磷原子（原子序数 15）最外层电子数是？', options: ['15', '8', '5', '4'], answer: 2, explanation: '核外电子排布为 2、8、5，最外层 5 个电子。' },
    { content: '原子序数为 16 的硫原子，核外电子排布是？', options: ['2、8、7', '2、8、5', '2、8、6', '8、2、6'], answer: 2, explanation: '16 个电子按每层最多 2、8、8…分层排布：2、8、6（最外层 6 个）。' },
    { content: '硫原子（原子序数 16）最外层电子数是？', options: ['16', '6', '8', '5'], answer: 1, explanation: '核外电子排布为 2、8、6，最外层 6 个电子。' },
    { content: '原子序数为 17 的氯原子，核外电子排布是？', options: ['8、2、7', '2、8、8', '2、8、6', '2、8、7'], answer: 3, explanation: '17 个电子按每层最多 2、8、8…分层排布：2、8、7（最外层 7 个）。' },
    { content: '氯原子（原子序数 17）最外层电子数是？', options: ['6', '17', '7', '8'], answer: 2, explanation: '核外电子排布为 2、8、7，最外层 7 个电子。' },
    { content: '原子序数为 20 的钙原子，核外电子排布是？', options: ['8、2、8、2', '2、8、8、1', '2、8、8、3', '2、8、8、2'], answer: 3, explanation: '20 个电子按每层最多 2、8、8…分层排布：2、8、8、2（最外层 2 个）。' },
    { content: '钙原子（原子序数 20）最外层电子数是？', options: ['20', '3', '8', '2'], answer: 3, explanation: '核外电子排布为 2、8、8、2，最外层 2 个电子。' },
    { content: '氢（原子序数 1）位于元素周期表？', options: ['第 1 周期', '2', '7', '0'], answer: 0, explanation: '氢原子核外有 1 个电子层（2、8、8、2），周期数 = 电子层数，位于第 1 周期。' },
    { content: '氦（原子序数 2）位于元素周期表？', options: ['第 1 周期', '0', '2', '7'], answer: 0, explanation: '氦原子核外有 1 个电子层（2、8、8、2），周期数 = 电子层数，位于第 1 周期。' },
    { content: '锂（原子序数 3）位于元素周期表？', options: ['第 2 周期', '3', '7', '1'], answer: 0, explanation: '锂原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '铍（原子序数 4）位于元素周期表？', options: ['3', '7', '1', '第 2 周期'], answer: 3, explanation: '铍原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '硼（原子序数 5）位于元素周期表？', options: ['3', '第 2 周期', '1', '7'], answer: 1, explanation: '硼原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '碳（原子序数 6）位于元素周期表？', options: ['1', '3', '7', '第 2 周期'], answer: 3, explanation: '碳原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '氮（原子序数 7）位于元素周期表？', options: ['7', '1', '3', '第 2 周期'], answer: 3, explanation: '氮原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '氧（原子序数 8）位于元素周期表？', options: ['3', '第 2 周期', '1', '7'], answer: 1, explanation: '氧原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '氟（原子序数 9）位于元素周期表？', options: ['7', '1', '3', '第 2 周期'], answer: 3, explanation: '氟原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '氖（原子序数 10）位于元素周期表？', options: ['7', '1', '第 2 周期', '3'], answer: 2, explanation: '氖原子核外有 2 个电子层（2、8、8、2），周期数 = 电子层数，位于第 2 周期。' },
    { content: '钠（原子序数 11）位于元素周期表？', options: ['4', '2', '1', '第 3 周期'], answer: 3, explanation: '钠原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '镁（原子序数 12）位于元素周期表？', options: ['第 3 周期', '4', '1', '7'], answer: 0, explanation: '镁原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '铝（原子序数 13）位于元素周期表？', options: ['7', '第 3 周期', '2', '4'], answer: 1, explanation: '铝原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '硅（原子序数 14）位于元素周期表？', options: ['4', '2', '第 3 周期', '7'], answer: 2, explanation: '硅原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '磷（原子序数 15）位于元素周期表？', options: ['第 3 周期', '2', '4', '1'], answer: 0, explanation: '磷原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '硫（原子序数 16）位于元素周期表？', options: ['第 3 周期', '4', '2', '1'], answer: 0, explanation: '硫原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '氯（原子序数 17）位于元素周期表？', options: ['1', '4', '7', '第 3 周期'], answer: 3, explanation: '氯原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '氩（原子序数 18）位于元素周期表？', options: ['2', '第 3 周期', '7', '1'], answer: 1, explanation: '氩原子核外有 3 个电子层（2、8、8、2），周期数 = 电子层数，位于第 3 周期。' },
    { content: '钾（原子序数 19）位于元素周期表？', options: ['3', '5', '第 4 周期', '7'], answer: 2, explanation: '钾原子核外有 4 个电子层（2、8、8、2），周期数 = 电子层数，位于第 4 周期。' },
    { content: '钙（原子序数 20）位于元素周期表？', options: ['3', '7', '第 4 周期', '5'], answer: 2, explanation: '钙原子核外有 4 个电子层（2、8、8、2），周期数 = 电子层数，位于第 4 周期。' },
    { content: '锰（Mn）位于元素周期表？', options: ['5', '1', '第 4 周期', '3'], answer: 2, explanation: '锰原子核外有 4 个电子层，位于第 4 周期。' },
    { content: '铁（Fe）位于元素周期表？', options: ['第 4 周期', '5', '1', '3'], answer: 0, explanation: '铁原子核外有 4 个电子层，位于第 4 周期。' },
    { content: '铜（Cu）位于元素周期表？', options: ['1', '7', '第 4 周期', '5'], answer: 2, explanation: '铜原子核外有 4 个电子层，位于第 4 周期。' },
    { content: '锌（Zn）位于元素周期表？', options: ['7', '3', '第 4 周期', '1'], answer: 2, explanation: '锌原子核外有 4 个电子层，位于第 4 周期。' },
    { content: '溴（Br）位于元素周期表？', options: ['第 4 周期', '5', '3', '7'], answer: 0, explanation: '溴原子核外有 4 个电子层，位于第 4 周期。' },
    { content: '银（Ag）位于元素周期表？', options: ['第 5 周期', '6', '7', '1'], answer: 0, explanation: '银原子核外有 5 个电子层，位于第 5 周期。' },
    { content: '锡（Sn）位于元素周期表？', options: ['第 5 周期', '6', '4', '7'], answer: 0, explanation: '锡原子核外有 5 个电子层，位于第 5 周期。' },
    { content: '碘（I）位于元素周期表？', options: ['第 5 周期', '1', '4', '6'], answer: 0, explanation: '碘原子核外有 5 个电子层，位于第 5 周期。' },
    { content: '钡（Ba）位于元素周期表？', options: ['1', '5', '第 6 周期', '7'], answer: 2, explanation: '钡原子核外有 6 个电子层，位于第 6 周期。' },
    { content: '铂（Pt）位于元素周期表？', options: ['5', '7', '第 6 周期', '1'], answer: 2, explanation: '铂原子核外有 6 个电子层，位于第 6 周期。' },
    { content: '金（Au）位于元素周期表？', options: ['第 6 周期', '7', '5', '1'], answer: 0, explanation: '金原子核外有 6 个电子层，位于第 6 周期。' },
    { content: '汞（Hg）位于元素周期表？', options: ['第 6 周期', '5', '1', '7'], answer: 0, explanation: '汞原子核外有 6 个电子层，位于第 6 周期。' },
    { content: '铅（Pb）位于元素周期表？', options: ['5', '7', '第 6 周期', '1'], answer: 2, explanation: '铅原子核外有 6 个电子层，位于第 6 周期。' },
    { content: '下列元素都位于第 2 周期的是？', options: ['镁、磷、铂', '硅、银、铂', '锂、铍、硼', '锰、铜、汞'], answer: 2, explanation: '锂、铍、硼 的原子核外电子层数都是 2，同属第 2 周期。' },
    { content: '下列元素都位于第 3 周期的是？', options: ['锰、锡、汞', '氦、锌、金', '锰、溴、铅', '钠、镁、铝'], answer: 3, explanation: '钠、镁、铝 的原子核外电子层数都是 3，同属第 3 周期。' },
    { content: '下列元素都位于第 4 周期的是？', options: ['锂、镁、氩', '铝、硫、铅', '钾、钙、锰', '氟、铝、碘'], answer: 2, explanation: '钾、钙、锰 的原子核外电子层数都是 4，同属第 4 周期。' },
    { content: '某主族元素原子最外层电子数为 1，它位于？', options: ['ⅢA', 'ⅥA', 'ⅤA', 'ⅠA'], answer: 3, explanation: '主族序数 = 最外层电子数，最外层 1 个电子位于第 ⅠA 族。' },
    { content: '某主族元素原子最外层电子数为 2，它位于？', options: ['ⅡA', 'ⅦA', 'ⅤA', 'ⅥA'], answer: 0, explanation: '主族序数 = 最外层电子数，最外层 2 个电子位于第 ⅡA 族。' },
    { content: '某主族元素原子最外层电子数为 3，它位于？', options: ['ⅠA', 'ⅢA', 'ⅥA', 'ⅡA'], answer: 1, explanation: '主族序数 = 最外层电子数，最外层 3 个电子位于第 ⅢA 族。' },
    { content: '某主族元素原子最外层电子数为 4，它位于？', options: ['ⅥA', 'ⅠA', 'ⅣA', 'ⅦA'], answer: 2, explanation: '主族序数 = 最外层电子数，最外层 4 个电子位于第 ⅣA 族。' },
    { content: '某主族元素原子最外层电子数为 5，它位于？', options: ['ⅠA', 'ⅤA', 'ⅣA', 'ⅢA'], answer: 1, explanation: '主族序数 = 最外层电子数，最外层 5 个电子位于第 ⅤA 族。' },
    { content: '某主族元素原子最外层电子数为 6，它位于？', options: ['ⅢA', 'ⅥA', 'ⅡA', 'ⅣA'], answer: 1, explanation: '主族序数 = 最外层电子数，最外层 6 个电子位于第 ⅥA 族。' },
    { content: '某主族元素原子最外层电子数为 7，它位于？', options: ['ⅥA', 'ⅦA', 'ⅠA', 'ⅣA'], answer: 1, explanation: '主族序数 = 最外层电子数，最外层 7 个电子位于第 ⅦA 族。' },
    { content: '下列两组元素中，位于同一主族的是？', options: ['钙和铝', '氧和氮', '锂和钠', '钠和镁'], answer: 2, explanation: '锂和钠：最外层都是 1 个电子，同属 ⅠA 族。' },
    { content: '锂原子最外层有 1 个电子，在化学反应中容易？', options: ['失去 1 个电子，形成阳离子', '既不容易失去也不容易得到电子', '失去 7 个电子', '得到 1 个电子，形成阴离子'], answer: 0, explanation: '锂最外层电子少于 4 个，容易失去 1 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '铍原子最外层有 2 个电子，在化学反应中容易？', options: ['失去 2 个电子，形成阳离子', '既不容易失去也不容易得到电子', '得到 8 个电子形成稳定离子', '失去 6 个电子'], answer: 0, explanation: '铍最外层电子少于 4 个，容易失去 2 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '钠原子最外层有 1 个电子，在化学反应中容易？', options: ['得到 8 个电子形成稳定离子', '既不容易失去也不容易得到电子', '得到 1 个电子，形成阴离子', '失去 1 个电子，形成阳离子'], answer: 3, explanation: '钠最外层电子少于 4 个，容易失去 1 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '镁原子最外层有 2 个电子，在化学反应中容易？', options: ['失去 6 个电子', '既不容易失去也不容易得到电子', '失去 2 个电子，形成阳离子', '得到 2 个电子，形成阴离子'], answer: 2, explanation: '镁最外层电子少于 4 个，容易失去 2 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '铝原子最外层有 3 个电子，在化学反应中容易？', options: ['失去 5 个电子', '失去 3 个电子，形成阳离子', '得到 8 个电子形成稳定离子', '得到 3 个电子，形成阴离子'], answer: 1, explanation: '铝最外层电子少于 4 个，容易失去 3 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '钾原子最外层有 1 个电子，在化学反应中容易？', options: ['既不容易失去也不容易得到电子', '得到 8 个电子形成稳定离子', '失去 1 个电子，形成阳离子', '失去 7 个电子'], answer: 2, explanation: '钾最外层电子少于 4 个，容易失去 1 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '钙原子最外层有 2 个电子，在化学反应中容易？', options: ['既不容易失去也不容易得到电子', '失去 6 个电子', '失去 2 个电子，形成阳离子', '得到 8 个电子形成稳定离子'], answer: 2, explanation: '钙最外层电子少于 4 个，容易失去 2 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。' },
    { content: '氮原子最外层有 5 个电子，在化学反应中容易？', options: ['失去 8 个电子', '失去 5 个电子，形成阳离子', '既不容易失去也不容易得到电子', '得到 3 个电子，形成阴离子'], answer: 3, explanation: '氮最外层电子多于 4 个，容易得到 3 个电子达到 8 电子稳定结构，形成带负电的阴离子。' },
    { content: '氧原子最外层有 6 个电子，在化学反应中容易？', options: ['失去 8 个电子', '失去 6 个电子，形成阳离子', '得到 6 个电子', '得到 2 个电子，形成阴离子'], answer: 3, explanation: '氧最外层电子多于 4 个，容易得到 2 个电子达到 8 电子稳定结构，形成带负电的阴离子。' },
    { content: '氟原子最外层有 7 个电子，在化学反应中容易？', options: ['失去 7 个电子，形成阳离子', '既不容易失去也不容易得到电子', '失去 8 个电子', '得到 1 个电子，形成阴离子'], answer: 3, explanation: '氟最外层电子多于 4 个，容易得到 1 个电子达到 8 电子稳定结构，形成带负电的阴离子。' },
    { content: '磷原子最外层有 5 个电子，在化学反应中容易？', options: ['既不容易失去也不容易得到电子', '失去 5 个电子，形成阳离子', '得到 3 个电子，形成阴离子', '得到 5 个电子'], answer: 2, explanation: '磷最外层电子多于 4 个，容易得到 3 个电子达到 8 电子稳定结构，形成带负电的阴离子。' },
    { content: '硫原子最外层有 6 个电子，在化学反应中容易？', options: ['失去 8 个电子', '得到 6 个电子', '失去 6 个电子，形成阳离子', '得到 2 个电子，形成阴离子'], answer: 3, explanation: '硫最外层电子多于 4 个，容易得到 2 个电子达到 8 电子稳定结构，形成带负电的阴离子。' },
    { content: '氯原子最外层有 7 个电子，在化学反应中容易？', options: ['得到 1 个电子，形成阴离子', '得到 7 个电子', '既不容易失去也不容易得到电子', '失去 7 个电子，形成阳离子'], answer: 0, explanation: '氯最外层电子多于 4 个，容易得到 1 个电子达到 8 电子稳定结构，形成带负电的阴离子。' },
    { content: '关于离子 Na⁺ 的形成，说法正确的是？', options: ['钠原子得到 1 个质子形成 Na⁺', '钠原子失去 1 个电子形成 Na⁺', '钠原子得到 1 个电子形成 Na⁺', '钠原子失去 1 个质子形成 Na⁺'], answer: 1, explanation: '原子核不变，只有核外电子得失：钠原子失去 1 个电子形成 Na⁺，质子数（元素种类）不变。' },
    { content: '关于离子 Mg²⁺ 的形成，说法正确的是？', options: ['镁原子得到 2 个电子形成 Mg²⁺', '镁原子失去 2 个电子形成 Mg²⁺', '镁原子失去 2 个质子形成 Mg²⁺', '镁原子得到 2 个质子形成 Mg²⁺'], answer: 1, explanation: '原子核不变，只有核外电子得失：镁原子失去 2 个电子形成 Mg²⁺，质子数（元素种类）不变。' },
    { content: '关于离子 Al³⁺ 的形成，说法正确的是？', options: ['铝原子失去 3 个质子形成 Al³⁺', '铝原子得到 3 个质子形成 Al³⁺', '铝原子得到 3 个电子形成 Al³⁺', '铝原子失去 3 个电子形成 Al³⁺'], answer: 3, explanation: '原子核不变，只有核外电子得失：铝原子失去 3 个电子形成 Al³⁺，质子数（元素种类）不变。' },
    { content: '关于离子 K⁺ 的形成，说法正确的是？', options: ['钾原子失去 1 个质子形成 K⁺', '钾原子失去 1 个电子形成 K⁺', '钾原子得到 1 个电子形成 K⁺', '钾原子得到 1 个质子形成 K⁺'], answer: 1, explanation: '原子核不变，只有核外电子得失：钾原子失去 1 个电子形成 K⁺，质子数（元素种类）不变。' },
    { content: '关于离子 Ca²⁺ 的形成，说法正确的是？', options: ['钙原子失去 2 个电子形成 Ca²⁺', '钙原子得到 2 个电子形成 Ca²⁺', '钙原子失去 2 个质子形成 Ca²⁺', '钙原子得到 2 个质子形成 Ca²⁺'], answer: 0, explanation: '原子核不变，只有核外电子得失：钙原子失去 2 个电子形成 Ca²⁺，质子数（元素种类）不变。' },
    { content: '关于离子 O²⁻ 的形成，说法正确的是？', options: ['氧原子得到 2 个电子形成 O²⁻', '氧原子失去 2 个质子形成 O²⁻', '氧原子失去 2 个电子形成 O²⁻', '氧分子得到 2 个电子形成 O²⁻'], answer: 0, explanation: '原子核不变，只有核外电子得失：氧原子得到 2 个电子形成 O²⁻，质子数（元素种类）不变。' },
    { content: '关于离子 F⁻ 的形成，说法正确的是？', options: ['氟原子失去 1 个质子形成 F⁻', '氟分子得到 1 个电子形成 F⁻', '氟原子得到 1 个电子形成 F⁻', '氟原子失去 1 个电子形成 F⁻'], answer: 2, explanation: '原子核不变，只有核外电子得失：氟原子得到 1 个电子形成 F⁻，质子数（元素种类）不变。' },
    { content: '关于离子 S²⁻ 的形成，说法正确的是？', options: ['硫原子失去 2 个质子形成 S²⁻', '硫原子失去 2 个电子形成 S²⁻', '硫分子得到 2 个电子形成 S²⁻', '硫原子得到 2 个电子形成 S²⁻'], answer: 3, explanation: '原子核不变，只有核外电子得失：硫原子得到 2 个电子形成 S²⁻，质子数（元素种类）不变。' },
    { content: '关于离子 Cl⁻ 的形成，说法正确的是？', options: ['氯原子失去 1 个质子形成 Cl⁻', '氯分子得到 1 个电子形成 Cl⁻', '氯原子得到 1 个电子形成 Cl⁻', '氯原子失去 1 个电子形成 Cl⁻'], answer: 2, explanation: '原子核不变，只有核外电子得失：氯原子得到 1 个电子形成 Cl⁻，质子数（元素种类）不变。' },
    { content: '关于离子 N³⁻ 的形成，说法正确的是？', options: ['氮原子得到 3 个电子形成 N³⁻', '氮原子失去 3 个质子形成 N³⁻', '氮原子失去 3 个电子形成 N³⁻', '氮分子得到 3 个电子形成 N³⁻'], answer: 0, explanation: '原子核不变，只有核外电子得失：氮原子得到 3 个电子形成 N³⁻，质子数（元素种类）不变。' },
    { content: '门捷列夫编制周期表时主要依据的是？', options: ['密度大小', '相对原子质量由小到大', '颜色和状态', '元素名称的拼音'], answer: 1, explanation: '门捷列夫当时按相对原子质量递增排列，还留下空位预言了类铝（镓）等新元素。' },
    { content: '元素周期表共有几个纵列？', options: ['7 列', '16 列', '18 列', '8 列'], answer: 2, explanation: '周期表有 18 个纵列，其中 Ⅷ 族占 3 列，所以族数是 16。' },
    { content: '元素周期表共有几个族？', options: ['18 个', '8 个', '7 个', '16 个'], answer: 3, explanation: '周期表共有 16 个族：7 个主族、7 个副族、1 个 0 族和 1 个 Ⅷ 族。' },
    { content: '同周期元素从左到右，金属性与非金属性变化是？', options: ['金属性减弱、非金属性增强', '都逐渐增强', '金属性增强、非金属性减弱', '保持不变'], answer: 0, explanation: '同周期从左到右失电子能力减弱、得电子能力增强，金属性减弱、非金属性增强。' },
    { content: '同主族元素从上到下，金属性与非金属性变化是？', options: ['金属性减弱、非金属性增强', '金属性增强、非金属性减弱', '都逐渐减弱', '保持不变'], answer: 1, explanation: '同主族从上到下电子层数增多、更易失电子，金属性增强、非金属性减弱。' },
    { content: '同周期元素从左到右，原子半径一般？', options: ['保持不变', '先增大后减小', '逐渐减小', '逐渐增大'], answer: 2, explanation: '电子层数相同而核电荷数增大，核对电子吸引力增强，半径逐渐减小（稀有气体除外）。' },
    { content: '同主族元素从上到下，原子半径一般？', options: ['保持不变', '逐渐减小', '逐渐增大', '先减小后增大'], answer: 2, explanation: '电子层数逐个增多，原子半径逐渐增大。' },
    { content: '非金属性最强的元素是？', options: ['氟', '氮', '氧', '氯'], answer: 0, explanation: '氟位于周期表右上角（稀有气体除外），是最活泼的非金属元素。' },
    { content: '位于金属与非金属分界线附近的元素（如硅、锗）常用作？', options: ['半导体材料', '超导材料', '催化剂', '干燥剂'], answer: 0, explanation: '分界线附近元素导电性介于导体与绝缘体之间，是良好的半导体材料。' },
    { content: '第 n 电子层最多可容纳的电子数是？', options: ['2n 个', '8n 个', '2n² 个', 'n² 个'], answer: 2, explanation: '各电子层最多容纳 2n² 个电子，如第一层 2 个、第二层 8 个。' },
    { content: '原子最外层电子数不能超过？', options: ['32 个', '18 个', '8 个', '2 个'], answer: 2, explanation: '最外层不超过 8 个，次外层不超过 18 个。' },
  ],
  'periodic_lighthouse:3': [
    { content: '元素周期表中同一主族元素性质相似，主要原因是？', options: ['电子层数相同', '最外层电子数相同', '质子数相同', '中子数相同'], answer: 1, explanation: '最外层电子数决定元素的主要化学性质。' },
    { content: '同一周期从左到右，原子半径的总体变化趋势是？', options: ['逐渐增大', '逐渐减小', '保持不变', '先增大后减小'], answer: 1, explanation: '电子层数相同而核电荷数增大，原子核对电子吸引增强，半径逐渐减小。' },
    { content: '钠原子（2、8、1）在化学反应中容易？', options: ['失去 1 个电子', '得到 1 个电子', '得到 7 个电子', '不发生变化'], answer: 0, explanation: '最外层只有 1 个电子，易失去形成带 1 个单位正电荷的钠离子 Na⁺。' },
    { content: '氯原子（2、8、7）在化学反应中容易？', options: ['失去 7 个电子', '得到 1 个电子', '失去 1 个电子', '得到 8 个电子'], answer: 1, explanation: '最外层 7 个电子，易得到 1 个电子达到 8 电子稳定结构，形成 Cl⁻。' },
    { content: '下列关于元素周期表的说法，正确的是？', options: ['目前共有 7 个周期', '所有元素都是金属', '原子序数越大半径一定越大', '同一周期最外层电子数都相同'], answer: 0, explanation: '现行元素周期表有 7 个周期、18 个族（16 个族列）；同周期最外层电子数递增。' },
    { content: '第三周期最右边的元素是？', options: ['氩', '氯', '硫', '钾'], answer: 0, explanation: '第三周期以稀有气体氩结尾；钾是第四周期开头。' },
    { content: '周期表中金属元素与非金属元素的分界线附近元素常具有？', options: ['半导体性质', '强金属性', '强非金属性', '放射性'], answer: 0, explanation: '分界线附近的元素（如硅、锗）常用作半导体材料。' },
    { content: '碘元素位于周期表中第几周期？', options: ['第五', '第四', '第三', '第六'], answer: 0, explanation: '碘（I，53 号）位于第五周期卤族。' },
    { content: '同主族元素从上到下，原子半径变化趋势是？', options: ['逐渐增大', '逐渐减小', '不变', '先增后减'], answer: 0, explanation: '电子层数增多，原子半径逐渐增大。' },
    { content: '下列元素位于同一族的是？', options: ['F 与 Cl', 'Na 与 Mg', 'Fe 与 Cu', 'H 与 He'], answer: 0, explanation: '氟和氯同属卤族（第 ⅦA 族）。' },
    { content: '硫原子的最外层电子数是？', options: ['6', '2', '8', '4'], answer: 0, explanation: '硫 16 号元素，排布 2、8、6。' },
    { content: '同主族元素从上到下，金属性一般怎样变化？', options: ['逐渐增强', '逐渐减弱', '保持不变', '先增强后减弱'], answer: 0, explanation: '电子层数增加、原子半径增大，最外层电子更易失去，金属性逐渐增强。' },
    { content: '氧（原子序数 8）和硫（原子序数 16）位于同一主族，依据是？', options: ['最外层电子数相同', '电子层数相同', '质子数相同', '中子数相同'], answer: 0, explanation: '氧为 2、6，硫为 2、8、6，最外层均为 6 个电子，同属第 ⅥA 族。' },
    { content: '某元素原子最外层有 7 个电子，它在化学反应中容易？', options: ['得到 1 个电子', '失去 1 个电子', '失去 7 个电子', '不参与任何反应'], answer: 0, explanation: '最外层 7 电子只需得 1 个电子即可达到 8 电子稳定结构，表现出较强非金属性。' },
    { content: '镁（原子序数 12）与钙（原子序数 20）同主族，镁的原子半径？', options: ['小于钙', '大于钙', '等于钙', '无法比较'], answer: 0, explanation: '同主族自上而下电子层数增加，半径增大，故镁的原子半径小于钙。' },
    { content: '下列关于元素周期律的说法正确的是？', options: ['元素性质随原子序数递增呈周期性变化', '相对原子质量越大金属性越强', '同周期从左到右金属性增强', '同主族从上到下非金属性增强'], answer: 0, explanation: '元素周期律指元素性质随原子序数递增呈现周期性变化；同周期金属性减弱、同主族非金属性减弱。' },
    { content: '某阳离子 X²⁺ 核外有 10 个电子，则 X 的原子序数为？', options: ['12', '10', '8', '14'], answer: 0, explanation: 'X²⁺ 失去 2 个电子后剩 10 个，故中性原子有 12 个电子、12 个质子，原子序数 12（镁）。' },
    { content: '最外层电子数相同的两种主族元素，其化学性质通常？', options: ['相似', '完全相同', '一定相反', '毫无关系'], answer: 0, explanation: '最外层电子数相同使成键方式相似，故化学性质相似，但因电子层数不同不会完全相同。' },
    { content: '下列微粒中，质子数与核外电子数一定相等的是？', options: ['中性原子', '阳离子', '阴离子', '所有离子'], answer: 0, explanation: '中性原子不显电性，质子数等于电子数；阳离子电子少于质子，阴离子相反。' },
    { content: '某阳离子 R⁺ 核外有 10 个电子，则 X 的原子序数为？', options: ['11', '10', '12', '13'], answer: 0, explanation: '阳离子核外电子数 = 质子数 − 电荷数：10 = Z − 1，Z = 11（钠）。' },
    { content: '离子 R⁺ 核外有 10 个电子，X 原子的质子数是？', options: ['11', '10', '12', '13'], answer: 0, explanation: '阳离子核外电子数 = 质子数 − 电荷数：10 = Z − 1，Z = 11（钠）。' },
    { content: '某阳离子 R⁺ 核外有 10 个电子，则 X 是什么元素？', options: ['钙', '钠', '钾', '氧'], answer: 1, explanation: '核外电子数与电荷数结合可得质子数 Z = 11，即钠元素。' },
    { content: '某阳离子 R²⁺ 核外有 10 个电子，则 X 的原子序数为？', options: ['14', '13', '10', '12'], answer: 3, explanation: '阳离子核外电子数 = 质子数 − 电荷数：10 = Z − 2，Z = 12（镁）。' },
    { content: '离子 R²⁺ 核外有 10 个电子，X 原子的质子数是？', options: ['14', '13', '10', '12'], answer: 3, explanation: '阳离子核外电子数 = 质子数 − 电荷数：10 = Z − 2，Z = 12（镁）。' },
    { content: '某阳离子 R²⁺ 核外有 10 个电子，则 X 是什么元素？', options: ['钠', '镁', '铝', '钾'], answer: 1, explanation: '核外电子数与电荷数结合可得质子数 Z = 12，即镁元素。' },
    { content: '某阳离子 R³⁺ 核外有 10 个电子，则 X 的原子序数为？', options: ['15', '14', '13', '10'], answer: 2, explanation: '阳离子核外电子数 = 质子数 − 电荷数：10 = Z − 3，Z = 13（铝）。' },
    { content: '离子 R³⁺ 核外有 10 个电子，X 原子的质子数是？', options: ['15', '14', '13', '10'], answer: 2, explanation: '阳离子核外电子数 = 质子数 − 电荷数：10 = Z − 3，Z = 13（铝）。' },
    { content: '某阳离子 R³⁺ 核外有 10 个电子，则 X 是什么元素？', options: ['钠', '氟', '镁', '铝'], answer: 3, explanation: '核外电子数与电荷数结合可得质子数 Z = 13，即铝元素。' },
    { content: '某阳离子 R⁺ 核外有 18 个电子，则 X 的原子序数为？', options: ['21', '18', '20', '19'], answer: 3, explanation: '阳离子核外电子数 = 质子数 − 电荷数：18 = Z − 1，Z = 19（钾）。' },
    { content: '离子 R⁺ 核外有 18 个电子，X 原子的质子数是？', options: ['21', '18', '20', '19'], answer: 3, explanation: '阳离子核外电子数 = 质子数 − 电荷数：18 = Z − 1，Z = 19（钾）。' },
    { content: '某阳离子 R⁺ 核外有 18 个电子，则 X 是什么元素？', options: ['氯', '氟', '钾', '钙'], answer: 2, explanation: '核外电子数与电荷数结合可得质子数 Z = 19，即钾元素。' },
    { content: '某阳离子 R²⁺ 核外有 18 个电子，则 X 的原子序数为？', options: ['22', '20', '18', '19'], answer: 1, explanation: '阳离子核外电子数 = 质子数 − 电荷数：18 = Z − 2，Z = 20（钙）。' },
    { content: '离子 R²⁺ 核外有 18 个电子，X 原子的质子数是？', options: ['22', '20', '18', '19'], answer: 1, explanation: '阳离子核外电子数 = 质子数 − 电荷数：18 = Z − 2，Z = 20（钙）。' },
    { content: '某阳离子 R²⁺ 核外有 18 个电子，则 X 是什么元素？', options: ['钙', '钠', '氯', '氧'], answer: 0, explanation: '核外电子数与电荷数结合可得质子数 Z = 20，即钙元素。' },
    { content: '某阴离子 R⁻ 核外有 18 个电子，则 X 的原子序数为？', options: ['18', '16', '19', '17'], answer: 3, explanation: '阴离子核外电子数 = 质子数 + 电荷数：18 = Z + 1，Z = 17（氯）。' },
    { content: '离子 R⁻ 核外有 18 个电子，X 原子的质子数是？', options: ['18', '16', '19', '17'], answer: 3, explanation: '阴离子核外电子数 = 质子数 + 电荷数：18 = Z + 1，Z = 17（氯）。' },
    { content: '某阴离子 R⁻ 核外有 18 个电子，则 X 是什么元素？', options: ['钠', '硫', '氧', '氯'], answer: 3, explanation: '核外电子数与电荷数结合可得质子数 Z = 17，即氯元素。' },
    { content: '某阴离子 R²⁻ 核外有 18 个电子，则 X 的原子序数为？', options: ['18', '16', '17', '20'], answer: 1, explanation: '阴离子核外电子数 = 质子数 + 电荷数：18 = Z + 2，Z = 16（硫）。' },
    { content: '离子 R²⁻ 核外有 18 个电子，X 原子的质子数是？', options: ['18', '16', '17', '20'], answer: 1, explanation: '阴离子核外电子数 = 质子数 + 电荷数：18 = Z + 2，Z = 16（硫）。' },
    { content: '某阴离子 R²⁻ 核外有 18 个电子，则 X 是什么元素？', options: ['氯', '钙', '硫', '钠'], answer: 2, explanation: '核外电子数与电荷数结合可得质子数 Z = 16，即硫元素。' },
    { content: '某阴离子 R⁻ 核外有 10 个电子，则 X 的原子序数为？', options: ['10', '11', '12', '9'], answer: 3, explanation: '阴离子核外电子数 = 质子数 + 电荷数：10 = Z + 1，Z = 9（氟）。' },
    { content: '离子 R⁻ 核外有 10 个电子，X 原子的质子数是？', options: ['10', '11', '12', '9'], answer: 3, explanation: '阴离子核外电子数 = 质子数 + 电荷数：10 = Z + 1，Z = 9（氟）。' },
    { content: '某阴离子 R⁻ 核外有 10 个电子，则 X 是什么元素？', options: ['铝', '氟', '氯', '镁'], answer: 1, explanation: '核外电子数与电荷数结合可得质子数 Z = 9，即氟元素。' },
  ],
  'reaction_canyon:1': [
    { content: '下列属于化学变化的是？', options: ['铁生锈', '冰融化', '水蒸发', '玻璃破碎'], answer: 0, explanation: '铁生锈有新物质铁锈生成，是化学变化；其余只改变状态或形状。' },
    { content: '蜡烛燃烧的主要产物是？', options: ['水和二氧化碳', '只有水', '只有二氧化碳', '氧气'], answer: 0, explanation: '石蜡燃烧生成水和二氧化碳，属于化学变化。' },
    { content: '化学反应前后一定不变的是？', options: ['分子种类', '原子种类与数目', '物质种类', '分子数目'], answer: 1, explanation: '质量守恒定律的微观实质：原子种类、数目、质量都不变。' },
    { content: '下列现象属于物理变化的是？', options: ['纸张燃烧', '食物腐败', '酒精挥发', '钢铁锈蚀'], answer: 2, explanation: '酒精挥发只是状态改变，没有新物质生成。' },
    { content: '镁条燃烧时最明显的现象是？', options: ['发出耀眼白光，生成白色固体', '产生大量白雾', '生成黑色固体', '发出蓝紫色火焰'], answer: 0, explanation: '镁在氧气中燃烧发出耀眼白光，放热，生成白色氧化镁固体。' },
    { content: '木炭在氧气中燃烧的现象是？', options: ['发出白光', '淡蓝色火焰', '黄色火星', '紫色蒸气'], answer: 0, explanation: '木炭在氧气中剧烈燃烧、发出白光，生成使澄清石灰水变浑浊的气体。' },
    { content: '硫在空气中燃烧发出？', options: ['淡蓝色火焰', '白光', '红热', '蓝紫色火焰'], answer: 0, explanation: '硫在空气中淡蓝色火焰，在氧气中是明亮的蓝紫色火焰。' },
    { content: '下列现象属于缓慢氧化的是？', options: ['食物腐烂', '铁水铸造成铁锅', '灯泡发光', '水结冰'], answer: 0, explanation: '缓慢氧化进行得很慢、不易察觉，如食物腐烂、呼吸作用。' },
    { content: '镁条在空气中燃烧的主要现象是？', options: ['发出耀眼白光，生成白色固体', '发出明亮蓝紫色火焰', '生成黑色固体并放热', '只冒白烟不发亮'], answer: 0, explanation: '镁燃烧发出耀眼白光，生成白色氧化镁固体，常用于照明弹。' },
    { content: '铁丝在氧气中剧烈燃烧的产物是？', options: ['Fe₃O₄', 'Fe₂O₃', 'FeO', 'Fe(OH)₃'], answer: 0, explanation: '铁在氧气中剧烈燃烧、火星四射，生成黑色四氧化三铁 Fe₃O₄。' },
    { content: '下列变化属于化学变化的是？', options: ['冰雪融化', '纸张燃烧', '酒精挥发', '玻璃破碎'], answer: 1, explanation: '纸张燃烧生成二氧化碳和水等新物质，属于化学变化；其余只是状态或形状改变。' },
    { content: '化学方程式 2H₂ + O₂ → 2H₂O 中的反应物是？', options: ['氢气和氧气', '水', '氢气', '氧气和水'], answer: 0, explanation: '箭头左侧为反应物（H₂、O₂），右侧为生成物（H₂O）。' },
    { content: '燃烧必备的三个条件不包括？', options: ['可燃物', '氧气（助燃物）', '温度达到着火点', '必须加入催化剂'], answer: 3, explanation: '燃烧三要素为可燃物、与氧气接触、温度达到着火点，并非都需要催化剂。' },
    { content: '蜡烛燃烧后质量变小，主要原因是？', options: ['生成的气体逸散到空气中', '违反了质量守恒定律', '蜡烛分子凭空消失', '氧气全部被消耗'], answer: 0, explanation: '蜡烛与空气中氧气反应生成的 CO₂ 和水蒸气散入空气，把参与反应的气体一并计入仍守恒。' },
    { content: '硫在氧气中燃烧发出什么颜色的火焰？', options: ['明亮的蓝紫色火焰', '耀眼的白光', '暗红色火焰', '绿色火焰'], answer: 0, explanation: '硫在空气中是淡蓝色火焰，在氧气中更剧烈，发出明亮的蓝紫色火焰并生成 SO₂。' },
    { content: '下列反应中，生成物只有一种的是？', options: ['2H₂ + O₂ → 2H₂O', '2KClO₃ → 2KCl + 3O₂', 'Zn + H₂SO₄ → ZnSO₄ + H₂', 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂'], answer: 0, explanation: '化合反应「多变一」，只有氢气燃烧生成水一种产物；其余均生成两种及以上产物。' },
    { content: '镁条在氧气中充分燃烧的产物是？', options: ['四氧化三铁', '氧化镁', '氢氧化镁', '氧化铜'], answer: 1, explanation: '镁与氧气反应生成白色固体氧化镁（2Mg + O₂ →点燃 2MgO）。' },
    { content: '木炭在氧气中充分燃烧的产物是？', options: ['碳酸', '四氧化三铁', '一氧化碳', '二氧化碳'], answer: 3, explanation: '碳充分燃烧生成 CO₂（C + O₂ →点燃 CO₂）；氧气不足时不完全燃烧才生成 CO。' },
    { content: '硫在氧气中燃烧的产物是？', options: ['二氧化硫', '硫酸', '硫化氢', '三氧化硫'], answer: 0, explanation: '硫燃烧生成有刺激性气味的 SO₂ 气体（S + O₂ →点燃 SO₂）。' },
    { content: '红磷在氧气中燃烧的产物是？', options: ['磷化氢', '五氧化二磷', '磷酸', '三氧化二磷'], answer: 1, explanation: '磷燃烧生成大量白烟，白烟即 P₂O₅ 固体小颗粒（4P + 5O₂ →点燃 2P₂O₅）。' },
    { content: '氢气在氧气中燃烧的产物是？', options: ['氢氧化钠', '盐酸', '过氧化氢', '水'], answer: 3, explanation: '氢气燃烧只生成水（2H₂ + O₂ →点燃 2H₂O），是最清洁的燃料。' },
    { content: '甲烷完全燃烧的产物是？', options: ['一氧化碳和水', '二氧化碳和水', '碳酸和氢气', '二氧化碳和氢气'], answer: 1, explanation: 'CH₄ + 2O₂ →点燃 CO₂ + 2H₂O，含碳氢的化合物燃烧生成 CO₂ 和 H₂O。' },
    { content: '酒精完全燃烧的产物是？', options: ['碳酸和水', '二氧化碳和氨气', '一氧化碳和氢气', '二氧化碳和水'], answer: 3, explanation: 'C₂H₅OH + 3O₂ →点燃 2CO₂ + 3H₂O。' },
    { content: '一氧化碳在空气中燃烧的产物是？', options: ['一氧化二氮', '二氧化碳', '碳和水', '碳酸'], answer: 1, explanation: '2CO + O₂ →点燃 2CO₂，产生蓝色火焰。' },
  ],
  'reaction_canyon:2': [
    { content: '反应 2H₂ + O₂ = 2H₂O 中，还原剂是？', options: ['H₂', 'O₂', 'H₂O', '没有还原剂'], answer: 0, explanation: '氢气得氧被氧化，作还原剂；氧气提供氧，作氧化剂。' },
    { content: '「一变多」的化学反应属于哪种基本反应类型？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 1, explanation: '分解反应是由一种反应物生成两种或两种以上生成物的反应。' },
    { content: '配平化学方程式时应依据？', options: ['质量守恒定律', '能量守恒定律', '分子大小不变', '反应快慢'], answer: 0, explanation: '配平使反应前后各元素原子数目相等，依据是质量守恒定律。' },
    { content: '下列反应属于置换反应的是？', options: ['C + O₂ = CO₂', '2KClO₃ = 2KCl + 3O₂↑', 'Fe + CuSO₄ = FeSO₄ + Cu', 'HCl + NaOH = NaCl + H₂O'], answer: 2, explanation: '置换反应是单质与化合物反应生成另一种单质和另一种化合物。' },
    { content: '铁与稀硫酸反应生成的气体是？', options: ['氧气', '氢气', '二氧化碳', '二氧化硫'], answer: 1, explanation: 'Fe + H₂SO₄ = FeSO₄ + H₂↑，活泼金属与稀酸反应放出氢气。' },
    { content: '铁丝在氧气中燃烧的产物是？', options: ['四氧化三铁', '三氧化二铁', '氧化亚铁', '碳酸铁'], answer: 0, explanation: '铁在氧气中剧烈燃烧，火星四射，生成黑色固体四氧化三铁。' },
    { content: '实验室分解过氧化氢制氧气时，加入二氧化锰的作用是？', options: ['加快分解速率', '增加产氧量', '降低氧气密度', '中和杂质'], answer: 0, explanation: '二氧化锰是该反应的催化剂，加快过氧化氢分解速率，但不改变产氧总量。' },
    { content: '催化剂在化学反应中的作用是？', options: ['改变化学反应速率', '增加生成物质量', '提供热量', '改变产物种类'], answer: 0, explanation: '催化剂只改变反应速率，不改变生成物质量与种类。' },
    { content: '下列反应属于化合反应的是？', options: ['C + O2 点燃 CO2', 'H2CO3 分解', '甲烷燃烧', '碳酸钙与盐酸'], answer: 0, explanation: '化合反应是多变一：碳与氧气生成二氧化碳符合。' },
    { content: '燃烧的三个条件不包括？', options: ['氮气', '可燃物', '氧气（或空气）', '温度达到着火点'], answer: 0, explanation: '燃烧需要可燃物、助燃物（氧气）和温度达到着火点；氮气不支持燃烧。' },
    { content: '灭火的原理不包括？', options: ['降低可燃物着火点', '隔绝氧气', '清除可燃物', '降温到着火点以下'], answer: 0, explanation: '着火点是物质固有属性，不能被降低；只能降温或隔氧。' },
    { content: '配平化学方程式：__Fe + __O₂ → __Fe₃O₄，系数依次是？', options: ['3、2、1', '2、3、1', '1、2、3', '3、1、2'], answer: 0, explanation: '按氧原子守恒取 2O₂ 与 1Fe₃O₄，再配铁得 3Fe：3Fe + 2O₂ → Fe₃O₄。' },
    { content: '根据质量守恒定律，化学反应前后一定不变的是？', options: ['原子种类与原子数目', '分子种类', '物质种类', '分子数目'], answer: 0, explanation: '化学反应的本质是原子重新组合，原子种类、数目、质量均不变；分子种类一定改变。' },
    { content: '实验室加热高锰酸钾制取氧气，该反应属于？', options: ['分解反应', '化合反应', '置换反应', '复分解反应'], answer: 0, explanation: '2KMnO₄ → K₂MnO₄ + MnO₂ + O₂，一种反应物生成多种产物，是分解反应。' },
    { content: '下列化学方程式书写完全正确的是？', options: ['2Mg + O₂ →点燃 2MgO', 'Mg + O₂ → MgO', '2H₂O → 2H₂ + O₂', 'C + O₂ → CO'], answer: 0, explanation: '只有 2Mg + O₂ →点燃 2MgO 同时配平且注明条件；其余未配平、缺条件或产物不合理。' },
    { content: 'Fe + CuSO₄ → FeSO₄ + Cu 属于哪种基本反应类型？', options: ['置换反应', '化合反应', '分解反应', '复分解反应'], answer: 0, explanation: '单质铁与化合物硫酸铜反应生成另一种单质铜和另一种化合物，是置换反应。' },
    { content: '10 g A 与 8 g B 恰好完全反应生成 6 g C，则同时生成 D 的质量为？', options: ['12 g', '14 g', '8 g', '18 g'], answer: 0, explanation: '由质量守恒：m(D) = 10 + 8 − 6 = 12 g。' },
    { content: '下列反应中属于氧化反应但不属于化合反应的是？', options: ['CH₄ + 2O₂ → CO₂ + 2H₂O', 'C + O₂ → CO₂', '2Mg + O₂ → 2MgO', '2H₂ + O₂ → 2H₂O'], answer: 0, explanation: '甲烷燃烧是与氧发生的氧化反应，但生成两种产物，故不是化合反应；其余三例均为化合反应。' },
    { content: '催化剂在化学反应前后的变化是？', options: ['质量和化学性质均不变', '质量增加', '化学性质改变', '一定加快反应速率'], answer: 0, explanation: '催化剂只改变反应速率（可加快也可减慢），自身质量和化学性质反应前后不变。' },
    { content: '5 g A 与 20 g B 恰好完全反应，生成 12 g C 和 D，则 D 的质量为？', options: ['15 g', '13 g', '11 g', '8 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 5 + 20 − 12 = 13 g。' },
    { content: '根据质量守恒定律：5 g A 与 20 g B 恰好完全反应生成 12 g C，同时生成 D 的质量是？', options: ['15 g', '13 g', '11 g', '8 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 5 + 20 − 12 = 13 g。' },
    { content: '8 g A 与 4 g B 恰好完全反应，生成 10 g C 和 D，则 D 的质量为？', options: ['2 g', '12 g', '8 g', '4 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 8 + 4 − 10 = 2 g。' },
    { content: '根据质量守恒定律：8 g A 与 4 g B 恰好完全反应生成 10 g C，同时生成 D 的质量是？', options: ['2 g', '12 g', '8 g', '4 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 8 + 4 − 10 = 2 g。' },
    { content: '15 g A 与 5 g B 恰好完全反应，生成 9 g C 和 D，则 D 的质量为？', options: ['11 g', '20 g', '24 g', '13 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 15 + 5 − 9 = 11 g。' },
    { content: '根据质量守恒定律：15 g A 与 5 g B 恰好完全反应生成 9 g C，同时生成 D 的质量是？', options: ['11 g', '20 g', '24 g', '13 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 15 + 5 − 9 = 11 g。' },
    { content: '6 g A 与 2 g B 恰好完全反应，生成 4 g C 和 D，则 D 的质量为？', options: ['8 g', '6 g', '4 g', '2 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 6 + 2 − 4 = 4 g。' },
    { content: '根据质量守恒定律：6 g A 与 2 g B 恰好完全反应生成 4 g C，同时生成 D 的质量是？', options: ['8 g', '6 g', '4 g', '2 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 6 + 2 − 4 = 4 g。' },
    { content: '24 g A 与 16 g B 恰好完全反应，生成 30 g C 和 D，则 D 的质量为？', options: ['24 g', '40 g', '10 g', '54 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 24 + 16 − 30 = 10 g。' },
    { content: '根据质量守恒定律：24 g A 与 16 g B 恰好完全反应生成 30 g C，同时生成 D 的质量是？', options: ['24 g', '40 g', '10 g', '54 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 24 + 16 − 30 = 10 g。' },
    { content: '3 g A 与 9 g B 恰好完全反应，生成 6 g C 和 D，则 D 的质量为？', options: ['4 g', '3 g', '6 g', '9 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 3 + 9 − 6 = 6 g。' },
    { content: '根据质量守恒定律：3 g A 与 9 g B 恰好完全反应生成 6 g C，同时生成 D 的质量是？', options: ['4 g', '3 g', '6 g', '9 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 3 + 9 − 6 = 6 g。' },
    { content: '12 g A 与 10 g B 恰好完全反应，生成 7 g C 和 D，则 D 的质量为？', options: ['17 g', '19 g', '13 g', '15 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 12 + 10 − 7 = 15 g。' },
    { content: '根据质量守恒定律：12 g A 与 10 g B 恰好完全反应生成 7 g C，同时生成 D 的质量是？', options: ['17 g', '19 g', '13 g', '15 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 12 + 10 − 7 = 15 g。' },
    { content: '20 g A 与 8 g B 恰好完全反应，生成 25 g C 和 D，则 D 的质量为？', options: ['5 g', '6 g', '3 g', '1 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 20 + 8 − 25 = 3 g。' },
    { content: '根据质量守恒定律：20 g A 与 8 g B 恰好完全反应生成 25 g C，同时生成 D 的质量是？', options: ['5 g', '6 g', '3 g', '1 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 20 + 8 − 25 = 3 g。' },
    { content: '7 g A 与 13 g B 恰好完全反应，生成 15 g C 和 D，则 D 的质量为？', options: ['22 g', '5 g', '3 g', '7 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 7 + 13 − 15 = 5 g。' },
    { content: '根据质量守恒定律：7 g A 与 13 g B 恰好完全反应生成 15 g C，同时生成 D 的质量是？', options: ['22 g', '5 g', '3 g', '7 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 7 + 13 − 15 = 5 g。' },
    { content: '9 g A 与 6 g B 恰好完全反应，生成 10 g C 和 D，则 D 的质量为？', options: ['5 g', '3 g', '19 g', '9 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 9 + 6 − 10 = 5 g。' },
    { content: '根据质量守恒定律：9 g A 与 6 g B 恰好完全反应生成 10 g C，同时生成 D 的质量是？', options: ['5 g', '3 g', '19 g', '9 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 9 + 6 − 10 = 5 g。' },
    { content: '14 g A 与 4 g B 恰好完全反应，生成 16 g C 和 D，则 D 的质量为？', options: ['1 g', '2 g', '3 g', '4 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 14 + 4 − 16 = 2 g。' },
    { content: '根据质量守恒定律：14 g A 与 4 g B 恰好完全反应生成 16 g C，同时生成 D 的质量是？', options: ['1 g', '2 g', '3 g', '4 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 14 + 4 − 16 = 2 g。' },
    { content: '18 g A 与 2 g B 恰好完全反应，生成 11 g C 和 D，则 D 的质量为？', options: ['18 g', '7 g', '11 g', '9 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 18 + 2 − 11 = 9 g。' },
    { content: '根据质量守恒定律：18 g A 与 2 g B 恰好完全反应生成 11 g C，同时生成 D 的质量是？', options: ['18 g', '7 g', '11 g', '9 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 18 + 2 − 11 = 9 g。' },
    { content: '25 g A 与 5 g B 恰好完全反应，生成 20 g C 和 D，则 D 的质量为？', options: ['25 g', '10 g', '12 g', '30 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 25 + 5 − 20 = 10 g。' },
    { content: '根据质量守恒定律：25 g A 与 5 g B 恰好完全反应生成 20 g C，同时生成 D 的质量是？', options: ['25 g', '10 g', '12 g', '30 g'], answer: 1, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 25 + 5 − 20 = 10 g。' },
    { content: '11 g A 与 7 g B 恰好完全反应，生成 3 g C 和 D，则 D 的质量为？', options: ['15 g', '11 g', '13 g', '14 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 11 + 7 − 3 = 15 g。' },
    { content: '根据质量守恒定律：11 g A 与 7 g B 恰好完全反应生成 3 g C，同时生成 D 的质量是？', options: ['15 g', '11 g', '13 g', '14 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 11 + 7 − 3 = 15 g。' },
    { content: '4 g A 与 4 g B 恰好完全反应，生成 1 g C 和 D，则 D 的质量为？', options: ['5 g', '9 g', '7 g', '8 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 4 + 4 − 1 = 7 g。' },
    { content: '根据质量守恒定律：4 g A 与 4 g B 恰好完全反应生成 1 g C，同时生成 D 的质量是？', options: ['5 g', '9 g', '7 g', '8 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 4 + 4 − 1 = 7 g。' },
    { content: '16 g A 与 9 g B 恰好完全反应，生成 21 g C 和 D，则 D 的质量为？', options: ['2 g', '6 g', '16 g', '4 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 16 + 9 − 21 = 4 g。' },
    { content: '根据质量守恒定律：16 g A 与 9 g B 恰好完全反应生成 21 g C，同时生成 D 的质量是？', options: ['2 g', '6 g', '16 g', '4 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 16 + 9 − 21 = 4 g。' },
    { content: '13 g A 与 6 g B 恰好完全反应，生成 17 g C 和 D，则 D 的质量为？', options: ['3 g', '1 g', '4 g', '2 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 13 + 6 − 17 = 2 g。' },
    { content: '根据质量守恒定律：13 g A 与 6 g B 恰好完全反应生成 17 g C，同时生成 D 的质量是？', options: ['3 g', '1 g', '4 g', '2 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 13 + 6 − 17 = 2 g。' },
    { content: '2 g A 与 21 g B 恰好完全反应，生成 15 g C 和 D，则 D 的质量为？', options: ['8 g', '23 g', '6 g', '10 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 2 + 21 − 15 = 8 g。' },
    { content: '根据质量守恒定律：2 g A 与 21 g B 恰好完全反应生成 15 g C，同时生成 D 的质量是？', options: ['8 g', '23 g', '6 g', '10 g'], answer: 0, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 2 + 21 − 15 = 8 g。' },
    { content: '30 g A 与 12 g B 恰好完全反应，生成 33 g C 和 D，则 D 的质量为？', options: ['30 g', '42 g', '9 g', '11 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 30 + 12 − 33 = 9 g。' },
    { content: '根据质量守恒定律：30 g A 与 12 g B 恰好完全反应生成 33 g C，同时生成 D 的质量是？', options: ['30 g', '42 g', '9 g', '11 g'], answer: 2, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 30 + 12 − 33 = 9 g。' },
    { content: '21 g A 与 5 g B 恰好完全反应，生成 18 g C 和 D，则 D 的质量为？', options: ['21 g', '3 g', '6 g', '8 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 21 + 5 − 18 = 8 g。' },
    { content: '根据质量守恒定律：21 g A 与 5 g B 恰好完全反应生成 18 g C，同时生成 D 的质量是？', options: ['21 g', '3 g', '6 g', '8 g'], answer: 3, explanation: '参加反应的各物质质量总和等于生成物质量总和：m(D) = 21 + 5 − 18 = 8 g。' },
    { content: '化学反应前后一定发生改变的是？', options: ['元素种类', '原子数目', '分子种类与物质种类', '原子种类'], answer: 2, explanation: '有新物质生成意味着分子（物质）种类改变；原子层面不变。' },
    { content: '化学反应前后可能改变的是？', options: ['元素的种类', '分子的数目', '物质的总质量', '原子的数目'], answer: 1, explanation: '如 H₂ + Cl₂ → 2HCl 分子数不变，而 2H₂ + O₂ → 2H₂O 分子数减少。' },
    { content: '质量守恒定律的适用范围是？', options: ['只有化合反应', '一切化学变化', '只有气体参与的反应', '只有物理变化'], answer: 1, explanation: '任何化学反应都遵守质量守恒定律，与反应类型无关。' },
    { content: '蜡烛在空气中燃烧后固体蜡烛变少，是否违反质量守恒定律？', options: ['不违反，生成的 CO₂ 和水蒸气逸散到空气中', '违反，蜡烛消失了', '违反，质量减少了', '不违反，因为蜡烛不算物质'], answer: 0, explanation: '把参加反应的氧气、生成的 CO₂ 和水蒸气都计算在内，总质量仍然守恒。' },
    { content: '镁条在空气中完全燃烧后，剩余固体质量比原镁条大，原因是？', options: ['空气中的氮气被吸收', '质量守恒定律不成立', '氧气参加了反应，生成氧化镁', '镁变成了更重的物质'], answer: 2, explanation: '2Mg + O₂ → 2MgO，参加反应的氧气质量加到了固体上。' },
    { content: '化学反应前后，各物质的质量总和？', options: ['无法确定', '变小', '相等', '变大'], answer: 2, explanation: '这就是质量守恒定律：参加反应的各物质质量总和等于反应后生成的各物质质量总和。' },
    { content: '用质量守恒定律解释：水电解生成氢气和氧气，反应前后不变的微粒是？', options: ['水分子', '氧分子', '氢原子和氧原子', '氢分子'], answer: 2, explanation: '化学变化中分子分裂为原子，原子种类和数目不变：氢、氧原子不变。' },
    { content: '反应「镁条在氧气中燃烧」属于哪种基本反应类型？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 1, explanation: '镁条在氧气中燃烧：2Mg + O2 →[点燃] 2MgO。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「镁条在氧气中燃烧」属于？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 1, explanation: '镁条在氧气中燃烧：2Mg + O2 →[点燃] 2MgO。符合化合反应的特征：多变一。' },
    { content: '「镁条在氧气中燃烧」的基本反应类型是？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 1, explanation: '镁条在氧气中燃烧：2Mg + O2 →[点燃] 2MgO。符合化合反应的特征：多变一。' },
    { content: '反应「铁丝在氧气中燃烧」属于哪种基本反应类型？', options: ['置换反应', '分解反应', '复分解反应', '化合反应'], answer: 3, explanation: '铁丝在氧气中燃烧：3Fe + 2O2 →[点燃] Fe3O4。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「铁丝在氧气中燃烧」属于？', options: ['置换反应', '分解反应', '复分解反应', '化合反应'], answer: 3, explanation: '铁丝在氧气中燃烧：3Fe + 2O2 →[点燃] Fe3O4。符合化合反应的特征：多变一。' },
    { content: '「铁丝在氧气中燃烧」的基本反应类型是？', options: ['置换反应', '分解反应', '复分解反应', '化合反应'], answer: 3, explanation: '铁丝在氧气中燃烧：3Fe + 2O2 →[点燃] Fe3O4。符合化合反应的特征：多变一。' },
    { content: '反应「硫在氧气中燃烧」属于哪种基本反应类型？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 1, explanation: '硫在氧气中燃烧：S + O2 →[点燃] SO2。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「硫在氧气中燃烧」属于？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 1, explanation: '硫在氧气中燃烧：S + O2 →[点燃] SO2。符合化合反应的特征：多变一。' },
    { content: '「硫在氧气中燃烧」的基本反应类型是？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 1, explanation: '硫在氧气中燃烧：S + O2 →[点燃] SO2。符合化合反应的特征：多变一。' },
    { content: '反应「红磷在氧气中燃烧」属于哪种基本反应类型？', options: ['化合反应', '复分解反应', '置换反应', '分解反应'], answer: 0, explanation: '红磷在氧气中燃烧：4P + 5O2 →[点燃] 2P2O5。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「红磷在氧气中燃烧」属于？', options: ['化合反应', '复分解反应', '置换反应', '分解反应'], answer: 0, explanation: '红磷在氧气中燃烧：4P + 5O2 →[点燃] 2P2O5。符合化合反应的特征：多变一。' },
    { content: '「红磷在氧气中燃烧」的基本反应类型是？', options: ['化合反应', '复分解反应', '置换反应', '分解反应'], answer: 0, explanation: '红磷在氧气中燃烧：4P + 5O2 →[点燃] 2P2O5。符合化合反应的特征：多变一。' },
    { content: '反应「木炭在氧气中充分燃烧」属于哪种基本反应类型？', options: ['置换反应', '化合反应', '复分解反应', '分解反应'], answer: 1, explanation: '木炭在氧气中充分燃烧：C + O2 →[点燃] CO2。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「木炭在氧气中充分燃烧」属于？', options: ['置换反应', '化合反应', '复分解反应', '分解反应'], answer: 1, explanation: '木炭在氧气中充分燃烧：C + O2 →[点燃] CO2。符合化合反应的特征：多变一。' },
    { content: '「木炭在氧气中充分燃烧」的基本反应类型是？', options: ['置换反应', '化合反应', '复分解反应', '分解反应'], answer: 1, explanation: '木炭在氧气中充分燃烧：C + O2 →[点燃] CO2。符合化合反应的特征：多变一。' },
    { content: '反应「氢气在氧气中燃烧」属于哪种基本反应类型？', options: ['化合反应', '置换反应', '复分解反应', '分解反应'], answer: 0, explanation: '氢气在氧气中燃烧：2H2 + O2 →[点燃] 2H2O。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「氢气在氧气中燃烧」属于？', options: ['化合反应', '置换反应', '复分解反应', '分解反应'], answer: 0, explanation: '氢气在氧气中燃烧：2H2 + O2 →[点燃] 2H2O。符合化合反应的特征：多变一。' },
    { content: '「氢气在氧气中燃烧」的基本反应类型是？', options: ['化合反应', '置换反应', '复分解反应', '分解反应'], answer: 0, explanation: '氢气在氧气中燃烧：2H2 + O2 →[点燃] 2H2O。符合化合反应的特征：多变一。' },
    { content: '反应「一氧化碳在空气中燃烧」属于哪种基本反应类型？', options: ['置换反应', '化合反应', '复分解反应', '分解反应'], answer: 1, explanation: '一氧化碳在空气中燃烧：2CO + O2 →[点燃] 2CO2。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「一氧化碳在空气中燃烧」属于？', options: ['置换反应', '化合反应', '复分解反应', '分解反应'], answer: 1, explanation: '一氧化碳在空气中燃烧：2CO + O2 →[点燃] 2CO2。符合化合反应的特征：多变一。' },
    { content: '「一氧化碳在空气中燃烧」的基本反应类型是？', options: ['置换反应', '化合反应', '复分解反应', '分解反应'], answer: 1, explanation: '一氧化碳在空气中燃烧：2CO + O2 →[点燃] 2CO2。符合化合反应的特征：多变一。' },
    { content: '反应「生石灰与水反应」属于哪种基本反应类型？', options: ['置换反应', '分解反应', '复分解反应', '化合反应'], answer: 3, explanation: '生石灰与水反应：CaO + H2O → Ca(OH)2。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「生石灰与水反应」属于？', options: ['置换反应', '分解反应', '复分解反应', '化合反应'], answer: 3, explanation: '生石灰与水反应：CaO + H2O → Ca(OH)2。符合化合反应的特征：多变一。' },
    { content: '「生石灰与水反应」的基本反应类型是？', options: ['置换反应', '分解反应', '复分解反应', '化合反应'], answer: 3, explanation: '生石灰与水反应：CaO + H2O → Ca(OH)2。符合化合反应的特征：多变一。' },
    { content: '反应「二氧化碳与水反应」属于哪种基本反应类型？', options: ['化合反应', '复分解反应', '置换反应', '分解反应'], answer: 0, explanation: '二氧化碳与水反应：CO2 + H2O → H2CO3。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「二氧化碳与水反应」属于？', options: ['化合反应', '复分解反应', '置换反应', '分解反应'], answer: 0, explanation: '二氧化碳与水反应：CO2 + H2O → H2CO3。符合化合反应的特征：多变一。' },
    { content: '「二氧化碳与水反应」的基本反应类型是？', options: ['化合反应', '复分解反应', '置换反应', '分解反应'], answer: 0, explanation: '二氧化碳与水反应：CO2 + H2O → H2CO3。符合化合反应的特征：多变一。' },
    { content: '反应「铜丝在空气中加热」属于哪种基本反应类型？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 3, explanation: '铜丝在空气中加热：2Cu + O2 →[Δ] 2CuO。符合化合反应的特征：多变一。' },
    { content: '从基本反应类型看，「铜丝在空气中加热」属于？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 3, explanation: '铜丝在空气中加热：2Cu + O2 →[Δ] 2CuO。符合化合反应的特征：多变一。' },
    { content: '「铜丝在空气中加热」的基本反应类型是？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 3, explanation: '铜丝在空气中加热：2Cu + O2 →[Δ] 2CuO。符合化合反应的特征：多变一。' },
    { content: '反应「加热高锰酸钾制氧气」属于哪种基本反应类型？', options: ['分解反应', '化合反应', '置换反应', '复分解反应'], answer: 0, explanation: '加热高锰酸钾制氧气：2KMnO4 →[Δ] K2MnO4 + MnO2 + O2↑。符合分解反应的特征：一变多。' },
    { content: '从基本反应类型看，「加热高锰酸钾制氧气」属于？', options: ['分解反应', '化合反应', '置换反应', '复分解反应'], answer: 0, explanation: '加热高锰酸钾制氧气：2KMnO4 →[Δ] K2MnO4 + MnO2 + O2↑。符合分解反应的特征：一变多。' },
    { content: '「加热高锰酸钾制氧气」的基本反应类型是？', options: ['分解反应', '化合反应', '置换反应', '复分解反应'], answer: 0, explanation: '加热高锰酸钾制氧气：2KMnO4 →[Δ] K2MnO4 + MnO2 + O2↑。符合分解反应的特征：一变多。' },
    { content: '反应「加热氯酸钾（二氧化锰催化）制氧气」属于哪种基本反应类型？', options: ['复分解反应', '分解反应', '置换反应', '化合反应'], answer: 1, explanation: '加热氯酸钾（二氧化锰催化）制氧气：2KClO3 →[MnO₂、Δ] 2KCl + 3O2↑。符合分解反应的特征：一变多。' },
    { content: '从基本反应类型看，「加热氯酸钾（二氧化锰催化）制氧气」属于？', options: ['复分解反应', '分解反应', '置换反应', '化合反应'], answer: 1, explanation: '加热氯酸钾（二氧化锰催化）制氧气：2KClO3 →[MnO₂、Δ] 2KCl + 3O2↑。符合分解反应的特征：一变多。' },
    { content: '「加热氯酸钾（二氧化锰催化）制氧气」的基本反应类型是？', options: ['复分解反应', '分解反应', '置换反应', '化合反应'], answer: 1, explanation: '加热氯酸钾（二氧化锰催化）制氧气：2KClO3 →[MnO₂、Δ] 2KCl + 3O2↑。符合分解反应的特征：一变多。' },
    { content: '反应「过氧化氢在二氧化锰催化下分解」属于哪种基本反应类型？', options: ['化合反应', '置换反应', '分解反应', '复分解反应'], answer: 2, explanation: '过氧化氢在二氧化锰催化下分解：2H2O2 →[MnO₂] 2H2O + O2↑。符合分解反应的特征：一变多。' },
    { content: '从基本反应类型看，「过氧化氢在二氧化锰催化下分解」属于？', options: ['化合反应', '置换反应', '分解反应', '复分解反应'], answer: 2, explanation: '过氧化氢在二氧化锰催化下分解：2H2O2 →[MnO₂] 2H2O + O2↑。符合分解反应的特征：一变多。' },
    { content: '「过氧化氢在二氧化锰催化下分解」的基本反应类型是？', options: ['化合反应', '置换反应', '分解反应', '复分解反应'], answer: 2, explanation: '过氧化氢在二氧化锰催化下分解：2H2O2 →[MnO₂] 2H2O + O2↑。符合分解反应的特征：一变多。' },
    { content: '反应「电解水」属于哪种基本反应类型？', options: ['置换反应', '复分解反应', '化合反应', '分解反应'], answer: 3, explanation: '电解水：2H2O →[通电] 2H2↑ + O2↑。符合分解反应的特征：一变多。' },
    { content: '从基本反应类型看，「电解水」属于？', options: ['置换反应', '复分解反应', '化合反应', '分解反应'], answer: 3, explanation: '电解水：2H2O →[通电] 2H2↑ + O2↑。符合分解反应的特征：一变多。' },
    { content: '「电解水」的基本反应类型是？', options: ['置换反应', '复分解反应', '化合反应', '分解反应'], answer: 3, explanation: '电解水：2H2O →[通电] 2H2↑ + O2↑。符合分解反应的特征：一变多。' },
    { content: '反应「高温煅烧石灰石」属于哪种基本反应类型？', options: ['分解反应', '化合反应', '复分解反应', '置换反应'], answer: 0, explanation: '高温煅烧石灰石：CaCO3 →[高温] CaO + CO2↑。符合分解反应的特征：一变多。' },
    { content: '从基本反应类型看，「高温煅烧石灰石」属于？', options: ['分解反应', '化合反应', '复分解反应', '置换反应'], answer: 0, explanation: '高温煅烧石灰石：CaCO3 →[高温] CaO + CO2↑。符合分解反应的特征：一变多。' },
    { content: '「高温煅烧石灰石」的基本反应类型是？', options: ['分解反应', '化合反应', '复分解反应', '置换反应'], answer: 0, explanation: '高温煅烧石灰石：CaCO3 →[高温] CaO + CO2↑。符合分解反应的特征：一变多。' },
    { content: '反应「加热氧化汞」属于哪种基本反应类型？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 0, explanation: '加热氧化汞：2HgO →[Δ] 2Hg + O2↑。符合分解反应的特征：一变多。' },
    { content: '从基本反应类型看，「加热氧化汞」属于？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 0, explanation: '加热氧化汞：2HgO →[Δ] 2Hg + O2↑。符合分解反应的特征：一变多。' },
    { content: '「加热氧化汞」的基本反应类型是？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 0, explanation: '加热氧化汞：2HgO →[Δ] 2Hg + O2↑。符合分解反应的特征：一变多。' },
    { content: '反应「铁与硫酸铜溶液反应」属于哪种基本反应类型？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 3, explanation: '铁与硫酸铜溶液反应：Fe + CuSO4 → FeSO4 + Cu。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「铁与硫酸铜溶液反应」属于？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 3, explanation: '铁与硫酸铜溶液反应：Fe + CuSO4 → FeSO4 + Cu。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「铁与硫酸铜溶液反应」的基本反应类型是？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 3, explanation: '铁与硫酸铜溶液反应：Fe + CuSO4 → FeSO4 + Cu。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「锌与稀硫酸反应」属于哪种基本反应类型？', options: ['化合反应', '分解反应', '复分解反应', '置换反应'], answer: 3, explanation: '锌与稀硫酸反应：Zn + H2SO4 → ZnSO4 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「锌与稀硫酸反应」属于？', options: ['化合反应', '分解反应', '复分解反应', '置换反应'], answer: 3, explanation: '锌与稀硫酸反应：Zn + H2SO4 → ZnSO4 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「锌与稀硫酸反应」的基本反应类型是？', options: ['化合反应', '分解反应', '复分解反应', '置换反应'], answer: 3, explanation: '锌与稀硫酸反应：Zn + H2SO4 → ZnSO4 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「镁与稀盐酸反应」属于哪种基本反应类型？', options: ['化合反应', '分解反应', '复分解反应', '置换反应'], answer: 3, explanation: '镁与稀盐酸反应：Mg + 2HCl → MgCl2 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「镁与稀盐酸反应」属于？', options: ['化合反应', '分解反应', '复分解反应', '置换反应'], answer: 3, explanation: '镁与稀盐酸反应：Mg + 2HCl → MgCl2 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「镁与稀盐酸反应」的基本反应类型是？', options: ['化合反应', '分解反应', '复分解反应', '置换反应'], answer: 3, explanation: '镁与稀盐酸反应：Mg + 2HCl → MgCl2 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「铁与稀盐酸反应」属于哪种基本反应类型？', options: ['复分解反应', '置换反应', '化合反应', '分解反应'], answer: 1, explanation: '铁与稀盐酸反应：Fe + 2HCl → FeCl2 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「铁与稀盐酸反应」属于？', options: ['复分解反应', '置换反应', '化合反应', '分解反应'], answer: 1, explanation: '铁与稀盐酸反应：Fe + 2HCl → FeCl2 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「铁与稀盐酸反应」的基本反应类型是？', options: ['复分解反应', '置换反应', '化合反应', '分解反应'], answer: 1, explanation: '铁与稀盐酸反应：Fe + 2HCl → FeCl2 + H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「铝与稀硫酸反应」属于哪种基本反应类型？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 2, explanation: '铝与稀硫酸反应：2Al + 3H2SO4 → Al2(SO4)3 + 3H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「铝与稀硫酸反应」属于？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 2, explanation: '铝与稀硫酸反应：2Al + 3H2SO4 → Al2(SO4)3 + 3H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「铝与稀硫酸反应」的基本反应类型是？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 2, explanation: '铝与稀硫酸反应：2Al + 3H2SO4 → Al2(SO4)3 + 3H2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「木炭还原氧化铜」属于哪种基本反应类型？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 2, explanation: '木炭还原氧化铜：C + 2CuO →[高温] 2Cu + CO2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「木炭还原氧化铜」属于？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 2, explanation: '木炭还原氧化铜：C + 2CuO →[高温] 2Cu + CO2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「木炭还原氧化铜」的基本反应类型是？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 2, explanation: '木炭还原氧化铜：C + 2CuO →[高温] 2Cu + CO2↑。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「氢气还原氧化铜」属于哪种基本反应类型？', options: ['化合反应', '复分解反应', '分解反应', '置换反应'], answer: 3, explanation: '氢气还原氧化铜：H2 + CuO →[Δ] Cu + H2O。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「氢气还原氧化铜」属于？', options: ['化合反应', '复分解反应', '分解反应', '置换反应'], answer: 3, explanation: '氢气还原氧化铜：H2 + CuO →[Δ] Cu + H2O。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「氢气还原氧化铜」的基本反应类型是？', options: ['化合反应', '复分解反应', '分解反应', '置换反应'], answer: 3, explanation: '氢气还原氧化铜：H2 + CuO →[Δ] Cu + H2O。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「铜与硝酸银溶液反应」属于哪种基本反应类型？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 3, explanation: '铜与硝酸银溶液反应：Cu + 2AgNO3 → Cu(NO3)2 + 2Ag。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「铜与硝酸银溶液反应」属于？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 3, explanation: '铜与硝酸银溶液反应：Cu + 2AgNO3 → Cu(NO3)2 + 2Ag。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「铜与硝酸银溶液反应」的基本反应类型是？', options: ['复分解反应', '化合反应', '分解反应', '置换反应'], answer: 3, explanation: '铜与硝酸银溶液反应：Cu + 2AgNO3 → Cu(NO3)2 + 2Ag。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「锌与硫酸铜溶液反应」属于哪种基本反应类型？', options: ['置换反应', '分解反应', '化合反应', '复分解反应'], answer: 0, explanation: '锌与硫酸铜溶液反应：Zn + CuSO4 → ZnSO4 + Cu。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「锌与硫酸铜溶液反应」属于？', options: ['置换反应', '分解反应', '化合反应', '复分解反应'], answer: 0, explanation: '锌与硫酸铜溶液反应：Zn + CuSO4 → ZnSO4 + Cu。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「锌与硫酸铜溶液反应」的基本反应类型是？', options: ['置换反应', '分解反应', '化合反应', '复分解反应'], answer: 0, explanation: '锌与硫酸铜溶液反应：Zn + CuSO4 → ZnSO4 + Cu。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「水蒸气通过灼热的炭层」属于哪种基本反应类型？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 0, explanation: '水蒸气通过灼热的炭层：C + H2O →[高温] CO + H2。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '从基本反应类型看，「水蒸气通过灼热的炭层」属于？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 0, explanation: '水蒸气通过灼热的炭层：C + H2O →[高温] CO + H2。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '「水蒸气通过灼热的炭层」的基本反应类型是？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 0, explanation: '水蒸气通过灼热的炭层：C + H2O →[高温] CO + H2。符合置换反应的特征：单质+化合物→新单质+新化合物。' },
    { content: '反应「氢氧化钠与稀盐酸反应」属于哪种基本反应类型？', options: ['复分解反应', '化合反应', '置换反应', '分解反应'], answer: 0, explanation: '氢氧化钠与稀盐酸反应：NaOH + HCl → NaCl + H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氢氧化钠与稀盐酸反应」属于？', options: ['复分解反应', '化合反应', '置换反应', '分解反应'], answer: 0, explanation: '氢氧化钠与稀盐酸反应：NaOH + HCl → NaCl + H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氢氧化钠与稀盐酸反应」的基本反应类型是？', options: ['复分解反应', '化合反应', '置换反应', '分解反应'], answer: 0, explanation: '氢氧化钠与稀盐酸反应：NaOH + HCl → NaCl + H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「碳酸钙与稀盐酸反应」属于哪种基本反应类型？', options: ['分解反应', '置换反应', '复分解反应', '化合反应'], answer: 2, explanation: '碳酸钙与稀盐酸反应：CaCO3 + 2HCl → CaCl2 + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「碳酸钙与稀盐酸反应」属于？', options: ['分解反应', '置换反应', '复分解反应', '化合反应'], answer: 2, explanation: '碳酸钙与稀盐酸反应：CaCO3 + 2HCl → CaCl2 + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「碳酸钙与稀盐酸反应」的基本反应类型是？', options: ['分解反应', '置换反应', '复分解反应', '化合反应'], answer: 2, explanation: '碳酸钙与稀盐酸反应：CaCO3 + 2HCl → CaCl2 + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「碳酸钠与稀盐酸反应」属于哪种基本反应类型？', options: ['置换反应', '分解反应', '化合反应', '复分解反应'], answer: 3, explanation: '碳酸钠与稀盐酸反应：Na2CO3 + 2HCl → 2NaCl + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「碳酸钠与稀盐酸反应」属于？', options: ['置换反应', '分解反应', '化合反应', '复分解反应'], answer: 3, explanation: '碳酸钠与稀盐酸反应：Na2CO3 + 2HCl → 2NaCl + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「碳酸钠与稀盐酸反应」的基本反应类型是？', options: ['置换反应', '分解反应', '化合反应', '复分解反应'], answer: 3, explanation: '碳酸钠与稀盐酸反应：Na2CO3 + 2HCl → 2NaCl + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「氢氧化钙与碳酸钠溶液反应」属于哪种基本反应类型？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 0, explanation: '氢氧化钙与碳酸钠溶液反应：Ca(OH)2 + Na2CO3 → CaCO3↓ + 2NaOH。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氢氧化钙与碳酸钠溶液反应」属于？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 0, explanation: '氢氧化钙与碳酸钠溶液反应：Ca(OH)2 + Na2CO3 → CaCO3↓ + 2NaOH。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氢氧化钙与碳酸钠溶液反应」的基本反应类型是？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 0, explanation: '氢氧化钙与碳酸钠溶液反应：Ca(OH)2 + Na2CO3 → CaCO3↓ + 2NaOH。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「硝酸银与氯化钠溶液反应」属于哪种基本反应类型？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 3, explanation: '硝酸银与氯化钠溶液反应：AgNO3 + NaCl → AgCl↓ + NaNO3。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「硝酸银与氯化钠溶液反应」属于？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 3, explanation: '硝酸银与氯化钠溶液反应：AgNO3 + NaCl → AgCl↓ + NaNO3。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「硝酸银与氯化钠溶液反应」的基本反应类型是？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 3, explanation: '硝酸银与氯化钠溶液反应：AgNO3 + NaCl → AgCl↓ + NaNO3。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「氯化钡与硫酸钠溶液反应」属于哪种基本反应类型？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 1, explanation: '氯化钡与硫酸钠溶液反应：BaCl2 + Na2SO4 → BaSO4↓ + 2NaCl。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氯化钡与硫酸钠溶液反应」属于？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 1, explanation: '氯化钡与硫酸钠溶液反应：BaCl2 + Na2SO4 → BaSO4↓ + 2NaCl。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氯化钡与硫酸钠溶液反应」的基本反应类型是？', options: ['分解反应', '复分解反应', '化合反应', '置换反应'], answer: 1, explanation: '氯化钡与硫酸钠溶液反应：BaCl2 + Na2SO4 → BaSO4↓ + 2NaCl。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「氢氧化钠与硫酸铜溶液反应」属于哪种基本反应类型？', options: ['置换反应', '化合反应', '分解反应', '复分解反应'], answer: 3, explanation: '氢氧化钠与硫酸铜溶液反应：2NaOH + CuSO4 → Cu(OH)2↓ + Na2SO4。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氢氧化钠与硫酸铜溶液反应」属于？', options: ['置换反应', '化合反应', '分解反应', '复分解反应'], answer: 3, explanation: '氢氧化钠与硫酸铜溶液反应：2NaOH + CuSO4 → Cu(OH)2↓ + Na2SO4。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氢氧化钠与硫酸铜溶液反应」的基本反应类型是？', options: ['置换反应', '化合反应', '分解反应', '复分解反应'], answer: 3, explanation: '氢氧化钠与硫酸铜溶液反应：2NaOH + CuSO4 → Cu(OH)2↓ + Na2SO4。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「熟石灰与稀盐酸反应」属于哪种基本反应类型？', options: ['分解反应', '置换反应', '化合反应', '复分解反应'], answer: 3, explanation: '熟石灰与稀盐酸反应：Ca(OH)2 + 2HCl → CaCl2 + 2H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「熟石灰与稀盐酸反应」属于？', options: ['分解反应', '置换反应', '化合反应', '复分解反应'], answer: 3, explanation: '熟石灰与稀盐酸反应：Ca(OH)2 + 2HCl → CaCl2 + 2H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「熟石灰与稀盐酸反应」的基本反应类型是？', options: ['分解反应', '置换反应', '化合反应', '复分解反应'], answer: 3, explanation: '熟石灰与稀盐酸反应：Ca(OH)2 + 2HCl → CaCl2 + 2H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「碳酸钾与稀盐酸反应」属于哪种基本反应类型？', options: ['分解反应', '复分解反应', '置换反应', '化合反应'], answer: 1, explanation: '碳酸钾与稀盐酸反应：K2CO3 + 2HCl → 2KCl + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「碳酸钾与稀盐酸反应」属于？', options: ['分解反应', '复分解反应', '置换反应', '化合反应'], answer: 1, explanation: '碳酸钾与稀盐酸反应：K2CO3 + 2HCl → 2KCl + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「碳酸钾与稀盐酸反应」的基本反应类型是？', options: ['分解反应', '复分解反应', '置换反应', '化合反应'], answer: 1, explanation: '碳酸钾与稀盐酸反应：K2CO3 + 2HCl → 2KCl + H2O + CO2↑。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「氧化铁与稀盐酸反应」属于哪种基本反应类型？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 0, explanation: '氧化铁与稀盐酸反应：Fe2O3 + 6HCl → 2FeCl3 + 3H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氧化铁与稀盐酸反应」属于？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 0, explanation: '氧化铁与稀盐酸反应：Fe2O3 + 6HCl → 2FeCl3 + 3H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氧化铁与稀盐酸反应」的基本反应类型是？', options: ['复分解反应', '置换反应', '分解反应', '化合反应'], answer: 0, explanation: '氧化铁与稀盐酸反应：Fe2O3 + 6HCl → 2FeCl3 + 3H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「铁锈与稀盐酸反应」属于哪种基本反应类型？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 1, explanation: '铁锈与稀盐酸反应：Fe2O3 + 6HCl → 2FeCl3 + 3H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「铁锈与稀盐酸反应」属于？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 1, explanation: '铁锈与稀盐酸反应：Fe2O3 + 6HCl → 2FeCl3 + 3H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「铁锈与稀盐酸反应」的基本反应类型是？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 1, explanation: '铁锈与稀盐酸反应：Fe2O3 + 6HCl → 2FeCl3 + 3H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「氧化铜与稀硫酸反应」属于哪种基本反应类型？', options: ['复分解反应', '分解反应', '化合反应', '置换反应'], answer: 0, explanation: '氧化铜与稀硫酸反应：CuO + H2SO4 → CuSO4 + H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氧化铜与稀硫酸反应」属于？', options: ['复分解反应', '分解反应', '化合反应', '置换反应'], answer: 0, explanation: '氧化铜与稀硫酸反应：CuO + H2SO4 → CuSO4 + H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氧化铜与稀硫酸反应」的基本反应类型是？', options: ['复分解反应', '分解反应', '化合反应', '置换反应'], answer: 0, explanation: '氧化铜与稀硫酸反应：CuO + H2SO4 → CuSO4 + H2O。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「氯化铁与氢氧化钠溶液反应」属于哪种基本反应类型？', options: ['置换反应', '复分解反应', '化合反应', '分解反应'], answer: 1, explanation: '氯化铁与氢氧化钠溶液反应：FeCl3 + 3NaOH → Fe(OH)3↓ + 3NaCl。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '从基本反应类型看，「氯化铁与氢氧化钠溶液反应」属于？', options: ['置换反应', '复分解反应', '化合反应', '分解反应'], answer: 1, explanation: '氯化铁与氢氧化钠溶液反应：FeCl3 + 3NaOH → Fe(OH)3↓ + 3NaCl。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '「氯化铁与氢氧化钠溶液反应」的基本反应类型是？', options: ['置换反应', '复分解反应', '化合反应', '分解反应'], answer: 1, explanation: '氯化铁与氢氧化钠溶液反应：FeCl3 + 3NaOH → Fe(OH)3↓ + 3NaCl。符合复分解反应的特征：两种化合物互相交换成分。' },
    { content: '反应「一氧化碳还原氧化铁」属于哪种基本反应类型？', options: ['化合反应', '置换反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '一氧化碳还原氧化铁：Fe2O3 + 3CO →[高温] 2Fe + 3CO2。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '从基本反应类型看，「一氧化碳还原氧化铁」属于？', options: ['化合反应', '置换反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '一氧化碳还原氧化铁：Fe2O3 + 3CO →[高温] 2Fe + 3CO2。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '「一氧化碳还原氧化铁」的基本反应类型是？', options: ['化合反应', '置换反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '一氧化碳还原氧化铁：Fe2O3 + 3CO →[高温] 2Fe + 3CO2。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '反应「一氧化碳还原氧化铜」属于哪种基本反应类型？', options: ['不属于四种基本反应类型', '置换反应', '化合反应', '分解反应'], answer: 0, explanation: '一氧化碳还原氧化铜：CO + CuO →[Δ] Cu + CO2。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '从基本反应类型看，「一氧化碳还原氧化铜」属于？', options: ['不属于四种基本反应类型', '置换反应', '化合反应', '分解反应'], answer: 0, explanation: '一氧化碳还原氧化铜：CO + CuO →[Δ] Cu + CO2。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '「一氧化碳还原氧化铜」的基本反应类型是？', options: ['不属于四种基本反应类型', '置换反应', '化合反应', '分解反应'], answer: 0, explanation: '一氧化碳还原氧化铜：CO + CuO →[Δ] Cu + CO2。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '反应「甲烷在空气中燃烧」属于哪种基本反应类型？', options: ['置换反应', '化合反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '甲烷在空气中燃烧：CH4 + 2O2 →[点燃] CO2 + 2H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '从基本反应类型看，「甲烷在空气中燃烧」属于？', options: ['置换反应', '化合反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '甲烷在空气中燃烧：CH4 + 2O2 →[点燃] CO2 + 2H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '「甲烷在空气中燃烧」的基本反应类型是？', options: ['置换反应', '化合反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '甲烷在空气中燃烧：CH4 + 2O2 →[点燃] CO2 + 2H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '反应「酒精在空气中燃烧」属于哪种基本反应类型？', options: ['分解反应', '置换反应', '化合反应', '不属于四种基本反应类型'], answer: 3, explanation: '酒精在空气中燃烧：C2H5OH + 3O2 →[点燃] 2CO2 + 3H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '从基本反应类型看，「酒精在空气中燃烧」属于？', options: ['分解反应', '置换反应', '化合反应', '不属于四种基本反应类型'], answer: 3, explanation: '酒精在空气中燃烧：C2H5OH + 3O2 →[点燃] 2CO2 + 3H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '「酒精在空气中燃烧」的基本反应类型是？', options: ['分解反应', '置换反应', '化合反应', '不属于四种基本反应类型'], answer: 3, explanation: '酒精在空气中燃烧：C2H5OH + 3O2 →[点燃] 2CO2 + 3H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '反应「蜡烛在空气中燃烧」属于哪种基本反应类型？', options: ['不属于四种基本反应类型', '分解反应', '置换反应', '复分解反应'], answer: 0, explanation: '蜡烛在空气中燃烧：石蜡 + O2 →[点燃] CO2 + H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '从基本反应类型看，「蜡烛在空气中燃烧」属于？', options: ['不属于四种基本反应类型', '分解反应', '置换反应', '复分解反应'], answer: 0, explanation: '蜡烛在空气中燃烧：石蜡 + O2 →[点燃] CO2 + H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '「蜡烛在空气中燃烧」的基本反应类型是？', options: ['不属于四种基本反应类型', '分解反应', '置换反应', '复分解反应'], answer: 0, explanation: '蜡烛在空气中燃烧：石蜡 + O2 →[点燃] CO2 + H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '反应「二氧化碳通入澄清石灰水」属于哪种基本反应类型？', options: ['分解反应', '置换反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '二氧化碳通入澄清石灰水：CO2 + Ca(OH)2 → CaCO3↓ + H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '从基本反应类型看，「二氧化碳通入澄清石灰水」属于？', options: ['分解反应', '置换反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '二氧化碳通入澄清石灰水：CO2 + Ca(OH)2 → CaCO3↓ + H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '「二氧化碳通入澄清石灰水」的基本反应类型是？', options: ['分解反应', '置换反应', '复分解反应', '不属于四种基本反应类型'], answer: 3, explanation: '二氧化碳通入澄清石灰水：CO2 + Ca(OH)2 → CaCO3↓ + H2O。该反应不属于化合、分解、置换、复分解四种基本类型。' },
    { content: '下列反应中不属于化合反应的是？', options: ['红磷在氧气中燃烧', '镁条在氧气中燃烧', '氯化铁与氢氧化钠溶液反应', '木炭在氧气中充分燃烧'], answer: 2, explanation: '「氯化铁与氢氧化钠溶液反应」不属于化合反应。' },
    { content: '下列反应属于分解反应的是？', options: ['锌与稀硫酸反应', '铁丝在氧气中燃烧', '一氧化碳还原氧化铜', '高温煅烧石灰石'], answer: 3, explanation: '「高温煅烧石灰石」是分解反应。' },
    { content: '下列反应中不属于分解反应的是？', options: ['木炭在氧气中充分燃烧', '电解水', '加热氧化汞', '高温煅烧石灰石'], answer: 0, explanation: '「木炭在氧气中充分燃烧」不属于分解反应。' },
    { content: '下列反应中不属于置换反应的是？', options: ['木炭还原氧化铜', '铁与稀盐酸反应', '水蒸气通过灼热的炭层', '铁锈与稀盐酸反应'], answer: 3, explanation: '「铁锈与稀盐酸反应」不属于置换反应。' },
    { content: '下列反应属于复分解反应的是？', options: ['铁与稀盐酸反应', '氧化铜与稀硫酸反应', '铜与硝酸银溶液反应', '加热氯酸钾（二氧化锰催化）制氧气'], answer: 1, explanation: '「氧化铜与稀硫酸反应」是复分解反应。' },
    { content: '下列反应中不属于复分解反应的是？', options: ['氢氧化钠与硫酸铜溶液反应', '碳酸钙与稀盐酸反应', '甲烷在空气中燃烧', '氢氧化钙与碳酸钠溶液反应'], answer: 2, explanation: '「甲烷在空气中燃烧」不属于复分解反应。' },
    { content: '电解水的产物是？', options: ['氢气和臭氧', '氢气和氧气', '氢气和氮气', '氧气和二氧化碳'], answer: 1, explanation: '水在通电条件下分解为氢气和氧气（体积比 2∶1）。' },
    { content: '加热高锰酸钾的产物是？', options: ['锰和氧气', '氯酸钾和氧气', '二氧化锰和氯气', '锰酸钾、二氧化锰和氧气'], answer: 3, explanation: '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑，三种产物。' },
    { content: '氯酸钾在二氧化锰催化下加热分解的产物是？', options: ['氯化钠和氧气', '氯化钾和氢气', '氯化钾和氧气', '氯气和氧气'], answer: 2, explanation: '2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑。' },
    { content: '过氧化氢分解的产物是？', options: ['水和氧气', '臭氧和水', '过氧化钠和水', '氢气和氧气'], answer: 0, explanation: '2H₂O₂ →MnO₂ 2H₂O + O₂↑。' },
    { content: '高温煅烧石灰石的产物是？', options: ['碳酸氢钙和二氧化碳', '生石灰和二氧化碳', '熟石灰和二氧化碳', '生石灰和氧气'], answer: 1, explanation: 'CaCO₃ →高温 CaO + CO₂↑，工业制生石灰的方法。' },
    { content: '铁与稀盐酸反应的产物是？', options: ['氯化铁和水', '氯化亚铁和氧气', '氯化亚铁和氢气', '氯化铁和氢气'], answer: 2, explanation: '铁与稀酸反应生成 +2 价亚铁盐（Fe + 2HCl → FeCl₂ + H₂↑）。' },
    { content: '锌与稀硫酸反应的产物是？', options: ['硫酸铁和氢气', '氧化锌和氢气', '硫酸锌和氢气', '硫酸锌和氧气'], answer: 2, explanation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑，实验室制氢气的方法。' },
    { content: '铝与稀硫酸反应的产物是？', options: ['硫酸亚铝和氢气', '氧化铝和氢气', '硫酸铝和氢气', '硫酸铝和氧气'], answer: 2, explanation: '2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂↑。' },
    { content: '铁与硫酸铜溶液反应的产物是？', options: ['硫酸铜和铁', '硫酸亚铁和铜', '氢氧化铁和铜', '硫酸铁和铜'], answer: 1, explanation: 'Fe + CuSO₄ → FeSO₄ + Cu，「曾青得铁则化为铜」的湿法炼铜。' },
    { content: '铜片放入稀盐酸中的现象是？', options: ['产生大量气泡', '铜片溶解生成蓝色溶液', '不反应，无明显现象', '生成红色固体'], answer: 2, explanation: '铜的活动性排在氢之后，不能置换出酸中的氢。' },
    { content: '一氧化碳还原氧化铁的产物是？', options: ['碳和铁', '铁和二氧化碳', '铁和一氧化碳', '氧化铁和二氧化碳'], answer: 1, explanation: '工业高炉炼铁：Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。' },
    { content: '二氧化碳通入澄清石灰水的产物是？', options: ['碳酸钙和水', '碳酸氢钙和水', '碳酸钙和氢气', '氧化钙和水'], answer: 0, explanation: 'CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O，石灰水变浑浊。' },
    { content: '氧化钙与水反应的产物是？', options: ['氢氧化钠', '氧化氢', '碳酸钙', '氢氧化钙'], answer: 3, explanation: 'CaO + H₂O → Ca(OH)₂，放出大量热。' },
    { content: '氢氧化钠与稀盐酸反应的产物是？', options: ['次氯酸钠和水', '氯气和氢气', '氯化钠和氢气', '氯化钠和水'], answer: 3, explanation: '酸碱中和：NaOH + HCl → NaCl + H₂O。' },
    { content: '碳酸钠与稀盐酸反应的产物是？', options: ['氯化钠、水和二氧化碳', '氯化钠和碳酸', '氢氧化钠和二氧化碳', '碳酸钙和氯化钠'], answer: 0, explanation: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑。' },
    { content: '硝酸银与氯化钠溶液反应的产物是？', options: ['氢氧化银和硝酸钠', '氯化银和硝酸钠', '氯化钠和硝酸银', '氯化银和硝酸'], answer: 1, explanation: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃，生成不溶于稀硝酸的白色沉淀，用于检验氯离子。' },
    { content: '氯化钡与硫酸钠溶液反应的产物是？', options: ['硫酸钡和氯酸钠', '氢氧化钡和氯化钠', '硫酸钡和氯化钠', '硫酸和氯化钡'], answer: 2, explanation: 'BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl，生成不溶于稀硝酸的白色沉淀。' },
    { content: '铁锈（主要成分氧化铁）与稀盐酸反应的产物是？', options: ['氯化亚铁和水', '氧化铁和氢气', '氯化铁和氢气', '氯化铁和水'], answer: 3, explanation: 'Fe₂O₃ + 6HCl → 2FeCl₃ + 3H₂O，铁显 +3 价，溶液呈黄色。' },
    { content: '氧化铜与稀硫酸反应的产物是？', options: ['氢氧化铜和水', '铜和硫酸锌', '硫酸铜和水', '硫酸亚铜和水'], answer: 2, explanation: 'CuO + H₂SO₄ → CuSO₄ + H₂O，黑色固体溶解，溶液变蓝。' },
    { content: '氢氧化钙与碳酸钠溶液反应的产物是？', options: ['碳酸氢钙和氢氧化钠', '碳酸钙和氢氧化钠', '氧化钙和碳酸氢钠', '碳酸钠和氢氧化钙'], answer: 1, explanation: 'Ca(OH)₂ + Na₂CO₃ → CaCO₃↓ + 2NaOH，可用于制取烧碱。' },
    { content: '铜丝在空气中加热的产物是？', options: ['氧化亚铜和氧气', '氧化铜', '碱式碳酸铜', '氢氧化铜'], answer: 1, explanation: '2Cu + O₂ →Δ 2CuO，红色铜丝表面变黑。' },
    { content: '碳酸氢钠与稀盐酸反应的产物是？', options: ['氯化钠、水和二氧化碳', '氯化钠和碳酸氢钙', '氢氧化钠和二氧化碳', '碳酸钠和氯化氢'], answer: 0, explanation: 'NaHCO₃ + HCl → NaCl + H₂O + CO₂↑，是泡沫灭火器的反应原理之一。' },
    { content: '镁条在空气中燃烧的现象是？', options: ['剧烈燃烧，发出耀眼的白光，放出大量热', '产生大量白烟，火焰暗红', '火星四射，生成黑色固体', '发出明亮的蓝紫色火焰'], answer: 0, explanation: '镁燃烧发出耀眼白光，生成白色氧化镁，可用于制作照明弹。' },
    { content: '铁丝在氧气中燃烧的现象是？', options: ['产生大量白雾', '剧烈燃烧，火星四射，生成黑色固体', '发出耀眼的白光', '发出明亮的蓝紫色火焰'], answer: 1, explanation: '铁在氧气中剧烈燃烧、火星四射，生成黑色 Fe₃O₄；铁在空气中不能燃烧。' },
    { content: '硫在氧气中燃烧的现象是？', options: ['发出淡蓝色火焰，无气味', '火星四射，生成黑色固体', '发出明亮的蓝紫色火焰，生成有刺激性气味的气体', '发出耀眼的白光'], answer: 2, explanation: '硫在空气中燃烧发出淡蓝色火焰，在氧气中燃烧更剧烈，发出明亮的蓝紫色火焰。' },
    { content: '红磷在氧气中燃烧的现象是？', options: ['产生大量白烟', '产生大量白雾', '发出蓝紫色火焰', '火星四射'], answer: 0, explanation: '白烟是五氧化二磷固体小颗粒；白雾是小液滴，二者不能混淆。' },
    { content: '氢气在空气中燃烧的现象是？', options: ['火星四射', '产生淡蓝色火焰', '产生大量黑烟', '产生耀眼白光'], answer: 1, explanation: '氢气在空气中安静燃烧，产生淡蓝色火焰，产物只有水。' },
    { content: '一氧化碳在空气中燃烧的现象是？', options: ['产生耀眼白光', '产生蓝色火焰，放出热量', '火焰呈蓝紫色', '产生大量白烟'], answer: 1, explanation: 'CO 燃烧产生蓝色火焰（2CO + O₂ →点燃 2CO₂），煤炉中蓝色火焰即 CO 燃烧。' },
    { content: '甲烷在空气中燃烧的现象是？', options: ['火星四射，生成黑色固体', '发出耀眼白光', '产生明亮的蓝色火焰', '产生大量白烟'], answer: 2, explanation: 'CH₄ 燃烧产生蓝色火焰，用干冷烧杯罩住火焰内壁出现水珠，加石灰水变浑浊。' },
    { content: '在氧气中剧烈燃烧、火星四射，生成黑色固体的物质是？', options: ['镁条', '铁丝', '红磷', '硫粉'], answer: 1, explanation: '铁丝在氧气中剧烈燃烧、火星四射，生成黑色 Fe₃O₄。' },
    { content: '在氧气中发出耀眼白光、生成白色固体的物质是？', options: ['硫粉', '红磷', '铁丝', '镁条'], answer: 3, explanation: '镁条燃烧发出耀眼白光并生成白色氧化镁；铁丝火星四射、硫是蓝紫色火焰、红磷产生白烟。' },
    { content: '燃烧时产生大量白烟的物质是？', options: ['氢气', '铁丝', '硫粉', '红磷'], answer: 3, explanation: '红磷燃烧生成五氧化二磷固体小颗粒，即白烟。' },
    { content: '燃烧只生成水、被认为是最清洁燃料的气体是？', options: ['一氧化碳', '甲烷', '乙炔', '氢气'], answer: 3, explanation: '氢气燃烧产物只有水，无污染。' },
    { content: '在氧气中燃烧发出明亮蓝紫色火焰的物质是？', options: ['镁条', '铁丝', '红磷', '硫'], answer: 3, explanation: '硫在氧气中燃烧发出明亮的蓝紫色火焰，在空气中为淡蓝色。' },
    { content: '木炭还原氧化铜需要的反应条件是？', options: ['镁条燃烧', '电解水', '铁丝在氧气中燃烧', '高温'], answer: 3, explanation: 'C + 2CuO →高温 2Cu + CO₂↑，木炭还原金属氧化物需要高温。' },
    { content: '氢气还原氧化铜需要的反应条件是？', options: ['二氧化碳与水反应', '生石灰与水反应', '锌与稀硫酸反应', '加热'], answer: 3, explanation: 'H₂ + CuO →Δ Cu + H₂O，需加热条件。' },
    { content: '一氧化碳还原氧化铁需要的反应条件是？', options: ['二氧化碳与水反应', '高温', '铝与稀硫酸反应', '铁与硫酸铜溶液反应'], answer: 1, explanation: '高炉炼铁反应 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂ 在高温下进行。' },
    { content: '高温煅烧石灰石需要的反应条件是？', options: ['木炭在氧气中燃烧', '高温', '过氧化氢分解', '锌与稀硫酸反应'], answer: 1, explanation: 'CaCO₃ 分解需要高温（CaCO₃ →高温 CaO + CO₂↑）。' },
    { content: '电解水需要的反应条件是？', options: ['通电', '木炭还原氧化铜', '加热氯酸钾', '铁丝在氧气中燃烧'], answer: 0, explanation: '水在通电条件下分解：2H₂O →通电 2H₂↑ + O₂↑。' },
    { content: '过氧化氢分解使用的催化剂是？', options: ['氧化镁', '氧化铁', '二氧化锰', '氧化铜'], answer: 2, explanation: 'MnO₂ 是过氧化氢分解的催化剂，加快产生氧气的速率。' },
    { content: '加热氯酸钾制氧气时常加入少量二氧化锰，其作用是？', options: ['作反应物', '增加氧气产量', '改变化学反应速率（作催化剂）', '干燥氧气'], answer: 2, explanation: 'MnO₂ 作催化剂，改变化学反应速率，本身质量和化学性质不变，不增加产量。' },
    { content: '下列反应中不需要加热就能进行的是？', options: ['过氧化氢在二氧化锰催化下分解', '煅烧石灰石', '木炭还原氧化铜', '加热高锰酸钾制氧气'], answer: 0, explanation: 'H₂O₂ 在 MnO₂ 催化下常温即可分解；其余均需加热或高温。' },
    { content: '镁条燃烧需要的条件是？', options: ['通电', '催化剂', '点燃', '高温'], answer: 2, explanation: '可燃物燃烧需要点燃（温度达到着火点）：2Mg + O₂ →点燃 2MgO。' },
    { content: '实验室用锌与稀硫酸制氢气需要的条件是？', options: ['加热', '通电', '高温', '常温（不加热）'], answer: 3, explanation: '锌与稀硫酸在常温下即可反应放出氢气，装置为固液常温型。' },
    { content: '「实验室用灯帽盖灭酒精灯」采用的灭火原理是？', options: ['用水把火冲散', '降低温度到可燃物着火点以下', '隔绝氧气（助燃物）', '降低可燃物的着火点'], answer: 2, explanation: '灯帽盖住火焰隔绝空气，火焰缺氧熄灭。' },
    { content: '「森林火灾时开辟隔离带」采用的灭火原理是？', options: ['用水把火冲散', '降低温度到可燃物着火点以下', '清除（隔离）可燃物', '隔绝氧气（助燃物）'], answer: 2, explanation: '移除可燃物使火势无法蔓延。' },
    { content: '「炒菜时油锅着火立即盖上锅盖」采用的灭火原理是？', options: ['用水把火冲散', '隔绝氧气（助燃物）', '降低可燃物的着火点', '清除（隔离）可燃物'], answer: 1, explanation: '锅盖隔绝空气使油火缺氧熄灭，不能用水浇（油会溅出扩大火势）。' },
    { content: '「消防员用水枪喷水灭火」采用的灭火原理是？', options: ['用水把火冲散', '清除（隔离）可燃物', '隔绝氧气（助燃物）', '降低温度到可燃物着火点以下'], answer: 3, explanation: '水蒸发吸热降温；注意着火点是物质属性，不能被降低。' },
    { content: '「关闭燃气灶阀门使火焰熄灭」采用的灭火原理是？', options: ['隔绝氧气（助燃物）', '清除（隔离）可燃物', '降低可燃物的着火点', '用水把火冲散'], answer: 1, explanation: '切断燃气供应，移除可燃物。' },
    { content: '「用沙土盖灭洒在地上的少量油火」采用的灭火原理是？', options: ['隔绝氧气（助燃物）', '降低温度到可燃物着火点以下', '降低可燃物的着火点', '清除（隔离）可燃物'], answer: 0, explanation: '沙土覆盖隔绝空气。' },
    { content: '「堆放杂物的仓库着火，先把周边杂物搬走」采用的灭火原理是？', options: ['用水把火冲散', '降低温度到可燃物着火点以下', '清除（隔离）可燃物', '隔绝氧气（助燃物）'], answer: 2, explanation: '移走周围可燃物阻止火势蔓延。' },
    { content: '「灼热的煤粉堆放时洒水降温存放」采用的灭火原理是？', options: ['清除（隔离）可燃物', '隔绝氧气（助燃物）', '降低温度到可燃物着火点以下', '降低可燃物的着火点'], answer: 2, explanation: '煤炭堆放散热不良易自燃，洒水降温可防止缓慢氧化积热引发自燃。' },
    { content: '燃烧需要的三个条件是？', options: ['可燃物、与氧气接触、温度达到着火点', '光照、可燃物、风', '可燃物、催化剂、灯光', '氧气、氮气、可燃物'], answer: 0, explanation: '三个条件缺一不可：可燃物、助燃剂（氧气）、温度达到着火点。' },
    { content: '下列关于燃烧的说法正确的是？', options: ['燃烧一定有火焰', '燃烧一定需要点燃才能发生', '燃烧一定有氧气参加，无例外', '燃烧是发光、放热的剧烈氧化反应'], answer: 3, explanation: '燃烧是发光放热的剧烈氧化反应；有的燃烧可自燃发生（如白磷自燃）。' },
    { content: '白磷着火点只有 40 ℃，往盛有 80 ℃ 热水的白磷表面通入氧气，白磷会？', options: ['不燃烧，因为水没有着火点', '燃烧起来', '先熔化后消失，不燃烧', '爆炸，无法控制'], answer: 1, explanation: '温度已达着火点，再与氧气接触，满足燃烧条件，白磷会在水下燃烧。' },
    { content: '铜片上的白磷燃烧而红磷不燃烧，说明？', options: ['红磷与氧气不接触', '白磷的着火点比红磷低', '红磷不能燃烧', '白磷比红磷轻'], answer: 1, explanation: '同温度下白磷达到着火点而红磷没有，说明白磷着火点（约 40 ℃）远低于红磷（约 240 ℃）。' },
    { content: '下列属于缓慢氧化的是？', options: ['铁丝在氧气中燃烧', '动植物的呼吸作用', '瓦斯爆炸', '木炭燃烧'], answer: 1, explanation: '缓慢氧化进行得很缓慢、不发光：呼吸作用、食物腐烂、酿酒、生锈等都属于缓慢氧化。' },
    { content: '自燃（如堆积的油布自燃）的原因是？', options: ['空气湿度太小', '缓慢氧化积累的热量使温度达到着火点', '太阳照射', '物质本身温度很高'], answer: 1, explanation: '缓慢氧化放热且散热不畅，热量积累到着火点即自燃。' },
    { content: '缓慢氧化与燃烧的共同点是？', options: ['都是氧化反应，都放出热量', '都剧烈', '都不放热', '都发光'], answer: 0, explanation: '二者本质都是氧化反应并放热，区别在于反应剧烈程度与是否发光。' },
    { content: '关于催化剂的说法正确的是？', options: ['催化剂能改变化学反应速率，自身质量和化学性质在反应前后不变', '催化剂一定加快反应速率', '加了催化剂反应一定更彻底', '催化剂的质量和化学性质都会改变'], answer: 0, explanation: '催化剂「一变两不变」：改变速率（可加快或减慢），质量和化学性质不变。' },
    { content: '在过氧化氢分解制氧气中，二氧化锰是？', options: ['反应物', '生成物', '催化剂', '干燥剂'], answer: 2, explanation: 'MnO₂ 起催化作用，反应前后质量和化学性质不变。' },
    { content: '加入催化剂后，生成物的质量会？', options: ['增加', '减少', '先增后减', '不变'], answer: 3, explanation: '催化剂只改速率不改产量，生成物质量由反应物质量决定。' },
    { content: '下列关于爆炸的说法正确的是？', options: ['只要点燃就一定爆炸', '爆炸都是化学变化', '爆炸只发生在密闭容器中', '可燃性气体与空气混合达到爆炸极限，遇明火可能爆炸'], answer: 3, explanation: '加油站、面粉厂严禁烟火，就是为了防止可燃物达到爆炸极限遇火爆炸。' },
    { content: '加油站必须张贴「严禁烟火」标志，是因为？', options: ['防止汽油被点燃浪费', '防止汽油蒸气与空气混合遇明火发生爆炸', '防止静电使机器损坏', '防止污染环境'], answer: 1, explanation: '汽油蒸气与空气混合达到爆炸极限，遇明火会剧烈爆炸。' },
    { content: '下列措施中，能使燃烧停止的是？', options: ['降低氧气的浓度到燃烧仍可进行的水平', '增加氧气供应', '移走可燃物', '提高环境温度'], answer: 2, explanation: '破坏燃烧三条件之一即可灭火；移走可燃物、隔绝氧气、降温到着火点以下都能灭火。' },
    { content: '下列金属中活动性最强的是？', options: ['钾', '钠', '钙', '镁'], answer: 0, explanation: '金属活动性顺序：钾钙钠镁铝、锌铁锡铅（氢）、铜汞银铂金，钾排在最前。' },
    { content: '下列金属能与稀盐酸反应放出氢气的是？', options: ['银', '铜', '金', '锌'], answer: 3, explanation: '锌排在氢之前，能置换酸中的氢；氢后金属不能。' },
    { content: '下列金属不能与稀硫酸反应放出氢气的是？', options: ['铜', '锌', '铁', '镁'], answer: 0, explanation: '铜排在氢之后，不能置换酸中的氢。' },
    { content: '把铁放入硫酸铜溶液中，能否发生置换反应？', options: ['能发生分解反应', '能发生化合反应', '能发生置换反应', '能发生复分解反应'], answer: 2, explanation: '铁与硫酸铜溶液：铁比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把铜放入硫酸亚铁溶液中，能否发生置换反应？', options: ['能发生分解反应', '不能发生反应', '能发生复分解反应', '能发生化合反应'], answer: 1, explanation: '铜与硫酸亚铁溶液：铜不如盐中金属活泼，不能置换。' },
    { content: '把铜放入硝酸银溶液中，能否发生置换反应？', options: ['不能发生反应', '能发生化合反应', '能发生分解反应', '能发生置换反应'], answer: 3, explanation: '铜与硝酸银溶液：铜比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把银放入硫酸铜溶液中，能否发生置换反应？', options: ['不能发生反应', '能发生复分解反应', '能发生分解反应', '能发生化合反应'], answer: 0, explanation: '银与硫酸铜溶液：银不如盐中金属活泼，不能置换。' },
    { content: '把锌放入硫酸铜溶液中，能否发生置换反应？', options: ['能发生复分解反应', '不能发生反应', '能发生置换反应', '能发生分解反应'], answer: 2, explanation: '锌与硫酸铜溶液：锌比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把铜放入硫酸锌溶液中，能否发生置换反应？', options: ['能发生化合反应', '能发生分解反应', '不能发生反应', '能发生复分解反应'], answer: 2, explanation: '铜与硫酸锌溶液：铜不如盐中金属活泼，不能置换。' },
    { content: '把镁放入硫酸锌溶液中，能否发生置换反应？', options: ['能发生置换反应', '能发生复分解反应', '能发生化合反应', '能发生分解反应'], answer: 0, explanation: '镁与硫酸锌溶液：镁比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把铁放入硫酸锌溶液中，能否发生置换反应？', options: ['不能发生反应', '能发生分解反应', '能发生复分解反应', '能发生化合反应'], answer: 0, explanation: '铁与硫酸锌溶液：铁不如盐中金属活泼，不能置换。' },
    { content: '把铝放入硫酸铜溶液中，能否发生置换反应？', options: ['能发生复分解反应', '不能发生反应', '能发生置换反应', '能发生分解反应'], answer: 2, explanation: '铝与硫酸铜溶液：铝比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把铜放入硫酸铝溶液中，能否发生置换反应？', options: ['不能发生反应', '能发生化合反应', '能发生复分解反应', '能发生分解反应'], answer: 0, explanation: '铜与硫酸铝溶液：铜不如盐中金属活泼，不能置换。' },
    { content: '把锌放入硫酸亚铁溶液中，能否发生置换反应？', options: ['能发生置换反应', '不能发生反应', '能发生复分解反应', '能发生化合反应'], answer: 0, explanation: '锌与硫酸亚铁溶液：锌比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把铁放入硫酸镁溶液中，能否发生置换反应？', options: ['能发生复分解反应', '能发生化合反应', '能发生分解反应', '不能发生反应'], answer: 3, explanation: '铁与硫酸镁溶液：铁不如盐中金属活泼，不能置换。' },
    { content: '把铝放入硫酸锌溶液中，能否发生置换反应？', options: ['能发生化合反应', '能发生分解反应', '能发生置换反应', '能发生复分解反应'], answer: 2, explanation: '铝与硫酸锌溶液：铝比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把锌放入硝酸银溶液中，能否发生置换反应？', options: ['能发生复分解反应', '能发生置换反应', '能发生分解反应', '能发生化合反应'], answer: 1, explanation: '锌与硝酸银溶液：锌比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '把铜放入稀盐酸中，能否发生置换反应？', options: ['不能发生反应', '能发生化合反应', '能发生复分解反应', '能发生分解反应'], answer: 0, explanation: '铜与稀盐酸：铜不如盐中金属活泼，不能置换。' },
    { content: '把铁放入稀盐酸中，能否发生置换反应？', options: ['能发生分解反应', '能发生置换反应', '能发生化合反应', '能发生复分解反应'], answer: 1, explanation: '铁与稀盐酸：铁比盐中金属活泼，能置换（能发生置换反应）。' },
    { content: '金属活动性顺序中，位于氢之后的金属是？', options: ['铝', '铜', '钾', '铁'], answer: 1, explanation: '铜排在氢（H）之后，不能置换稀酸中的氢。' },
    { content: '电解水时，与电源正极相连的试管内产生的气体是？', options: ['氧气', '二氧化碳', '氢气', '氮气'], answer: 0, explanation: '「正氧负氢」：正极产生氧气，负极产生氢气，体积比约 1∶2。' },
    { content: '电解水时，氢气与氧气的体积比约为？', options: ['2∶8', '2∶1', '1∶8', '1∶2'], answer: 1, explanation: '负极氢气多、正极氧气少，体积比 V(H₂)∶V(O₂) ≈ 2∶1。' },
    { content: '电解水时，氢气与氧气的质量比约为？', options: ['1∶8', '8∶1', '2∶1', '1∶2'], answer: 0, explanation: '由方程式计算：4 份质量的氢气与 32 份质量的氧气，即 1∶8。' },
    { content: '电解水实验证明了？', options: ['水中溶解着氢气和氧气', '水由氢元素和氧元素组成', '水由氢气和氧气组成', '水分子中含有氢气和氧气'], answer: 1, explanation: '化学变化中元素不变：生成氢气和氧气，说明水由氢、氧两种元素组成。' },
  ],
  'reaction_canyon:3': [
    { content: '将铁钉放入硫酸铜溶液，充分反应后溶液质量会？', options: ['增大', '减小', '不变', '无法判断'], answer: 1, explanation: '每 56 份铁进入溶液，置换出 64 份铜析出，溶液质量减少。' },
    { content: '下列反应能发生且产物正确的是？', options: ['Cu + 2HCl = CuCl₂ + H₂↑', 'Fe + 2AgNO₃ = Fe(NO₃)₂ + 2Ag', 'Ag + CuSO₄ = Ag₂SO₄ + Cu', 'Zn + 2NaOH = Zn(OH)₂ + H₂↑'], answer: 1, explanation: '铁的活动性强于银，可置换出银；铜、银在氢之后不能与稀盐酸反应置换氢。' },
    { content: '中和反应一定生成？', options: ['盐和水', '气体和沉淀', '单质和化合物', '只有盐'], answer: 0, explanation: '酸与碱作用生成盐和水的反应叫中和反应。' },
    { content: '在反应 A + 2B = 2C 中，若 8 g A 与足量 B 恰好反应生成 20 g C，则参加反应的 B 质量为？', options: ['4 g', '8 g', '12 g', '28 g'], answer: 2, explanation: '由质量守恒：m(B) = 20 - 8 = 12 g。' },
    { content: '下列过程中，物质被氧化的是？', options: ['CuO → Cu（失去氧）', 'Fe → Fe₂O₃（得到氧）', 'CO₂ → CO（失去氧）', 'H₂O → H₂（失去氧）'], answer: 1, explanation: '物质得到氧或失去电子的过程是氧化；铁得到氧变成氧化铁被氧化。' },
    { content: '质量守恒定律的微观解释是？', options: ['原子种类、数目、质量都不变', '分子不可再分', '原子可以湮灭', '电子发生转移'], answer: 0, explanation: '化学变化中原子重组但种类、数目、质量均不变，故总质量守恒。' },
    { content: '置换反应的通式是？', options: ['A + BC → AC + B', 'A + B → AB', 'AB → A + B', 'AB + CD → AD + CB'], answer: 0, explanation: '置换反应是单质与化合物反应生成另一种单质与另一种化合物。' },
    { content: 'CO 还原氧化铁的化学方程式中，氧化剂是？', options: ['Fe2O3', 'CO', 'Fe', 'CO2'], answer: 0, explanation: 'Fe2O3 提供氧被还原，作氧化剂；CO 作还原剂。' },
    { content: '下列关于燃烧与缓慢氧化的说法正确的是？', options: ['都是氧化反应', '燃烧不需要氧气', '缓慢氧化一定发光', '燃烧一定是化合反应'], answer: 0, explanation: '燃烧和缓慢氧化都是与氧的反应，本质相同、剧烈程度不同。' },
    { content: '金属活动性顺序中，最不活泼的是？', options: ['金', '钾', '锌', '铜'], answer: 0, explanation: '活动性顺序：钾 > 锌 > 铜 > 金，金最不活泼。' },
    { content: '酸碱中和反应的实质是？', options: ['H+ 与 OH- 结合生成水', '生成盐沉淀', '电子转移', '分子分解'], answer: 0, explanation: '中和反应的实质是酸中的氢离子与碱中的氢氧根离子结合成水。' },
    { content: '配平：__Al + __HCl → __AlCl₃ + __H₂，系数依次是？', options: ['2、6、2、3', '1、3、1、3', '2、3、2、3', '1、6、1、3'], answer: 0, explanation: '2Al + 6HCl → 2AlCl₃ + 3H₂，氢、氯、铝各原子均守恒。' },
    { content: '12 g 碳完全燃烧生成 CO₂，需要氧气的质量为？', options: ['32 g', '16 g', '44 g', '24 g'], answer: 0, explanation: 'C + O₂ → CO₂，12 g 碳为 1 mol，需 1 mol O₂ 即 32 g。' },
    { content: '某物质 X 在氧气中完全燃烧只生成 CO₂ 和 H₂O，则 X 中一定含有的元素是？', options: ['碳和氢', '碳、氢、氧', '只有碳', '只有氢'], answer: 0, explanation: '根据元素守恒，碳、氢必来自 X；生成物中的氧可能全部来自氧气，故 X 不一定含氧。' },
    { content: '氧化还原反应的本质是？', options: ['电子的转移（得失或偏移）', '一定有氧气参加', '一定有单质生成', '一定生成氧化物'], answer: 0, explanation: '电子转移导致元素化合价升降，是氧化还原反应的本质，与是否有氧参加无关。' },
    { content: '反应 2KClO₃ → 2KCl + 3O₂ 中，被还原的元素是？', options: ['氯', '氧', '钾', '没有元素被还原'], answer: 0, explanation: '氯由 +5 降到 -1（得电子被还原），氧由 -2 升到 0（被氧化），钾始终为 +1。' },
    { content: '5.6 g 铁粉与足量稀盐酸反应，生成氢气的质量为？', options: ['0.2 g', '0.1 g', '0.4 g', '5.6 g'], answer: 0, explanation: 'Fe + 2HCl → FeCl₂ + H₂，56 g 铁生成 2 g 氢气，5.6 g 铁生成 0.2 g。' },
    { content: '复分解反应能够发生的条件之一是生成物中有？', options: ['沉淀、气体或水', '单质', '电子转移', '催化剂'], answer: 0, explanation: '离子结合生成难溶物、气体或难电离的水，使溶液中离子浓度降低，反应才能进行。' },
    { content: '四种基本反应类型中，一定属于氧化还原反应的是？', options: ['置换反应', '复分解反应', '分解反应', '化合反应'], answer: 0, explanation: '置换反应必有单质参加与生成，元素化合价必然改变；复分解反应一定不是氧化还原反应。' },
    { content: '化学方程式 __P + __O₂ → __P₂O₅ 中，横线上应依次填入的系数是？', options: ['5、5、2', '4、5、2', '4、5、3', '4、4、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 4、5、2，方程式为 4P + 5O₂ → 2P₂O₅。' },
    { content: '把方程式 __P + __O₂ → __P₂O₅ 配平，横线上的系数依次为？', options: ['5、5、2', '4、5、2', '4、5、3', '4、4、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 4、5、2，方程式为 4P + 5O₂ → 2P₂O₅。' },
    { content: '配平：__P + __O₂ → __P₂O₅，系数依次是？', options: ['5、5、2', '4、5、2', '4、5、3', '4、4、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 4、5、2，方程式为 4P + 5O₂ → 2P₂O₅。' },
    { content: '化学方程式 __Al + __O₂ → __Al₂O₃ 中，横线上应依次填入的系数是？', options: ['4、3、2', '4、2、3', '4、2、2', '2、3、4'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 4、3、2，方程式为 4Al + 3O₂ → 2Al₂O₃。' },
    { content: '把方程式 __Al + __O₂ → __Al₂O₃ 配平，横线上的系数依次为？', options: ['4、3、2', '4、2、3', '4、2、2', '2、3、4'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 4、3、2，方程式为 4Al + 3O₂ → 2Al₂O₃。' },
    { content: '配平：__Al + __O₂ → __Al₂O₃，系数依次是？', options: ['4、3、2', '4、2、3', '4、2、2', '2、3、4'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 4、3、2，方程式为 4Al + 3O₂ → 2Al₂O₃。' },
    { content: '化学方程式 __H₂ + __O₂ → __H₂O 中，横线上应依次填入的系数是？', options: ['2、1、3', '3、1、2', '2、1、2', '2、2、2'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、2，方程式为 2H₂ + O₂ → 2H₂O。' },
    { content: '把方程式 __H₂ + __O₂ → __H₂O 配平，横线上的系数依次为？', options: ['2、1、3', '3、1、2', '2、1、2', '2、2、2'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、2，方程式为 2H₂ + O₂ → 2H₂O。' },
    { content: '配平：__H₂ + __O₂ → __H₂O，系数依次是？', options: ['2、1、3', '3、1、2', '2、1、2', '2、2、2'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、2，方程式为 2H₂ + O₂ → 2H₂O。' },
    { content: '化学方程式 __Mg + __O₂ → __MgO 中，横线上应依次填入的系数是？', options: ['1、2、2', '2、1、2', '2、1、3', '3、1、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、2，方程式为 2Mg + O₂ → 2MgO。' },
    { content: '把方程式 __Mg + __O₂ → __MgO 配平，横线上的系数依次为？', options: ['1、2、2', '2、1、2', '2、1、3', '3、1、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、2，方程式为 2Mg + O₂ → 2MgO。' },
    { content: '配平：__Mg + __O₂ → __MgO，系数依次是？', options: ['1、2、2', '2、1、2', '2、1、3', '3、1、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、2，方程式为 2Mg + O₂ → 2MgO。' },
    { content: '化学方程式 __Fe + __O₂ → __Fe₃O₄ 中，横线上应依次填入的系数是？', options: ['3、2、2', '1、2、3', '3、2、1', '3、3、1'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 3、2、1，方程式为 3Fe + 2O₂ → Fe₃O₄。' },
    { content: '把方程式 __Fe + __O₂ → __Fe₃O₄ 配平，横线上的系数依次为？', options: ['3、2、2', '1、2、3', '3、2、1', '3、3、1'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 3、2、1，方程式为 3Fe + 2O₂ → Fe₃O₄。' },
    { content: '配平：__Fe + __O₂ → __Fe₃O₄，系数依次是？', options: ['3、2、2', '1、2、3', '3、2、1', '3、3、1'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 3、2、1，方程式为 3Fe + 2O₂ → Fe₃O₄。' },
    { content: '化学方程式 __CH₄ + __O₂ → __CO₂ + __H₂O 中，横线上应依次填入的系数是？', options: ['1、1、2、2', '2、2、1、1', '1、3、1、2', '1、2、1、2'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、2，方程式为 CH₄ + 2O₂ → CO₂ + 2H₂O。' },
    { content: '把方程式 __CH₄ + __O₂ → __CO₂ + __H₂O 配平，横线上的系数依次为？', options: ['1、1、2、2', '2、2、1、1', '1、3、1、2', '1、2、1、2'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、2，方程式为 CH₄ + 2O₂ → CO₂ + 2H₂O。' },
    { content: '配平：__CH₄ + __O₂ → __CO₂ + __H₂O，系数依次是？', options: ['1、1、2、2', '2、2、1、1', '1、3、1、2', '1、2、1、2'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、2，方程式为 CH₄ + 2O₂ → CO₂ + 2H₂O。' },
    { content: '化学方程式 __C₂H₅OH + __O₂ → __CO₂ + __H₂O 中，横线上应依次填入的系数是？', options: ['3、2、1、3', '2、1、3、3', '3、2、3、1', '1、3、2、3'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、3、2、3，方程式为 C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O。' },
    { content: '把方程式 __C₂H₅OH + __O₂ → __CO₂ + __H₂O 配平，横线上的系数依次为？', options: ['3、2、1、3', '2、1、3、3', '3、2、3、1', '1、3、2、3'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、3、2、3，方程式为 C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O。' },
    { content: '配平：__C₂H₅OH + __O₂ → __CO₂ + __H₂O，系数依次是？', options: ['3、2、1、3', '2、1、3、3', '3、2、3、1', '1、3、2、3'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、3、2、3，方程式为 C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O。' },
    { content: '化学方程式 __Al + __HCl → __AlCl₃ + __H₂ 中，横线上应依次填入的系数是？', options: ['2、2、3、6', '3、2、6、2', '2、6、2、3', '3、6、2、2'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 2、6、2、3，方程式为 2Al + 6HCl → 2AlCl₃ + 3H₂。' },
    { content: '把方程式 __Al + __HCl → __AlCl₃ + __H₂ 配平，横线上的系数依次为？', options: ['2、2、3、6', '3、2、6、2', '2、6、2、3', '3、6、2、2'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 2、6、2、3，方程式为 2Al + 6HCl → 2AlCl₃ + 3H₂。' },
    { content: '化学方程式 __Zn + __HCl → __ZnCl₂ + __H₂ 中，横线上应依次填入的系数是？', options: ['1、1、1、1', '1、2、2、1', '1、2、1、2', '1、2、1、1'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、1，方程式为 Zn + 2HCl → ZnCl₂ + H₂。' },
    { content: '把方程式 __Zn + __HCl → __ZnCl₂ + __H₂ 配平，横线上的系数依次为？', options: ['1、1、1、1', '1、2、2、1', '1、2、1、2', '1、2、1、1'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、1，方程式为 Zn + 2HCl → ZnCl₂ + H₂。' },
    { content: '配平：__Zn + __HCl → __ZnCl₂ + __H₂，系数依次是？', options: ['1、1、1、1', '1、2、2、1', '1、2、1、2', '1、2、1、1'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、1，方程式为 Zn + 2HCl → ZnCl₂ + H₂。' },
    { content: '化学方程式 __Fe + __H₂SO₄ → __FeSO₄ + __H₂ 中，横线上应依次填入的系数是？', options: ['2、1、1、1', '1、1、2、1', '1、1、1、2', '1、1、1、1'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、1、1、1，方程式为 Fe + H₂SO₄ → FeSO₄ + H₂。' },
    { content: '把方程式 __Fe + __H₂SO₄ → __FeSO₄ + __H₂ 配平，横线上的系数依次为？', options: ['2、1、1、1', '1、1、2、1', '1、1、1、2', '1、1、1、1'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、1、1、1，方程式为 Fe + H₂SO₄ → FeSO₄ + H₂。' },
    { content: '配平：__Fe + __H₂SO₄ → __FeSO₄ + __H₂，系数依次是？', options: ['2、1、1、1', '1、1、2、1', '1、1、1、2', '1、1、1、1'], answer: 3, explanation: '按原子守恒逐个元素配平：正确系数为 1、1、1、1，方程式为 Fe + H₂SO₄ → FeSO₄ + H₂。' },
    { content: '化学方程式 __Fe₂O₃ + __CO →高温 __Fe + __CO₂ 中，横线上应依次填入的系数是？', options: ['3、1、3、2', '2、3、1、3', '1、3、2、3', '3、2、1、3'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 1、3、2、3，方程式为 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。' },
    { content: '把方程式 __Fe₂O₃ + __CO →高温 __Fe + __CO₂ 配平，横线上的系数依次为？', options: ['3、1、3、2', '2、3、1、3', '1、3、2、3', '3、2、1、3'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 1、3、2、3，方程式为 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。' },
    { content: '配平：__Fe₂O₃ + __CO →高温 __Fe + __CO₂，系数依次是？', options: ['3、1、3、2', '2、3、1、3', '1、3、2、3', '3、2、1、3'], answer: 2, explanation: '按原子守恒逐个元素配平：正确系数为 1、3、2、3，方程式为 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。' },
    { content: '化学方程式 __Fe₃O₄ + __CO →高温 __Fe + __CO₂ 中，横线上应依次填入的系数是？', options: ['4、1、3、4', '1、4、3、4', '4、4、3、1', '3、1、4、4'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 1、4、3、4，方程式为 Fe₃O₄ + 4CO →高温 3Fe + 4CO₂。' },
    { content: '把方程式 __Fe₃O₄ + __CO →高温 __Fe + __CO₂ 配平，横线上的系数依次为？', options: ['4、1、3、4', '1、4、3、4', '4、4、3、1', '3、1、4、4'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 1、4、3、4，方程式为 Fe₃O₄ + 4CO →高温 3Fe + 4CO₂。' },
    { content: '配平：__Fe₃O₄ + __CO →高温 __Fe + __CO₂，系数依次是？', options: ['4、1、3、4', '1、4、3、4', '4、4、3、1', '3、1、4、4'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 1、4、3、4，方程式为 Fe₃O₄ + 4CO →高温 3Fe + 4CO₂。' },
    { content: '化学方程式 __H₂O₂ → __H₂O + __O₂ 中，横线上应依次填入的系数是？', options: ['2、2、1', '2、1、2', '1、2、2', '2、1、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、1，方程式为 2H₂O₂ → 2H₂O + O₂。' },
    { content: '把方程式 __H₂O₂ → __H₂O + __O₂ 配平，横线上的系数依次为？', options: ['2、2、1', '2、1、2', '1、2、2', '2、1、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、1，方程式为 2H₂O₂ → 2H₂O + O₂。' },
    { content: '配平：__H₂O₂ → __H₂O + __O₂，系数依次是？', options: ['2、2、1', '2、1、2', '1、2、2', '2、1、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、1，方程式为 2H₂O₂ → 2H₂O + O₂。' },
    { content: '化学方程式 __KMnO₄ → __K₂MnO₄ + __MnO₂ + __O₂ 中，横线上应依次填入的系数是？', options: ['1、2、1、1', '2、1、1、1', '1、1、2、1', '1、1、1、1'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、1、1，方程式为 2KMnO₄ → K₂MnO₄ + MnO₂ + O₂。' },
    { content: '把方程式 __KMnO₄ → __K₂MnO₄ + __MnO₂ + __O₂ 配平，横线上的系数依次为？', options: ['1、2、1、1', '2、1、1、1', '1、1、2、1', '1、1、1、1'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、1、1，方程式为 2KMnO₄ → K₂MnO₄ + MnO₂ + O₂。' },
    { content: '配平：__KMnO₄ → __K₂MnO₄ + __MnO₂ + __O₂，系数依次是？', options: ['1、2、1、1', '2、1、1、1', '1、1、2、1', '1、1、1、1'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、1、1，方程式为 2KMnO₄ → K₂MnO₄ + MnO₂ + O₂。' },
    { content: '化学方程式 __KClO₃ → __KCl + __O₂ 中，横线上应依次填入的系数是？', options: ['2、2、3', '1、2、3', '3、2、3', '2、3、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、3，方程式为 2KClO₃ → 2KCl + 3O₂。' },
    { content: '把方程式 __KClO₃ → __KCl + __O₂ 配平，横线上的系数依次为？', options: ['2、2、3', '1、2、3', '3、2、3', '2、3、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、3，方程式为 2KClO₃ → 2KCl + 3O₂。' },
    { content: '配平：__KClO₃ → __KCl + __O₂，系数依次是？', options: ['2、2、3', '1、2、3', '3、2、3', '2、3、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、3，方程式为 2KClO₃ → 2KCl + 3O₂。' },
    { content: '化学方程式 __CaCO₃ + __HCl → __CaCl₂ + __H₂O + __CO₂ 中，横线上应依次填入的系数是？', options: ['1、2、1、1、1', '2、1、1、1、1', '1、1、1、1、2', '1、1、2、1、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、1、1，方程式为 CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂。' },
    { content: '把方程式 __CaCO₃ + __HCl → __CaCl₂ + __H₂O + __CO₂ 配平，横线上的系数依次为？', options: ['1、2、1、1、1', '2、1、1、1、1', '1、1、1、1、2', '1、1、2、1、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、1、1，方程式为 CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂。' },
    { content: '配平：__CaCO₃ + __HCl → __CaCl₂ + __H₂O + __CO₂，系数依次是？', options: ['1、2、1、1、1', '2、1、1、1、1', '1、1、1、1、2', '1、1、2、1、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、1、1、1，方程式为 CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂。' },
    { content: '化学方程式 __NaOH + __H₂SO₄ → __Na₂SO₄ + __H₂O 中，横线上应依次填入的系数是？', options: ['1、2、1、2', '2、1、1、2', '2、1、2、1', '1、1、2、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、1、2，方程式为 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O。' },
    { content: '把方程式 __NaOH + __H₂SO₄ → __Na₂SO₄ + __H₂O 配平，横线上的系数依次为？', options: ['1、2、1、2', '2、1、1、2', '2、1、2、1', '1、1、2、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、1、2，方程式为 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O。' },
    { content: '配平：__NaOH + __H₂SO₄ → __Na₂SO₄ + __H₂O，系数依次是？', options: ['1、2、1、2', '2、1、1、2', '2、1、2、1', '1、1、2、2'], answer: 1, explanation: '按原子守恒逐个元素配平：正确系数为 2、1、1、2，方程式为 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O。' },
    { content: '化学方程式 __C + __CuO → __Cu + __CO₂ 中，横线上应依次填入的系数是？', options: ['1、2、2、1', '1、2、1、1', '1、2、1、2', '2、1、2、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、2、1，方程式为 C + 2CuO → 2Cu + CO₂。' },
    { content: '把方程式 __C + __CuO → __Cu + __CO₂ 配平，横线上的系数依次为？', options: ['1、2、2、1', '1、2、1、1', '1、2、1、2', '2、1、2、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、2、1，方程式为 C + 2CuO → 2Cu + CO₂。' },
    { content: '配平：__C + __CuO → __Cu + __CO₂，系数依次是？', options: ['1、2、2、1', '1、2、1、1', '1、2、1、2', '2、1、2、1'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、2、1，方程式为 C + 2CuO → 2Cu + CO₂。' },
    { content: '化学方程式 __H₂O → __H₂ + __O₂ 中，横线上应依次填入的系数是？', options: ['2、2、1', '2、3、1', '2、2、2', '1、2、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、1，方程式为 2H₂O → 2H₂ + O₂。' },
    { content: '把方程式 __H₂O → __H₂ + __O₂ 配平，横线上的系数依次为？', options: ['2、2、1', '2、3、1', '2、2、2', '1、2、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、1，方程式为 2H₂O → 2H₂ + O₂。' },
    { content: '配平：__H₂O → __H₂ + __O₂，系数依次是？', options: ['2、2、1', '2、3、1', '2、2、2', '1、2、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 2、2、1，方程式为 2H₂O → 2H₂ + O₂。' },
    { content: '化学方程式 __Na₂CO₃ + __HCl → __NaCl + __H₂O + __CO₂ 中，横线上应依次填入的系数是？', options: ['1、2、2、1、1', '1、1、2、2、1', '1、2、1、2、1', '1、2、1、1、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、2、1、1，方程式为 Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂。' },
    { content: '把方程式 __Na₂CO₃ + __HCl → __NaCl + __H₂O + __CO₂ 配平，横线上的系数依次为？', options: ['1、2、2、1、1', '1、1、2、2、1', '1、2、1、2、1', '1、2、1、1、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、2、1、1，方程式为 Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂。' },
    { content: '配平：__Na₂CO₃ + __HCl → __NaCl + __H₂O + __CO₂，系数依次是？', options: ['1、2、2、1、1', '1、1、2、2、1', '1、2、1、2、1', '1、2、1、1、2'], answer: 0, explanation: '按原子守恒逐个元素配平：正确系数为 1、2、2、1、1，方程式为 Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂。' },
    { content: '已知反应 C + O₂ →点燃 CO₂。现有 12 g 碳 完全反应，需要 氧气 的质量是？', options: ['48 g', '16 g', '64 g', '32 g'], answer: 3, explanation: '12 g 碳 的物质的量 = 12 ÷ 12 = 1 mol；由系数比 1∶1，氧气 为 1 mol；质量 = ×32 = 32 g。' },
    { content: '已知反应 C + O₂ →点燃 CO₂。现有 24 g 碳 完全反应，需要 氧气 的质量是？', options: ['128 g', '64 g', '96 g', '32 g'], answer: 1, explanation: '24 g 碳 的物质的量 = 24 ÷ 12 = 2 mol；由系数比 1∶1，氧气 为 2 mol；质量 = ×32 = 64 g。' },
    { content: '已知反应 C + O₂ →点燃 CO₂。现有 6 g 碳 完全反应，需要 氧气 的质量是？', options: ['16 g', '32 g', '24 g', '8 g'], answer: 0, explanation: '6 g 碳 的物质的量 = 6 ÷ 12 = 0.5 mol；由系数比 1∶1，氧气 为 0.5 mol；质量 = ×32 = 16 g。' },
    { content: '已知反应 2H₂ + O₂ →点燃 2H₂O。现有 4 g 氢气 完全反应，需要 氧气 的质量是？', options: ['48 g', '16 g', '32 g', '64 g'], answer: 2, explanation: '4 g 氢气 的物质的量 = 4 ÷ 2 = 2 mol；由系数比 2∶1，氧气 为 1 mol；质量 = ×32 = 32 g。' },
    { content: '已知反应 2H₂ + O₂ →点燃 2H₂O。现有 8 g 氢气 完全反应，需要 氧气 的质量是？', options: ['32 g', '96 g', '64 g', '128 g'], answer: 2, explanation: '8 g 氢气 的物质的量 = 8 ÷ 2 = 4 mol；由系数比 2∶1，氧气 为 2 mol；质量 = ×32 = 64 g。' },
    { content: '已知反应 2H₂ + O₂ →点燃 2H₂O。现有 32 g 氧气 完全反应，需要 氢气 的质量是？', options: ['6 g', '8 g', '2 g', '4 g'], answer: 3, explanation: '32 g 氧气 的物质的量 = 32 ÷ 32 = 1 mol；由系数比 1∶2，氢气 为 2 mol；质量 = ×2 = 4 g。' },
    { content: '已知反应 CH₄ + 2O₂ →点燃 CO₂ + 2H₂O。现有 16 g 甲烷 完全反应，需要 氧气 的质量是？', options: ['64 g', '96 g', '128 g', '32 g'], answer: 0, explanation: '16 g 甲烷 的物质的量 = 16 ÷ 16 = 1 mol；由系数比 1∶2，氧气 为 2 mol；质量 = ×32 = 64 g。' },
    { content: '已知反应 CH₄ + 2O₂ →点燃 CO₂ + 2H₂O。现有 8 g 甲烷 完全反应，需要 氧气 的质量是？', options: ['48 g', '32 g', '16 g', '64 g'], answer: 1, explanation: '8 g 甲烷 的物质的量 = 8 ÷ 16 = 0.5 mol；由系数比 1∶2，氧气 为 1 mol；质量 = ×32 = 32 g。' },
    { content: '已知反应 CH₄ + 2O₂ →点燃 CO₂ + 2H₂O。现有 16 g 甲烷 完全反应，生成 二氧化碳 的质量是？', options: ['88 g', '22 g', '44 g', '66 g'], answer: 2, explanation: '16 g 甲烷 的物质的量 = 16 ÷ 16 = 1 mol；由系数比 1∶1，二氧化碳 为 1 mol；质量 = ×44 = 44 g。' },
    { content: '已知反应 2H₂O₂ →MnO₂ 2H₂O + O₂↑。现有 68 g 过氧化氢 完全反应，生成 氧气 的质量是？', options: ['64 g', '32 g', '16 g', '72.25 g'], answer: 1, explanation: '68 g 过氧化氢 的物质的量 = 68 ÷ 34 = 2 mol；由系数比 2∶1，氧气 为 1 mol；质量 = ×32 = 32 g。' },
    { content: '已知反应 2H₂O₂ →MnO₂ 2H₂O + O₂↑。现有 34 g 过氧化氢 完全反应，生成 氧气 的质量是？', options: ['72.25 g', '16 g', '32 g', '8 g'], answer: 1, explanation: '34 g 过氧化氢 的物质的量 = 34 ÷ 34 = 1 mol；由系数比 2∶1，氧气 为 0.5 mol；质量 = ×32 = 16 g。' },
    { content: '已知反应 2H₂O₂ →MnO₂ 2H₂O + O₂↑。现有 17 g 过氧化氢 完全反应，生成 氧气 的质量是？', options: ['4 g', '18.062 g', '8 g', '16 g'], answer: 2, explanation: '17 g 过氧化氢 的物质的量 = 17 ÷ 34 = 0.5 mol；由系数比 2∶1，氧气 为 0.25 mol；质量 = ×32 = 8 g。' },
    { content: '已知反应 2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑。现有 245 g 氯酸钾 完全反应，生成 氧气 的质量是？', options: ['64 g', '48 g', '96 g', '192 g'], answer: 2, explanation: '245 g 氯酸钾 的物质的量 = 245 ÷ 122.5 = 2 mol；由系数比 2∶3，氧气 为 3 mol；质量 = ×32 = 96 g。' },
    { content: '已知反应 2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑。现有 122.5 g 氯酸钾 完全反应，生成 氧气 的质量是？', options: ['32 g', '96 g', '48 g', '24 g'], answer: 2, explanation: '122.5 g 氯酸钾 的物质的量 = 122.5 ÷ 122.5 = 1 mol；由系数比 2∶3，氧气 为 1.5 mol；质量 = ×32 = 48 g。' },
    { content: '已知反应 2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑。现有 316 g 高锰酸钾 完全反应，生成 氧气 的质量是？', options: ['48 g', '16 g', '64 g', '32 g'], answer: 3, explanation: '316 g 高锰酸钾 的物质的量 = 316 ÷ 158 = 2 mol；由系数比 2∶1，氧气 为 1 mol；质量 = ×32 = 32 g。' },
    { content: '已知反应 2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑。现有 158 g 高锰酸钾 完全反应，生成 氧气 的质量是？', options: ['32 g', '24 g', '8 g', '16 g'], answer: 3, explanation: '158 g 高锰酸钾 的物质的量 = 158 ÷ 158 = 1 mol；由系数比 2∶1，氧气 为 0.5 mol；质量 = ×32 = 16 g。' },
    { content: '已知反应 CaCO₃ →高温 CaO + CO₂↑。现有 100 g 碳酸钙 完全反应，生成 二氧化碳 的质量是？', options: ['44 g', '66 g', '88 g', '22 g'], answer: 0, explanation: '100 g 碳酸钙 的物质的量 = 100 ÷ 100 = 1 mol；由系数比 1∶1，二氧化碳 为 1 mol；质量 = ×44 = 44 g。' },
    { content: '已知反应 CaCO₃ →高温 CaO + CO₂↑。现有 50 g 碳酸钙 完全反应，生成 二氧化碳 的质量是？', options: ['11 g', '33 g', '22 g', '44 g'], answer: 2, explanation: '50 g 碳酸钙 的物质的量 = 50 ÷ 100 = 0.5 mol；由系数比 1∶1，二氧化碳 为 0.5 mol；质量 = ×44 = 22 g。' },
    { content: '已知反应 CaCO₃ →高温 CaO + CO₂↑。现有 25 g 碳酸钙 完全反应，生成 二氧化碳 的质量是？', options: ['11 g', '5.5 g', '16.5 g', '22 g'], answer: 0, explanation: '25 g 碳酸钙 的物质的量 = 25 ÷ 100 = 0.25 mol；由系数比 1∶1，二氧化碳 为 0.25 mol；质量 = ×44 = 11 g。' },
    { content: '已知反应 CaCO₃ →高温 CaO + CO₂↑。现有 200 g 碳酸钙 完全反应，生成 二氧化碳 的质量是？', options: ['44 g', '88 g', '132 g', '176 g'], answer: 1, explanation: '200 g 碳酸钙 的物质的量 = 200 ÷ 100 = 2 mol；由系数比 1∶1，二氧化碳 为 2 mol；质量 = ×44 = 88 g。' },
    { content: '已知反应 Zn + H₂SO₄ → ZnSO₄ + H₂↑。现有 65 g 锌 完全反应，生成 氢气 的质量是？', options: ['2 g', '1 g', '4 g', '3 g'], answer: 0, explanation: '65 g 锌 的物质的量 = 65 ÷ 65 = 1 mol；由系数比 1∶1，氢气 为 1 mol；质量 = ×2 = 2 g。' },
    { content: '已知反应 Zn + H₂SO₄ → ZnSO₄ + H₂↑。现有 6.5 g 锌 完全反应，生成 氢气 的质量是？', options: ['0.2 g', '0.1 g', '0.4 g', '0.3 g'], answer: 0, explanation: '6.5 g 锌 的物质的量 = 6.5 ÷ 65 = 0.1 mol；由系数比 1∶1，氢气 为 0.1 mol；质量 = ×2 = 0.2 g。' },
    { content: '已知反应 Zn + H₂SO₄ → ZnSO₄ + H₂↑。现有 13 g 锌 完全反应，生成 氢气 的质量是？', options: ['0.2 g', '0.8 g', '0.4 g', '0.6 g'], answer: 2, explanation: '13 g 锌 的物质的量 = 13 ÷ 65 = 0.2 mol；由系数比 1∶1，氢气 为 0.2 mol；质量 = ×2 = 0.4 g。' },
    { content: '已知反应 Fe + H₂SO₄ → FeSO₄ + H₂↑。现有 56 g 铁 完全反应，生成 氢气 的质量是？', options: ['2 g', '1 g', '3 g', '4 g'], answer: 0, explanation: '56 g 铁 的物质的量 = 56 ÷ 56 = 1 mol；由系数比 1∶1，氢气 为 1 mol；质量 = ×2 = 2 g。' },
    { content: '已知反应 Fe + H₂SO₄ → FeSO₄ + H₂↑。现有 5.6 g 铁 完全反应，生成 氢气 的质量是？', options: ['0.1 g', '0.2 g', '0.4 g', '0.3 g'], answer: 1, explanation: '5.6 g 铁 的物质的量 = 5.6 ÷ 56 = 0.1 mol；由系数比 1∶1，氢气 为 0.1 mol；质量 = ×2 = 0.2 g。' },
    { content: '已知反应 Fe + H₂SO₄ → FeSO₄ + H₂↑。现有 28 g 铁 完全反应，生成 氢气 的质量是？', options: ['1.5 g', '1 g', '0.5 g', '2 g'], answer: 1, explanation: '28 g 铁 的物质的量 = 28 ÷ 56 = 0.5 mol；由系数比 1∶1，氢气 为 0.5 mol；质量 = ×2 = 1 g。' },
    { content: '已知反应 Fe + CuSO₄ → FeSO₄ + Cu。现有 56 g 铁 完全反应，生成 铜 的质量是？', options: ['49 g', '32 g', '64 g', '128 g'], answer: 2, explanation: '56 g 铁 的物质的量 = 56 ÷ 56 = 1 mol；由系数比 1∶1，铜 为 1 mol；质量 = ×64 = 64 g。' },
    { content: '已知反应 Fe + CuSO₄ → FeSO₄ + Cu。现有 5.6 g 铁 完全反应，生成 铜 的质量是？', options: ['4.9 g', '6.4 g', '3.2 g', '12.8 g'], answer: 1, explanation: '5.6 g 铁 的物质的量 = 5.6 ÷ 56 = 0.1 mol；由系数比 1∶1，铜 为 0.1 mol；质量 = ×64 = 6.4 g。' },
    { content: '已知反应 Fe + CuSO₄ → FeSO₄ + Cu。现有 2.8 g 铁 完全反应，生成 铜 的质量是？', options: ['6.4 g', '2.45 g', '3.2 g', '1.6 g'], answer: 2, explanation: '2.8 g 铁 的物质的量 = 2.8 ÷ 56 = 0.05 mol；由系数比 1∶1，铜 为 0.05 mol；质量 = ×64 = 3.2 g。' },
    { content: '已知反应 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。现有 160 g 氧化铁 完全反应，生成 铁 的质量是？', options: ['112 g', '224 g', '457.143 g', '56 g'], answer: 0, explanation: '160 g 氧化铁 的物质的量 = 160 ÷ 160 = 1 mol；由系数比 1∶2，铁 为 2 mol；质量 = ×56 = 112 g。' },
    { content: '已知反应 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。现有 80 g 氧化铁 完全反应，生成 铁 的质量是？', options: ['28 g', '114.286 g', '228.571 g', '56 g'], answer: 3, explanation: '80 g 氧化铁 的物质的量 = 80 ÷ 160 = 0.5 mol；由系数比 1∶2，铁 为 1 mol；质量 = ×56 = 56 g。' },
    { content: '已知反应 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。现有 16 g 氧化铁 完全反应，生成 铁 的质量是？', options: ['5.6 g', '45.714 g', '22.4 g', '11.2 g'], answer: 3, explanation: '16 g 氧化铁 的物质的量 = 16 ÷ 160 = 0.1 mol；由系数比 1∶2，铁 为 0.2 mol；质量 = ×56 = 11.2 g。' },
    { content: '已知反应 H₂ + CuO →Δ Cu + H₂O。现有 80 g 氧化铜 完全反应，生成 铜 的质量是？', options: ['100 g', '32 g', '64 g', '128 g'], answer: 2, explanation: '80 g 氧化铜 的物质的量 = 80 ÷ 80 = 1 mol；由系数比 1∶1，铜 为 1 mol；质量 = ×64 = 64 g。' },
    { content: '已知反应 H₂ + CuO →Δ Cu + H₂O。现有 8 g 氧化铜 完全反应，生成 铜 的质量是？', options: ['10 g', '6.4 g', '12.8 g', '3.2 g'], answer: 1, explanation: '8 g 氧化铜 的物质的量 = 8 ÷ 80 = 0.1 mol；由系数比 1∶1，铜 为 0.1 mol；质量 = ×64 = 6.4 g。' },
    { content: '已知反应 CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O。现有 44 g 二氧化碳 完全反应，生成 碳酸钙 的质量是？', options: ['100 g', '200 g', '150 g', '50 g'], answer: 0, explanation: '44 g 二氧化碳 的物质的量 = 44 ÷ 44 = 1 mol；由系数比 1∶1，碳酸钙 为 1 mol；质量 = ×100 = 100 g。' },
    { content: '已知反应 CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O。现有 4.4 g 二氧化碳 完全反应，生成 碳酸钙 的质量是？', options: ['20 g', '5 g', '10 g', '15 g'], answer: 2, explanation: '4.4 g 二氧化碳 的物质的量 = 4.4 ÷ 44 = 0.1 mol；由系数比 1∶1，碳酸钙 为 0.1 mol；质量 = ×100 = 10 g。' },
    { content: '已知反应 CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O。现有 2.2 g 二氧化碳 完全反应，生成 碳酸钙 的质量是？', options: ['5 g', '2.5 g', '10 g', '7.5 g'], answer: 0, explanation: '2.2 g 二氧化碳 的物质的量 = 2.2 ÷ 44 = 0.05 mol；由系数比 1∶1，碳酸钙 为 0.05 mol；质量 = ×100 = 5 g。' },
    { content: '已知反应 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O。现有 80 g 氢氧化钠 完全反应，生成 硫酸钠 的质量是？', options: ['142 g', '71 g', '45.07 g', '284 g'], answer: 0, explanation: '80 g 氢氧化钠 的物质的量 = 80 ÷ 40 = 2 mol；由系数比 2∶1，硫酸钠 为 1 mol；质量 = ×142 = 142 g。' },
    { content: '已知反应 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O。现有 8 g 氢氧化钠 完全反应，生成 硫酸钠 的质量是？', options: ['7.1 g', '4.507 g', '14.2 g', '28.4 g'], answer: 2, explanation: '8 g 氢氧化钠 的物质的量 = 8 ÷ 40 = 0.2 mol；由系数比 2∶1，硫酸钠 为 0.1 mol；质量 = ×142 = 14.2 g。' },
    { content: '已知反应 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O。现有 4 g 氢氧化钠 完全反应，生成 硫酸钠 的质量是？', options: ['3.55 g', '2.254 g', '7.1 g', '14.2 g'], answer: 2, explanation: '4 g 氢氧化钠 的物质的量 = 4 ÷ 40 = 0.1 mol；由系数比 2∶1，硫酸钠 为 0.05 mol；质量 = ×142 = 7.1 g。' },
    { content: '已知反应 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。现有 84 g 一氧化碳 完全反应，生成 铁 的质量是？', options: ['56 g', '224 g', '42 g', '112 g'], answer: 3, explanation: '84 g 一氧化碳 的物质的量 = 84 ÷ 28 = 3 mol；由系数比 3∶2，铁 为 2 mol；质量 = ×56 = 112 g。' },
    { content: '已知反应 Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。现有 28 g 一氧化碳 完全反应，生成 铁 的质量是？', options: ['56 g', '37.333 g', '21 g', '18.667 g'], answer: 1, explanation: '28 g 一氧化碳 的物质的量 = 28 ÷ 28 = 1 mol；由系数比 3∶2，铁 为 0.667 mol；质量 = ×56 = 37.333 g。' },
    { content: '已知反应 C + 2CuO →高温 2Cu + CO₂↑。现有 12 g 碳 完全反应，生成 铜 的质量是？', options: ['128 g', '256 g', '64 g', '192 g'], answer: 0, explanation: '12 g 碳 的物质的量 = 12 ÷ 12 = 1 mol；由系数比 1∶2，铜 为 2 mol；质量 = ×64 = 128 g。' },
    { content: '已知反应 2H₂O →通电 2H₂↑ + O₂↑。现有 36 g 水 完全反应，生成 氢气 的质量是？', options: ['6 g', '2 g', '4 g', '8 g'], answer: 2, explanation: '36 g 水 的物质的量 = 36 ÷ 18 = 2 mol；由系数比 2∶2，氢气 为 2 mol；质量 = ×2 = 4 g。' },
    { content: '已知反应 2H₂O →通电 2H₂↑ + O₂↑。现有 18 g 水 完全反应，生成 氢气 的质量是？', options: ['1 g', '2 g', '4 g', '3 g'], answer: 1, explanation: '18 g 水 的物质的量 = 18 ÷ 18 = 1 mol；由系数比 2∶2，氢气 为 1 mol；质量 = ×2 = 2 g。' },
    { content: '已知反应 2Mg + O₂ →点燃 2MgO。现有 24 g 镁 完全反应，生成 氧化镁 的质量是？', options: ['14.4 g', '80 g', '20 g', '40 g'], answer: 3, explanation: '24 g 镁 的物质的量 = 24 ÷ 24 = 1 mol；由系数比 1∶1，氧化镁 为 1 mol；质量 = ×40 = 40 g。' },
    { content: '已知反应 2Mg + O₂ →点燃 2MgO。现有 48 g 镁 完全反应，生成 氧化镁 的质量是？', options: ['160 g', '80 g', '40 g', '28.8 g'], answer: 1, explanation: '48 g 镁 的物质的量 = 48 ÷ 24 = 2 mol；由系数比 1∶1，氧化镁 为 2 mol；质量 = ×40 = 80 g。' },
    { content: '已知反应 2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂↑。现有 54 g 铝 完全反应，生成 氢气 的质量是？', options: ['12 g', '3 g', '4 g', '6 g'], answer: 3, explanation: '54 g 铝 的物质的量 = 54 ÷ 27 = 2 mol；由系数比 2∶3，氢气 为 3 mol；质量 = ×2 = 6 g。' },
    { content: '已知反应 2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂↑。现有 27 g 铝 完全反应，生成 氢气 的质量是？', options: ['1.5 g', '3 g', '2 g', '6 g'], answer: 1, explanation: '27 g 铝 的物质的量 = 27 ÷ 27 = 1 mol；由系数比 2∶3，氢气 为 1.5 mol；质量 = ×2 = 3 g。' },
    { content: '已知反应 CaCO₃ →高温 CaO + CO₂↑。现有 100 g 碳酸钙 完全反应，生成 氧化钙 的质量是？', options: ['28 g', '56 g', '112 g', '178.571 g'], answer: 1, explanation: '100 g 碳酸钙 的物质的量 = 100 ÷ 100 = 1 mol；由系数比 1∶1，氧化钙 为 1 mol；质量 = ×56 = 56 g。' },
    { content: '已知反应 CaCO₃ →高温 CaO + CO₂↑。现有 50 g 碳酸钙 完全反应，生成 氧化钙 的质量是？', options: ['89.286 g', '56 g', '14 g', '28 g'], answer: 3, explanation: '50 g 碳酸钙 的物质的量 = 50 ÷ 100 = 0.5 mol；由系数比 1∶1，氧化钙 为 0.5 mol；质量 = ×56 = 28 g。' },
    { content: '在反应一氧化碳还原氧化铁（Fe₂O₃ + 3CO →高温 2Fe + 3CO₂）中，作氧化剂的是？', options: ['氧化铁', '一氧化碳', '水', '反应条件'], answer: 0, explanation: 'CO 夺取氧化铁中的氧，是还原剂；Fe₂O₃ 提供氧，是氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应一氧化碳还原氧化铁（Fe₂O₃ + 3CO →高温 2Fe + 3CO₂）中，作还原剂的是？', options: ['一氧化碳', '水', 'MnO₂（催化剂）', '氧化铁'], answer: 0, explanation: 'CO 夺取氧化铁中的氧，是还原剂；Fe₂O₃ 提供氧，是氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应一氧化碳还原氧化铜（CO + CuO →Δ Cu + CO₂）中，作氧化剂的是？', options: ['一氧化碳', '反应条件', '氧化铜', '水'], answer: 2, explanation: 'CuO 失去氧被还原，作氧化剂；CO 得到氧被氧化，作还原剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应一氧化碳还原氧化铜（CO + CuO →Δ Cu + CO₂）中，作还原剂的是？', options: ['一氧化碳', '生成物', '氧化铜', '水'], answer: 0, explanation: 'CuO 失去氧被还原，作氧化剂；CO 得到氧被氧化，作还原剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应氢气还原氧化铜（H₂ + CuO →Δ Cu + H₂O）中，作氧化剂的是？', options: ['反应条件', '氧化铜', 'MnO₂（催化剂）', '水'], answer: 1, explanation: 'H₂ 夺氧被氧化，是还原剂；CuO 被还原，是氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应氢气还原氧化铜（H₂ + CuO →Δ Cu + H₂O）中，作还原剂的是？', options: ['生成物', '氧化铜', '水', '氢气'], answer: 3, explanation: 'H₂ 夺氧被氧化，是还原剂；CuO 被还原，是氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应木炭还原氧化铜（C + 2CuO →高温 2Cu + CO₂↑）中，作氧化剂的是？', options: ['水', '氧化铜', '反应条件', 'MnO₂（催化剂）'], answer: 1, explanation: 'C 夺取氧被氧化为 CO₂，作还原剂；CuO 被还原，作氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应木炭还原氧化铜（C + 2CuO →高温 2Cu + CO₂↑）中，作还原剂的是？', options: ['木炭', '氧化铜', 'MnO₂（催化剂）', '生成物'], answer: 0, explanation: 'C 夺取氧被氧化为 CO₂，作还原剂；CuO 被还原，作氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应碳在氧气中燃烧（C + O₂ →点燃 CO₂）中，作氧化剂的是？', options: ['碳', 'MnO₂（催化剂）', '反应条件', '氧气'], answer: 3, explanation: '碳被氧化，作还原剂；氧气提供氧被还原，作氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应碳在氧气中燃烧（C + O₂ →点燃 CO₂）中，作还原剂的是？', options: ['MnO₂（催化剂）', '生成物', '氧气', '碳'], answer: 3, explanation: '碳被氧化，作还原剂；氧气提供氧被还原，作氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应氢气在氧气中燃烧（2H₂ + O₂ →点燃 2H₂O）中，作氧化剂的是？', options: ['氢气', '反应条件', '氧气', 'MnO₂（催化剂）'], answer: 2, explanation: 'H₂ 被氧化，O₂ 被还原。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应氢气在氧气中燃烧（2H₂ + O₂ →点燃 2H₂O）中，作还原剂的是？', options: ['氧气', '水', '生成物', '氢气'], answer: 3, explanation: 'H₂ 被氧化，O₂ 被还原。还原剂失氧/失电子被氧化。' },
    { content: '在反应镁条燃烧（2Mg + O₂ →点燃 2MgO）中，作氧化剂的是？', options: ['MnO₂（催化剂）', '水', '氧气', '镁'], answer: 2, explanation: 'Mg 失去电子被氧化，作还原剂；O₂ 得到电子被还原，作氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应镁条燃烧（2Mg + O₂ →点燃 2MgO）中，作还原剂的是？', options: ['生成物', '镁', '氧气', '水'], answer: 1, explanation: 'Mg 失去电子被氧化，作还原剂；O₂ 得到电子被还原，作氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应铁与硫酸铜溶液反应（Fe + CuSO₄ → FeSO₄ + Cu）中，作氧化剂的是？', options: ['硫酸铜', '水', '反应条件', '铁'], answer: 0, explanation: 'Fe 失去电子被氧化，作还原剂；Cu²⁺ 得到电子被还原为 Cu，硫酸铜作氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应铁与硫酸铜溶液反应（Fe + CuSO₄ → FeSO₄ + Cu）中，作还原剂的是？', options: ['硫酸铜', 'MnO₂（催化剂）', '水', '铁'], answer: 3, explanation: 'Fe 失去电子被氧化，作还原剂；Cu²⁺ 得到电子被还原为 Cu，硫酸铜作氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应硫在氧气中燃烧（S + O₂ →点燃 SO₂）中，作氧化剂的是？', options: ['水', '氧气', 'MnO₂（催化剂）', '硫'], answer: 1, explanation: 'S 被氧化，O₂ 被还原。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应硫在氧气中燃烧（S + O₂ →点燃 SO₂）中，作还原剂的是？', options: ['水', '硫', '氧气', '生成物'], answer: 1, explanation: 'S 被氧化，O₂ 被还原。还原剂失氧/失电子被氧化。' },
    { content: '在反应红磷在氧气中燃烧（4P + 5O₂ →点燃 2P₂O₅）中，作氧化剂的是？', options: ['氧气', '红磷', '反应条件', '水'], answer: 0, explanation: 'P 被氧化，O₂ 被还原。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应红磷在氧气中燃烧（4P + 5O₂ →点燃 2P₂O₅）中，作还原剂的是？', options: ['MnO₂（催化剂）', '氧气', '生成物', '红磷'], answer: 3, explanation: 'P 被氧化，O₂ 被还原。还原剂失氧/失电子被氧化。' },
    { content: '在反应甲烷燃烧（CH₄ + 2O₂ →点燃 CO₂ + 2H₂O）中，作氧化剂的是？', options: ['MnO₂（催化剂）', '水', '氧气', '反应条件'], answer: 2, explanation: 'CH₄ 中碳被氧化，作还原剂；O₂ 作氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应甲烷燃烧（CH₄ + 2O₂ →点燃 CO₂ + 2H₂O）中，作还原剂的是？', options: ['甲烷', '水', '生成物', 'MnO₂（催化剂）'], answer: 0, explanation: 'CH₄ 中碳被氧化，作还原剂；O₂ 作氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '在反应锌与稀硫酸反应（Zn + H₂SO₄ → ZnSO₄ + H₂↑）中，作氧化剂的是？', options: ['MnO₂（催化剂）', '硫酸', '反应条件', '锌'], answer: 1, explanation: 'Zn 失去电子被氧化，作还原剂；H⁺ 得到电子被还原为 H₂，硫酸作氧化剂。氧化剂被还原，还原剂被氧化。' },
    { content: '在反应锌与稀硫酸反应（Zn + H₂SO₄ → ZnSO₄ + H₂↑）中，作还原剂的是？', options: ['锌', '生成物', 'MnO₂（催化剂）', '水'], answer: 0, explanation: 'Zn 失去电子被氧化，作还原剂；H⁺ 得到电子被还原为 H₂，硫酸作氧化剂。还原剂失氧/失电子被氧化。' },
    { content: '加热氯酸钾制氧气（2KClO₃ → 2KCl + 3O₂↑）中，被还原的元素是？', options: ['氧', '钾', '氯', '氢'], answer: 2, explanation: '氯由 +5 价降到 -1 价，得到电子，被还原；氧由 -2 价升到 0 价，被氧化；钾价态不变。' },
    { content: '加热氯酸钾制氧气中，被氧化的元素是？', options: ['钾', '钠', '氯', '氧'], answer: 3, explanation: '氧由 -2 价升到 0 价（生成 O₂），失去电子被氧化。' },
    { content: '氢气在氧气中燃烧，被氧化的元素是？', options: ['氢', '氧', '碳', '水'], answer: 0, explanation: '氢由 0 价升到 +1 价，失去电子被氧化。' },
    { content: '木炭还原氧化铜中，被氧化的元素是？', options: ['碳', '铜', '氧', '氢'], answer: 0, explanation: '碳由 0 价升到 +4 价（生成 CO₂），被氧化。' },
    { content: '木炭还原氧化铜中，被还原的元素是？', options: ['铜', '碳', '氧', '铁'], answer: 0, explanation: '铜由 +2 价降到 0 价，得到电子被还原。' },
    { content: '一氧化碳还原氧化铜中，被氧化的元素是？', options: ['碳', '铜', '氧', '氢'], answer: 0, explanation: 'CO 中的碳由 +2 价升到 +4 价，被氧化。' },
    { content: '一氧化碳还原氧化铜中，被还原的元素是？', options: ['氧', '铜', '碳', '铁'], answer: 1, explanation: 'Cu²⁺ 得到电子变为 Cu，被还原。' },
    { content: '氢气还原氧化铜中，被还原的元素是？', options: ['碳', '氧', '铁', '铜'], answer: 3, explanation: 'Cu²⁺ 得到电子变为红色的 Cu，被还原；氢被氧化。' },
    { content: '铁与稀盐酸反应中，被还原的是？', options: ['氯', '盐酸中的氢', '铁', '氧'], answer: 1, explanation: 'H⁺ 得到电子变为 H₂，被还原；铁被氧化为 Fe²⁺。' },
    { content: '电解水中，被氧化的元素是？', options: ['钠', '氯', '氧', '钾'], answer: 2, explanation: '水中氧为 -2 价，生成 O₂ 变为 0 价，失去电子被氧化；氢得到电子被还原。' },
    { content: '在氧化还原反应中，失去氧（或电子）的物质发生的变化是？', options: ['被还原', '既被氧化又被还原', '被氧化', '不变化'], answer: 0, explanation: '氧化剂失去氧、得到电子，被还原；还原剂得到氧、失去电子，被氧化。' },
    { content: '氧化还原反应的特征（判断依据）是？', options: ['元素化合价发生升降', '一定有氧气参加', '一定是化合反应', '一定生成沉淀'], answer: 0, explanation: '有元素化合价升降（电子转移）的反应是氧化还原反应，与是否有氧参加无关。' },
    { content: '下列反应一定属于氧化还原反应的是？', options: ['复分解反应', '分解反应', '中和反应', '置换反应'], answer: 3, explanation: '置换反应有单质参加和生成，化合价一定改变；复分解反应一定不是氧化还原反应。' },
    { content: '有单质参加的化合反应？', options: ['一定不是氧化还原反应', '一定是复分解反应', '无法判断', '一定是氧化还原反应'], answer: 3, explanation: '单质化合价由 0 变为化合物中的价态，必有化合价升降。' },
    { content: '下列说法正确的是？', options: ['化合反应一定是氧化反应', '氧化反应一定是化合反应', '分解反应一定是氧化还原反应', '氧化反应不一定属于化合反应'], answer: 3, explanation: '甲烷燃烧是氧化反应但生成两种物质，不是化合反应；C + O₂ 是化合且氧化。' },
    { content: 'CO₂ 与水反应生成碳酸，该反应？', options: ['是氧化还原反应', '是置换反应', '是分解反应', '不是氧化还原反应'], answer: 3, explanation: '各元素化合价均无变化，不是氧化还原反应。' },
    { content: '「镁条在空气中燃烧」的化学方程式书写正确的是？', options: ['Mg + O₂ →点燃 MgO₂', '2Mg + O₂ →点燃 2MgO₂', '2Mg + O₂ →点燃 2MgO', 'Mg + O₂ →点燃 MgO'], answer: 2, explanation: '正确方程式需配平且产物为 MgO：2Mg + O₂ →点燃 2MgO。' },
    { content: '「铁丝在氧气中燃烧」的化学方程式书写正确的是？', options: ['3Fe + 2O₂ →点燃 Fe₃O₄', '4Fe + 3O₂ →点燃 2Fe₂O₃', '3Fe + 2O₂ →点燃 Fe₂O₃', 'Fe + O₂ →点燃 Fe₃O₄'], answer: 0, explanation: '铁在氧气中燃烧生成 Fe₃O₄：3Fe + 2O₂ →点燃 Fe₃O₄。' },
    { content: '「铁与稀盐酸反应」的化学方程式书写正确的是？', options: ['Fe + 2HCl → FeCl₂ + H₂↑', 'Fe + HCl → FeCl₂ + H₂↑', 'Fe + 2HCl → FeCl₃ + H₂↑', '2Fe + 6HCl → 2FeCl₃ + 3H₂↑'], answer: 0, explanation: '铁与稀酸反应生成 +2 价亚铁盐：Fe + 2HCl → FeCl₂ + H₂↑。' },
    { content: '「加热高锰酸钾制氧气」的化学方程式书写正确的是？', options: ['KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑', '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑', '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + 2O↑', '2KMnO₄ →Δ 2K₂MnO₄ + MnO₂ + O₂↑'], answer: 1, explanation: '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑，注意配平与气体符号。' },
    { content: '「加热氯酸钾（二氧化锰催化）制氧气」的化学方程式书写正确的是？', options: ['2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑', '2KClO₃ →MnO₂、Δ 2KClO + 3O₂↑', 'KClO₃ →KCl + O₂↑', '2KClO₃ →MnO₂、Δ 2KCl + 2O₂↑'], answer: 0, explanation: '2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑。' },
    { content: '「过氧化氢分解」的化学方程式书写正确的是？', options: ['2H₂O₂ → 2H₂O + O₂↑（未注明催化剂）', 'H₂O₂ →MnO₂ H₂↑ + O₂↑', '2H₂O₂ →MnO₂ 2H₂O + O₂↑', 'H₂O₂ →MnO₂ H₂O + O↑'], answer: 2, explanation: '2H₂O₂ →MnO₂ 2H₂O + O₂↑，催化剂 MnO₂ 应注明。' },
    { content: '「碳酸钙与稀盐酸反应」的化学方程式书写正确的是？', options: ['CaCO₃ + 2HCl → CaCl₂ + H₂O₂ + CO₂↑', 'CaCO₃ + HCl → CaCl + H₂O + CO₂↑', 'CaCO₃ + HCl → CaCl₂ + H₂O + CO₂↑', 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑'], answer: 3, explanation: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑，注意配平。' },
    { content: '「电解水」的化学方程式书写正确的是？', options: ['H₂O →通电 H₂↑ + O₂↑', '2H₂O →通电 2H₂ + O₂（缺气体符号）', '2H₂O →通电 2H₂↑ + O₂↑'], answer: 2, explanation: '2H₂O →通电 2H₂↑ + O₂↑，注意配平与「↑」。' },
    { content: '「木炭还原氧化铜」的化学方程式书写正确的是？', options: ['2C + CuO →高温 2Cu + CO₂↑', 'C + 2CuO →高温 2Cu + CO₂↑', 'C + CuO →高温 Cu + CO↑', 'C + CuO →高温 Cu + CO₂↑'], answer: 1, explanation: 'C + 2CuO →高温 2Cu + CO₂↑。' },
    { content: '「氢气还原氧化铜」的化学方程式书写正确的是？', options: ['H₂ + CuO →Δ Cu + H₂O', 'H₂ + CuO →Δ Cu + H₂O₂', 'H₂ + 2CuO →Δ 2Cu + H₂O', '2H₂ + CuO →Δ 2Cu + H₂O'], answer: 0, explanation: 'H₂ + CuO →Δ Cu + H₂O。' },
    { content: '「一氧化碳还原氧化铁」的化学方程式书写正确的是？', options: ['Fe₂O₃ + 3CO →高温 Fe + 3CO₂', 'Fe₂O₃ + 3CO →高温 2Fe + 3CO', 'Fe₂O₃ + CO →高温 Fe + CO₂', 'Fe₂O₃ + 3CO →高温 2Fe + 3CO₂'], answer: 3, explanation: 'Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。' },
    { content: '「锌与稀硫酸反应」的化学方程式书写正确的是？', options: ['Zn + H₂SO₄ → ZnSO₄ + H₂↑', 'Zn + H₂SO₄ → ZnSO₃ + H₂O', 'Zn + 2H₂SO₄ → 2ZnSO₄ + 2H₂↑', 'Zn + H₂SO₄ → ZnSO₄ + O₂↑'], answer: 0, explanation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑，稀硫酸与锌生成氢气。' },
    { content: '把铁钉放入硫酸铜溶液中，铁钉表面析出红色固体；把铜丝放入硝酸银溶液中，铜丝表面析出银白色固体。三种金属活动性由强到弱的顺序是？', options: ['铜 > 铁 > 银', '银 > 铁 > 铜', '铜 > 银 > 铁', '铁 > 铜 > 银'], answer: 3, explanation: '铁能置换铜说明 Fe > Cu；铜能置换银说明 Cu > Ag。' },
    { content: '锌粒放入硫酸镁溶液中无现象；镁条放入硫酸锌溶液中，镁条表面析出金属；锌粒放入硫酸铜溶液中析出红色固体。三种金属活动性由强到弱是？', options: ['镁 > 铜 > 锌', '锌 > 镁 > 铜', '铜 > 锌 > 镁', '镁 > 锌 > 铜'], answer: 3, explanation: '镁置换锌说明 Mg > Zn；锌置换铜说明 Zn > Cu。' },
    { content: '把铜丝放入稀盐酸中无气泡；把铁钉放入稀盐酸中有气泡。判断金属活动性顺序？', options: ['铁 > 铜 > 氢', '铁 > 氢 > 铜', '铜 > 氢 > 铁', '氢 > 铁 > 铜'], answer: 1, explanation: '铁能置换酸中氢（Fe > H），铜不能（H > Cu）。' },
    { content: '钠块放入冷水中剧烈反应，镁条放入热水中缓慢反应，铜丝与热水不反应。三种金属活动性由强到弱是？', options: ['钠 > 铜 > 镁', '钠 > 镁 > 铜', '铜 > 镁 > 钠', '镁 > 钠 > 铜'], answer: 1, explanation: '反应越剧烈金属越活泼：钠 > 镁 > 铜。' },
    { content: '将氯化钠溶液与硝酸钾溶液混合，能发生复分解反应吗？', options: ['不能发生', '必须加催化剂才能发生', '只有通电才能发生'], answer: 0, explanation: '交换成分后没有沉淀、气体或水生成，不能发生复分解反应。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将氢氧化钠与稀盐酸混合，能发生复分解反应吗？', options: ['能发生', '只有加热才能发生', '必须加催化剂才能发生'], answer: 0, explanation: '酸碱中和生成水，能发生（NaOH + HCl → NaCl + H₂O）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将碳酸钙与稀盐酸混合，能发生复分解反应吗？', options: ['能发生', '只有通电才能发生', '只有加热才能发生'], answer: 0, explanation: '生成二氧化碳气体，能发生（CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将铜与稀硫酸混合，能发生复分解反应吗？', options: ['只有加热才能发生', '只有通电才能发生', '不能发生'], answer: 2, explanation: '铜排在氢后，不能置换酸中的氢，不反应。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将氯化钡与硫酸钠溶液混合，能发生复分解反应吗？', options: ['只有加热才能发生', '能发生', '必须加催化剂才能发生'], answer: 1, explanation: '生成硫酸钡白色沉淀（BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将硝酸银与氯化钠溶液混合，能发生复分解反应吗？', options: ['不能发生', '必须加催化剂才能发生', '能发生'], answer: 2, explanation: '生成氯化银白色沉淀（AgNO₃ + NaCl → AgCl↓ + NaNO₃）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将碳酸钠与稀盐酸混合，能发生复分解反应吗？', options: ['能发生', '必须加催化剂才能发生', '不能发生'], answer: 0, explanation: '生成二氧化碳气体，能发生。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将氢氧化钙与碳酸钠溶液混合，能发生复分解反应吗？', options: ['必须加催化剂才能发生', '能发生', '不能发生'], answer: 1, explanation: '生成碳酸钙沉淀（Ca(OH)₂ + Na₂CO₃ → CaCO₃↓ + 2NaOH）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将铜与硫酸亚铁溶液混合，能发生复分解反应吗？', options: ['必须加催化剂才能发生', '只有通电才能发生', '不能发生'], answer: 2, explanation: '铜不如铁活泼，不能把铁从其盐溶液中置换出来。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将碳酸钙与氢氧化钠溶液混合，能发生复分解反应吗？', options: ['不能发生', '必须加催化剂才能发生', '只有加热才能发生'], answer: 0, explanation: '碱与盐反应要求两者都可溶，碳酸钙不溶，不能发生。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将氯化铁与氢氧化钠溶液混合，能发生复分解反应吗？', options: ['不能发生', '只有加热才能发生', '能发生'], answer: 2, explanation: '生成红褐色氢氧化铁沉淀（FeCl₃ + 3NaOH → Fe(OH)₃↓ + 3NaCl）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将碳酸钾与氢氧化钙溶液混合，能发生复分解反应吗？', options: ['能发生', '只有加热才能发生', '必须加催化剂才能发生'], answer: 0, explanation: '生成碳酸钙沉淀。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将锌与硫酸镁溶液混合，能发生复分解反应吗？', options: ['只有通电才能发生', '不能发生', '只有加热才能发生'], answer: 1, explanation: '锌不如镁活泼，不能置换出镁。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将稀硫酸与硝酸钡溶液混合，能发生复分解反应吗？', options: ['必须加催化剂才能发生', '只有加热才能发生', '能发生'], answer: 2, explanation: '生成硫酸钡沉淀（H₂SO₄ + Ba(NO₃)₂ → BaSO₄↓ + 2HNO₃）。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将石灰石与氯化钠溶液混合，能发生复分解反应吗？', options: ['只有加热才能发生', '必须加催化剂才能发生', '不能发生'], answer: 2, explanation: '交换成分后无沉淀、气体或水生成，不能发生。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '将铁与硫酸锌溶液混合，能发生复分解反应吗？', options: ['必须加催化剂才能发生', '不能发生', '只有加热才能发生'], answer: 1, explanation: '铁不如锌活泼，不能置换出锌。复分解反应发生条件：生成物中有沉淀、气体或水。' },
    { content: '复分解反应发生的条件是？', options: ['反应物必须都是气体', '生成物中有沉淀、气体或水', '有电子转移', '有单质生成'], answer: 1, explanation: '两种化合物交换成分，生成沉淀、气体或水（降低离子浓度）反应才能发生。' },
    { content: '下列关于中和反应的说法正确的是？', options: ['中和反应一定放热以外还生成气体', '中和反应不需要酸和碱', '中和反应是酸与碱作用生成盐和水的反应', '中和反应都属于复分解反应以外的类型'], answer: 2, explanation: '中和反应是复分解反应的一种：酸 + 碱 → 盐 + 水，通常放热。' },
    { content: '向氢氧化钠溶液中滴加酚酞，溶液变红；再逐滴加入稀盐酸至过量，现象是？', options: ['冒出大量气泡', '产生白色沉淀', '红色逐渐褪去', '红色加深'], answer: 2, explanation: 'NaOH 被盐酸中和，碱性消失，酚酞在酸性和中性溶液中为无色。' },
    { content: '被蚊虫叮咬（蚁酸）后涂抹含碱性物质（如肥皂水）可以止痒，原理是？', options: ['化合反应', '置换反应', '中和反应', '分解反应'], answer: 2, explanation: '碱性物质中和蚁酸，减轻刺激，属于中和反应的应用。' },
    { content: '用熟石灰改良酸性土壤，利用的性质是？', options: ['熟石灰能与土壤中的酸性物质发生中和反应', '熟石灰能溶于水放出大量热', '熟石灰能与水反应生成氧气', '熟石灰是蓝色固体'], answer: 0, explanation: 'Ca(OH)₂ 呈碱性，中和土壤酸性，成本低。' },
    { content: '测定溶液酸碱度（pH）最简便的方法是？', options: ['使用 pH 试纸', '用石蕊试液', '品尝味道', '用酚酞指示剂'], answer: 0, explanation: 'pH 试纸可读出 pH 值（酸碱度）；指示剂只能判断酸碱性。' },
    { content: '某溶液 pH = 3，滴入紫色石蕊试液后颜色是？', options: ['变红', '变紫', '变蓝', '褪色'], answer: 0, explanation: 'pH < 7 呈酸性，石蕊遇酸变红。' },
    { content: '向 pH = 5 的盐酸中不断加水稀释，pH 的变化是？', options: ['逐渐增大并接近 7，但不会等于 7', '保持不变', '一直增大到 14', '逐渐减小'], answer: 0, explanation: '稀释酸性减弱 pH 增大，无限稀释也只能无限接近 7。' },
  ],
  'lab_dock:1': [
    { content: '取用粉末状药品应使用？', options: ['药匙', '镊子', '坩埚钳', '滴管'], answer: 0, explanation: '粉末状固体用药匙或纸槽，块状固体用镊子。' },
    { content: '给试管中的液体加热时，液体体积不应超过试管容积的？', options: ['1/3', '1/2', '2/3', '全部'], answer: 0, explanation: '防止沸腾溅出，液体体积一般不超过试管容积的 1/3。' },
    { content: '使用酒精灯时，应用哪部分火焰加热？', options: ['焰心', '内焰', '外焰', '任意部分'], answer: 2, explanation: '外焰与空气接触充分、温度最高，加热效率最好。' },
    { content: '用量筒量取液体读数时，视线应与？', options: ['液面上缘相平', '凹液面最低处相平', '液面下缘相平', '任意角度'], answer: 1, explanation: '读数时视线与量筒内液体凹液面的最低处保持水平。' },
    { content: '洗过的玻璃仪器洗净的标准是？', options: ['内壁无水珠', '内壁附着的水既不聚成水滴也不成股流下', '内壁完全干燥', '摸起来光滑'], answer: 1, explanation: '水膜均匀、既不聚滴也不成股流下，表明内壁已洗净。' },
    { content: '给试管加热时，液体体积不应超过试管容积的？', options: ['1/3', '1/2', '2/3', '全部'], answer: 0, explanation: '防止液体沸腾溅出，通常不超过 1/3。' },
    { content: '酒精灯的火焰温度最高的部分是？', options: ['外焰', '内焰', '焰心', '都一样'], answer: 0, explanation: '外焰与氧气接触充分，温度最高，加热应用外焰。' },
    { content: '熄灭酒精灯的正确方法是？', options: ['用灯帽盖灭', '用嘴吹灭', '用水浇灭', '扔在地上踩灭'], answer: 0, explanation: '用嘴吹灭可能引燃灯内酒精，必须用灯帽盖灭。' },
    { content: '量取 10 mL 液体应选用的量筒规格是？', options: ['10 mL', '100 mL', '50 mL', '500 mL'], answer: 0, explanation: '量筒量程越接近所量体积误差越小，选 10 mL。' },
    { content: '天平称量时，药品应放在？', options: ['左盘，右盘放砝码', '右盘，左盘放砝码', '任意盘', '纸上直接放'], answer: 0, explanation: '托盘天平遵循「左物右码」。' },
    { content: '取用少量液体常用的仪器是？', options: ['胶头滴管', '量筒', '托盘天平', '坩埚'], answer: 0, explanation: '胶头滴管用于逐滴滴加少量液体；量筒量取一定体积，托盘天平称质量，坩埚灼烧固体。' },
    { content: '点燃酒精灯的正确操作是？', options: ['用火柴点燃', '用燃着的酒精灯对点', '向燃着的灯内添加酒精', '用嘴吹灭'], answer: 0, explanation: '严禁用燃着的酒精灯引燃另一盏或向燃着的灯内添酒精，熄灭须用灯帽盖灭。' },
    { content: '量取约 10 mL 液体，应选用的量筒规格是？', options: ['10 mL', '50 mL', '100 mL', '500 mL'], answer: 0, explanation: '选与所量体积最接近的量筒可减小误差，量 10 mL 应用 10 mL 量筒。' },
    { content: '过滤操作中不需要用到的仪器是？', options: ['酒精灯', '漏斗', '玻璃棒', '烧杯'], answer: 0, explanation: '过滤需要铁架台、漏斗、烧杯、玻璃棒与滤纸，无需加热，故不用酒精灯。' },
    { content: '固体药品通常保存在哪种试剂瓶中？', options: ['广口瓶', '细口瓶', '滴瓶', '集气瓶'], answer: 0, explanation: '广口瓶瓶口大便于用药匙取固体；液体药品多存于细口瓶。' },
    { content: '给试管中的液体加热时，液体体积一般不超过试管容积的？', options: ['1/3', '1/2', '2/3', '3/4'], answer: 0, explanation: '不超过 1/3 可防止沸腾时液体冲出伤人，管口也不得朝向自己或他人。' },
    { content: '除去 CO₂ 中混有的少量 HCl 气体，宜将混合气通过？', options: ['饱和 NaHCO₃ 溶液', 'NaOH 溶液', '浓硫酸', '澄清石灰水'], answer: 0, explanation: '饱和 NaHCO₃ 能吸收 HCl 且几乎不吸收 CO₂；NaOH 与石灰水会连 CO₂ 一起吸收，浓硫酸只干燥。' },
    { content: '给试管中的固体加热时，试管口应略向下倾斜，原因是？', options: ['防止冷凝水倒流使试管炸裂', '便于观察颜色变化', '使药品受热更均匀', '防止药品挥发'], answer: 0, explanation: '固体中残留水分或反应生成的水蒸气会在管口冷凝，管口略低可避免冷凝水回流到灼热处引起炸裂。' },
    { content: '实验室中，试管的主要用途是？', options: ['吸取和滴加少量液体', '作反应容器（常用于中和滴定、制取气体）', '称量固体药品的质量', '少量试剂的反应容器，也可以直接加热'], answer: 3, explanation: '试管是常用于少量试剂反应并可直接加热的玻璃仪器。' },
    { content: '要完成「少量试剂的反应容器，也可以直接加热」，应选用的仪器是？', options: ['试管', '试管刷', '药匙', '镊子'], answer: 0, explanation: '应选用试管。试管是常用于少量试剂反应并可直接加热的玻璃仪器。' },
    { content: '实验室中，烧杯的主要用途是？', options: ['向反应容器中添加液体', '作反应容器（常用于中和滴定、制取气体）', '洗涤试管等玻璃仪器', '配制溶液和较大量试剂的反应容器，加热时要垫石棉网'], answer: 3, explanation: '烧杯底面大，直接加热会受热不均而炸裂，必须垫石棉网。' },
    { content: '要完成「配制溶液和较大量试剂的反应容器，加热时要垫石棉网」，应选用的仪器是？', options: ['镊子', '分液漏斗', '烧杯', '集气瓶'], answer: 2, explanation: '应选用烧杯。烧杯底面大，直接加热会受热不均而炸裂，必须垫石棉网。' },
    { content: '实验室中，量筒的主要用途是？', options: ['量取液体体积（不能加热、不能作反应容器、不能用来配制或稀释溶液）', '固定和支持各种仪器', '配制溶液和较大量试剂的反应容器，加热时要垫石棉网', '洗涤试管等玻璃仪器'], answer: 0, explanation: '量筒只能用于量取液体体积，受热会变形影响刻度准确性。' },
    { content: '要完成「量取液体体积（不能加热、不能作反应容器、不能用来配制或稀释溶液）」，应选用的仪器是？', options: ['水槽', '量筒', '铁架台', '石棉网'], answer: 1, explanation: '应选用量筒。量筒只能用于量取液体体积，受热会变形影响刻度准确性。' },
    { content: '实验室中，胶头滴管的主要用途是？', options: ['盛放少量液体药品（自带滴管）', '取用粉末状或小颗粒状固体药品', '吸取和滴加少量液体', '向反应容器中添加液体'], answer: 2, explanation: '使用时垂直悬空在容器口上方，不能伸入容器或接触器壁。' },
    { content: '要完成「吸取和滴加少量液体」，应选用的仪器是？', options: ['胶头滴管', '试管夹', '石棉网', '烧杯'], answer: 0, explanation: '应选用胶头滴管。使用时垂直悬空在容器口上方，不能伸入容器或接触器壁。' },
    { content: '实验室中，玻璃棒的主要用途是？', options: ['搅拌、引流或蘸取液体', '量取液体体积（不能加热、不能作反应容器、不能用来配制或稀释溶液）', '使烧杯、烧瓶受热均匀', '夹取蒸发皿或坩埚'], answer: 0, explanation: '溶解时搅拌加速溶解，过滤时引流，蒸发时搅拌防飞溅，测 pH 时蘸取待测液。' },
    { content: '要完成「搅拌、引流或蘸取液体」，应选用的仪器是？', options: ['托盘天平', '玻璃棒', '蒸发皿', '坩埚钳'], answer: 1, explanation: '应选用玻璃棒。溶解时搅拌加速溶解，过滤时引流，蒸发时搅拌防飞溅，测 pH 时蘸取待测液。' },
    { content: '实验室中，酒精灯的主要用途是？', options: ['取用块状固体药品', '实验室常用的加热热源', '分离互不相溶的液体，或控制加液速率', '过滤或向小口容器中加注液体'], answer: 1, explanation: '用外焰加热；火焰分为外焰、内焰、焰心三层，外焰温度最高。' },
    { content: '要完成「实验室常用的加热热源」，应选用的仪器是？', options: ['漏斗', '酒精灯', '托盘天平', '量筒'], answer: 1, explanation: '应选用酒精灯。用外焰加热；火焰分为外焰、内焰、焰心三层，外焰温度最高。' },
    { content: '实验室中，试管夹的主要用途是？', options: ['夹持试管', '盛放固体药品', '收集或贮存少量气体', '盛放液体药品'], answer: 0, explanation: '从试管底部往上套，夹在距管口约 1/3 处。' },
    { content: '要完成「夹持试管」，应选用的仪器是？', options: ['试管夹', '托盘天平', '胶头滴管', '细口瓶'], answer: 0, explanation: '应选用试管夹。从试管底部往上套，夹在距管口约 1/3 处。' },
    { content: '实验室中，铁架台的主要用途是？', options: ['固定和支持各种仪器', '盛放固体药品', '取用块状固体药品', '吸取和滴加少量液体'], answer: 0, explanation: '常与铁圈、铁夹配合，用于固定漏斗、试管等。' },
    { content: '要完成「固定和支持各种仪器」，应选用的仪器是？', options: ['细口瓶', '铁架台', '蒸发皿', '燃烧匙'], answer: 1, explanation: '应选用铁架台。常与铁圈、铁夹配合，用于固定漏斗、试管等。' },
    { content: '实验室中，漏斗的主要用途是？', options: ['少量试剂的反应容器，也可以直接加热', '吸取和滴加少量液体', '夹持试管', '过滤或向小口容器中加注液体'], answer: 3, explanation: '过滤时配合滤纸、玻璃棒使用，遵循「一贴二低三靠」。' },
    { content: '要完成「过滤或向小口容器中加注液体」，应选用的仪器是？', options: ['试管夹', '漏斗', '胶头滴管', '试管'], answer: 1, explanation: '应选用漏斗。过滤时配合滤纸、玻璃棒使用，遵循「一贴二低三靠」。' },
    { content: '实验室中，蒸发皿的主要用途是？', options: ['蒸发浓缩溶液、结晶', '取用块状固体药品', '实验室常用的加热热源', '搅拌、引流或蘸取液体'], answer: 0, explanation: '耐热可直火加热，用坩埚钳取放。' },
    { content: '要完成「蒸发浓缩溶液、结晶」，应选用的仪器是？', options: ['蒸发皿', '滴瓶', '广口瓶', '药匙'], answer: 0, explanation: '应选用蒸发皿。耐热可直火加热，用坩埚钳取放。' },
    { content: '实验室中，坩埚钳的主要用途是？', options: ['夹取蒸发皿或坩埚', '取用粉末状或小颗粒状固体药品', '称量固体药品的质量', '少量试剂的反应容器，也可以直接加热'], answer: 0, explanation: '坩埚钳用于夹取高温器皿，不能用于夹取试管。' },
    { content: '要完成「夹取蒸发皿或坩埚」，应选用的仪器是？', options: ['量筒', '集气瓶', '分液漏斗', '坩埚钳'], answer: 3, explanation: '应选用坩埚钳。坩埚钳用于夹取高温器皿，不能用于夹取试管。' },
    { content: '实验室中，托盘天平的主要用途是？', options: ['称量固体药品的质量', '吸取和滴加少量液体', '分离互不相溶的液体，或控制加液速率', '实验室常用的加热热源'], answer: 0, explanation: '使用时「左物右码」，用镊子取砝码，精确到 0.1 g。' },
    { content: '要完成「称量固体药品的质量」，应选用的仪器是？', options: ['试管', '托盘天平', '试管夹', '锥形瓶'], answer: 1, explanation: '应选用托盘天平。使用时「左物右码」，用镊子取砝码，精确到 0.1 g。' },
    { content: '实验室中，药匙的主要用途是？', options: ['盛放可燃物做气体中燃烧实验', '使烧杯、烧瓶受热均匀', '过滤或向小口容器中加注液体', '取用粉末状或小颗粒状固体药品'], answer: 3, explanation: '取用不同药品时要擦拭干净或换用另一端。' },
    { content: '要完成「取用粉末状或小颗粒状固体药品」，应选用的仪器是？', options: ['量筒', '药匙', '燃烧匙', '分液漏斗'], answer: 1, explanation: '应选用药匙。取用不同药品时要擦拭干净或换用另一端。' },
    { content: '实验室中，镊子的主要用途是？', options: ['取用块状固体药品', '固定和支持各种仪器', '分离互不相溶的液体，或控制加液速率', '向反应容器中添加液体'], answer: 0, explanation: '块状固体用镊子夹取，沿试管壁滑落到试管底部。' },
    { content: '要完成「取用块状固体药品」，应选用的仪器是？', options: ['胶头滴管', '蒸发皿', '镊子', '量筒'], answer: 2, explanation: '应选用镊子。块状固体用镊子夹取，沿试管壁滑落到试管底部。' },
    { content: '实验室中，集气瓶的主要用途是？', options: ['搅拌、引流或蘸取液体', '实验室常用的加热热源', '收集或贮存少量气体', '配制溶液和较大量试剂的反应容器，加热时要垫石棉网'], answer: 2, explanation: '瓶口磨砂配毛玻璃片；不能加热。' },
    { content: '要完成「收集或贮存少量气体」，应选用的仪器是？', options: ['石棉网', '托盘天平', '集气瓶', '玻璃棒'], answer: 2, explanation: '应选用集气瓶。瓶口磨砂配毛玻璃片；不能加热。' },
    { content: '实验室中，水槽的主要用途是？', options: ['收集或贮存少量气体', '洗涤试管等玻璃仪器', '排水法收集气体时盛水', '固定和支持各种仪器'], answer: 2, explanation: '与集气瓶配合进行排水集气。' },
    { content: '要完成「排水法收集气体时盛水」，应选用的仪器是？', options: ['水槽', '试管', '蒸发皿', '长颈漏斗'], answer: 0, explanation: '应选用水槽。与集气瓶配合进行排水集气。' },
    { content: '实验室中，长颈漏斗的主要用途是？', options: ['搅拌、引流或蘸取液体', '吸取和滴加少量液体', '取用粉末状或小颗粒状固体药品', '向反应容器中添加液体'], answer: 3, explanation: '用于气体发生装置时，下端管口必须伸入液面以下形成液封。' },
    { content: '要完成「向反应容器中添加液体」，应选用的仪器是？', options: ['试管夹', '蒸发皿', '长颈漏斗', '细口瓶'], answer: 2, explanation: '应选用长颈漏斗。用于气体发生装置时，下端管口必须伸入液面以下形成液封。' },
    { content: '实验室中，分液漏斗的主要用途是？', options: ['搅拌、引流或蘸取液体', '盛放固体药品', '固定和支持各种仪器', '分离互不相溶的液体，或控制加液速率'], answer: 3, explanation: '上口有活塞可控制液体滴加速度，也可用于萃取分液。' },
    { content: '要完成「分离互不相溶的液体，或控制加液速率」，应选用的仪器是？', options: ['分液漏斗', '漏斗', '胶头滴管', '长颈漏斗'], answer: 0, explanation: '应选用分液漏斗。上口有活塞可控制液体滴加速度，也可用于萃取分液。' },
    { content: '实验室中，锥形瓶的主要用途是？', options: ['固定和支持各种仪器', '排水法收集气体时盛水', '作反应容器（常用于中和滴定、制取气体）', '少量试剂的反应容器，也可以直接加热'], answer: 2, explanation: '锥形瓶可作反应容器，滴定时振荡方便，不能直接加热液体沸腾。' },
    { content: '要完成「作反应容器（常用于中和滴定、制取气体）」，应选用的仪器是？', options: ['酒精灯', '长颈漏斗', '锥形瓶', '试管刷'], answer: 2, explanation: '应选用锥形瓶。锥形瓶可作反应容器，滴定时振荡方便，不能直接加热液体沸腾。' },
    { content: '实验室中，广口瓶的主要用途是？', options: ['盛放固体药品', '量取液体体积（不能加热、不能作反应容器、不能用来配制或稀释溶液）', '实验室常用的加热热源', '盛放可燃物做气体中燃烧实验'], answer: 0, explanation: '瓶口大，便于用药匙或镊子取用固体。' },
    { content: '要完成「盛放固体药品」，应选用的仪器是？', options: ['锥形瓶', '广口瓶', '量筒', '试管刷'], answer: 1, explanation: '应选用广口瓶。瓶口大，便于用药匙或镊子取用固体。' },
    { content: '实验室中，细口瓶的主要用途是？', options: ['盛放液体药品', '搅拌、引流或蘸取液体', '蒸发浓缩溶液、结晶', '过滤或向小口容器中加注液体'], answer: 0, explanation: '倾倒时标签向手心，防止残液腐蚀标签。' },
    { content: '要完成「盛放液体药品」，应选用的仪器是？', options: ['胶头滴管', '细口瓶', '烧杯', '分液漏斗'], answer: 1, explanation: '应选用细口瓶。倾倒时标签向手心，防止残液腐蚀标签。' },
    { content: '实验室中，滴瓶的主要用途是？', options: ['实验室常用的加热热源', '向反应容器中添加液体', '盛放少量液体药品（自带滴管）', '取用块状固体药品'], answer: 2, explanation: '滴瓶上的滴管专用，用后不用清洗直接插回。' },
    { content: '要完成「盛放少量液体药品（自带滴管）」，应选用的仪器是？', options: ['分液漏斗', '试管', '滴瓶', '锥形瓶'], answer: 2, explanation: '应选用滴瓶。滴瓶上的滴管专用，用后不用清洗直接插回。' },
    { content: '实验室中，石棉网的主要用途是？', options: ['实验室常用的加热热源', '过滤或向小口容器中加注液体', '使烧杯、烧瓶受热均匀', '固定和支持各种仪器'], answer: 2, explanation: '垫在烧杯下面使受热均匀，防止炸裂。' },
    { content: '要完成「使烧杯、烧瓶受热均匀」，应选用的仪器是？', options: ['石棉网', '分液漏斗', '锥形瓶', '坩埚钳'], answer: 0, explanation: '应选用石棉网。垫在烧杯下面使受热均匀，防止炸裂。' },
    { content: '实验室中，燃烧匙的主要用途是？', options: ['使烧杯、烧瓶受热均匀', '盛放液体药品', '盛放可燃物做气体中燃烧实验', '夹取蒸发皿或坩埚'], answer: 2, explanation: '如铁丝、硫、红磷在集气瓶中燃烧的实验。' },
    { content: '要完成「盛放可燃物做气体中燃烧实验」，应选用的仪器是？', options: ['玻璃棒', '镊子', '蒸发皿', '燃烧匙'], answer: 3, explanation: '应选用燃烧匙。如铁丝、硫、红磷在集气瓶中燃烧的实验。' },
    { content: '实验室中，试管刷的主要用途是？', options: ['洗涤试管等玻璃仪器', '蒸发浓缩溶液、结晶', '量取液体体积（不能加热、不能作反应容器、不能用来配制或稀释溶液）', '过滤或向小口容器中加注液体'], answer: 0, explanation: '配合水冲洗使用，判断洗净标准是内壁水膜均匀、不成股不聚滴。' },
    { content: '要完成「洗涤试管等玻璃仪器」，应选用的仪器是？', options: ['试管夹', '广口瓶', '试管刷', '集气瓶'], answer: 2, explanation: '应选用试管刷。配合水冲洗使用，判断洗净标准是内壁水膜均匀、不成股不聚滴。' },
    { content: '点燃酒精灯的正确方法是？', options: ['用嘴吹着点燃', '用燃着的酒精灯对点', '向燃着的灯内添加酒精后点燃', '用火柴点燃'], answer: 3, explanation: '绝对禁止用燃着的酒精灯引燃另一盏，以免酒精洒出引起火灾。' },
    { content: '向酒精灯内添加酒精的正确做法是？', options: ['把酒精灯加满', '燃着时直接添加', '正对着火焰倒入', '熄灭后用漏斗添加，不超过容积的 2/3'], answer: 3, explanation: '酒精易燃，添加时必须熄灯，且不超过 2/3、不少于 1/4。' },
    { content: '用酒精灯加热时应该用？', options: ['外焰加热', '任意部位', '焰心加热', '内焰加热'], answer: 0, explanation: '外焰与空气接触充分、燃烧完全，温度最高。' },
    { content: '给试管中的液体加热，液体体积不能超过试管容积的？', options: ['1/3', '3/4', '1/2', '2/3'], answer: 0, explanation: '液体过多沸腾时容易冲出试管伤人。' },
    { content: '给试管中的固体加热时，试管口应？', options: ['略向上倾斜', '对准自己观察', '略向下倾斜', '保持水平'], answer: 2, explanation: '防止冷凝水回流到试管底部使试管炸裂。' },
    { content: '量筒读数时视线应？', options: ['与凹液面最低处保持水平', '俯视液面读数', '仰视液面读数', '与液面最高处平齐'], answer: 0, explanation: '俯视读数偏大、仰视偏小；平视凹液面最低处才准确。' },
    { content: '下列关于量筒使用的说法正确的是？', options: ['只能用来量取液体体积', '可以在量筒中溶解配制溶液', '可以给量筒加热', '可以在量筒中进行化学反应'], answer: 0, explanation: '量筒受热会变形使刻度不准，也不能作反应容器。' },
    { content: '用托盘天平称量药品时的规则是？', options: ['左码右物', '药品直接放在托盘上', '左物右码', '随意放置'], answer: 2, explanation: '「左物右码」；药品不能直接放在托盘上，一般垫纸或放玻璃器皿。' },
    { content: '取用砝码应该使用？', options: ['坩埚钳', '镊子', '药匙', '手直接拿取'], answer: 1, explanation: '手上汗渍会腐蚀砝码使其质量改变，必须用镊子。' },
    { content: '胶头滴管向容器中滴加液体时应？', options: ['倒持滴管', '接触容器内壁', '伸入容器内部', '垂直悬空在容器口上方'], answer: 3, explanation: '伸入或接触会污染滴管和药品；倒持会使药液流入胶头腐蚀胶帽。' },
    { content: '滴管吸取一种药液后（非滴瓶滴管）再用之前应该？', options: ['用嘴吹洗', '倒持在实验台上', '直接换吸其他药品', '立即用清水冲洗干净'], answer: 3, explanation: '不清洗会污染另一种药品；滴瓶上的滴管是专用的，不用清洗。' },
    { content: '从细口瓶倾倒液体药品时应该？', options: ['标签朝下', '瓶塞正放在桌面上', '瓶塞倒放，标签向手心，瓶口紧挨容器口', '瓶口远离容器口悬空倒'], answer: 2, explanation: '瓶塞倒放防止污染瓶塞和药品；标签向手心防止残液流下腐蚀标签。' },
    { content: '取用粉末状固体药品应该使用？', options: ['用手抓取', '药匙或纸槽，试管横放送入底部', '直接倒入竖直的试管', '用镊子'], answer: 1, explanation: '粉末状药品用药匙或纸槽，把试管横放，送入底部再竖立，防止沾在管口管壁。' },
    { content: '取用块状固体药品应该？', options: ['用镊子夹取，放在横放的试管口使其缓缓滑落', '直接扔进试管', '竖直投入试管', '用药匙'], answer: 0, explanation: '竖直投入会砸破试管底部。' },
    { content: '闻气体气味的正确方法是？', options: ['用嘴尝少量', '用手在瓶口轻轻扇动，使少量气体飘入鼻孔', '凑到瓶口用力深吸', '猛吸一口'], answer: 1, explanation: '有毒气体直接深吸会伤害呼吸道，严禁品尝任何药品。' },
    { content: '实验剩余的药品应该？', options: ['随意丢入垃圾桶', '倒入下水道', '放入指定的容器', '放回原试剂瓶'], answer: 2, explanation: '放回原瓶会污染瓶内药品，必须放入指定容器。' },
    { content: '过滤时玻璃棒的作用是？', options: ['搅拌加快过滤', '引流', '捣碎滤渣', '固定滤纸'], answer: 1, explanation: '玻璃棒靠在三层滤纸一侧，让液体沿棒缓缓流下，防止溅出和冲破滤纸。' },
    { content: '蒸发时玻璃棒不断搅拌的目的是？', options: ['防止局部温度过高，造成液滴飞溅', '测定温度', '加快蒸发速度为主', '引流'], answer: 0, explanation: '搅拌使液体受热均匀，防止飞溅伤人和损失溶质。' },
    { content: '实验室收集二氧化碳应采用？', options: ['排水法', '向上排空气法', '排稀盐酸法', '向下排空气法'], answer: 1, explanation: 'CO₂ 密度比空气大且能溶于水，故只能向上排空气法收集。' },
    { content: '检验某气体是二氧化碳的方法是？', options: ['通入澄清石灰水，石灰水变浑浊', '将带火星的木条伸入瓶中', '将燃着的木条伸入瓶中观察', '用湿润的紫色石蕊试纸看是否变红'], answer: 0, explanation: '石灰水变浑浊是 CO₂ 的特征反应；燃着木条熄灭可能是氮气等，不专一。' },
    { content: '检验一瓶无色气体是氧气的方法是？', options: ['将燃着的木条伸入，火焰立即熄灭', '通入澄清石灰水，变浑浊', '将带火星的木条伸入瓶中，木条复燃', '用湿润的石蕊试纸，变红'], answer: 2, explanation: '氧气能使带火星的木条复燃，这是检验氧气的标准方法。' },
    { content: '酒精洒在桌面上燃烧起来，应该？', options: ['用嘴吹灭', '立即用湿抹布盖灭', '用水浇灭', '跑开求助'], answer: 1, explanation: '湿抹布隔绝空气并降温；酒精密度比水小，用水浇会使火焰随水流蔓延。' },
    { content: '给烧杯加热时应该？', options: ['垫上石棉网', '焰心加热', '用试管夹夹着加热', '直接用外焰加热'], answer: 0, explanation: '烧杯底面积大，直接加热受热不均容易炸裂。' },
    { content: '给试管里的液体加热时，试管口应该？', options: ['不能对着自己或他人', '任意方向', '对着自己便于观察', '对准同桌观察'], answer: 0, explanation: '液体沸腾可能喷出伤人，管口必须斜向上且不对人。' },
    { content: '加热后的试管应该？', options: ['立即用手摸', '不用冷却直接扔掉', '冷却后再洗涤，不能立即用冷水冲洗', '立即放入冷水降温'], answer: 2, explanation: '骤冷会使玻璃炸裂，也要防止烫伤。' },
    { content: '直接用手拿药品的错误在于？', options: ['完全没有危害', '只是弄脏手', '只是不卫生', '可能腐蚀皮肤或污染药品'], answer: 3, explanation: '许多药品有腐蚀性或毒性，且手上的污物会污染药品。' },
    { content: '实验室取用药品的「三不」原则是？', options: ['不能加热、不能混合、不能倾倒', '不能看、不能闻、不能称量', '不能触摸仪器、不能用水、不能开灯', '不能用手接触、不能尝味道、不能把鼻孔凑到容器口闻气味'], answer: 3, explanation: '三不原则是实验室安全的基本要求，闻气体要扇闻。' },
    { content: '实验室用高锰酸钾制氧气可选用的收集方法是？', options: ['排水法或向上排空气法', '只能用排空气法', '排稀酸法', '向下排空气法'], answer: 0, explanation: '氧气不易溶于水（排水法），密度略大于空气（向上排空气法）。' },
    { content: '实验室收集氧气不宜采用向下排空气法，原因是？', options: ['氧气易溶于水', '氧气密度比空气大', '氧气会与空气反应', '氧气有毒'], answer: 1, explanation: '密度比空气大的气体用向上排空气法，比空气小的才用向下排空气法。' },
    { content: '实验室收集二氧化碳采用向上排空气法的原因是？', options: ['二氧化碳密度比空气小', '二氧化碳密度比空气大且能溶于水', '二氧化碳有毒', '二氧化碳不易溶于水'], answer: 1, explanation: '能溶于水所以不用排水法，密度大于空气所以瓶口向上。' },
    { content: '实验室用锌和稀硫酸制氢气的发生装置类型是？', options: ['液液加热型装置', '固液常温型装置', '固固加热型装置', '固体加热型装置'], answer: 1, explanation: '锌粒与稀硫酸常温反应，与过氧化氢制氧气同一类装置。' },
    { content: '实验室制氢气收集方法正确的是？', options: ['向上排空气法', '只能用排水法', '排水法或向下排空气法', '排稀酸法'], answer: 2, explanation: '氢气难溶于水、密度比空气小，故可用排水法或向下排空气法。' },
    { content: '氧气可以用排水法收集，是因为？', options: ['氧气没有颜色', '氧气不易溶于水', '氧气密度比水大', '氧气不会与水反应放出热量'], answer: 1, explanation: '不易溶于水的气体都可用排水法收集，收集的气体较纯。' },
    { content: '除去水中不溶的泥沙，最常用的方法是？', options: ['蒸馏', '蒸发结晶', '过滤', '分液'], answer: 2, explanation: '不溶性固体与液体分离用过滤。' },
    { content: '从氯化钠溶液中获得氯化钠晶体，最适宜的方法是？', options: ['冷却热饱和溶液', '蒸发结晶', '蒸馏', '过滤'], answer: 1, explanation: 'NaCl 溶解度受温度影响小，蒸发溶剂即可结晶。' },
    { content: '把海水淡化为淡水，最常用的方法是？', options: ['蒸发结晶', '过滤', '沉淀', '蒸馏'], answer: 3, explanation: '蒸馏利用沸点差异，水蒸气冷凝为淡水，盐留在残液。' },
    { content: '分离互不相溶的油和水，方法是？', options: ['分液', '过滤', '蒸馏', '蒸发'], answer: 0, explanation: '油水静置分层，用分液漏斗分离。' },
    { content: '自来水中含有可溶性钙镁化合物，属于？', options: ['单质', '纯净物', '氧化物', '混合物'], answer: 3, explanation: '自来水含水和多种溶解矿物质，是混合物。' },
    { content: '用蒸馏方法制得的蒸馏水属于？', options: ['混合物', '纯净物', '乳浊液', '悬浊液'], answer: 1, explanation: '蒸馏水只含水一种物质，是纯净物。' },
    { content: '用蒸馏法分离混合物利用的性质是？', options: ['各成分颜色不同', '各成分密度一定不同', '各成分气味不同', '各成分沸点不同'], answer: 3, explanation: '蒸馏利用沸点差异把互溶液体分开。' },
    { content: '配制溶液时，把氯化钠固体溶解在水中用玻璃棒搅拌，目的是？', options: ['防止飞溅', '加速溶解', '引流', '增大溶解度'], answer: 1, explanation: '搅拌加快溶质扩散速度，但不能增大溶解度。' },
    { content: '酸液溅入眼睛的正确处理方法是？', options: ['立即用大量水冲洗，边洗边眨眼', '滴入氢氧化钠溶液中和', '用手揉眼睛', '不处理，等自己恢复'], answer: 0, explanation: '大量水冲洗稀释酸液；绝不能用强碱中和，会造成二次伤害。' },
    { content: '浓硫酸沾到皮肤上，正确的处理是？', options: ['先用干布拭去，再用大量水冲洗，最后涂 3%～5% 碳酸氢钠溶液', '用氢氧化钠中和', '涂硼酸溶液', '直接用大量水冲洗'], answer: 0, explanation: '浓硫酸遇水放热，先拭去再冲洗；碳酸氢钠中和残酸（碱沾皮肤则涂硼酸）。' },
    { content: '下列实验室行为正确的是？', options: ['把废液直接倒入下水道', '在实验室吃东西', '实验完成后洗手离开', '闻气体时凑近深吸'], answer: 2, explanation: '实验后必须洗手；废液倒入指定容器；闻气体要扇闻。' },
    { content: '点燃氢气等可燃性气体前，必须先？', options: ['加热试管', '检验气体的颜色', '测量气体体积', '检验气体的纯度'], answer: 3, explanation: '不纯的可燃气体点燃可能爆炸。' },
    { content: '实验桌上酒精灯被打翻起火，最快捷的灭火方法是？', options: ['用嘴吹', '用水冲', '用湿抹布盖灭', '用书本扇'], answer: 2, explanation: '湿抹布隔绝空气并降温；酒精随水流动反而扩大火面。' },
    { content: '下列加热操作安全的是？', options: ['试管口对着同学观察现象', '加热时用手扶试管口', '把试管口对准酒精灯焰心', '试管口不对着自己和他人'], answer: 3, explanation: '液体沸腾喷出会伤人。' },
    { content: '不能用来作为反应容器的仪器是？', options: ['锥形瓶', '量筒', '烧杯', '试管'], answer: 1, explanation: '量筒只能量取液体体积。' },
    { content: '实验室里的药品，正确的做法是？', options: ['多取一些带回家做实验', '用手直接抓取', '凭感觉随意取用', '按实验要求取用，不取多余'], answer: 3, explanation: '药品按需取用，不得私自带出实验室。' },
    { content: '用试管加热液体完毕后，正确的做法是？', options: ['立即用手拿去称量', '直接放到书本上', '立即用冷水冲洗', '放在试管架上自然冷却'], answer: 3, explanation: '骤冷会炸裂试管，烫伤也会发生。' },
    { content: '向燃着的酒精灯里添加酒精的危险性在于？', options: ['酒精挥发太快', '酒精洒出被引燃，引起火灾', '只是浪费酒精', '火焰温度降低'], answer: 1, explanation: '酒精易燃，火焰可能沿洒出的酒精蔓延，造成火灾。' },
  ],
  'lab_dock:2': [
    { content: '稀释浓硫酸的正确操作是？', options: ['把水沿器壁缓缓倒入浓硫酸中', '把浓硫酸沿器壁缓缓倒入水中并不断搅拌', '两者同时快速混合', '先加热再混合'], answer: 1, explanation: '浓硫酸密度大且溶解放热，必须「酸入水、沿器壁、慢慢倒、不断搅」。' },
    { content: '过滤操作中的「三靠」不包括？', options: ['烧杯口紧靠玻璃棒', '玻璃棒下端轻靠三层滤纸一侧', '漏斗下端管口紧靠烧杯内壁', '滤纸边缘紧靠漏斗口'], answer: 3, explanation: '三靠指烧杯口靠玻璃棒、玻璃棒靠三层滤纸、漏斗下端靠烧杯内壁；滤纸边缘应低于漏斗边缘。' },
    { content: '检查装置气密性的常用方法是？', options: ['直接加热', '把导管一端浸入水中，用手紧握容器外壁看是否有气泡', '倒入大量水', '用嘴吹气'], answer: 1, explanation: '手握使容器内气体受热膨胀，导管口冒气泡说明装置气密性良好。' },
    { content: '用托盘天平称量物体时，应遵循？', options: ['左码右物', '左物右码', '任意放置', '先加砝码再放物体'], answer: 1, explanation: '托盘天平使用规则为「左物右码」，加砝码先大后小。' },
    { content: '给试管里的固体加热时，试管口应？', options: ['略向上倾斜', '略向下倾斜', '竖直向上', '水平放置'], answer: 1, explanation: '略向下倾斜可防止冷凝水倒流回热的试管底部导致炸裂。' },
    { content: '过滤操作中玻璃棒的作用是？', options: ['引流', '搅拌加速溶解', '转移固体', '测定 pH'], answer: 0, explanation: '过滤时玻璃棒靠在三层滤纸处起引流作用。' },
    { content: '蒸发结晶时当出现较多固体时应？', options: ['停止加热用余热蒸干', '继续加热至完全干', '加水稀释', '立即倒出'], answer: 0, explanation: '出现大量固体时停止加热，利用余热蒸干，防止固体飞溅。' },
    { content: '检验氧气的方法是？', options: ['带火星的木条复燃', '澄清石灰水变浑浊', '紫色石蕊变红', '燃着的木条熄灭'], answer: 0, explanation: '氧气能使带火星的木条复燃。' },
    { content: '检验二氧化碳的方法是？', options: ['通入澄清石灰水变浑浊', '带火星木条复燃', '湿润石蕊纸花变蓝', '闻气味'], answer: 0, explanation: 'CO2 使澄清石灰水变浑浊是其特征检验法。' },
    { content: '浓硫酸稀释的正确操作是？', options: ['酸沿器壁慢慢注入水中并搅拌', '水注入酸中', '直接混合', '加热混合'], answer: 0, explanation: '浓硫酸密度大、溶解放热，必须酸入水并不断搅拌；水入酸会暴沸溅出。' },
    { content: 'pH 试纸的正确使用方法是？', options: ['用玻璃棒蘸待测液点在试纸上', '试纸伸入溶液', '先用水润湿试纸', '用手指蘸取'], answer: 0, explanation: '试纸不能伸入溶液，也不能先润湿（会稀释待测液）。' },
    { content: '过滤操作「二低」指的是？', options: ['滤纸边缘低于漏斗边缘、液面低于滤纸边缘', '液面低于漏斗边缘、滤纸低于烧杯口', '烧杯口低于漏斗、玻璃棒低于滤纸', '滤纸低于液面、漏斗低于烧杯'], answer: 0, explanation: '「二低」防止液体从滤纸与漏斗之间或滤纸上方直接流下，保证过滤效果。' },
    { content: '蒸发结晶时用玻璃棒不断搅拌的主要目的是？', options: ['防止局部过热造成液滴飞溅', '增大溶质的溶解度', '使溶液变浑浊', '降低液体沸点'], answer: 0, explanation: '搅拌使受热均匀，避免局部过热导致液滴飞溅；接近蒸干时应利用余热蒸干。' },
    { content: '配制一定溶质质量分数溶液时，称量固体溶质使用？', options: ['托盘天平', '量筒', '胶头滴管', '温度计'], answer: 0, explanation: '固体质量用天平称量，液体体积用量筒量取，胶头滴管用于定容或滴加。' },
    { content: '从海水中获取淡水最常用的方法是？', options: ['蒸馏', '过滤', '蒸发结晶', '沉淀'], answer: 0, explanation: '蒸馏通过汽化再冷凝把水与溶解的盐分离，是海水淡化的经典方法；过滤无法除去溶解盐。' },
    { content: '涉及气体的实验，检查装置气密性应在什么时机进行？', options: ['装入药品之前', '装入药品之后', '开始加热之后', '收集满气体之后'], answer: 0, explanation: '先查气密性再装药品，可避免漏气造成药品浪费或实验失败。' },
    { content: '用排水法收集气体，要求该气体具有的性质是？', options: ['不易溶于水且不与水反应', '密度一定比空气大', '易溶于水', '一定没有颜色'], answer: 0, explanation: '排水法适用于难溶或不易溶于水、且不与水反应的气体，如 O₂、H₂、CH₄。' },
    { content: '除去 NaCl 溶液中混有的少量 Na₂CO₃，可加入适量的？', options: ['稀盐酸', '浓硫酸', '澄清石灰水', '氯化钡溶液'], answer: 0, explanation: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑，只生成原溶质与气体、水，不引入新杂质。' },
    { content: '用量筒量取液体时，若俯视读数，所得读数与真实体积相比？', options: ['读数偏大', '读数偏小', '完全相等', '无法确定'], answer: 0, explanation: '量筒刻度自下而上增大，俯视时视线偏高，读数比实际体积偏大（仰视则偏小）。' },
    { content: '给试管加热前的正确操作是？', options: ['先来回移动试管预热，再固定加热', '不需要预热', '直接固定在药品部位大火加热', '先集中加热再预热'], answer: 0, explanation: '预热使试管受热均匀，防止局部骤热炸裂。' },
    { content: '称量易潮解、有腐蚀性的药品（如氢氧化钠）时应？', options: ['直接放在托盘上称量', '用手托着称量', '直接放在纸上称量', '放在玻璃器皿（如小烧杯）中称量'], answer: 3, explanation: '氢氧化钠易潮解且腐蚀性强，会腐蚀托盘，必须放在玻璃器皿中快速称量。' },
    { content: '过滤操作中遵循的原则是？', options: ['一贴、二低、三靠', '直接把液体倒入漏斗', '用玻璃棒在漏斗内搅拌', '滤纸边缘高于漏斗边缘'], answer: 0, explanation: '一贴（滤纸贴漏斗）、二低（滤纸低于漏斗口、液面低于滤纸）、三靠（烧杯靠玻璃棒、玻璃棒靠三层滤纸、漏斗下端靠烧杯内壁）。' },
    { content: '蒸发结晶时停止加热的正确时机是？', options: ['出现较多固体时停止加热，利用余热蒸干', '一开始就不加热', '把水完全蒸干再停止加热', '刚出现少量固体就停止'], answer: 0, explanation: '全部蒸干会使固体因过热飞溅，余热蒸干既安全又充分利用热量。' },
    { content: '检查装置气密性的正确做法是？', options: ['先装药品再检查气密性', '收集满气体后检查', '开始加热后再检查', '连接装置，把导管口放入水中，用手紧握试管观察'], answer: 3, explanation: '手握试管使内部空气受热膨胀，导管口有气泡冒出说明气密性良好；须在装药品前检查。' },
    { content: '用排水法收集氧气，开始收集的正确时机是？', options: ['停止加热后再收集', '加热前就开始收集', '气泡连续并比较均匀地冒出时', '导管口一有气泡就立即收集'], answer: 2, explanation: '刚开始排出的是装置内的空气，气泡连续均匀时才是较纯的氧气。' },
    { content: '用高锰酸钾制氧气结束时，正确的操作顺序是？', options: ['顺序无所谓', '先把导管移出水面，再熄灭酒精灯', '两者同时进行', '先熄灭酒精灯，再移出导管'], answer: 1, explanation: '先熄灯会使试管内温度降低、压强减小，水槽中的水倒吸入热试管使其炸裂。' },
    { content: '用高锰酸钾制氧气时，试管口要放一小团棉花，目的是？', options: ['催化分解', '吸收水蒸气', '防止加热时高锰酸钾粉末进入导管', '过滤氧气'], answer: 2, explanation: '高锰酸钾粉末会随气流进入导管堵塞导管或使水槽中水变红。' },
    { content: '验满一瓶二氧化碳的正确方法是？', options: ['将燃着的木条放在瓶口，火焰熄灭则已满', '倒入澄清石灰水观察', '把带火星的木条伸入瓶中', '把燃着的木条伸入瓶中'], answer: 0, explanation: '验满必须在瓶口进行；伸入瓶内只能证明瓶中有气体，不能证明已收集满。' },
    { content: '点燃氢气前必须进行的操作是？', options: ['先向氢气中通入氧气', '先检验氢气的纯度', '直接点燃大量氢气', '先加热试管'], answer: 1, explanation: '不纯的氢气点燃可能发生爆炸，必须先验纯。' },
    { content: '稀酸溅到皮肤上的处理方法是？', options: ['立即用大量水冲洗，再涂 3%～5% 的碳酸氢钠溶液', '用干抹布用力擦掉', '不处理等它自己好', '用氢氧化钠溶液中和'], answer: 0, explanation: '大量水冲稀释酸液，弱碱性碳酸氢钠溶液中和残余酸。' },
    { content: '用 pH 试纸测定溶液 pH 的正确方法是？', options: ['先把试纸用水润湿再蘸取', '把 pH 试纸直接浸入待测液', '用手蘸取滴在试纸上', '用玻璃棒蘸取待测液滴在干燥的 pH 试纸上，与标准比色卡对照'], answer: 3, explanation: '试纸浸入会污染试剂；先润湿相当于稀释待测液，测得 pH 会偏离真实值。' },
    { content: '玻璃仪器洗涤干净的标志是？', options: ['内壁附着的水既不聚成水滴，也不成股流下', '透明能看见对面', '闻起来没有气味', '内壁完全干燥'], answer: 0, explanation: '水膜均匀附着说明油污已除净。' },
    { content: '使用试管夹的正确方法是？', options: ['从试管底部往上套，夹在距管口约 1/3 处', '夹在试管底部', '从试管口往下套', '加热时手按住短柄'], answer: 0, explanation: '从底部往上套防止夹碎管口杂物落入试管；夹在近管口 1/3 处便于加热又不易滑落。' },
    { content: '做铁丝在氧气中燃烧实验时，集气瓶底预先放少量水或细沙的目的是？', options: ['冷却氧气', '防止高温熔化物溅落炸裂瓶底', '增加氧气浓度', '吸收生成物'], answer: 1, explanation: '铁燃烧的熔化物温度很高，直接落到瓶底会使集气瓶炸裂。' },
    { content: '用长颈漏斗向气体发生装置中加液体时，下端管口必须？', options: ['伸入液面以下形成液封', '紧贴容器底部', '在液面以上', '接上橡胶塞'], answer: 0, explanation: '液封防止生成的气体从长颈漏斗口逸出。' },
    { content: '用洗气瓶除去气体中杂质时，气流方向应该？', options: ['随意连接', '长导管进气，短导管出气', '两根都作进气口', '短导管进气，长导管出气'], answer: 1, explanation: '长管进气使气体与吸收液充分接触，净化后从短管导出。' },
    { content: '用托盘天平称量时添加砝码的顺序是？', options: ['随意添加', '先小后大', '先移游码再加砝码', '先大后小，最后移动游码'], answer: 3, explanation: '先大后小便于快速逼近目标质量，最后用游码微调。' },
    { content: '给试管中的固体加热时试管口略向下倾斜，是为了？', options: ['使药品受热更均匀', '防止冷凝水回流到热的试管底部，使试管炸裂', '防止药品挥发', '便于观察药品颜色变化'], answer: 1, explanation: '固体中的湿存水或反应生成的水蒸气在管口冷凝后回流到灼热处会使试管炸裂。' },
    { content: '给试管中的液体加热时液体不超过容积 1/3，是为了？', options: ['使受热更快', '防止液体沸腾时冲出试管伤人', '防止试管炸裂', '便于用试管夹夹持'], answer: 1, explanation: '液体过多，沸腾时容易喷出。' },
    { content: '加热前先预热试管，是为了？', options: ['节约燃料', '提高加热温度', '让药品充分混合', '使试管受热均匀，防止炸裂'], answer: 3, explanation: '玻璃骤热会因内外温差大而炸裂。' },
    { content: '酒精灯内酒精不超过容积 2/3，是为了？', options: ['防止酒精溢出引发火灾', '便于添加酒精', '防止酒精挥发', '使火焰更旺'], answer: 0, explanation: '酒精太多，倾斜或移动时容易洒出着火。' },
    { content: '倾倒液体时标签朝向手心，是为了？', options: ['防止瓶口残留的药液流下腐蚀标签', '防止瓶塞滑落', '便于看清标签', '防止药液洒出'], answer: 0, explanation: '残液流下会腐蚀标签，导致以后无法辨认药品。' },
    { content: '取下瓶塞倒放在桌面上，是为了？', options: ['防止瓶塞沾上桌面杂质污染瓶内药品', '防止瓶塞受潮', '防止瓶塞滚落摔碎', '方便拿取'], answer: 0, explanation: '正放会使桌面杂质粘在瓶塞上，塞回后污染药品。' },
    { content: '胶头滴管滴加液体时垂直悬空，是为了？', options: ['防止液体飞溅', '加快滴加速度', '使液滴更大', '防止滴管接触容器壁污染滴管和试剂'], answer: 3, explanation: '接触器壁或伸入液面会把杂质带回试剂瓶污染整瓶药品。' },
    { content: '稀释浓硫酸时把酸注入水中并不断搅拌，是为了？', options: ['使反应更充分', '降低硫酸浓度为主', '使产生的热量迅速散失，防止酸液沸腾飞溅', '加快溶解速度'], answer: 2, explanation: '浓硫酸稀释放出大量热；酸入水加搅拌可及时散热，若水入酸，水浮在酸面上沸腾飞溅十分危险。' },
    { content: '用外焰加热是因为？', options: ['内焰温度最高', '外焰与空气接触充分，燃烧完全，温度最高', '焰心最稳定', '外焰离药品更近'], answer: 1, explanation: '酒精灯火焰外焰温度最高，内焰次之，焰心温度最低。' },
    { content: '蒸发时利用余热蒸干剩余少量液体，是为了？', options: ['防止固体因过热而飞溅，同时节约能源', '防止蒸发皿炸裂', '加快蒸发', '使晶体更纯净'], answer: 0, explanation: '直接蒸干会使固体迸溅造成损失。' },
    { content: '用高锰酸钾制氧气时试管口放棉花，是为了？', options: ['吸收水蒸气', '防止加热时高锰酸钾粉末随气流进入导管', '催化反应', '过滤杂质气体'], answer: 1, explanation: '粉末进入导管会堵塞导管或污染水槽中的水。' },
    { content: '制氧气结束时先撤导管再熄灭酒精灯，是为了？', options: ['防止酒精灯炸裂', '防止水槽中的水倒吸入热试管使其炸裂', '防止氧气逸出', '节约药品'], answer: 1, explanation: '先熄灯会使装置内气体收缩、压强减小，水被倒吸。' },
    { content: '给烧杯加热垫石棉网，是为了？', options: ['防止火焰熄灭', '提高温度', '使烧杯受热均匀，防止炸裂', '防止烧杯滑动'], answer: 2, explanation: '烧杯底大而薄，直接加热局部过热会炸裂。' },
    { content: '用长颈漏斗制气体时下端管口插入液面以下，是为了？', options: ['便于添加固体', '加快产生气体', '防止液体倒流', '形成液封，防止气体从漏斗口逸出'], answer: 3, explanation: '没有液封，生成的气体会从漏斗上部跑掉，收集不到气体。' },
    { content: '检验装置气密性要在装药品之前进行，是为了？', options: ['防止药品变质', '加快反应', '避免装置漏气导致实验失败或浪费药品', '为了美观'], answer: 2, explanation: '气密性不好，反应产生的气体收集不到，还浪费药品。' },
    { content: '过滤时漏斗下端管口紧靠烧杯内壁，是为了？', options: ['使滤液更纯净', '防止漏斗倾倒', '防止滤纸破损', '防止滤液溅出，并使液流沿壁流下加快过滤'], answer: 3, explanation: '三靠之一：漏斗下端靠烧杯内壁可防飞溅并形成虹吸加快流速。' },
    { content: '实验室用高锰酸钾制氧气的发生装置类型是？', options: ['无需装置', '液液加热型装置', '固体加热型装置', '固液常温型装置'], answer: 2, explanation: '反应物是固体且需要加热，试管口略向下倾斜。' },
    { content: '实验室用过氧化氢溶液和二氧化锰制氧气的发生装置类型是？', options: ['固液常温型装置', '固体加热型装置', '通电型装置', '排水型装置'], answer: 0, explanation: '液体药品与固体催化剂在常温下反应，用锥形瓶或试管加长颈漏斗。' },
    { content: '实验室用石灰石和稀盐酸制二氧化碳的化学方程式是？', options: ['CaCO₃ + H₂SO₄ → CaSO₄ + H₂O + CO₂↑', 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑', 'CaCO₃ + HCl → CaCl₂ + H₂O + CO₂↑', 'CaCO₃ + 2HCl → CaCl₂ + H₂O₂ + CO₂↑'], answer: 1, explanation: '大理石主要成分碳酸钙与盐酸反应，注意配平与气体符号。' },
    { content: '实验室制二氧化碳不能用稀硫酸，原因是？', options: ['硫酸太贵', '稀硫酸没有酸性', '生成的硫酸钙微溶于水，覆盖在石灰石表面使反应逐渐停止', '硫酸与碳酸钙不生成气体'], answer: 2, explanation: 'CaSO₄ 微溶会包裹石灰石，阻止反应继续进行；盐酸生成的 CaCl₂ 可溶。' },
    { content: '实验室制二氧化碳不能用浓盐酸，原因是？', options: ['浓盐酸不能与碳酸钙反应', '浓盐酸会爆炸', '浓盐酸易挥发，使二氧化碳中混入氯化氢气体', '浓盐酸密度太大'], answer: 2, explanation: '浓盐酸挥发出的 HCl 混入气体，影响收集气体的纯度。' },
    { content: '实验室制二氧化碳不宜用碳酸钠粉末，原因是？', options: ['不能产生二氧化碳', '碳酸钠有毒', '反应速率太快，不便于收集', '生成物不纯'], answer: 2, explanation: '粉末状反应物接触面积大，反应过于剧烈，难以控制。' },
    { content: '实验室制氢气最好选用的药品组合是？', options: ['锌粒和稀硫酸', '铜片和稀硫酸（不反应）', '镁条和稀盐酸（反应过快）', '铁钉和稀硫酸（反应过慢）'], answer: 0, explanation: '锌与稀硫酸速率适中便于收集；镁太快、铁太慢、铜不反应。' },
    { content: '检验氢气纯度的方法是？', options: ['观察火焰颜色', '收集一试管氢气移近酒精灯火焰，听爆鸣声', '通入石灰水', '用带火星木条检验'], answer: 1, explanation: '尖锐爆鸣声说明不纯，声音很小则较纯；不纯严禁点燃。' },
    { content: '下列关于二氧化碳验满与检验的说法正确的是？', options: ['两者都用湿润石蕊试纸', '两者都用带火星木条', '验满用石灰水，检验用燃着木条放瓶口', '验满用燃着木条放瓶口，检验用澄清石灰水'], answer: 3, explanation: '验满在瓶口、检验在瓶内通石灰水，二者目的和方法都不同。' },
    { content: '实验室制取气体时，选择发生装置的依据是？', options: ['气体的颜色', '反应物的状态和反应条件', '气体的密度', '气体的毒性'], answer: 1, explanation: '固固加热型、固液常温型等装置由反应物状态与是否加热决定。' },
    { content: '实验室制取气体时，选择收集方法的依据是？', options: ['反应速率', '气体的颜色', '气体的密度和溶解性（及是否与水、空气反应）', '药品价格'], answer: 2, explanation: '不易溶于水可用排水法，密度与空气比较决定向上或向下排空气法。' },
    { content: '排水法收集氧气时，导气管口应？', options: ['伸入水槽底部', '伸到集气瓶底部', '在集气瓶口外', '伸入集气瓶口内即可'], answer: 3, explanation: '排水集气时导管只需在瓶口处，气泡把水排出。' },
    { content: '用向上排空气法收集二氧化碳时，导气管应？', options: ['在瓶口处', '不需要导管', '伸入水面', '伸到集气瓶底部'], answer: 3, explanation: '导管伸入瓶底利于排尽瓶内空气，收集更纯。' },
    { content: '浓硫酸可以用来干燥的气体是？', options: ['氧气、氢气、二氧化碳', '氮气以外的所有气体', '氨气', '所有气体'], answer: 0, explanation: '浓硫酸是酸性干燥剂，不能干燥碱性气体如氨气。' },
    { content: '下列气体中不能用浓硫酸干燥的是？', options: ['氧气', '氨气', '氢气', '二氧化碳'], answer: 1, explanation: '氨气与浓硫酸反应生成硫酸铵，会被吸收。' },
    { content: '从硝酸钾（含少量氯化钠）溶液中获得较纯硝酸钾晶体，方法是？', options: ['过滤', '蒸发结晶', '蒸馏', '冷却热饱和溶液（降温结晶）'], answer: 3, explanation: 'KNO₃ 溶解度随温度变化大，降温大量析出，NaCl 仍留在母液。' },
    { content: '从酒精和水的混合物中分离出酒精（沸点 78 ℃），方法是？', options: ['蒸发结晶', '过滤', '蒸馏', '分液'], answer: 2, explanation: '互溶但沸点相差较大的液体用蒸馏分离。' },
    { content: '粗盐提纯中，溶解、过滤、蒸发三个步骤都要用到的仪器是？', options: ['酒精灯', '玻璃棒', '蒸发皿', '漏斗'], answer: 1, explanation: '溶解时搅拌加速、过滤时引流、蒸发时搅拌防飞溅，玻璃棒三步都用。' },
    { content: '蒸馏时加入碎瓷片（沸石）的作用是？', options: ['吸附杂质', '加快蒸馏速度', '提高沸点', '防止液体暴沸'], answer: 3, explanation: '碎瓷片提供汽化中心，防止过热液体突然暴沸冲出。' },
    { content: '除去碳酸钙固体中混有的少量氯化钠，方法是？', options: ['加水溶解、过滤、洗涤、干燥', '冷却结晶', '蒸馏', '蒸发结晶'], answer: 0, explanation: 'NaCl 溶于水进入滤液被除去，CaCO₃ 不溶留在滤纸上。' },
    { content: '石油的分离（分馏）依据是？', options: ['各成分气味不同', '各成分沸点不同', '各成分密度相同', '各成分颜色不同'], answer: 1, explanation: '石油分馏是根据沸点差异把各馏分分开。' },
    { content: '配制 50 g 溶质质量分数为 5% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['5 g', '1.25 g', '2.5 g', '7.5 g'], answer: 2, explanation: '溶质质量 = 溶液质量 × 质量分数 = 50 g × 5% = 2.5 g。' },
    { content: '配制 50 g 溶质质量分数为 5% 的氯化钠溶液，需要水的质量是？', options: ['95 g', '47.5 g', '57.5 g', '37.5 g'], answer: 1, explanation: '水 = 50 g − 2.5 g = 47.5 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 100 g 溶质质量分数为 10% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['10 g', '5 g', '15 g', '20 g'], answer: 0, explanation: '溶质质量 = 溶液质量 × 质量分数 = 100 g × 10% = 10 g。' },
    { content: '配制 100 g 溶质质量分数为 10% 的氯化钠溶液，需要水的质量是？', options: ['180 g', '100 g', '80 g', '90 g'], answer: 3, explanation: '水 = 100 g − 10 g = 90 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 200 g 溶质质量分数为 15% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['30 g', '60 g', '25 g', '35 g'], answer: 0, explanation: '溶质质量 = 溶液质量 × 质量分数 = 200 g × 15% = 30 g。' },
    { content: '配制 200 g 溶质质量分数为 15% 的氯化钠溶液，需要水的质量是？', options: ['85 g', '170 g', '160 g', '180 g'], answer: 1, explanation: '水 = 200 g − 30 g = 170 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 80 g 溶质质量分数为 10% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['3 g', '13 g', '8 g', '4 g'], answer: 2, explanation: '溶质质量 = 溶液质量 × 质量分数 = 80 g × 10% = 8 g。' },
    { content: '配制 80 g 溶质质量分数为 10% 的氯化钠溶液，需要水的质量是？', options: ['72 g', '82 g', '62 g', '36 g'], answer: 0, explanation: '水 = 80 g − 8 g = 72 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 60 g 溶质质量分数为 5% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['1.5 g', '6 g', '8 g', '3 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 60 g × 5% = 3 g。' },
    { content: '配制 60 g 溶质质量分数为 5% 的氯化钠溶液，需要水的质量是？', options: ['114 g', '57 g', '28.5 g', '47 g'], answer: 1, explanation: '水 = 60 g − 3 g = 57 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 150 g 溶质质量分数为 20% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['60 g', '25 g', '15 g', '30 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 150 g × 20% = 30 g。' },
    { content: '配制 150 g 溶质质量分数为 20% 的氯化钠溶液，需要水的质量是？', options: ['60 g', '120 g', '240 g', '110 g'], answer: 1, explanation: '水 = 150 g − 30 g = 120 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 120 g 溶质质量分数为 10% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['24 g', '7 g', '6 g', '12 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 120 g × 10% = 12 g。' },
    { content: '配制 120 g 溶质质量分数为 10% 的氯化钠溶液，需要水的质量是？', options: ['216 g', '54 g', '118 g', '108 g'], answer: 3, explanation: '水 = 120 g − 12 g = 108 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 40 g 溶质质量分数为 25% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['10 g', '5 g', '20 g', '30 g'], answer: 0, explanation: '溶质质量 = 溶液质量 × 质量分数 = 40 g × 25% = 10 g。' },
    { content: '配制 40 g 溶质质量分数为 25% 的氯化钠溶液，需要水的质量是？', options: ['30 g', '20 g', '40 g', '10 g'], answer: 0, explanation: '水 = 40 g − 10 g = 30 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 250 g 溶质质量分数为 8% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['15 g', '10 g', '25 g', '20 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 250 g × 8% = 20 g。' },
    { content: '配制 250 g 溶质质量分数为 8% 的氯化钠溶液，需要水的质量是？', options: ['460 g', '240 g', '220 g', '230 g'], answer: 3, explanation: '水 = 250 g − 20 g = 230 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 300 g 溶质质量分数为 5% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['10 g', '30 g', '7.5 g', '15 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 300 g × 5% = 15 g。' },
    { content: '配制 300 g 溶质质量分数为 5% 的氯化钠溶液，需要水的质量是？', options: ['285 g', '275 g', '295 g', '142.5 g'], answer: 0, explanation: '水 = 300 g − 15 g = 285 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 90 g 溶质质量分数为 10% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['4.5 g', '4 g', '14 g', '9 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 90 g × 10% = 9 g。' },
    { content: '配制 90 g 溶质质量分数为 10% 的氯化钠溶液，需要水的质量是？', options: ['91 g', '162 g', '71 g', '81 g'], answer: 3, explanation: '水 = 90 g − 9 g = 81 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 160 g 溶质质量分数为 5% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['13 g', '3 g', '4 g', '8 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 160 g × 5% = 8 g。' },
    { content: '配制 160 g 溶质质量分数为 5% 的氯化钠溶液，需要水的质量是？', options: ['162 g', '304 g', '142 g', '152 g'], answer: 3, explanation: '水 = 160 g − 8 g = 152 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 75 g 溶质质量分数为 20% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['7.5 g', '10 g', '30 g', '15 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 75 g × 20% = 15 g。' },
    { content: '配制 75 g 溶质质量分数为 20% 的氯化钠溶液，需要水的质量是？', options: ['60 g', '120 g', '50 g', '70 g'], answer: 0, explanation: '水 = 75 g − 15 g = 60 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 45 g 溶质质量分数为 10% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['2.25 g', '9.5 g', '4.5 g', '9 g'], answer: 2, explanation: '溶质质量 = 溶液质量 × 质量分数 = 45 g × 10% = 4.5 g。' },
    { content: '配制 45 g 溶质质量分数为 10% 的氯化钠溶液，需要水的质量是？', options: ['81 g', '30.5 g', '20.25 g', '40.5 g'], answer: 3, explanation: '水 = 45 g − 4.5 g = 40.5 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 36 g 溶质质量分数为 25% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['27 g', '9 g', '14 g', '18 g'], answer: 1, explanation: '溶质质量 = 溶液质量 × 质量分数 = 36 g × 25% = 9 g。' },
    { content: '配制 36 g 溶质质量分数为 25% 的氯化钠溶液，需要水的质量是？', options: ['37 g', '54 g', '17 g', '27 g'], answer: 3, explanation: '水 = 36 g − 9 g = 27 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 500 g 溶质质量分数为 2% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['15 g', '10 g', '20 g', '5 g'], answer: 1, explanation: '溶质质量 = 溶液质量 × 质量分数 = 500 g × 2% = 10 g。' },
    { content: '配制 500 g 溶质质量分数为 2% 的氯化钠溶液，需要水的质量是？', options: ['500 g', '490 g', '245 g', '980 g'], answer: 1, explanation: '水 = 500 g − 10 g = 490 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 20 g 溶质质量分数为 5% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['1.5 g', '1 g', '0.5 g', '2 g'], answer: 1, explanation: '溶质质量 = 溶液质量 × 质量分数 = 20 g × 5% = 1 g。' },
    { content: '配制 20 g 溶质质量分数为 5% 的氯化钠溶液，需要水的质量是？', options: ['9.5 g', '19 g', '9 g', '38 g'], answer: 1, explanation: '水 = 20 g − 1 g = 19 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 400 g 溶质质量分数为 6% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['29 g', '24 g', '19 g', '12 g'], answer: 1, explanation: '溶质质量 = 溶液质量 × 质量分数 = 400 g × 6% = 24 g。' },
    { content: '配制 400 g 溶质质量分数为 6% 的氯化钠溶液，需要水的质量是？', options: ['376 g', '366 g', '188 g', '752 g'], answer: 0, explanation: '水 = 400 g − 24 g = 376 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 85 g 溶质质量分数为 10% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['17 g', '8.5 g', '13.5 g', '4.25 g'], answer: 1, explanation: '溶质质量 = 溶液质量 × 质量分数 = 85 g × 10% = 8.5 g。' },
    { content: '配制 85 g 溶质质量分数为 10% 的氯化钠溶液，需要水的质量是？', options: ['76.5 g', '153 g', '38.25 g', '66.5 g'], answer: 0, explanation: '水 = 85 g − 8.5 g = 76.5 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '配制 65 g 溶质质量分数为 20% 的氯化钠溶液，需称取氯化钠固体的质量是？', options: ['8 g', '6.5 g', '18 g', '13 g'], answer: 3, explanation: '溶质质量 = 溶液质量 × 质量分数 = 65 g × 20% = 13 g。' },
    { content: '配制 65 g 溶质质量分数为 20% 的氯化钠溶液，需要水的质量是？', options: ['62 g', '52 g', '42 g', '104 g'], answer: 1, explanation: '水 = 65 g − 13 g = 52 g（溶剂质量 = 溶液质量 − 溶质质量）。' },
    { content: '把 10 g 氯化钠完全溶解在 90 g 水中，所得溶液中溶质的质量分数是？', options: ['5%', '6%', '10%', '11.1%'], answer: 2, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 10 ÷ (10 + 90) × 100% = 10%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 20 g 氯化钠完全溶解在 80 g 水中，所得溶液中溶质的质量分数是？', options: ['20%', '12%', '30%', '10%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 20 ÷ (20 + 80) × 100% = 20%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 25 g 氯化钠完全溶解在 75 g 水中，所得溶液中溶质的质量分数是？', options: ['15%', '30%', '37.5%', '25%'], answer: 3, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 25 ÷ (25 + 75) × 100% = 25%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 30 g 氯化钠完全溶解在 70 g 水中，所得溶液中溶质的质量分数是？', options: ['18%', '15%', '30%', '42.9%'], answer: 2, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 30 ÷ (30 + 70) × 100% = 30%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 15 g 氯化钠完全溶解在 85 g 水中，所得溶液中溶质的质量分数是？', options: ['15%', '22.5%', '18%', '7.5%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 15 ÷ (15 + 85) × 100% = 15%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 40 g 氯化钠完全溶解在 60 g 水中，所得溶液中溶质的质量分数是？', options: ['40%', '24%', '60%', '66.7%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 40 ÷ (40 + 60) × 100% = 40%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 5 g 氯化钠完全溶解在 95 g 水中，所得溶液中溶质的质量分数是？', options: ['3%', '2.5%', '7.5%', '5%'], answer: 3, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 5 ÷ (5 + 95) × 100% = 5%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 12 g 氯化钠完全溶解在 88 g 水中，所得溶液中溶质的质量分数是？', options: ['14.4%', '12%', '18%', '7.2%'], answer: 1, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 12 ÷ (12 + 88) × 100% = 12%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 9 g 氯化钠完全溶解在 81 g 水中，所得溶液中溶质的质量分数是？', options: ['10%', '5%', '6%', '11.1%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 9 ÷ (9 + 81) × 100% = 10%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 6 g 氯化钠完全溶解在 54 g 水中，所得溶液中溶质的质量分数是？', options: ['15%', '6%', '11.1%', '10%'], answer: 3, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 6 ÷ (6 + 54) × 100% = 10%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 18 g 氯化钠完全溶解在 72 g 水中，所得溶液中溶质的质量分数是？', options: ['20%', '12%', '30%', '10%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 18 ÷ (18 + 72) × 100% = 20%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 22 g 氯化钠完全溶解在 88 g 水中，所得溶液中溶质的质量分数是？', options: ['20%', '25%', '24%', '10%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 22 ÷ (22 + 88) × 100% = 20%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 35 g 氯化钠完全溶解在 65 g 水中，所得溶液中溶质的质量分数是？', options: ['21%', '53.8%', '52.5%', '35%'], answer: 3, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 35 ÷ (35 + 65) × 100% = 35%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 45 g 氯化钠完全溶解在 105 g 水中，所得溶液中溶质的质量分数是？', options: ['15%', '42.9%', '18%', '30%'], answer: 3, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 45 ÷ (45 + 105) × 100% = 30%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 8 g 氯化钠完全溶解在 32 g 水中，所得溶液中溶质的质量分数是？', options: ['20%', '30%', '25%', '10%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 8 ÷ (8 + 32) × 100% = 20%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 16 g 氯化钠完全溶解在 64 g 水中，所得溶液中溶质的质量分数是？', options: ['30%', '25%', '20%', '12%'], answer: 2, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 16 ÷ (16 + 64) × 100% = 20%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 24 g 氯化钠完全溶解在 76 g 水中，所得溶液中溶质的质量分数是？', options: ['14.4%', '24%', '28.8%', '36%'], answer: 1, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 24 ÷ (24 + 76) × 100% = 24%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 7 g 氯化钠完全溶解在 93 g 水中，所得溶液中溶质的质量分数是？', options: ['7.5%', '3.5%', '7%', '4.2%'], answer: 2, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 7 ÷ (7 + 93) × 100% = 7%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 14 g 氯化钠完全溶解在 36 g 水中，所得溶液中溶质的质量分数是？', options: ['28%', '14%', '38.9%', '42%'], answer: 0, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 14 ÷ (14 + 36) × 100% = 28%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '把 50 g 氯化钠完全溶解在 150 g 水中，所得溶液中溶质的质量分数是？', options: ['33.3%', '25%', '30%', '15%'], answer: 1, explanation: '质量分数 = 溶质 ÷ 溶液 × 100% = 50 ÷ (50 + 150) × 100% = 25%（注意分母是溶液质量，不是溶剂质量）。' },
    { content: '配制一定溶质质量分数溶液的正确步骤是？', options: ['装瓶、溶解、称量、计算', '溶解、称量、计算、装瓶', '称量、计算、溶解、装瓶', '计算、称量（量取）、溶解（稀释）、装瓶贴标签'], answer: 3, explanation: '先算后称再溶解，最后装瓶贴标签。' },
    { content: '配制 50 g 5% 的氯化钠溶液，不需要用到的仪器是？', options: ['烧杯', '量筒', '酒精灯', '托盘天平'], answer: 2, explanation: '配制溶液无需加热，不用酒精灯。' },
    { content: '配制溶液时，量取水应使用的仪器是？', options: ['托盘天平', '坩埚', '蒸发皿', '量筒（接近所需体积的规格）和胶头滴管'], answer: 3, explanation: '量筒量取体积，接近刻度时改用胶头滴管滴加。' },
    { content: '量取 8 mL 水，应选择的量筒规格是？', options: ['100 mL 量筒', '50 mL 量筒', '10 mL 量筒', '500 mL 量筒'], answer: 2, explanation: '选择与所量体积最接近的量筒，误差最小。' },
    { content: '配制溶液过程中，玻璃棒的作用是？', options: ['增大溶解度', '引流', '搅拌，加速氯化钠溶解', '防止飞溅'], answer: 2, explanation: '溶解时搅拌加速溶质扩散；溶解度不因搅拌而改变。' },
    { content: '用容量瓶配制一定物质的量浓度溶液时，定容的正确操作是？', options: ['用滴管加水至凹液面最高处', '晃动容量瓶后再加水到刻度线上方', '加水至接近刻度线 1～2 cm 处，改用胶头滴管滴加至凹液面最低处与刻度线相切', '直接加水至刻度线以上'], answer: 2, explanation: '视线与刻度线、凹液面最低处相平；过早定容或超过刻度都会造成误差。' },
  ],
  'lab_dock:3': [
    { content: '除去二氧化碳中混有的少量氯化氢气体，宜通过？', options: ['氢氧化钠溶液', '饱和碳酸氢钠溶液', '浓硫酸', '澄清石灰水'], answer: 1, explanation: '饱和 NaHCO₃ 溶液可吸收 HCl 且几乎不吸收 CO₂；NaOH、石灰水会吸收 CO₂。' },
    { content: '鉴别硬水与软水最常用的试剂是？', options: ['肥皂水', '食盐水', '紫色石蕊试液', '澄清石灰水'], answer: 0, explanation: '加入肥皂水振荡：泡沫多、浮渣少的是软水，反之是硬水。' },
    { content: '如果不慎将少量浓硫酸沾到皮肤上，应立即？', options: ['先用大量水冲洗，再涂上 3%～5% 碳酸氢钠溶液', '直接涂氢氧化钠溶液', '用布擦干后不管', '用酒精擦拭'], answer: 0, explanation: '立即用大量水冲洗以稀释并带走热量，再用弱碱性碳酸氢钠溶液中和。' },
    { content: '用排水法收集气体时，若导管口刚有气泡就立刻收集，会导致？', options: ['气体更纯', '收集的气体混有装置内空气', '气体体积变大', '气体全部逸出'], answer: 1, explanation: '应先排尽装置内空气，待气泡连续均匀冒出时再开始收集。' },
    { content: '过滤后滤液仍然浑浊，可能的原因是？', options: ['滤纸破损或液面高于滤纸边缘', '漏斗下端靠烧杯壁', '玻璃棒下端靠三层滤纸', '滤纸边缘低于漏斗边缘'], answer: 0, explanation: '滤纸破损或液面超过滤纸边缘会使固体颗粒直接进入滤液。' },
    { content: '气体制取中检查气密性的原理是？', options: ['利用压强差', '利用重力', '利用浮力', '利用磁性'], answer: 0, explanation: '通过改变体系压强观察液面变化或气泡，判断装置是否漏气。' },
    { content: '加热高锰酸钾制氧气，试管口应？', options: ['略向下倾斜', '向上倾斜', '水平放置', '塞紧橡皮塞不排气'], answer: 0, explanation: '试管口略向下倾斜防止冷凝水回流炸裂试管。' },
    { content: '排水法收集氧气的依据是？', options: ['氧气不易溶于水', '氧气密度比空气大', '氧气有颜色', '氧气有毒'], answer: 0, explanation: '不易溶于水的气体可用排水法收集，纯度较高。' },
    { content: '向上排空气法适用于收集？', options: ['密度比空气大的气体', '密度比空气小的气体', '难溶气体', '所有气体'], answer: 0, explanation: '密度比空气大的气体（如 CO2、O2）用向上排空气法。' },
    { content: '实验室用大理石与稀盐酸制 CO2，不宜用稀硫酸的原因是？', options: ['生成微溶的硫酸钙覆盖表面使反应停止', '反应太快', '产生有毒气体', '不产生气体'], answer: 0, explanation: '稀硫酸与碳酸钙生成的硫酸钙微溶，覆盖在大理石表面使反应逐渐停止。' },
    { content: '洗气瓶中盛放浓硫酸干燥气体，气体应从？', options: ['长管进短管出', '短管进长管出', '任意方向', '不能干燥'], answer: 0, explanation: '洗气遵循「长进短出」，气体必须与干燥剂充分接触。' },
    { content: '配制 100 g 溶质质量分数为 10% 的 NaCl 溶液，需称取 NaCl 固体？', options: ['10 g', '90 g', '100 g', '11.1 g'], answer: 0, explanation: 'm(溶质) = m(溶液) × 质量分数 = 100 g × 10% = 10 g，水为 90 g。' },
    { content: '粗盐提纯的正确操作顺序是？', options: ['溶解→过滤→蒸发→计算产率', '过滤→溶解→蒸发→计算产率', '溶解→蒸发→过滤→计算产率', '蒸发→溶解→过滤→计算产率'], answer: 0, explanation: '先溶解使可溶盐进入溶液，再过滤除不溶杂质，最后蒸发结晶得到精盐并计算产率。' },
    { content: '用 pH 试纸测定溶液酸碱度的正确操作是？', options: ['用玻璃棒蘸取待测液滴在干燥试纸上', '把试纸直接浸入待测液中', '先用水润湿试纸再蘸取', '把试纸放在酒精灯上烘干后再测'], answer: 0, explanation: '直接浸入会污染试剂，预先润湿会稀释溶液导致 pH 偏差，应蘸取滴在干燥试纸上比色。' },
    { content: '检验某气体是否为 CO₂，应选用？', options: ['澄清石灰水', '带火星的木条', '燃着的木条', '干燥的蓝色石蕊试纸'], answer: 0, explanation: 'CO₂ 能使澄清石灰水变浑浊（生成 CaCO₃ 沉淀）；燃着木条熄灭不够专一，可能是 N₂ 等。' },
    { content: '从 KCl 溶液中获得 KCl 晶体，最适宜的方法是？', options: ['蒸发结晶', '冷却热饱和溶液', '蒸馏后弃去残液', '加入沉淀剂'], answer: 0, explanation: 'KCl 溶解度受温度影响较小，适合蒸发结晶；溶解度随温度变化大的物质才常用降温结晶。' },
    { content: '除去 CO 中混有的少量 CO₂，应将气体通过？', options: ['足量 NaOH 溶液', '灼热的 CuO', '浓硫酸', '灼热的炭粉后直接收集'], answer: 0, explanation: 'CO₂ + 2NaOH → Na₂CO₃ + H₂O 被吸收而 CO 不反应；灼热 CuO 反而会消耗 CO。' },
    { content: '分液漏斗主要用于分离？', options: ['互不相溶的两种液体', '固体与液体的混合物', '彼此互溶的两种液体', '气体与液体的混合物'], answer: 0, explanation: '分液适用于静置后分层的互不相溶液体（如油和水）；互溶液体需用蒸馏分离。' },
    { content: '酸碱中和滴定中，洗净的滴定管在装标准液前还必须？', options: ['用待装标准液润洗 2～3 次', '再用蒸馏水冲洗一次即可', '放入烘箱烘干', '用待测液润洗'], answer: 0, explanation: '管内残留蒸馏水会稀释标准液，须用待装液润洗；锥形瓶则不可用待测液润洗。' },
    { content: '检验混合气体中水蒸气和二氧化碳时，正确的顺序是？', options: ['先通过无水硫酸铜检验水，再通过澄清石灰水检验二氧化碳', '先通过石灰水再检验水', '两者同时检验', '只需检验二氧化碳'], answer: 0, explanation: '气体通过石灰水溶液时会带出水蒸气，先验水才能避免干扰。' },
    { content: '除去二氧化碳中的水蒸气，最好选用的干燥剂是？', options: ['浓硫酸', '无水硫酸铜', '澄清石灰水', '碱石灰（氧化钙与氢氧化钠混合物）'], answer: 0, explanation: '碱石灰会吸收 CO₂ 本身；石灰水也吸收 CO₂；无水硫酸铜只检验水、干燥能力弱。' },
    { content: '混合气体除杂时，正确的操作顺序是？', options: ['只干燥即可', '先干燥再除杂', '顺序没有影响', '先通过溶液除去杂质气体，最后干燥'], answer: 3, explanation: '先干燥的话，通过溶液除杂时又会带入水蒸气，所以必须最后干燥。' },
    { content: '除去二氧化碳中混有的少量氯化氢气体，最适宜的方法是？', options: ['通过氢氧化钠溶液', '通过浓硫酸', '通过澄清石灰水', '通过盛有饱和碳酸氢钠溶液的洗气瓶'], answer: 3, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。饱和 NaHCO₃ 吸收 HCl 且几乎不吸收 CO₂；NaOH 与石灰水会把 CO₂ 一起吸收；浓硫酸只除水。' },
    { content: '要把二氧化碳中混有的少量氯化氢气体除去，下列做法正确的是？', options: ['通过浓硫酸', '通过澄清石灰水', '通过氢氧化钠溶液', '通过盛有饱和碳酸氢钠溶液的洗气瓶'], answer: 3, explanation: '饱和 NaHCO₃ 吸收 HCl 且几乎不吸收 CO₂；NaOH 与石灰水会把 CO₂ 一起吸收；浓硫酸只除水。' },
    { content: '除去二氧化碳中混有的少量水蒸气，最适宜的方法是？', options: ['通过盛有浓硫酸的洗气瓶', '通过氢氧化钠溶液', '通过灼热的铜网', '通过澄清石灰水'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。浓硫酸只吸水不吸收 CO₂；碱溶液会连 CO₂ 一起吸收。' },
    { content: '要把二氧化碳中混有的少量水蒸气除去，下列做法正确的是？', options: ['通过盛有浓硫酸的洗气瓶', '通过灼热的铜网', '通过氢氧化钠溶液', '通过澄清石灰水'], answer: 0, explanation: '浓硫酸只吸水不吸收 CO₂；碱溶液会连 CO₂ 一起吸收。' },
    { content: '除去一氧化碳中混有的少量二氧化碳，最适宜的方法是？', options: ['通过盛有足量氢氧化钠溶液的洗气瓶', '通过灼热的氧化铜', '点燃混合气体', '通过澄清石灰水'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。NaOH 吸收 CO₂ 而 CO 不反应；点燃少量 CO 点不着；灼热 CuO 会消耗主要气体 CO。' },
    { content: '要把一氧化碳中混有的少量二氧化碳除去，下列做法正确的是？', options: ['点燃混合气体', '通过盛有足量氢氧化钠溶液的洗气瓶', '通过灼热的氧化铜', '通过澄清石灰水'], answer: 1, explanation: 'NaOH 吸收 CO₂ 而 CO 不反应；点燃少量 CO 点不着；灼热 CuO 会消耗主要气体 CO。' },
    { content: '除去氢气中混有的少量氯化氢气体，最适宜的方法是？', options: ['通过灼热的氧化铜', '通过盛有足量氢氧化钠溶液的洗气瓶', '通过饱和碳酸氢钠溶液外加热', '通过浓硫酸'], answer: 1, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。NaOH 吸收 HCl，H₂ 不反应；灼热 CuO 会把 H₂ 氧化成水。' },
    { content: '要把氢气中混有的少量氯化氢气体除去，下列做法正确的是？', options: ['通过灼热的氧化铜', '通过饱和碳酸氢钠溶液外加热', '通过盛有足量氢氧化钠溶液的洗气瓶', '通过浓硫酸'], answer: 2, explanation: 'NaOH 吸收 HCl，H₂ 不反应；灼热 CuO 会把 H₂ 氧化成水。' },
    { content: '除去氧气中混有的少量水蒸气，最适宜的方法是？', options: ['通过盛有浓硫酸的洗气瓶', '通过澄清石灰水', '点燃', '通过氢氧化钠溶液'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。浓硫酸只吸水不吸收氧气。' },
    { content: '要把氧气中混有的少量水蒸气除去，下列做法正确的是？', options: ['点燃', '通过盛有浓硫酸的洗气瓶', '通过澄清石灰水', '通过氢氧化钠溶液'], answer: 1, explanation: '浓硫酸只吸水不吸收氧气。' },
    { content: '除去氮气中混有的少量氧气，最适宜的方法是？', options: ['点燃混合气体', '通过灼热的炭粉', '通过灼热的铜网', '通过灼热的氧化铜'], answer: 2, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。Cu + O₂ →Δ CuO 除去 O₂；灼热炭粉会生成 CO₂ 引入新杂质。' },
    { content: '要把氮气中混有的少量氧气除去，下列做法正确的是？', options: ['通过灼热的铜网', '通过灼热的炭粉', '通过灼热的氧化铜', '点燃混合气体'], answer: 0, explanation: 'Cu + O₂ →Δ CuO 除去 O₂；灼热炭粉会生成 CO₂ 引入新杂质。' },
    { content: '除去氯化钠固体中混有的少量碳酸钠，最适宜的方法是？', options: ['加入过量稀盐酸', '加入适量稀盐酸，蒸发结晶', '加入适量稀硫酸', '加入氯化钡溶液'], answer: 1, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。适量盐酸恰好把 Na₂CO₃ 转化为 NaCl；稀硫酸引入硫酸根杂质；过量盐酸引入 HCl。' },
    { content: '要把氯化钠固体中混有的少量碳酸钠除去，下列做法正确的是？', options: ['加入氯化钡溶液', '加入适量稀盐酸，蒸发结晶', '加入适量稀硫酸', '加入过量稀盐酸'], answer: 1, explanation: '适量盐酸恰好把 Na₂CO₃ 转化为 NaCl；稀硫酸引入硫酸根杂质；过量盐酸引入 HCl。' },
    { content: '除去氯化钠固体中混有的少量硫酸钠，最适宜的方法是？', options: ['加入稀盐酸', '加入适量氯化钡溶液，过滤后蒸发结晶', '加入硝酸钡溶液', '加入氢氧化钡溶液'], answer: 1, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。适量 BaCl₂ 把 SO₄²⁻ 沉淀为 BaSO₄ 且引入氯离子不增杂；硝酸钡引入硝酸根。' },
    { content: '要把氯化钠固体中混有的少量硫酸钠除去，下列做法正确的是？', options: ['加入氢氧化钡溶液', '加入硝酸钡溶液', '加入稀盐酸', '加入适量氯化钡溶液，过滤后蒸发结晶'], answer: 3, explanation: '适量 BaCl₂ 把 SO₄²⁻ 沉淀为 BaSO₄ 且引入氯离子不增杂；硝酸钡引入硝酸根。' },
    { content: '除去氯化钠固体中混有的少量氯化钙，最适宜的方法是？', options: ['加入稀盐酸', '加入氯化钾溶液', '加入适量碳酸钠溶液，过滤后加适量盐酸蒸发', '加入氢氧化钠溶液'], answer: 2, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。Na₂CO₃ 把钙离子沉淀为 CaCO₃；过滤后过量碳酸钠用盐酸除去。' },
    { content: '要把氯化钠固体中混有的少量氯化钙除去，下列做法正确的是？', options: ['加入适量碳酸钠溶液，过滤后加适量盐酸蒸发', '加入氯化钾溶液', '加入氢氧化钠溶液', '加入稀盐酸'], answer: 0, explanation: 'Na₂CO₃ 把钙离子沉淀为 CaCO₃；过滤后过量碳酸钠用盐酸除去。' },
    { content: '除去氯化钠固体中混有的少量泥沙，最适宜的方法是？', options: ['溶解、过滤、蒸发结晶', '蒸馏', '冷却结晶', '直接过滤固体混合物'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。泥沙不溶，先溶解再过滤除去泥沙，滤液蒸发得氯化钠。' },
    { content: '要把氯化钠固体中混有的少量泥沙除去，下列做法正确的是？', options: ['直接过滤固体混合物', '溶解、过滤、蒸发结晶', '冷却结晶', '蒸馏'], answer: 1, explanation: '泥沙不溶，先溶解再过滤除去泥沙，滤液蒸发得氯化钠。' },
    { content: '除去硝酸钾固体中混有的少量氯化钠，最适宜的方法是？', options: ['蒸发结晶', '配成热饱和溶液后冷却结晶，过滤', '过滤固体混合物', '加入硝酸银过滤'], answer: 1, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。KNO₃ 溶解度受温度影响大，冷却时大量析出而 NaCl 仍留在母液中。' },
    { content: '要把硝酸钾固体中混有的少量氯化钠除去，下列做法正确的是？', options: ['配成热饱和溶液后冷却结晶，过滤', '加入硝酸银过滤', '过滤固体混合物', '蒸发结晶'], answer: 0, explanation: 'KNO₃ 溶解度受温度影响大，冷却时大量析出而 NaCl 仍留在母液中。' },
    { content: '除去氯化钠溶液中混有的少量氢氧化钠，最适宜的方法是？', options: ['加入过量稀盐酸', '加入氯化铜溶液', '加入二氧化碳', '加入适量稀盐酸'], answer: 3, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。适量盐酸中和 NaOH 生成 NaCl；过量盐酸引入新杂质。' },
    { content: '要把氯化钠溶液中混有的少量氢氧化钠除去，下列做法正确的是？', options: ['加入氯化铜溶液', '加入适量稀盐酸', '加入过量稀盐酸', '加入二氧化碳'], answer: 1, explanation: '适量盐酸中和 NaOH 生成 NaCl；过量盐酸引入新杂质。' },
    { content: '除去氧化钙固体中混有的少量碳酸钙，最适宜的方法是？', options: ['加热到 100 ℃', '加水溶解过滤', '加稀盐酸', '高温煅烧'], answer: 3, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。CaCO₃ 高温分解为 CaO 和 CO₂；加水会与 CaO 反应。' },
    { content: '要把氧化钙固体中混有的少量碳酸钙除去，下列做法正确的是？', options: ['高温煅烧', '加稀盐酸', '加热到 100 ℃', '加水溶解过滤'], answer: 0, explanation: 'CaCO₃ 高温分解为 CaO 和 CO₂；加水会与 CaO 反应。' },
    { content: '除去二氧化碳中混有的少量一氧化碳，最适宜的方法是？', options: ['点燃混合气体', '通过氢氧化钠溶液', '通过澄清石灰水', '通过灼热的氧化铜'], answer: 3, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。CuO 把 CO 氧化为 CO₂，正好增加主要气体；点燃少量 CO 点不着；碱液会吸收 CO₂。' },
    { content: '要把二氧化碳中混有的少量一氧化碳除去，下列做法正确的是？', options: ['通过灼热的氧化铜', '通过氢氧化钠溶液', '通过澄清石灰水', '点燃混合气体'], answer: 0, explanation: 'CuO 把 CO 氧化为 CO₂，正好增加主要气体；点燃少量 CO 点不着；碱液会吸收 CO₂。' },
    { content: '除去氢气中混有的少量水蒸气，最适宜的方法是？', options: ['通过灼热铜网', '通过盛有浓硫酸的洗气瓶', '点燃', '通过氢氧化钠溶液'], answer: 1, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。浓硫酸吸水，H₂ 不反应。' },
    { content: '要把氢气中混有的少量水蒸气除去，下列做法正确的是？', options: ['通过氢氧化钠溶液', '通过灼热铜网', '通过盛有浓硫酸的洗气瓶', '点燃'], answer: 2, explanation: '浓硫酸吸水，H₂ 不反应。' },
    { content: '除去硫酸亚铁溶液中混有的少量硫酸铜，最适宜的方法是？', options: ['加入过量锌粉后过滤', '加入过量铁粉后过滤', '直接过滤', '加入过量铜粉后过滤'], answer: 1, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。Fe + CuSO₄ → FeSO₄ + Cu，铁粉不引入新杂质；锌会引入锌离子；铜不反应。' },
    { content: '要把硫酸亚铁溶液中混有的少量硫酸铜除去，下列做法正确的是？', options: ['直接过滤', '加入过量铁粉后过滤', '加入过量铜粉后过滤', '加入过量锌粉后过滤'], answer: 1, explanation: 'Fe + CuSO₄ → FeSO₄ + Cu，铁粉不引入新杂质；锌会引入锌离子；铜不反应。' },
    { content: '除去氢氧化钠固体中混有的少量碳酸钠，最适宜的方法是？', options: ['溶于水后加入适量氢氧化钙溶液，过滤，蒸发结晶', '加入氯化钙溶液', '通入过量二氧化碳', '加入稀盐酸'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。适量 Ca(OH)₂ 把碳酸根转化为 CaCO₃ 沉淀和 NaOH；盐酸会消耗 NaOH；氯化钙引入氯化钠。' },
    { content: '要把氢氧化钠固体中混有的少量碳酸钠除去，下列做法正确的是？', options: ['加入稀盐酸', '溶于水后加入适量氢氧化钙溶液，过滤，蒸发结晶', '通入过量二氧化碳', '加入氯化钙溶液'], answer: 1, explanation: '适量 Ca(OH)₂ 把碳酸根转化为 CaCO₃ 沉淀和 NaOH；盐酸会消耗 NaOH；氯化钙引入氯化钠。' },
    { content: '除去铜粉中混有的少量铁粉，最适宜的方法是？', options: ['加水溶解过滤', '用磁铁吸引后丢弃被吸部分', '加入足量稀盐酸，充分反应后过滤、洗涤、干燥', '加入足量稀硫酸后直接收集固体不洗涤'], answer: 2, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。Fe 溶于稀盐酸而 Cu 不溶；加水两者都不溶，无法分离。' },
    { content: '要把铜粉中混有的少量铁粉除去，下列做法正确的是？', options: ['用磁铁吸引后丢弃被吸部分', '加水溶解过滤', '加入足量稀硫酸后直接收集固体不洗涤', '加入足量稀盐酸，充分反应后过滤、洗涤、干燥'], answer: 3, explanation: 'Fe 溶于稀盐酸而 Cu 不溶；加水两者都不溶，无法分离。' },
    { content: '除去氯化钠溶液中混有的少量氯化钡，最适宜的方法是？', options: ['加入适量硫酸钠溶液，过滤', '加入硝酸银溶液', '加入适量碳酸钠溶液', '加入稀盐酸'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。适量 Na₂SO₄ 把钡离子沉淀为 BaSO₄；碳酸钠会引入碳酸根；硝酸银会把氯离子都沉淀掉。' },
    { content: '要把氯化钠溶液中混有的少量氯化钡除去，下列做法正确的是？', options: ['加入适量碳酸钠溶液', '加入稀盐酸', '加入适量硫酸钠溶液，过滤', '加入硝酸银溶液'], answer: 2, explanation: '适量 Na₂SO₄ 把钡离子沉淀为 BaSO₄；碳酸钠会引入碳酸根；硝酸银会把氯离子都沉淀掉。' },
    { content: '除去氧气中混有的少量二氧化碳，最适宜的方法是？', options: ['通过盛有足量氢氧化钠溶液的洗气瓶', '点燃混合气体', '通过灼热的铜网', '通过灼热的炭粉'], answer: 0, explanation: '除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。NaOH 吸收 CO₂ 而不影响 O₂；灼热铜网消耗 O₂；炭粉会把 CO₂ 转化为 CO 引入新杂质。' },
    { content: '要把氧气中混有的少量二氧化碳除去，下列做法正确的是？', options: ['通过灼热的铜网', '通过盛有足量氢氧化钠溶液的洗气瓶', '通过灼热的炭粉', '点燃混合气体'], answer: 1, explanation: 'NaOH 吸收 CO₂ 而不影响 O₂；灼热铜网消耗 O₂；炭粉会把 CO₂ 转化为 CO 引入新杂质。' },
    { content: '配制溶液时，用量筒量取水读数时俯视刻度线，配得的溶液质量分数？', options: ['偏小', '无影响', '无法判断', '偏大'], answer: 3, explanation: '俯视读数偏大，实际量取的水偏少，溶质不变则浓度偏大。' },
    { content: '配制溶液时，用量筒量取水读数时仰视刻度线，配得的溶液质量分数？', options: ['偏小', '无法判断', '偏大', '无影响'], answer: 0, explanation: '仰视读数偏小，实际量取的水偏多，浓度偏小。' },
    { content: '量筒读数时俯视刻度线，则读数与实际体积相比？', options: ['读数偏小', '读数与实际相等', '无法判断', '读数偏大'], answer: 3, explanation: '俯视时视线斜向下，读数大于实际体积。' },
    { content: '配制溶液称量氯化钠时砝码生锈，配得溶液的浓度？', options: ['偏小', '无影响', '偏大', '无法判断'], answer: 2, explanation: '砝码生锈实际质量大于标称值，实际称取的药品偏多，浓度偏大。' },
    { content: '配制溶液称量时砝码缺损（磨损），配得溶液的浓度？', options: ['偏小', '无法判断', '无影响', '偏大'], answer: 0, explanation: '磨损砝码实际质量偏小，实际称到的药品偏少，浓度偏小。' },
    { content: '用托盘天平称量时游码未归零就开始称量，实际称得药品质量？', options: ['无法判断', '比读数偏小', '与读数相同', '比读数偏大'], answer: 3, explanation: '游码读数被额外计入，药品实际质量大于读数。' },
    { content: '配制溶液时烧杯内壁有少量蒸馏水，配得溶液的浓度？', options: ['偏大', '无影响', '偏小', '无法判断'], answer: 2, explanation: '额外水增大溶剂质量，浓度偏小。' },
    { content: '所用氯化钠药品中含有少量泥沙杂质，配得溶液的浓度？', options: ['偏大', '偏小', '无影响', '无法判断'], answer: 1, explanation: '实际氯化钠偏少，浓度偏小。' },
    { content: '称量时把药品和砝码位置放反（使用游码），按读数计算的实际药品质量？', options: ['与读数相同', '无法判断', '比读数偏大', '比读数偏小'], answer: 3, explanation: '左码右物时：m(物) = m(码) − m(游)，实际质量小于读数。' },
    { content: '配制一定物质的量浓度溶液时，定容时仰视刻度线，所配溶液浓度？', options: ['偏大', '无法判断', '偏小', '偏低', '无影响'], answer: 3, explanation: '仰视加水量超过刻度线，溶液体积偏大，浓度偏低。' },
    { content: '配制一定物质的量浓度溶液时，定容时俯视刻度线，所配溶液浓度？', options: ['偏大', '无影响', '偏高', '偏小', '无法判断'], answer: 2, explanation: '俯视加水量不足刻度线，浓度偏高。' },
    { content: '配制一定物质的量浓度溶液时，转移后未洗涤烧杯和玻璃棒，浓度？', options: ['偏小', '偏大', '偏低', '无法判断', '无影响'], answer: 2, explanation: '部分溶质残留在烧杯中未转入容量瓶，浓度偏低。' },
    { content: '配制好的溶液从容量瓶转移到试剂瓶时有少量溅出，剩余溶液的浓度？', options: ['偏小', '无法判断', '无影响', '偏大'], answer: 2, explanation: '溶液均匀，取出任意一部分浓度不变。' },
    { content: '配制溶液时把量好的水倒入盛有氯化钠的烧杯外洒了几滴，配得浓度？', options: ['偏大', '无影响', '无法判断', '偏小'], answer: 0, explanation: '溶剂减少，浓度偏大。' },
    { content: '配制 500 mL 0.2 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['5.85 g', '11.7 g', '2.925 g', '6.85 g'], answer: 0, explanation: 'n = cV = 0.2 mol/L × 0.5 L = 0.1 mol；m = nM = 0.1 mol × 58.5 g/mol = 5.85 g。' },
    { content: '配制 1000 mL 0.1 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['58.5 g', '5.85 g', '2.925 g', '6.85 g'], answer: 1, explanation: 'n = cV = 0.1 mol/L × 1 L = 0.1 mol；m = nM = 0.1 mol × 58.5 g/mol = 5.85 g。' },
    { content: '配制 200 mL 0.5 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['5.85 g', '2.925 g', '11.7 g', '58.5 g'], answer: 0, explanation: 'n = cV = 0.5 mol/L × 0.2 L = 0.1 mol；m = nM = 0.1 mol × 58.5 g/mol = 5.85 g。' },
    { content: '配制 500 mL 1 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['30.25 g', '14.625 g', '29.25 g', '58.5 g'], answer: 2, explanation: 'n = cV = 1 mol/L × 0.5 L = 0.5 mol；m = nM = 0.5 mol × 58.5 g/mol = 29.25 g。' },
    { content: '配制 250 mL 0.4 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['2.925 g', '5.85 g', '58.5 g', '6.85 g'], answer: 1, explanation: 'n = cV = 0.4 mol/L × 0.25 L = 0.1 mol；m = nM = 0.1 mol × 58.5 g/mol = 5.85 g。' },
    { content: '配制 250 mL 2 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['292.5 g', '58.5 g', '29.25 g', '30.25 g'], answer: 2, explanation: 'n = cV = 2 mol/L × 0.25 L = 0.5 mol；m = nM = 0.5 mol × 58.5 g/mol = 29.25 g。' },
    { content: '配制 500 mL 0.1 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['3.925 g', '2.925 g', '1.463 g', '29.25 g'], answer: 1, explanation: 'n = cV = 0.1 mol/L × 0.5 L = 0.05 mol；m = nM = 0.05 mol × 58.5 g/mol = 2.925 g。' },
    { content: '配制 100 mL 0.5 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['5.85 g', '29.25 g', '3.925 g', '2.925 g'], answer: 3, explanation: 'n = cV = 0.5 mol/L × 0.1 L = 0.05 mol；m = nM = 0.05 mol × 58.5 g/mol = 2.925 g。' },
    { content: '配制 200 mL 1.5 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['8.775 g', '18.55 g', '175.5 g', '17.55 g'], answer: 3, explanation: 'n = cV = 1.5 mol/L × 0.2 L = 0.3 mol；m = nM = 0.3 mol × 58.5 g/mol = 17.55 g。' },
    { content: '配制 250 mL 0.2 mol/L 的氯化钠溶液（需容量瓶定容），需称取氯化钠固体的质量是？', options: ['1.463 g', '29.25 g', '3.925 g', '2.925 g'], answer: 3, explanation: 'n = cV = 0.2 mol/L × 0.25 L = 0.05 mol；m = nM = 0.05 mol × 58.5 g/mol = 2.925 g。' },
    { content: '配制 500 mL 0.1 mol/L 的氢氧化钠溶液（需容量瓶定容），需称取氢氧化钠固体的质量是？', options: ['3 g', '2 g', '4 g', '1 g'], answer: 1, explanation: 'n = cV = 0.1 mol/L × 0.5 L = 0.05 mol；m = nM = 0.05 mol × 40 g/mol = 2 g。' },
    { content: '配制 250 mL 0.5 mol/L 的氢氧化钠溶液（需容量瓶定容），需称取氢氧化钠固体的质量是？', options: ['50 g', '2.5 g', '6 g', '5 g'], answer: 3, explanation: 'n = cV = 0.5 mol/L × 0.25 L = 0.125 mol；m = nM = 0.125 mol × 40 g/mol = 5 g。' },
    { content: '配制 500 mL 1 mol/L 的氢氧化钠溶液（需容量瓶定容），需称取氢氧化钠固体的质量是？', options: ['200 g', '10 g', '40 g', '20 g'], answer: 3, explanation: 'n = cV = 1 mol/L × 0.5 L = 0.5 mol；m = nM = 0.5 mol × 40 g/mol = 20 g。' },
    { content: '配制 1000 mL 0.2 mol/L 的氢氧化钠溶液（需容量瓶定容），需称取氢氧化钠固体的质量是？', options: ['80 g', '16 g', '8 g', '4 g'], answer: 2, explanation: 'n = cV = 0.2 mol/L × 1 L = 0.2 mol；m = nM = 0.2 mol × 40 g/mol = 8 g。' },
    { content: '配制 200 mL 0.25 mol/L 的氢氧化钠溶液（需容量瓶定容），需称取氢氧化钠固体的质量是？', options: ['2 g', '1 g', '20 g', '3 g'], answer: 0, explanation: 'n = cV = 0.25 mol/L × 0.2 L = 0.05 mol；m = nM = 0.05 mol × 40 g/mol = 2 g。' },
  ],
  'mole_beach:1': [
    { content: '1 mol 任何物质含有的粒子数约为？', options: ['6.02×10²³', '3.14×10²³', '1.6×10¹⁹', '9.8×10²³'], answer: 0, explanation: '阿伏加德罗常数 NA ≈ 6.02×10²³ mol⁻¹。' },
    { content: '水的摩尔质量约为？', options: ['18 g/mol', '2 g/mol', '32 g/mol', '44 g/mol'], answer: 0, explanation: 'H₂O 的相对分子质量为 18，摩尔质量数值相同，单位为 g/mol。' },
    { content: '物质的量的符号和基本单位分别是？', options: ['m 和 g', 'n 和 mol', 'V 和 L', 'c 和 mol/L'], answer: 1, explanation: '物质的量用 n 表示，单位是摩尔（mol），是国际单位制七个基本量之一。' },
    { content: '1 mol 氧气（O₂）的质量是？', options: ['16 g', '32 g', '64 g', '2 g'], answer: 1, explanation: 'O₂ 相对分子质量为 32，1 mol 质量为 32 g。' },
    { content: '0.5 mol 水中约含有的水分子数为？', options: ['3.01×10²³', '6.02×10²³', '1.204×10²⁴', '0.5×10²³'], answer: 0, explanation: 'N = n × NA = 0.5 × 6.02×10²³ ≈ 3.01×10²³。' },
    { content: '摩尔质量的单位是？', options: ['g/mol', 'g', 'mol/L', 'kg'], answer: 0, explanation: '摩尔质量单位是克每摩尔。' },
    { content: '1 个水分子的质量约是？', options: ['3×10^-26 kg', '18 g', '6.02×10^23 g', '1 g'], answer: 0, explanation: '一个水分子质量 ≈ 18/(6.02×10^23) g ≈ 3×10^-26 kg。' },
    { content: '氧气的相对分子质量是？', options: ['32', '16', '8', '64'], answer: 0, explanation: 'O2 相对分子质量 = 16 × 2 = 32。' },
    { content: '物质的量符号是？', options: ['n', 'm', 'M', 'N'], answer: 0, explanation: '物质的量用 n 表示，质量 m，摩尔质量 M，粒子数 N。' },
    { content: '物质的量的基本单位（中文名称）是？', options: ['摩尔', '千克', '升', '个'], answer: 0, explanation: '物质的量是七个基本物理量之一，单位为摩尔（mol）。' },
    { content: '1 mol 任何粒子所含的粒子数约为？', options: ['6.02×10²³', '3.14×10²³', '6.02×10²⁴', '1×10²³'], answer: 0, explanation: '1 mol 粒子数即阿伏伽德罗常数，约为 6.02×10²³。' },
    { content: '水的摩尔质量是？', options: ['18 g/mol', '18 g', '2 g/mol', '36 g/mol'], answer: 0, explanation: 'H₂O 相对分子质量为 2×1 + 16 = 18，摩尔质量数值相同、单位为 g/mol。' },
    { content: '1 mol O₂ 的质量是？', options: ['32 g', '16 g', '32 g/mol', '22.4 g'], answer: 0, explanation: 'O₂ 摩尔质量为 32 g/mol，故 1 mol O₂ 质量为 32 g；g/mol 是摩尔质量单位而非质量。' },
    { content: '氧气（O₂）的摩尔质量是？', options: ['32 g/mol', '16 g/mol', '32 g', '22.4 L/mol'], answer: 0, explanation: 'O₂ 由两个氧原子组成，摩尔质量 = 2×16 = 32 g/mol；22.4 L/mol 是标况气体摩尔体积。' },
    { content: '0.5 mol H₂O 中含水分子的物质的量为？', options: ['0.5 mol', '1 mol', '2 mol', '18 mol'], answer: 0, explanation: '物质的量直接以 mol 计，0.5 mol 水就含 0.5 mol 水分子。' },
    { content: '阿伏伽德罗常数通常用哪个符号表示？', options: ['N_A', 'M', 'V_m', 'c'], answer: 0, explanation: 'N_A 表示阿伏伽德罗常数，M 为摩尔质量，V_m 为气体摩尔体积，c 为物质的量浓度。' },
    { content: '物质的量浓度常用的单位是？', options: ['mol/L', 'g/mL', 'L/mol', 'g/mol'], answer: 0, explanation: 'c = n/V，常用单位 mol/L；g/mL 是密度，L/mol 是气体摩尔体积，g/mol 是摩尔质量。' },
    { content: '水（H₂O）的摩尔质量为？', options: ['18 g/mol', '9 g/mol', '27 g/mol', '17 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×1 + 1×16 = 18，单位是 g/mol。' },
    { content: '二氧化碳的摩尔质量是？', options: ['28 g/mol', '44 g/mol', '66 g/mol', '22 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×12 + 2×16 = 44，单位是 g/mol。' },
    { content: '二氧化碳（CO₂）的摩尔质量为？', options: ['28 g/mol', '44 g/mol', '66 g/mol', '22 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×12 + 2×16 = 44，单位是 g/mol。' },
    { content: '一氧化碳的摩尔质量是？', options: ['14 g/mol', '56 g/mol', '28 g/mol', '42 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×12 + 1×16 = 28，单位是 g/mol。' },
    { content: '一氧化碳（CO）的摩尔质量为？', options: ['14 g/mol', '56 g/mol', '28 g/mol', '42 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×12 + 1×16 = 28，单位是 g/mol。' },
    { content: '氧气的摩尔质量是？', options: ['16 g/mol', '48 g/mol', '64 g/mol', '32 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×16 = 32，单位是 g/mol。' },
    { content: '氧气（O₂）的摩尔质量为？', options: ['16 g/mol', '48 g/mol', '64 g/mol', '32 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×16 = 32，单位是 g/mol。' },
    { content: '臭氧的摩尔质量是？', options: ['48 g/mol', '32 g/mol', '24 g/mol', '72 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：3×16 = 48，单位是 g/mol。' },
    { content: '臭氧（O₃）的摩尔质量为？', options: ['48 g/mol', '32 g/mol', '24 g/mol', '72 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：3×16 = 48，单位是 g/mol。' },
    { content: '氢气的摩尔质量是？', options: ['4 g/mol', '3 g/mol', '2 g/mol', '1 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×1 = 2，单位是 g/mol。' },
    { content: '氢气（H₂）的摩尔质量为？', options: ['4 g/mol', '3 g/mol', '2 g/mol', '1 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×1 = 2，单位是 g/mol。' },
    { content: '氮气的摩尔质量是？', options: ['14 g/mol', '42 g/mol', '28 g/mol', '56 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×14 = 28，单位是 g/mol。' },
    { content: '氮气（N₂）的摩尔质量为？', options: ['14 g/mol', '42 g/mol', '28 g/mol', '56 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×14 = 28，单位是 g/mol。' },
    { content: '氨气的摩尔质量是？', options: ['17 g/mol', '25.5 g/mol', '16 g/mol', '8.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 3×1 = 17，单位是 g/mol。' },
    { content: '氨气（NH₃）的摩尔质量为？', options: ['17 g/mol', '25.5 g/mol', '16 g/mol', '8.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 3×1 = 17，单位是 g/mol。' },
    { content: '甲烷的摩尔质量是？', options: ['15 g/mol', '24 g/mol', '16 g/mol', '8 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×12 + 4×1 = 16，单位是 g/mol。' },
    { content: '甲烷（CH₄）的摩尔质量为？', options: ['15 g/mol', '24 g/mol', '16 g/mol', '8 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×12 + 4×1 = 16，单位是 g/mol。' },
    { content: '氯化氢的摩尔质量是？', options: ['54.75 g/mol', '73 g/mol', '18.25 g/mol', '36.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×1 + 1×35.5 = 36.5，单位是 g/mol。' },
    { content: '氯化氢（HCl）的摩尔质量为？', options: ['54.75 g/mol', '73 g/mol', '18.25 g/mol', '36.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×1 + 1×35.5 = 36.5，单位是 g/mol。' },
    { content: '氯化钠的摩尔质量是？', options: ['29.25 g/mol', '117 g/mol', '87.75 g/mol', '58.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×23 + 1×35.5 = 58.5，单位是 g/mol。' },
    { content: '氯化钠（NaCl）的摩尔质量为？', options: ['29.25 g/mol', '117 g/mol', '87.75 g/mol', '58.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×23 + 1×35.5 = 58.5，单位是 g/mol。' },
    { content: '氢氧化钠的摩尔质量是？', options: ['20 g/mol', '60 g/mol', '80 g/mol', '40 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×23 + 1×16 + 1×1 = 40，单位是 g/mol。' },
    { content: '氢氧化钠（NaOH）的摩尔质量为？', options: ['20 g/mol', '60 g/mol', '80 g/mol', '40 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×23 + 1×16 + 1×1 = 40，单位是 g/mol。' },
    { content: '硫酸的摩尔质量是？', options: ['97 g/mol', '147 g/mol', '82 g/mol', '98 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×1 + 1×32 + 4×16 = 98，单位是 g/mol。' },
    { content: '硫酸（H₂SO₄）的摩尔质量为？', options: ['97 g/mol', '147 g/mol', '82 g/mol', '98 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×1 + 1×32 + 4×16 = 98，单位是 g/mol。' },
    { content: '碳酸钠的摩尔质量是？', options: ['83 g/mol', '106 g/mol', '53 g/mol', '159 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：2×23 + 1×12 + 3×16 = 106，单位是 g/mol。' },
    { content: '碳酸钠（Na₂CO₃）的摩尔质量为？', options: ['83 g/mol', '106 g/mol', '53 g/mol', '159 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：2×23 + 1×12 + 3×16 = 106，单位是 g/mol。' },
    { content: '碳酸钙的摩尔质量是？', options: ['150 g/mol', '100 g/mol', '84 g/mol', '50 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 1×12 + 3×16 = 100，单位是 g/mol。' },
    { content: '碳酸钙（CaCO₃）的摩尔质量为？', options: ['150 g/mol', '100 g/mol', '84 g/mol', '50 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 1×12 + 3×16 = 100，单位是 g/mol。' },
    { content: '氧化钙的摩尔质量是？', options: ['112 g/mol', '28 g/mol', '56 g/mol', '84 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 1×16 = 56，单位是 g/mol。' },
    { content: '氧化钙（CaO）的摩尔质量为？', options: ['112 g/mol', '28 g/mol', '56 g/mol', '84 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 1×16 = 56，单位是 g/mol。' },
    { content: '氧化铁的摩尔质量是？', options: ['240 g/mol', '104 g/mol', '80 g/mol', '160 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×56 + 3×16 = 160，单位是 g/mol。' },
    { content: '氧化铁（Fe₂O₃）的摩尔质量为？', options: ['240 g/mol', '104 g/mol', '80 g/mol', '160 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×56 + 3×16 = 160，单位是 g/mol。' },
    { content: '四氧化三铁的摩尔质量是？', options: ['176 g/mol', '232 g/mol', '348 g/mol', '216 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：3×56 + 4×16 = 232，单位是 g/mol。' },
    { content: '四氧化三铁（Fe₃O₄）的摩尔质量为？', options: ['176 g/mol', '232 g/mol', '348 g/mol', '216 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：3×56 + 4×16 = 232，单位是 g/mol。' },
    { content: '氧化铜的摩尔质量是？', options: ['40 g/mol', '120 g/mol', '160 g/mol', '80 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 1×16 = 80，单位是 g/mol。' },
    { content: '氧化铜（CuO）的摩尔质量为？', options: ['40 g/mol', '120 g/mol', '160 g/mol', '80 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 1×16 = 80，单位是 g/mol。' },
    { content: '二氧化硫的摩尔质量是？', options: ['96 g/mol', '32 g/mol', '48 g/mol', '64 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×32 + 2×16 = 64，单位是 g/mol。' },
    { content: '二氧化硫（SO₂）的摩尔质量为？', options: ['96 g/mol', '32 g/mol', '48 g/mol', '64 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×32 + 2×16 = 64，单位是 g/mol。' },
    { content: '三氧化硫的摩尔质量是？', options: ['80 g/mol', '40 g/mol', '120 g/mol', '64 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×32 + 3×16 = 80，单位是 g/mol。' },
    { content: '三氧化硫（SO₃）的摩尔质量为？', options: ['80 g/mol', '40 g/mol', '120 g/mol', '64 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×32 + 3×16 = 80，单位是 g/mol。' },
    { content: '硝酸的摩尔质量是？', options: ['31.5 g/mol', '47 g/mol', '94.5 g/mol', '63 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×1 + 1×14 + 3×16 = 63，单位是 g/mol。' },
    { content: '硝酸（HNO₃）的摩尔质量为？', options: ['31.5 g/mol', '47 g/mol', '94.5 g/mol', '63 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×1 + 1×14 + 3×16 = 63，单位是 g/mol。' },
    { content: '氯酸钾的摩尔质量是？', options: ['61.25 g/mol', '106.5 g/mol', '183.75 g/mol', '122.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×35.5 + 3×16 = 122.5，单位是 g/mol。' },
    { content: '氯酸钾（KClO₃）的摩尔质量为？', options: ['61.25 g/mol', '106.5 g/mol', '183.75 g/mol', '122.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×35.5 + 3×16 = 122.5，单位是 g/mol。' },
    { content: '高锰酸钾的摩尔质量是？', options: ['237 g/mol', '79 g/mol', '142 g/mol', '158 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×55 + 4×16 = 158，单位是 g/mol。' },
    { content: '高锰酸钾（KMnO₄）的摩尔质量为？', options: ['237 g/mol', '79 g/mol', '142 g/mol', '158 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×55 + 4×16 = 158，单位是 g/mol。' },
    { content: '氧化镁的摩尔质量是？', options: ['40 g/mol', '20 g/mol', '80 g/mol', '60 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×24 + 1×16 = 40，单位是 g/mol。' },
    { content: '氧化镁（MgO）的摩尔质量为？', options: ['40 g/mol', '20 g/mol', '80 g/mol', '60 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×24 + 1×16 = 40，单位是 g/mol。' },
    { content: '氧化铝的摩尔质量是？', options: ['86 g/mol', '102 g/mol', '153 g/mol', '75 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：2×27 + 3×16 = 102，单位是 g/mol。' },
    { content: '氧化铝（Al₂O₃）的摩尔质量为？', options: ['86 g/mol', '102 g/mol', '153 g/mol', '75 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：2×27 + 3×16 = 102，单位是 g/mol。' },
    { content: '二氧化硅的摩尔质量是？', options: ['44 g/mol', '90 g/mol', '60 g/mol', '30 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×28 + 2×16 = 60，单位是 g/mol。' },
    { content: '二氧化硅（SiO₂）的摩尔质量为？', options: ['44 g/mol', '90 g/mol', '60 g/mol', '30 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×28 + 2×16 = 60，单位是 g/mol。' },
    { content: '过氧化氢的摩尔质量是？', options: ['51 g/mol', '17 g/mol', '18 g/mol', '34 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×1 + 2×16 = 34，单位是 g/mol。' },
    { content: '过氧化氢（H₂O₂）的摩尔质量为？', options: ['51 g/mol', '17 g/mol', '18 g/mol', '34 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×1 + 2×16 = 34，单位是 g/mol。' },
    { content: '硫酸铜的摩尔质量是？', options: ['144 g/mol', '240 g/mol', '80 g/mol', '160 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 1×32 + 4×16 = 160，单位是 g/mol。' },
    { content: '硫酸铜（CuSO₄）的摩尔质量为？', options: ['144 g/mol', '240 g/mol', '80 g/mol', '160 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 1×32 + 4×16 = 160，单位是 g/mol。' },
    { content: '五水硫酸铜（胆矾）的摩尔质量是？', options: ['249 g/mol', '250 g/mol', '125 g/mol', '375 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 1×32 + 9×16 + 10×1 = 250，单位是 g/mol。' },
    { content: '五水硫酸铜（胆矾）（CuSO₄·5H₂O）的摩尔质量为？', options: ['249 g/mol', '250 g/mol', '125 g/mol', '375 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 1×32 + 9×16 + 10×1 = 250，单位是 g/mol。' },
    { content: '碳酸氢钠的摩尔质量是？', options: ['84 g/mol', '126 g/mol', '68 g/mol', '42 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×23 + 1×1 + 1×12 + 3×16 = 84，单位是 g/mol。' },
    { content: '碳酸氢钠（NaHCO₃）的摩尔质量为？', options: ['84 g/mol', '126 g/mol', '68 g/mol', '42 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×23 + 1×1 + 1×12 + 3×16 = 84，单位是 g/mol。' },
    { content: '氢氧化钙的摩尔质量是？', options: ['58 g/mol', '37 g/mol', '74 g/mol', '73 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 2×16 + 2×1 = 74，单位是 g/mol。' },
    { content: '氢氧化钙（Ca(OH)₂）的摩尔质量为？', options: ['58 g/mol', '37 g/mol', '74 g/mol', '73 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 2×16 + 2×1 = 74，单位是 g/mol。' },
    { content: '氯化铁的摩尔质量是？', options: ['162.5 g/mol', '81.25 g/mol', '127 g/mol', '243.75 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 3×35.5 = 162.5，单位是 g/mol。' },
    { content: '氯化铁（FeCl₃）的摩尔质量为？', options: ['162.5 g/mol', '81.25 g/mol', '127 g/mol', '243.75 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 3×35.5 = 162.5，单位是 g/mol。' },
    { content: '氯化亚铁的摩尔质量是？', options: ['127 g/mol', '190.5 g/mol', '63.5 g/mol', '91.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 2×35.5 = 127，单位是 g/mol。' },
    { content: '氯化亚铁（FeCl₂）的摩尔质量为？', options: ['127 g/mol', '190.5 g/mol', '63.5 g/mol', '91.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 2×35.5 = 127，单位是 g/mol。' },
    { content: '硫酸亚铁的摩尔质量是？', options: ['228 g/mol', '136 g/mol', '76 g/mol', '152 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 1×32 + 4×16 = 152，单位是 g/mol。' },
    { content: '硫酸亚铁（FeSO₄）的摩尔质量为？', options: ['228 g/mol', '136 g/mol', '76 g/mol', '152 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 1×32 + 4×16 = 152，单位是 g/mol。' },
    { content: '氯化钾的摩尔质量是？', options: ['74.5 g/mol', '149 g/mol', '37.25 g/mol', '111.75 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×35.5 = 74.5，单位是 g/mol。' },
    { content: '氯化钾（KCl）的摩尔质量为？', options: ['74.5 g/mol', '149 g/mol', '37.25 g/mol', '111.75 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×35.5 = 74.5，单位是 g/mol。' },
    { content: '硝酸钾的摩尔质量是？', options: ['151.5 g/mol', '101 g/mol', '85 g/mol', '50.5 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×14 + 3×16 = 101，单位是 g/mol。' },
    { content: '硝酸钾（KNO₃）的摩尔质量为？', options: ['151.5 g/mol', '101 g/mol', '85 g/mol', '50.5 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×14 + 3×16 = 101，单位是 g/mol。' },
    { content: '氯化铵的摩尔质量是？', options: ['53.5 g/mol', '26.75 g/mol', '52.5 g/mol', '80.25 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 4×1 + 1×35.5 = 53.5，单位是 g/mol。' },
    { content: '氯化铵（NH₄Cl）的摩尔质量为？', options: ['53.5 g/mol', '26.75 g/mol', '52.5 g/mol', '80.25 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 4×1 + 1×35.5 = 53.5，单位是 g/mol。' },
    { content: '硝酸铵的摩尔质量是？', options: ['64 g/mol', '120 g/mol', '66 g/mol', '80 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×14 + 4×1 + 3×16 = 80，单位是 g/mol。' },
    { content: '硝酸铵（NH₄NO₃）的摩尔质量为？', options: ['64 g/mol', '120 g/mol', '66 g/mol', '80 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×14 + 4×1 + 3×16 = 80，单位是 g/mol。' },
    { content: '硫酸钡的摩尔质量是？', options: ['233 g/mol', '217 g/mol', '116.5 g/mol', '349.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×137 + 1×32 + 4×16 = 233，单位是 g/mol。' },
    { content: '硫酸钡（BaSO₄）的摩尔质量为？', options: ['233 g/mol', '217 g/mol', '116.5 g/mol', '349.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×137 + 1×32 + 4×16 = 233，单位是 g/mol。' },
    { content: '硫酸锌的摩尔质量是？', options: ['80.5 g/mol', '145 g/mol', '241.5 g/mol', '161 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×65 + 1×32 + 4×16 = 161，单位是 g/mol。' },
    { content: '硫酸锌（ZnSO₄）的摩尔质量为？', options: ['80.5 g/mol', '145 g/mol', '241.5 g/mol', '161 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×65 + 1×32 + 4×16 = 161，单位是 g/mol。' },
    { content: '氯化镁的摩尔质量是？', options: ['47.5 g/mol', '59.5 g/mol', '95 g/mol', '142.5 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×24 + 2×35.5 = 95，单位是 g/mol。' },
    { content: '氯化镁（MgCl₂）的摩尔质量为？', options: ['47.5 g/mol', '59.5 g/mol', '95 g/mol', '142.5 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×24 + 2×35.5 = 95，单位是 g/mol。' },
    { content: '氧化钠的摩尔质量是？', options: ['62 g/mol', '93 g/mol', '39 g/mol', '31 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×23 + 1×16 = 62，单位是 g/mol。' },
    { content: '氧化钠（Na₂O）的摩尔质量为？', options: ['62 g/mol', '93 g/mol', '39 g/mol', '31 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×23 + 1×16 = 62，单位是 g/mol。' },
    { content: '氯化钙的摩尔质量是？', options: ['75.5 g/mol', '111 g/mol', '55.5 g/mol', '166.5 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 2×35.5 = 111，单位是 g/mol。' },
    { content: '氯化钙（CaCl₂）的摩尔质量为？', options: ['75.5 g/mol', '111 g/mol', '55.5 g/mol', '166.5 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×40 + 2×35.5 = 111，单位是 g/mol。' },
    { content: '乙酸的摩尔质量是？', options: ['90 g/mol', '59 g/mol', '60 g/mol', '30 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×12 + 4×1 + 2×16 = 60，单位是 g/mol。' },
    { content: '乙酸（CH₃COOH）的摩尔质量为？', options: ['90 g/mol', '59 g/mol', '60 g/mol', '30 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×12 + 4×1 + 2×16 = 60，单位是 g/mol。' },
    { content: '乙醇的摩尔质量是？', options: ['45 g/mol', '46 g/mol', '69 g/mol', '34 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：2×12 + 6×1 + 1×16 = 46，单位是 g/mol。' },
    { content: '乙醇（C₂H₅OH）的摩尔质量为？', options: ['45 g/mol', '46 g/mol', '69 g/mol', '34 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：2×12 + 6×1 + 1×16 = 46，单位是 g/mol。' },
    { content: '葡萄糖的摩尔质量是？', options: ['179 g/mol', '90 g/mol', '270 g/mol', '180 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：6×12 + 12×1 + 6×16 = 180，单位是 g/mol。' },
    { content: '葡萄糖（C₆H₁2O₆）的摩尔质量为？', options: ['179 g/mol', '90 g/mol', '270 g/mol', '180 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：6×12 + 12×1 + 6×16 = 180，单位是 g/mol。' },
    { content: '二氧化氮的摩尔质量是？', options: ['69 g/mol', '46 g/mol', '30 g/mol', '23 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 2×16 = 46，单位是 g/mol。' },
    { content: '二氧化氮（NO₂）的摩尔质量为？', options: ['69 g/mol', '46 g/mol', '30 g/mol', '23 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 2×16 = 46，单位是 g/mol。' },
    { content: '一氧化氮的摩尔质量是？', options: ['15 g/mol', '60 g/mol', '45 g/mol', '30 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 1×16 = 30，单位是 g/mol。' },
    { content: '一氧化氮（NO）的摩尔质量为？', options: ['15 g/mol', '60 g/mol', '45 g/mol', '30 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×14 + 1×16 = 30，单位是 g/mol。' },
    { content: '硫酸铝的摩尔质量是？', options: ['342 g/mol', '310 g/mol', '513 g/mol', '315 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×27 + 3×32 + 12×16 = 342，单位是 g/mol。' },
    { content: '硫酸铝（Al₂(SO₄)₃）的摩尔质量为？', options: ['342 g/mol', '310 g/mol', '513 g/mol', '315 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×27 + 3×32 + 12×16 = 342，单位是 g/mol。' },
    { content: '硝酸铜的摩尔质量是？', options: ['174 g/mol', '188 g/mol', '94 g/mol', '282 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 2×14 + 6×16 = 188，单位是 g/mol。' },
    { content: '硝酸铜（Cu(NO₃)₂）的摩尔质量为？', options: ['174 g/mol', '188 g/mol', '94 g/mol', '282 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×64 + 2×14 + 6×16 = 188，单位是 g/mol。' },
    { content: '氢氧化铁的摩尔质量是？', options: ['107 g/mol', '53.5 g/mol', '91 g/mol', '160.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 3×16 + 3×1 = 107，单位是 g/mol。' },
    { content: '氢氧化铁（Fe(OH)₃）的摩尔质量为？', options: ['107 g/mol', '53.5 g/mol', '91 g/mol', '160.5 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：1×56 + 3×16 + 3×1 = 107，单位是 g/mol。' },
    { content: '硫酸铵的摩尔质量是？', options: ['131 g/mol', '118 g/mol', '198 g/mol', '132 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×14 + 8×1 + 1×32 + 4×16 = 132，单位是 g/mol。' },
    { content: '硫酸铵（(NH₄)₂SO₄）的摩尔质量为？', options: ['131 g/mol', '118 g/mol', '198 g/mol', '132 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：2×14 + 8×1 + 1×32 + 4×16 = 132，单位是 g/mol。' },
    { content: '氯化银的摩尔质量是？', options: ['71.75 g/mol', '287 g/mol', '215.25 g/mol', '143.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×108 + 1×35.5 = 143.5，单位是 g/mol。' },
    { content: '氯化银（AgCl）的摩尔质量为？', options: ['71.75 g/mol', '287 g/mol', '215.25 g/mol', '143.5 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×108 + 1×35.5 = 143.5，单位是 g/mol。' },
    { content: '五氧化二磷的摩尔质量是？', options: ['142 g/mol', '213 g/mol', '111 g/mol', '71 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×31 + 5×16 = 142，单位是 g/mol。' },
    { content: '五氧化二磷（P₂O₅）的摩尔质量为？', options: ['142 g/mol', '213 g/mol', '111 g/mol', '71 g/mol'], answer: 0, explanation: '摩尔质量 = 相对分子质量对应值：2×31 + 5×16 = 142，单位是 g/mol。' },
    { content: '硫化锌的摩尔质量是？', options: ['48.5 g/mol', '97 g/mol', '194 g/mol', '145.5 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×65 + 1×32 = 97，单位是 g/mol。' },
    { content: '硫化锌（ZnS）的摩尔质量为？', options: ['48.5 g/mol', '97 g/mol', '194 g/mol', '145.5 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：1×65 + 1×32 = 97，单位是 g/mol。' },
    { content: '氧化锌的摩尔质量是？', options: ['121.5 g/mol', '40.5 g/mol', '162 g/mol', '81 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×65 + 1×16 = 81，单位是 g/mol。' },
    { content: '氧化锌（ZnO）的摩尔质量为？', options: ['121.5 g/mol', '40.5 g/mol', '162 g/mol', '81 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×65 + 1×16 = 81，单位是 g/mol。' },
    { content: '氧化汞的摩尔质量是？', options: ['108.5 g/mol', '434 g/mol', '217 g/mol', '325.5 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×201 + 1×16 = 217，单位是 g/mol。' },
    { content: '氧化汞（HgO）的摩尔质量为？', options: ['108.5 g/mol', '434 g/mol', '217 g/mol', '325.5 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×201 + 1×16 = 217，单位是 g/mol。' },
    { content: '二氧化锰的摩尔质量是？', options: ['43.5 g/mol', '130.5 g/mol', '71 g/mol', '87 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×55 + 2×16 = 87，单位是 g/mol。' },
    { content: '二氧化锰（MnO₂）的摩尔质量为？', options: ['43.5 g/mol', '130.5 g/mol', '71 g/mol', '87 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×55 + 2×16 = 87，单位是 g/mol。' },
    { content: '锰酸钾的摩尔质量是？', options: ['158 g/mol', '295.5 g/mol', '197 g/mol', '181 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×39 + 1×55 + 4×16 = 197，单位是 g/mol。' },
    { content: '锰酸钾（K₂MnO₄）的摩尔质量为？', options: ['158 g/mol', '295.5 g/mol', '197 g/mol', '181 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：2×39 + 1×55 + 4×16 = 197，单位是 g/mol。' },
    { content: '硝酸镁的摩尔质量是？', options: ['134 g/mol', '222 g/mol', '148 g/mol', '132 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×24 + 2×14 + 6×16 = 148，单位是 g/mol。' },
    { content: '硝酸镁（Mg(NO₃)₂）的摩尔质量为？', options: ['134 g/mol', '222 g/mol', '148 g/mol', '132 g/mol'], answer: 2, explanation: '摩尔质量 = 相对分子质量对应值：1×24 + 2×14 + 6×16 = 148，单位是 g/mol。' },
    { content: '氢氧化钾的摩尔质量是？', options: ['112 g/mol', '84 g/mol', '28 g/mol', '56 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×16 + 1×1 = 56，单位是 g/mol。' },
    { content: '氢氧化钾（KOH）的摩尔质量为？', options: ['112 g/mol', '84 g/mol', '28 g/mol', '56 g/mol'], answer: 3, explanation: '摩尔质量 = 相对分子质量对应值：1×39 + 1×16 + 1×1 = 56，单位是 g/mol。' },
    { content: '磷酸的摩尔质量是？', options: ['147 g/mol', '98 g/mol', '82 g/mol', '97 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：3×1 + 1×31 + 4×16 = 98，单位是 g/mol。' },
    { content: '磷酸（H₃PO₄）的摩尔质量为？', options: ['147 g/mol', '98 g/mol', '82 g/mol', '97 g/mol'], answer: 1, explanation: '摩尔质量 = 相对分子质量对应值：3×1 + 1×31 + 4×16 = 98，单位是 g/mol。' },
    { content: '物质的量的基本单位是？', options: ['升', '千克', '个', '摩尔（mol）'], answer: 3, explanation: '物质的量是七个基本物理量之一，单位是摩尔，符号 mol。' },
    { content: '阿伏伽德罗常数的数值约为？', options: ['6.02×10²³', '3.14×10²³', '1×10²³', '6.02×10²⁴'], answer: 0, explanation: '1 mol 任何粒子的数目都约为 6.02×10²³，即阿伏伽德罗常数。' },
    { content: '摩尔质量在数值上等于？', options: ['物质的粒子个数', '物质的密度', '物质的体积', '粒子（分子或原子）的相对分子（原子）质量'], answer: 3, explanation: '摩尔质量以 g/mol 为单位时，数值上等于相对分子质量或相对原子质量。' },
    { content: '摩尔质量的常用单位是？', options: ['g', 'L/mol', 'mol', 'g/mol（克每摩尔）'], answer: 3, explanation: '摩尔质量单位是 g/mol；g 是质量单位，L/mol 是气体摩尔体积单位。' },
    { content: '标准状况是指？', options: ['0 ℃ 和 22.4 kPa', '20 ℃ 和 101 kPa', '25 ℃ 和 101 kPa', '0 ℃ 和 101 kPa'], answer: 3, explanation: '标准状况（STP）指 0 ℃、101 kPa，此时气体摩尔体积约为 22.4 L/mol。' },
  ],
  'mole_beach:2': [
    { content: '36 g 水的物质的量是？', options: ['1 mol', '2 mol', '3 mol', '18 mol'], answer: 1, explanation: 'n = m/M = 36/18 = 2 mol。' },
    { content: '标准状况下，1 mol 任何气体的体积约为？', options: ['1 L', '11.2 L', '22.4 L', '44.8 L'], answer: 2, explanation: '标准状况（0℃、101 kPa）下气体摩尔体积 Vm ≈ 22.4 L/mol。' },
    { content: '标准状况下 11.2 L 二氧化碳的物质的量是？', options: ['0.25 mol', '0.5 mol', '1 mol', '2 mol'], answer: 1, explanation: 'n = V/Vm = 11.2/22.4 = 0.5 mol。' },
    { content: '2 mol 硫酸（H₂SO₄）中含氢原子的物质的量为？', options: ['2 mol', '4 mol', '6 mol', '8 mol'], answer: 1, explanation: '每个 H₂SO₄ 含 2 个 H 原子，2 mol × 2 = 4 mol 氢原子。' },
    { content: '相同质量的氧气和氢气，所含分子数之比（O₂:H₂）为？', options: ['1:1', '1:8', '1:16', '16:1'], answer: 2, explanation: '设质量均为 m，n(O₂):n(H₂) = (m/32):(m/2) = 1:16，分子数之比等于物质的量之比。' },
    { content: '9 g 水的物质的量约为？', options: ['0.5 mol', '1 mol', '9 mol', '18 mol'], answer: 0, explanation: 'n = m/M = 9/18 = 0.5 mol。' },
    { content: '2 mol O2 含有的氧原子数为？', options: ['约 2.408×10^24', '约 6.02×10^23', '约 3.01×10^23', '约 1.204×10^24'], answer: 0, explanation: '2 mol O2 含 4 mol O 原子 = 4 × 6.02×10^23 ≈ 2.408×10^24。' },
    { content: '44 g CO2 的物质的量是？', options: ['1 mol', '44 mol', '2 mol', '0.44 mol'], answer: 0, explanation: 'n = 44/44 = 1 mol。' },
    { content: '化学方程式计算中，物质质量比等于？', options: ['相对分子质量 × 化学计量数之比', '化学计量数之比', '摩尔质量之比', '任意比'], answer: 0, explanation: '按方程式各物质（计量数 × 相对分子/原子质量）成比例。' },
    { content: '标准状况下，1 mol 气体的体积约为？', options: ['22.4 L', '18 L', '1 L', '100 L'], answer: 0, explanation: '标准状况（0 ℃、101 kPa）气体摩尔体积约 22.4 L/mol。' },
    { content: '3.01×10^23 个水分子的物质的量约为？', options: ['0.5 mol', '1 mol', '3 mol', '6 mol'], answer: 0, explanation: 'n = N/NA = 3.01×10^23 ÷ 6.02×10^23 = 0.5 mol。' },
    { content: '标准状况下，2 mol CO₂ 的体积约为？', options: ['44.8 L', '22.4 L', '11.2 L', '67.2 L'], answer: 0, explanation: 'V = n × V_m = 2 mol × 22.4 L/mol = 44.8 L。' },
    { content: '18 g 水的物质的量是？', options: ['1 mol', '2 mol', '0.5 mol', '18 mol'], answer: 0, explanation: '水的摩尔质量为 18 g/mol，n = m/M = 18/18 = 1 mol。' },
    { content: '200 mL 0.5 mol/L 的 NaCl 溶液中含 NaCl 的物质的量为？', options: ['0.1 mol', '0.5 mol', '0.2 mol', '1 mol'], answer: 0, explanation: '200 mL = 0.2 L，n = cV = 0.5 × 0.2 = 0.1 mol。' },
    { content: '同温同压下，相同物质的量的不同气体具有相同的？', options: ['体积', '质量', '密度', '分子大小'], answer: 0, explanation: '阿伏伽德罗定律：同温同压下，相同物质的量的任何气体占有相同体积。' },
    { content: '64 g SO₂ 的物质的量是？', options: ['1 mol', '0.5 mol', '2 mol', '64 mol'], answer: 0, explanation: 'M(SO₂) = 32 + 2×16 = 64 g/mol，n = 64/64 = 1 mol。' },
    { content: '配制 100 mL 0.1 mol/L NaOH 溶液，需 NaOH 固体？', options: ['0.4 g', '4 g', '0.1 g', '40 g'], answer: 0, explanation: 'n = 0.1 L × 0.1 mol/L = 0.01 mol，m = 0.01 × 40 = 0.4 g。' },
    { content: '标准状况下 11.2 L H₂ 的物质的量是？', options: ['0.5 mol', '1 mol', '2 mol', '0.25 mol'], answer: 0, explanation: 'n = V/V_m = 11.2 / 22.4 = 0.5 mol。' },
    { content: '22.4 L/mol 表示的含义是？', options: ['标准状况下 1 mol 气体的体积', '任意状况下 1 mol 气体的体积', '1 mol 液体的体积', '1 g 气体的体积'], answer: 0, explanation: '22.4 L/mol 是标准状况（0 ℃、101 kPa）下的气体摩尔体积，只适用于气体。' },
    { content: '9 g 水的物质的量是？', options: ['1 mol', '0.281 mol', '0.5 mol', '0.205 mol'], answer: 2, explanation: 'n = m ÷ M = 9 g ÷ 18 g/mol = 0.5 mol。' },
    { content: '计算：9 g 水（H₂O）的物质的量为？', options: ['1 mol', '0.281 mol', '0.5 mol', '0.205 mol'], answer: 2, explanation: 'n = m ÷ M = 9 g ÷ 18 g/mol = 0.5 mol。' },
    { content: '9 g 水中含有的物质的量约是？', options: ['1 mol', '0.281 mol', '0.5 mol', '0.205 mol'], answer: 2, explanation: 'n = m ÷ M = 9 g ÷ 18 g/mol = 0.5 mol。' },
    { content: '计算：18 g 水（H₂O）的物质的量为？', options: ['0.5 mol', '0.409 mol', '0.562 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 18 g ÷ 18 g/mol = 1 mol。' },
    { content: '18 g 水中含有的物质的量约是？', options: ['0.5 mol', '0.409 mol', '0.562 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 18 g ÷ 18 g/mol = 1 mol。' },
    { content: '计算：36 g 水（H₂O）的物质的量为？', options: ['1.125 mol', '1 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = m ÷ M = 36 g ÷ 18 g/mol = 2 mol。' },
    { content: '36 g 水中含有的物质的量约是？', options: ['1.125 mol', '1 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = m ÷ M = 36 g ÷ 18 g/mol = 2 mol。' },
    { content: '4.5 g 水的物质的量是？', options: ['0.125 mol', '0.102 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 4.5 g ÷ 18 g/mol = 0.25 mol。' },
    { content: '计算：4.5 g 水（H₂O）的物质的量为？', options: ['0.125 mol', '0.102 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 4.5 g ÷ 18 g/mol = 0.25 mol。' },
    { content: '4.5 g 水中含有的物质的量约是？', options: ['0.125 mol', '0.102 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 4.5 g ÷ 18 g/mol = 0.25 mol。' },
    { content: '72 g 水的物质的量是？', options: ['2.25 mol', '2 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 72 g ÷ 18 g/mol = 4 mol。' },
    { content: '计算：72 g 水（H₂O）的物质的量为？', options: ['2.25 mol', '2 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 72 g ÷ 18 g/mol = 4 mol。' },
    { content: '72 g 水中含有的物质的量约是？', options: ['2.25 mol', '2 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 72 g ÷ 18 g/mol = 4 mol。' },
    { content: '22 g 二氧化碳的物质的量是？', options: ['0.5 mol', '0.688 mol', '0.25 mol', '1.222 mol'], answer: 0, explanation: 'n = m ÷ M = 22 g ÷ 44 g/mol = 0.5 mol。' },
    { content: '计算：22 g 二氧化碳（CO₂）的物质的量为？', options: ['0.5 mol', '0.688 mol', '0.25 mol', '1.222 mol'], answer: 0, explanation: 'n = m ÷ M = 22 g ÷ 44 g/mol = 0.5 mol。' },
    { content: '22 g 二氧化碳中含有的物质的量约是？', options: ['0.5 mol', '0.688 mol', '0.25 mol', '1.222 mol'], answer: 0, explanation: 'n = m ÷ M = 22 g ÷ 44 g/mol = 0.5 mol。' },
    { content: '44 g 二氧化碳的物质的量是？', options: ['2 mol', '1 mol', '2.444 mol', '1.375 mol'], answer: 1, explanation: 'n = m ÷ M = 44 g ÷ 44 g/mol = 1 mol。' },
    { content: '计算：44 g 二氧化碳（CO₂）的物质的量为？', options: ['2 mol', '1 mol', '2.444 mol', '1.375 mol'], answer: 1, explanation: 'n = m ÷ M = 44 g ÷ 44 g/mol = 1 mol。' },
    { content: '44 g 二氧化碳中含有的物质的量约是？', options: ['2 mol', '1 mol', '2.444 mol', '1.375 mol'], answer: 1, explanation: 'n = m ÷ M = 44 g ÷ 44 g/mol = 1 mol。' },
    { content: '88 g 二氧化碳的物质的量是？', options: ['2 mol', '4.889 mol', '2.75 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 88 g ÷ 44 g/mol = 2 mol。' },
    { content: '计算：88 g 二氧化碳（CO₂）的物质的量为？', options: ['2 mol', '4.889 mol', '2.75 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 88 g ÷ 44 g/mol = 2 mol。' },
    { content: '88 g 二氧化碳中含有的物质的量约是？', options: ['2 mol', '4.889 mol', '2.75 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 88 g ÷ 44 g/mol = 2 mol。' },
    { content: '11 g 二氧化碳的物质的量是？', options: ['0.25 mol', '0.125 mol', '0.611 mol', '0.344 mol'], answer: 0, explanation: 'n = m ÷ M = 11 g ÷ 44 g/mol = 0.25 mol。' },
    { content: '计算：11 g 二氧化碳（CO₂）的物质的量为？', options: ['0.25 mol', '0.125 mol', '0.611 mol', '0.344 mol'], answer: 0, explanation: 'n = m ÷ M = 11 g ÷ 44 g/mol = 0.25 mol。' },
    { content: '11 g 二氧化碳中含有的物质的量约是？', options: ['0.25 mol', '0.125 mol', '0.611 mol', '0.344 mol'], answer: 0, explanation: 'n = m ÷ M = 11 g ÷ 44 g/mol = 0.25 mol。' },
    { content: '176 g 二氧化碳的物质的量是？', options: ['5.5 mol', '8 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 176 g ÷ 44 g/mol = 4 mol。' },
    { content: '计算：176 g 二氧化碳（CO₂）的物质的量为？', options: ['5.5 mol', '8 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 176 g ÷ 44 g/mol = 4 mol。' },
    { content: '176 g 二氧化碳中含有的物质的量约是？', options: ['5.5 mol', '8 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 176 g ÷ 44 g/mol = 4 mol。' },
    { content: '14 g 一氧化碳的物质的量是？', options: ['0.25 mol', '0.5 mol', '1 mol', '0.438 mol'], answer: 1, explanation: 'n = m ÷ M = 14 g ÷ 28 g/mol = 0.5 mol。' },
    { content: '计算：14 g 一氧化碳（CO）的物质的量为？', options: ['0.25 mol', '0.5 mol', '1 mol', '0.438 mol'], answer: 1, explanation: 'n = m ÷ M = 14 g ÷ 28 g/mol = 0.5 mol。' },
    { content: '14 g 一氧化碳中含有的物质的量约是？', options: ['0.25 mol', '0.5 mol', '1 mol', '0.438 mol'], answer: 1, explanation: 'n = m ÷ M = 14 g ÷ 28 g/mol = 0.5 mol。' },
    { content: '28 g 一氧化碳的物质的量是？', options: ['1.556 mol', '0.875 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 28 g ÷ 28 g/mol = 1 mol。' },
    { content: '计算：28 g 一氧化碳（CO）的物质的量为？', options: ['1.556 mol', '0.875 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 28 g ÷ 28 g/mol = 1 mol。' },
    { content: '28 g 一氧化碳中含有的物质的量约是？', options: ['1.556 mol', '0.875 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 28 g ÷ 28 g/mol = 1 mol。' },
    { content: '56 g 一氧化碳的物质的量是？', options: ['2 mol', '1.273 mol', '1.75 mol', '3.111 mol'], answer: 0, explanation: 'n = m ÷ M = 56 g ÷ 28 g/mol = 2 mol。' },
    { content: '计算：56 g 一氧化碳（CO）的物质的量为？', options: ['2 mol', '1.273 mol', '1.75 mol', '3.111 mol'], answer: 0, explanation: 'n = m ÷ M = 56 g ÷ 28 g/mol = 2 mol。' },
    { content: '56 g 一氧化碳中含有的物质的量约是？', options: ['2 mol', '1.273 mol', '1.75 mol', '3.111 mol'], answer: 0, explanation: 'n = m ÷ M = 56 g ÷ 28 g/mol = 2 mol。' },
    { content: '7 g 一氧化碳的物质的量是？', options: ['0.219 mol', '0.389 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 7 g ÷ 28 g/mol = 0.25 mol。' },
    { content: '计算：7 g 一氧化碳（CO）的物质的量为？', options: ['0.219 mol', '0.389 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 7 g ÷ 28 g/mol = 0.25 mol。' },
    { content: '7 g 一氧化碳中含有的物质的量约是？', options: ['0.219 mol', '0.389 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 7 g ÷ 28 g/mol = 0.25 mol。' },
    { content: '112 g 一氧化碳的物质的量是？', options: ['8 mol', '2.545 mol', '3.5 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 112 g ÷ 28 g/mol = 4 mol。' },
    { content: '计算：112 g 一氧化碳（CO）的物质的量为？', options: ['8 mol', '2.545 mol', '3.5 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 112 g ÷ 28 g/mol = 4 mol。' },
    { content: '112 g 一氧化碳中含有的物质的量约是？', options: ['8 mol', '2.545 mol', '3.5 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 112 g ÷ 28 g/mol = 4 mol。' },
    { content: '16 g 氧气的物质的量是？', options: ['1 mol', '0.5 mol', '0.889 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 16 g ÷ 32 g/mol = 0.5 mol。' },
    { content: '计算：16 g 氧气（O₂）的物质的量为？', options: ['1 mol', '0.5 mol', '0.889 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 16 g ÷ 32 g/mol = 0.5 mol。' },
    { content: '16 g 氧气中含有的物质的量约是？', options: ['1 mol', '0.5 mol', '0.889 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 16 g ÷ 32 g/mol = 0.5 mol。' },
    { content: '32 g 氧气的物质的量是？', options: ['0.5 mol', '2 mol', '1 mol', '1.778 mol'], answer: 2, explanation: 'n = m ÷ M = 32 g ÷ 32 g/mol = 1 mol。' },
    { content: '计算：32 g 氧气（O₂）的物质的量为？', options: ['0.5 mol', '2 mol', '1 mol', '1.778 mol'], answer: 2, explanation: 'n = m ÷ M = 32 g ÷ 32 g/mol = 1 mol。' },
    { content: '32 g 氧气中含有的物质的量约是？', options: ['0.5 mol', '2 mol', '1 mol', '1.778 mol'], answer: 2, explanation: 'n = m ÷ M = 32 g ÷ 32 g/mol = 1 mol。' },
    { content: '64 g 氧气的物质的量是？', options: ['4 mol', '1 mol', '3.556 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 64 g ÷ 32 g/mol = 2 mol。' },
    { content: '计算：64 g 氧气（O₂）的物质的量为？', options: ['4 mol', '1 mol', '3.556 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 64 g ÷ 32 g/mol = 2 mol。' },
    { content: '64 g 氧气中含有的物质的量约是？', options: ['4 mol', '1 mol', '3.556 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 64 g ÷ 32 g/mol = 2 mol。' },
    { content: '8 g 氧气的物质的量是？', options: ['0.444 mol', '0.25 mol', '0.182 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 8 g ÷ 32 g/mol = 0.25 mol。' },
    { content: '计算：8 g 氧气（O₂）的物质的量为？', options: ['0.444 mol', '0.25 mol', '0.182 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 8 g ÷ 32 g/mol = 0.25 mol。' },
    { content: '8 g 氧气中含有的物质的量约是？', options: ['0.444 mol', '0.25 mol', '0.182 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 8 g ÷ 32 g/mol = 0.25 mol。' },
    { content: '128 g 氧气的物质的量是？', options: ['2 mol', '8 mol', '4 mol', '2.909 mol'], answer: 2, explanation: 'n = m ÷ M = 128 g ÷ 32 g/mol = 4 mol。' },
    { content: '计算：128 g 氧气（O₂）的物质的量为？', options: ['2 mol', '8 mol', '4 mol', '2.909 mol'], answer: 2, explanation: 'n = m ÷ M = 128 g ÷ 32 g/mol = 4 mol。' },
    { content: '128 g 氧气中含有的物质的量约是？', options: ['2 mol', '8 mol', '4 mol', '2.909 mol'], answer: 2, explanation: 'n = m ÷ M = 128 g ÷ 32 g/mol = 4 mol。' },
    { content: '24 g 臭氧的物质的量是？', options: ['1 mol', '2 mol', '0.75 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 24 g ÷ 48 g/mol = 0.5 mol。' },
    { content: '计算：24 g 臭氧（O₃）的物质的量为？', options: ['1 mol', '2 mol', '0.75 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 24 g ÷ 48 g/mol = 0.5 mol。' },
    { content: '24 g 臭氧中含有的物质的量约是？', options: ['1 mol', '2 mol', '0.75 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 24 g ÷ 48 g/mol = 0.5 mol。' },
    { content: '48 g 臭氧的物质的量是？', options: ['2.667 mol', '1.091 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 48 g ÷ 48 g/mol = 1 mol。' },
    { content: '计算：48 g 臭氧（O₃）的物质的量为？', options: ['2.667 mol', '1.091 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 48 g ÷ 48 g/mol = 1 mol。' },
    { content: '48 g 臭氧中含有的物质的量约是？', options: ['2.667 mol', '1.091 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 48 g ÷ 48 g/mol = 1 mol。' },
    { content: '96 g 臭氧的物质的量是？', options: ['3 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 96 g ÷ 48 g/mol = 2 mol。' },
    { content: '计算：96 g 臭氧（O₃）的物质的量为？', options: ['3 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 96 g ÷ 48 g/mol = 2 mol。' },
    { content: '96 g 臭氧中含有的物质的量约是？', options: ['3 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 96 g ÷ 48 g/mol = 2 mol。' },
    { content: '12 g 臭氧的物质的量是？', options: ['0.375 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 12 g ÷ 48 g/mol = 0.25 mol。' },
    { content: '计算：12 g 臭氧（O₃）的物质的量为？', options: ['0.375 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 12 g ÷ 48 g/mol = 0.25 mol。' },
    { content: '12 g 臭氧中含有的物质的量约是？', options: ['0.375 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 12 g ÷ 48 g/mol = 0.25 mol。' },
    { content: '192 g 臭氧的物质的量是？', options: ['8 mol', '4 mol', '2 mol', '4.364 mol'], answer: 1, explanation: 'n = m ÷ M = 192 g ÷ 48 g/mol = 4 mol。' },
    { content: '计算：192 g 臭氧（O₃）的物质的量为？', options: ['8 mol', '4 mol', '2 mol', '4.364 mol'], answer: 1, explanation: 'n = m ÷ M = 192 g ÷ 48 g/mol = 4 mol。' },
    { content: '192 g 臭氧中含有的物质的量约是？', options: ['8 mol', '4 mol', '2 mol', '4.364 mol'], answer: 1, explanation: 'n = m ÷ M = 192 g ÷ 48 g/mol = 4 mol。' },
    { content: '1 g 氢气的物质的量是？', options: ['0.25 mol', '2 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 1 g ÷ 2 g/mol = 0.5 mol。' },
    { content: '计算：1 g 氢气（H₂）的物质的量为？', options: ['0.25 mol', '2 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 1 g ÷ 2 g/mol = 0.5 mol。' },
    { content: '1 g 氢气中含有的物质的量约是？', options: ['0.25 mol', '2 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 1 g ÷ 2 g/mol = 0.5 mol。' },
    { content: '2 g 氢气的物质的量是？', options: ['0.5 mol', '1.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 2 g ÷ 2 g/mol = 1 mol。' },
    { content: '计算：2 g 氢气（H₂）的物质的量为？', options: ['0.5 mol', '1.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 2 g ÷ 2 g/mol = 1 mol。' },
    { content: '2 g 氢气中含有的物质的量约是？', options: ['0.5 mol', '1.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 2 g ÷ 2 g/mol = 1 mol。' },
    { content: '4 g 氢气的物质的量是？', options: ['4 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 4 g ÷ 2 g/mol = 2 mol。' },
    { content: '计算：4 g 氢气（H₂）的物质的量为？', options: ['4 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 4 g ÷ 2 g/mol = 2 mol。' },
    { content: '4 g 氢气中含有的物质的量约是？', options: ['4 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 4 g ÷ 2 g/mol = 2 mol。' },
    { content: '0.5 g 氢气的物质的量是？', options: ['0.375 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 0.5 g ÷ 2 g/mol = 0.25 mol。' },
    { content: '计算：0.5 g 氢气（H₂）的物质的量为？', options: ['0.375 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 0.5 g ÷ 2 g/mol = 0.25 mol。' },
    { content: '0.5 g 氢气中含有的物质的量约是？', options: ['0.375 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 0.5 g ÷ 2 g/mol = 0.25 mol。' },
    { content: '8 g 氢气的物质的量是？', options: ['2 mol', '6 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 8 g ÷ 2 g/mol = 4 mol。' },
    { content: '计算：8 g 氢气（H₂）的物质的量为？', options: ['2 mol', '6 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 8 g ÷ 2 g/mol = 4 mol。' },
    { content: '8 g 氢气中含有的物质的量约是？', options: ['2 mol', '6 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 8 g ÷ 2 g/mol = 4 mol。' },
    { content: '14 g 氮气的物质的量是？', options: ['0.778 mol', '0.25 mol', '0.5 mol', '0.438 mol'], answer: 2, explanation: 'n = m ÷ M = 14 g ÷ 28 g/mol = 0.5 mol。' },
    { content: '计算：14 g 氮气（N₂）的物质的量为？', options: ['0.778 mol', '0.25 mol', '0.5 mol', '0.438 mol'], answer: 2, explanation: 'n = m ÷ M = 14 g ÷ 28 g/mol = 0.5 mol。' },
    { content: '14 g 氮气中含有的物质的量约是？', options: ['0.778 mol', '0.25 mol', '0.5 mol', '0.438 mol'], answer: 2, explanation: 'n = m ÷ M = 14 g ÷ 28 g/mol = 0.5 mol。' },
    { content: '28 g 氮气的物质的量是？', options: ['1 mol', '0.5 mol', '2 mol', '1.556 mol'], answer: 0, explanation: 'n = m ÷ M = 28 g ÷ 28 g/mol = 1 mol。' },
    { content: '计算：28 g 氮气（N₂）的物质的量为？', options: ['1 mol', '0.5 mol', '2 mol', '1.556 mol'], answer: 0, explanation: 'n = m ÷ M = 28 g ÷ 28 g/mol = 1 mol。' },
    { content: '28 g 氮气中含有的物质的量约是？', options: ['1 mol', '0.5 mol', '2 mol', '1.556 mol'], answer: 0, explanation: 'n = m ÷ M = 28 g ÷ 28 g/mol = 1 mol。' },
    { content: '56 g 氮气的物质的量是？', options: ['3.111 mol', '2 mol', '1.75 mol', '1.273 mol'], answer: 1, explanation: 'n = m ÷ M = 56 g ÷ 28 g/mol = 2 mol。' },
    { content: '计算：56 g 氮气（N₂）的物质的量为？', options: ['3.111 mol', '2 mol', '1.75 mol', '1.273 mol'], answer: 1, explanation: 'n = m ÷ M = 56 g ÷ 28 g/mol = 2 mol。' },
    { content: '56 g 氮气中含有的物质的量约是？', options: ['3.111 mol', '2 mol', '1.75 mol', '1.273 mol'], answer: 1, explanation: 'n = m ÷ M = 56 g ÷ 28 g/mol = 2 mol。' },
    { content: '7 g 氮气的物质的量是？', options: ['0.25 mol', '0.389 mol', '0.5 mol', '0.125 mol'], answer: 0, explanation: 'n = m ÷ M = 7 g ÷ 28 g/mol = 0.25 mol。' },
    { content: '计算：7 g 氮气（N₂）的物质的量为？', options: ['0.25 mol', '0.389 mol', '0.5 mol', '0.125 mol'], answer: 0, explanation: 'n = m ÷ M = 7 g ÷ 28 g/mol = 0.25 mol。' },
    { content: '7 g 氮气中含有的物质的量约是？', options: ['0.25 mol', '0.389 mol', '0.5 mol', '0.125 mol'], answer: 0, explanation: 'n = m ÷ M = 7 g ÷ 28 g/mol = 0.25 mol。' },
    { content: '112 g 氮气的物质的量是？', options: ['4 mol', '3.5 mol', '6.222 mol', '2.545 mol'], answer: 0, explanation: 'n = m ÷ M = 112 g ÷ 28 g/mol = 4 mol。' },
    { content: '计算：112 g 氮气（N₂）的物质的量为？', options: ['4 mol', '3.5 mol', '6.222 mol', '2.545 mol'], answer: 0, explanation: 'n = m ÷ M = 112 g ÷ 28 g/mol = 4 mol。' },
    { content: '112 g 氮气中含有的物质的量约是？', options: ['4 mol', '3.5 mol', '6.222 mol', '2.545 mol'], answer: 0, explanation: 'n = m ÷ M = 112 g ÷ 28 g/mol = 4 mol。' },
    { content: '8.5 g 氨气的物质的量是？', options: ['0.266 mol', '0.193 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 8.5 g ÷ 17 g/mol = 0.5 mol。' },
    { content: '计算：8.5 g 氨气（NH₃）的物质的量为？', options: ['0.266 mol', '0.193 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 8.5 g ÷ 17 g/mol = 0.5 mol。' },
    { content: '8.5 g 氨气中含有的物质的量约是？', options: ['0.266 mol', '0.193 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 8.5 g ÷ 17 g/mol = 0.5 mol。' },
    { content: '17 g 氨气的物质的量是？', options: ['0.386 mol', '0.531 mol', '1 mol', '0.944 mol'], answer: 2, explanation: 'n = m ÷ M = 17 g ÷ 17 g/mol = 1 mol。' },
    { content: '计算：17 g 氨气（NH₃）的物质的量为？', options: ['0.386 mol', '0.531 mol', '1 mol', '0.944 mol'], answer: 2, explanation: 'n = m ÷ M = 17 g ÷ 17 g/mol = 1 mol。' },
    { content: '17 g 氨气中含有的物质的量约是？', options: ['0.386 mol', '0.531 mol', '1 mol', '0.944 mol'], answer: 2, explanation: 'n = m ÷ M = 17 g ÷ 17 g/mol = 1 mol。' },
    { content: '34 g 氨气的物质的量是？', options: ['1.889 mol', '2 mol', '0.5 mol', '1 mol'], answer: 1, explanation: 'n = m ÷ M = 34 g ÷ 17 g/mol = 2 mol。' },
    { content: '计算：34 g 氨气（NH₃）的物质的量为？', options: ['1.889 mol', '2 mol', '0.5 mol', '1 mol'], answer: 1, explanation: 'n = m ÷ M = 34 g ÷ 17 g/mol = 2 mol。' },
    { content: '34 g 氨气中含有的物质的量约是？', options: ['1.889 mol', '2 mol', '0.5 mol', '1 mol'], answer: 1, explanation: 'n = m ÷ M = 34 g ÷ 17 g/mol = 2 mol。' },
    { content: '4.25 g 氨气的物质的量是？', options: ['0.236 mol', '0.25 mol', '0.125 mol', '0.133 mol'], answer: 1, explanation: 'n = m ÷ M = 4.25 g ÷ 17 g/mol = 0.25 mol。' },
    { content: '计算：4.25 g 氨气（NH₃）的物质的量为？', options: ['0.236 mol', '0.25 mol', '0.125 mol', '0.133 mol'], answer: 1, explanation: 'n = m ÷ M = 4.25 g ÷ 17 g/mol = 0.25 mol。' },
    { content: '4.25 g 氨气中含有的物质的量约是？', options: ['0.236 mol', '0.25 mol', '0.125 mol', '0.133 mol'], answer: 1, explanation: 'n = m ÷ M = 4.25 g ÷ 17 g/mol = 0.25 mol。' },
    { content: '68 g 氨气的物质的量是？', options: ['1.545 mol', '2 mol', '2.125 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 68 g ÷ 17 g/mol = 4 mol。' },
    { content: '计算：68 g 氨气（NH₃）的物质的量为？', options: ['1.545 mol', '2 mol', '2.125 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 68 g ÷ 17 g/mol = 4 mol。' },
    { content: '68 g 氨气中含有的物质的量约是？', options: ['1.545 mol', '2 mol', '2.125 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 68 g ÷ 17 g/mol = 4 mol。' },
    { content: '8 g 甲烷的物质的量是？', options: ['0.5 mol', '0.25 mol', '0.444 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 8 g ÷ 16 g/mol = 0.5 mol。' },
    { content: '计算：8 g 甲烷（CH₄）的物质的量为？', options: ['0.5 mol', '0.25 mol', '0.444 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 8 g ÷ 16 g/mol = 0.5 mol。' },
    { content: '8 g 甲烷中含有的物质的量约是？', options: ['0.5 mol', '0.25 mol', '0.444 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 8 g ÷ 16 g/mol = 0.5 mol。' },
    { content: '16 g 甲烷的物质的量是？', options: ['0.889 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 16 g ÷ 16 g/mol = 1 mol。' },
    { content: '计算：16 g 甲烷（CH₄）的物质的量为？', options: ['0.889 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 16 g ÷ 16 g/mol = 1 mol。' },
    { content: '16 g 甲烷中含有的物质的量约是？', options: ['0.889 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 16 g ÷ 16 g/mol = 1 mol。' },
    { content: '32 g 甲烷的物质的量是？', options: ['1 mol', '2 mol', '0.5 mol', '1.778 mol'], answer: 1, explanation: 'n = m ÷ M = 32 g ÷ 16 g/mol = 2 mol。' },
    { content: '计算：32 g 甲烷（CH₄）的物质的量为？', options: ['1 mol', '2 mol', '0.5 mol', '1.778 mol'], answer: 1, explanation: 'n = m ÷ M = 32 g ÷ 16 g/mol = 2 mol。' },
    { content: '32 g 甲烷中含有的物质的量约是？', options: ['1 mol', '2 mol', '0.5 mol', '1.778 mol'], answer: 1, explanation: 'n = m ÷ M = 32 g ÷ 16 g/mol = 2 mol。' },
    { content: '4 g 甲烷的物质的量是？', options: ['0.222 mol', '0.125 mol', '0.25 mol', '0.091 mol'], answer: 2, explanation: 'n = m ÷ M = 4 g ÷ 16 g/mol = 0.25 mol。' },
    { content: '计算：4 g 甲烷（CH₄）的物质的量为？', options: ['0.222 mol', '0.125 mol', '0.25 mol', '0.091 mol'], answer: 2, explanation: 'n = m ÷ M = 4 g ÷ 16 g/mol = 0.25 mol。' },
    { content: '4 g 甲烷中含有的物质的量约是？', options: ['0.222 mol', '0.125 mol', '0.25 mol', '0.091 mol'], answer: 2, explanation: 'n = m ÷ M = 4 g ÷ 16 g/mol = 0.25 mol。' },
    { content: '64 g 甲烷的物质的量是？', options: ['3.556 mol', '1.455 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 64 g ÷ 16 g/mol = 4 mol。' },
    { content: '计算：64 g 甲烷（CH₄）的物质的量为？', options: ['3.556 mol', '1.455 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 64 g ÷ 16 g/mol = 4 mol。' },
    { content: '64 g 甲烷中含有的物质的量约是？', options: ['3.556 mol', '1.455 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 64 g ÷ 16 g/mol = 4 mol。' },
    { content: '18.25 g 氯化氢的物质的量是？', options: ['0.415 mol', '2 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 18.25 g ÷ 36.5 g/mol = 0.5 mol。' },
    { content: '计算：18.25 g 氯化氢（HCl）的物质的量为？', options: ['0.415 mol', '2 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 18.25 g ÷ 36.5 g/mol = 0.5 mol。' },
    { content: '18.25 g 氯化氢中含有的物质的量约是？', options: ['0.415 mol', '2 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 18.25 g ÷ 36.5 g/mol = 0.5 mol。' },
    { content: '36.5 g 氯化氢的物质的量是？', options: ['2 mol', '2.028 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 36.5 g ÷ 36.5 g/mol = 1 mol。' },
    { content: '计算：36.5 g 氯化氢（HCl）的物质的量为？', options: ['2 mol', '2.028 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 36.5 g ÷ 36.5 g/mol = 1 mol。' },
    { content: '36.5 g 氯化氢中含有的物质的量约是？', options: ['2 mol', '2.028 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 36.5 g ÷ 36.5 g/mol = 1 mol。' },
    { content: '73 g 氯化氢的物质的量是？', options: ['2.281 mol', '2 mol', '4 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 73 g ÷ 36.5 g/mol = 2 mol。' },
    { content: '计算：73 g 氯化氢（HCl）的物质的量为？', options: ['2.281 mol', '2 mol', '4 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 73 g ÷ 36.5 g/mol = 2 mol。' },
    { content: '73 g 氯化氢中含有的物质的量约是？', options: ['2.281 mol', '2 mol', '4 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 73 g ÷ 36.5 g/mol = 2 mol。' },
    { content: '146 g 氯化氢的物质的量是？', options: ['2 mol', '3.318 mol', '4 mol', '4.562 mol'], answer: 2, explanation: 'n = m ÷ M = 146 g ÷ 36.5 g/mol = 4 mol。' },
    { content: '计算：146 g 氯化氢（HCl）的物质的量为？', options: ['2 mol', '3.318 mol', '4 mol', '4.562 mol'], answer: 2, explanation: 'n = m ÷ M = 146 g ÷ 36.5 g/mol = 4 mol。' },
    { content: '146 g 氯化氢中含有的物质的量约是？', options: ['2 mol', '3.318 mol', '4 mol', '4.562 mol'], answer: 2, explanation: 'n = m ÷ M = 146 g ÷ 36.5 g/mol = 4 mol。' },
    { content: '29.25 g 氯化钠的物质的量是？', options: ['1.625 mol', '0.5 mol', '0.914 mol', '0.665 mol'], answer: 1, explanation: 'n = m ÷ M = 29.25 g ÷ 58.5 g/mol = 0.5 mol。' },
    { content: '计算：29.25 g 氯化钠（NaCl）的物质的量为？', options: ['1.625 mol', '0.5 mol', '0.914 mol', '0.665 mol'], answer: 1, explanation: 'n = m ÷ M = 29.25 g ÷ 58.5 g/mol = 0.5 mol。' },
    { content: '29.25 g 氯化钠中含有的物质的量约是？', options: ['1.625 mol', '0.5 mol', '0.914 mol', '0.665 mol'], answer: 1, explanation: 'n = m ÷ M = 29.25 g ÷ 58.5 g/mol = 0.5 mol。' },
    { content: '58.5 g 氯化钠的物质的量是？', options: ['1 mol', '1.828 mol', '0.5 mol', '1.33 mol'], answer: 0, explanation: 'n = m ÷ M = 58.5 g ÷ 58.5 g/mol = 1 mol。' },
    { content: '计算：58.5 g 氯化钠（NaCl）的物质的量为？', options: ['1 mol', '1.828 mol', '0.5 mol', '1.33 mol'], answer: 0, explanation: 'n = m ÷ M = 58.5 g ÷ 58.5 g/mol = 1 mol。' },
    { content: '58.5 g 氯化钠中含有的物质的量约是？', options: ['1 mol', '1.828 mol', '0.5 mol', '1.33 mol'], answer: 0, explanation: 'n = m ÷ M = 58.5 g ÷ 58.5 g/mol = 1 mol。' },
    { content: '117 g 氯化钠的物质的量是？', options: ['6.5 mol', '2 mol', '3.656 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 117 g ÷ 58.5 g/mol = 2 mol。' },
    { content: '计算：117 g 氯化钠（NaCl）的物质的量为？', options: ['6.5 mol', '2 mol', '3.656 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 117 g ÷ 58.5 g/mol = 2 mol。' },
    { content: '117 g 氯化钠中含有的物质的量约是？', options: ['6.5 mol', '2 mol', '3.656 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 117 g ÷ 58.5 g/mol = 2 mol。' },
    { content: '234 g 氯化钠的物质的量是？', options: ['13 mol', '2 mol', '4 mol', '7.312 mol'], answer: 2, explanation: 'n = m ÷ M = 234 g ÷ 58.5 g/mol = 4 mol。' },
    { content: '计算：234 g 氯化钠（NaCl）的物质的量为？', options: ['13 mol', '2 mol', '4 mol', '7.312 mol'], answer: 2, explanation: 'n = m ÷ M = 234 g ÷ 58.5 g/mol = 4 mol。' },
    { content: '234 g 氯化钠中含有的物质的量约是？', options: ['13 mol', '2 mol', '4 mol', '7.312 mol'], answer: 2, explanation: 'n = m ÷ M = 234 g ÷ 58.5 g/mol = 4 mol。' },
    { content: '20 g 氢氧化钠的物质的量是？', options: ['2 mol', '0.5 mol', '1.111 mol', '0.625 mol'], answer: 1, explanation: 'n = m ÷ M = 20 g ÷ 40 g/mol = 0.5 mol。' },
    { content: '计算：20 g 氢氧化钠（NaOH）的物质的量为？', options: ['2 mol', '0.5 mol', '1.111 mol', '0.625 mol'], answer: 1, explanation: 'n = m ÷ M = 20 g ÷ 40 g/mol = 0.5 mol。' },
    { content: '20 g 氢氧化钠中含有的物质的量约是？', options: ['2 mol', '0.5 mol', '1.111 mol', '0.625 mol'], answer: 1, explanation: 'n = m ÷ M = 20 g ÷ 40 g/mol = 0.5 mol。' },
    { content: '40 g 氢氧化钠的物质的量是？', options: ['0.5 mol', '1 mol', '1.25 mol', '0.909 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 40 g/mol = 1 mol。' },
    { content: '计算：40 g 氢氧化钠（NaOH）的物质的量为？', options: ['0.5 mol', '1 mol', '1.25 mol', '0.909 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 40 g/mol = 1 mol。' },
    { content: '40 g 氢氧化钠中含有的物质的量约是？', options: ['0.5 mol', '1 mol', '1.25 mol', '0.909 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 40 g/mol = 1 mol。' },
    { content: '80 g 氢氧化钠的物质的量是？', options: ['1 mol', '4 mol', '4.444 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 80 g ÷ 40 g/mol = 2 mol。' },
    { content: '计算：80 g 氢氧化钠（NaOH）的物质的量为？', options: ['1 mol', '4 mol', '4.444 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 80 g ÷ 40 g/mol = 2 mol。' },
    { content: '80 g 氢氧化钠中含有的物质的量约是？', options: ['1 mol', '4 mol', '4.444 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 80 g ÷ 40 g/mol = 2 mol。' },
    { content: '10 g 氢氧化钠的物质的量是？', options: ['0.25 mol', '0.227 mol', '0.556 mol', '0.312 mol'], answer: 0, explanation: 'n = m ÷ M = 10 g ÷ 40 g/mol = 0.25 mol。' },
    { content: '计算：10 g 氢氧化钠（NaOH）的物质的量为？', options: ['0.25 mol', '0.227 mol', '0.556 mol', '0.312 mol'], answer: 0, explanation: 'n = m ÷ M = 10 g ÷ 40 g/mol = 0.25 mol。' },
    { content: '10 g 氢氧化钠中含有的物质的量约是？', options: ['0.25 mol', '0.227 mol', '0.556 mol', '0.312 mol'], answer: 0, explanation: 'n = m ÷ M = 10 g ÷ 40 g/mol = 0.25 mol。' },
    { content: '160 g 氢氧化钠的物质的量是？', options: ['3.636 mol', '8 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 40 g/mol = 4 mol。' },
    { content: '计算：160 g 氢氧化钠（NaOH）的物质的量为？', options: ['3.636 mol', '8 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 40 g/mol = 4 mol。' },
    { content: '160 g 氢氧化钠中含有的物质的量约是？', options: ['3.636 mol', '8 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 40 g/mol = 4 mol。' },
    { content: '49 g 硫酸的物质的量是？', options: ['1 mol', '0.5 mol', '1.114 mol', '1.531 mol'], answer: 1, explanation: 'n = m ÷ M = 49 g ÷ 98 g/mol = 0.5 mol。' },
    { content: '计算：49 g 硫酸（H₂SO₄）的物质的量为？', options: ['1 mol', '0.5 mol', '1.114 mol', '1.531 mol'], answer: 1, explanation: 'n = m ÷ M = 49 g ÷ 98 g/mol = 0.5 mol。' },
    { content: '49 g 硫酸中含有的物质的量约是？', options: ['1 mol', '0.5 mol', '1.114 mol', '1.531 mol'], answer: 1, explanation: 'n = m ÷ M = 49 g ÷ 98 g/mol = 0.5 mol。' },
    { content: '98 g 硫酸的物质的量是？', options: ['3.062 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 98 g ÷ 98 g/mol = 1 mol。' },
    { content: '计算：98 g 硫酸（H₂SO₄）的物质的量为？', options: ['3.062 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 98 g ÷ 98 g/mol = 1 mol。' },
    { content: '98 g 硫酸中含有的物质的量约是？', options: ['3.062 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 98 g ÷ 98 g/mol = 1 mol。' },
    { content: '196 g 硫酸的物质的量是？', options: ['4.455 mol', '0.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 196 g ÷ 98 g/mol = 2 mol。' },
    { content: '计算：196 g 硫酸（H₂SO₄）的物质的量为？', options: ['4.455 mol', '0.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 196 g ÷ 98 g/mol = 2 mol。' },
    { content: '196 g 硫酸中含有的物质的量约是？', options: ['4.455 mol', '0.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 196 g ÷ 98 g/mol = 2 mol。' },
    { content: '24.5 g 硫酸的物质的量是？', options: ['0.125 mol', '0.5 mol', '0.25 mol', '0.766 mol'], answer: 2, explanation: 'n = m ÷ M = 24.5 g ÷ 98 g/mol = 0.25 mol。' },
    { content: '计算：24.5 g 硫酸（H₂SO₄）的物质的量为？', options: ['0.125 mol', '0.5 mol', '0.25 mol', '0.766 mol'], answer: 2, explanation: 'n = m ÷ M = 24.5 g ÷ 98 g/mol = 0.25 mol。' },
    { content: '24.5 g 硫酸中含有的物质的量约是？', options: ['0.125 mol', '0.5 mol', '0.25 mol', '0.766 mol'], answer: 2, explanation: 'n = m ÷ M = 24.5 g ÷ 98 g/mol = 0.25 mol。' },
    { content: '392 g 硫酸的物质的量是？', options: ['2 mol', '12.25 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 392 g ÷ 98 g/mol = 4 mol。' },
    { content: '计算：392 g 硫酸（H₂SO₄）的物质的量为？', options: ['2 mol', '12.25 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 392 g ÷ 98 g/mol = 4 mol。' },
    { content: '392 g 硫酸中含有的物质的量约是？', options: ['2 mol', '12.25 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 392 g ÷ 98 g/mol = 4 mol。' },
    { content: '53 g 碳酸钠的物质的量是？', options: ['2 mol', '0.25 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 53 g ÷ 106 g/mol = 0.5 mol。' },
    { content: '计算：53 g 碳酸钠（Na₂CO₃）的物质的量为？', options: ['2 mol', '0.25 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 53 g ÷ 106 g/mol = 0.5 mol。' },
    { content: '53 g 碳酸钠中含有的物质的量约是？', options: ['2 mol', '0.25 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 53 g ÷ 106 g/mol = 0.5 mol。' },
    { content: '106 g 碳酸钠的物质的量是？', options: ['2.409 mol', '1 mol', '0.5 mol', '3.312 mol'], answer: 1, explanation: 'n = m ÷ M = 106 g ÷ 106 g/mol = 1 mol。' },
    { content: '计算：106 g 碳酸钠（Na₂CO₃）的物质的量为？', options: ['2.409 mol', '1 mol', '0.5 mol', '3.312 mol'], answer: 1, explanation: 'n = m ÷ M = 106 g ÷ 106 g/mol = 1 mol。' },
    { content: '106 g 碳酸钠中含有的物质的量约是？', options: ['2.409 mol', '1 mol', '0.5 mol', '3.312 mol'], answer: 1, explanation: 'n = m ÷ M = 106 g ÷ 106 g/mol = 1 mol。' },
    { content: '212 g 碳酸钠的物质的量是？', options: ['2 mol', '6.625 mol', '0.5 mol', '4 mol'], answer: 0, explanation: 'n = m ÷ M = 212 g ÷ 106 g/mol = 2 mol。' },
    { content: '计算：212 g 碳酸钠（Na₂CO₃）的物质的量为？', options: ['2 mol', '6.625 mol', '0.5 mol', '4 mol'], answer: 0, explanation: 'n = m ÷ M = 212 g ÷ 106 g/mol = 2 mol。' },
    { content: '212 g 碳酸钠中含有的物质的量约是？', options: ['2 mol', '6.625 mol', '0.5 mol', '4 mol'], answer: 0, explanation: 'n = m ÷ M = 212 g ÷ 106 g/mol = 2 mol。' },
    { content: '26.5 g 碳酸钠的物质的量是？', options: ['0.25 mol', '0.602 mol', '0.828 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 26.5 g ÷ 106 g/mol = 0.25 mol。' },
    { content: '计算：26.5 g 碳酸钠（Na₂CO₃）的物质的量为？', options: ['0.25 mol', '0.602 mol', '0.828 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 26.5 g ÷ 106 g/mol = 0.25 mol。' },
    { content: '26.5 g 碳酸钠中含有的物质的量约是？', options: ['0.25 mol', '0.602 mol', '0.828 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 26.5 g ÷ 106 g/mol = 0.25 mol。' },
    { content: '424 g 碳酸钠的物质的量是？', options: ['2 mol', '9.636 mol', '13.25 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 424 g ÷ 106 g/mol = 4 mol。' },
    { content: '计算：424 g 碳酸钠（Na₂CO₃）的物质的量为？', options: ['2 mol', '9.636 mol', '13.25 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 424 g ÷ 106 g/mol = 4 mol。' },
    { content: '424 g 碳酸钠中含有的物质的量约是？', options: ['2 mol', '9.636 mol', '13.25 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 424 g ÷ 106 g/mol = 4 mol。' },
    { content: '50 g 碳酸钙的物质的量是？', options: ['2 mol', '1.136 mol', '0.25 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 50 g ÷ 100 g/mol = 0.5 mol。' },
    { content: '计算：50 g 碳酸钙（CaCO₃）的物质的量为？', options: ['2 mol', '1.136 mol', '0.25 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 50 g ÷ 100 g/mol = 0.5 mol。' },
    { content: '50 g 碳酸钙中含有的物质的量约是？', options: ['2 mol', '1.136 mol', '0.25 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 50 g ÷ 100 g/mol = 0.5 mol。' },
    { content: '100 g 碳酸钙的物质的量是？', options: ['2 mol', '1 mol', '0.5 mol', '3.125 mol'], answer: 1, explanation: 'n = m ÷ M = 100 g ÷ 100 g/mol = 1 mol。' },
    { content: '计算：100 g 碳酸钙（CaCO₃）的物质的量为？', options: ['2 mol', '1 mol', '0.5 mol', '3.125 mol'], answer: 1, explanation: 'n = m ÷ M = 100 g ÷ 100 g/mol = 1 mol。' },
    { content: '100 g 碳酸钙中含有的物质的量约是？', options: ['2 mol', '1 mol', '0.5 mol', '3.125 mol'], answer: 1, explanation: 'n = m ÷ M = 100 g ÷ 100 g/mol = 1 mol。' },
    { content: '200 g 碳酸钙的物质的量是？', options: ['2 mol', '4.545 mol', '6.25 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 200 g ÷ 100 g/mol = 2 mol。' },
    { content: '计算：200 g 碳酸钙（CaCO₃）的物质的量为？', options: ['2 mol', '4.545 mol', '6.25 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 200 g ÷ 100 g/mol = 2 mol。' },
    { content: '200 g 碳酸钙中含有的物质的量约是？', options: ['2 mol', '4.545 mol', '6.25 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 200 g ÷ 100 g/mol = 2 mol。' },
    { content: '25 g 碳酸钙的物质的量是？', options: ['0.781 mol', '0.25 mol', '0.125 mol', '0.568 mol'], answer: 1, explanation: 'n = m ÷ M = 25 g ÷ 100 g/mol = 0.25 mol。' },
    { content: '计算：25 g 碳酸钙（CaCO₃）的物质的量为？', options: ['0.781 mol', '0.25 mol', '0.125 mol', '0.568 mol'], answer: 1, explanation: 'n = m ÷ M = 25 g ÷ 100 g/mol = 0.25 mol。' },
    { content: '25 g 碳酸钙中含有的物质的量约是？', options: ['0.781 mol', '0.25 mol', '0.125 mol', '0.568 mol'], answer: 1, explanation: 'n = m ÷ M = 25 g ÷ 100 g/mol = 0.25 mol。' },
    { content: '400 g 碳酸钙的物质的量是？', options: ['4 mol', '2 mol', '8 mol', '12.5 mol'], answer: 0, explanation: 'n = m ÷ M = 400 g ÷ 100 g/mol = 4 mol。' },
    { content: '计算：400 g 碳酸钙（CaCO₃）的物质的量为？', options: ['4 mol', '2 mol', '8 mol', '12.5 mol'], answer: 0, explanation: 'n = m ÷ M = 400 g ÷ 100 g/mol = 4 mol。' },
    { content: '400 g 碳酸钙中含有的物质的量约是？', options: ['4 mol', '2 mol', '8 mol', '12.5 mol'], answer: 0, explanation: 'n = m ÷ M = 400 g ÷ 100 g/mol = 4 mol。' },
    { content: '28 g 氧化钙的物质的量是？', options: ['0.875 mol', '1.556 mol', '0.5 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 28 g ÷ 56 g/mol = 0.5 mol。' },
    { content: '计算：28 g 氧化钙（CaO）的物质的量为？', options: ['0.875 mol', '1.556 mol', '0.5 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 28 g ÷ 56 g/mol = 0.5 mol。' },
    { content: '28 g 氧化钙中含有的物质的量约是？', options: ['0.875 mol', '1.556 mol', '0.5 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 28 g ÷ 56 g/mol = 0.5 mol。' },
    { content: '56 g 氧化钙的物质的量是？', options: ['0.5 mol', '1.273 mol', '1 mol', '3.111 mol'], answer: 2, explanation: 'n = m ÷ M = 56 g ÷ 56 g/mol = 1 mol。' },
    { content: '计算：56 g 氧化钙（CaO）的物质的量为？', options: ['0.5 mol', '1.273 mol', '1 mol', '3.111 mol'], answer: 2, explanation: 'n = m ÷ M = 56 g ÷ 56 g/mol = 1 mol。' },
    { content: '56 g 氧化钙中含有的物质的量约是？', options: ['0.5 mol', '1.273 mol', '1 mol', '3.111 mol'], answer: 2, explanation: 'n = m ÷ M = 56 g ÷ 56 g/mol = 1 mol。' },
    { content: '112 g 氧化钙的物质的量是？', options: ['4 mol', '0.5 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 112 g ÷ 56 g/mol = 2 mol。' },
    { content: '计算：112 g 氧化钙（CaO）的物质的量为？', options: ['4 mol', '0.5 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 112 g ÷ 56 g/mol = 2 mol。' },
    { content: '112 g 氧化钙中含有的物质的量约是？', options: ['4 mol', '0.5 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 112 g ÷ 56 g/mol = 2 mol。' },
    { content: '14 g 氧化钙的物质的量是？', options: ['0.778 mol', '0.25 mol', '0.438 mol', '0.318 mol'], answer: 1, explanation: 'n = m ÷ M = 14 g ÷ 56 g/mol = 0.25 mol。' },
    { content: '计算：14 g 氧化钙（CaO）的物质的量为？', options: ['0.778 mol', '0.25 mol', '0.438 mol', '0.318 mol'], answer: 1, explanation: 'n = m ÷ M = 14 g ÷ 56 g/mol = 0.25 mol。' },
    { content: '14 g 氧化钙中含有的物质的量约是？', options: ['0.778 mol', '0.25 mol', '0.438 mol', '0.318 mol'], answer: 1, explanation: 'n = m ÷ M = 14 g ÷ 56 g/mol = 0.25 mol。' },
    { content: '224 g 氧化钙的物质的量是？', options: ['8 mol', '4 mol', '2 mol', '5.091 mol'], answer: 1, explanation: 'n = m ÷ M = 224 g ÷ 56 g/mol = 4 mol。' },
    { content: '计算：224 g 氧化钙（CaO）的物质的量为？', options: ['8 mol', '4 mol', '2 mol', '5.091 mol'], answer: 1, explanation: 'n = m ÷ M = 224 g ÷ 56 g/mol = 4 mol。' },
    { content: '224 g 氧化钙中含有的物质的量约是？', options: ['8 mol', '4 mol', '2 mol', '5.091 mol'], answer: 1, explanation: 'n = m ÷ M = 224 g ÷ 56 g/mol = 4 mol。' },
    { content: '80 g 氧化铁的物质的量是？', options: ['0.5 mol', '2 mol', '1.818 mol', '0.25 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 160 g/mol = 0.5 mol。' },
    { content: '计算：80 g 氧化铁（Fe₂O₃）的物质的量为？', options: ['0.5 mol', '2 mol', '1.818 mol', '0.25 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 160 g/mol = 0.5 mol。' },
    { content: '80 g 氧化铁中含有的物质的量约是？', options: ['0.5 mol', '2 mol', '1.818 mol', '0.25 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 160 g/mol = 0.5 mol。' },
    { content: '160 g 氧化铁的物质的量是？', options: ['2 mol', '0.5 mol', '3.636 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 160 g/mol = 1 mol。' },
    { content: '计算：160 g 氧化铁（Fe₂O₃）的物质的量为？', options: ['2 mol', '0.5 mol', '3.636 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 160 g/mol = 1 mol。' },
    { content: '160 g 氧化铁中含有的物质的量约是？', options: ['2 mol', '0.5 mol', '3.636 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 160 g/mol = 1 mol。' },
    { content: '320 g 氧化铁的物质的量是？', options: ['2 mol', '4 mol', '7.273 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 320 g ÷ 160 g/mol = 2 mol。' },
    { content: '计算：320 g 氧化铁（Fe₂O₃）的物质的量为？', options: ['2 mol', '4 mol', '7.273 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 320 g ÷ 160 g/mol = 2 mol。' },
    { content: '320 g 氧化铁中含有的物质的量约是？', options: ['2 mol', '4 mol', '7.273 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 320 g ÷ 160 g/mol = 2 mol。' },
    { content: '40 g 氧化铁的物质的量是？', options: ['0.125 mol', '0.909 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 160 g/mol = 0.25 mol。' },
    { content: '计算：40 g 氧化铁（Fe₂O₃）的物质的量为？', options: ['0.125 mol', '0.909 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 160 g/mol = 0.25 mol。' },
    { content: '40 g 氧化铁中含有的物质的量约是？', options: ['0.125 mol', '0.909 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 160 g/mol = 0.25 mol。' },
    { content: '640 g 氧化铁的物质的量是？', options: ['4 mol', '2 mol', '8 mol', '14.545 mol'], answer: 0, explanation: 'n = m ÷ M = 640 g ÷ 160 g/mol = 4 mol。' },
    { content: '计算：640 g 氧化铁（Fe₂O₃）的物质的量为？', options: ['4 mol', '2 mol', '8 mol', '14.545 mol'], answer: 0, explanation: 'n = m ÷ M = 640 g ÷ 160 g/mol = 4 mol。' },
    { content: '640 g 氧化铁中含有的物质的量约是？', options: ['4 mol', '2 mol', '8 mol', '14.545 mol'], answer: 0, explanation: 'n = m ÷ M = 640 g ÷ 160 g/mol = 4 mol。' },
    { content: '116 g 四氧化三铁的物质的量是？', options: ['0.5 mol', '0.25 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 116 g ÷ 232 g/mol = 0.5 mol。' },
    { content: '计算：116 g 四氧化三铁（Fe₃O₄）的物质的量为？', options: ['0.5 mol', '0.25 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 116 g ÷ 232 g/mol = 0.5 mol。' },
    { content: '116 g 四氧化三铁中含有的物质的量约是？', options: ['0.5 mol', '0.25 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = m ÷ M = 116 g ÷ 232 g/mol = 0.5 mol。' },
    { content: '232 g 四氧化三铁的物质的量是？', options: ['2 mol', '1.5 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 232 g ÷ 232 g/mol = 1 mol。' },
    { content: '计算：232 g 四氧化三铁（Fe₃O₄）的物质的量为？', options: ['2 mol', '1.5 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 232 g ÷ 232 g/mol = 1 mol。' },
    { content: '232 g 四氧化三铁中含有的物质的量约是？', options: ['2 mol', '1.5 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 232 g ÷ 232 g/mol = 1 mol。' },
    { content: '464 g 四氧化三铁的物质的量是？', options: ['0.5 mol', '2 mol', '1 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 464 g ÷ 232 g/mol = 2 mol。' },
    { content: '计算：464 g 四氧化三铁（Fe₃O₄）的物质的量为？', options: ['0.5 mol', '2 mol', '1 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 464 g ÷ 232 g/mol = 2 mol。' },
    { content: '464 g 四氧化三铁中含有的物质的量约是？', options: ['0.5 mol', '2 mol', '1 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 464 g ÷ 232 g/mol = 2 mol。' },
    { content: '58 g 四氧化三铁的物质的量是？', options: ['0.5 mol', '0.125 mol', '0.25 mol', '0.375 mol'], answer: 2, explanation: 'n = m ÷ M = 58 g ÷ 232 g/mol = 0.25 mol。' },
    { content: '计算：58 g 四氧化三铁（Fe₃O₄）的物质的量为？', options: ['0.5 mol', '0.125 mol', '0.25 mol', '0.375 mol'], answer: 2, explanation: 'n = m ÷ M = 58 g ÷ 232 g/mol = 0.25 mol。' },
    { content: '58 g 四氧化三铁中含有的物质的量约是？', options: ['0.5 mol', '0.125 mol', '0.25 mol', '0.375 mol'], answer: 2, explanation: 'n = m ÷ M = 58 g ÷ 232 g/mol = 0.25 mol。' },
    { content: '928 g 四氧化三铁的物质的量是？', options: ['6 mol', '4 mol', '8 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 928 g ÷ 232 g/mol = 4 mol。' },
    { content: '计算：928 g 四氧化三铁（Fe₃O₄）的物质的量为？', options: ['6 mol', '4 mol', '8 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 928 g ÷ 232 g/mol = 4 mol。' },
    { content: '928 g 四氧化三铁中含有的物质的量约是？', options: ['6 mol', '4 mol', '8 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 928 g ÷ 232 g/mol = 4 mol。' },
    { content: '40 g 氧化铜的物质的量是？', options: ['1.25 mol', '0.909 mol', '2 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 80 g/mol = 0.5 mol。' },
    { content: '计算：40 g 氧化铜（CuO）的物质的量为？', options: ['1.25 mol', '0.909 mol', '2 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 80 g/mol = 0.5 mol。' },
    { content: '40 g 氧化铜中含有的物质的量约是？', options: ['1.25 mol', '0.909 mol', '2 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 80 g/mol = 0.5 mol。' },
    { content: '80 g 氧化铜的物质的量是？', options: ['2 mol', '2.5 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 80 g ÷ 80 g/mol = 1 mol。' },
    { content: '计算：80 g 氧化铜（CuO）的物质的量为？', options: ['2 mol', '2.5 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 80 g ÷ 80 g/mol = 1 mol。' },
    { content: '80 g 氧化铜中含有的物质的量约是？', options: ['2 mol', '2.5 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 80 g ÷ 80 g/mol = 1 mol。' },
    { content: '160 g 氧化铜的物质的量是？', options: ['5 mol', '4 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 160 g ÷ 80 g/mol = 2 mol。' },
    { content: '计算：160 g 氧化铜（CuO）的物质的量为？', options: ['5 mol', '4 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 160 g ÷ 80 g/mol = 2 mol。' },
    { content: '160 g 氧化铜中含有的物质的量约是？', options: ['5 mol', '4 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 160 g ÷ 80 g/mol = 2 mol。' },
    { content: '20 g 氧化铜的物质的量是？', options: ['0.5 mol', '0.455 mol', '0.625 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 20 g ÷ 80 g/mol = 0.25 mol。' },
    { content: '计算：20 g 氧化铜（CuO）的物质的量为？', options: ['0.5 mol', '0.455 mol', '0.625 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 20 g ÷ 80 g/mol = 0.25 mol。' },
    { content: '20 g 氧化铜中含有的物质的量约是？', options: ['0.5 mol', '0.455 mol', '0.625 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 20 g ÷ 80 g/mol = 0.25 mol。' },
    { content: '320 g 氧化铜的物质的量是？', options: ['7.273 mol', '2 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 320 g ÷ 80 g/mol = 4 mol。' },
    { content: '计算：320 g 氧化铜（CuO）的物质的量为？', options: ['7.273 mol', '2 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 320 g ÷ 80 g/mol = 4 mol。' },
    { content: '320 g 氧化铜中含有的物质的量约是？', options: ['7.273 mol', '2 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 320 g ÷ 80 g/mol = 4 mol。' },
    { content: '32 g 二氧化硫的物质的量是？', options: ['0.727 mol', '1 mol', '0.5 mol', '1.778 mol'], answer: 2, explanation: 'n = m ÷ M = 32 g ÷ 64 g/mol = 0.5 mol。' },
    { content: '计算：32 g 二氧化硫（SO₂）的物质的量为？', options: ['0.727 mol', '1 mol', '0.5 mol', '1.778 mol'], answer: 2, explanation: 'n = m ÷ M = 32 g ÷ 64 g/mol = 0.5 mol。' },
    { content: '32 g 二氧化硫中含有的物质的量约是？', options: ['0.727 mol', '1 mol', '0.5 mol', '1.778 mol'], answer: 2, explanation: 'n = m ÷ M = 32 g ÷ 64 g/mol = 0.5 mol。' },
    { content: '64 g 二氧化硫的物质的量是？', options: ['0.5 mol', '1.455 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 64 g ÷ 64 g/mol = 1 mol。' },
    { content: '计算：64 g 二氧化硫（SO₂）的物质的量为？', options: ['0.5 mol', '1.455 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 64 g ÷ 64 g/mol = 1 mol。' },
    { content: '64 g 二氧化硫中含有的物质的量约是？', options: ['0.5 mol', '1.455 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 64 g ÷ 64 g/mol = 1 mol。' },
    { content: '128 g 二氧化硫的物质的量是？', options: ['4 mol', '7.111 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 128 g ÷ 64 g/mol = 2 mol。' },
    { content: '计算：128 g 二氧化硫（SO₂）的物质的量为？', options: ['4 mol', '7.111 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 128 g ÷ 64 g/mol = 2 mol。' },
    { content: '128 g 二氧化硫中含有的物质的量约是？', options: ['4 mol', '7.111 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 128 g ÷ 64 g/mol = 2 mol。' },
    { content: '16 g 二氧化硫的物质的量是？', options: ['0.25 mol', '0.889 mol', '0.125 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 16 g ÷ 64 g/mol = 0.25 mol。' },
    { content: '计算：16 g 二氧化硫（SO₂）的物质的量为？', options: ['0.25 mol', '0.889 mol', '0.125 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 16 g ÷ 64 g/mol = 0.25 mol。' },
    { content: '16 g 二氧化硫中含有的物质的量约是？', options: ['0.25 mol', '0.889 mol', '0.125 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 16 g ÷ 64 g/mol = 0.25 mol。' },
    { content: '256 g 二氧化硫的物质的量是？', options: ['5.818 mol', '8 mol', '14.222 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 256 g ÷ 64 g/mol = 4 mol。' },
    { content: '计算：256 g 二氧化硫（SO₂）的物质的量为？', options: ['5.818 mol', '8 mol', '14.222 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 256 g ÷ 64 g/mol = 4 mol。' },
    { content: '256 g 二氧化硫中含有的物质的量约是？', options: ['5.818 mol', '8 mol', '14.222 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 256 g ÷ 64 g/mol = 4 mol。' },
    { content: '40 g 三氧化硫的物质的量是？', options: ['2 mol', '0.5 mol', '0.909 mol', '1.25 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 80 g/mol = 0.5 mol。' },
    { content: '计算：40 g 三氧化硫（SO₃）的物质的量为？', options: ['2 mol', '0.5 mol', '0.909 mol', '1.25 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 80 g/mol = 0.5 mol。' },
    { content: '40 g 三氧化硫中含有的物质的量约是？', options: ['2 mol', '0.5 mol', '0.909 mol', '1.25 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 80 g/mol = 0.5 mol。' },
    { content: '80 g 三氧化硫的物质的量是？', options: ['1 mol', '1.818 mol', '2.5 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 80 g/mol = 1 mol。' },
    { content: '计算：80 g 三氧化硫（SO₃）的物质的量为？', options: ['1 mol', '1.818 mol', '2.5 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 80 g/mol = 1 mol。' },
    { content: '80 g 三氧化硫中含有的物质的量约是？', options: ['1 mol', '1.818 mol', '2.5 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 80 g/mol = 1 mol。' },
    { content: '160 g 三氧化硫的物质的量是？', options: ['5 mol', '0.5 mol', '3.636 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 80 g/mol = 2 mol。' },
    { content: '计算：160 g 三氧化硫（SO₃）的物质的量为？', options: ['5 mol', '0.5 mol', '3.636 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 80 g/mol = 2 mol。' },
    { content: '160 g 三氧化硫中含有的物质的量约是？', options: ['5 mol', '0.5 mol', '3.636 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 160 g ÷ 80 g/mol = 2 mol。' },
    { content: '20 g 三氧化硫的物质的量是？', options: ['0.25 mol', '0.455 mol', '0.5 mol', '0.625 mol'], answer: 0, explanation: 'n = m ÷ M = 20 g ÷ 80 g/mol = 0.25 mol。' },
    { content: '计算：20 g 三氧化硫（SO₃）的物质的量为？', options: ['0.25 mol', '0.455 mol', '0.5 mol', '0.625 mol'], answer: 0, explanation: 'n = m ÷ M = 20 g ÷ 80 g/mol = 0.25 mol。' },
    { content: '20 g 三氧化硫中含有的物质的量约是？', options: ['0.25 mol', '0.455 mol', '0.5 mol', '0.625 mol'], answer: 0, explanation: 'n = m ÷ M = 20 g ÷ 80 g/mol = 0.25 mol。' },
    { content: '320 g 三氧化硫的物质的量是？', options: ['4 mol', '8 mol', '7.273 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 320 g ÷ 80 g/mol = 4 mol。' },
    { content: '计算：320 g 三氧化硫（SO₃）的物质的量为？', options: ['4 mol', '8 mol', '7.273 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 320 g ÷ 80 g/mol = 4 mol。' },
    { content: '320 g 三氧化硫中含有的物质的量约是？', options: ['4 mol', '8 mol', '7.273 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 320 g ÷ 80 g/mol = 4 mol。' },
    { content: '31.5 g 硝酸的物质的量是？', options: ['0.716 mol', '0.5 mol', '0.25 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 31.5 g ÷ 63 g/mol = 0.5 mol。' },
    { content: '计算：31.5 g 硝酸（HNO₃）的物质的量为？', options: ['0.716 mol', '0.5 mol', '0.25 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 31.5 g ÷ 63 g/mol = 0.5 mol。' },
    { content: '31.5 g 硝酸中含有的物质的量约是？', options: ['0.716 mol', '0.5 mol', '0.25 mol', '2 mol'], answer: 1, explanation: 'n = m ÷ M = 31.5 g ÷ 63 g/mol = 0.5 mol。' },
    { content: '63 g 硝酸的物质的量是？', options: ['1 mol', '2 mol', '3.5 mol', '1.432 mol'], answer: 0, explanation: 'n = m ÷ M = 63 g ÷ 63 g/mol = 1 mol。' },
    { content: '计算：63 g 硝酸（HNO₃）的物质的量为？', options: ['1 mol', '2 mol', '3.5 mol', '1.432 mol'], answer: 0, explanation: 'n = m ÷ M = 63 g ÷ 63 g/mol = 1 mol。' },
    { content: '63 g 硝酸中含有的物质的量约是？', options: ['1 mol', '2 mol', '3.5 mol', '1.432 mol'], answer: 0, explanation: 'n = m ÷ M = 63 g ÷ 63 g/mol = 1 mol。' },
    { content: '126 g 硝酸的物质的量是？', options: ['2 mol', '7 mol', '1 mol', '2.864 mol'], answer: 0, explanation: 'n = m ÷ M = 126 g ÷ 63 g/mol = 2 mol。' },
    { content: '计算：126 g 硝酸（HNO₃）的物质的量为？', options: ['2 mol', '7 mol', '1 mol', '2.864 mol'], answer: 0, explanation: 'n = m ÷ M = 126 g ÷ 63 g/mol = 2 mol。' },
    { content: '126 g 硝酸中含有的物质的量约是？', options: ['2 mol', '7 mol', '1 mol', '2.864 mol'], answer: 0, explanation: 'n = m ÷ M = 126 g ÷ 63 g/mol = 2 mol。' },
    { content: '15.75 g 硝酸的物质的量是？', options: ['0.492 mol', '0.875 mol', '0.25 mol', '0.358 mol'], answer: 2, explanation: 'n = m ÷ M = 15.75 g ÷ 63 g/mol = 0.25 mol。' },
    { content: '计算：15.75 g 硝酸（HNO₃）的物质的量为？', options: ['0.492 mol', '0.875 mol', '0.25 mol', '0.358 mol'], answer: 2, explanation: 'n = m ÷ M = 15.75 g ÷ 63 g/mol = 0.25 mol。' },
    { content: '15.75 g 硝酸中含有的物质的量约是？', options: ['0.492 mol', '0.875 mol', '0.25 mol', '0.358 mol'], answer: 2, explanation: 'n = m ÷ M = 15.75 g ÷ 63 g/mol = 0.25 mol。' },
    { content: '252 g 硝酸的物质的量是？', options: ['2 mol', '8 mol', '4 mol', '5.727 mol'], answer: 2, explanation: 'n = m ÷ M = 252 g ÷ 63 g/mol = 4 mol。' },
    { content: '计算：252 g 硝酸（HNO₃）的物质的量为？', options: ['2 mol', '8 mol', '4 mol', '5.727 mol'], answer: 2, explanation: 'n = m ÷ M = 252 g ÷ 63 g/mol = 4 mol。' },
    { content: '252 g 硝酸中含有的物质的量约是？', options: ['2 mol', '8 mol', '4 mol', '5.727 mol'], answer: 2, explanation: 'n = m ÷ M = 252 g ÷ 63 g/mol = 4 mol。' },
    { content: '61.25 g 氯酸钾的物质的量是？', options: ['1.914 mol', '1.392 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 61.25 g ÷ 122.5 g/mol = 0.5 mol。' },
    { content: '计算：61.25 g 氯酸钾（KClO₃）的物质的量为？', options: ['1.914 mol', '1.392 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 61.25 g ÷ 122.5 g/mol = 0.5 mol。' },
    { content: '61.25 g 氯酸钾中含有的物质的量约是？', options: ['1.914 mol', '1.392 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 61.25 g ÷ 122.5 g/mol = 0.5 mol。' },
    { content: '122.5 g 氯酸钾的物质的量是？', options: ['2.784 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 122.5 g ÷ 122.5 g/mol = 1 mol。' },
    { content: '计算：122.5 g 氯酸钾（KClO₃）的物质的量为？', options: ['2.784 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 122.5 g ÷ 122.5 g/mol = 1 mol。' },
    { content: '122.5 g 氯酸钾中含有的物质的量约是？', options: ['2.784 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 122.5 g ÷ 122.5 g/mol = 1 mol。' },
    { content: '245 g 氯酸钾的物质的量是？', options: ['4 mol', '2 mol', '1 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 245 g ÷ 122.5 g/mol = 2 mol。' },
    { content: '计算：245 g 氯酸钾（KClO₃）的物质的量为？', options: ['4 mol', '2 mol', '1 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 245 g ÷ 122.5 g/mol = 2 mol。' },
    { content: '245 g 氯酸钾中含有的物质的量约是？', options: ['4 mol', '2 mol', '1 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 245 g ÷ 122.5 g/mol = 2 mol。' },
    { content: '490 g 氯酸钾的物质的量是？', options: ['15.312 mol', '11.136 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 490 g ÷ 122.5 g/mol = 4 mol。' },
    { content: '计算：490 g 氯酸钾（KClO₃）的物质的量为？', options: ['15.312 mol', '11.136 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 490 g ÷ 122.5 g/mol = 4 mol。' },
    { content: '490 g 氯酸钾中含有的物质的量约是？', options: ['15.312 mol', '11.136 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 490 g ÷ 122.5 g/mol = 4 mol。' },
    { content: '79 g 高锰酸钾的物质的量是？', options: ['1.795 mol', '2 mol', '0.5 mol', '0.25 mol'], answer: 2, explanation: 'n = m ÷ M = 79 g ÷ 158 g/mol = 0.5 mol。' },
    { content: '计算：79 g 高锰酸钾（KMnO₄）的物质的量为？', options: ['1.795 mol', '2 mol', '0.5 mol', '0.25 mol'], answer: 2, explanation: 'n = m ÷ M = 79 g ÷ 158 g/mol = 0.5 mol。' },
    { content: '79 g 高锰酸钾中含有的物质的量约是？', options: ['1.795 mol', '2 mol', '0.5 mol', '0.25 mol'], answer: 2, explanation: 'n = m ÷ M = 79 g ÷ 158 g/mol = 0.5 mol。' },
    { content: '158 g 高锰酸钾的物质的量是？', options: ['0.5 mol', '2 mol', '3.591 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 158 g ÷ 158 g/mol = 1 mol。' },
    { content: '计算：158 g 高锰酸钾（KMnO₄）的物质的量为？', options: ['0.5 mol', '2 mol', '3.591 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 158 g ÷ 158 g/mol = 1 mol。' },
    { content: '158 g 高锰酸钾中含有的物质的量约是？', options: ['0.5 mol', '2 mol', '3.591 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 158 g ÷ 158 g/mol = 1 mol。' },
    { content: '316 g 高锰酸钾的物质的量是？', options: ['7.182 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 316 g ÷ 158 g/mol = 2 mol。' },
    { content: '计算：316 g 高锰酸钾（KMnO₄）的物质的量为？', options: ['7.182 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 316 g ÷ 158 g/mol = 2 mol。' },
    { content: '316 g 高锰酸钾中含有的物质的量约是？', options: ['7.182 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 316 g ÷ 158 g/mol = 2 mol。' },
    { content: '39.5 g 高锰酸钾的物质的量是？', options: ['0.898 mol', '0.5 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 39.5 g ÷ 158 g/mol = 0.25 mol。' },
    { content: '计算：39.5 g 高锰酸钾（KMnO₄）的物质的量为？', options: ['0.898 mol', '0.5 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 39.5 g ÷ 158 g/mol = 0.25 mol。' },
    { content: '39.5 g 高锰酸钾中含有的物质的量约是？', options: ['0.898 mol', '0.5 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 39.5 g ÷ 158 g/mol = 0.25 mol。' },
    { content: '632 g 高锰酸钾的物质的量是？', options: ['2 mol', '8 mol', '14.364 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 632 g ÷ 158 g/mol = 4 mol。' },
    { content: '计算：632 g 高锰酸钾（KMnO₄）的物质的量为？', options: ['2 mol', '8 mol', '14.364 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 632 g ÷ 158 g/mol = 4 mol。' },
    { content: '632 g 高锰酸钾中含有的物质的量约是？', options: ['2 mol', '8 mol', '14.364 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 632 g ÷ 158 g/mol = 4 mol。' },
    { content: '20 g 氧化镁的物质的量是？', options: ['0.455 mol', '1.111 mol', '2 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 20 g ÷ 40 g/mol = 0.5 mol。' },
    { content: '计算：20 g 氧化镁（MgO）的物质的量为？', options: ['0.455 mol', '1.111 mol', '2 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 20 g ÷ 40 g/mol = 0.5 mol。' },
    { content: '20 g 氧化镁中含有的物质的量约是？', options: ['0.455 mol', '1.111 mol', '2 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 20 g ÷ 40 g/mol = 0.5 mol。' },
    { content: '40 g 氧化镁的物质的量是？', options: ['2.222 mol', '2 mol', '0.909 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 40 g/mol = 1 mol。' },
    { content: '计算：40 g 氧化镁（MgO）的物质的量为？', options: ['2.222 mol', '2 mol', '0.909 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 40 g/mol = 1 mol。' },
    { content: '40 g 氧化镁中含有的物质的量约是？', options: ['2.222 mol', '2 mol', '0.909 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 40 g ÷ 40 g/mol = 1 mol。' },
    { content: '80 g 氧化镁的物质的量是？', options: ['2 mol', '2.5 mol', '0.5 mol', '1.818 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 40 g/mol = 2 mol。' },
    { content: '计算：80 g 氧化镁（MgO）的物质的量为？', options: ['2 mol', '2.5 mol', '0.5 mol', '1.818 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 40 g/mol = 2 mol。' },
    { content: '80 g 氧化镁中含有的物质的量约是？', options: ['2 mol', '2.5 mol', '0.5 mol', '1.818 mol'], answer: 0, explanation: 'n = m ÷ M = 80 g ÷ 40 g/mol = 2 mol。' },
    { content: '10 g 氧化镁的物质的量是？', options: ['0.25 mol', '0.125 mol', '0.556 mol', '0.312 mol'], answer: 0, explanation: 'n = m ÷ M = 10 g ÷ 40 g/mol = 0.25 mol。' },
    { content: '计算：10 g 氧化镁（MgO）的物质的量为？', options: ['0.25 mol', '0.125 mol', '0.556 mol', '0.312 mol'], answer: 0, explanation: 'n = m ÷ M = 10 g ÷ 40 g/mol = 0.25 mol。' },
    { content: '10 g 氧化镁中含有的物质的量约是？', options: ['0.25 mol', '0.125 mol', '0.556 mol', '0.312 mol'], answer: 0, explanation: 'n = m ÷ M = 10 g ÷ 40 g/mol = 0.25 mol。' },
    { content: '160 g 氧化镁的物质的量是？', options: ['2 mol', '3.636 mol', '4 mol', '5 mol'], answer: 2, explanation: 'n = m ÷ M = 160 g ÷ 40 g/mol = 4 mol。' },
    { content: '计算：160 g 氧化镁（MgO）的物质的量为？', options: ['2 mol', '3.636 mol', '4 mol', '5 mol'], answer: 2, explanation: 'n = m ÷ M = 160 g ÷ 40 g/mol = 4 mol。' },
    { content: '160 g 氧化镁中含有的物质的量约是？', options: ['2 mol', '3.636 mol', '4 mol', '5 mol'], answer: 2, explanation: 'n = m ÷ M = 160 g ÷ 40 g/mol = 4 mol。' },
    { content: '51 g 氧化铝的物质的量是？', options: ['0.25 mol', '1.159 mol', '0.5 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 51 g ÷ 102 g/mol = 0.5 mol。' },
    { content: '计算：51 g 氧化铝（Al₂O₃）的物质的量为？', options: ['0.25 mol', '1.159 mol', '0.5 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 51 g ÷ 102 g/mol = 0.5 mol。' },
    { content: '51 g 氧化铝中含有的物质的量约是？', options: ['0.25 mol', '1.159 mol', '0.5 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 51 g ÷ 102 g/mol = 0.5 mol。' },
    { content: '102 g 氧化铝的物质的量是？', options: ['1 mol', '2 mol', '2.318 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 102 g ÷ 102 g/mol = 1 mol。' },
    { content: '计算：102 g 氧化铝（Al₂O₃）的物质的量为？', options: ['1 mol', '2 mol', '2.318 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 102 g ÷ 102 g/mol = 1 mol。' },
    { content: '102 g 氧化铝中含有的物质的量约是？', options: ['1 mol', '2 mol', '2.318 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 102 g ÷ 102 g/mol = 1 mol。' },
    { content: '204 g 氧化铝的物质的量是？', options: ['4 mol', '4.636 mol', '2 mol', '6.375 mol'], answer: 2, explanation: 'n = m ÷ M = 204 g ÷ 102 g/mol = 2 mol。' },
    { content: '计算：204 g 氧化铝（Al₂O₃）的物质的量为？', options: ['4 mol', '4.636 mol', '2 mol', '6.375 mol'], answer: 2, explanation: 'n = m ÷ M = 204 g ÷ 102 g/mol = 2 mol。' },
    { content: '204 g 氧化铝中含有的物质的量约是？', options: ['4 mol', '4.636 mol', '2 mol', '6.375 mol'], answer: 2, explanation: 'n = m ÷ M = 204 g ÷ 102 g/mol = 2 mol。' },
    { content: '25.5 g 氧化铝的物质的量是？', options: ['0.797 mol', '0.58 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 25.5 g ÷ 102 g/mol = 0.25 mol。' },
    { content: '计算：25.5 g 氧化铝（Al₂O₃）的物质的量为？', options: ['0.797 mol', '0.58 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 25.5 g ÷ 102 g/mol = 0.25 mol。' },
    { content: '25.5 g 氧化铝中含有的物质的量约是？', options: ['0.797 mol', '0.58 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 25.5 g ÷ 102 g/mol = 0.25 mol。' },
    { content: '408 g 氧化铝的物质的量是？', options: ['2 mol', '12.75 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 408 g ÷ 102 g/mol = 4 mol。' },
    { content: '计算：408 g 氧化铝（Al₂O₃）的物质的量为？', options: ['2 mol', '12.75 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 408 g ÷ 102 g/mol = 4 mol。' },
    { content: '408 g 氧化铝中含有的物质的量约是？', options: ['2 mol', '12.75 mol', '8 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 408 g ÷ 102 g/mol = 4 mol。' },
    { content: '30 g 二氧化硅的物质的量是？', options: ['2 mol', '0.25 mol', '0.5 mol', '0.682 mol'], answer: 2, explanation: 'n = m ÷ M = 30 g ÷ 60 g/mol = 0.5 mol。' },
    { content: '计算：30 g 二氧化硅（SiO₂）的物质的量为？', options: ['2 mol', '0.25 mol', '0.5 mol', '0.682 mol'], answer: 2, explanation: 'n = m ÷ M = 30 g ÷ 60 g/mol = 0.5 mol。' },
    { content: '30 g 二氧化硅中含有的物质的量约是？', options: ['2 mol', '0.25 mol', '0.5 mol', '0.682 mol'], answer: 2, explanation: 'n = m ÷ M = 30 g ÷ 60 g/mol = 0.5 mol。' },
    { content: '60 g 二氧化硅的物质的量是？', options: ['1.364 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 60 g ÷ 60 g/mol = 1 mol。' },
    { content: '计算：60 g 二氧化硅（SiO₂）的物质的量为？', options: ['1.364 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 60 g ÷ 60 g/mol = 1 mol。' },
    { content: '60 g 二氧化硅中含有的物质的量约是？', options: ['1.364 mol', '0.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 60 g ÷ 60 g/mol = 1 mol。' },
    { content: '120 g 二氧化硅的物质的量是？', options: ['6.667 mol', '2 mol', '3.75 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 120 g ÷ 60 g/mol = 2 mol。' },
    { content: '计算：120 g 二氧化硅（SiO₂）的物质的量为？', options: ['6.667 mol', '2 mol', '3.75 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 120 g ÷ 60 g/mol = 2 mol。' },
    { content: '120 g 二氧化硅中含有的物质的量约是？', options: ['6.667 mol', '2 mol', '3.75 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 120 g ÷ 60 g/mol = 2 mol。' },
    { content: '15 g 二氧化硅的物质的量是？', options: ['0.125 mol', '0.341 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 15 g ÷ 60 g/mol = 0.25 mol。' },
    { content: '计算：15 g 二氧化硅（SiO₂）的物质的量为？', options: ['0.125 mol', '0.341 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 15 g ÷ 60 g/mol = 0.25 mol。' },
    { content: '15 g 二氧化硅中含有的物质的量约是？', options: ['0.125 mol', '0.341 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 15 g ÷ 60 g/mol = 0.25 mol。' },
    { content: '240 g 二氧化硅的物质的量是？', options: ['7.5 mol', '8 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 240 g ÷ 60 g/mol = 4 mol。' },
    { content: '计算：240 g 二氧化硅（SiO₂）的物质的量为？', options: ['7.5 mol', '8 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 240 g ÷ 60 g/mol = 4 mol。' },
    { content: '240 g 二氧化硅中含有的物质的量约是？', options: ['7.5 mol', '8 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 240 g ÷ 60 g/mol = 4 mol。' },
    { content: '17 g 过氧化氢的物质的量是？', options: ['0.531 mol', '0.25 mol', '0.386 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 17 g ÷ 34 g/mol = 0.5 mol。' },
    { content: '计算：17 g 过氧化氢（H₂O₂）的物质的量为？', options: ['0.531 mol', '0.25 mol', '0.386 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 17 g ÷ 34 g/mol = 0.5 mol。' },
    { content: '17 g 过氧化氢中含有的物质的量约是？', options: ['0.531 mol', '0.25 mol', '0.386 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 17 g ÷ 34 g/mol = 0.5 mol。' },
    { content: '34 g 过氧化氢的物质的量是？', options: ['1 mol', '1.062 mol', '2 mol', '0.773 mol'], answer: 0, explanation: 'n = m ÷ M = 34 g ÷ 34 g/mol = 1 mol。' },
    { content: '计算：34 g 过氧化氢（H₂O₂）的物质的量为？', options: ['1 mol', '1.062 mol', '2 mol', '0.773 mol'], answer: 0, explanation: 'n = m ÷ M = 34 g ÷ 34 g/mol = 1 mol。' },
    { content: '34 g 过氧化氢中含有的物质的量约是？', options: ['1 mol', '1.062 mol', '2 mol', '0.773 mol'], answer: 0, explanation: 'n = m ÷ M = 34 g ÷ 34 g/mol = 1 mol。' },
    { content: '68 g 过氧化氢的物质的量是？', options: ['0.5 mol', '2.125 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 68 g ÷ 34 g/mol = 2 mol。' },
    { content: '计算：68 g 过氧化氢（H₂O₂）的物质的量为？', options: ['0.5 mol', '2.125 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 68 g ÷ 34 g/mol = 2 mol。' },
    { content: '68 g 过氧化氢中含有的物质的量约是？', options: ['0.5 mol', '2.125 mol', '2 mol', '1 mol'], answer: 2, explanation: 'n = m ÷ M = 68 g ÷ 34 g/mol = 2 mol。' },
    { content: '8.5 g 过氧化氢的物质的量是？', options: ['0.266 mol', '0.193 mol', '0.125 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 8.5 g ÷ 34 g/mol = 0.25 mol。' },
    { content: '计算：8.5 g 过氧化氢（H₂O₂）的物质的量为？', options: ['0.266 mol', '0.193 mol', '0.125 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 8.5 g ÷ 34 g/mol = 0.25 mol。' },
    { content: '8.5 g 过氧化氢中含有的物质的量约是？', options: ['0.266 mol', '0.193 mol', '0.125 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 8.5 g ÷ 34 g/mol = 0.25 mol。' },
    { content: '136 g 过氧化氢的物质的量是？', options: ['7.556 mol', '4.25 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 136 g ÷ 34 g/mol = 4 mol。' },
    { content: '计算：136 g 过氧化氢（H₂O₂）的物质的量为？', options: ['7.556 mol', '4.25 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 136 g ÷ 34 g/mol = 4 mol。' },
    { content: '136 g 过氧化氢中含有的物质的量约是？', options: ['7.556 mol', '4.25 mol', '4 mol', '8 mol'], answer: 2, explanation: 'n = m ÷ M = 136 g ÷ 34 g/mol = 4 mol。' },
    { content: '80 g 硫酸铜的物质的量是？', options: ['0.25 mol', '1.818 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 80 g ÷ 160 g/mol = 0.5 mol。' },
    { content: '计算：80 g 硫酸铜（CuSO₄）的物质的量为？', options: ['0.25 mol', '1.818 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 80 g ÷ 160 g/mol = 0.5 mol。' },
    { content: '80 g 硫酸铜中含有的物质的量约是？', options: ['0.25 mol', '1.818 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 80 g ÷ 160 g/mol = 0.5 mol。' },
    { content: '160 g 硫酸铜的物质的量是？', options: ['1 mol', '2 mol', '3.636 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 160 g ÷ 160 g/mol = 1 mol。' },
    { content: '计算：160 g 硫酸铜（CuSO₄）的物质的量为？', options: ['1 mol', '2 mol', '3.636 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 160 g ÷ 160 g/mol = 1 mol。' },
    { content: '160 g 硫酸铜中含有的物质的量约是？', options: ['1 mol', '2 mol', '3.636 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 160 g ÷ 160 g/mol = 1 mol。' },
    { content: '320 g 硫酸铜的物质的量是？', options: ['7.273 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 320 g ÷ 160 g/mol = 2 mol。' },
    { content: '计算：320 g 硫酸铜（CuSO₄）的物质的量为？', options: ['7.273 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 320 g ÷ 160 g/mol = 2 mol。' },
    { content: '320 g 硫酸铜中含有的物质的量约是？', options: ['7.273 mol', '1 mol', '2 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 320 g ÷ 160 g/mol = 2 mol。' },
    { content: '40 g 硫酸铜的物质的量是？', options: ['0.5 mol', '0.25 mol', '0.909 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 160 g/mol = 0.25 mol。' },
    { content: '计算：40 g 硫酸铜（CuSO₄）的物质的量为？', options: ['0.5 mol', '0.25 mol', '0.909 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 160 g/mol = 0.25 mol。' },
    { content: '40 g 硫酸铜中含有的物质的量约是？', options: ['0.5 mol', '0.25 mol', '0.909 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 40 g ÷ 160 g/mol = 0.25 mol。' },
    { content: '640 g 硫酸铜的物质的量是？', options: ['14.545 mol', '4 mol', '2 mol', '8 mol'], answer: 1, explanation: 'n = m ÷ M = 640 g ÷ 160 g/mol = 4 mol。' },
    { content: '计算：640 g 硫酸铜（CuSO₄）的物质的量为？', options: ['14.545 mol', '4 mol', '2 mol', '8 mol'], answer: 1, explanation: 'n = m ÷ M = 640 g ÷ 160 g/mol = 4 mol。' },
    { content: '640 g 硫酸铜中含有的物质的量约是？', options: ['14.545 mol', '4 mol', '2 mol', '8 mol'], answer: 1, explanation: 'n = m ÷ M = 640 g ÷ 160 g/mol = 4 mol。' },
    { content: '125 g 五水硫酸铜（胆矾）的物质的量是？', options: ['2 mol', '1 mol', '0.5 mol', '0.25 mol'], answer: 2, explanation: 'n = m ÷ M = 125 g ÷ 250 g/mol = 0.5 mol。' },
    { content: '计算：125 g 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的物质的量为？', options: ['2 mol', '1 mol', '0.5 mol', '0.25 mol'], answer: 2, explanation: 'n = m ÷ M = 125 g ÷ 250 g/mol = 0.5 mol。' },
    { content: '125 g 五水硫酸铜（胆矾）中含有的物质的量约是？', options: ['2 mol', '1 mol', '0.5 mol', '0.25 mol'], answer: 2, explanation: 'n = m ÷ M = 125 g ÷ 250 g/mol = 0.5 mol。' },
    { content: '250 g 五水硫酸铜（胆矾）的物质的量是？', options: ['0.5 mol', '1.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 250 g ÷ 250 g/mol = 1 mol。' },
    { content: '计算：250 g 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的物质的量为？', options: ['0.5 mol', '1.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 250 g ÷ 250 g/mol = 1 mol。' },
    { content: '250 g 五水硫酸铜（胆矾）中含有的物质的量约是？', options: ['0.5 mol', '1.5 mol', '2 mol', '1 mol'], answer: 3, explanation: 'n = m ÷ M = 250 g ÷ 250 g/mol = 1 mol。' },
    { content: '500 g 五水硫酸铜（胆矾）的物质的量是？', options: ['0.5 mol', '1 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = m ÷ M = 500 g ÷ 250 g/mol = 2 mol。' },
    { content: '计算：500 g 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的物质的量为？', options: ['0.5 mol', '1 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = m ÷ M = 500 g ÷ 250 g/mol = 2 mol。' },
    { content: '500 g 五水硫酸铜（胆矾）中含有的物质的量约是？', options: ['0.5 mol', '1 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = m ÷ M = 500 g ÷ 250 g/mol = 2 mol。' },
    { content: '62.5 g 五水硫酸铜（胆矾）的物质的量是？', options: ['0.25 mol', '0.125 mol', '0.375 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 62.5 g ÷ 250 g/mol = 0.25 mol。' },
    { content: '计算：62.5 g 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的物质的量为？', options: ['0.25 mol', '0.125 mol', '0.375 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 62.5 g ÷ 250 g/mol = 0.25 mol。' },
    { content: '62.5 g 五水硫酸铜（胆矾）中含有的物质的量约是？', options: ['0.25 mol', '0.125 mol', '0.375 mol', '0.5 mol'], answer: 0, explanation: 'n = m ÷ M = 62.5 g ÷ 250 g/mol = 0.25 mol。' },
    { content: '1000 g 五水硫酸铜（胆矾）的物质的量是？', options: ['8 mol', '6 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 1000 g ÷ 250 g/mol = 4 mol。' },
    { content: '计算：1000 g 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的物质的量为？', options: ['8 mol', '6 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 1000 g ÷ 250 g/mol = 4 mol。' },
    { content: '1000 g 五水硫酸铜（胆矾）中含有的物质的量约是？', options: ['8 mol', '6 mol', '2 mol', '4 mol'], answer: 3, explanation: 'n = m ÷ M = 1000 g ÷ 250 g/mol = 4 mol。' },
    { content: '42 g 碳酸氢钠的物质的量是？', options: ['0.955 mol', '0.5 mol', '1 mol', '0.25 mol'], answer: 1, explanation: 'n = m ÷ M = 42 g ÷ 84 g/mol = 0.5 mol。' },
    { content: '计算：42 g 碳酸氢钠（NaHCO₃）的物质的量为？', options: ['0.955 mol', '0.5 mol', '1 mol', '0.25 mol'], answer: 1, explanation: 'n = m ÷ M = 42 g ÷ 84 g/mol = 0.5 mol。' },
    { content: '42 g 碳酸氢钠中含有的物质的量约是？', options: ['0.955 mol', '0.5 mol', '1 mol', '0.25 mol'], answer: 1, explanation: 'n = m ÷ M = 42 g ÷ 84 g/mol = 0.5 mol。' },
    { content: '84 g 碳酸氢钠的物质的量是？', options: ['0.5 mol', '2.625 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 84 g ÷ 84 g/mol = 1 mol。' },
    { content: '计算：84 g 碳酸氢钠（NaHCO₃）的物质的量为？', options: ['0.5 mol', '2.625 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 84 g ÷ 84 g/mol = 1 mol。' },
    { content: '84 g 碳酸氢钠中含有的物质的量约是？', options: ['0.5 mol', '2.625 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 84 g ÷ 84 g/mol = 1 mol。' },
    { content: '168 g 碳酸氢钠的物质的量是？', options: ['5.25 mol', '1 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 168 g ÷ 84 g/mol = 2 mol。' },
    { content: '计算：168 g 碳酸氢钠（NaHCO₃）的物质的量为？', options: ['5.25 mol', '1 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 168 g ÷ 84 g/mol = 2 mol。' },
    { content: '168 g 碳酸氢钠中含有的物质的量约是？', options: ['5.25 mol', '1 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 168 g ÷ 84 g/mol = 2 mol。' },
    { content: '21 g 碳酸氢钠的物质的量是？', options: ['0.477 mol', '0.5 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 21 g ÷ 84 g/mol = 0.25 mol。' },
    { content: '计算：21 g 碳酸氢钠（NaHCO₃）的物质的量为？', options: ['0.477 mol', '0.5 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 21 g ÷ 84 g/mol = 0.25 mol。' },
    { content: '21 g 碳酸氢钠中含有的物质的量约是？', options: ['0.477 mol', '0.5 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = m ÷ M = 21 g ÷ 84 g/mol = 0.25 mol。' },
    { content: '336 g 碳酸氢钠的物质的量是？', options: ['7.636 mol', '10.5 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 336 g ÷ 84 g/mol = 4 mol。' },
    { content: '计算：336 g 碳酸氢钠（NaHCO₃）的物质的量为？', options: ['7.636 mol', '10.5 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 336 g ÷ 84 g/mol = 4 mol。' },
    { content: '336 g 碳酸氢钠中含有的物质的量约是？', options: ['7.636 mol', '10.5 mol', '4 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 336 g ÷ 84 g/mol = 4 mol。' },
    { content: '37 g 氢氧化钙的物质的量是？', options: ['0.5 mol', '0.25 mol', '0.841 mol', '1.156 mol'], answer: 0, explanation: 'n = m ÷ M = 37 g ÷ 74 g/mol = 0.5 mol。' },
    { content: '计算：37 g 氢氧化钙（Ca(OH)₂）的物质的量为？', options: ['0.5 mol', '0.25 mol', '0.841 mol', '1.156 mol'], answer: 0, explanation: 'n = m ÷ M = 37 g ÷ 74 g/mol = 0.5 mol。' },
    { content: '37 g 氢氧化钙中含有的物质的量约是？', options: ['0.5 mol', '0.25 mol', '0.841 mol', '1.156 mol'], answer: 0, explanation: 'n = m ÷ M = 37 g ÷ 74 g/mol = 0.5 mol。' },
    { content: '74 g 氢氧化钙的物质的量是？', options: ['1.682 mol', '0.5 mol', '1 mol', '2.312 mol'], answer: 2, explanation: 'n = m ÷ M = 74 g ÷ 74 g/mol = 1 mol。' },
    { content: '计算：74 g 氢氧化钙（Ca(OH)₂）的物质的量为？', options: ['1.682 mol', '0.5 mol', '1 mol', '2.312 mol'], answer: 2, explanation: 'n = m ÷ M = 74 g ÷ 74 g/mol = 1 mol。' },
    { content: '74 g 氢氧化钙中含有的物质的量约是？', options: ['1.682 mol', '0.5 mol', '1 mol', '2.312 mol'], answer: 2, explanation: 'n = m ÷ M = 74 g ÷ 74 g/mol = 1 mol。' },
    { content: '148 g 氢氧化钙的物质的量是？', options: ['3.364 mol', '2 mol', '1 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 148 g ÷ 74 g/mol = 2 mol。' },
    { content: '计算：148 g 氢氧化钙（Ca(OH)₂）的物质的量为？', options: ['3.364 mol', '2 mol', '1 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 148 g ÷ 74 g/mol = 2 mol。' },
    { content: '148 g 氢氧化钙中含有的物质的量约是？', options: ['3.364 mol', '2 mol', '1 mol', '4 mol'], answer: 1, explanation: 'n = m ÷ M = 148 g ÷ 74 g/mol = 2 mol。' },
    { content: '18.5 g 氢氧化钙的物质的量是？', options: ['0.125 mol', '0.42 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 18.5 g ÷ 74 g/mol = 0.25 mol。' },
    { content: '计算：18.5 g 氢氧化钙（Ca(OH)₂）的物质的量为？', options: ['0.125 mol', '0.42 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 18.5 g ÷ 74 g/mol = 0.25 mol。' },
    { content: '18.5 g 氢氧化钙中含有的物质的量约是？', options: ['0.125 mol', '0.42 mol', '0.5 mol', '0.25 mol'], answer: 3, explanation: 'n = m ÷ M = 18.5 g ÷ 74 g/mol = 0.25 mol。' },
    { content: '296 g 氢氧化钙的物质的量是？', options: ['4 mol', '6.727 mol', '9.25 mol', '8 mol'], answer: 0, explanation: 'n = m ÷ M = 296 g ÷ 74 g/mol = 4 mol。' },
    { content: '计算：296 g 氢氧化钙（Ca(OH)₂）的物质的量为？', options: ['4 mol', '6.727 mol', '9.25 mol', '8 mol'], answer: 0, explanation: 'n = m ÷ M = 296 g ÷ 74 g/mol = 4 mol。' },
    { content: '296 g 氢氧化钙中含有的物质的量约是？', options: ['4 mol', '6.727 mol', '9.25 mol', '8 mol'], answer: 0, explanation: 'n = m ÷ M = 296 g ÷ 74 g/mol = 4 mol。' },
    { content: '81.25 g 氯化铁的物质的量是？', options: ['0.25 mol', '0.5 mol', '1 mol', '1.847 mol'], answer: 1, explanation: 'n = m ÷ M = 81.25 g ÷ 162.5 g/mol = 0.5 mol。' },
    { content: '计算：81.25 g 氯化铁（FeCl₃）的物质的量为？', options: ['0.25 mol', '0.5 mol', '1 mol', '1.847 mol'], answer: 1, explanation: 'n = m ÷ M = 81.25 g ÷ 162.5 g/mol = 0.5 mol。' },
    { content: '81.25 g 氯化铁中含有的物质的量约是？', options: ['0.25 mol', '0.5 mol', '1 mol', '1.847 mol'], answer: 1, explanation: 'n = m ÷ M = 81.25 g ÷ 162.5 g/mol = 0.5 mol。' },
    { content: '162.5 g 氯化铁的物质的量是？', options: ['3.693 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 162.5 g ÷ 162.5 g/mol = 1 mol。' },
    { content: '计算：162.5 g 氯化铁（FeCl₃）的物质的量为？', options: ['3.693 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 162.5 g ÷ 162.5 g/mol = 1 mol。' },
    { content: '162.5 g 氯化铁中含有的物质的量约是？', options: ['3.693 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = m ÷ M = 162.5 g ÷ 162.5 g/mol = 1 mol。' },
    { content: '325 g 氯化铁的物质的量是？', options: ['2 mol', '1 mol', '7.386 mol', '4 mol'], answer: 0, explanation: 'n = m ÷ M = 325 g ÷ 162.5 g/mol = 2 mol。' },
    { content: '计算：325 g 氯化铁（FeCl₃）的物质的量为？', options: ['2 mol', '1 mol', '7.386 mol', '4 mol'], answer: 0, explanation: 'n = m ÷ M = 325 g ÷ 162.5 g/mol = 2 mol。' },
    { content: '325 g 氯化铁中含有的物质的量约是？', options: ['2 mol', '1 mol', '7.386 mol', '4 mol'], answer: 0, explanation: 'n = m ÷ M = 325 g ÷ 162.5 g/mol = 2 mol。' },
    { content: '650 g 氯化铁的物质的量是？', options: ['4 mol', '14.773 mol', '8 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 650 g ÷ 162.5 g/mol = 4 mol。' },
    { content: '计算：650 g 氯化铁（FeCl₃）的物质的量为？', options: ['4 mol', '14.773 mol', '8 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 650 g ÷ 162.5 g/mol = 4 mol。' },
    { content: '650 g 氯化铁中含有的物质的量约是？', options: ['4 mol', '14.773 mol', '8 mol', '2 mol'], answer: 0, explanation: 'n = m ÷ M = 650 g ÷ 162.5 g/mol = 4 mol。' },
    { content: '63.5 g 氯化亚铁的物质的量是？', options: ['0.5 mol', '2 mol', '0.25 mol', '1.984 mol'], answer: 0, explanation: 'n = m ÷ M = 63.5 g ÷ 127 g/mol = 0.5 mol。' },
    { content: '计算：63.5 g 氯化亚铁（FeCl₂）的物质的量为？', options: ['0.5 mol', '2 mol', '0.25 mol', '1.984 mol'], answer: 0, explanation: 'n = m ÷ M = 63.5 g ÷ 127 g/mol = 0.5 mol。' },
    { content: '63.5 g 氯化亚铁中含有的物质的量约是？', options: ['0.5 mol', '2 mol', '0.25 mol', '1.984 mol'], answer: 0, explanation: 'n = m ÷ M = 63.5 g ÷ 127 g/mol = 0.5 mol。' },
    { content: '127 g 氯化亚铁的物质的量是？', options: ['1 mol', '2 mol', '0.5 mol', '2.886 mol'], answer: 0, explanation: 'n = m ÷ M = 127 g ÷ 127 g/mol = 1 mol。' },
    { content: '计算：127 g 氯化亚铁（FeCl₂）的物质的量为？', options: ['1 mol', '2 mol', '0.5 mol', '2.886 mol'], answer: 0, explanation: 'n = m ÷ M = 127 g ÷ 127 g/mol = 1 mol。' },
    { content: '127 g 氯化亚铁中含有的物质的量约是？', options: ['1 mol', '2 mol', '0.5 mol', '2.886 mol'], answer: 0, explanation: 'n = m ÷ M = 127 g ÷ 127 g/mol = 1 mol。' },
    { content: '254 g 氯化亚铁的物质的量是？', options: ['4 mol', '7.938 mol', '1 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 254 g ÷ 127 g/mol = 2 mol。' },
    { content: '计算：254 g 氯化亚铁（FeCl₂）的物质的量为？', options: ['4 mol', '7.938 mol', '1 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 254 g ÷ 127 g/mol = 2 mol。' },
    { content: '254 g 氯化亚铁中含有的物质的量约是？', options: ['4 mol', '7.938 mol', '1 mol', '2 mol'], answer: 3, explanation: 'n = m ÷ M = 254 g ÷ 127 g/mol = 2 mol。' },
    { content: '31.75 g 氯化亚铁的物质的量是？', options: ['0.5 mol', '0.25 mol', '0.992 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 31.75 g ÷ 127 g/mol = 0.25 mol。' },
    { content: '计算：31.75 g 氯化亚铁（FeCl₂）的物质的量为？', options: ['0.5 mol', '0.25 mol', '0.992 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 31.75 g ÷ 127 g/mol = 0.25 mol。' },
    { content: '31.75 g 氯化亚铁中含有的物质的量约是？', options: ['0.5 mol', '0.25 mol', '0.992 mol', '0.125 mol'], answer: 1, explanation: 'n = m ÷ M = 31.75 g ÷ 127 g/mol = 0.25 mol。' },
    { content: '508 g 氯化亚铁的物质的量是？', options: ['15.875 mol', '8 mol', '4 mol', '11.545 mol'], answer: 2, explanation: 'n = m ÷ M = 508 g ÷ 127 g/mol = 4 mol。' },
    { content: '计算：508 g 氯化亚铁（FeCl₂）的物质的量为？', options: ['15.875 mol', '8 mol', '4 mol', '11.545 mol'], answer: 2, explanation: 'n = m ÷ M = 508 g ÷ 127 g/mol = 4 mol。' },
    { content: '508 g 氯化亚铁中含有的物质的量约是？', options: ['15.875 mol', '8 mol', '4 mol', '11.545 mol'], answer: 2, explanation: 'n = m ÷ M = 508 g ÷ 127 g/mol = 4 mol。' },
    { content: '76 g 硫酸亚铁的物质的量是？', options: ['2 mol', '0.25 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 76 g ÷ 152 g/mol = 0.5 mol。' },
    { content: '计算：76 g 硫酸亚铁（FeSO₄）的物质的量为？', options: ['2 mol', '0.25 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 76 g ÷ 152 g/mol = 0.5 mol。' },
    { content: '76 g 硫酸亚铁中含有的物质的量约是？', options: ['2 mol', '0.25 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = m ÷ M = 76 g ÷ 152 g/mol = 0.5 mol。' },
    { content: '152 g 硫酸亚铁的物质的量是？', options: ['2 mol', '3.455 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 152 g ÷ 152 g/mol = 1 mol。' },
    { content: '计算：152 g 硫酸亚铁（FeSO₄）的物质的量为？', options: ['2 mol', '3.455 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 152 g ÷ 152 g/mol = 1 mol。' },
    { content: '152 g 硫酸亚铁中含有的物质的量约是？', options: ['2 mol', '3.455 mol', '1 mol', '0.5 mol'], answer: 2, explanation: 'n = m ÷ M = 152 g ÷ 152 g/mol = 1 mol。' },
    { content: '304 g 硫酸亚铁的物质的量是？', options: ['0.5 mol', '2 mol', '4 mol', '1 mol'], answer: 1, explanation: 'n = m ÷ M = 304 g ÷ 152 g/mol = 2 mol。' },
    { content: '计算：304 g 硫酸亚铁（FeSO₄）的物质的量为？', options: ['0.5 mol', '2 mol', '4 mol', '1 mol'], answer: 1, explanation: 'n = m ÷ M = 304 g ÷ 152 g/mol = 2 mol。' },
    { content: '304 g 硫酸亚铁中含有的物质的量约是？', options: ['0.5 mol', '2 mol', '4 mol', '1 mol'], answer: 1, explanation: 'n = m ÷ M = 304 g ÷ 152 g/mol = 2 mol。' },
    { content: '38 g 硫酸亚铁的物质的量是？', options: ['0.125 mol', '0.25 mol', '0.864 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 38 g ÷ 152 g/mol = 0.25 mol。' },
    { content: '计算：38 g 硫酸亚铁（FeSO₄）的物质的量为？', options: ['0.125 mol', '0.25 mol', '0.864 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 38 g ÷ 152 g/mol = 0.25 mol。' },
    { content: '38 g 硫酸亚铁中含有的物质的量约是？', options: ['0.125 mol', '0.25 mol', '0.864 mol', '0.5 mol'], answer: 1, explanation: 'n = m ÷ M = 38 g ÷ 152 g/mol = 0.25 mol。' },
    { content: '0.5 mol 水的质量是？', options: ['9 g', '27 g', '18 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 18 g/mol = 9 g。' },
    { content: '计算：0.5 mol 水（H₂O）的质量为？', options: ['9 g', '27 g', '18 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 18 g/mol = 9 g。' },
    { content: '1 mol 水的质量是？', options: ['32 g', '9 g', '36 g', '18 g'], answer: 3, explanation: 'm = n × M = 1 mol × 18 g/mol = 18 g。' },
    { content: '计算：1 mol 水（H₂O）的质量为？', options: ['32 g', '9 g', '36 g', '18 g'], answer: 3, explanation: 'm = n × M = 1 mol × 18 g/mol = 18 g。' },
    { content: '2 mol 水的质量是？', options: ['88 g', '64 g', '18 g', '36 g'], answer: 3, explanation: 'm = n × M = 2 mol × 18 g/mol = 36 g。' },
    { content: '计算：2 mol 水（H₂O）的质量为？', options: ['88 g', '64 g', '18 g', '36 g'], answer: 3, explanation: 'm = n × M = 2 mol × 18 g/mol = 36 g。' },
    { content: '0.25 mol 水的质量是？', options: ['11 g', '9 g', '8 g', '4.5 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 18 g/mol = 4.5 g。' },
    { content: '计算：0.25 mol 水（H₂O）的质量为？', options: ['11 g', '9 g', '8 g', '4.5 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 18 g/mol = 4.5 g。' },
    { content: '0.5 mol 二氧化碳的质量是？', options: ['44 g', '11 g', '16 g', '22 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 44 g/mol = 22 g。' },
    { content: '计算：0.5 mol 二氧化碳（CO₂）的质量为？', options: ['44 g', '11 g', '16 g', '22 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 44 g/mol = 22 g。' },
    { content: '1 mol 二氧化碳的质量是？', options: ['44 g', '88 g', '22 g', '18 g'], answer: 0, explanation: 'm = n × M = 1 mol × 44 g/mol = 44 g。' },
    { content: '计算：1 mol 二氧化碳（CO₂）的质量为？', options: ['44 g', '88 g', '22 g', '18 g'], answer: 0, explanation: 'm = n × M = 1 mol × 44 g/mol = 44 g。' },
    { content: '2 mol 二氧化碳的质量是？', options: ['88 g', '36 g', '176 g', '132 g'], answer: 0, explanation: 'm = n × M = 2 mol × 44 g/mol = 88 g。' },
    { content: '计算：2 mol 二氧化碳（CO₂）的质量为？', options: ['88 g', '36 g', '176 g', '132 g'], answer: 0, explanation: 'm = n × M = 2 mol × 44 g/mol = 88 g。' },
    { content: '0.25 mol 二氧化碳的质量是？', options: ['8 g', '11 g', '22 g', '5.5 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 44 g/mol = 11 g。' },
    { content: '计算：0.25 mol 二氧化碳（CO₂）的质量为？', options: ['8 g', '11 g', '22 g', '5.5 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 44 g/mol = 11 g。' },
    { content: '0.5 mol 一氧化碳的质量是？', options: ['16 g', '28 g', '14 g', '22 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 28 g/mol = 14 g。' },
    { content: '计算：0.5 mol 一氧化碳（CO）的质量为？', options: ['16 g', '28 g', '14 g', '22 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 28 g/mol = 14 g。' },
    { content: '1 mol 一氧化碳的质量是？', options: ['18 g', '44 g', '28 g', '14 g'], answer: 2, explanation: 'm = n × M = 1 mol × 28 g/mol = 28 g。' },
    { content: '计算：1 mol 一氧化碳（CO）的质量为？', options: ['18 g', '44 g', '28 g', '14 g'], answer: 2, explanation: 'm = n × M = 1 mol × 28 g/mol = 28 g。' },
    { content: '2 mol 一氧化碳的质量是？', options: ['84 g', '56 g', '28 g', '112 g'], answer: 1, explanation: 'm = n × M = 2 mol × 28 g/mol = 56 g。' },
    { content: '计算：2 mol 一氧化碳（CO）的质量为？', options: ['84 g', '56 g', '28 g', '112 g'], answer: 1, explanation: 'm = n × M = 2 mol × 28 g/mol = 56 g。' },
    { content: '0.25 mol 一氧化碳的质量是？', options: ['7 g', '11 g', '4.5 g', '8 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 28 g/mol = 7 g。' },
    { content: '计算：0.25 mol 一氧化碳（CO）的质量为？', options: ['7 g', '11 g', '4.5 g', '8 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 28 g/mol = 7 g。' },
    { content: '0.5 mol 氧气的质量是？', options: ['48 g', '16 g', '8 g', '9 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 32 g/mol = 16 g。' },
    { content: '计算：0.5 mol 氧气（O₂）的质量为？', options: ['48 g', '16 g', '8 g', '9 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 32 g/mol = 16 g。' },
    { content: '1 mol 氧气的质量是？', options: ['64 g', '44 g', '32 g', '18 g'], answer: 2, explanation: 'm = n × M = 1 mol × 32 g/mol = 32 g。' },
    { content: '计算：1 mol 氧气（O₂）的质量为？', options: ['64 g', '44 g', '32 g', '18 g'], answer: 2, explanation: 'm = n × M = 1 mol × 32 g/mol = 32 g。' },
    { content: '2 mol 氧气的质量是？', options: ['32 g', '36 g', '128 g', '64 g'], answer: 3, explanation: 'm = n × M = 2 mol × 32 g/mol = 64 g。' },
    { content: '计算：2 mol 氧气（O₂）的质量为？', options: ['32 g', '36 g', '128 g', '64 g'], answer: 3, explanation: 'm = n × M = 2 mol × 32 g/mol = 64 g。' },
    { content: '0.25 mol 氧气的质量是？', options: ['4.5 g', '4 g', '11 g', '8 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 32 g/mol = 8 g。' },
    { content: '计算：0.25 mol 氧气（O₂）的质量为？', options: ['4.5 g', '4 g', '11 g', '8 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 32 g/mol = 8 g。' },
    { content: '0.5 mol 臭氧的质量是？', options: ['9 g', '22 g', '24 g', '48 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 48 g/mol = 24 g。' },
    { content: '计算：0.5 mol 臭氧（O₃）的质量为？', options: ['9 g', '22 g', '24 g', '48 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 48 g/mol = 24 g。' },
    { content: '1 mol 臭氧的质量是？', options: ['96 g', '48 g', '32 g', '24 g'], answer: 1, explanation: 'm = n × M = 1 mol × 48 g/mol = 48 g。' },
    { content: '计算：1 mol 臭氧（O₃）的质量为？', options: ['96 g', '48 g', '32 g', '24 g'], answer: 1, explanation: 'm = n × M = 1 mol × 48 g/mol = 48 g。' },
    { content: '2 mol 臭氧的质量是？', options: ['64 g', '96 g', '88 g', '48 g'], answer: 1, explanation: 'm = n × M = 2 mol × 48 g/mol = 96 g。' },
    { content: '计算：2 mol 臭氧（O₃）的质量为？', options: ['64 g', '96 g', '88 g', '48 g'], answer: 1, explanation: 'm = n × M = 2 mol × 48 g/mol = 96 g。' },
    { content: '0.25 mol 臭氧的质量是？', options: ['24 g', '8 g', '12 g', '4.5 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 48 g/mol = 12 g。' },
    { content: '计算：0.25 mol 臭氧（O₃）的质量为？', options: ['24 g', '8 g', '12 g', '4.5 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 48 g/mol = 12 g。' },
    { content: '0.5 mol 氢气的质量是？', options: ['0.5 g', '2 g', '1 g', '3 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 2 g/mol = 1 g。' },
    { content: '计算：0.5 mol 氢气（H₂）的质量为？', options: ['0.5 g', '2 g', '1 g', '3 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 2 g/mol = 1 g。' },
    { content: '1 mol 氢气的质量是？', options: ['4 g', '1 g', '2 g', '3 g'], answer: 2, explanation: 'm = n × M = 1 mol × 2 g/mol = 2 g。' },
    { content: '计算：1 mol 氢气（H₂）的质量为？', options: ['4 g', '1 g', '2 g', '3 g'], answer: 2, explanation: 'm = n × M = 1 mol × 2 g/mol = 2 g。' },
    { content: '2 mol 氢气的质量是？', options: ['2 g', '4 g', '6 g', '8 g'], answer: 1, explanation: 'm = n × M = 2 mol × 2 g/mol = 4 g。' },
    { content: '计算：2 mol 氢气（H₂）的质量为？', options: ['2 g', '4 g', '6 g', '8 g'], answer: 1, explanation: 'm = n × M = 2 mol × 2 g/mol = 4 g。' },
    { content: '0.25 mol 氢气的质量是？', options: ['0.5 g', '0.75 g', '1 g', '0.25 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 2 g/mol = 0.5 g。' },
    { content: '计算：0.25 mol 氢气（H₂）的质量为？', options: ['0.5 g', '0.75 g', '1 g', '0.25 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 2 g/mol = 0.5 g。' },
    { content: '0.5 mol 氮气的质量是？', options: ['28 g', '42 g', '16 g', '14 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 28 g/mol = 14 g。' },
    { content: '计算：0.5 mol 氮气（N₂）的质量为？', options: ['28 g', '42 g', '16 g', '14 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 28 g/mol = 14 g。' },
    { content: '1 mol 氮气的质量是？', options: ['28 g', '18 g', '14 g', '32 g'], answer: 0, explanation: 'm = n × M = 1 mol × 28 g/mol = 28 g。' },
    { content: '计算：1 mol 氮气（N₂）的质量为？', options: ['28 g', '18 g', '14 g', '32 g'], answer: 0, explanation: 'm = n × M = 1 mol × 28 g/mol = 28 g。' },
    { content: '2 mol 氮气的质量是？', options: ['36 g', '88 g', '112 g', '56 g'], answer: 3, explanation: 'm = n × M = 2 mol × 28 g/mol = 56 g。' },
    { content: '计算：2 mol 氮气（N₂）的质量为？', options: ['36 g', '88 g', '112 g', '56 g'], answer: 3, explanation: 'm = n × M = 2 mol × 28 g/mol = 56 g。' },
    { content: '0.25 mol 氮气的质量是？', options: ['7 g', '11 g', '14 g', '8 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 28 g/mol = 7 g。' },
    { content: '计算：0.25 mol 氮气（N₂）的质量为？', options: ['7 g', '11 g', '14 g', '8 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 28 g/mol = 7 g。' },
    { content: '0.5 mol 氨气的质量是？', options: ['9 g', '8.5 g', '22 g', '4.25 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 17 g/mol = 8.5 g。' },
    { content: '计算：0.5 mol 氨气（NH₃）的质量为？', options: ['9 g', '8.5 g', '22 g', '4.25 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 17 g/mol = 8.5 g。' },
    { content: '1 mol 氨气的质量是？', options: ['34 g', '17 g', '18 g', '8.5 g'], answer: 1, explanation: 'm = n × M = 1 mol × 17 g/mol = 17 g。' },
    { content: '计算：1 mol 氨气（NH₃）的质量为？', options: ['34 g', '17 g', '18 g', '8.5 g'], answer: 1, explanation: 'm = n × M = 1 mol × 17 g/mol = 17 g。' },
    { content: '2 mol 氨气的质量是？', options: ['34 g', '68 g', '64 g', '88 g'], answer: 0, explanation: 'm = n × M = 2 mol × 17 g/mol = 34 g。' },
    { content: '计算：2 mol 氨气（NH₃）的质量为？', options: ['34 g', '68 g', '64 g', '88 g'], answer: 0, explanation: 'm = n × M = 2 mol × 17 g/mol = 34 g。' },
    { content: '0.25 mol 氨气的质量是？', options: ['4.25 g', '11 g', '8 g', '4.5 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 17 g/mol = 4.25 g。' },
    { content: '计算：0.25 mol 氨气（NH₃）的质量为？', options: ['4.25 g', '11 g', '8 g', '4.5 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 17 g/mol = 4.25 g。' },
    { content: '0.5 mol 甲烷的质量是？', options: ['8 g', '16 g', '22 g', '4 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 16 g/mol = 8 g。' },
    { content: '计算：0.5 mol 甲烷（CH₄）的质量为？', options: ['8 g', '16 g', '22 g', '4 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 16 g/mol = 8 g。' },
    { content: '1 mol 甲烷的质量是？', options: ['18 g', '8 g', '16 g', '32 g'], answer: 2, explanation: 'm = n × M = 1 mol × 16 g/mol = 16 g。' },
    { content: '计算：1 mol 甲烷（CH₄）的质量为？', options: ['18 g', '8 g', '16 g', '32 g'], answer: 2, explanation: 'm = n × M = 1 mol × 16 g/mol = 16 g。' },
    { content: '2 mol 甲烷的质量是？', options: ['64 g', '36 g', '32 g', '88 g'], answer: 2, explanation: 'm = n × M = 2 mol × 16 g/mol = 32 g。' },
    { content: '计算：2 mol 甲烷（CH₄）的质量为？', options: ['64 g', '36 g', '32 g', '88 g'], answer: 2, explanation: 'm = n × M = 2 mol × 16 g/mol = 32 g。' },
    { content: '0.25 mol 甲烷的质量是？', options: ['4.5 g', '4 g', '11 g', '8 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 16 g/mol = 4 g。' },
    { content: '计算：0.25 mol 甲烷（CH₄）的质量为？', options: ['4.5 g', '4 g', '11 g', '8 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 16 g/mol = 4 g。' },
    { content: '0.5 mol 氯化氢的质量是？', options: ['22 g', '18.25 g', '54.75 g', '9 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 36.5 g/mol = 18.25 g。' },
    { content: '计算：0.5 mol 氯化氢（HCl）的质量为？', options: ['22 g', '18.25 g', '54.75 g', '9 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 36.5 g/mol = 18.25 g。' },
    { content: '1 mol 氯化氢的质量是？', options: ['18.25 g', '36.5 g', '32 g', '73 g'], answer: 1, explanation: 'm = n × M = 1 mol × 36.5 g/mol = 36.5 g。' },
    { content: '计算：1 mol 氯化氢（HCl）的质量为？', options: ['18.25 g', '36.5 g', '32 g', '73 g'], answer: 1, explanation: 'm = n × M = 1 mol × 36.5 g/mol = 36.5 g。' },
    { content: '2 mol 氯化氢的质量是？', options: ['73 g', '36 g', '88 g', '64 g'], answer: 0, explanation: 'm = n × M = 2 mol × 36.5 g/mol = 73 g。' },
    { content: '计算：2 mol 氯化氢（HCl）的质量为？', options: ['73 g', '36 g', '88 g', '64 g'], answer: 0, explanation: 'm = n × M = 2 mol × 36.5 g/mol = 73 g。' },
    { content: '0.5 mol 氯化钠的质量是？', options: ['87.75 g', '22 g', '29.25 g', '16 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 58.5 g/mol = 29.25 g。' },
    { content: '计算：0.5 mol 氯化钠（NaCl）的质量为？', options: ['87.75 g', '22 g', '29.25 g', '16 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 58.5 g/mol = 29.25 g。' },
    { content: '1 mol 氯化钠的质量是？', options: ['44 g', '32 g', '58.5 g', '117 g'], answer: 2, explanation: 'm = n × M = 1 mol × 58.5 g/mol = 58.5 g。' },
    { content: '计算：1 mol 氯化钠（NaCl）的质量为？', options: ['44 g', '32 g', '58.5 g', '117 g'], answer: 2, explanation: 'm = n × M = 1 mol × 58.5 g/mol = 58.5 g。' },
    { content: '2 mol 氯化钠的质量是？', options: ['234 g', '117 g', '36 g', '175.5 g'], answer: 1, explanation: 'm = n × M = 2 mol × 58.5 g/mol = 117 g。' },
    { content: '计算：2 mol 氯化钠（NaCl）的质量为？', options: ['234 g', '117 g', '36 g', '175.5 g'], answer: 1, explanation: 'm = n × M = 2 mol × 58.5 g/mol = 117 g。' },
    { content: '0.5 mol 氢氧化钠的质量是？', options: ['40 g', '22 g', '16 g', '20 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 40 g/mol = 20 g。' },
    { content: '计算：0.5 mol 氢氧化钠（NaOH）的质量为？', options: ['40 g', '22 g', '16 g', '20 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 40 g/mol = 20 g。' },
    { content: '1 mol 氢氧化钠的质量是？', options: ['40 g', '20 g', '44 g', '18 g'], answer: 0, explanation: 'm = n × M = 1 mol × 40 g/mol = 40 g。' },
    { content: '计算：1 mol 氢氧化钠（NaOH）的质量为？', options: ['40 g', '20 g', '44 g', '18 g'], answer: 0, explanation: 'm = n × M = 1 mol × 40 g/mol = 40 g。' },
    { content: '2 mol 氢氧化钠的质量是？', options: ['80 g', '64 g', '36 g', '160 g'], answer: 0, explanation: 'm = n × M = 2 mol × 40 g/mol = 80 g。' },
    { content: '计算：2 mol 氢氧化钠（NaOH）的质量为？', options: ['80 g', '64 g', '36 g', '160 g'], answer: 0, explanation: 'm = n × M = 2 mol × 40 g/mol = 80 g。' },
    { content: '0.25 mol 氢氧化钠的质量是？', options: ['5 g', '8 g', '4.5 g', '10 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 40 g/mol = 10 g。' },
    { content: '计算：0.25 mol 氢氧化钠（NaOH）的质量为？', options: ['5 g', '8 g', '4.5 g', '10 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 40 g/mol = 10 g。' },
    { content: '0.5 mol 硫酸的质量是？', options: ['22 g', '16 g', '49 g', '24.5 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 98 g/mol = 49 g。' },
    { content: '计算：0.5 mol 硫酸（H₂SO₄）的质量为？', options: ['22 g', '16 g', '49 g', '24.5 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 98 g/mol = 49 g。' },
    { content: '1 mol 硫酸的质量是？', options: ['196 g', '98 g', '49 g', '32 g'], answer: 1, explanation: 'm = n × M = 1 mol × 98 g/mol = 98 g。' },
    { content: '计算：1 mol 硫酸（H₂SO₄）的质量为？', options: ['196 g', '98 g', '49 g', '32 g'], answer: 1, explanation: 'm = n × M = 1 mol × 98 g/mol = 98 g。' },
    { content: '2 mol 硫酸的质量是？', options: ['294 g', '98 g', '392 g', '196 g'], answer: 3, explanation: 'm = n × M = 2 mol × 98 g/mol = 196 g。' },
    { content: '计算：2 mol 硫酸（H₂SO₄）的质量为？', options: ['294 g', '98 g', '392 g', '196 g'], answer: 3, explanation: 'm = n × M = 2 mol × 98 g/mol = 196 g。' },
    { content: '0.25 mol 硫酸的质量是？', options: ['8 g', '49 g', '11 g', '24.5 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 98 g/mol = 24.5 g。' },
    { content: '计算：0.25 mol 硫酸（H₂SO₄）的质量为？', options: ['8 g', '49 g', '11 g', '24.5 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 98 g/mol = 24.5 g。' },
    { content: '0.5 mol 碳酸钠的质量是？', options: ['22 g', '53 g', '106 g', '26.5 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 106 g/mol = 53 g。' },
    { content: '计算：0.5 mol 碳酸钠（Na₂CO₃）的质量为？', options: ['22 g', '53 g', '106 g', '26.5 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 106 g/mol = 53 g。' },
    { content: '1 mol 碳酸钠的质量是？', options: ['32 g', '106 g', '212 g', '53 g'], answer: 1, explanation: 'm = n × M = 1 mol × 106 g/mol = 106 g。' },
    { content: '计算：1 mol 碳酸钠（Na₂CO₃）的质量为？', options: ['32 g', '106 g', '212 g', '53 g'], answer: 1, explanation: 'm = n × M = 1 mol × 106 g/mol = 106 g。' },
    { content: '2 mol 碳酸钠的质量是？', options: ['106 g', '212 g', '64 g', '318 g'], answer: 1, explanation: 'm = n × M = 2 mol × 106 g/mol = 212 g。' },
    { content: '计算：2 mol 碳酸钠（Na₂CO₃）的质量为？', options: ['106 g', '212 g', '64 g', '318 g'], answer: 1, explanation: 'm = n × M = 2 mol × 106 g/mol = 212 g。' },
    { content: '0.25 mol 碳酸钠的质量是？', options: ['13.25 g', '26.5 g', '11 g', '8 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 106 g/mol = 26.5 g。' },
    { content: '计算：0.25 mol 碳酸钠（Na₂CO₃）的质量为？', options: ['13.25 g', '26.5 g', '11 g', '8 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 106 g/mol = 26.5 g。' },
    { content: '0.5 mol 碳酸钙的质量是？', options: ['100 g', '50 g', '22 g', '16 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 100 g/mol = 50 g。' },
    { content: '计算：0.5 mol 碳酸钙（CaCO₃）的质量为？', options: ['100 g', '50 g', '22 g', '16 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 100 g/mol = 50 g。' },
    { content: '1 mol 碳酸钙的质量是？', options: ['50 g', '32 g', '44 g', '100 g'], answer: 3, explanation: 'm = n × M = 1 mol × 100 g/mol = 100 g。' },
    { content: '计算：1 mol 碳酸钙（CaCO₃）的质量为？', options: ['50 g', '32 g', '44 g', '100 g'], answer: 3, explanation: 'm = n × M = 1 mol × 100 g/mol = 100 g。' },
    { content: '2 mol 碳酸钙的质量是？', options: ['300 g', '88 g', '100 g', '200 g'], answer: 3, explanation: 'm = n × M = 2 mol × 100 g/mol = 200 g。' },
    { content: '计算：2 mol 碳酸钙（CaCO₃）的质量为？', options: ['300 g', '88 g', '100 g', '200 g'], answer: 3, explanation: 'm = n × M = 2 mol × 100 g/mol = 200 g。' },
    { content: '0.25 mol 碳酸钙的质量是？', options: ['12.5 g', '50 g', '25 g', '8 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 100 g/mol = 25 g。' },
    { content: '计算：0.25 mol 碳酸钙（CaCO₃）的质量为？', options: ['12.5 g', '50 g', '25 g', '8 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 100 g/mol = 25 g。' },
    { content: '0.5 mol 氧化钙的质量是？', options: ['28 g', '84 g', '9 g', '16 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 56 g/mol = 28 g。' },
    { content: '计算：0.5 mol 氧化钙（CaO）的质量为？', options: ['28 g', '84 g', '9 g', '16 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 56 g/mol = 28 g。' },
    { content: '1 mol 氧化钙的质量是？', options: ['18 g', '56 g', '112 g', '32 g'], answer: 1, explanation: 'm = n × M = 1 mol × 56 g/mol = 56 g。' },
    { content: '计算：1 mol 氧化钙（CaO）的质量为？', options: ['18 g', '56 g', '112 g', '32 g'], answer: 1, explanation: 'm = n × M = 1 mol × 56 g/mol = 56 g。' },
    { content: '2 mol 氧化钙的质量是？', options: ['168 g', '112 g', '224 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 56 g/mol = 112 g。' },
    { content: '计算：2 mol 氧化钙（CaO）的质量为？', options: ['168 g', '112 g', '224 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 56 g/mol = 112 g。' },
    { content: '0.25 mol 氧化钙的质量是？', options: ['4.5 g', '8 g', '14 g', '7 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 56 g/mol = 14 g。' },
    { content: '计算：0.25 mol 氧化钙（CaO）的质量为？', options: ['4.5 g', '8 g', '14 g', '7 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 56 g/mol = 14 g。' },
    { content: '0.5 mol 氧化铁的质量是？', options: ['40 g', '22 g', '80 g', '240 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 160 g/mol = 80 g。' },
    { content: '计算：0.5 mol 氧化铁（Fe₂O₃）的质量为？', options: ['40 g', '22 g', '80 g', '240 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 160 g/mol = 80 g。' },
    { content: '1 mol 氧化铁的质量是？', options: ['320 g', '80 g', '160 g', '44 g'], answer: 2, explanation: 'm = n × M = 1 mol × 160 g/mol = 160 g。' },
    { content: '计算：1 mol 氧化铁（Fe₂O₃）的质量为？', options: ['320 g', '80 g', '160 g', '44 g'], answer: 2, explanation: 'm = n × M = 1 mol × 160 g/mol = 160 g。' },
    { content: '2 mol 氧化铁的质量是？', options: ['160 g', '320 g', '640 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 160 g/mol = 320 g。' },
    { content: '计算：2 mol 氧化铁（Fe₂O₃）的质量为？', options: ['160 g', '320 g', '640 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 160 g/mol = 320 g。' },
    { content: '0.25 mol 氧化铁的质量是？', options: ['40 g', '80 g', '20 g', '11 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 160 g/mol = 40 g。' },
    { content: '计算：0.25 mol 氧化铁（Fe₂O₃）的质量为？', options: ['40 g', '80 g', '20 g', '11 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 160 g/mol = 40 g。' },
    { content: '0.5 mol 四氧化三铁的质量是？', options: ['116 g', '232 g', '348 g', '58 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 232 g/mol = 116 g。' },
    { content: '计算：0.5 mol 四氧化三铁（Fe₃O₄）的质量为？', options: ['116 g', '232 g', '348 g', '58 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 232 g/mol = 116 g。' },
    { content: '1 mol 四氧化三铁的质量是？', options: ['232 g', '116 g', '348 g', '464 g'], answer: 0, explanation: 'm = n × M = 1 mol × 232 g/mol = 232 g。' },
    { content: '计算：1 mol 四氧化三铁（Fe₃O₄）的质量为？', options: ['232 g', '116 g', '348 g', '464 g'], answer: 0, explanation: 'm = n × M = 1 mol × 232 g/mol = 232 g。' },
    { content: '2 mol 四氧化三铁的质量是？', options: ['928 g', '232 g', '464 g', '696 g'], answer: 2, explanation: 'm = n × M = 2 mol × 232 g/mol = 464 g。' },
    { content: '计算：2 mol 四氧化三铁（Fe₃O₄）的质量为？', options: ['928 g', '232 g', '464 g', '696 g'], answer: 2, explanation: 'm = n × M = 2 mol × 232 g/mol = 464 g。' },
    { content: '0.25 mol 四氧化三铁的质量是？', options: ['116 g', '58 g', '29 g', '87 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 232 g/mol = 58 g。' },
    { content: '计算：0.25 mol 四氧化三铁（Fe₃O₄）的质量为？', options: ['116 g', '58 g', '29 g', '87 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 232 g/mol = 58 g。' },
    { content: '0.5 mol 氧化铜的质量是？', options: ['20 g', '120 g', '80 g', '40 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 80 g/mol = 40 g。' },
    { content: '计算：0.5 mol 氧化铜（CuO）的质量为？', options: ['20 g', '120 g', '80 g', '40 g'], answer: 3, explanation: 'm = n × M = 0.5 mol × 80 g/mol = 40 g。' },
    { content: '1 mol 氧化铜的质量是？', options: ['80 g', '160 g', '40 g', '44 g'], answer: 0, explanation: 'm = n × M = 1 mol × 80 g/mol = 80 g。' },
    { content: '计算：1 mol 氧化铜（CuO）的质量为？', options: ['80 g', '160 g', '40 g', '44 g'], answer: 0, explanation: 'm = n × M = 1 mol × 80 g/mol = 80 g。' },
    { content: '2 mol 氧化铜的质量是？', options: ['320 g', '88 g', '240 g', '160 g'], answer: 3, explanation: 'm = n × M = 2 mol × 80 g/mol = 160 g。' },
    { content: '计算：2 mol 氧化铜（CuO）的质量为？', options: ['320 g', '88 g', '240 g', '160 g'], answer: 3, explanation: 'm = n × M = 2 mol × 80 g/mol = 160 g。' },
    { content: '0.25 mol 氧化铜的质量是？', options: ['10 g', '11 g', '20 g', '40 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 80 g/mol = 20 g。' },
    { content: '计算：0.25 mol 氧化铜（CuO）的质量为？', options: ['10 g', '11 g', '20 g', '40 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 80 g/mol = 20 g。' },
    { content: '0.5 mol 二氧化硫的质量是？', options: ['32 g', '64 g', '96 g', '9 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 64 g/mol = 32 g。' },
    { content: '计算：0.5 mol 二氧化硫（SO₂）的质量为？', options: ['32 g', '64 g', '96 g', '9 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 64 g/mol = 32 g。' },
    { content: '1 mol 二氧化硫的质量是？', options: ['18 g', '44 g', '32 g', '64 g'], answer: 3, explanation: 'm = n × M = 1 mol × 64 g/mol = 64 g。' },
    { content: '计算：1 mol 二氧化硫（SO₂）的质量为？', options: ['18 g', '44 g', '32 g', '64 g'], answer: 3, explanation: 'm = n × M = 1 mol × 64 g/mol = 64 g。' },
    { content: '2 mol 二氧化硫的质量是？', options: ['192 g', '256 g', '128 g', '36 g'], answer: 2, explanation: 'm = n × M = 2 mol × 64 g/mol = 128 g。' },
    { content: '计算：2 mol 二氧化硫（SO₂）的质量为？', options: ['192 g', '256 g', '128 g', '36 g'], answer: 2, explanation: 'm = n × M = 2 mol × 64 g/mol = 128 g。' },
    { content: '0.25 mol 二氧化硫的质量是？', options: ['16 g', '4.5 g', '32 g', '11 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 64 g/mol = 16 g。' },
    { content: '计算：0.25 mol 二氧化硫（SO₂）的质量为？', options: ['16 g', '4.5 g', '32 g', '11 g'], answer: 0, explanation: 'm = n × M = 0.25 mol × 64 g/mol = 16 g。' },
    { content: '0.5 mol 三氧化硫的质量是？', options: ['20 g', '22 g', '40 g', '120 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 80 g/mol = 40 g。' },
    { content: '计算：0.5 mol 三氧化硫（SO₃）的质量为？', options: ['20 g', '22 g', '40 g', '120 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 80 g/mol = 40 g。' },
    { content: '1 mol 三氧化硫的质量是？', options: ['32 g', '80 g', '44 g', '40 g'], answer: 1, explanation: 'm = n × M = 1 mol × 80 g/mol = 80 g。' },
    { content: '计算：1 mol 三氧化硫（SO₃）的质量为？', options: ['32 g', '80 g', '44 g', '40 g'], answer: 1, explanation: 'm = n × M = 1 mol × 80 g/mol = 80 g。' },
    { content: '2 mol 三氧化硫的质量是？', options: ['320 g', '160 g', '80 g', '240 g'], answer: 1, explanation: 'm = n × M = 2 mol × 80 g/mol = 160 g。' },
    { content: '计算：2 mol 三氧化硫（SO₃）的质量为？', options: ['320 g', '160 g', '80 g', '240 g'], answer: 1, explanation: 'm = n × M = 2 mol × 80 g/mol = 160 g。' },
    { content: '0.25 mol 三氧化硫的质量是？', options: ['10 g', '20 g', '11 g', '40 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 80 g/mol = 20 g。' },
    { content: '计算：0.25 mol 三氧化硫（SO₃）的质量为？', options: ['10 g', '20 g', '11 g', '40 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 80 g/mol = 20 g。' },
    { content: '0.5 mol 硝酸的质量是？', options: ['94.5 g', '63 g', '31.5 g', '16 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 63 g/mol = 31.5 g。' },
    { content: '计算：0.5 mol 硝酸（HNO₃）的质量为？', options: ['94.5 g', '63 g', '31.5 g', '16 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 63 g/mol = 31.5 g。' },
    { content: '1 mol 硝酸的质量是？', options: ['44 g', '126 g', '32 g', '63 g'], answer: 3, explanation: 'm = n × M = 1 mol × 63 g/mol = 63 g。' },
    { content: '计算：1 mol 硝酸（HNO₃）的质量为？', options: ['44 g', '126 g', '32 g', '63 g'], answer: 3, explanation: 'm = n × M = 1 mol × 63 g/mol = 63 g。' },
    { content: '2 mol 硝酸的质量是？', options: ['64 g', '189 g', '36 g', '126 g'], answer: 3, explanation: 'm = n × M = 2 mol × 63 g/mol = 126 g。' },
    { content: '计算：2 mol 硝酸（HNO₃）的质量为？', options: ['64 g', '189 g', '36 g', '126 g'], answer: 3, explanation: 'm = n × M = 2 mol × 63 g/mol = 126 g。' },
    { content: '0.25 mol 硝酸的质量是？', options: ['8 g', '15.75 g', '7.875 g', '4.5 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 63 g/mol = 15.75 g。' },
    { content: '计算：0.25 mol 硝酸（HNO₃）的质量为？', options: ['8 g', '15.75 g', '7.875 g', '4.5 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 63 g/mol = 15.75 g。' },
    { content: '0.5 mol 氯酸钾的质量是？', options: ['61.25 g', '16 g', '122.5 g', '30.625 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 122.5 g/mol = 61.25 g。' },
    { content: '计算：0.5 mol 氯酸钾（KClO₃）的质量为？', options: ['61.25 g', '16 g', '122.5 g', '30.625 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 122.5 g/mol = 61.25 g。' },
    { content: '1 mol 氯酸钾的质量是？', options: ['122.5 g', '44 g', '32 g', '245 g'], answer: 0, explanation: 'm = n × M = 1 mol × 122.5 g/mol = 122.5 g。' },
    { content: '计算：1 mol 氯酸钾（KClO₃）的质量为？', options: ['122.5 g', '44 g', '32 g', '245 g'], answer: 0, explanation: 'm = n × M = 1 mol × 122.5 g/mol = 122.5 g。' },
    { content: '2 mol 氯酸钾的质量是？', options: ['245 g', '367.5 g', '122.5 g', '64 g'], answer: 0, explanation: 'm = n × M = 2 mol × 122.5 g/mol = 245 g。' },
    { content: '计算：2 mol 氯酸钾（KClO₃）的质量为？', options: ['245 g', '367.5 g', '122.5 g', '64 g'], answer: 0, explanation: 'm = n × M = 2 mol × 122.5 g/mol = 245 g。' },
    { content: '0.5 mol 高锰酸钾的质量是？', options: ['79 g', '158 g', '39.5 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 158 g/mol = 79 g。' },
    { content: '计算：0.5 mol 高锰酸钾（KMnO₄）的质量为？', options: ['79 g', '158 g', '39.5 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 158 g/mol = 79 g。' },
    { content: '1 mol 高锰酸钾的质量是？', options: ['316 g', '158 g', '79 g', '44 g'], answer: 1, explanation: 'm = n × M = 1 mol × 158 g/mol = 158 g。' },
    { content: '计算：1 mol 高锰酸钾（KMnO₄）的质量为？', options: ['316 g', '158 g', '79 g', '44 g'], answer: 1, explanation: 'm = n × M = 1 mol × 158 g/mol = 158 g。' },
    { content: '2 mol 高锰酸钾的质量是？', options: ['158 g', '316 g', '474 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 158 g/mol = 316 g。' },
    { content: '计算：2 mol 高锰酸钾（KMnO₄）的质量为？', options: ['158 g', '316 g', '474 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 158 g/mol = 316 g。' },
    { content: '0.25 mol 高锰酸钾的质量是？', options: ['11 g', '19.75 g', '39.5 g', '79 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 158 g/mol = 39.5 g。' },
    { content: '计算：0.25 mol 高锰酸钾（KMnO₄）的质量为？', options: ['11 g', '19.75 g', '39.5 g', '79 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 158 g/mol = 39.5 g。' },
    { content: '0.5 mol 氧化镁的质量是？', options: ['40 g', '60 g', '20 g', '16 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 40 g/mol = 20 g。' },
    { content: '计算：0.5 mol 氧化镁（MgO）的质量为？', options: ['40 g', '60 g', '20 g', '16 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 40 g/mol = 20 g。' },
    { content: '1 mol 氧化镁的质量是？', options: ['80 g', '18 g', '20 g', '40 g'], answer: 3, explanation: 'm = n × M = 1 mol × 40 g/mol = 40 g。' },
    { content: '计算：1 mol 氧化镁（MgO）的质量为？', options: ['80 g', '18 g', '20 g', '40 g'], answer: 3, explanation: 'm = n × M = 1 mol × 40 g/mol = 40 g。' },
    { content: '2 mol 氧化镁的质量是？', options: ['80 g', '64 g', '36 g', '120 g'], answer: 0, explanation: 'm = n × M = 2 mol × 40 g/mol = 80 g。' },
    { content: '计算：2 mol 氧化镁（MgO）的质量为？', options: ['80 g', '64 g', '36 g', '120 g'], answer: 0, explanation: 'm = n × M = 2 mol × 40 g/mol = 80 g。' },
    { content: '0.25 mol 氧化镁的质量是？', options: ['20 g', '11 g', '4.5 g', '10 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 40 g/mol = 10 g。' },
    { content: '计算：0.25 mol 氧化镁（MgO）的质量为？', options: ['20 g', '11 g', '4.5 g', '10 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 40 g/mol = 10 g。' },
    { content: '0.5 mol 氧化铝的质量是？', options: ['16 g', '22 g', '51 g', '102 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 102 g/mol = 51 g。' },
    { content: '计算：0.5 mol 氧化铝（Al₂O₃）的质量为？', options: ['16 g', '22 g', '51 g', '102 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 102 g/mol = 51 g。' },
    { content: '1 mol 氧化铝的质量是？', options: ['102 g', '204 g', '51 g', '32 g'], answer: 0, explanation: 'm = n × M = 1 mol × 102 g/mol = 102 g。' },
    { content: '计算：1 mol 氧化铝（Al₂O₃）的质量为？', options: ['102 g', '204 g', '51 g', '32 g'], answer: 0, explanation: 'm = n × M = 1 mol × 102 g/mol = 102 g。' },
    { content: '2 mol 氧化铝的质量是？', options: ['64 g', '204 g', '88 g', '102 g'], answer: 1, explanation: 'm = n × M = 2 mol × 102 g/mol = 204 g。' },
    { content: '计算：2 mol 氧化铝（Al₂O₃）的质量为？', options: ['64 g', '204 g', '88 g', '102 g'], answer: 1, explanation: 'm = n × M = 2 mol × 102 g/mol = 204 g。' },
    { content: '0.25 mol 氧化铝的质量是？', options: ['12.75 g', '8 g', '11 g', '25.5 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 102 g/mol = 25.5 g。' },
    { content: '计算：0.25 mol 氧化铝（Al₂O₃）的质量为？', options: ['12.75 g', '8 g', '11 g', '25.5 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 102 g/mol = 25.5 g。' },
    { content: '0.5 mol 二氧化硅的质量是？', options: ['15 g', '90 g', '30 g', '60 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 60 g/mol = 30 g。' },
    { content: '计算：0.5 mol 二氧化硅（SiO₂）的质量为？', options: ['15 g', '90 g', '30 g', '60 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 60 g/mol = 30 g。' },
    { content: '1 mol 二氧化硅的质量是？', options: ['120 g', '44 g', '60 g', '18 g'], answer: 2, explanation: 'm = n × M = 1 mol × 60 g/mol = 60 g。' },
    { content: '计算：1 mol 二氧化硅（SiO₂）的质量为？', options: ['120 g', '44 g', '60 g', '18 g'], answer: 2, explanation: 'm = n × M = 1 mol × 60 g/mol = 60 g。' },
    { content: '2 mol 二氧化硅的质量是？', options: ['36 g', '64 g', '120 g', '240 g'], answer: 2, explanation: 'm = n × M = 2 mol × 60 g/mol = 120 g。' },
    { content: '计算：2 mol 二氧化硅（SiO₂）的质量为？', options: ['36 g', '64 g', '120 g', '240 g'], answer: 2, explanation: 'm = n × M = 2 mol × 60 g/mol = 120 g。' },
    { content: '0.25 mol 二氧化硅的质量是？', options: ['30 g', '4.5 g', '8 g', '15 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 60 g/mol = 15 g。' },
    { content: '计算：0.25 mol 二氧化硅（SiO₂）的质量为？', options: ['30 g', '4.5 g', '8 g', '15 g'], answer: 3, explanation: 'm = n × M = 0.25 mol × 60 g/mol = 15 g。' },
    { content: '0.5 mol 过氧化氢的质量是？', options: ['51 g', '17 g', '34 g', '8.5 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 34 g/mol = 17 g。' },
    { content: '计算：0.5 mol 过氧化氢（H₂O₂）的质量为？', options: ['51 g', '17 g', '34 g', '8.5 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 34 g/mol = 17 g。' },
    { content: '1 mol 过氧化氢的质量是？', options: ['34 g', '18 g', '68 g', '44 g'], answer: 0, explanation: 'm = n × M = 1 mol × 34 g/mol = 34 g。' },
    { content: '计算：1 mol 过氧化氢（H₂O₂）的质量为？', options: ['34 g', '18 g', '68 g', '44 g'], answer: 0, explanation: 'm = n × M = 1 mol × 34 g/mol = 34 g。' },
    { content: '2 mol 过氧化氢的质量是？', options: ['68 g', '64 g', '102 g', '88 g'], answer: 0, explanation: 'm = n × M = 2 mol × 34 g/mol = 68 g。' },
    { content: '计算：2 mol 过氧化氢（H₂O₂）的质量为？', options: ['68 g', '64 g', '102 g', '88 g'], answer: 0, explanation: 'm = n × M = 2 mol × 34 g/mol = 68 g。' },
    { content: '0.25 mol 过氧化氢的质量是？', options: ['4.5 g', '8.5 g', '8 g', '4.25 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 34 g/mol = 8.5 g。' },
    { content: '计算：0.25 mol 过氧化氢（H₂O₂）的质量为？', options: ['4.5 g', '8.5 g', '8 g', '4.25 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 34 g/mol = 8.5 g。' },
    { content: '0.5 mol 硫酸铜的质量是？', options: ['40 g', '80 g', '240 g', '22 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 160 g/mol = 80 g。' },
    { content: '计算：0.5 mol 硫酸铜（CuSO₄）的质量为？', options: ['40 g', '80 g', '240 g', '22 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 160 g/mol = 80 g。' },
    { content: '1 mol 硫酸铜的质量是？', options: ['80 g', '320 g', '44 g', '160 g'], answer: 3, explanation: 'm = n × M = 1 mol × 160 g/mol = 160 g。' },
    { content: '计算：1 mol 硫酸铜（CuSO₄）的质量为？', options: ['80 g', '320 g', '44 g', '160 g'], answer: 3, explanation: 'm = n × M = 1 mol × 160 g/mol = 160 g。' },
    { content: '2 mol 硫酸铜的质量是？', options: ['160 g', '320 g', '640 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 160 g/mol = 320 g。' },
    { content: '计算：2 mol 硫酸铜（CuSO₄）的质量为？', options: ['160 g', '320 g', '640 g', '88 g'], answer: 1, explanation: 'm = n × M = 2 mol × 160 g/mol = 320 g。' },
    { content: '0.25 mol 硫酸铜的质量是？', options: ['11 g', '40 g', '80 g', '20 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 160 g/mol = 40 g。' },
    { content: '计算：0.25 mol 硫酸铜（CuSO₄）的质量为？', options: ['11 g', '40 g', '80 g', '20 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 160 g/mol = 40 g。' },
    { content: '0.5 mol 五水硫酸铜（胆矾）的质量是？', options: ['125 g', '62.5 g', '250 g', '375 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 250 g/mol = 125 g。' },
    { content: '计算：0.5 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的质量为？', options: ['125 g', '62.5 g', '250 g', '375 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 250 g/mol = 125 g。' },
    { content: '1 mol 五水硫酸铜（胆矾）的质量是？', options: ['250 g', '125 g', '500 g', '375 g'], answer: 0, explanation: 'm = n × M = 1 mol × 250 g/mol = 250 g。' },
    { content: '计算：1 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的质量为？', options: ['250 g', '125 g', '500 g', '375 g'], answer: 0, explanation: 'm = n × M = 1 mol × 250 g/mol = 250 g。' },
    { content: '2 mol 五水硫酸铜（胆矾）的质量是？', options: ['750 g', '500 g', '1000 g', '250 g'], answer: 1, explanation: 'm = n × M = 2 mol × 250 g/mol = 500 g。' },
    { content: '计算：2 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的质量为？', options: ['750 g', '500 g', '1000 g', '250 g'], answer: 1, explanation: 'm = n × M = 2 mol × 250 g/mol = 500 g。' },
    { content: '0.25 mol 五水硫酸铜（胆矾）的质量是？', options: ['125 g', '31.25 g', '62.5 g', '93.75 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 250 g/mol = 62.5 g。' },
    { content: '计算：0.25 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）的质量为？', options: ['125 g', '31.25 g', '62.5 g', '93.75 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 250 g/mol = 62.5 g。' },
    { content: '0.5 mol 碳酸氢钠的质量是？', options: ['16 g', '42 g', '21 g', '84 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 84 g/mol = 42 g。' },
    { content: '计算：0.5 mol 碳酸氢钠（NaHCO₃）的质量为？', options: ['16 g', '42 g', '21 g', '84 g'], answer: 1, explanation: 'm = n × M = 0.5 mol × 84 g/mol = 42 g。' },
    { content: '1 mol 碳酸氢钠的质量是？', options: ['42 g', '84 g', '44 g', '168 g'], answer: 1, explanation: 'm = n × M = 1 mol × 84 g/mol = 84 g。' },
    { content: '计算：1 mol 碳酸氢钠（NaHCO₃）的质量为？', options: ['42 g', '84 g', '44 g', '168 g'], answer: 1, explanation: 'm = n × M = 1 mol × 84 g/mol = 84 g。' },
    { content: '2 mol 碳酸氢钠的质量是？', options: ['252 g', '88 g', '168 g', '64 g'], answer: 2, explanation: 'm = n × M = 2 mol × 84 g/mol = 168 g。' },
    { content: '计算：2 mol 碳酸氢钠（NaHCO₃）的质量为？', options: ['252 g', '88 g', '168 g', '64 g'], answer: 2, explanation: 'm = n × M = 2 mol × 84 g/mol = 168 g。' },
    { content: '0.25 mol 碳酸氢钠的质量是？', options: ['8 g', '21 g', '10.5 g', '11 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 84 g/mol = 21 g。' },
    { content: '计算：0.25 mol 碳酸氢钠（NaHCO₃）的质量为？', options: ['8 g', '21 g', '10.5 g', '11 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 84 g/mol = 21 g。' },
    { content: '0.5 mol 氢氧化钙的质量是？', options: ['16 g', '22 g', '37 g', '111 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 74 g/mol = 37 g。' },
    { content: '计算：0.5 mol 氢氧化钙（Ca(OH)₂）的质量为？', options: ['16 g', '22 g', '37 g', '111 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 74 g/mol = 37 g。' },
    { content: '1 mol 氢氧化钙的质量是？', options: ['37 g', '32 g', '74 g', '148 g'], answer: 2, explanation: 'm = n × M = 1 mol × 74 g/mol = 74 g。' },
    { content: '计算：1 mol 氢氧化钙（Ca(OH)₂）的质量为？', options: ['37 g', '32 g', '74 g', '148 g'], answer: 2, explanation: 'm = n × M = 1 mol × 74 g/mol = 74 g。' },
    { content: '2 mol 氢氧化钙的质量是？', options: ['88 g', '296 g', '148 g', '64 g'], answer: 2, explanation: 'm = n × M = 2 mol × 74 g/mol = 148 g。' },
    { content: '计算：2 mol 氢氧化钙（Ca(OH)₂）的质量为？', options: ['88 g', '296 g', '148 g', '64 g'], answer: 2, explanation: 'm = n × M = 2 mol × 74 g/mol = 148 g。' },
    { content: '0.25 mol 氢氧化钙的质量是？', options: ['11 g', '37 g', '18.5 g', '9.25 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 74 g/mol = 18.5 g。' },
    { content: '计算：0.25 mol 氢氧化钙（Ca(OH)₂）的质量为？', options: ['11 g', '37 g', '18.5 g', '9.25 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 74 g/mol = 18.5 g。' },
    { content: '0.5 mol 氯化铁的质量是？', options: ['81.25 g', '162.5 g', '243.75 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 162.5 g/mol = 81.25 g。' },
    { content: '计算：0.5 mol 氯化铁（FeCl₃）的质量为？', options: ['81.25 g', '162.5 g', '243.75 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 162.5 g/mol = 81.25 g。' },
    { content: '1 mol 氯化铁的质量是？', options: ['162.5 g', '81.25 g', '44 g', '325 g'], answer: 0, explanation: 'm = n × M = 1 mol × 162.5 g/mol = 162.5 g。' },
    { content: '计算：1 mol 氯化铁（FeCl₃）的质量为？', options: ['162.5 g', '81.25 g', '44 g', '325 g'], answer: 0, explanation: 'm = n × M = 1 mol × 162.5 g/mol = 162.5 g。' },
    { content: '2 mol 氯化铁的质量是？', options: ['487.5 g', '650 g', '88 g', '325 g'], answer: 3, explanation: 'm = n × M = 2 mol × 162.5 g/mol = 325 g。' },
    { content: '计算：2 mol 氯化铁（FeCl₃）的质量为？', options: ['487.5 g', '650 g', '88 g', '325 g'], answer: 3, explanation: 'm = n × M = 2 mol × 162.5 g/mol = 325 g。' },
    { content: '0.5 mol 氯化亚铁的质量是？', options: ['63.5 g', '16 g', '31.75 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 127 g/mol = 63.5 g。' },
    { content: '计算：0.5 mol 氯化亚铁（FeCl₂）的质量为？', options: ['63.5 g', '16 g', '31.75 g', '22 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 127 g/mol = 63.5 g。' },
    { content: '1 mol 氯化亚铁的质量是？', options: ['254 g', '44 g', '32 g', '127 g'], answer: 3, explanation: 'm = n × M = 1 mol × 127 g/mol = 127 g。' },
    { content: '计算：1 mol 氯化亚铁（FeCl₂）的质量为？', options: ['254 g', '44 g', '32 g', '127 g'], answer: 3, explanation: 'm = n × M = 1 mol × 127 g/mol = 127 g。' },
    { content: '2 mol 氯化亚铁的质量是？', options: ['64 g', '127 g', '254 g', '88 g'], answer: 2, explanation: 'm = n × M = 2 mol × 127 g/mol = 254 g。' },
    { content: '计算：2 mol 氯化亚铁（FeCl₂）的质量为？', options: ['64 g', '127 g', '254 g', '88 g'], answer: 2, explanation: 'm = n × M = 2 mol × 127 g/mol = 254 g。' },
    { content: '0.25 mol 氯化亚铁的质量是？', options: ['15.875 g', '8 g', '31.75 g', '63.5 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 127 g/mol = 31.75 g。' },
    { content: '计算：0.25 mol 氯化亚铁（FeCl₂）的质量为？', options: ['15.875 g', '8 g', '31.75 g', '63.5 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 127 g/mol = 31.75 g。' },
    { content: '0.5 mol 硫酸亚铁的质量是？', options: ['76 g', '22 g', '152 g', '38 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 152 g/mol = 76 g。' },
    { content: '计算：0.5 mol 硫酸亚铁（FeSO₄）的质量为？', options: ['76 g', '22 g', '152 g', '38 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 152 g/mol = 76 g。' },
    { content: '1 mol 硫酸亚铁的质量是？', options: ['44 g', '304 g', '152 g', '76 g'], answer: 2, explanation: 'm = n × M = 1 mol × 152 g/mol = 152 g。' },
    { content: '计算：1 mol 硫酸亚铁（FeSO₄）的质量为？', options: ['44 g', '304 g', '152 g', '76 g'], answer: 2, explanation: 'm = n × M = 1 mol × 152 g/mol = 152 g。' },
    { content: '2 mol 硫酸亚铁的质量是？', options: ['456 g', '152 g', '88 g', '304 g'], answer: 3, explanation: 'm = n × M = 2 mol × 152 g/mol = 304 g。' },
    { content: '计算：2 mol 硫酸亚铁（FeSO₄）的质量为？', options: ['456 g', '152 g', '88 g', '304 g'], answer: 3, explanation: 'm = n × M = 2 mol × 152 g/mol = 304 g。' },
    { content: '0.25 mol 硫酸亚铁的质量是？', options: ['76 g', '38 g', '11 g', '19 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 152 g/mol = 38 g。' },
    { content: '计算：0.25 mol 硫酸亚铁（FeSO₄）的质量为？', options: ['76 g', '38 g', '11 g', '19 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 152 g/mol = 38 g。' },
    { content: '0.5 mol 氯化钾的质量是？', options: ['37.25 g', '111.75 g', '22 g', '16 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 74.5 g/mol = 37.25 g。' },
    { content: '计算：0.5 mol 氯化钾（KCl）的质量为？', options: ['37.25 g', '111.75 g', '22 g', '16 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 74.5 g/mol = 37.25 g。' },
    { content: '1 mol 氯化钾的质量是？', options: ['32 g', '74.5 g', '149 g', '44 g'], answer: 1, explanation: 'm = n × M = 1 mol × 74.5 g/mol = 74.5 g。' },
    { content: '计算：1 mol 氯化钾（KCl）的质量为？', options: ['32 g', '74.5 g', '149 g', '44 g'], answer: 1, explanation: 'm = n × M = 1 mol × 74.5 g/mol = 74.5 g。' },
    { content: '2 mol 氯化钾的质量是？', options: ['149 g', '64 g', '88 g', '74.5 g'], answer: 0, explanation: 'm = n × M = 2 mol × 74.5 g/mol = 149 g。' },
    { content: '计算：2 mol 氯化钾（KCl）的质量为？', options: ['149 g', '64 g', '88 g', '74.5 g'], answer: 0, explanation: 'm = n × M = 2 mol × 74.5 g/mol = 149 g。' },
    { content: '0.5 mol 硝酸钾的质量是？', options: ['22 g', '16 g', '50.5 g', '151.5 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 101 g/mol = 50.5 g。' },
    { content: '计算：0.5 mol 硝酸钾（KNO₃）的质量为？', options: ['22 g', '16 g', '50.5 g', '151.5 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 101 g/mol = 50.5 g。' },
    { content: '1 mol 硝酸钾的质量是？', options: ['202 g', '50.5 g', '101 g', '32 g'], answer: 2, explanation: 'm = n × M = 1 mol × 101 g/mol = 101 g。' },
    { content: '计算：1 mol 硝酸钾（KNO₃）的质量为？', options: ['202 g', '50.5 g', '101 g', '32 g'], answer: 2, explanation: 'm = n × M = 1 mol × 101 g/mol = 101 g。' },
    { content: '2 mol 硝酸钾的质量是？', options: ['88 g', '101 g', '202 g', '404 g'], answer: 2, explanation: 'm = n × M = 2 mol × 101 g/mol = 202 g。' },
    { content: '计算：2 mol 硝酸钾（KNO₃）的质量为？', options: ['88 g', '101 g', '202 g', '404 g'], answer: 2, explanation: 'm = n × M = 2 mol × 101 g/mol = 202 g。' },
    { content: '0.25 mol 硝酸钾的质量是？', options: ['8 g', '50.5 g', '25.25 g', '12.625 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 101 g/mol = 25.25 g。' },
    { content: '计算：0.25 mol 硝酸钾（KNO₃）的质量为？', options: ['8 g', '50.5 g', '25.25 g', '12.625 g'], answer: 2, explanation: 'm = n × M = 0.25 mol × 101 g/mol = 25.25 g。' },
    { content: '0.5 mol 氯化铵的质量是？', options: ['26.75 g', '13.375 g', '9 g', '16 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 53.5 g/mol = 26.75 g。' },
    { content: '计算：0.5 mol 氯化铵（NH₄Cl）的质量为？', options: ['26.75 g', '13.375 g', '9 g', '16 g'], answer: 0, explanation: 'm = n × M = 0.5 mol × 53.5 g/mol = 26.75 g。' },
    { content: '1 mol 氯化铵的质量是？', options: ['26.75 g', '107 g', '53.5 g', '18 g'], answer: 2, explanation: 'm = n × M = 1 mol × 53.5 g/mol = 53.5 g。' },
    { content: '计算：1 mol 氯化铵（NH₄Cl）的质量为？', options: ['26.75 g', '107 g', '53.5 g', '18 g'], answer: 2, explanation: 'm = n × M = 1 mol × 53.5 g/mol = 53.5 g。' },
    { content: '2 mol 氯化铵的质量是？', options: ['107 g', '64 g', '88 g', '36 g'], answer: 0, explanation: 'm = n × M = 2 mol × 53.5 g/mol = 107 g。' },
    { content: '计算：2 mol 氯化铵（NH₄Cl）的质量为？', options: ['107 g', '64 g', '88 g', '36 g'], answer: 0, explanation: 'm = n × M = 2 mol × 53.5 g/mol = 107 g。' },
    { content: '0.5 mol 硝酸铵的质量是？', options: ['120 g', '22 g', '40 g', '80 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 80 g/mol = 40 g。' },
    { content: '计算：0.5 mol 硝酸铵（NH₄NO₃）的质量为？', options: ['120 g', '22 g', '40 g', '80 g'], answer: 2, explanation: 'm = n × M = 0.5 mol × 80 g/mol = 40 g。' },
    { content: '1 mol 硝酸铵的质量是？', options: ['32 g', '160 g', '40 g', '80 g'], answer: 3, explanation: 'm = n × M = 1 mol × 80 g/mol = 80 g。' },
    { content: '计算：1 mol 硝酸铵（NH₄NO₃）的质量为？', options: ['32 g', '160 g', '40 g', '80 g'], answer: 3, explanation: 'm = n × M = 1 mol × 80 g/mol = 80 g。' },
    { content: '2 mol 硝酸铵的质量是？', options: ['80 g', '240 g', '160 g', '64 g'], answer: 2, explanation: 'm = n × M = 2 mol × 80 g/mol = 160 g。' },
    { content: '计算：2 mol 硝酸铵（NH₄NO₃）的质量为？', options: ['80 g', '240 g', '160 g', '64 g'], answer: 2, explanation: 'm = n × M = 2 mol × 80 g/mol = 160 g。' },
    { content: '0.25 mol 硝酸铵的质量是？', options: ['10 g', '20 g', '11 g', '40 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 80 g/mol = 20 g。' },
    { content: '计算：0.25 mol 硝酸铵（NH₄NO₃）的质量为？', options: ['10 g', '20 g', '11 g', '40 g'], answer: 1, explanation: 'm = n × M = 0.25 mol × 80 g/mol = 20 g。' },
    { content: '标准状况下，1 mol 氢气的体积约为？', options: ['33.6 L', '22.4 L', '11.2 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 氢气（H₂）占有的体积约是？', options: ['33.6 L', '22.4 L', '11.2 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 氢气的体积约为？', options: ['5.6 L', '11.2 L', '22.4 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 氢气（H₂）占有的体积约是？', options: ['5.6 L', '11.2 L', '22.4 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 氢气的体积约为？', options: ['44.8 L', '89.6 L', '11.2 L', '39.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 氢气（H₂）占有的体积约是？', options: ['44.8 L', '89.6 L', '11.2 L', '39.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 氢气的体积约为？', options: ['5.6 L', '16.8 L', '2.8 L', '11.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 氢气（H₂）占有的体积约是？', options: ['5.6 L', '16.8 L', '2.8 L', '11.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 氢气的物质的量约为？', options: ['1.5 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 氢气（H₂）的物质的量是？', options: ['1.5 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 氢气的物质的量约为？', options: ['0.5 mol', '0.25 mol', '0.75 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 氢气（H₂）的物质的量是？', options: ['0.5 mol', '0.25 mol', '0.75 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 氢气的物质的量约为？', options: ['2 mol', '4 mol', '1 mol', '2.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 氢气（H₂）的物质的量是？', options: ['2 mol', '4 mol', '1 mol', '2.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 氢气的物质的量约为？', options: ['0.25 mol', '0.5 mol', '0.75 mol', '0.125 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 氢气（H₂）的物质的量是？', options: ['0.25 mol', '0.5 mol', '0.75 mol', '0.125 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 氢气的物质的量约为？', options: ['0.1 mol', '0.15 mol', '0.05 mol', '0.2 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 氢气（H₂）的物质的量是？', options: ['0.1 mol', '0.15 mol', '0.05 mol', '0.2 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 氢气的物质的量约为？', options: ['1 mol', '3 mol', '1.5 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 氢气（H₂）的物质的量是？', options: ['1 mol', '3 mol', '1.5 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 氧气的体积约为？', options: ['11.2 L', '22.4 L', '16.8 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 氧气（O₂）占有的体积约是？', options: ['11.2 L', '22.4 L', '16.8 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 氧气的体积约为？', options: ['5.6 L', '22.4 L', '44.8 L', '11.2 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 氧气（O₂）占有的体积约是？', options: ['5.6 L', '22.4 L', '44.8 L', '11.2 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 氧气的体积约为？', options: ['11.2 L', '56 L', '44.8 L', '22.4 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 氧气（O₂）占有的体积约是？', options: ['11.2 L', '56 L', '44.8 L', '22.4 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 氧气的体积约为？', options: ['11.2 L', '2.8 L', '5.6 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 氧气（O₂）占有的体积约是？', options: ['11.2 L', '2.8 L', '5.6 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 氧气的物质的量约为？', options: ['2 mol', '0.5 mol', '1 mol', '1.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 氧气（O₂）的物质的量是？', options: ['2 mol', '0.5 mol', '1 mol', '1.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 氧气的物质的量约为？', options: ['0.5 mol', '0.75 mol', '0.25 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 氧气（O₂）的物质的量是？', options: ['0.5 mol', '0.75 mol', '0.25 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 氧气的物质的量约为？', options: ['1.5 mol', '2.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 氧气（O₂）的物质的量是？', options: ['1.5 mol', '2.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 氧气的物质的量约为？', options: ['0.25 mol', '0.5 mol', '0.125 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 氧气（O₂）的物质的量是？', options: ['0.25 mol', '0.5 mol', '0.125 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 氧气的物质的量约为？', options: ['0.2 mol', '0.15 mol', '0.1 mol', '0.05 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 氧气（O₂）的物质的量是？', options: ['0.2 mol', '0.15 mol', '0.1 mol', '0.05 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 氧气的物质的量约为？', options: ['1.5 mol', '3 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 氧气（O₂）的物质的量是？', options: ['1.5 mol', '3 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 氮气的体积约为？', options: ['22.4 L', '33.6 L', '44.8 L', '16.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 氮气（N₂）占有的体积约是？', options: ['22.4 L', '33.6 L', '44.8 L', '16.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 氮气的体积约为？', options: ['11.2 L', '22.4 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 氮气（N₂）占有的体积约是？', options: ['11.2 L', '22.4 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 氮气的体积约为？', options: ['44.8 L', '22.4 L', '11.2 L', '39.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 氮气（N₂）占有的体积约是？', options: ['44.8 L', '22.4 L', '11.2 L', '39.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 氮气的体积约为？', options: ['5.6 L', '11.2 L', '16.8 L', '2.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 氮气（N₂）占有的体积约是？', options: ['5.6 L', '11.2 L', '16.8 L', '2.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 氮气的物质的量约为？', options: ['2 mol', '0.5 mol', '1.5 mol', '1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 氮气（N₂）的物质的量是？', options: ['2 mol', '0.5 mol', '1.5 mol', '1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 氮气的物质的量约为？', options: ['0.75 mol', '0.5 mol', '0.25 mol', '1 mol'], answer: 1, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 氮气（N₂）的物质的量是？', options: ['0.75 mol', '0.5 mol', '0.25 mol', '1 mol'], answer: 1, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 氮气的物质的量约为？', options: ['2 mol', '1.5 mol', '1 mol', '4 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 氮气（N₂）的物质的量是？', options: ['2 mol', '1.5 mol', '1 mol', '4 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 氮气的物质的量约为？', options: ['0.25 mol', '0.75 mol', '0.125 mol', '0.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 氮气（N₂）的物质的量是？', options: ['0.25 mol', '0.75 mol', '0.125 mol', '0.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 氮气的物质的量约为？', options: ['0.05 mol', '0.2 mol', '0.1 mol', '0.15 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 氮气（N₂）的物质的量是？', options: ['0.05 mol', '0.2 mol', '0.1 mol', '0.15 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 氮气的物质的量约为？', options: ['3 mol', '1 mol', '2 mol', '1.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 氮气（N₂）的物质的量是？', options: ['3 mol', '1 mol', '2 mol', '1.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 二氧化碳的体积约为？', options: ['22.4 L', '33.6 L', '16.8 L', '11.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 二氧化碳（CO₂）占有的体积约是？', options: ['22.4 L', '33.6 L', '16.8 L', '11.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 二氧化碳的体积约为？', options: ['22.4 L', '5.6 L', '11.2 L', '44.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 二氧化碳（CO₂）占有的体积约是？', options: ['22.4 L', '5.6 L', '11.2 L', '44.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 二氧化碳的体积约为？', options: ['11.2 L', '22.4 L', '89.6 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 二氧化碳（CO₂）占有的体积约是？', options: ['11.2 L', '22.4 L', '89.6 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 二氧化碳的体积约为？', options: ['11.2 L', '16.8 L', '5.6 L', '2.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 二氧化碳（CO₂）占有的体积约是？', options: ['11.2 L', '16.8 L', '5.6 L', '2.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 二氧化碳的物质的量约为？', options: ['1.5 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 二氧化碳（CO₂）的物质的量是？', options: ['1.5 mol', '0.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 二氧化碳的物质的量约为？', options: ['1 mol', '0.25 mol', '0.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 二氧化碳（CO₂）的物质的量是？', options: ['1 mol', '0.25 mol', '0.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 二氧化碳的物质的量约为？', options: ['4 mol', '2.5 mol', '2 mol', '1.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 二氧化碳（CO₂）的物质的量是？', options: ['4 mol', '2.5 mol', '2 mol', '1.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 二氧化碳的物质的量约为？', options: ['0.75 mol', '0.25 mol', '0.5 mol', '0.125 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 二氧化碳（CO₂）的物质的量是？', options: ['0.75 mol', '0.25 mol', '0.5 mol', '0.125 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 二氧化碳的物质的量约为？', options: ['0.15 mol', '0.1 mol', '0.2 mol', '0.05 mol'], answer: 1, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 二氧化碳（CO₂）的物质的量是？', options: ['0.15 mol', '0.1 mol', '0.2 mol', '0.05 mol'], answer: 1, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 二氧化碳的物质的量约为？', options: ['1 mol', '2 mol', '1.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 二氧化碳（CO₂）的物质的量是？', options: ['1 mol', '2 mol', '1.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 一氧化碳的体积约为？', options: ['11.2 L', '22.4 L', '33.6 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 一氧化碳（CO）占有的体积约是？', options: ['11.2 L', '22.4 L', '33.6 L', '44.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 一氧化碳的体积约为？', options: ['44.8 L', '5.6 L', '11.2 L', '22.4 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 一氧化碳（CO）占有的体积约是？', options: ['44.8 L', '5.6 L', '11.2 L', '22.4 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 一氧化碳的体积约为？', options: ['89.6 L', '44.8 L', '22.4 L', '56 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 一氧化碳（CO）占有的体积约是？', options: ['89.6 L', '44.8 L', '22.4 L', '56 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 一氧化碳的体积约为？', options: ['5.6 L', '16.8 L', '2.8 L', '11.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 一氧化碳（CO）占有的体积约是？', options: ['5.6 L', '16.8 L', '2.8 L', '11.2 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 一氧化碳的物质的量约为？', options: ['2 mol', '1 mol', '1.5 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 一氧化碳（CO）的物质的量是？', options: ['2 mol', '1 mol', '1.5 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 一氧化碳的物质的量约为？', options: ['0.25 mol', '0.75 mol', '0.5 mol', '1 mol'], answer: 2, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 一氧化碳（CO）的物质的量是？', options: ['0.25 mol', '0.75 mol', '0.5 mol', '1 mol'], answer: 2, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 一氧化碳的物质的量约为？', options: ['2 mol', '1.5 mol', '2.5 mol', '4 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 一氧化碳（CO）的物质的量是？', options: ['2 mol', '1.5 mol', '2.5 mol', '4 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 一氧化碳的物质的量约为？', options: ['0.75 mol', '0.25 mol', '0.125 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 一氧化碳（CO）的物质的量是？', options: ['0.75 mol', '0.25 mol', '0.125 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 一氧化碳的物质的量约为？', options: ['0.15 mol', '0.2 mol', '0.1 mol', '0.05 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 一氧化碳（CO）的物质的量是？', options: ['0.15 mol', '0.2 mol', '0.1 mol', '0.05 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 一氧化碳的物质的量约为？', options: ['1.5 mol', '3 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 一氧化碳（CO）的物质的量是？', options: ['1.5 mol', '3 mol', '2 mol', '1 mol'], answer: 0, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 甲烷的体积约为？', options: ['33.6 L', '11.2 L', '22.4 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 甲烷（CH₄）占有的体积约是？', options: ['33.6 L', '11.2 L', '22.4 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 甲烷的体积约为？', options: ['44.8 L', '11.2 L', '22.4 L', '5.6 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 甲烷（CH₄）占有的体积约是？', options: ['44.8 L', '11.2 L', '22.4 L', '5.6 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 甲烷的体积约为？', options: ['56 L', '22.4 L', '89.6 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 甲烷（CH₄）占有的体积约是？', options: ['56 L', '22.4 L', '89.6 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 甲烷的体积约为？', options: ['5.6 L', '2.8 L', '11.2 L', '16.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 甲烷（CH₄）占有的体积约是？', options: ['5.6 L', '2.8 L', '11.2 L', '16.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 甲烷的物质的量约为？', options: ['0.5 mol', '1.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 甲烷（CH₄）的物质的量是？', options: ['0.5 mol', '1.5 mol', '1 mol', '2 mol'], answer: 2, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 甲烷的物质的量约为？', options: ['1 mol', '0.5 mol', '0.75 mol', '0.25 mol'], answer: 1, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 甲烷（CH₄）的物质的量是？', options: ['1 mol', '0.5 mol', '0.75 mol', '0.25 mol'], answer: 1, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 甲烷的物质的量约为？', options: ['1 mol', '1.5 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 甲烷（CH₄）的物质的量是？', options: ['1 mol', '1.5 mol', '2 mol', '4 mol'], answer: 2, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 甲烷的物质的量约为？', options: ['0.25 mol', '0.125 mol', '0.75 mol', '0.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 甲烷（CH₄）的物质的量是？', options: ['0.25 mol', '0.125 mol', '0.75 mol', '0.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 甲烷的物质的量约为？', options: ['0.2 mol', '0.05 mol', '0.15 mol', '0.1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 甲烷（CH₄）的物质的量是？', options: ['0.2 mol', '0.05 mol', '0.15 mol', '0.1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 甲烷的物质的量约为？', options: ['1 mol', '0.75 mol', '2 mol', '1.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 甲烷（CH₄）的物质的量是？', options: ['1 mol', '0.75 mol', '2 mol', '1.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 氨气的体积约为？', options: ['44.8 L', '33.6 L', '11.2 L', '22.4 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 氨气（NH₃）占有的体积约是？', options: ['44.8 L', '33.6 L', '11.2 L', '22.4 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 氨气的体积约为？', options: ['11.2 L', '22.4 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 氨气（NH₃）占有的体积约是？', options: ['11.2 L', '22.4 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 氨气的体积约为？', options: ['22.4 L', '39.2 L', '56 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 氨气（NH₃）占有的体积约是？', options: ['22.4 L', '39.2 L', '56 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 氨气的体积约为？', options: ['2.8 L', '11.2 L', '5.6 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 氨气（NH₃）占有的体积约是？', options: ['2.8 L', '11.2 L', '5.6 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 氨气的物质的量约为？', options: ['0.5 mol', '1 mol', '1.5 mol', '2 mol'], answer: 1, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 氨气（NH₃）的物质的量是？', options: ['0.5 mol', '1 mol', '1.5 mol', '2 mol'], answer: 1, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 氨气的物质的量约为？', options: ['0.25 mol', '1 mol', '0.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 氨气（NH₃）的物质的量是？', options: ['0.25 mol', '1 mol', '0.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 氨气的物质的量约为？', options: ['2 mol', '1 mol', '4 mol', '2.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 氨气（NH₃）的物质的量是？', options: ['2 mol', '1 mol', '4 mol', '2.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 氨气的物质的量约为？', options: ['0.125 mol', '0.25 mol', '0.75 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 氨气（NH₃）的物质的量是？', options: ['0.125 mol', '0.25 mol', '0.75 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 氨气的物质的量约为？', options: ['0.1 mol', '0.05 mol', '0.2 mol', '0.15 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 氨气（NH₃）的物质的量是？', options: ['0.1 mol', '0.05 mol', '0.2 mol', '0.15 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 氨气的物质的量约为？', options: ['2 mol', '1 mol', '1.5 mol', '3 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 氨气（NH₃）的物质的量是？', options: ['2 mol', '1 mol', '1.5 mol', '3 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 二氧化硫的体积约为？', options: ['44.8 L', '11.2 L', '16.8 L', '22.4 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 二氧化硫（SO₂）占有的体积约是？', options: ['44.8 L', '11.2 L', '16.8 L', '22.4 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 二氧化硫的体积约为？', options: ['11.2 L', '22.4 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 二氧化硫（SO₂）占有的体积约是？', options: ['11.2 L', '22.4 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 二氧化硫的体积约为？', options: ['39.2 L', '89.6 L', '56 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 二氧化硫（SO₂）占有的体积约是？', options: ['39.2 L', '89.6 L', '56 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 二氧化硫的体积约为？', options: ['16.8 L', '11.2 L', '2.8 L', '5.6 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 二氧化硫（SO₂）占有的体积约是？', options: ['16.8 L', '11.2 L', '2.8 L', '5.6 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 二氧化硫的物质的量约为？', options: ['1 mol', '0.5 mol', '2 mol', '1.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 二氧化硫（SO₂）的物质的量是？', options: ['1 mol', '0.5 mol', '2 mol', '1.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 二氧化硫的物质的量约为？', options: ['0.5 mol', '1 mol', '0.25 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 二氧化硫（SO₂）的物质的量是？', options: ['0.5 mol', '1 mol', '0.25 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 二氧化硫的物质的量约为？', options: ['1 mol', '4 mol', '2.5 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 二氧化硫（SO₂）的物质的量是？', options: ['1 mol', '4 mol', '2.5 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 二氧化硫的物质的量约为？', options: ['0.75 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 二氧化硫（SO₂）的物质的量是？', options: ['0.75 mol', '0.125 mol', '0.25 mol', '0.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 二氧化硫的物质的量约为？', options: ['0.1 mol', '0.05 mol', '0.2 mol', '0.15 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 二氧化硫（SO₂）的物质的量是？', options: ['0.1 mol', '0.05 mol', '0.2 mol', '0.15 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 二氧化硫的物质的量约为？', options: ['1 mol', '2 mol', '0.75 mol', '1.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 二氧化硫（SO₂）的物质的量是？', options: ['1 mol', '2 mol', '0.75 mol', '1.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 氯化氢的体积约为？', options: ['11.2 L', '44.8 L', '22.4 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 氯化氢（HCl）占有的体积约是？', options: ['11.2 L', '44.8 L', '22.4 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 氯化氢的体积约为？', options: ['44.8 L', '5.6 L', '22.4 L', '11.2 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 氯化氢（HCl）占有的体积约是？', options: ['44.8 L', '5.6 L', '22.4 L', '11.2 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 氯化氢的体积约为？', options: ['11.2 L', '56 L', '39.2 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 氯化氢（HCl）占有的体积约是？', options: ['11.2 L', '56 L', '39.2 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 氯化氢的体积约为？', options: ['16.8 L', '5.6 L', '2.8 L', '11.2 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 氯化氢（HCl）占有的体积约是？', options: ['16.8 L', '5.6 L', '2.8 L', '11.2 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 氯化氢的物质的量约为？', options: ['1 mol', '0.5 mol', '1.5 mol', '2 mol'], answer: 0, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 氯化氢（HCl）的物质的量是？', options: ['1 mol', '0.5 mol', '1.5 mol', '2 mol'], answer: 0, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 氯化氢的物质的量约为？', options: ['0.5 mol', '0.25 mol', '1 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 氯化氢（HCl）的物质的量是？', options: ['0.5 mol', '0.25 mol', '1 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 氯化氢的物质的量约为？', options: ['1 mol', '4 mol', '2.5 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 氯化氢（HCl）的物质的量是？', options: ['1 mol', '4 mol', '2.5 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 氯化氢的物质的量约为？', options: ['0.75 mol', '0.25 mol', '0.125 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 氯化氢（HCl）的物质的量是？', options: ['0.75 mol', '0.25 mol', '0.125 mol', '0.5 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 氯化氢的物质的量约为？', options: ['0.15 mol', '0.2 mol', '0.1 mol', '0.05 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 氯化氢（HCl）的物质的量是？', options: ['0.15 mol', '0.2 mol', '0.1 mol', '0.05 mol'], answer: 2, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 氯化氢的物质的量约为？', options: ['3 mol', '0.75 mol', '1.5 mol', '1 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 氯化氢（HCl）的物质的量是？', options: ['3 mol', '0.75 mol', '1.5 mol', '1 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 氯气的体积约为？', options: ['22.4 L', '16.8 L', '11.2 L', '33.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 氯气（Cl₂）占有的体积约是？', options: ['22.4 L', '16.8 L', '11.2 L', '33.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 氯气的体积约为？', options: ['22.4 L', '11.2 L', '44.8 L', '5.6 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 氯气（Cl₂）占有的体积约是？', options: ['22.4 L', '11.2 L', '44.8 L', '5.6 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 氯气的体积约为？', options: ['89.6 L', '11.2 L', '56 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 氯气（Cl₂）占有的体积约是？', options: ['89.6 L', '11.2 L', '56 L', '44.8 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 氯气的体积约为？', options: ['16.8 L', '5.6 L', '11.2 L', '2.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 氯气（Cl₂）占有的体积约是？', options: ['16.8 L', '5.6 L', '11.2 L', '2.8 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 氯气的物质的量约为？', options: ['1 mol', '1.5 mol', '2 mol', '0.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 氯气（Cl₂）的物质的量是？', options: ['1 mol', '1.5 mol', '2 mol', '0.5 mol'], answer: 0, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 氯气的物质的量约为？', options: ['0.25 mol', '0.75 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 氯气（Cl₂）的物质的量是？', options: ['0.25 mol', '0.75 mol', '1 mol', '0.5 mol'], answer: 3, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 氯气的物质的量约为？', options: ['2.5 mol', '1.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 氯气（Cl₂）的物质的量是？', options: ['2.5 mol', '1.5 mol', '4 mol', '2 mol'], answer: 3, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 氯气的物质的量约为？', options: ['0.5 mol', '0.25 mol', '0.125 mol', '0.75 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 氯气（Cl₂）的物质的量是？', options: ['0.5 mol', '0.25 mol', '0.125 mol', '0.75 mol'], answer: 1, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 氯气的物质的量约为？', options: ['0.05 mol', '0.1 mol', '0.15 mol', '0.2 mol'], answer: 1, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 氯气（Cl₂）的物质的量是？', options: ['0.05 mol', '0.1 mol', '0.15 mol', '0.2 mol'], answer: 1, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 氯气的物质的量约为？', options: ['0.75 mol', '2 mol', '1.5 mol', '3 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 氯气（Cl₂）的物质的量是？', options: ['0.75 mol', '2 mol', '1.5 mol', '3 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 一氧化氮的体积约为？', options: ['11.2 L', '16.8 L', '22.4 L', '44.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 一氧化氮（NO）占有的体积约是？', options: ['11.2 L', '16.8 L', '22.4 L', '44.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 一氧化氮的体积约为？', options: ['11.2 L', '5.6 L', '22.4 L', '44.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 一氧化氮（NO）占有的体积约是？', options: ['11.2 L', '5.6 L', '22.4 L', '44.8 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 一氧化氮的体积约为？', options: ['56 L', '44.8 L', '22.4 L', '11.2 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 一氧化氮（NO）占有的体积约是？', options: ['56 L', '44.8 L', '22.4 L', '11.2 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 一氧化氮的体积约为？', options: ['2.8 L', '16.8 L', '11.2 L', '5.6 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 一氧化氮（NO）占有的体积约是？', options: ['2.8 L', '16.8 L', '11.2 L', '5.6 L'], answer: 3, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 一氧化氮的物质的量约为？', options: ['0.5 mol', '1 mol', '1.5 mol', '2 mol'], answer: 1, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 一氧化氮（NO）的物质的量是？', options: ['0.5 mol', '1 mol', '1.5 mol', '2 mol'], answer: 1, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 一氧化氮的物质的量约为？', options: ['0.5 mol', '0.25 mol', '1 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 一氧化氮（NO）的物质的量是？', options: ['0.5 mol', '0.25 mol', '1 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 一氧化氮的物质的量约为？', options: ['4 mol', '2.5 mol', '2 mol', '1.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 一氧化氮（NO）的物质的量是？', options: ['4 mol', '2.5 mol', '2 mol', '1.5 mol'], answer: 2, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 一氧化氮的物质的量约为？', options: ['0.125 mol', '0.5 mol', '0.75 mol', '0.25 mol'], answer: 3, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 一氧化氮（NO）的物质的量是？', options: ['0.125 mol', '0.5 mol', '0.75 mol', '0.25 mol'], answer: 3, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 一氧化氮的物质的量约为？', options: ['0.2 mol', '0.15 mol', '0.05 mol', '0.1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 一氧化氮（NO）的物质的量是？', options: ['0.2 mol', '0.15 mol', '0.05 mol', '0.1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 一氧化氮的物质的量约为？', options: ['3 mol', '1 mol', '1.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 一氧化氮（NO）的物质的量是？', options: ['3 mol', '1 mol', '1.5 mol', '0.75 mol'], answer: 2, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标准状况下，1 mol 二氧化氮的体积约为？', options: ['22.4 L', '16.8 L', '44.8 L', '33.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标况下 1 mol 二氧化氮（NO₂）占有的体积约是？', options: ['22.4 L', '16.8 L', '44.8 L', '33.6 L'], answer: 0, explanation: 'V = n × 22.4 L/mol = 1 × 22.4 = 22.4 L（标准状况）。' },
    { content: '标准状况下，0.5 mol 二氧化氮的体积约为？', options: ['22.4 L', '11.2 L', '44.8 L', '5.6 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标况下 0.5 mol 二氧化氮（NO₂）占有的体积约是？', options: ['22.4 L', '11.2 L', '44.8 L', '5.6 L'], answer: 1, explanation: 'V = n × 22.4 L/mol = 0.5 × 22.4 = 11.2 L（标准状况）。' },
    { content: '标准状况下，2 mol 二氧化氮的体积约为？', options: ['56 L', '39.2 L', '44.8 L', '11.2 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标况下 2 mol 二氧化氮（NO₂）占有的体积约是？', options: ['56 L', '39.2 L', '44.8 L', '11.2 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 2 × 22.4 = 44.8 L（标准状况）。' },
    { content: '标准状况下，0.25 mol 二氧化氮的体积约为？', options: ['2.8 L', '11.2 L', '5.6 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标况下 0.25 mol 二氧化氮（NO₂）占有的体积约是？', options: ['2.8 L', '11.2 L', '5.6 L', '16.8 L'], answer: 2, explanation: 'V = n × 22.4 L/mol = 0.25 × 22.4 = 5.6 L（标准状况）。' },
    { content: '标准状况下，22.4 L 二氧化氮的物质的量约为？', options: ['1.5 mol', '2 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标况下 22.4 L 二氧化氮（NO₂）的物质的量是？', options: ['1.5 mol', '2 mol', '0.5 mol', '1 mol'], answer: 3, explanation: 'n = V ÷ V_m = 22.4 L ÷ 22.4 L/mol = 1 mol。' },
    { content: '标准状况下，11.2 L 二氧化氮的物质的量约为？', options: ['0.5 mol', '1 mol', '0.25 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标况下 11.2 L 二氧化氮（NO₂）的物质的量是？', options: ['0.5 mol', '1 mol', '0.25 mol', '0.75 mol'], answer: 0, explanation: 'n = V ÷ V_m = 11.2 L ÷ 22.4 L/mol = 0.5 mol。' },
    { content: '标准状况下，44.8 L 二氧化氮的物质的量约为？', options: ['2.5 mol', '2 mol', '1.5 mol', '4 mol'], answer: 1, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标况下 44.8 L 二氧化氮（NO₂）的物质的量是？', options: ['2.5 mol', '2 mol', '1.5 mol', '4 mol'], answer: 1, explanation: 'n = V ÷ V_m = 44.8 L ÷ 22.4 L/mol = 2 mol。' },
    { content: '标准状况下，5.6 L 二氧化氮的物质的量约为？', options: ['0.5 mol', '0.75 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标况下 5.6 L 二氧化氮（NO₂）的物质的量是？', options: ['0.5 mol', '0.75 mol', '0.25 mol', '0.125 mol'], answer: 2, explanation: 'n = V ÷ V_m = 5.6 L ÷ 22.4 L/mol = 0.25 mol。' },
    { content: '标准状况下，2.24 L 二氧化氮的物质的量约为？', options: ['0.1 mol', '0.15 mol', '0.2 mol', '0.05 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标况下 2.24 L 二氧化氮（NO₂）的物质的量是？', options: ['0.1 mol', '0.15 mol', '0.2 mol', '0.05 mol'], answer: 0, explanation: 'n = V ÷ V_m = 2.24 L ÷ 22.4 L/mol = 0.1 mol。' },
    { content: '标准状况下，33.6 L 二氧化氮的物质的量约为？', options: ['1 mol', '1.5 mol', '3 mol', '0.75 mol'], answer: 1, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '标况下 33.6 L 二氧化氮（NO₂）的物质的量是？', options: ['1 mol', '1.5 mol', '3 mol', '0.75 mol'], answer: 1, explanation: 'n = V ÷ V_m = 33.6 L ÷ 22.4 L/mol = 1.5 mol。' },
    { content: '把 0.2 mol 氯化钠溶解于水，配成 500 mL 溶液，其物质的量浓度是？', options: ['0.4 mol/L', '0.5 mol/L', '0.1 mol/L', '0.8 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.2 mol ÷ 0.5 L = 0.4 mol/L（注意 mL 换算成 L）。' },
    { content: '0.2 mol NaCl 溶于水配成 500 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.4 mol/L', '0.5 mol/L', '0.1 mol/L', '0.8 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.2 mol ÷ 0.5 L = 0.4 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.5 mol 氯化钠溶解于水，配成 250 mL 溶液，其物质的量浓度是？', options: ['2 mol/L', '12.5 mol/L', '0.5 mol/L', '2.1 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.5 mol ÷ 0.25 L = 2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.5 mol NaCl 溶于水配成 250 mL 溶液，所得溶液的物质的量浓度为？', options: ['2 mol/L', '12.5 mol/L', '0.5 mol/L', '2.1 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.5 mol ÷ 0.25 L = 2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.1 mol 氯化钠溶解于水，配成 100 mL 溶液，其物质的量浓度是？', options: ['1.5 mol/L', '2 mol/L', '1 mol/L', '0.5 mol/L'], answer: 2, explanation: 'c = n ÷ V = 0.1 mol ÷ 0.1 L = 1 mol/L（注意 mL 换算成 L）。' },
    { content: '0.1 mol NaCl 溶于水配成 100 mL 溶液，所得溶液的物质的量浓度为？', options: ['1.5 mol/L', '2 mol/L', '1 mol/L', '0.5 mol/L'], answer: 2, explanation: 'c = n ÷ V = 0.1 mol ÷ 0.1 L = 1 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.25 mol 氯化钠溶解于水，配成 500 mL 溶液，其物质的量浓度是？', options: ['0.25 mol/L', '0.75 mol/L', '0.6 mol/L', '0.5 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.25 mol ÷ 0.5 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '0.25 mol NaCl 溶于水配成 500 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.25 mol/L', '0.75 mol/L', '0.6 mol/L', '0.5 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.25 mol ÷ 0.5 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '把 1 mol 氯化钠溶解于水，配成 500 mL 溶液，其物质的量浓度是？', options: ['0.5 mol/L', '2 mol/L', '1 mol/L', '3 mol/L'], answer: 1, explanation: 'c = n ÷ V = 1 mol ÷ 0.5 L = 2 mol/L（注意 mL 换算成 L）。' },
    { content: '1 mol NaCl 溶于水配成 500 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.5 mol/L', '2 mol/L', '1 mol/L', '3 mol/L'], answer: 1, explanation: 'c = n ÷ V = 1 mol ÷ 0.5 L = 2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.02 mol 氯化钠溶解于水，配成 200 mL 溶液，其物质的量浓度是？', options: ['0.4 mol/L', '0.05 mol/L', '0.15 mol/L', '0.1 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.02 mol ÷ 0.2 L = 0.1 mol/L（注意 mL 换算成 L）。' },
    { content: '0.02 mol NaCl 溶于水配成 200 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.4 mol/L', '0.05 mol/L', '0.15 mol/L', '0.1 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.02 mol ÷ 0.2 L = 0.1 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.05 mol 氯化钠溶解于水，配成 250 mL 溶液，其物质的量浓度是？', options: ['0.4 mol/L', '0.2 mol/L', '1.25 mol/L', '0.1 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.05 mol ÷ 0.25 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.05 mol NaCl 溶于水配成 250 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.4 mol/L', '0.2 mol/L', '1.25 mol/L', '0.1 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.05 mol ÷ 0.25 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.3 mol 氯化钠溶解于水，配成 300 mL 溶液，其物质的量浓度是？', options: ['1.1 mol/L', '1 mol/L', '0.25 mol/L', '2 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.3 mol ÷ 0.3 L = 1 mol/L（注意 mL 换算成 L）。' },
    { content: '0.3 mol NaCl 溶于水配成 300 mL 溶液，所得溶液的物质的量浓度为？', options: ['1.1 mol/L', '1 mol/L', '0.25 mol/L', '2 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.3 mol ÷ 0.3 L = 1 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.4 mol 氯化钠溶解于水，配成 2000 mL 溶液，其物质的量浓度是？', options: ['0.3 mol/L', '0.2 mol/L', '0.05 mol/L', '0.4 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.4 mol ÷ 2 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.4 mol NaCl 溶于水配成 2000 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.3 mol/L', '0.2 mol/L', '0.05 mol/L', '0.4 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.4 mol ÷ 2 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.15 mol 氯化钠溶解于水，配成 300 mL 溶液，其物质的量浓度是？', options: ['0.6 mol/L', '0.5 mol/L', '0.75 mol/L', '1 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.15 mol ÷ 0.3 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '0.15 mol NaCl 溶于水配成 300 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.6 mol/L', '0.5 mol/L', '0.75 mol/L', '1 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.15 mol ÷ 0.3 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '把 2 mol 氯化钠溶解于水，配成 4000 mL 溶液，其物质的量浓度是？', options: ['0.5 mol/L', '0.75 mol/L', '0.6 mol/L', '0.25 mol/L'], answer: 0, explanation: 'c = n ÷ V = 2 mol ÷ 4 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '2 mol NaCl 溶于水配成 4000 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.5 mol/L', '0.75 mol/L', '0.6 mol/L', '0.25 mol/L'], answer: 0, explanation: 'c = n ÷ V = 2 mol ÷ 4 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.02 mol 氯化钠溶解于水，配成 100 mL 溶液，其物质的量浓度是？', options: ['0.3 mol/L', '0.2 mol/L', '0.1 mol/L', '0.4 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.02 mol ÷ 0.1 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.02 mol NaCl 溶于水配成 100 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.3 mol/L', '0.2 mol/L', '0.1 mol/L', '0.4 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.02 mol ÷ 0.1 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.04 mol 氯化钠溶解于水，配成 200 mL 溶液，其物质的量浓度是？', options: ['0.1 mol/L', '0.2 mol/L', '0.8 mol/L', '0.4 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.04 mol ÷ 0.2 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.04 mol NaCl 溶于水配成 200 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.1 mol/L', '0.2 mol/L', '0.8 mol/L', '0.4 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.04 mol ÷ 0.2 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.6 mol 氯化钠溶解于水，配成 300 mL 溶液，其物质的量浓度是？', options: ['2 mol/L', '1 mol/L', '4 mol/L', '2.1 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.6 mol ÷ 0.3 L = 2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.6 mol NaCl 溶于水配成 300 mL 溶液，所得溶液的物质的量浓度为？', options: ['2 mol/L', '1 mol/L', '4 mol/L', '2.1 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.6 mol ÷ 0.3 L = 2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.08 mol 氯化钠溶解于水，配成 400 mL 溶液，其物质的量浓度是？', options: ['0.2 mol/L', '0.1 mol/L', '0.05 mol/L', '0.3 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.08 mol ÷ 0.4 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '0.08 mol NaCl 溶于水配成 400 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.2 mol/L', '0.1 mol/L', '0.05 mol/L', '0.3 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.08 mol ÷ 0.4 L = 0.2 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.1 mol 氯化钠溶解于水，配成 1000 mL 溶液，其物质的量浓度是？', options: ['0.05 mol/L', '0.2 mol/L', '0.1 mol/L', '0.025 mol/L'], answer: 2, explanation: 'c = n ÷ V = 0.1 mol ÷ 1 L = 0.1 mol/L（注意 mL 换算成 L）。' },
    { content: '0.1 mol NaCl 溶于水配成 1000 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.05 mol/L', '0.2 mol/L', '0.1 mol/L', '0.025 mol/L'], answer: 2, explanation: 'c = n ÷ V = 0.1 mol ÷ 1 L = 0.1 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.5 mol 氯化钠溶解于水，配成 1000 mL 溶液，其物质的量浓度是？', options: ['1 mol/L', '0.25 mol/L', '0.125 mol/L', '0.5 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.5 mol ÷ 1 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '0.5 mol NaCl 溶于水配成 1000 mL 溶液，所得溶液的物质的量浓度为？', options: ['1 mol/L', '0.25 mol/L', '0.125 mol/L', '0.5 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.5 mol ÷ 1 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '把 1.5 mol 氯化钠溶解于水，配成 500 mL 溶液，其物质的量浓度是？', options: ['3 mol/L', '3.1 mol/L', '0.75 mol/L', '4.5 mol/L'], answer: 0, explanation: 'c = n ÷ V = 1.5 mol ÷ 0.5 L = 3 mol/L（注意 mL 换算成 L）。' },
    { content: '1.5 mol NaCl 溶于水配成 500 mL 溶液，所得溶液的物质的量浓度为？', options: ['3 mol/L', '3.1 mol/L', '0.75 mol/L', '4.5 mol/L'], answer: 0, explanation: 'c = n ÷ V = 1.5 mol ÷ 0.5 L = 3 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.02 mol 氯化钠溶解于水，配成 50 mL 溶液，其物质的量浓度是？', options: ['0.2 mol/L', '0.6 mol/L', '0.4 mol/L', '0.5 mol/L'], answer: 2, explanation: 'c = n ÷ V = 0.02 mol ÷ 0.05 L = 0.4 mol/L（注意 mL 换算成 L）。' },
    { content: '0.02 mol NaCl 溶于水配成 50 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.2 mol/L', '0.6 mol/L', '0.4 mol/L', '0.5 mol/L'], answer: 2, explanation: 'c = n ÷ V = 0.02 mol ÷ 0.05 L = 0.4 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.3 mol 氯化钠溶解于水，配成 500 mL 溶液，其物质的量浓度是？', options: ['0.15 mol/L', '0.7 mol/L', '1.2 mol/L', '0.6 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.3 mol ÷ 0.5 L = 0.6 mol/L（注意 mL 换算成 L）。' },
    { content: '0.3 mol NaCl 溶于水配成 500 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.15 mol/L', '0.7 mol/L', '1.2 mol/L', '0.6 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.3 mol ÷ 0.5 L = 0.6 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.1 mol 氯化钠溶解于水，配成 200 mL 溶液，其物质的量浓度是？', options: ['1 mol/L', '0.75 mol/L', '2 mol/L', '0.5 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.1 mol ÷ 0.2 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '0.1 mol NaCl 溶于水配成 200 mL 溶液，所得溶液的物质的量浓度为？', options: ['1 mol/L', '0.75 mol/L', '2 mol/L', '0.5 mol/L'], answer: 3, explanation: 'c = n ÷ V = 0.1 mol ÷ 0.2 L = 0.5 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.25 mol 氯化钠溶解于水，配成 1000 mL 溶液，其物质的量浓度是？', options: ['0.25 mol/L', '0.5 mol/L', '0.375 mol/L', '0.35 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.25 mol ÷ 1 L = 0.25 mol/L（注意 mL 换算成 L）。' },
    { content: '0.25 mol NaCl 溶于水配成 1000 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.25 mol/L', '0.5 mol/L', '0.375 mol/L', '0.35 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.25 mol ÷ 1 L = 0.25 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.4 mol 氯化钠溶解于水，配成 500 mL 溶液，其物质的量浓度是？', options: ['0.4 mol/L', '0.8 mol/L', '0.9 mol/L', '1.6 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.4 mol ÷ 0.5 L = 0.8 mol/L（注意 mL 换算成 L）。' },
    { content: '0.4 mol NaCl 溶于水配成 500 mL 溶液，所得溶液的物质的量浓度为？', options: ['0.4 mol/L', '0.8 mol/L', '0.9 mol/L', '1.6 mol/L'], answer: 1, explanation: 'c = n ÷ V = 0.4 mol ÷ 0.5 L = 0.8 mol/L（注意 mL 换算成 L）。' },
    { content: '把 0.05 mol 氯化钠溶解于水，配成 50 mL 溶液，其物质的量浓度是？', options: ['1 mol/L', '1.5 mol/L', '0.5 mol/L', '2 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.05 mol ÷ 0.05 L = 1 mol/L（注意 mL 换算成 L）。' },
    { content: '0.05 mol NaCl 溶于水配成 50 mL 溶液，所得溶液的物质的量浓度为？', options: ['1 mol/L', '1.5 mol/L', '0.5 mol/L', '2 mol/L'], answer: 0, explanation: 'c = n ÷ V = 0.05 mol ÷ 0.05 L = 1 mol/L（注意 mL 换算成 L）。' },
    { content: '阿伏伽德罗常数的单位是？', options: ['mol', 'g/mol', '/mol（每摩尔）', 'L/mol'], answer: 2, explanation: 'N_A 表示 1 mol 粒子的个数，单位为 mol⁻¹（每摩尔）。' },
    { content: '气体摩尔体积的适用对象是？', options: ['任意温度压强下的固体', '只限纯净的气体单质', '标准状况下的液体', '标准状况下的任何气体（包括混合气体）'], answer: 3, explanation: '22.4 L/mol 只受温度、压强影响，与气体种类无关，混合气体同样适用。' },
    { content: '「0.5 mol/L 的 NaCl 溶液」表示？', options: ['每升溶液中含 0.5 mol NaCl（溶质）', '每毫升溶液含 0.5 mol NaCl', '每升溶液含 0.5 g NaCl', '每升水中溶解 0.5 mol NaCl'], answer: 0, explanation: '物质的量浓度 c = n/V，V 指溶液体积而不是溶剂体积。' },
    { content: '使用「摩尔」表示物质的量时必须？', options: ['必须标明质量', '不需要任何说明', '指明具体的粒子（原子、分子、离子或其特定组合）', '必须标明体积'], answer: 2, explanation: '如「1 mol 氧」说法不严谨，应指明是 1 mol 氧原子还是氧分子。' },
    { content: '物质的量在化学中的作用是？', options: ['表示物质的密度', '只用于表示固体多少', '把微观粒子数目与宏观质量、体积联系起来', '只用于表示气体多少'], answer: 2, explanation: '物质的量是联系微观粒子与宏观可称量物质的桥梁。' },
    { content: '同温同压下，气体体积之比等于？', options: ['质量之比', '分子数（物质的量）之比', '相对分子质量之比', '密度之比'], answer: 1, explanation: '阿伏伽德罗定律的推论：同温同压下 V₁/V₂ = n₁/n₂。' },
  ],
  'mole_beach:3': [
    { content: '某溶液溶质物质的量浓度为 2 mol/L，取 50 mL 其中含溶质的物质的量为？', options: ['0.01 mol', '0.05 mol', '0.1 mol', '1 mol'], answer: 2, explanation: 'n = cV = 2×0.050 = 0.1 mol。' },
    { content: '将 1 mol 溶质配成 500 mL 溶液，其物质的量浓度为？', options: ['0.5 mol/L', '1 mol/L', '2 mol/L', '5 mol/L'], answer: 2, explanation: 'c = n/V = 1/0.5 = 2 mol/L；注意体积指溶液体积而非溶剂体积。' },
    { content: '从 1 L 2 mol/L 的 NaCl 溶液中取出 100 mL，取出部分的浓度是？', options: ['0.2 mol/L', '0.5 mol/L', '2 mol/L', '20 mol/L'], answer: 2, explanation: '溶液均一稳定，取出任意体积浓度不变，仍为 2 mol/L。' },
    { content: '等物质的量的 CO 和 CO₂ 中，氧原子个数之比为？', options: ['1:1', '1:2', '2:1', '3:2'], answer: 1, explanation: '设各 1 mol，CO 含 1 mol O 原子，CO₂ 含 2 mol O 原子，比为 1:2。' },
    { content: '标准状况下 22.4 L 氮气所含分子数约为？', options: ['3.01×10²³', '6.02×10²³', '1.204×10²⁴', '2.24×10²³'], answer: 1, explanation: '22.4 L 为 1 mol，分子数约 6.02×10²³。' },
    { content: '电解水 2H2O → 2H2↑ + O2↑，36 g 水完全电解生成氢气？', options: ['4 g', '32 g', '36 g', '2 g'], answer: 0, explanation: '36 g 水 = 2 mol，生成 2 mol H2 = 4 g。' },
    { content: '0.5 mol H2SO4 中含氢原子？', options: ['1 mol', '0.5 mol', '2 mol', '0.25 mol'], answer: 0, explanation: '每个 H2SO4 含 2 个 H，0.5 mol × 2 = 1 mol H。' },
    { content: '相同质量的镁和铝与足量酸反应，产生氢气更多的是？', options: ['铝', '镁', '一样多', '无法判断'], answer: 0, explanation: '每 g 铝产氢量高于镁（Al: 1/9 mol/g，Mg: 1/12 mol/g），铝更多。' },
    { content: '设 NA 为阿伏加德罗常数，下列正确的是？', options: ['1 mol CO2 含 NA 个碳原子', '1 mol 氢含 NA 个氢原子', 'NA 个氧分子质量为 16 g', '1 mol 水含 NA 个原子'], answer: 0, explanation: '1 mol CO2 含 1 mol C 即 NA 个碳原子；其余表述混淆分子/原子概念。' },
    { content: '配制 500 mL 1 mol/L NaCl 溶液需 NaCl？', options: ['29.25 g', '58.5 g', '5.85 g', '292.5 g'], answer: 0, explanation: 'n = 0.5 L × 1 mol/L = 0.5 mol，m = 0.5 × 58.5 = 29.25 g。' },
    { content: '同温同压下，相同体积的任何气体含有相同的？', options: ['分子数', '原子数', '质量', '密度'], answer: 0, explanation: '阿伏加德罗定律：同温同压下相同体积气体含相同分子数。' },
    { content: '标准状况下，16 g CH₄ 所占的体积约为？', options: ['22.4 L', '11.2 L', '44.8 L', '5.6 L'], answer: 0, explanation: 'M(CH₄) = 16 g/mol，16 g 即 1 mol，标况下约 22.4 L。' },
    { content: '等质量的 O₂ 和 O₃ 中，所含氧原子个数之比为？', options: ['1:1', '3:2', '2:3', '1:2'], answer: 0, explanation: '两者都只由氧元素组成，等质量即含等质量氧原子，氧原子个数必然 1:1。' },
    { content: '将 100 mL 1 mol/L 的盐酸加水稀释到 200 mL，稀释后浓度为？', options: ['0.5 mol/L', '2 mol/L', '1 mol/L', '0.25 mol/L'], answer: 0, explanation: '稀释前后溶质物质的量不变：c₂ = c₁V₁/V₂ = 1×100/200 = 0.5 mol/L。' },
    { content: '标准状况下某气体的密度为 1.25 g/L，其摩尔质量约为？', options: ['28 g/mol', '32 g/mol', '44 g/mol', '16 g/mol'], answer: 0, explanation: 'M = ρ × V_m = 1.25 g/L × 22.4 L/mol = 28 g/mol（如 N₂ 或 CO）。' },
    { content: '0.1 mol H₂SO₄ 中含氧原子的物质的量为？', options: ['0.4 mol', '0.2 mol', '0.1 mol', '0.8 mol'], answer: 0, explanation: '每个 H₂SO₄ 分子含 4 个氧原子，0.1 × 4 = 0.4 mol 氧原子。' },
    { content: '同温同压下，等体积的 H₂ 和 O₂ 的质量之比为？', options: ['1:16', '1:8', '2:1', '1:2'], answer: 0, explanation: '同温同压等体积即等物质的量，质量比等于摩尔质量比 2:32 = 1:16。' },
    { content: '某溶液中 c(Na⁺) = 0.2 mol/L，则 500 mL 该溶液含 Na⁺？', options: ['0.1 mol', '0.2 mol', '0.5 mol', '1 mol'], answer: 0, explanation: 'n = cV = 0.2 mol/L × 0.5 L = 0.1 mol。' },
    { content: '「标况下 1 mol 气体体积约 22.4 L」成立的前提是？', options: ['对象为气体（可为混合气）、且处于标准状况', '仅限纯净的单质气体', '在任何温度和压强下都成立', '仅限液体和固体'], answer: 0, explanation: '气体摩尔体积只与温度、压强有关，与气体种类无关，混合气体同样适用（标准状况 0 ℃、101 kPa）。' },
    { content: '0.5 mol 臭氧（O₃）中约含多少个O原子？', options: ['1.204×10²⁴', '6.02×10²³', '9.03×10²³', '3.01×10²³'], answer: 2, explanation: '每个O₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 臭氧（O₃）中O原子的物质的量是？', options: ['1.5 mol', '0.75\' mol\'', '0.5\' mol\'', '1\' mol\''], answer: 0, explanation: '每个O₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 臭氧（O₃）中约含多少个O原子？', options: ['2.408×10²⁴', '6.02×10²³', '9.03×10²³', '1.806×10²⁴'], answer: 3, explanation: '每个O₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 臭氧（O₃）中O原子的物质的量是？', options: ['1\' mol\'', '1.5\' mol\'', '3 mol', '2\' mol\''], answer: 2, explanation: '每个O₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 氨气（NH₃）中约含多少个H原子？', options: ['4.515×10²³', '3.01×10²³', '1.204×10²⁴', '9.03×10²³'], answer: 3, explanation: '每个NH₃分子含 3 个H原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 氨气（NH₃）中H原子的物质的量是？', options: ['1.5 mol', '1\' mol\'', '0.75\' mol\'', '0.5\' mol\''], answer: 0, explanation: '每个NH₃分子含 3 个H原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 氨气（NH₃）中约含多少个H原子？', options: ['1.204×10²⁴', '1.806×10²⁴', '2.408×10²⁴', '9.03×10²³'], answer: 1, explanation: '每个NH₃分子含 3 个H原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 氨气（NH₃）中H原子的物质的量是？', options: ['1\' mol\'', '2\' mol\'', '1.5\' mol\'', '3 mol'], answer: 3, explanation: '每个NH₃分子含 3 个H原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 甲烷（CH₄）中约含多少个H原子？', options: ['3.01×10²³', '1.204×10²⁴', '1.505×10²⁴', '9.03×10²³'], answer: 1, explanation: '每个CH₄分子含 4 个H原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 甲烷（CH₄）中H原子的物质的量是？', options: ['4\' mol\'', '1\' mol\'', '3\' mol\'', '2 mol'], answer: 3, explanation: '每个CH₄分子含 4 个H原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 甲烷（CH₄）中约含多少个H原子？', options: ['2.408×10²⁴', '1.204×10²⁴', '1.806×10²⁴', '6.02×10²³'], answer: 0, explanation: '每个CH₄分子含 4 个H原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 甲烷（CH₄）中H原子的物质的量是？', options: ['6\' mol\'', '4 mol', '2\' mol\'', '8\' mol\''], answer: 1, explanation: '每个CH₄分子含 4 个H原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 硫酸（H₂SO₄）中约含多少个O原子？', options: ['9.03×10²³', '1.505×10²⁴', '1.204×10²⁴', '6.02×10²³'], answer: 2, explanation: '每个H₂SO₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 硫酸（H₂SO₄）中O原子的物质的量是？', options: ['1\' mol\'', '2 mol', '4\' mol\'', '3\' mol\''], answer: 1, explanation: '每个H₂SO₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 硫酸（H₂SO₄）中约含多少个O原子？', options: ['1.204×10²⁴', '2.408×10²⁴', '1.806×10²⁴', '3.01×10²⁴'], answer: 1, explanation: '每个H₂SO₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 硫酸（H₂SO₄）中O原子的物质的量是？', options: ['8\' mol\'', '2\' mol\'', '6\' mol\'', '4 mol'], answer: 3, explanation: '每个H₂SO₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 碳酸钠（Na₂CO₃）中约含多少个O原子？', options: ['1.204×10²⁴', '9.03×10²³', '3.01×10²³', '4.515×10²³'], answer: 1, explanation: '每个Na₂CO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 碳酸钠（Na₂CO₃）中O原子的物质的量是？', options: ['1.5 mol', '0.5\' mol\'', '1\' mol\'', '0.75\' mol\''], answer: 0, explanation: '每个Na₂CO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 碳酸钠（Na₂CO₃）中约含多少个O原子？', options: ['1.806×10²⁴', '2.408×10²⁴', '9.03×10²³', '6.02×10²³'], answer: 0, explanation: '每个Na₂CO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 碳酸钠（Na₂CO₃）中O原子的物质的量是？', options: ['1\' mol\'', '1.5\' mol\'', '3 mol', '2\' mol\''], answer: 2, explanation: '每个Na₂CO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 碳酸钙（CaCO₃）中约含多少个O原子？', options: ['9.03×10²³', '1.204×10²⁴', '6.02×10²³', '4.515×10²³'], answer: 0, explanation: '每个CaCO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 碳酸钙（CaCO₃）中O原子的物质的量是？', options: ['0.5\' mol\'', '0.75\' mol\'', '1\' mol\'', '1.5 mol'], answer: 3, explanation: '每个CaCO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 碳酸钙（CaCO₃）中约含多少个O原子？', options: ['9.03×10²³', '1.204×10²⁴', '1.806×10²⁴', '6.02×10²³'], answer: 2, explanation: '每个CaCO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 碳酸钙（CaCO₃）中O原子的物质的量是？', options: ['1.5\' mol\'', '3 mol', '2\' mol\'', '1\' mol\''], answer: 1, explanation: '每个CaCO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 氧化铁（Fe₂O₃）中约含多少个O原子？', options: ['9.03×10²³', '4.515×10²³', '1.204×10²⁴', '6.02×10²³'], answer: 0, explanation: '每个Fe₂O₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 氧化铁（Fe₂O₃）中O原子的物质的量是？', options: ['0.5\' mol\'', '1.5 mol', '1\' mol\'', '0.75\' mol\''], answer: 1, explanation: '每个Fe₂O₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 氧化铁（Fe₂O₃）中约含多少个O原子？', options: ['1.806×10²⁴', '9.03×10²³', '1.204×10²⁴', '2.408×10²⁴'], answer: 0, explanation: '每个Fe₂O₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 氧化铁（Fe₂O₃）中O原子的物质的量是？', options: ['3 mol', '2\' mol\'', '1.5\' mol\'', '1\' mol\''], answer: 0, explanation: '每个Fe₂O₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 四氧化三铁（Fe₃O₄）中约含多少个O原子？', options: ['1.204×10²⁴', '9.03×10²³', '6.02×10²³', '3.01×10²³'], answer: 0, explanation: '每个Fe₃O₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 四氧化三铁（Fe₃O₄）中O原子的物质的量是？', options: ['3\' mol\'', '4\' mol\'', '1\' mol\'', '2 mol'], answer: 3, explanation: '每个Fe₃O₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 四氧化三铁（Fe₃O₄）中约含多少个O原子？', options: ['3.01×10²⁴', '2.408×10²⁴', '6.02×10²³', '1.806×10²⁴'], answer: 1, explanation: '每个Fe₃O₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 四氧化三铁（Fe₃O₄）中O原子的物质的量是？', options: ['6\' mol\'', '2\' mol\'', '8\' mol\'', '4 mol'], answer: 3, explanation: '每个Fe₃O₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 三氧化硫（SO₃）中约含多少个O原子？', options: ['3.01×10²³', '6.02×10²³', '1.204×10²⁴', '9.03×10²³'], answer: 3, explanation: '每个SO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 三氧化硫（SO₃）中O原子的物质的量是？', options: ['1\' mol\'', '0.5\' mol\'', '1.5 mol', '0.75\' mol\''], answer: 2, explanation: '每个SO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 三氧化硫（SO₃）中约含多少个O原子？', options: ['1.806×10²⁴', '6.02×10²³', '9.03×10²³', '2.408×10²⁴'], answer: 0, explanation: '每个SO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 三氧化硫（SO₃）中O原子的物质的量是？', options: ['3 mol', '1.5\' mol\'', '2\' mol\'', '1\' mol\''], answer: 0, explanation: '每个SO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 硝酸（HNO₃）中约含多少个O原子？', options: ['9.03×10²³', '6.02×10²³', '3.01×10²³', '1.204×10²⁴'], answer: 0, explanation: '每个HNO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 硝酸（HNO₃）中O原子的物质的量是？', options: ['1.5 mol', '0.5\' mol\'', '0.75\' mol\'', '1\' mol\''], answer: 0, explanation: '每个HNO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 硝酸（HNO₃）中约含多少个O原子？', options: ['9.03×10²³', '6.02×10²³', '1.806×10²⁴', '1.204×10²⁴'], answer: 2, explanation: '每个HNO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 硝酸（HNO₃）中O原子的物质的量是？', options: ['3 mol', '2\' mol\'', '1\' mol\'', '1.5\' mol\''], answer: 0, explanation: '每个HNO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 氯酸钾（KClO₃）中约含多少个O原子？', options: ['3.01×10²³', '9.03×10²³', '1.204×10²⁴', '4.515×10²³'], answer: 1, explanation: '每个KClO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 氯酸钾（KClO₃）中O原子的物质的量是？', options: ['1\' mol\'', '1.5 mol', '0.5\' mol\'', '0.75\' mol\''], answer: 1, explanation: '每个KClO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 氯酸钾（KClO₃）中约含多少个O原子？', options: ['1.204×10²⁴', '2.408×10²⁴', '9.03×10²³', '1.806×10²⁴'], answer: 3, explanation: '每个KClO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 氯酸钾（KClO₃）中O原子的物质的量是？', options: ['3 mol', '2\' mol\'', '1.5\' mol\'', '1\' mol\''], answer: 0, explanation: '每个KClO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 高锰酸钾（KMnO₄）中约含多少个O原子？', options: ['9.03×10²³', '3.01×10²³', '1.204×10²⁴', '1.505×10²⁴'], answer: 2, explanation: '每个KMnO₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 高锰酸钾（KMnO₄）中O原子的物质的量是？', options: ['3\' mol\'', '4\' mol\'', '1\' mol\'', '2 mol'], answer: 3, explanation: '每个KMnO₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 高锰酸钾（KMnO₄）中约含多少个O原子？', options: ['2.408×10²⁴', '3.01×10²⁴', '6.02×10²³', '1.204×10²⁴'], answer: 0, explanation: '每个KMnO₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 高锰酸钾（KMnO₄）中O原子的物质的量是？', options: ['4 mol', '8\' mol\'', '2\' mol\'', '6\' mol\''], answer: 0, explanation: '每个KMnO₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 氧化铝（Al₂O₃）中约含多少个O原子？', options: ['6.02×10²³', '3.01×10²³', '9.03×10²³', '4.515×10²³'], answer: 2, explanation: '每个Al₂O₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 氧化铝（Al₂O₃）中O原子的物质的量是？', options: ['0.5\' mol\'', '1\' mol\'', '1.5 mol', '0.75\' mol\''], answer: 2, explanation: '每个Al₂O₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 氧化铝（Al₂O₃）中约含多少个O原子？', options: ['1.806×10²⁴', '9.03×10²³', '6.02×10²³', '1.204×10²⁴'], answer: 0, explanation: '每个Al₂O₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 氧化铝（Al₂O₃）中O原子的物质的量是？', options: ['1.5\' mol\'', '2\' mol\'', '1\' mol\'', '3 mol'], answer: 3, explanation: '每个Al₂O₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 硫酸铜（CuSO₄）中约含多少个O原子？', options: ['1.204×10²⁴', '3.01×10²³', '1.505×10²⁴', '6.02×10²³'], answer: 0, explanation: '每个CuSO₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 硫酸铜（CuSO₄）中O原子的物质的量是？', options: ['3\' mol\'', '2 mol', '4\' mol\'', '1\' mol\''], answer: 1, explanation: '每个CuSO₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 硫酸铜（CuSO₄）中约含多少个O原子？', options: ['1.806×10²⁴', '6.02×10²³', '3.01×10²⁴', '2.408×10²⁴'], answer: 3, explanation: '每个CuSO₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 硫酸铜（CuSO₄）中O原子的物质的量是？', options: ['6\' mol\'', '4 mol', '2\' mol\'', '8\' mol\''], answer: 1, explanation: '每个CuSO₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）中约含多少个H原子？', options: ['3.01×10²³', '3.01×10²⁴', '1.505×10²⁴', '3.311×10²⁴'], answer: 1, explanation: '每个CuSO₄·5H₂O分子含 10 个H原子：0.5 × 10 × 6.02×10²³ = 3.01×10²⁴ 个。' },
    { content: '0.5 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）中H原子的物质的量是？', options: ['10\' mol\'', '7.5\' mol\'', '2.5\' mol\'', '5 mol'], answer: 3, explanation: '每个CuSO₄·5H₂O分子含 10 个H原子：0.5 × 10 = 5 mol。' },
    { content: '1 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）中约含多少个H原子？', options: ['5.418×10²⁴', '6.02×10²⁴', '6.622×10²⁴', '3.01×10²⁴'], answer: 1, explanation: '每个CuSO₄·5H₂O分子含 10 个H原子：1 × 10 × 6.02×10²³ = 6.02×10²⁴ 个。' },
    { content: '1 mol 五水硫酸铜（胆矾）（CuSO₄·5H₂O）中H原子的物质的量是？', options: ['5\' mol\'', '15\' mol\'', '20\' mol\'', '10 mol'], answer: 3, explanation: '每个CuSO₄·5H₂O分子含 10 个H原子：1 × 10 = 10 mol。' },
    { content: '0.5 mol 碳酸氢钠（NaHCO₃）中约含多少个O原子？', options: ['4.515×10²³', '1.204×10²⁴', '6.02×10²³', '9.03×10²³'], answer: 3, explanation: '每个NaHCO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 碳酸氢钠（NaHCO₃）中O原子的物质的量是？', options: ['1.5 mol', '0.75\' mol\'', '1\' mol\'', '0.5\' mol\''], answer: 0, explanation: '每个NaHCO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 碳酸氢钠（NaHCO₃）中约含多少个O原子？', options: ['9.03×10²³', '1.204×10²⁴', '6.02×10²³', '1.806×10²⁴'], answer: 3, explanation: '每个NaHCO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 碳酸氢钠（NaHCO₃）中O原子的物质的量是？', options: ['2\' mol\'', '3 mol', '1\' mol\'', '1.5\' mol\''], answer: 1, explanation: '每个NaHCO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 氯化铁（FeCl₃）中约含多少个Cl原子？', options: ['3.01×10²³', '4.515×10²³', '1.204×10²⁴', '9.03×10²³'], answer: 3, explanation: '每个FeCl₃分子含 3 个Cl原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 氯化铁（FeCl₃）中Cl原子的物质的量是？', options: ['0.5\' mol\'', '0.75\' mol\'', '1.5 mol', '1\' mol\''], answer: 2, explanation: '每个FeCl₃分子含 3 个Cl原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 氯化铁（FeCl₃）中约含多少个Cl原子？', options: ['6.02×10²³', '1.204×10²⁴', '2.408×10²⁴', '1.806×10²⁴'], answer: 3, explanation: '每个FeCl₃分子含 3 个Cl原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 氯化铁（FeCl₃）中Cl原子的物质的量是？', options: ['1.5\' mol\'', '2\' mol\'', '1\' mol\'', '3 mol'], answer: 3, explanation: '每个FeCl₃分子含 3 个Cl原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 硫酸亚铁（FeSO₄）中约含多少个O原子？', options: ['3.01×10²³', '1.204×10²⁴', '9.03×10²³', '1.505×10²⁴'], answer: 1, explanation: '每个FeSO₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 硫酸亚铁（FeSO₄）中O原子的物质的量是？', options: ['1\' mol\'', '3\' mol\'', '4\' mol\'', '2 mol'], answer: 3, explanation: '每个FeSO₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 硫酸亚铁（FeSO₄）中约含多少个O原子？', options: ['6.02×10²³', '3.01×10²⁴', '2.408×10²⁴', '1.204×10²⁴'], answer: 2, explanation: '每个FeSO₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 硫酸亚铁（FeSO₄）中O原子的物质的量是？', options: ['2\' mol\'', '6\' mol\'', '4 mol', '8\' mol\''], answer: 2, explanation: '每个FeSO₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 硝酸钾（KNO₃）中约含多少个O原子？', options: ['1.204×10²⁴', '4.515×10²³', '3.01×10²³', '9.03×10²³'], answer: 3, explanation: '每个KNO₃分子含 3 个O原子：0.5 × 3 × 6.02×10²³ = 9.03×10²³ 个。' },
    { content: '0.5 mol 硝酸钾（KNO₃）中O原子的物质的量是？', options: ['0.75\' mol\'', '0.5\' mol\'', '1.5 mol', '1\' mol\''], answer: 2, explanation: '每个KNO₃分子含 3 个O原子：0.5 × 3 = 1.5 mol。' },
    { content: '1 mol 硝酸钾（KNO₃）中约含多少个O原子？', options: ['9.03×10²³', '6.02×10²³', '1.204×10²⁴', '1.806×10²⁴'], answer: 3, explanation: '每个KNO₃分子含 3 个O原子：1 × 3 × 6.02×10²³ = 1.806×10²⁴ 个。' },
    { content: '1 mol 硝酸钾（KNO₃）中O原子的物质的量是？', options: ['3 mol', '1\' mol\'', '2\' mol\'', '1.5\' mol\''], answer: 0, explanation: '每个KNO₃分子含 3 个O原子：1 × 3 = 3 mol。' },
    { content: '0.5 mol 氯化铵（NH₄Cl）中约含多少个H原子？', options: ['1.505×10²⁴', '1.204×10²⁴', '9.03×10²³', '3.01×10²³'], answer: 1, explanation: '每个NH₄Cl分子含 4 个H原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 氯化铵（NH₄Cl）中H原子的物质的量是？', options: ['2 mol', '3\' mol\'', '1\' mol\'', '4\' mol\''], answer: 0, explanation: '每个NH₄Cl分子含 4 个H原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 氯化铵（NH₄Cl）中约含多少个H原子？', options: ['3.01×10²⁴', '2.408×10²⁴', '1.806×10²⁴', '6.02×10²³'], answer: 1, explanation: '每个NH₄Cl分子含 4 个H原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 氯化铵（NH₄Cl）中H原子的物质的量是？', options: ['4 mol', '8\' mol\'', '6\' mol\'', '2\' mol\''], answer: 0, explanation: '每个NH₄Cl分子含 4 个H原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 硝酸铵（NH₄NO₃）中约含多少个H原子？', options: ['1.505×10²⁴', '9.03×10²³', '1.204×10²⁴', '3.01×10²³'], answer: 2, explanation: '每个NH₄NO₃分子含 4 个H原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 硝酸铵（NH₄NO₃）中H原子的物质的量是？', options: ['2 mol', '3\' mol\'', '4\' mol\'', '1\' mol\''], answer: 0, explanation: '每个NH₄NO₃分子含 4 个H原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 硝酸铵（NH₄NO₃）中约含多少个H原子？', options: ['3.01×10²⁴', '2.408×10²⁴', '1.806×10²⁴', '6.02×10²³'], answer: 1, explanation: '每个NH₄NO₃分子含 4 个H原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 硝酸铵（NH₄NO₃）中H原子的物质的量是？', options: ['4 mol', '8\' mol\'', '2\' mol\'', '6\' mol\''], answer: 0, explanation: '每个NH₄NO₃分子含 4 个H原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 硫酸钡（BaSO₄）中约含多少个O原子？', options: ['6.02×10²³', '9.03×10²³', '1.204×10²⁴', '1.505×10²⁴'], answer: 2, explanation: '每个BaSO₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 硫酸钡（BaSO₄）中O原子的物质的量是？', options: ['3\' mol\'', '4\' mol\'', '2 mol', '1\' mol\''], answer: 2, explanation: '每个BaSO₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 硫酸钡（BaSO₄）中约含多少个O原子？', options: ['2.408×10²⁴', '1.806×10²⁴', '3.01×10²⁴', '1.204×10²⁴'], answer: 0, explanation: '每个BaSO₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 硫酸钡（BaSO₄）中O原子的物质的量是？', options: ['2\' mol\'', '8\' mol\'', '6\' mol\'', '4 mol'], answer: 3, explanation: '每个BaSO₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '0.5 mol 硫酸锌（ZnSO₄）中约含多少个O原子？', options: ['1.505×10²⁴', '9.03×10²³', '1.204×10²⁴', '3.01×10²³'], answer: 2, explanation: '每个ZnSO₄分子含 4 个O原子：0.5 × 4 × 6.02×10²³ = 1.204×10²⁴ 个。' },
    { content: '0.5 mol 硫酸锌（ZnSO₄）中O原子的物质的量是？', options: ['1\' mol\'', '3\' mol\'', '4\' mol\'', '2 mol'], answer: 3, explanation: '每个ZnSO₄分子含 4 个O原子：0.5 × 4 = 2 mol。' },
    { content: '1 mol 硫酸锌（ZnSO₄）中约含多少个O原子？', options: ['2.408×10²⁴', '6.02×10²³', '1.204×10²⁴', '1.806×10²⁴'], answer: 0, explanation: '每个ZnSO₄分子含 4 个O原子：1 × 4 × 6.02×10²³ = 2.408×10²⁴ 个。' },
    { content: '1 mol 硫酸锌（ZnSO₄）中O原子的物质的量是？', options: ['8\' mol\'', '2\' mol\'', '4 mol', '6\' mol\''], answer: 2, explanation: '每个ZnSO₄分子含 4 个O原子：1 × 4 = 4 mol。' },
    { content: '标准状况下，22.4 L 氢气（H₂）的质量约为？', options: ['1 g', '2 g', '4 g', '3 g'], answer: 1, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 2 = 2 g。' },
    { content: '标准状况下，11.2 L 氢气（H₂）的质量约为？', options: ['2 g', '0.5 g', '3 g', '1 g'], answer: 3, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 2 = 1 g。' },
    { content: '标准状况下，44.8 L 氢气（H₂）的质量约为？', options: ['2 g', '4 g', '8 g', '6 g'], answer: 1, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 2 = 4 g。' },
    { content: '标准状况下，22.4 L 氧气（O₂）的质量约为？', options: ['48 g', '64 g', '32 g', '16 g'], answer: 2, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 32 = 32 g。' },
    { content: '标准状况下，11.2 L 氧气（O₂）的质量约为？', options: ['48 g', '32 g', '16 g', '8 g'], answer: 2, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 32 = 16 g。' },
    { content: '标准状况下，44.8 L 氧气（O₂）的质量约为？', options: ['32 g', '96 g', '64 g', '128 g'], answer: 2, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 32 = 64 g。' },
    { content: '标准状况下，22.4 L 氮气（N₂）的质量约为？', options: ['56 g', '42 g', '14 g', '28 g'], answer: 3, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 28 = 28 g。' },
    { content: '标准状况下，11.2 L 氮气（N₂）的质量约为？', options: ['14 g', '28 g', '7 g', '42 g'], answer: 0, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 28 = 14 g。' },
    { content: '标准状况下，44.8 L 氮气（N₂）的质量约为？', options: ['84 g', '56 g', '28 g', '112 g'], answer: 1, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 28 = 56 g。' },
    { content: '标准状况下，22.4 L 二氧化碳（CO₂）的质量约为？', options: ['22 g', '66 g', '44 g', '88 g'], answer: 2, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 44 = 44 g。' },
    { content: '标准状况下，11.2 L 二氧化碳（CO₂）的质量约为？', options: ['44 g', '22 g', '66 g', '11 g'], answer: 1, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 44 = 22 g。' },
    { content: '标准状况下，44.8 L 二氧化碳（CO₂）的质量约为？', options: ['176 g', '132 g', '44 g', '88 g'], answer: 3, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 44 = 88 g。' },
    { content: '标准状况下，22.4 L 一氧化碳（CO）的质量约为？', options: ['14 g', '56 g', '42 g', '28 g'], answer: 3, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 28 = 28 g。' },
    { content: '标准状况下，11.2 L 一氧化碳（CO）的质量约为？', options: ['7 g', '42 g', '14 g', '28 g'], answer: 2, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 28 = 14 g。' },
    { content: '标准状况下，44.8 L 一氧化碳（CO）的质量约为？', options: ['28 g', '56 g', '112 g', '84 g'], answer: 1, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 28 = 56 g。' },
    { content: '标准状况下，22.4 L 甲烷（CH₄）的质量约为？', options: ['32 g', '8 g', '16 g', '24 g'], answer: 2, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 16 = 16 g。' },
    { content: '标准状况下，11.2 L 甲烷（CH₄）的质量约为？', options: ['8 g', '4 g', '16 g', '24 g'], answer: 0, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 16 = 8 g。' },
    { content: '标准状况下，44.8 L 甲烷（CH₄）的质量约为？', options: ['32 g', '64 g', '16 g', '48 g'], answer: 0, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 16 = 32 g。' },
    { content: '标准状况下，22.4 L 氨气（NH₃）的质量约为？', options: ['8.5 g', '25.5 g', '34 g', '17 g'], answer: 3, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 17 = 17 g。' },
    { content: '标准状况下，11.2 L 氨气（NH₃）的质量约为？', options: ['17 g', '8.5 g', '25.5 g', '4.25 g'], answer: 1, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 17 = 8.5 g。' },
    { content: '标准状况下，44.8 L 氨气（NH₃）的质量约为？', options: ['68 g', '17 g', '34 g', '51 g'], answer: 2, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 17 = 34 g。' },
    { content: '标准状况下，22.4 L 二氧化硫（SO₂）的质量约为？', options: ['32 g', '128 g', '96 g', '64 g'], answer: 3, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 64 = 64 g。' },
    { content: '标准状况下，11.2 L 二氧化硫（SO₂）的质量约为？', options: ['32 g', '64 g', '96 g', '16 g'], answer: 0, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 64 = 32 g。' },
    { content: '标准状况下，44.8 L 二氧化硫（SO₂）的质量约为？', options: ['256 g', '192 g', '64 g', '128 g'], answer: 3, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 64 = 128 g。' },
    { content: '标准状况下，22.4 L 氯化氢（HCl）的质量约为？', options: ['36.5 g', '73 g', '18.25 g', '54.75 g'], answer: 0, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 36.5 = 36.5 g。' },
    { content: '标准状况下，11.2 L 氯化氢（HCl）的质量约为？', options: ['36.5 g', '18.25 g', '54.75 g', '9.125 g'], answer: 1, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 36.5 = 18.25 g。' },
    { content: '标准状况下，44.8 L 氯化氢（HCl）的质量约为？', options: ['36.5 g', '146 g', '109.5 g', '73 g'], answer: 3, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 36.5 = 73 g。' },
    { content: '标准状况下，22.4 L 氯气（Cl₂）的质量约为？', options: ['35.5 g', '71 g', '106.5 g', '142 g'], answer: 1, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 71 = 71 g。' },
    { content: '标准状况下，11.2 L 氯气（Cl₂）的质量约为？', options: ['106.5 g', '35.5 g', '71 g', '17.75 g'], answer: 1, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 71 = 35.5 g。' },
    { content: '标准状况下，44.8 L 氯气（Cl₂）的质量约为？', options: ['284 g', '142 g', '213 g', '71 g'], answer: 1, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 71 = 142 g。' },
    { content: '标准状况下，22.4 L 一氧化氮（NO）的质量约为？', options: ['15 g', '30 g', '45 g', '60 g'], answer: 1, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 30 = 30 g。' },
    { content: '标准状况下，11.2 L 一氧化氮（NO）的质量约为？', options: ['30 g', '15 g', '7.5 g', '45 g'], answer: 1, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 30 = 15 g。' },
    { content: '标准状况下，44.8 L 一氧化氮（NO）的质量约为？', options: ['60 g', '120 g', '30 g', '90 g'], answer: 0, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 30 = 60 g。' },
    { content: '标准状况下，22.4 L 二氧化氮（NO₂）的质量约为？', options: ['23 g', '46 g', '69 g', '92 g'], answer: 1, explanation: 'n = 22.4 ÷ 22.4 = 1 mol；m = nM = 1 × 46 = 46 g。' },
    { content: '标准状况下，11.2 L 二氧化氮（NO₂）的质量约为？', options: ['46 g', '23 g', '69 g', '11.5 g'], answer: 1, explanation: 'n = 11.2 ÷ 22.4 = 0.5 mol；m = nM = 0.5 × 46 = 23 g。' },
    { content: '标准状况下，44.8 L 二氧化氮（NO₂）的质量约为？', options: ['138 g', '184 g', '46 g', '92 g'], answer: 3, explanation: 'n = 44.8 ÷ 22.4 = 2 mol；m = nM = 2 × 46 = 92 g。' },
    { content: '判断：标准状况下，22.4 L 水约含 1 mol 水分子。这一说法正确吗？', options: ['错误', '正确'], answer: 0, explanation: '水在标准状况下是液体，不能用气体摩尔体积计算。' },
    { content: '判断：标准状况下，22.4 L 任何气体都约含 6.02×10²³ 个分子。这一说法正确吗？', options: ['错误', '正确'], answer: 1, explanation: '包括混合气体在内，标况 22.4 L 气体都约为 1 mol。' },
    { content: '判断：1 mol O₂ 与 1 mol O₃ 所含氧原子数之比为 2∶3。这一说法正确吗？', options: ['正确', '错误'], answer: 0, explanation: 'O₂ 含 2 个氧原子、O₃ 含 3 个，1 mol 时之比 2∶3。' },
    { content: '判断：常温常压下，22.4 L 氮气约含 1 mol 分子。这一说法正确吗？', options: ['错误', '正确'], answer: 0, explanation: '气体摩尔体积 22.4 L/mol 只适用于标准状况，常温常压约 24.5 L/mol。' },
    { content: '判断：1 mol H₂O 中约含 2 mol 氢原子。这一说法正确吗？', options: ['错误', '正确'], answer: 1, explanation: '每个水分子含 2 个氢原子。' },
    { content: '判断：N_A 个氧气分子的质量约为 32 g。这一说法正确吗？', options: ['错误', '正确'], answer: 1, explanation: '1 mol O₂ 的质量 = 32 g/mol × 1 mol = 32 g。' },
    { content: '判断：1 mol 盐酸中含 1 mol HCl 分子。这一说法正确吗？', options: ['正确', '错误'], answer: 1, explanation: '盐酸是 HCl 的水溶液，HCl 在水中完全电离成 H⁺ 和 Cl⁻，不存在 HCl 分子。' },
    { content: '判断：标准状况下，1 mol SO₂ 与 1 mol O₂ 的体积相同。这一说法正确吗？', options: ['正确', '错误'], answer: 0, explanation: '同温同压下，物质的量相同的气体体积相同。' },
    { content: '判断：0.5 mol H₂SO₄ 中约含 6.02×10²³ 个氢原子。这一说法正确吗？', options: ['正确', '错误'], answer: 0, explanation: '0.5 × 2 = 1 mol 氢原子，约 6.02×10²³ 个。' },
    { content: '判断：非标准状况下，气体摩尔体积也可能是 22.4 L/mol。这一说法正确吗？', options: ['错误', '正确'], answer: 1, explanation: '高温高压或低温低压组合得当，摩尔体积也可以是 22.4 L/mol，不是只看温度。' },
    { content: '判断：等质量的 H₂ 和 O₂ 中，H₂ 的分子数更多。这一说法正确吗？', options: ['正确', '错误'], answer: 0, explanation: '同质量时 n = m/M，H₂ 摩尔质量小，物质的量大，分子数多。' },
    { content: '判断：1 mol Cl₂ 中约含 2 mol 氯原子。这一说法正确吗？', options: ['错误', '正确'], answer: 1, explanation: 'Cl₂ 是双原子分子。' },
    { content: '把 100 mL 2 mol/L 的盐酸加水稀释到 500 mL，稀释后溶液的浓度是？', options: ['2 mol/L', '0.6 mol/L', '0.2 mol/L', '0.4 mol/L'], answer: 3, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 2×100÷500 = 0.4 mol/L。' },
    { content: '把 200 mL 0.5 mol/L 的盐酸加水稀释到 1000 mL，稀释后溶液的浓度是？', options: ['0.1 mol/L', '0.15 mol/L', '0.2 mol/L', '0.05 mol/L'], answer: 0, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 0.5×200÷1000 = 0.1 mol/L。' },
    { content: '把 50 mL 3 mol/L 的盐酸加水稀释到 300 mL，稀释后溶液的浓度是？', options: ['0.25 mol/L', '0.75 mol/L', '0.5 mol/L', '3 mol/L'], answer: 2, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 3×50÷300 = 0.5 mol/L。' },
    { content: '把 250 mL 1 mol/L 的盐酸加水稀释到 1000 mL，稀释后溶液的浓度是？', options: ['1 mol/L', '0.25 mol/L', '0.5 mol/L', '0.375 mol/L'], answer: 1, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 1×250÷1000 = 0.25 mol/L。' },
    { content: '把 100 mL 6 mol/L 的盐酸加水稀释到 300 mL，稀释后溶液的浓度是？', options: ['1 mol/L', '4 mol/L', '6 mol/L', '2 mol/L'], answer: 3, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 6×100÷300 = 2 mol/L。' },
    { content: '把 500 mL 0.8 mol/L 的盐酸加水稀释到 2000 mL，稀释后溶液的浓度是？', options: ['0.2 mol/L', '0.1 mol/L', '0.8 mol/L', '0.3 mol/L'], answer: 0, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 0.8×500÷2000 = 0.2 mol/L。' },
    { content: '把 50 mL 2.4 mol/L 的盐酸加水稀释到 400 mL，稀释后溶液的浓度是？', options: ['0.15 mol/L', '0.3 mol/L', '0.6 mol/L', '0.45 mol/L'], answer: 1, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 2.4×50÷400 = 0.3 mol/L。' },
    { content: '把 20 mL 5 mol/L 的盐酸加水稀释到 100 mL，稀释后溶液的浓度是？', options: ['1 mol/L', '0.5 mol/L', '2 mol/L', '1.5 mol/L'], answer: 0, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 5×20÷100 = 1 mol/L。' },
    { content: '把 250 mL 0.4 mol/L 的盐酸加水稀释到 1000 mL，稀释后溶液的浓度是？', options: ['0.2 mol/L', '0.4 mol/L', '0.15 mol/L', '0.1 mol/L'], answer: 3, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 0.4×250÷1000 = 0.1 mol/L。' },
    { content: '把 100 mL 1.8 mol/L 的盐酸加水稀释到 600 mL，稀释后溶液的浓度是？', options: ['0.6 mol/L', '0.3 mol/L', '1.8 mol/L', '0.15 mol/L'], answer: 1, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 1.8×100÷600 = 0.3 mol/L。' },
    { content: '把 150 mL 4 mol/L 的盐酸加水稀释到 1200 mL，稀释后溶液的浓度是？', options: ['0.5 mol/L', '0.25 mol/L', '0.75 mol/L', '4 mol/L'], answer: 0, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 4×150÷1200 = 0.5 mol/L。' },
    { content: '把 100 mL 0.2 mol/L 的盐酸加水稀释到 400 mL，稀释后溶液的浓度是？', options: ['0.2 mol/L', '0.05 mol/L', '0.025 mol/L', '0.1 mol/L'], answer: 1, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 0.2×100÷400 = 0.05 mol/L。' },
    { content: '把 60 mL 3 mol/L 的盐酸加水稀释到 180 mL，稀释后溶液的浓度是？', options: ['3 mol/L', '2 mol/L', '1.5 mol/L', '1 mol/L'], answer: 3, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 3×60÷180 = 1 mol/L。' },
    { content: '把 500 mL 0.6 mol/L 的盐酸加水稀释到 3000 mL，稀释后溶液的浓度是？', options: ['0.6 mol/L', '0.05 mol/L', '0.1 mol/L', '0.2 mol/L'], answer: 2, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 0.6×500÷3000 = 0.1 mol/L。' },
    { content: '把 80 mL 2 mol/L 的盐酸加水稀释到 400 mL，稀释后溶液的浓度是？', options: ['0.4 mol/L', '0.8 mol/L', '0.6 mol/L', '0.2 mol/L'], answer: 0, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 2×80÷400 = 0.4 mol/L。' },
    { content: '把 300 mL 0.9 mol/L 的盐酸加水稀释到 900 mL，稀释后溶液的浓度是？', options: ['0.3 mol/L', '0.6 mol/L', '0.9 mol/L', '0.45 mol/L'], answer: 0, explanation: '稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = 0.9×300÷900 = 0.3 mol/L。' },
    { content: '等质量的 H₂ 和 O₂，分子数之比为', options: ['1∶1', '1∶16', '16∶1', '2∶1'], answer: 2, explanation: '同温同压下 n ∝ 1/M：(m/2)/(m/32) = 16∶1。' },
    { content: '等质量的 CH₄ 和 O₂，分子数之比为', options: ['1∶2', '2∶1', '1∶1', '16∶1'], answer: 1, explanation: '(m/16)/(m/32) = 2∶1。' },
    { content: '等质量的 H₂ 和 CH₄，分子数之比为', options: ['8∶1', '2∶1', '1∶1', '1∶8'], answer: 0, explanation: '(m/2)/(m/16) = 8∶1。' },
    { content: '等质量的 O₂ 和 O₃，所含氧原子数之比为', options: ['2∶3', '1∶1', '1∶2', '3∶2'], answer: 1, explanation: '质量相同即氧元素质量相同，氧原子数相同。' },
    { content: '等质量的 CO 和 N₂，分子数之比为', options: ['2∶1', '1∶1', '1∶2', '14∶7'], answer: 1, explanation: '两者摩尔质量都是 28 g/mol，等质量即等物质的量。' },
    { content: '等物质的量的 H₂ 和 O₂，质量之比为', options: ['1∶8', '16∶1', '1∶16', '1∶1'], answer: 2, explanation: 'n 相同时质量比等于摩尔质量比 2∶32。' },
    { content: '同温同压下，等体积的 O₂ 和 H₂，质量之比为', options: ['8∶1', '16∶1', '1∶16', '1∶1'], answer: 1, explanation: '同温同压等体积即等物质的量（阿伏伽德罗定律），质量比 = 摩尔质量比。' },
    { content: '1 mol H₂O 和 1 mol H₂O₂ 中氧原子数之比为', options: ['2∶1', '1∶2', '1∶1', '1∶3'], answer: 1, explanation: 'H₂O 含 1 个氧原子，H₂O₂ 含 2 个。' },
    { content: '同温同压下，O₂ 与 H₂ 的密度之比约为', options: ['16∶1', '1∶16', '1∶1', '32∶1'], answer: 0, explanation: '同温同压下 ρ ∝ M：32∶2 = 16∶1。' },
    { content: '同温同压下，N₂ 与 H₂ 的密度之比约为', options: ['14∶1', '28∶1', '1∶14', '1∶1'], answer: 0, explanation: '28∶2 = 14∶1。' },
    { content: '同温同压下，CH₄ 与 O₂ 的密度之比约为', options: ['2∶1', '1∶2', '1∶4', '1∶1'], answer: 1, explanation: '16∶32 = 1∶2。' },
    { content: '同温同压下，CO 与 N₂ 的密度之比约为', options: ['14∶7', '1∶2', '2∶1', '1∶1'], answer: 3, explanation: 'CO 与 N₂ 摩尔质量相同（28 g/mol），密度相同。' },
    { content: '同温同压下，气体密度之比等于？', options: ['质量之比一定为 1', '分子数之比', '体积之比', '摩尔质量（相对分子质量）之比'], answer: 3, explanation: 'ρ = M/V_m，同温同压下 V_m 相同，密度比等于摩尔质量比。' },
  ],
  'atom_peak:1': [
    { content: '原子核由什么组成？', options: ['质子和中子', '质子和电子', '中子和电子', '只有质子'], answer: 0, explanation: '原子核由质子和中子构成（普通氢原子只有质子、无中子），电子在核外运动。' },
    { content: '决定元素种类的是？', options: ['质子数', '中子数', '电子数', '相对原子质量'], answer: 0, explanation: '质子数（核电荷数）决定元素种类。' },
    { content: '原子中质量几乎全部集中在？', options: ['电子', '原子核', '核外空间', '质子与电子各半'], answer: 1, explanation: '电子质量约为质子的 1/1836，原子质量主要集中在原子核。' },
    { content: '氢原子（氕）的原子核中含有？', options: ['1 个质子、1 个中子', '1 个质子、0 个中子', '0 个质子、1 个中子', '1 个质子、1 个电子'], answer: 1, explanation: '普通氢原子（氕）核内只有 1 个质子，没有中子，电子在核外。' },
    { content: '关于原子和分子的说法，正确的是？', options: ['分子一定比原子大', '原子在化学变化中不可再分', '分子一定由不同种原子构成', '原子不带电说明没有电子'], answer: 1, explanation: '化学变化中分子可分、原子不可再分；原子不带电是因为质子数与电子数相等。' },
    { content: '原子中质量最小的是？', options: ['电子', '质子', '中子', '一样大'], answer: 0, explanation: '电子质量约为质子的 1/1836。' },
    { content: '原子呈电中性的原因是？', options: ['质子数等于电子数', '没有电荷', '中子带电', '质子带负电'], answer: 0, explanation: '质子带正电、电子带负电，数目相等故整体电中性。' },
    { content: '相对原子质量约等于？', options: ['质子数 + 中子数', '质子数 × 2', '电子数', '中子数'], answer: 0, explanation: '原子的质量集中在核上，相对原子质量 ≈ 质子数 + 中子数。' },
    { content: '碳-14 与碳-12 属于？', options: ['同种元素的不同核素', '不同元素', '同一种物质', '化合物'], answer: 0, explanation: '质子数相同中子数不同，互为同位素（不同核素）。' },
    { content: '构成原子核的粒子通常是？', options: ['质子和中子', '质子和电子', '中子和电子', '只有质子'], answer: 0, explanation: '原子核由质子和中子构成（普通氢原子核只有质子），电子在核外运动。' },
    { content: '原子中不带电的粒子是？', options: ['中子', '质子', '电子', '原子核'], answer: 0, explanation: '中子不带电，质子带正电，电子带负电，原子核整体带正电。' },
    { content: '普通氢原子（¹H）的原子核内不含？', options: ['中子', '质子', '电子云', '正电荷'], answer: 0, explanation: '氕（¹H）核内只有 1 个质子、没有中子；其同位素氘、氚才含中子。' },
    { content: '原子的质量主要集中在？', options: ['原子核', '核外电子', '最外层电子', '均匀分布在原子各处'], answer: 0, explanation: '质子和中子质量约为电子的 1836 倍，原子核体积极小却几乎集中全部质量。' },
    { content: '碳原子的质子数是？', options: ['6', '8', '12', '14'], answer: 0, explanation: '碳的原子序数为 6，质子数 = 原子序数 = 6；12、14 是常见质量数。' },
    { content: '核电荷数等于？', options: ['质子数', '中子数', '电子层数', '质量数'], answer: 0, explanation: '每个质子带一个单位正电荷，故核电荷数 = 质子数 = 原子序数。' },
    { content: '氧原子的核外电子数是？', options: ['8', '16', '6', '10'], answer: 0, explanation: '中性氧原子质子数为 8，核外电子数也为 8；16 近似其相对原子质量。' },
    { content: '原子整体不显电性的原因是？', options: ['质子数等于核外电子数', '质子数等于中子数', '中子数等于电子数', '原子核不带电'], answer: 0, explanation: '核内正电荷总数与核外电子负电荷总数相等，正负抵消，原子呈电中性。' },
    { content: '某H原子质子数为 1、中子数为 0，其质量数为？', options: ['0.5', '2', '1.5', '1'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 1 + 0 = 1。' },
    { content: '氢原子核内有 1 个质子和 0 个中子，质量数是？', options: ['0.5', '2', '1.5', '1'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 1 + 0 = 1。' },
    { content: '中性氢原子（¹H）的核外电子数是？', options: ['2', '0.5', '1.5', '1'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 1。' },
    { content: '某H原子质子数为 1、中子数为 1，其质量数为？', options: ['2', '4', '3', '1'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 1 + 1 = 2。' },
    { content: '氢原子核内有 1 个质子和 1 个中子，质量数是？', options: ['2', '4', '3', '1'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 1 + 1 = 2。' },
    { content: '中性氢原子（²H）的核外电子数是？', options: ['1', '1.5', '2', '0.5'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 1。' },
    { content: '某H原子质子数为 1、中子数为 2，其质量数为？', options: ['3', '4', '6', '2'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 1 + 2 = 3。' },
    { content: '氢原子核内有 1 个质子和 2 个中子，质量数是？', options: ['3', '4', '6', '2'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 1 + 2 = 3。' },
    { content: '中性氢原子（³H）的核外电子数是？', options: ['0.5', '1.5', '2', '1'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 1。' },
    { content: '某He原子质子数为 2、中子数为 1，其质量数为？', options: ['2', '4', '3', '6'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 2 + 1 = 3。' },
    { content: '氦原子核内有 2 个质子和 1 个中子，质量数是？', options: ['2', '4', '3', '6'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 2 + 1 = 3。' },
    { content: '中性氦原子（³He）的核外电子数是？', options: ['4', '2', '1', '3'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 2。' },
    { content: '某He原子质子数为 2、中子数为 2，其质量数为？', options: ['2', '4', '3', '5'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 2 + 2 = 4。' },
    { content: '氦原子核内有 2 个质子和 2 个中子，质量数是？', options: ['2', '4', '3', '5'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 2 + 2 = 4。' },
    { content: '中性氦原子（⁴He）的核外电子数是？', options: ['1', '4', '2', '3'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 2。' },
    { content: '某Li原子质子数为 3、中子数为 3，其质量数为？', options: ['9', '5', '6', '3'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 3 + 3 = 6。' },
    { content: '锂原子核内有 3 个质子和 3 个中子，质量数是？', options: ['9', '5', '6', '3'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 3 + 3 = 6。' },
    { content: '中性锂原子（⁶Li）的核外电子数是？', options: ['3', '6', '4', '2'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 3。' },
    { content: '某Li原子质子数为 3、中子数为 4，其质量数为？', options: ['8', '7', '4', '12'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 3 + 4 = 7。' },
    { content: '锂原子核内有 3 个质子和 4 个中子，质量数是？', options: ['8', '7', '4', '12'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 3 + 4 = 7。' },
    { content: '中性锂原子（⁷Li）的核外电子数是？', options: ['7', '3', '4', '2'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 3。' },
    { content: '某Be原子质子数为 4、中子数为 5，其质量数为？', options: ['8', '5', '20', '9'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 4 + 5 = 9。' },
    { content: '铍原子核内有 4 个质子和 5 个中子，质量数是？', options: ['8', '5', '20', '9'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 4 + 5 = 9。' },
    { content: '中性铍原子（⁹Be）的核外电子数是？', options: ['9', '5', '4', '3'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 4。' },
    { content: '某B原子质子数为 5、中子数为 5，其质量数为？', options: ['5', '9', '10', '25'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 5 + 5 = 10。' },
    { content: '硼原子核内有 5 个质子和 5 个中子，质量数是？', options: ['5', '9', '10', '25'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 5 + 5 = 10。' },
    { content: '中性硼原子（¹⁰B）的核外电子数是？', options: ['4', '5', '10', '6'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 5。' },
    { content: '某B原子质子数为 5、中子数为 6，其质量数为？', options: ['12', '6', '11', '10'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 5 + 6 = 11。' },
    { content: '硼原子核内有 5 个质子和 6 个中子，质量数是？', options: ['12', '6', '11', '10'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 5 + 6 = 11。' },
    { content: '中性硼原子（¹¹B）的核外电子数是？', options: ['4', '5', '6', '11'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 5。' },
    { content: '某C原子质子数为 6、中子数为 6，其质量数为？', options: ['11', '13', '6', '12'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 6 + 6 = 12。' },
    { content: '碳原子核内有 6 个质子和 6 个中子，质量数是？', options: ['11', '13', '6', '12'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 6 + 6 = 12。' },
    { content: '中性碳原子（¹²C）的核外电子数是？', options: ['7', '5', '12', '6'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 6。' },
    { content: '某C原子质子数为 6、中子数为 7，其质量数为？', options: ['12', '14', '13', '7'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 6 + 7 = 13。' },
    { content: '碳原子核内有 6 个质子和 7 个中子，质量数是？', options: ['12', '14', '13', '7'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 6 + 7 = 13。' },
    { content: '中性碳原子（¹³C）的核外电子数是？', options: ['5', '13', '6', '7'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 6。' },
    { content: '某C原子质子数为 6、中子数为 8，其质量数为？', options: ['8', '13', '14', '15'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 6 + 8 = 14。' },
    { content: '碳原子核内有 6 个质子和 8 个中子，质量数是？', options: ['8', '13', '14', '15'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 6 + 8 = 14。' },
    { content: '中性碳原子（¹⁴C）的核外电子数是？', options: ['7', '6', '8', '5'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 6。' },
    { content: '某N原子质子数为 7、中子数为 7，其质量数为？', options: ['15', '14', '7', '13'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 7 + 7 = 14。' },
    { content: '氮原子核内有 7 个质子和 7 个中子，质量数是？', options: ['15', '14', '7', '13'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 7 + 7 = 14。' },
    { content: '中性氮原子（¹⁴N）的核外电子数是？', options: ['14', '8', '6', '7'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 7。' },
    { content: '某N原子质子数为 7、中子数为 8，其质量数为？', options: ['16', '14', '15', '8'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 7 + 8 = 15。' },
    { content: '氮原子核内有 7 个质子和 8 个中子，质量数是？', options: ['16', '14', '15', '8'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 7 + 8 = 15。' },
    { content: '中性氮原子（¹⁵N）的核外电子数是？', options: ['7', '6', '15', '8'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 7。' },
    { content: '某O原子质子数为 8、中子数为 8，其质量数为？', options: ['8', '16', '17', '15'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 8 + 8 = 16。' },
    { content: '氧原子核内有 8 个质子和 8 个中子，质量数是？', options: ['8', '16', '17', '15'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 8 + 8 = 16。' },
    { content: '中性氧原子（¹⁶O）的核外电子数是？', options: ['8', '16', '9', '7'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 8。' },
    { content: '某O原子质子数为 8、中子数为 9，其质量数为？', options: ['9', '16', '18', '17'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 8 + 9 = 17。' },
    { content: '氧原子核内有 8 个质子和 9 个中子，质量数是？', options: ['9', '16', '18', '17'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 8 + 9 = 17。' },
    { content: '中性氧原子（¹⁷O）的核外电子数是？', options: ['7', '17', '9', '8'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 8。' },
    { content: '某O原子质子数为 8、中子数为 10，其质量数为？', options: ['18', '10', '17', '19'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 8 + 10 = 18。' },
    { content: '氧原子核内有 8 个质子和 10 个中子，质量数是？', options: ['18', '10', '17', '19'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 8 + 10 = 18。' },
    { content: '中性氧原子（¹⁸O）的核外电子数是？', options: ['8', '10', '9', '18'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 8。' },
    { content: '某F原子质子数为 9、中子数为 10，其质量数为？', options: ['18', '10', '19', '20'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 9 + 10 = 19。' },
    { content: '氟原子核内有 9 个质子和 10 个中子，质量数是？', options: ['18', '10', '19', '20'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 9 + 10 = 19。' },
    { content: '中性氟原子（¹⁹F）的核外电子数是？', options: ['8', '10', '9', '19'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 9。' },
    { content: '某Ne原子质子数为 10、中子数为 10，其质量数为？', options: ['19', '20', '21', '10'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 10 + 10 = 20。' },
    { content: '氖原子核内有 10 个质子和 10 个中子，质量数是？', options: ['19', '20', '21', '10'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 10 + 10 = 20。' },
    { content: '中性氖原子（²⁰Ne）的核外电子数是？', options: ['9', '10', '20', '11'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 10。' },
    { content: '某Ne原子质子数为 10、中子数为 12，其质量数为？', options: ['21', '12', '23', '22'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 10 + 12 = 22。' },
    { content: '氖原子核内有 10 个质子和 12 个中子，质量数是？', options: ['21', '12', '23', '22'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 10 + 12 = 22。' },
    { content: '中性氖原子（²²Ne）的核外电子数是？', options: ['10', '12', '9', '22'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 10。' },
    { content: '某Na原子质子数为 11、中子数为 12，其质量数为？', options: ['23', '22', '12', '24'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 11 + 12 = 23。' },
    { content: '钠原子核内有 11 个质子和 12 个中子，质量数是？', options: ['23', '22', '12', '24'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 11 + 12 = 23。' },
    { content: '中性钠原子（²³Na）的核外电子数是？', options: ['10', '23', '11', '12'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 11。' },
    { content: '某Mg原子质子数为 12、中子数为 12，其质量数为？', options: ['23', '12', '25', '24'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 12 + 12 = 24。' },
    { content: '镁原子核内有 12 个质子和 12 个中子，质量数是？', options: ['23', '12', '25', '24'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 12 + 12 = 24。' },
    { content: '中性镁原子（²⁴Mg）的核外电子数是？', options: ['12', '13', '11', '24'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 12。' },
    { content: '某Mg原子质子数为 12、中子数为 13，其质量数为？', options: ['26', '13', '24', '25'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 12 + 13 = 25。' },
    { content: '镁原子核内有 12 个质子和 13 个中子，质量数是？', options: ['26', '13', '24', '25'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 12 + 13 = 25。' },
    { content: '中性镁原子（²⁵Mg）的核外电子数是？', options: ['25', '13', '11', '12'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 12。' },
    { content: '某Mg原子质子数为 12、中子数为 14，其质量数为？', options: ['26', '14', '25', '27'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 12 + 14 = 26。' },
    { content: '镁原子核内有 12 个质子和 14 个中子，质量数是？', options: ['26', '14', '25', '27'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 12 + 14 = 26。' },
    { content: '中性镁原子（²⁶Mg）的核外电子数是？', options: ['12', '13', '14', '26'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 12。' },
    { content: '某Al原子质子数为 13、中子数为 14，其质量数为？', options: ['14', '26', '28', '27'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 13 + 14 = 27。' },
    { content: '铝原子核内有 13 个质子和 14 个中子，质量数是？', options: ['14', '26', '28', '27'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 13 + 14 = 27。' },
    { content: '中性铝原子（²⁷Al）的核外电子数是？', options: ['14', '27', '13', '12'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 13。' },
    { content: '某Si原子质子数为 14、中子数为 14，其质量数为？', options: ['27', '14', '28', '29'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 14 + 14 = 28。' },
    { content: '硅原子核内有 14 个质子和 14 个中子，质量数是？', options: ['27', '14', '28', '29'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 14 + 14 = 28。' },
    { content: '中性硅原子（²⁸Si）的核外电子数是？', options: ['13', '15', '28', '14'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 14。' },
    { content: '某P原子质子数为 15、中子数为 16，其质量数为？', options: ['30', '32', '16', '31'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 15 + 16 = 31。' },
    { content: '磷原子核内有 15 个质子和 16 个中子，质量数是？', options: ['30', '32', '16', '31'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 15 + 16 = 31。' },
    { content: '中性磷原子（³¹P）的核外电子数是？', options: ['31', '14', '16', '15'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 15。' },
    { content: '某S原子质子数为 16、中子数为 16，其质量数为？', options: ['32', '33', '31', '16'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 16 + 16 = 32。' },
    { content: '硫原子核内有 16 个质子和 16 个中子，质量数是？', options: ['32', '33', '31', '16'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 16 + 16 = 32。' },
    { content: '中性硫原子（³²S）的核外电子数是？', options: ['15', '17', '16', '32'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 16。' },
    { content: '某S原子质子数为 16、中子数为 18，其质量数为？', options: ['35', '34', '18', '33'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 16 + 18 = 34。' },
    { content: '硫原子核内有 16 个质子和 18 个中子，质量数是？', options: ['35', '34', '18', '33'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 16 + 18 = 34。' },
    { content: '中性硫原子（³⁴S）的核外电子数是？', options: ['16', '18', '17', '34'], answer: 0, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 16。' },
    { content: '某Cl原子质子数为 17、中子数为 18，其质量数为？', options: ['18', '35', '34', '36'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 17 + 18 = 35。' },
    { content: '氯原子核内有 17 个质子和 18 个中子，质量数是？', options: ['18', '35', '34', '36'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 17 + 18 = 35。' },
    { content: '中性氯原子（³⁵Cl）的核外电子数是？', options: ['35', '18', '16', '17'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 17。' },
    { content: '某Cl原子质子数为 17、中子数为 20，其质量数为？', options: ['38', '36', '20', '37'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 17 + 20 = 37。' },
    { content: '氯原子核内有 17 个质子和 20 个中子，质量数是？', options: ['38', '36', '20', '37'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 17 + 20 = 37。' },
    { content: '中性氯原子（³⁷Cl）的核外电子数是？', options: ['20', '37', '17', '18'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 17。' },
    { content: '某Ar原子质子数为 18、中子数为 22，其质量数为？', options: ['39', '40', '41', '22'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 18 + 22 = 40。' },
    { content: '氩原子核内有 18 个质子和 22 个中子，质量数是？', options: ['39', '40', '41', '22'], answer: 1, explanation: '质量数 = 质子数 + 中子数 = 18 + 22 = 40。' },
    { content: '中性氩原子（⁴⁰Ar）的核外电子数是？', options: ['40', '17', '19', '18'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 18。' },
    { content: '某K原子质子数为 19、中子数为 20，其质量数为？', options: ['40', '20', '39', '38'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 19 + 20 = 39。' },
    { content: '钾原子核内有 19 个质子和 20 个中子，质量数是？', options: ['40', '20', '39', '38'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 19 + 20 = 39。' },
    { content: '中性钾原子（³⁹K）的核外电子数是？', options: ['18', '39', '19', '20'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 19。' },
    { content: '某Ca原子质子数为 20、中子数为 20，其质量数为？', options: ['40', '39', '20', '41'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 20 + 20 = 40。' },
    { content: '钙原子核内有 20 个质子和 20 个中子，质量数是？', options: ['40', '39', '20', '41'], answer: 0, explanation: '质量数 = 质子数 + 中子数 = 20 + 20 = 40。' },
    { content: '中性钙原子（⁴⁰Ca）的核外电子数是？', options: ['40', '21', '19', '20'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 20。' },
    { content: '某Fe原子质子数为 26、中子数为 30，其质量数为？', options: ['30', '55', '56', '57'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 26 + 30 = 56。' },
    { content: '铁原子核内有 26 个质子和 30 个中子，质量数是？', options: ['30', '55', '56', '57'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 26 + 30 = 56。' },
    { content: '中性铁原子（⁵⁶Fe）的核外电子数是？', options: ['27', '56', '26', '25'], answer: 2, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 26。' },
    { content: '某Cu原子质子数为 29、中子数为 34，其质量数为？', options: ['64', '62', '34', '63'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 29 + 34 = 63。' },
    { content: '铜原子核内有 29 个质子和 34 个中子，质量数是？', options: ['64', '62', '34', '63'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 29 + 34 = 63。' },
    { content: '中性铜原子（⁶³Cu）的核外电子数是？', options: ['30', '63', '34', '29'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 29。' },
    { content: '某Cu原子质子数为 29、中子数为 36，其质量数为？', options: ['66', '36', '65', '64'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 29 + 36 = 65。' },
    { content: '铜原子核内有 29 个质子和 36 个中子，质量数是？', options: ['66', '36', '65', '64'], answer: 2, explanation: '质量数 = 质子数 + 中子数 = 29 + 36 = 65。' },
    { content: '中性铜原子（⁶⁵Cu）的核外电子数是？', options: ['28', '36', '65', '29'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 29。' },
    { content: '某Ag原子质子数为 47、中子数为 60，其质量数为？', options: ['106', '108', '60', '107'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 47 + 60 = 107。' },
    { content: '银原子核内有 47 个质子和 60 个中子，质量数是？', options: ['106', '108', '60', '107'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 47 + 60 = 107。' },
    { content: '中性银原子（¹⁰⁷Ag）的核外电子数是？', options: ['60', '47', '46', '107'], answer: 1, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 47。' },
    { content: '某Ag原子质子数为 47、中子数为 62，其质量数为？', options: ['108', '110', '62', '109'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 47 + 62 = 109。' },
    { content: '银原子核内有 47 个质子和 62 个中子，质量数是？', options: ['108', '110', '62', '109'], answer: 3, explanation: '质量数 = 质子数 + 中子数 = 47 + 62 = 109。' },
    { content: '中性银原子（¹⁰⁹Ag）的核外电子数是？', options: ['46', '62', '109', '47'], answer: 3, explanation: '中性原子中：核外电子数 = 质子数 = 原子序数 = 47。' },
    { content: '在化学变化中能够再分的微粒是？', options: ['分子', '原子', '中子', '质子'], answer: 0, explanation: '化学变化中分子分裂成原子，原子重新组合；原子本身不再分。' },
    { content: '在化学变化中最小的微粒是？', options: ['分子', '质子', '原子', '电子'], answer: 2, explanation: '原子是化学变化中的最小粒子，反应前后种类和数目不变。' },
    { content: '由分子构成的物质中，保持其化学性质的最小微粒是？', options: ['原子', '元素', '离子', '分子'], answer: 3, explanation: '由分子构成的物质，分子是保持其化学性质的最小微粒。' },
    { content: '原子是由什么构成的？', options: ['中子和电子', '质子和电子', '原子核和核外电子', '分子和原子'], answer: 2, explanation: '原子 = 原子核（质子+中子）+ 核外电子。' },
    { content: '原子核是由什么构成的？', options: ['质子和中子', '分子和原子', '质子和电子', '中子和电子'], answer: 0, explanation: '普通氢原子（¹H）核内只有质子、没有中子。' },
    { content: '在原子中，下列关系正确的是？', options: ['质子数 = 核电荷数 = 核外电子数（中性原子）', '质子数 = 质量数', '电子数 = 中子数', '质子数 = 中子数'], answer: 0, explanation: '中性原子中质子数、核电荷数、核外电子数三者相等，都等于原子序数。' },
    { content: '原子失去电子后形成？', options: ['不带电的原子', '带负电的阴离子', '带正电的阳离子', '中子'], answer: 2, explanation: '失去电子（负电荷减少）后整体带正电，成为阳离子。' },
    { content: '原子得到电子后形成？', options: ['带正电的阳离子', '不带电的原子', '带负电的阴离子', '新元素'], answer: 2, explanation: '得到电子后负电荷多于正电荷，形成阴离子；质子数不变，元素种类不变。' },
    { content: '原子达到稳定结构时最外层电子数一般？', options: ['任意个数', '为 18 个', '为 8 个（第一层为 2 个）', '为 2 个'], answer: 2, explanation: '最外层 8 电子（氦为 2 电子）是稳定结构。' },
    { content: '稀有气体原子化学性质稳定是因为？', options: ['核内中子多', '电子层数多', '最外层已达稳定结构', '质量大'], answer: 2, explanation: '稀有气体最外层 8 电子（氦 2 电子），不易得失电子。' },
    { content: '湿衣服晾干、能闻到远处花香，说明微粒？', options: ['有质量', '体积很小', '在不断运动', '带电荷'], answer: 2, explanation: '扩散现象证明分子、原子在不断运动。' },
    { content: '水银温度计受热时水银柱上升，说明微粒（原子）？', options: ['质量变大', '间隔受热变大', '变成分子', '数目增多'], answer: 1, explanation: '热胀冷缩说明微粒间间隔随温度变化，微粒本身不变。' },
    { content: '1 个水分子是由？', options: ['氢气和氧气构成', '1 个氢原子和 2 个氧原子构成', '2 个氢原子和 1 个氧原子构成', '2 个氢元素和 1 个氧元素构成'], answer: 2, explanation: '分子由原子构成：H₂O 含 2 个 H 原子、1 个 O 原子；元素只论种类不论个数。' },
    { content: '下列关于原子中各微粒电性的说法正确的是？', options: ['质子带负电、中子带正电', '电子不带电', '质子带正电、中子不带电、电子带负电', '中子带负电'], answer: 2, explanation: '三种微粒的电性是原子电中性的基础。' },
  ],
  'atom_peak:2': [
    { content: '钠原子失去 1 个电子后形成的粒子是？', options: ['Na⁻', 'Na⁺', 'Ne', 'Na₂'], answer: 1, explanation: '失去 1 个带负电的电子，质子数比电子数多 1，形成阳离子 Na⁺。' },
    { content: '氯原子得到 1 个电子后形成的离子符号是？', options: ['Cl⁺', 'Cl⁻', 'Cl₂', 'Cl'], answer: 1, explanation: '得到 1 个电子形成带 1 个单位负电荷的阴离子 Cl⁻。' },
    { content: '质子数相同而中子数不同的同一元素的不同原子互称？', options: ['同素异形体', '同位素', '同分异构体', '同系物'], answer: 1, explanation: '如碳-12 与碳-14 质子数均为 6、中子数不同，互为同位素。' },
    { content: '某元素原子核外电子排布为 2、8、8，其原子序数是？', options: ['8', '16', '18', '20'], answer: 2, explanation: '核外电子总数 = 2+8+8 = 18，中性原子原子序数 = 18（氩）。' },
    { content: '镁离子 Mg²⁺ 的核外电子数是？', options: ['10', '12', '14', '2'], answer: 0, explanation: '镁原子序数 12，失去 2 个电子后剩 10 个电子，与氖原子电子排布相同。' },
    { content: '离子是？', options: ['带电的原子或原子团', '不带电的分子', '原子核', '新的元素'], answer: 0, explanation: '原子得失电子后形成带电的离子。' },
    { content: '钠原子失去一个电子后变成？', options: ['Na+', 'Na-', 'Ne', 'Mg+'], answer: 0, explanation: '钠失去最外层 1 个电子成为带正电的钠离子 Na+。' },
    { content: '化学变化中一定改变的是？', options: ['分子的种类', '原子的数目', '元素的种类', '原子核'], answer: 0, explanation: '化学变化的本质是分子分解为原子、原子重组为新分子，分子种类必变。' },
    { content: '分子与原子的本质区别是？', options: ['化学变化中分子可分而原子不可分', '分子大原子小', '分子运动原子不动', '分子能构成物质'], answer: 0, explanation: '在化学变化中分子可以再分，原子是化学变化的最小粒子。' },
    { content: '决定原子质量的主要粒子是？', options: ['质子和中子', '电子', '质子和电子', '中子和电子'], answer: 0, explanation: '电子质量极小可忽略，原子质量主要由质子和中子贡献。' },
    { content: '最外层电子数决定原子的？', options: ['化学性质', '原子序数', '元素类别', '质量数'], answer: 0, explanation: '最外层电子数决定原子在化学反应中的行为，即化学性质。' },
    { content: '碳-12 与碳-14 互称为？', options: ['同位素', '同素异形体', '同分异构体', '同一种核素'], answer: 0, explanation: '二者质子数同为 6、中子数分别为 6 和 8，是碳元素的不同原子，互称同位素。' },
    { content: '同位素原子之间的差异在于？', options: ['质子数相同、中子数不同', '质子数不同、中子数相同', '核外电子数不同', '化学性质完全不同'], answer: 0, explanation: '同位素属于同一元素，质子数相同而中子数不同，电子排布相同故化学性质几乎一样。' },
    { content: '质量数 A、质子数 Z 与中子数 N 的关系是？', options: ['A = Z + N', 'A = Z − N', 'A = N − Z', 'A = Z × N'], answer: 0, explanation: '质量数 = 质子数 + 中子数，记作 A = Z + N。' },
    { content: '钠原子失去 1 个电子形成 Na⁺ 后，一定不变的是？', options: ['质子数', '核外电子数', '所带电荷', '化学性质'], answer: 0, explanation: '得失电子只改变核外电子数与电荷，质子数（元素种类）不变，但化学性质变化很大。' },
    { content: '氯原子（质子数 17）得到 1 个电子形成 Cl⁻，其核外电子数为？', options: ['18', '16', '17', '19'], answer: 0, explanation: '中性氯原子有 17 个电子，得 1 个电子后为 18 个，达到氩的稳定结构。' },
    { content: '决定元素种类的是原子的？', options: ['质子数（核电荷数）', '中子数', '最外层电子数', '质量数'], answer: 0, explanation: '元素是具有相同核电荷数（质子数）的一类原子的总称。' },
    { content: '金刚石与石墨互称为？', options: ['同素异形体', '同位素', '同分异构体', '同系物'], answer: 0, explanation: '二者都是碳元素形成的不同单质，属于同素异形体。' },
    { content: '某原子质子数为 6、中子数为 8，其质量数为？', options: ['14', '6', '8', '2'], answer: 0, explanation: '质量数 = 6 + 8 = 14，即碳-14（¹⁴C）。' },
    { content: '某H原子的质子数为 1、质量数为 2，其中子数为？', options: ['1.5', '1', '0.5', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 2 − 1 = 1。' },
    { content: '已知H原子核内有 1 个质子，质量数为 2，该原子中子数是？', options: ['1.5', '1', '0.5', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 2 − 1 = 1。' },
    { content: '氢原子（²H）核内的中子数是？', options: ['1.5', '1', '0.5', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 2 − 1 = 1。' },
    { content: '某H原子的质子数为 1、质量数为 3，其中子数为？', options: ['1', '2', '3', '4'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 3 − 1 = 2。' },
    { content: '已知H原子核内有 1 个质子，质量数为 3，该原子中子数是？', options: ['1', '2', '3', '4'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 3 − 1 = 2。' },
    { content: '氢原子（³H）核内的中子数是？', options: ['1', '2', '3', '4'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 3 − 1 = 2。' },
    { content: '某He原子的质子数为 2、质量数为 3，其中子数为？', options: ['3', '1', '0.5', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 3 − 2 = 1。' },
    { content: '已知He原子核内有 2 个质子，质量数为 3，该原子中子数是？', options: ['3', '1', '0.5', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 3 − 2 = 1。' },
    { content: '氦原子（³He）核内的中子数是？', options: ['3', '1', '0.5', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 3 − 2 = 1。' },
    { content: '某He原子的质子数为 2、质量数为 4，其中子数为？', options: ['3', '1', '4', '2'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 4 − 2 = 2。' },
    { content: '已知He原子核内有 2 个质子，质量数为 4，该原子中子数是？', options: ['3', '1', '4', '2'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 4 − 2 = 2。' },
    { content: '氦原子（⁴He）核内的中子数是？', options: ['3', '1', '4', '2'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 4 − 2 = 2。' },
    { content: '某Li原子的质子数为 3、质量数为 6，其中子数为？', options: ['6', '3', '4', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 6 − 3 = 3。' },
    { content: '已知Li原子核内有 3 个质子，质量数为 6，该原子中子数是？', options: ['6', '3', '4', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 6 − 3 = 3。' },
    { content: '锂原子（⁶Li）核内的中子数是？', options: ['6', '3', '4', '2'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 6 − 3 = 3。' },
    { content: '某Li原子的质子数为 3、质量数为 7，其中子数为？', options: ['3', '4', '7', '5'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 7 − 3 = 4。' },
    { content: '已知Li原子核内有 3 个质子，质量数为 7，该原子中子数是？', options: ['3', '4', '7', '5'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 7 − 3 = 4。' },
    { content: '锂原子（⁷Li）核内的中子数是？', options: ['3', '4', '7', '5'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 7 − 3 = 4。' },
    { content: '某Be原子的质子数为 4、质量数为 9，其中子数为？', options: ['9', '6', '4', '5'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 9 − 4 = 5。' },
    { content: '已知Be原子核内有 4 个质子，质量数为 9，该原子中子数是？', options: ['9', '6', '4', '5'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 9 − 4 = 5。' },
    { content: '铍原子（⁹Be）核内的中子数是？', options: ['9', '6', '4', '5'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 9 − 4 = 5。' },
    { content: '某B原子的质子数为 5、质量数为 10，其中子数为？', options: ['6', '5', '4', '10'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 10 − 5 = 5。' },
    { content: '已知B原子核内有 5 个质子，质量数为 10，该原子中子数是？', options: ['6', '5', '4', '10'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 10 − 5 = 5。' },
    { content: '硼原子（¹⁰B）核内的中子数是？', options: ['6', '5', '4', '10'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 10 − 5 = 5。' },
    { content: '某B原子的质子数为 5、质量数为 11，其中子数为？', options: ['6', '10', '5', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 11 − 5 = 6。' },
    { content: '已知B原子核内有 5 个质子，质量数为 11，该原子中子数是？', options: ['6', '10', '5', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 11 − 5 = 6。' },
    { content: '硼原子（¹¹B）核内的中子数是？', options: ['6', '10', '5', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 11 − 5 = 6。' },
    { content: '某C原子的质子数为 6、质量数为 12，其中子数为？', options: ['6', '5', '7', '12'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 12 − 6 = 6。' },
    { content: '已知C原子核内有 6 个质子，质量数为 12，该原子中子数是？', options: ['6', '5', '7', '12'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 12 − 6 = 6。' },
    { content: '碳原子（¹²C）核内的中子数是？', options: ['6', '5', '7', '12'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 12 − 6 = 6。' },
    { content: '某C原子的质子数为 6、质量数为 13，其中子数为？', options: ['7', '6', '8', '13'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 13 − 6 = 7。' },
    { content: '已知C原子核内有 6 个质子，质量数为 13，该原子中子数是？', options: ['7', '6', '8', '13'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 13 − 6 = 7。' },
    { content: '碳原子（¹³C）核内的中子数是？', options: ['7', '6', '8', '13'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 13 − 6 = 7。' },
    { content: '某C原子的质子数为 6、质量数为 14，其中子数为？', options: ['14', '9', '8', '12'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 14 − 6 = 8。' },
    { content: '已知C原子核内有 6 个质子，质量数为 14，该原子中子数是？', options: ['14', '9', '8', '12'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 14 − 6 = 8。' },
    { content: '碳原子（¹⁴C）核内的中子数是？', options: ['14', '9', '8', '12'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 14 − 6 = 8。' },
    { content: '某N原子的质子数为 7、质量数为 14，其中子数为？', options: ['8', '6', '14', '7'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 14 − 7 = 7。' },
    { content: '已知N原子核内有 7 个质子，质量数为 14，该原子中子数是？', options: ['8', '6', '14', '7'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 14 − 7 = 7。' },
    { content: '氮原子（¹⁴N）核内的中子数是？', options: ['8', '6', '14', '7'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 14 − 7 = 7。' },
    { content: '某N原子的质子数为 7、质量数为 15，其中子数为？', options: ['15', '7', '8', '14'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 15 − 7 = 8。' },
    { content: '已知N原子核内有 7 个质子，质量数为 15，该原子中子数是？', options: ['15', '7', '8', '14'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 15 − 7 = 8。' },
    { content: '氮原子（¹⁵N）核内的中子数是？', options: ['15', '7', '8', '14'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 15 − 7 = 8。' },
    { content: '某O原子的质子数为 8、质量数为 16，其中子数为？', options: ['16', '9', '8', '7'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 16 − 8 = 8。' },
    { content: '已知O原子核内有 8 个质子，质量数为 16，该原子中子数是？', options: ['16', '9', '8', '7'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 16 − 8 = 8。' },
    { content: '氧原子（¹⁶O）核内的中子数是？', options: ['16', '9', '8', '7'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 16 − 8 = 8。' },
    { content: '某O原子的质子数为 8、质量数为 17，其中子数为？', options: ['16', '17', '8', '9'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 17 − 8 = 9。' },
    { content: '已知O原子核内有 8 个质子，质量数为 17，该原子中子数是？', options: ['16', '17', '8', '9'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 17 − 8 = 9。' },
    { content: '氧原子（¹⁷O）核内的中子数是？', options: ['16', '17', '8', '9'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 17 − 8 = 9。' },
    { content: '某O原子的质子数为 8、质量数为 18，其中子数为？', options: ['16', '18', '8', '10'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 18 − 8 = 10。' },
    { content: '已知O原子核内有 8 个质子，质量数为 18，该原子中子数是？', options: ['16', '18', '8', '10'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 18 − 8 = 10。' },
    { content: '氧原子（¹⁸O）核内的中子数是？', options: ['16', '18', '8', '10'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 18 − 8 = 10。' },
    { content: '某F原子的质子数为 9、质量数为 19，其中子数为？', options: ['10', '18', '19', '9'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 19 − 9 = 10。' },
    { content: '已知F原子核内有 9 个质子，质量数为 19，该原子中子数是？', options: ['10', '18', '19', '9'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 19 − 9 = 10。' },
    { content: '氟原子（¹⁹F）核内的中子数是？', options: ['10', '18', '19', '9'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 19 − 9 = 10。' },
    { content: '某Ne原子的质子数为 10、质量数为 20，其中子数为？', options: ['10', '9', '20', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 20 − 10 = 10。' },
    { content: '已知Ne原子核内有 10 个质子，质量数为 20，该原子中子数是？', options: ['10', '9', '20', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 20 − 10 = 10。' },
    { content: '氖原子（²⁰Ne）核内的中子数是？', options: ['10', '9', '20', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 20 − 10 = 10。' },
    { content: '某Ne原子的质子数为 10、质量数为 22，其中子数为？', options: ['13', '11', '12', '10'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 22 − 10 = 12。' },
    { content: '已知Ne原子核内有 10 个质子，质量数为 22，该原子中子数是？', options: ['13', '11', '12', '10'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 22 − 10 = 12。' },
    { content: '氖原子（²²Ne）核内的中子数是？', options: ['13', '11', '12', '10'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 22 − 10 = 12。' },
    { content: '某Na原子的质子数为 11、质量数为 23，其中子数为？', options: ['23', '11', '12', '22'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 23 − 11 = 12。' },
    { content: '已知Na原子核内有 11 个质子，质量数为 23，该原子中子数是？', options: ['23', '11', '12', '22'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 23 − 11 = 12。' },
    { content: '钠原子（²³Na）核内的中子数是？', options: ['23', '11', '12', '22'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 23 − 11 = 12。' },
    { content: '某Mg原子的质子数为 12、质量数为 24，其中子数为？', options: ['12', '13', '24', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 24 − 12 = 12。' },
    { content: '已知Mg原子核内有 12 个质子，质量数为 24，该原子中子数是？', options: ['12', '13', '24', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 24 − 12 = 12。' },
    { content: '镁原子（²⁴Mg）核内的中子数是？', options: ['12', '13', '24', '11'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 24 − 12 = 12。' },
    { content: '某Mg原子的质子数为 12、质量数为 25，其中子数为？', options: ['12', '25', '14', '13'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 25 − 12 = 13。' },
    { content: '已知Mg原子核内有 12 个质子，质量数为 25，该原子中子数是？', options: ['12', '25', '14', '13'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 25 − 12 = 13。' },
    { content: '镁原子（²⁵Mg）核内的中子数是？', options: ['12', '25', '14', '13'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 25 − 12 = 13。' },
    { content: '某Mg原子的质子数为 12、质量数为 26，其中子数为？', options: ['24', '14', '26', '12'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 26 − 12 = 14。' },
    { content: '已知Mg原子核内有 12 个质子，质量数为 26，该原子中子数是？', options: ['24', '14', '26', '12'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 26 − 12 = 14。' },
    { content: '镁原子（²⁶Mg）核内的中子数是？', options: ['24', '14', '26', '12'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 26 − 12 = 14。' },
    { content: '某Al原子的质子数为 13、质量数为 27，其中子数为？', options: ['14', '27', '15', '26'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 27 − 13 = 14。' },
    { content: '已知Al原子核内有 13 个质子，质量数为 27，该原子中子数是？', options: ['14', '27', '15', '26'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 27 − 13 = 14。' },
    { content: '铝原子（²⁷Al）核内的中子数是？', options: ['14', '27', '15', '26'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 27 − 13 = 14。' },
    { content: '某Si原子的质子数为 14、质量数为 28，其中子数为？', options: ['13', '28', '14', '15'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 28 − 14 = 14。' },
    { content: '已知Si原子核内有 14 个质子，质量数为 28，该原子中子数是？', options: ['13', '28', '14', '15'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 28 − 14 = 14。' },
    { content: '硅原子（²⁸Si）核内的中子数是？', options: ['13', '28', '14', '15'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 28 − 14 = 14。' },
    { content: '某P原子的质子数为 15、质量数为 31，其中子数为？', options: ['15', '31', '30', '16'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 31 − 15 = 16。' },
    { content: '已知P原子核内有 15 个质子，质量数为 31，该原子中子数是？', options: ['15', '31', '30', '16'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 31 − 15 = 16。' },
    { content: '磷原子（³¹P）核内的中子数是？', options: ['15', '31', '30', '16'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 31 − 15 = 16。' },
    { content: '某S原子的质子数为 16、质量数为 32，其中子数为？', options: ['32', '16', '15', '17'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 32 − 16 = 16。' },
    { content: '已知S原子核内有 16 个质子，质量数为 32，该原子中子数是？', options: ['32', '16', '15', '17'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 32 − 16 = 16。' },
    { content: '硫原子（³²S）核内的中子数是？', options: ['32', '16', '15', '17'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 32 − 16 = 16。' },
    { content: '某S原子的质子数为 16、质量数为 34，其中子数为？', options: ['34', '32', '18', '16'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 34 − 16 = 18。' },
    { content: '已知S原子核内有 16 个质子，质量数为 34，该原子中子数是？', options: ['34', '32', '18', '16'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 34 − 16 = 18。' },
    { content: '硫原子（³⁴S）核内的中子数是？', options: ['34', '32', '18', '16'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 34 − 16 = 18。' },
    { content: '某Cl原子的质子数为 17、质量数为 35，其中子数为？', options: ['34', '17', '18', '35'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 35 − 17 = 18。' },
    { content: '已知Cl原子核内有 17 个质子，质量数为 35，该原子中子数是？', options: ['34', '17', '18', '35'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 35 − 17 = 18。' },
    { content: '氯原子（³⁵Cl）核内的中子数是？', options: ['34', '17', '18', '35'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 35 − 17 = 18。' },
    { content: '某Cl原子的质子数为 17、质量数为 37，其中子数为？', options: ['17', '20', '21', '37'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 37 − 17 = 20。' },
    { content: '已知Cl原子核内有 17 个质子，质量数为 37，该原子中子数是？', options: ['17', '20', '21', '37'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 37 − 17 = 20。' },
    { content: '氯原子（³⁷Cl）核内的中子数是？', options: ['17', '20', '21', '37'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 37 − 17 = 20。' },
    { content: '某Ar原子的质子数为 18、质量数为 40，其中子数为？', options: ['21', '36', '22', '40'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 40 − 18 = 22。' },
    { content: '已知Ar原子核内有 18 个质子，质量数为 40，该原子中子数是？', options: ['21', '36', '22', '40'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 40 − 18 = 22。' },
    { content: '氩原子（⁴⁰Ar）核内的中子数是？', options: ['21', '36', '22', '40'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 40 − 18 = 22。' },
    { content: '某K原子的质子数为 19、质量数为 39，其中子数为？', options: ['39', '20', '21', '19'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 39 − 19 = 20。' },
    { content: '已知K原子核内有 19 个质子，质量数为 39，该原子中子数是？', options: ['39', '20', '21', '19'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 39 − 19 = 20。' },
    { content: '钾原子（³⁹K）核内的中子数是？', options: ['39', '20', '21', '19'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 39 − 19 = 20。' },
    { content: '某Ca原子的质子数为 20、质量数为 40，其中子数为？', options: ['19', '20', '21', '40'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 40 − 20 = 20。' },
    { content: '已知Ca原子核内有 20 个质子，质量数为 40，该原子中子数是？', options: ['19', '20', '21', '40'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 40 − 20 = 20。' },
    { content: '钙原子（⁴⁰Ca）核内的中子数是？', options: ['19', '20', '21', '40'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 40 − 20 = 20。' },
    { content: '某Fe原子的质子数为 26、质量数为 56，其中子数为？', options: ['56', '29', '31', '30'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 56 − 26 = 30。' },
    { content: '已知Fe原子核内有 26 个质子，质量数为 56，该原子中子数是？', options: ['56', '29', '31', '30'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 56 − 26 = 30。' },
    { content: '铁原子（⁵⁶Fe）核内的中子数是？', options: ['56', '29', '31', '30'], answer: 3, explanation: '中子数 = 质量数 − 质子数 = 56 − 26 = 30。' },
    { content: '某Cu原子的质子数为 29、质量数为 63，其中子数为？', options: ['34', '63', '35', '33'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 63 − 29 = 34。' },
    { content: '已知Cu原子核内有 29 个质子，质量数为 63，该原子中子数是？', options: ['34', '63', '35', '33'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 63 − 29 = 34。' },
    { content: '铜原子（⁶³Cu）核内的中子数是？', options: ['34', '63', '35', '33'], answer: 0, explanation: '中子数 = 质量数 − 质子数 = 63 − 29 = 34。' },
    { content: '某Cu原子的质子数为 29、质量数为 65，其中子数为？', options: ['29', '35', '36', '37'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 65 − 29 = 36。' },
    { content: '已知Cu原子核内有 29 个质子，质量数为 65，该原子中子数是？', options: ['29', '35', '36', '37'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 65 − 29 = 36。' },
    { content: '铜原子（⁶⁵Cu）核内的中子数是？', options: ['29', '35', '36', '37'], answer: 2, explanation: '中子数 = 质量数 − 质子数 = 65 − 29 = 36。' },
    { content: '某Ag原子的质子数为 47、质量数为 107，其中子数为？', options: ['107', '60', '47', '94'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 107 − 47 = 60。' },
    { content: '已知Ag原子核内有 47 个质子，质量数为 107，该原子中子数是？', options: ['107', '60', '47', '94'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 107 − 47 = 60。' },
    { content: '银原子（¹⁰⁷Ag）核内的中子数是？', options: ['107', '60', '47', '94'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 107 − 47 = 60。' },
    { content: '某Ag原子的质子数为 47、质量数为 109，其中子数为？', options: ['109', '62', '61', '47'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 109 − 47 = 62。' },
    { content: '已知Ag原子核内有 47 个质子，质量数为 109，该原子中子数是？', options: ['109', '62', '61', '47'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 109 − 47 = 62。' },
    { content: '银原子（¹⁰⁹Ag）核内的中子数是？', options: ['109', '62', '61', '47'], answer: 1, explanation: '中子数 = 质量数 − 质子数 = 109 − 47 = 62。' },
    { content: '核素符号 ¹⁴C 中左上角的「14」表示？', options: ['碳原子的质量数', '碳原子的质子数', '碳的相对原子质量', '碳原子的中子数'], answer: 0, explanation: '¹⁴C 左上角 14 是质量数（质子数 6 + 中子数 8）。' },
    { content: '钠原子的质子数为 11，形成 Na⁺ 后核外电子数是？', options: ['12', '10', '11', '13'], answer: 1, explanation: '阳离子 Na⁺：11 − 1 = 10 个电子。' },
    { content: '钠原子失去 1 个电子形成 Na⁺，该离子的核外电子数为？', options: ['12', '10', '11', '13'], answer: 1, explanation: '阳离子 Na⁺：11 − 1 = 10 个电子。' },
    { content: '与钠原子相比，Na⁺的核外电子数？', options: ['少 1 个', '不变', '多 1 个', '多 2 个'], answer: 0, explanation: '钠原子失去 1 个电子：电子数比中性原子少 1 个。' },
    { content: '镁原子的质子数为 12，形成 Mg²⁺ 后核外电子数是？', options: ['11', '9', '10', '14'], answer: 2, explanation: '阳离子 Mg²⁺：12 − 2 = 10 个电子。' },
    { content: '镁原子失去 2 个电子形成 Mg²⁺，该离子的核外电子数为？', options: ['11', '9', '10', '14'], answer: 2, explanation: '阳离子 Mg²⁺：12 − 2 = 10 个电子。' },
    { content: '与镁原子相比，Mg²⁺的核外电子数？', options: ['多 3 个', '多 1 个', '不变', '少 2 个'], answer: 3, explanation: '镁原子失去 2 个电子：电子数比中性原子少 2 个。' },
    { content: '铝原子的质子数为 13，形成 Al³⁺ 后核外电子数是？', options: ['16', '10', '11', '13'], answer: 1, explanation: '阳离子 Al³⁺：13 − 3 = 10 个电子。' },
    { content: '铝原子失去 3 个电子形成 Al³⁺，该离子的核外电子数为？', options: ['16', '10', '11', '13'], answer: 1, explanation: '阳离子 Al³⁺：13 − 3 = 10 个电子。' },
    { content: '与铝原子相比，Al³⁺的核外电子数？', options: ['不变', '少 3 个', '多 4 个', '多 1 个'], answer: 1, explanation: '铝原子失去 3 个电子：电子数比中性原子少 3 个。' },
    { content: '钾原子的质子数为 19，形成 K⁺ 后核外电子数是？', options: ['19', '21', '17', '18'], answer: 3, explanation: '阳离子 K⁺：19 − 1 = 18 个电子。' },
    { content: '钾原子失去 1 个电子形成 K⁺，该离子的核外电子数为？', options: ['19', '21', '17', '18'], answer: 3, explanation: '阳离子 K⁺：19 − 1 = 18 个电子。' },
    { content: '与钾原子相比，K⁺的核外电子数？', options: ['多 1 个', '少 1 个', '不变', '多 2 个'], answer: 1, explanation: '钾原子失去 1 个电子：电子数比中性原子少 1 个。' },
    { content: '钙原子的质子数为 20，形成 Ca²⁺ 后核外电子数是？', options: ['18', '22', '17', '19'], answer: 0, explanation: '阳离子 Ca²⁺：20 − 2 = 18 个电子。' },
    { content: '钙原子失去 2 个电子形成 Ca²⁺，该离子的核外电子数为？', options: ['18', '22', '17', '19'], answer: 0, explanation: '阳离子 Ca²⁺：20 − 2 = 18 个电子。' },
    { content: '与钙原子相比，Ca²⁺的核外电子数？', options: ['不变', '多 3 个', '少 2 个', '多 1 个'], answer: 2, explanation: '钙原子失去 2 个电子：电子数比中性原子少 2 个。' },
    { content: '铁原子的质子数为 26，形成 Fe³⁺ 后核外电子数是？', options: ['29', '23', '24', '26'], answer: 1, explanation: '阳离子 Fe³⁺：26 − 3 = 23 个电子。' },
    { content: '铁原子失去 3 个电子形成 Fe³⁺，该离子的核外电子数为？', options: ['29', '23', '24', '26'], answer: 1, explanation: '阳离子 Fe³⁺：26 − 3 = 23 个电子。' },
    { content: '与铁原子相比，Fe³⁺的核外电子数？', options: ['多 4 个', '不变', '少 3 个', '多 1 个'], answer: 2, explanation: '铁原子失去 3 个电子：电子数比中性原子少 3 个。' },
    { content: '铁原子的质子数为 26，形成 Fe²⁺ 后核外电子数是？', options: ['23', '26', '28', '24'], answer: 3, explanation: '阳离子 Fe²⁺：26 − 2 = 24 个电子。' },
    { content: '铁原子失去 2 个电子形成 Fe²⁺，该离子的核外电子数为？', options: ['23', '26', '28', '24'], answer: 3, explanation: '阳离子 Fe²⁺：26 − 2 = 24 个电子。' },
    { content: '与铁原子相比，Fe²⁺的核外电子数？', options: ['多 3 个', '多 1 个', '不变', '少 2 个'], answer: 3, explanation: '铁原子失去 2 个电子：电子数比中性原子少 2 个。' },
    { content: '铜原子的质子数为 29，形成 Cu²⁺ 后核外电子数是？', options: ['26', '28', '29', '27'], answer: 3, explanation: '阳离子 Cu²⁺：29 − 2 = 27 个电子。' },
    { content: '铜原子失去 2 个电子形成 Cu²⁺，该离子的核外电子数为？', options: ['26', '28', '29', '27'], answer: 3, explanation: '阳离子 Cu²⁺：29 − 2 = 27 个电子。' },
    { content: '与铜原子相比，Cu²⁺的核外电子数？', options: ['多 3 个', '少 2 个', '不变', '多 1 个'], answer: 1, explanation: '铜原子失去 2 个电子：电子数比中性原子少 2 个。' },
    { content: '锌原子的质子数为 30，形成 Zn²⁺ 后核外电子数是？', options: ['27', '30', '32', '28'], answer: 3, explanation: '阳离子 Zn²⁺：30 − 2 = 28 个电子。' },
    { content: '锌原子失去 2 个电子形成 Zn²⁺，该离子的核外电子数为？', options: ['27', '30', '32', '28'], answer: 3, explanation: '阳离子 Zn²⁺：30 − 2 = 28 个电子。' },
    { content: '与锌原子相比，Zn²⁺的核外电子数？', options: ['多 1 个', '少 2 个', '不变', '多 3 个'], answer: 1, explanation: '锌原子失去 2 个电子：电子数比中性原子少 2 个。' },
    { content: '银原子的质子数为 47，形成 Ag⁺ 后核外电子数是？', options: ['49', '47', '46', '48'], answer: 2, explanation: '阳离子 Ag⁺：47 − 1 = 46 个电子。' },
    { content: '银原子失去 1 个电子形成 Ag⁺，该离子的核外电子数为？', options: ['49', '47', '46', '48'], answer: 2, explanation: '阳离子 Ag⁺：47 − 1 = 46 个电子。' },
    { content: '与银原子相比，Ag⁺的核外电子数？', options: ['多 1 个', '少 1 个', '多 2 个', '不变'], answer: 1, explanation: '银原子失去 1 个电子：电子数比中性原子少 1 个。' },
    { content: '钡原子的质子数为 56，形成 Ba²⁺ 后核外电子数是？', options: ['58', '54', '53', '56'], answer: 1, explanation: '阳离子 Ba²⁺：56 − 2 = 54 个电子。' },
    { content: '钡原子失去 2 个电子形成 Ba²⁺，该离子的核外电子数为？', options: ['58', '54', '53', '56'], answer: 1, explanation: '阳离子 Ba²⁺：56 − 2 = 54 个电子。' },
    { content: '与钡原子相比，Ba²⁺的核外电子数？', options: ['多 3 个', '不变', '少 2 个', '多 1 个'], answer: 2, explanation: '钡原子失去 2 个电子：电子数比中性原子少 2 个。' },
    { content: '氯原子的质子数为 17，形成 Cl⁻ 后核外电子数是？', options: ['19', '18', '16', '17'], answer: 1, explanation: '阴离子 Cl⁻：17 + 1 = 18 个电子。' },
    { content: '氯原子得到 1 个电子形成 Cl⁻，该离子的核外电子数为？', options: ['19', '18', '16', '17'], answer: 1, explanation: '阴离子 Cl⁻：17 + 1 = 18 个电子。' },
    { content: '与氯原子相比，Cl⁻的核外电子数？', options: ['少 2 个', '少 1 个', '不变', '多 1 个'], answer: 3, explanation: '氯原子得到 1 个电子：电子数比中性原子多 1 个。' },
    { content: '氧原子的质子数为 8，形成 O²⁻ 后核外电子数是？', options: ['10', '8', '11', '6'], answer: 0, explanation: '阴离子 O²⁻：8 + 2 = 10 个电子。' },
    { content: '氧原子得到 2 个电子形成 O²⁻，该离子的核外电子数为？', options: ['10', '8', '11', '6'], answer: 0, explanation: '阴离子 O²⁻：8 + 2 = 10 个电子。' },
    { content: '与氧原子相比，O²⁻的核外电子数？', options: ['少 3 个', '少 1 个', '不变', '多 2 个'], answer: 3, explanation: '氧原子得到 2 个电子：电子数比中性原子多 2 个。' },
    { content: '硫原子的质子数为 16，形成 S²⁻ 后核外电子数是？', options: ['18', '14', '16', '17'], answer: 0, explanation: '阴离子 S²⁻：16 + 2 = 18 个电子。' },
    { content: '硫原子得到 2 个电子形成 S²⁻，该离子的核外电子数为？', options: ['18', '14', '16', '17'], answer: 0, explanation: '阴离子 S²⁻：16 + 2 = 18 个电子。' },
    { content: '与硫原子相比，S²⁻的核外电子数？', options: ['多 2 个', '少 1 个', '不变', '少 3 个'], answer: 0, explanation: '硫原子得到 2 个电子：电子数比中性原子多 2 个。' },
    { content: '氟原子的质子数为 9，形成 F⁻ 后核外电子数是？', options: ['10', '8', '9', '11'], answer: 0, explanation: '阴离子 F⁻：9 + 1 = 10 个电子。' },
    { content: '氟原子得到 1 个电子形成 F⁻，该离子的核外电子数为？', options: ['10', '8', '9', '11'], answer: 0, explanation: '阴离子 F⁻：9 + 1 = 10 个电子。' },
    { content: '与氟原子相比，F⁻的核外电子数？', options: ['少 2 个', '不变', '少 1 个', '多 1 个'], answer: 3, explanation: '氟原子得到 1 个电子：电子数比中性原子多 1 个。' },
    { content: '溴原子的质子数为 35，形成 Br⁻ 后核外电子数是？', options: ['36', '34', '37', '35'], answer: 0, explanation: '阴离子 Br⁻：35 + 1 = 36 个电子。' },
    { content: '溴原子得到 1 个电子形成 Br⁻，该离子的核外电子数为？', options: ['36', '34', '37', '35'], answer: 0, explanation: '阴离子 Br⁻：35 + 1 = 36 个电子。' },
    { content: '与溴原子相比，Br⁻的核外电子数？', options: ['不变', '多 1 个', '少 1 个', '少 2 个'], answer: 1, explanation: '溴原子得到 1 个电子：电子数比中性原子多 1 个。' },
    { content: '氮原子的质子数为 7，形成 N³⁻ 后核外电子数是？', options: ['9', '11', '7', '10'], answer: 3, explanation: '阴离子 N³⁻：7 + 3 = 10 个电子。' },
    { content: '氮原子得到 3 个电子形成 N³⁻，该离子的核外电子数为？', options: ['9', '11', '7', '10'], answer: 3, explanation: '阴离子 N³⁻：7 + 3 = 10 个电子。' },
    { content: '与氮原子相比，N³⁻的核外电子数？', options: ['少 4 个', '少 1 个', '多 3 个', '不变'], answer: 2, explanation: '氮原子得到 3 个电子：电子数比中性原子多 3 个。' },
    { content: '分子和原子的本质区别是？', options: ['分子不断运动而原子静止', '分子大原子小', '在化学变化中分子可以再分而原子不能再分', '分子重原子轻'], answer: 2, explanation: '分子由原子构成，化学变化中分子分裂为原子；个别情况下原子比某些分子大，大小不是本质区别。' },
    { content: '化学变化的实质是？', options: ['原子核发生变化', '分子分解成原子，原子重新组合成新的分子', '原子被消灭并重新产生', '分子静止不动'], answer: 1, explanation: '化学变化中原子种类和数目不变，只是重新组合。' },
    { content: '相对原子质量的单位是？', options: ['千克', '「1」，通常省略不写', '克/摩尔', '克'], answer: 1, explanation: '相对原子质量是比值，国际单位为 1，一般不写出。' },
    { content: '由离子直接构成的物质是？', options: ['氯化钠', '铁', '氧气', '水'], answer: 0, explanation: '氯化钠由 Na⁺ 和 Cl⁻ 构成；水由分子构成，铁由原子构成。' },
    { content: '由原子直接构成的物质是？', options: ['二氧化碳', '氯化钠', '水', '铁'], answer: 3, explanation: '金属、稀有气体、金刚石等由原子直接构成。' },
    { content: '由分子构成的物质是？', options: ['铁', '氯化钠', '铜', '水'], answer: 3, explanation: '水由水分子构成；金属由原子构成，氯化钠由离子构成。' },
    { content: '同种分子构成的物质与不同种分子构成的物质分别是？', options: ['纯净物与混合物', '混合物与纯净物', '单质与化合物', '氧化物与酸'], answer: 0, explanation: '纯净物由同种分子（微粒）构成，混合物含多种分子（微粒）。' },
    { content: '分子只能保持物质的？', options: ['物理性质', '颜色和状态', '所有性质', '化学性质'], answer: 3, explanation: '由分子构成的物质，分子保持其化学性质；物理性质是大量分子聚集体表现的。' },
    { content: '下列关于分子性质的说法错误的是？', options: ['同种分子性质相同', '分子静止不动，温度改变不影响分子', '分子间有间隔', '分子不断运动'], answer: 1, explanation: '分子永远在运动，温度越高运动越快、间隔越大。' },
    { content: '下列各组物质互为同素异形体的是？', options: ['氨气和氮气', '水和冰', '二氧化碳和一氧化碳', '氧气和臭氧'], answer: 3, explanation: 'O₂ 与 O₃ 都是氧元素形成的不同单质，互为同素异形体；水和冰是同一种物质。' },
    { content: '金刚石和石墨物理性质差异很大的原因是？', options: ['碳原子的排列方式不同', '组成元素不同', '碳原子种类不同', '原子大小不同'], answer: 0, explanation: '二者都由碳元素组成，但原子排列（结构）不同，物理性质差别很大。' },
    { content: '下列都属于碳元素形成的单质的是？', options: ['金刚石、石墨、碳酸', '金刚石、木炭、一氧化碳', '金刚石、石墨、C₆₀', '石墨、活性炭、二氧化碳'], answer: 2, explanation: 'C₆₀ 与金刚石、石墨都是碳的同素异形体；碳酸、CO₂、CO 是化合物。' },
    { content: '下列关于 O₂ 和 O₃ 的说法正确的是？', options: ['两者是同一种物质', '两者是同素异形体，化学性质不完全相同', '两者是同位素', '两者化学性质完全相同'], answer: 1, explanation: 'O₂ 与 O₃ 都是氧元素的单质，结构不同，化学性质不完全相同。' },
    { content: '红磷和白磷的关系是？', options: ['互为同位素', '互为同分异构体', '互为同素异形体', '同一种物质'], answer: 2, explanation: '红磷与白磷都是磷元素形成的单质，互为同素异形体。' },
    { content: '同素异形体是指？', options: ['同种元素形成的不同单质', '组成相同的混合物', '同种元素的不同原子', '不同元素形成的化合物'], answer: 0, explanation: '关键词：同种元素、不同单质（如 O₂/O₃、金刚石/石墨）。' },
    { content: '二氧化碳和一氧化碳是同素异形体吗？', options: ['是，都是碳元素形成', '无法判断', '是，都含碳氧元素', '不是，它们都是化合物'], answer: 3, explanation: '同素异形体必须是单质，CO 与 CO₂ 都是化合物。' },
    { content: '氧气和液氧的关系是？', options: ['不同物质', '同位素', '同一种物质的不同状态', '同素异形体'], answer: 2, explanation: '液氧只是氧气的液态，化学组成相同，不是同素异形体。' },
    { content: '下列关于同素异形体的说法错误的是？', options: ['同素异形体由同种元素组成', '同素异形体都是单质', '同素异形体之间可以相互转化成化合物时元素改变', '同素异形体性质不完全相同'], answer: 2, explanation: '同素异形体相互转化仍是同种元素，元素不改变。' },
  ],
  'atom_peak:3': [
    { content: '某原子的质子数为 11、中子数为 12，其相对原子质量约为？', options: ['11', '12', '23', '24'], answer: 2, explanation: '相对原子质量 ≈ 质子数 + 中子数 = 11 + 12 = 23（钠）。' },
    { content: '某元素原子最外层电子数为 6，且有三个电子层，它在周期表中位于？', options: ['第二周期第ⅥA族', '第三周期第ⅥA族', '第三周期第ⅡA族', '第二周期第ⅦA族'], answer: 1, explanation: '三个电子层 → 第三周期；最外层 6 个电子 → 第ⅥA族（硫）。' },
    { content: '下列关于 Na 和 Na⁺ 的说法，正确的是？', options: ['质子数不同', '电子数相同', '化学性质相同', '核电荷数相同'], answer: 3, explanation: '原子变成离子只改变核外电子数，质子数（核电荷数）不变；二者化学性质差异很大。' },
    { content: '两种元素原子的质子数分别为 6 和 8，它们形成化合物的化学式可能是？', options: ['CO₂', 'NaCl', 'MgO', 'H₂O'], answer: 0, explanation: '6 号是碳、8 号是氧，可形成 CO 或 CO₂。' },
    { content: '已知某离子 X²⁻ 核外有 10 个电子，则 X 的原子序数为？', options: ['8', '10', '12', '14'], answer: 0, explanation: 'X²⁻ 比中性原子多 2 个电子，故中性原子电子数 = 10 - 2 = 8，原子序数为 8（氧）。' },
    { content: '原子的实际质量与相对原子质量的关系是？', options: ['相对原子质量是实际质量的比值', '完全相等', '无关', '成反比'], answer: 0, explanation: '相对原子质量 = 实际质量 ÷ (碳-12 原子质量 × 1/12) 的比值。' },
    { content: '同位素原子的区别在于？', options: ['中子数不同', '质子数不同', '元素符号不同', '电子数不同'], answer: 0, explanation: '同位素质子数相同、中子数不同。' },
    { content: '卢瑟福通过 α 粒子散射实验提出？', options: ['原子核式结构模型', '道尔顿实心球模型', '电子云模型', '葡萄干面包模型'], answer: 0, explanation: 'α 散射实验表明原子中心有一个很小的带正电的核。' },
    { content: '下列关于原子的说法错误的是？', options: ['原子一定比分子小', '原子由核与电子构成', '原子可以构成分子', '原子不带电'], answer: 0, explanation: '不能笼统说原子比分子小，如铁原子质量远大于氢分子；其余说法正确。' },
    { content: '核外电子分层排布的原因是？', options: ['能量不同', '质量不同', '电荷不同', '体积不同'], answer: 0, explanation: '电子能量不同，能量低的在离核近的层运动。' },
    { content: '化学变化中，原子的变化实质是？', options: ['最外层电子的得失或共用', '原子核分裂', '质子转移', '中子重组'], answer: 0, explanation: '化学变化只涉及核外电子（尤其是最外层）的得失或共用，原子核不变。' },
    { content: '¹²C 与 ¹⁴C 化学性质几乎相同，根本原因是？', options: ['质子数相同、核外电子排布相同', '中子数相同', '质量数相同', '相对原子质量相同'], answer: 0, explanation: '化学性质由最外层电子排布决定，同位素质子数与电子排布相同，故化学性质几乎一致。' },
    { content: '下列关于同位素的说法正确的是？', options: ['同位素是同一元素的不同原子', '同位素是不同元素的原子', '同位素的中子数一定相同', '同位素的质子数一定不同'], answer: 0, explanation: '同位素定义为质子数相同而中子数不同的同一元素的不同原子。' },
    { content: '某阳离子 R³⁺ 核外有 10 个电子、质量数为 27，其中子数为？', options: ['14', '13', '10', '17'], answer: 0, explanation: 'R³⁺ 说明质子数 = 10 + 3 = 13，中子数 = 质量数 − 质子数 = 27 − 13 = 14。' },
    { content: 'O₂ 与 O₃ 互称为？', options: ['同素异形体', '同位素', '同分异构体', '同一种物质'], answer: 0, explanation: '二者是氧元素形成的不同单质，性质不同，互称同素异形体。' },
    { content: '原子得失电子形成离子时，一定不发生改变的是？', options: ['质子数（元素种类）', '核外电子数', '所带电荷', '化学性质'], answer: 0, explanation: '离子化只涉及核外电子，原子核内质子数不变，元素种类不变。' },
    { content: '某元素两种同位素质量数 35、37，丰度分别为 75%、25%，其相对原子质量约为？', options: ['35.5', '36.0', '36.5', '35.0'], answer: 0, explanation: '35×75% + 37×25% = 26.25 + 9.25 = 35.5（即氯元素的近似相对原子质量）。' },
    { content: '下列关于核外电子排布的说法正确的是？', options: ['电子在分层排布的电子层中运动', '电子像行星沿固定圆形轨道运动', '原子核占据原子绝大部分体积', '中子带正电荷'], answer: 0, explanation: '电子在核外空间分层运动（电子层模型），并非经典固定轨道；原子核体积只占原子极小部分。' },
    { content: '质量数相同而质子数不同的两种原子互称为？', options: ['同量异位素（不同元素的核素）', '同位素', '同素异形体', '同一种核素'], answer: 0, explanation: '如 ¹⁴C 与 ¹⁴N 质量数同为 14 但质子数不同，属不同元素，称同量异位素，不是同位素。' },
    { content: '钠原子形成 Na⁺ 时，失去了几个电子？', options: ['2', '1', '3', '1.5'], answer: 1, explanation: 'Na⁺ 带 1 个单位正电荷：失去 1 个电子。' },
    { content: '镁原子形成 Mg²⁺ 时，失去了几个电子？', options: ['4', '3', '1', '2'], answer: 3, explanation: 'Mg²⁺ 带 2 个单位正电荷：失去 2 个电子。' },
    { content: '铝原子形成 Al³⁺ 时，失去了几个电子？', options: ['3', '4', '8', '2'], answer: 0, explanation: 'Al³⁺ 带 3 个单位正电荷：失去 3 个电子。' },
    { content: '钾原子形成 K⁺ 时，失去了几个电子？', options: ['1.5', '1', '2', '3'], answer: 1, explanation: 'K⁺ 带 1 个单位正电荷：失去 1 个电子。' },
    { content: '钙原子形成 Ca²⁺ 时，失去了几个电子？', options: ['2', '4', '1', '3'], answer: 0, explanation: 'Ca²⁺ 带 2 个单位正电荷：失去 2 个电子。' },
    { content: '铁原子形成 Fe³⁺ 时，失去了几个电子？', options: ['2', '4', '3', '8'], answer: 2, explanation: 'Fe³⁺ 带 3 个单位正电荷：失去 3 个电子。' },
    { content: '铁原子形成 Fe²⁺ 时，失去了几个电子？', options: ['4', '2', '3', '1'], answer: 1, explanation: 'Fe²⁺ 带 2 个单位正电荷：失去 2 个电子。' },
    { content: '铜原子形成 Cu²⁺ 时，失去了几个电子？', options: ['4', '1', '2', '3'], answer: 2, explanation: 'Cu²⁺ 带 2 个单位正电荷：失去 2 个电子。' },
    { content: '锌原子形成 Zn²⁺ 时，失去了几个电子？', options: ['3', '2', '1', '4'], answer: 1, explanation: 'Zn²⁺ 带 2 个单位正电荷：失去 2 个电子。' },
    { content: '某阳离子 R⁺ 核外有 10 个电子、质量数为 23，其中子数为？', options: ['12', '11', '10', '13'], answer: 0, explanation: '质子数 = 电子数 + 电荷数 = 11；中子数 = 23 − 11 = 12。' },
    { content: '某阳离子 R⁺ 核外有 10 个电子、质量数为 23，则 X 是什么元素？', options: ['钠', '氯', '钾', '钙'], answer: 0, explanation: '由电子数与电荷数求出质子数 = 11，即钠元素。' },
    { content: '某阳离子 R²⁺ 核外有 10 个电子、质量数为 24，其中子数为？', options: ['11', '12', '13', '14'], answer: 1, explanation: '质子数 = 电子数 + 电荷数 = 12；中子数 = 24 − 12 = 12。' },
    { content: '某阳离子 R²⁺ 核外有 10 个电子、质量数为 24，则 X 是什么元素？', options: ['氖', '钠', '镁', '钙'], answer: 2, explanation: '由电子数与电荷数求出质子数 = 12，即镁元素。' },
    { content: '某阳离子 R³⁺ 核外有 10 个电子、质量数为 27，则 X 是什么元素？', options: ['镁', '铝', '氧', '氖'], answer: 1, explanation: '由电子数与电荷数求出质子数 = 13，即铝元素。' },
    { content: '某阳离子 R⁺ 核外有 18 个电子、质量数为 39，其中子数为？', options: ['18', '20', '19', '21'], answer: 1, explanation: '质子数 = 电子数 + 电荷数 = 19；中子数 = 39 − 19 = 20。' },
    { content: '某阳离子 R⁺ 核外有 18 个电子、质量数为 39，则 X 是什么元素？', options: ['镁', '钙', '钾', '氟'], answer: 2, explanation: '由电子数与电荷数求出质子数 = 19，即钾元素。' },
    { content: '某阳离子 R²⁺ 核外有 18 个电子、质量数为 40，其中子数为？', options: ['21', '22', '20', '19'], answer: 2, explanation: '质子数 = 电子数 + 电荷数 = 20；中子数 = 40 − 20 = 20。' },
    { content: '某阳离子 R²⁺ 核外有 18 个电子、质量数为 40，则 X 是什么元素？', options: ['钙', '氖', '铝', '氟'], answer: 0, explanation: '由电子数与电荷数求出质子数 = 20，即钙元素。' },
    { content: '某阴离子 R⁻ 核外有 18 个电子、质量数为 35，其中子数为？', options: ['17', '36', '19', '18'], answer: 3, explanation: '质子数 = 电子数 − 电荷数 = 17；中子数 = 35 − 17 = 18。' },
    { content: '某阴离子 R⁻ 核外有 18 个电子、质量数为 35，则 X 是什么元素？', options: ['钙', '氟', '钾', '氯'], answer: 3, explanation: '由电子数与电荷数求出质子数 = 17，即氯元素。' },
    { content: '某阴离子 R²⁻ 核外有 18 个电子、质量数为 32，其中子数为？', options: ['16', '17', '14', '15'], answer: 0, explanation: '质子数 = 电子数 − 电荷数 = 16；中子数 = 32 − 16 = 16。' },
    { content: '某阴离子 R²⁻ 核外有 18 个电子、质量数为 32，则 X 是什么元素？', options: ['钙', '氖', '硫', '氯'], answer: 2, explanation: '由电子数与电荷数求出质子数 = 16，即硫元素。' },
    { content: '某阴离子 R⁻ 核外有 10 个电子、质量数为 19，其中子数为？', options: ['10', '9', '11', '20'], answer: 0, explanation: '质子数 = 电子数 − 电荷数 = 9；中子数 = 19 − 9 = 10。' },
    { content: '某阴离子 R⁻ 核外有 10 个电子、质量数为 19，则 X 是什么元素？', options: ['氟', '钠', '镁', '钙'], answer: 0, explanation: '由电子数与电荷数求出质子数 = 9，即氟元素。' },
    { content: '氯元素在自然界有质量数 35 的占 75%、质量数 37 的占 25%的同位素，其相对原子质量约为？', options: ['35', '37', '36.3', '35.5'], answer: 3, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 35×0.75 + 37×0.25 ≈ 35.5。' },
    { content: '某元素由质量数 35 和 37 的两种同位素组成，丰度分别为 75% 和 25%，其平均相对原子质量约为？', options: ['36.5', '35.5', '35', '37'], answer: 1, explanation: '35×0.75 + 37×0.25 ≈ 35.5。' },
    { content: '铜元素在自然界有质量数 63 的占 69%、质量数 65 的占 31%的同位素，其相对原子质量约为？', options: ['62.82', '63', '63.6', '65'], answer: 2, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 63×0.69 + 65×0.31 ≈ 63.6。' },
    { content: '某元素由质量数 63 和 65 的两种同位素组成，丰度分别为 69% 和 31%，其平均相对原子质量约为？', options: ['64.62', '63', '63.62', '65'], answer: 2, explanation: '63×0.69 + 65×0.31 ≈ 63.62。' },
    { content: '硼元素在自然界有质量数 10 的占 20%、质量数 11 的占 80%的同位素，其相对原子质量约为？', options: ['11', '10.8', '11.6', '10'], answer: 1, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 10×0.20 + 11×0.80 ≈ 10.8。' },
    { content: '某元素由质量数 10 和 11 的两种同位素组成，丰度分别为 20% 和 80%，其平均相对原子质量约为？', options: ['11', '10.8', '10', '11.8'], answer: 1, explanation: '10×0.20 + 11×0.80 ≈ 10.8。' },
    { content: '锂元素在自然界有质量数 6 的占 7.5%、质量数 7 的占 92.5%的同位素，其相对原子质量约为？', options: ['6.9', '7', '7.725'], answer: 0, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 6×0.07 + 7×0.93 ≈ 6.9。' },
    { content: '某元素由质量数 6 和 7 的两种同位素组成，丰度分别为 7.5% 和 92.5%，其平均相对原子质量约为？', options: ['7', '6.925'], answer: 1, explanation: '6×0.07 + 7×0.93 ≈ 6.925。' },
    { content: '氖元素在自然界有质量数 20 的占 90.5%、质量数 22 的占 9.5%的同位素，其相对原子质量约为？', options: ['19.39', '20.2', '20.99', '22'], answer: 1, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 20×0.91 + 22×0.10 ≈ 20.2。' },
    { content: '某元素由质量数 20 和 22 的两种同位素组成，丰度分别为 90.5% 和 9.5%，其平均相对原子质量约为？', options: ['21.19', '20.19', '22', '20'], answer: 1, explanation: '20×0.91 + 22×0.10 ≈ 20.19。' },
    { content: '镁元素在自然界有质量数 24 的占 79%、质量数 25 的占 10%、质量数 26 的占 11%的同位素，其相对原子质量约为？', options: ['24', '24.3', '25', '23.52'], answer: 1, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 24×0.79 + 25×0.10 + 26×0.11 ≈ 24.3。' },
    { content: '某元素由质量数 24 和 25 的两种同位素组成，丰度分别为 79% 和 10%，其平均相对原子质量约为？', options: ['25.32', '25', '24.32', '24'], answer: 2, explanation: '24×0.79 + 25×0.10 ≈ 24.32。' },
    { content: '铁元素在自然界有质量数 54 的占 6%、质量数 56 的占 94%的同位素，其相对原子质量约为？', options: ['55.9', '56.68', '54', '55.08'], answer: 0, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 54×0.06 + 56×0.94 ≈ 55.9。' },
    { content: '某元素由质量数 54 和 56 的两种同位素组成，丰度分别为 6% 和 94%，其平均相对原子质量约为？', options: ['56.88', '55.88', '56', '54'], answer: 1, explanation: '54×0.06 + 56×0.94 ≈ 55.88。' },
    { content: '碳元素在自然界有质量数 12 的占 98.9%、质量数 13 的占 1.1%的同位素，其相对原子质量约为？', options: ['13', '11.211', '12.811', '12.0'], answer: 3, explanation: '相对原子质量 = 各同位素质量数 × 丰度之和 = 12×0.99 + 13×0.01 ≈ 12.0。' },
    { content: '某元素由质量数 12 和 13 的两种同位素组成，丰度分别为 98.9% 和 1.1%，其平均相对原子质量约为？', options: ['13', '12.011', '13.011', '12'], answer: 1, explanation: '12×0.99 + 13×0.01 ≈ 12.011。' },
    { content: '元素周期表中某元素的相对原子质量为什么常不是整数？', options: ['电子质量不可忽略', '原子会不断变化', '它是按同位素丰度计算的平均值', '测量误差太大'], answer: 2, explanation: '元素的相对原子质量是各天然同位素按丰度加权的平均值，如氯为 35.5。' },
    { content: '同位素原子的质量数不同，是因为？', options: ['中子数不同', '质子数不同', '最外层电子不同', '电子数不同'], answer: 0, explanation: '同位素质子数相同、中子数不同，故质量数不同。' },
  ],
}
const NODE_TIPS = {
  element_forest: '元素符号首大写、次小写；纯净物只看一种物质，氧化物必须只含两种元素且其中一种是氧。',
  periodic_lighthouse: '原子序数 = 质子数 = 核外电子数；周期数看电子层数，主族序数看最外层电子数。',
  reaction_canyon: '化学变化的本质是有新物质生成；配平依据质量守恒，氧化反应是得氧或失电子的过程。',
  lab_dock: '稀释浓硫酸「酸入水、沿器壁、不断搅」；过滤牢记「一贴二低三靠」，量筒读数看凹液面最低处。',
  mole_beach: 'n = m / M，标准状况气体 Vm ≈ 22.4 L/mol；溶液浓度 c = n / V，注意 V 是溶液体积。',
  atom_peak: '原子核由质子和中子构成，质子数决定元素种类；同位素质子数相同、中子数不同。',
}

const { isMobile } = useIsMobile()
const loading = ref(false)
const nodes = ref([])
const aggregate = reactive({ cleared: 0, score: 0, checkins: 0 })
const checkin = reactive({ checked_today: false, streak: 0, points_per_checkin: 5 })
const leaderboard = ref([])
const myRank = ref(0)
const points = ref(0)
const selectedKey = ref('')
const visiting = ref(null)
const checkingIn = ref(false)
const achievements = reactive({ items: [], earned: 0, total: 0 })
const checkinDays = ref([])
const recommendation = ref(null)
const dailyLoading = ref(false)
const daily = reactive({ today: '', record: null, points_per_clear: 10, streak: 0 })
const dailyBoard = reactive({ show: false, loading: false, items: [], myRank: 0, myStreak: 0 })
const tower = reactive({ best_score: 0, best_floor: 0, runs: 0 })
const towerBoard = reactive({ show: false, loading: false, items: [], myRank: 0, me: null, range: 'all' })

/* 岛屿建设：星尘 / 研究基地 / 站点等级（bootstrap.build，所有建设操作回包同构） */
const build = reactive({
  dust: 0,
  base_level: 1,
  base_max_level: 5,
  base_next_cost: 40,
  bonus_percent: 0,
  gift_available: false,
  gift_min: 6,
  gift_max: 12,
  buildings: {},
  total_level: 1,
})
const buildBusy = ref('')
const questsRef = ref(null)
const isNight = (() => {
  const h = new Date().getHours()
  return h >= 19 || h < 6
})()

function applyBuild(next) {
  if (!next || typeof next !== 'object')
    return
  build.dust = Number(next.dust ?? build.dust)
  build.base_level = Number(next.base_level ?? build.base_level)
  build.base_max_level = Number(next.base_max_level ?? build.base_max_level)
  build.base_next_cost = next.base_next_cost == null ? null : Number(next.base_next_cost)
  build.bonus_percent = Number(next.bonus_percent ?? build.bonus_percent)
  build.gift_available = Boolean(next.gift_available)
  build.gift_min = Number(next.gift_min ?? build.gift_min)
  build.gift_max = Number(next.gift_max ?? build.gift_max)
  build.total_level = Number(next.total_level ?? build.total_level)
  if (next.buildings && typeof next.buildings === 'object')
    build.buildings = next.buildings
}

async function runBuildAction(kind, action) {
  if (buildBusy.value)
    return
  buildBusy.value = kind
  try {
    const res = await action()
    applyBuild(res?.data?.build)
    if (res?.message)
      $message.success(res.message)
    questsRef.value?.reload(true)
  }
  catch (e) {
    $message.error(e?.message || '操作失败，请稍后再试')
  }
  finally {
    buildBusy.value = ''
  }
}
function upgradeBase() {
  return runBuildAction('base', () => gameApi.islandBuildUpgrade({ target: 'base' }))
}
function upgradeBuilding(node) {
  return runBuildAction(`upgrade:${node.key}`, () => gameApi.islandBuildUpgrade({ target: node.key }))
}
function harvest(node) {
  return runBuildAction(`harvest:${node.key}`, () => gameApi.islandHarvest({ node_key: node.key }))
}
function collectGift() {
  if (visiting.value) {
    $message.info('正在参观好友的小岛，回到自己的小岛再领漂流瓶吧')
    return
  }
  return runBuildAction('gift', () => gameApi.islandGift())
}
function scrollToBuild() {
  if (visiting.value) {
    $message.info('这是好友的小岛，回到自己的小岛再查看建设吧')
    return
  }
  const el = document.getElementById('island-build-card')
  if (el && el.scrollIntoView)
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

/* 错题本：答错自动收录、重练答对自动移出；本机 localStorage 缓存 + 账号云端同步 */
const WRONG_KEY = 'ss-island-wrong-v1'
const wrongList = ref([])
const wrongSyncState = ref('idle') // idle | syncing | synced | offline
const soundOn = ref(true)
const savingResult = ref(false)
const saveFailed = ref(false)

/* 小岛榜单区间：all 总榜 | week 本周榜 */
const boardRange = ref('all')
const boardLoading = ref(false)
const boardRank = ref(0)

/* 动效状态：答错抖动 / 结算分数弹出 / 星星迸发 */
const wrongShake = ref(false)
const scorePop = ref(false)
const starBurst = ref(false)
/* 关卡取题中（按钮 loading）与道具请求中，避免重复触发 */
const startingKey = ref('')
const powerBusy = ref(false)

function triggerWrongShake() {
  wrongShake.value = false
  requestAnimationFrame(() => {
    wrongShake.value = true
    setTimeout(() => (wrongShake.value = false), 450)
  })
}
function triggerStarBurst() {
  starBurst.value = false
  scorePop.value = false
  requestAnimationFrame(() => {
    starBurst.value = true
    scorePop.value = true
  })
}
function confettiStyle(n) {
  const angle = (n / 10) * Math.PI * 2
  return {
    '--dx': `${Math.cos(angle) * 90}px`,
    '--dy': `${Math.sin(angle) * 70}px`,
    '--delay': `${(n % 5) * 60}ms`,
    '--hue': `${n * 36}`,
  }
}

const selected = computed(() => nodes.value.find(n => n.key === selectedKey.value) || null)

/* 每局开始前的完整状态：任何开局路径（题库 / 本地 / 每日 / 错题）都从这里重置，避免残留上一局的道具与类型 */
function baseQuizState(overrides = {}) {
  return {
    show: true,
    kind: 'level', // level | daily | review
    title: '',
    nodeKey: '',
    level: 1,
    questions: [],
    eliminate: 2,
    shield: 1,
    shieldOn: false,
    swaps: 1,
    eliminated: [],
    award: 0,
    session: '',
    index: 0,
    picked: -1,
    answered: false,
    judged: false,
    judging: false,
    judgeFailed: false,
    saveError: '',
    lastCorrect: false,
    correctCount: 0,
    score: 0,
    cleared: false,
    done: false,
    hearts: 3,
    maxHearts: 3,
    stars: 0,
    settle: null,
    reaction: '',
    lastDamage: 0,
    lastArmorDamage: 0,
    lastSkillNote: '',
    lastSkillTriggered: false,
    lastHasRemaining: true,
    energy: 2,
    maxEnergy: 5,
    armorLeft: 0,
    armorMax: 0,
    armorBreakBonus: 40,
    jamLocked: false,
    bossPractice: false,
    bossSkillMap: {},
    bossId: '',
    bossName: '',
    bossColor: '#22d3ee',
    bossHp: 0,
    bossMaxHp: 1,
    bossPhase: 1,
    bossDefeated: false,
    bossKilledShown: false,
    bossReward: null,
    questionStartedAt: Date.now(),
    fxDone: false,
    combo: 0,
    maxCombo: 0,
    review: [],
    ...overrides,
  }
}

const quiz = reactive(baseQuizState({ show: false }))
const currentQuestion = computed(() => quiz.questions[quiz.index] || null)

/* ==================== 化学小岛 3.0：元素图鉴 / 领主 / 串门 / 动态 HUD ==================== */
const cardsRef = ref(null)
const bossRef = ref(null)
const questsInitial = ref(null)
const questBadge = ref(0)
const activeRuns = ref([])
const activeRunsLoading = ref(false)
const resumeBusy = ref(false)
const skillBusy = ref('')
const summonShow = ref(false)
const bossInfo = ref(null)
const bossCleared = ref(false)
const bossStateInfo = reactive({ hp_left: 0, max_hp: 1 })
const bossArenaRef = ref(null)
const bossArenaFallback = ref(false)
const arenaCollapsed = ref(false)
const mySquad = ref([])
const visitListShow = ref(false)
const visitList = ref([])
const visitBusy = ref(false)
const visitMeta = reactive({ myReceivedToday: 0, dailyCap: 5, rules: { visitor_dust: 3, host_dust: 5, daily_cap: 5 } })
const nowTick = ref(Date.now())
const damagePops = ref([])
let popSeq = 0

const totalStars = computed(() => nodes.value.reduce((sum, n) => sum + (Number(n.star_total) || 0), 0))
const bossName = computed(() => bossInfo.value?.name || '')
const bossColor = computed(() => bossInfo.value?.color || '#22d3ee')
const bossAvailable = computed(() => Boolean(bossInfo.value && !bossCleared.value))
const displayNodes = computed(() => visiting.value ? visiting.value.nodes : nodes.value)
const displayBuildings = computed(() => visiting.value ? visiting.value.build.buildings : build.buildings)
const displayBaseLevel = computed(() => visiting.value ? visiting.value.build.base_level : build.base_level)
const displaySquad = computed(() => {
  const list = visiting.value ? (visiting.value.squad_showcase || []) : mySquad.value
  return list.map(c => ({ symbol: c.symbol || '', name: c.name || '', color: c.color || '#7dd3fc', level: Number(c.level || 1) }))
})
const speedElapsed = computed(() => Math.max(0, nowTick.value - (quiz.questionStartedAt || nowTick.value)))
const speedBarPercent = computed(() => {
  if (quiz.kind !== 'boss' || quiz.answered || quiz.done)
    return 0
  return Math.max(0, 100 - speedElapsed.value / 200)
})
const speedBonusNow = computed(() => {
  const e = speedElapsed.value
  if (e <= 3000)
    return 40
  return Math.max(0, Math.round(40 - (e - 3000) / 400))
})
const bossHudPercent = computed(() => quiz.bossMaxHp ? Math.max(0, Math.min(100, Math.round((Number(quiz.bossHp) * 100) / Number(quiz.bossMaxHp)))) : 0)
const armorBarPercent = computed(() => quiz.armorMax > 0 ? Math.max(0, Math.min(100, Math.round((Number(quiz.armorLeft) * 100) / Number(quiz.armorMax)))) : 0)
const currentBossSkill = computed(() => {
  if (quiz.kind !== 'boss' || !quiz.bossSkillMap)
    return null
  const qid = currentQuestion.value?.question_id
  return quiz.bossSkillMap[String(qid ?? quiz.index)] || null
})
const currentJamLocked = computed(() => !quiz.answered && !quiz.judged && currentBossSkill.value?.effect === 'thunder_jam')
const ALL_SKILL_DEFS = [
  { key: 'catalyst', icon: '🧪', name: '催化护盾', cost: 2, desc: '消耗 2⚡ 能量展开 1 层护心盾（不消耗道具次数），抵挡下一次答错扣心' },
  { key: 'heal', icon: '❤️', name: '生命药剂', cost: 3, desc: '消耗 3⚡ 能量立即回复 1 颗爱心（不超过上限）' },
  { key: 'burst', icon: '⚡', name: '元素爆裂', cost: 3, desc: '消耗 3⚡ 能量对领主造成 220 点真实伤害，无视护甲直接扣生命！' },
]
const availableSkills = computed(() => ALL_SKILL_DEFS.filter(sk => sk.key !== 'burst' || quiz.kind === 'boss'))

function canCastSkill(sk) {
  if (!quiz.session || quiz.done || quiz.answered || quiz.judging || skillBusy.value || savingResult.value)
    return false
  if (quiz.energy < sk.cost || quiz.hearts <= 0)
    return false
  if (sk.key === 'catalyst' && quiz.shieldOn)
    return false
  if (sk.key === 'heal' && quiz.hearts >= quiz.maxHearts)
    return false
  return true
}

function onDustChange(dust) {
  build.dust = Math.max(0, Number(dust) || 0)
}
function onSquadUpdated(list) {
  mySquad.value = Array.isArray(list)
    ? list.filter(Boolean).map(c => ({ symbol: c.symbol || '', name: c.name || '', color: c.color || '#7dd3fc', level: Number(c.level || 1) }))
    : []
}
function onQuestChange(payload) {
  if (payload?.dust != null)
    build.dust = Math.max(0, Number(payload.dust))
  if (payload?.claimable_count != null)
    questBadge.value = Number(payload.claimable_count) || 0
  cardsRef.value?.reload(true)
}
function onGuideCta(kind) {
  if (kind === 'summon') {
    summonShow.value = true
  }
  else if (kind === 'cards') {
    scrollToCards()
  }
  else if (kind === 'build') {
    scrollToBuild()
  }
  else if (kind === 'boss') {
    startBoss()
  }
  else if (kind === 'alchemy') {
    const el = document.querySelector('.alchemy-card')
    if (el && el.scrollIntoView)
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  else {
    openRecommendation()
  }
}
function scrollToQuests() {
  questsRef.value?.reload(true)
  nextTick(() => {
    const el = document.getElementById('island-quests-card')
    if (el && el.scrollIntoView)
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}
function closeQuizToQuests() {
  closeQuiz()
  setTimeout(scrollToQuests, 120)
}
function closeQuiz() {
  quiz.show = false
  loadActiveRuns()
}
function onQuizModalShow(val) {
  if (!val && !quiz.done && quiz.session) {
    // 点右上角 × 关闭也视作暂存退出：服务端战局保留，顶部出现「继续冒险」
    quiz.show = false
    loadActiveRuns()
  }
}
function parkQuiz() {
  if (!quiz.session) {
    quiz.show = false
    return
  }
  quiz.show = false
  loadActiveRuns()
  $message.success('💾 战局已自动保留！点击小岛上方「继续冒险」可随时接着答')
}
function applyCombatToQuiz(data) {
  const combat = data?.combat || {}
  return {
    energy: Number(combat.energy ?? 2),
    maxEnergy: Number(combat.max_energy ?? 5),
    armorLeft: Number(combat.armor_left ?? 0),
    armorMax: Number(combat.armor_max ?? 0),
    armorBreakBonus: Number(combat.armor_break_bonus ?? 40),
    bossPractice: Boolean(combat.boss_practice),
    bossHp: combat.boss_hp_left != null ? Number(combat.boss_hp_left) : Number(bossStateInfo.hp_left || 0),
    bossMaxHp: combat.boss_max_hp ? Math.max(1, Number(combat.boss_max_hp)) : Math.max(1, Number(bossStateInfo.max_hp || 1)),
    bossSkillMap: data?.boss_skills && typeof data.boss_skills === 'object' ? data.boss_skills : {},
  }
}
async function loadActiveRuns() {
  if (activeRunsLoading.value)
    return
  activeRunsLoading.value = true
  try {
    const res = await gameApi.islandRunsActive()
    const list = res?.data?.runs
    activeRuns.value = Array.isArray(list) ? list : []
  }
  catch { /* 续玩列表加载失败不影响主流程 */ }
  finally {
    activeRunsLoading.value = false
  }
}
async function resumeRun(run) {
  if (!run || resumeBusy.value)
    return
  resumeBusy.value = true
  try {
    const st = run.state || {}
    const items = Array.isArray(run.items) ? run.items.slice().sort((a, b) => Number(a.question_id) - Number(b.question_id)) : []
    const questions = items.map(it => ({
      question_id: it.question_id,
      content: it.content,
      options: Array.isArray(it.options) ? it.options.slice() : [],
      answer: it.answered ? Number(it.answer) : -1,
      explanation: it.answered ? (it.explanation || '') : '',
      _done: Boolean(it.answered),
    }))
    const review = items.filter(it => it.answered).map(it => ({
      content: it.content || '',
      options: it.options || [],
      answer: Number.isInteger(Number(it.answer)) ? Number(it.answer) : -1,
      picked: Number.isInteger(Number(it.picked)) ? Number(it.picked) : -1,
      correct: Boolean(it.correct),
      explanation: it.explanation || '',
    }))
    const hp = Math.max(0, Number(run.boss_hp_left || 0))
    const maxHp = Math.max(1, Number(run.boss_max_hp || 1))
    const idxRaw = Number(run.index || 0)
    Object.assign(quiz, baseQuizState({
      kind: run.mode || 'level',
      title: `${run.title || '冒险挑战'}（继续冒险）`,
      nodeKey: run.node_key || '',
      level: Number(run.level || 1),
      questions,
      session: run.session || '',
      index: Math.max(0, Math.min(Math.max(0, questions.length - 1), idxRaw)),
      eliminate: Number(st.power_left?.eliminate ?? 0),
      shield: Number(st.power_left?.shield ?? 0),
      swaps: Number(st.power_left?.swap ?? 0),
      shieldOn: Boolean(st.shield_on),
      eliminated: Array.isArray(st.eliminated) ? st.eliminated.map(Number) : [],
      correctCount: Number(st.correct_count || 0),
      combo: Number(st.combo || 0),
      maxCombo: Number(st.max_combo || 0),
      hearts: Number(st.hearts_left ?? 3),
      maxHearts: Number(st.max_hearts ?? 3),
      energy: Number(st.energy ?? 2),
      maxEnergy: Number(st.max_energy ?? 5),
      armorLeft: Number(st.armor_left ?? 0),
      armorMax: Number(st.armor_max ?? 0),
      armorBreakBonus: Number(st.armor_break_bonus ?? 40),
      review,
      bossId: run.boss_id || '',
      bossName: run.boss_name || (run.boss_id ? (bossInfo.value?.name || '元素领主') : ''),
      bossColor: run.boss_color || bossInfo.value?.color || '#22d3ee',
      bossHp: hp,
      bossMaxHp: maxHp,
      bossPhase: Number(run.boss_phase || 1),
      bossDefeated: Boolean(run.boss_defeated),
      bossPractice: Boolean(run.boss_practice),
      bossSkillMap: run.skills && typeof run.skills === 'object' ? run.skills : {},
      questionStartedAt: Date.now(),
    }))
    // 若恢复的 index 恰好是已答题（乱序作答），顺移到下一个未答的题
    if (questions.length && questions[quiz.index]?._done) {
      const nextFree = questions.findIndex(q => !q._done)
      if (nextFree >= 0) {
        quiz.index = nextFree
        quiz.eliminated = []
      }
    }
    if (run.game_over || run.all_answered || (questions.length && questions.every(q => q._done))) {
      quiz.done = false
      await nextTick()
      await finishQuiz()
      return
    }
    quiz.done = false
    $message.success(`已恢复「${run.title}」进度：从第 ${quiz.index + 1} 题继续`)
  }
  finally {
    resumeBusy.value = false
  }
}
async function abandonRun(run) {
  if (!run?.session || resumeBusy.value)
    return
  resumeBusy.value = true
  try {
    await gameApi.islandRunAbandon({ session: run.session })
    activeRuns.value = activeRuns.value.filter(r => r.session !== run.session)
    $message.success('已放弃该未完成战局')
  }
  catch (e) {
    $message.warning(e.message || '操作失败，请稍后再试')
  }
  finally {
    resumeBusy.value = false
  }
}
function grantBossRewardLocal(rw) {
  if (!rw)
    return
  points.value += Number(rw.points || 0)
  build.dust = Number((build.dust || 0) + Number(rw.dust || 0))
  quiz.bossReward = rw
  quiz.bossKilledShown = true
  cardsRef.value?.reload(true)
}
async function useSkill(skillKey) {
  if (!quiz.session || quiz.done || quiz.answered || skillBusy.value)
    return
  const sk = ALL_SKILL_DEFS.find(s => s.key === skillKey)
  if (!sk)
    return
  skillBusy.value = skillKey
  const requestId = `sk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  try {
    const res = await gameApi.islandSkill({ session: quiz.session, skill: skillKey, request_id: requestId })
    const d = res?.data || {}
    if (quiz.done)
      return
    quiz.energy = Number(d.energy ?? quiz.energy)
    if (typeof d.shield_on === 'boolean')
      quiz.shieldOn = d.shield_on
    if (d.power_left)
      applyPowerLeft(d.power_left)
    if (skillKey === 'heal' && d.hearts_left != null)
      quiz.hearts = Number(d.hearts_left)
    if (skillKey === 'catalyst') {
      playTone(520, 0.1, 'sine', 0.045)
      setTimeout(playTone, 90, 780, 0.1, 'triangle', 0.035)
      bossArenaRef.value?.playSkill?.('catalyst')
    }
    if (skillKey === 'heal')
      bossArenaRef.value?.playSkill?.('heal')
    if (skillKey === 'burst') {
      quiz.bossHp = Math.max(0, Number(d.boss_hp_left ?? quiz.bossHp))
      quiz.bossMaxHp = Math.max(1, Number(d.boss_max_hp ?? quiz.bossMaxHp))
      quiz.bossPhase = Number(d.boss_phase ?? quiz.bossPhase)
      quiz.bossDefeated = Boolean(d.boss_defeated)
      quiz.lastDamage = Number(d.damage || 0)
      if (quiz.lastDamage > 0) {
        pushDamagePop(quiz.lastDamage)
        playBossHit()
      }
      if (d.boss_reward) {
        grantBossRewardLocal(d.boss_reward)
        const rw = d.boss_reward
        $message.success(`🎉 讨伐成功！+${rw.points || 0} 积分 · +${rw.dust || 0} ✦ 星尘 · +${rw.essence || 0} ✨ 精华`)
      }
      else if (d.boss_killed_now) {
        quiz.bossKilledShown = true
        $message.success('🎖️ 元素爆裂击倒领主！切磋胜利，本局伤害已计入统计')
      }
      if (quiz.bossDefeated)
        bossArenaRef.value?.playDefeat?.()
      else
        bossArenaRef.value?.playSkill?.('burst')
    }
    $message.success(res.message || `${sk.name} 释放成功`)
    questsRef.value?.reload(true)
  }
  catch (e) {
    $message.warning(e.message || '战技释放失败，请稍后再试')
  }
  finally {
    skillBusy.value = ''
  }
}
function onAlchemyDiscovered() {
  cardsRef.value?.reload(true)
  questsRef.value?.reload(true)
}
function onAlchemyMixed() {
  questsRef.value?.reload(true)
}
function onBossStatus(payload) {
  if (!payload)
    return
  bossInfo.value = { id: payload.bossId || '', name: payload.name || '', color: payload.color || '#22d3ee' }
  bossCleared.value = Boolean(payload.cleared)
  bossStateInfo.hp_left = Number(payload.hpLeft || 0)
  bossStateInfo.max_hp = Math.max(1, Number(payload.maxHp || 1))
}
function onSummonPulled(data) {
  if (data?.state?.dust != null)
    build.dust = Number(data.state.dust)
  cardsRef.value?.reload(true)
}
function onSummonSquadChanged(data) {
  cardsRef.value?.reload(true)
  if (Array.isArray(data?.squad)) {
    const catalog = Array.isArray(data.catalog) ? data.catalog : []
    mySquad.value = data.squad.map((no) => {
      const c = catalog.find(x => Number(x.no) === Number(no))
      return c ? { symbol: c.symbol || '', name: c.name || '', color: c.color || '#7dd3fc', level: Number(c.level || 1) } : null
    }).filter(Boolean)
  }
}
function scrollToCards() {
  const el = document.querySelector('.element-cards-card')
  if (el && el.scrollIntoView)
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
function applyPowerLeft(pl) {
  if (!pl)
    return
  if (pl.eliminate != null)
    quiz.eliminate = Math.max(0, Number(pl.eliminate))
  if (pl.shield != null)
    quiz.shield = Math.max(0, Number(pl.shield))
  if (pl.swap != null)
    quiz.swaps = Math.max(0, Number(pl.swap))
}
function pushDamagePop(amount) {
  const id = ++popSeq
  damagePops.value = [...damagePops.value, { id, amount }]
  setTimeout(() => {
    damagePops.value = damagePops.value.filter(p => p.id !== id)
  }, 1000)
}
function playBossHit() {
  playTone(196, 0.1, 'sawtooth', 0.045)
  setTimeout(playTone, 60, 392, 0.07, 'triangle', 0.035)
}
const visitKeyword = ref('')
const visitSearchBusy = ref(false)
async function openVisitCandidates() {
  visitKeyword.value = ''
  try {
    const res = await gameApi.islandVisit()
    const d = res?.data || {}
    visitList.value = d.candidates || []
    visitMeta.myReceivedToday = Number(d.my_received_today || 0)
    visitMeta.dailyCap = Number(d.daily_cap || 5)
    if (d.rules)
      visitMeta.rules = d.rules
    visitListShow.value = true
  }
  catch (e) {
    $message.warning(e.message || '串门列表加载失败')
  }
}
async function searchVisitList() {
  if (visitSearchBusy.value)
    return
  const kw = visitKeyword.value.trim()
  if (!kw) {
    await openVisitCandidates()
    return
  }
  visitSearchBusy.value = true
  try {
    const res = await gameApi.islandVisit({ keyword: kw })
    visitList.value = res?.data?.candidates || []
    if (!visitList.value.length)
      $message.info(`没有找到昵称或 ID 包含「${kw}」的其他岛主`)
  }
  catch (e) {
    $message.warning(e.message || '搜索失败，请稍后再试')
  }
  finally {
    visitSearchBusy.value = false
  }
}
async function visitIsland(userId) {
  try {
    const res = await gameApi.islandVisit({ target_id: userId })
    visiting.value = res?.data || null
    visitListShow.value = false
    await nextTick()
    const el = document.querySelector('.island-map-scroll')
    if (el && el.scrollIntoView)
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  catch (e) {
    $message.info(e.message || '暂时无法参观这座小岛')
  }
}
function leaveVisit() {
  visiting.value = null
}
async function blessHost() {
  if (!visiting.value || visiting.value.blessed_by_me || visitBusy.value)
    return
  visitBusy.value = true
  try {
    const res = await gameApi.islandBless({ target_id: visiting.value.owner.user_id })
    const d = res?.data || {}
    visiting.value.blessed_by_me = true
    visiting.value.visitors_today = Number(visiting.value.visitors_today || 0) + 1
    if (d.state?.dust != null)
      build.dust = Number(d.state.dust)
    $message.success(res.message || '祝福已送达')
  }
  catch (e) {
    $message.warning(e.message || '祝福失败，请稍后再试')
  }
  finally {
    visitBusy.value = false
  }
}
async function startBoss() {
  if (startingKey.value)
    return
  visiting.value = null
  startingKey.value = 'boss'
  try {
    const res = await gameApi.islandQuestions({ mode: 'boss', count: 10 })
    const items = Array.isArray(res?.data?.items) ? res.data.items : []
    if (!items.length) {
      $message.info('领主今日暂时闭门谢客，稍后再来挑战')
      return
    }
    const st = res?.data?.state || {}
    const cb = applyCombatToQuiz(res?.data)
    const info = bossInfo.value || {}
    const hp = cb.bossHp
    const maxHp = cb.bossMaxHp
    Object.assign(quiz, baseQuizState({
      kind: 'boss',
      title: `⚔️ 讨伐元素领主 · ${info.name || '元素领主'}${cb.bossPractice ? '（切磋）' : ''}`,
      questions: items.map(q => ({ ...q, answer: -1, _done: false })),
      session: String(res?.data?.session || ''),
      hearts: Number(st.hearts_left ?? 3),
      maxHearts: Number(st.max_hearts ?? 3),
      eliminate: Number(st.power_left?.eliminate ?? 1),
      shield: Number(st.power_left?.shield ?? 1),
      swaps: Number(st.power_left?.swap ?? 1),
      shieldOn: Boolean(st.shield_on),
      energy: cb.energy,
      maxEnergy: cb.maxEnergy,
      armorLeft: cb.armorLeft,
      armorMax: cb.armorMax,
      armorBreakBonus: cb.armorBreakBonus,
      bossPractice: cb.bossPractice,
      bossSkillMap: cb.bossSkillMap,
      bossId: info.id || '',
      bossName: info.name || '元素领主',
      bossColor: info.color || '#22d3ee',
      bossHp: hp,
      bossMaxHp: maxHp,
      bossPhase: hp <= 0 ? 3 : (hp <= maxHp * 0.5 ? 2 : 1),
      bossDefeated: false,
      questionStartedAt: Date.now(),
    }))
    loadActiveRuns()
  }
  catch (e) {
    $message.warning(e.message || '领主挑战开启失败，请稍后再试')
  }
  finally {
    startingKey.value = ''
  }
}

function levelName(level) {
  return ({ 1: '基础关', 2: '进阶关', 3: '挑战关' })[level] || `第 ${level} 关`
}

function starsForScore(score) {
  const s = Number(score) || 0
  if (s >= 100)
    return 3
  if (s >= 80)
    return 2
  if (s >= 60)
    return 1
  return 0
}

const resultTitle = computed(() => {
  if (quiz.kind === 'daily')
    return quiz.cleared ? '试炼达标！' : '差一点，再来一次'
  if (quiz.kind === 'tower')
    return quiz.cleared ? '登顶成功！题塔为你点亮！' : quiz.settle?.floor >= 10 ? '爬得够高，下次冲顶！' : '本层到此为止，再来一次！'
  if (quiz.kind === 'review')
    return quiz.cleared ? '错题重练达标！' : '继续巩固，把错题拿下'
  if (quiz.kind === 'boss')
    return quiz.bossDefeated ? '讨伐成功！领主已被击倒！' : '领主还很顽强，再来一局补刀！'
  return quiz.cleared ? '关卡通过！' : '再试一次就能通过'
})
const resultStars = computed(() => {
  if (quiz.kind === 'boss')
    return quiz.bossDefeated ? 3 : 0
  if (quiz.settle && Number.isInteger(Number(quiz.settle.stars)))
    return Math.max(0, Math.min(3, Number(quiz.settle.stars)))
  return starsForScore(quiz.score)
})

async function load() {
  loading.value = true
  try {
    const res = await gameApi.islandBootstrap()
    const data = res.data || {}
    nodes.value = data.nodes || []
    Object.assign(aggregate, data.aggregate || {})
    Object.assign(checkin, data.checkin || {})
    leaderboard.value = data.leaderboard || []
    myRank.value = Number(data.my_rank || 0)
    points.value = Number(data.points || 0)
    Object.assign(achievements, data.achievements || { items: [], earned: 0, total: 0 })
    checkinDays.value = data.checkin_days || []
    recommendation.value = data.recommendation || null
    if (data.daily) {
      daily.today = data.daily.today || daily.today
      daily.record = data.daily.record || null
      daily.streak = Number(data.daily.streak ?? daily.streak)
    }
    applyBuild(data.build)
    if (data.tower) {
      tower.best_score = Number(data.tower.best_score || 0)
      tower.best_floor = Number(data.tower.best_floor || 0)
      tower.runs = Number(data.tower.runs || 0)
    }
    if (data.quests) {
      questsInitial.value = data.quests
      questBadge.value = Number(data.quests.claimable_count || 0)
    }
    if (!selectedKey.value && nodes.value.length)
      selectedKey.value = nodes.value[0].key
    if (!nodes.value.some(n => n.key === selectedKey.value) && nodes.value.length)
      selectedKey.value = nodes.value[0].key
    // 总榜直接复用 bootstrap 返回的榜单与名次，只有本周榜才需要单独再取一次
    if (boardRange.value === 'all')
      boardRank.value = myRank.value
    else
      await loadBoard()
  }
  catch (e) { $message.error(e.message || '小岛加载失败') }
  finally { loading.value = false }
}

/* 榜单按当前区间（总榜 / 本周）单独刷新，避免被 bootstrap 的总榜覆盖 */
async function loadBoard() {
  boardLoading.value = true
  try {
    const res = await gameApi.islandLeaderboard({ range: boardRange.value })
    leaderboard.value = res.data?.leaderboard || []
    boardRank.value = Number(res.data?.my_rank || 0)
  }
  catch { /* 榜单刷新失败不打断小岛主流程 */ }
  finally { boardLoading.value = false }
}

/* ---------------- 错题本（本机缓存 + 云端同步） ---------------- */
function wrongKeyOf(q) {
  return String(q?.content || '')
}

function sanitizeWrong(list) {
  if (!Array.isArray(list))
    return []
  const seen = new Set()
  const out = []
  for (const item of list) {
    if (!item || typeof item.content !== 'string' || !Array.isArray(item.options) || item.options.length < 2)
      continue
    const answer = Number(item.answer)
    if (!Number.isInteger(answer) || answer < 0 || answer >= item.options.length)
      continue
    const key = wrongKeyOf(item)
    if (!key || seen.has(key))
      continue
    seen.add(key)
    out.push({
      content: item.content,
      options: item.options.map(String),
      answer,
      explanation: typeof item.explanation === 'string' ? item.explanation : '',
      node_key: typeof item.node_key === 'string' ? item.node_key : '',
      level: Number(item.level) || 0,
    })
  }
  return out
}

function loadWrong() {
  try {
    wrongList.value = sanitizeWrong(JSON.parse(localStorage.getItem(WRONG_KEY) || '[]'))
  }
  catch { wrongList.value = [] }
}

function saveWrong() {
  try {
    localStorage.setItem(WRONG_KEY, JSON.stringify(wrongList.value))
  }
  catch { /* 本地存储不可用时忽略，仅本次会话有效 */ }
}

const MAX_WRONG = 200
const WRONG_SYNC_CHUNK = 50

function wrongPayload(item) {
  return {
    content: item.content,
    options: item.options,
    answer: item.answer,
    explanation: item.explanation || '',
    node_key: item.node_key || '',
    level: Number(item.level) || 0,
  }
}

/* 错题本云端同步：本机缓存先用，启动时与账号里的错题合并，并把仅本机有的补传上去 */
async function syncWrong() {
  wrongSyncState.value = 'syncing'
  try {
    const res = await gameApi.islandWrongList()
    const remote = sanitizeWrong(res.data?.items || [])
    const local = wrongList.value.slice()
    const localKeys = new Set(local.map(wrongKeyOf))
    const remoteKeys = new Set(remote.map(wrongKeyOf))
    const merged = [...local]
    for (const item of remote) {
      if (!localKeys.has(wrongKeyOf(item)))
        merged.push(item)
    }
    wrongList.value = merged.slice(-MAX_WRONG)
    saveWrong()
    wrongSyncState.value = 'synced'
    // 以合并前的本机列表判断哪些题云端还没有，保证本机独有错题都能补传上去
    const missing = local.filter(item => !remoteKeys.has(wrongKeyOf(item)))
    for (let i = 0; i < missing.length; i += WRONG_SYNC_CHUNK) {
      gameApi.islandWrongAdd({ items: missing.slice(i, i + WRONG_SYNC_CHUNK).map(wrongPayload) }).catch(() => {})
    }
  }
  catch { wrongSyncState.value = 'offline' /* 未登录或离线时保持本机错题本 */ }
}

function addWrong(q) {
  if (!q || typeof q.content !== 'string')
    return
  if (wrongList.value.some(w => wrongKeyOf(w) === wrongKeyOf(q)))
    return
  const entry = sanitizeWrong([{
    content: q.content,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    node_key: quiz.kind === 'level' ? quiz.nodeKey : '',
    level: quiz.kind === 'level' ? quiz.level : 0,
  }])
  if (!entry.length)
    return
  wrongList.value = [...wrongList.value, entry[0]].slice(-MAX_WRONG)
  saveWrong()
  gameApi.islandWrongAdd({ items: [wrongPayload(entry[0])] }).catch(() => {})
}

function removeWrong(q) {
  const key = wrongKeyOf(q)
  if (!key)
    return
  const next = wrongList.value.filter(w => wrongKeyOf(w) !== key)
  if (next.length === wrongList.value.length)
    return
  wrongList.value = next
  saveWrong()
  gameApi.islandWrongRemove({ content: key }).catch(() => {})
}

function clearWrongList() {
  if (!wrongList.value.length)
    return
  wrongList.value = []
  saveWrong()
  gameApi.islandWrongClear().catch(() => {})
  $message.success('错题本已清空')
}

function startReview() {
  const list = wrongList.value.slice(0, 20)
  if (!list.length) {
    $message.info('当前没有待复习的错题')
    return
  }
  Object.assign(quiz, baseQuizState({
    kind: 'review',
    title: `错题重练（${list.length} 题）`,
    questions: list.map(q => ({
      content: q.content,
      options: q.options.slice(),
      answer: q.answer,
      explanation: q.explanation,
    })),
    eliminate: 2,
    shield: 1,
    swaps: 0,
    questionStartedAt: Date.now(),
  }))
}

function retryQuiz() {
  if (quiz.kind === 'daily')
    startDaily()
  else if (quiz.kind === 'review')
    startReview()
  else if (quiz.kind === 'boss')
    startBoss()
  else if (quiz.kind === 'tower')
    startTower()
  else
    startLevel(quiz.level)
}

function chinaDateKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const get = type => parts.find(p => p.type === type)?.value || ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function seededShuffle(list, seedText) {
  let h = 2166136261
  for (const ch of seedText) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0
    const j = h % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function dailyQuestions() {
  const all = Object.values(NODE_QUESTIONS).flatMap(list => list.map(q => ({ ...q })))
  return seededShuffle(all, `island-daily-${daily.today || chinaDateKey()}`).slice(0, 5)
}

async function loadDaily() {
  try {
    const res = await gameApi.islandDailyBootstrap()
    Object.assign(daily, res.data || {})
  }
  catch { /* 试炼成绩读取失败时不阻塞小岛主流程 */ }
}

async function openDailyBoard() {
  dailyBoard.show = true
  dailyBoard.loading = true
  try {
    const res = await gameApi.islandDailyLeaderboard()
    dailyBoard.items = res.data?.leaderboard || []
    dailyBoard.myRank = Number(res.data?.my_rank || 0)
    dailyBoard.myStreak = Number(res.data?.streak || 0)
  }
  catch (e) { $message.error(e.message || '试炼榜加载失败') }
  finally { dailyBoard.loading = false }
}

async function startDaily() {
  if (dailyLoading.value)
    return
  visiting.value = null
  dailyLoading.value = true
  try {
    let questions = null
    let session = ''
    let st = {}
    let combatExtra = { energy: 2, maxEnergy: 5 }
    try {
      const res = await gameApi.islandQuestions({ mode: 'daily', count: 5 })
      const items = Array.isArray(res?.data?.items) ? res.data.items : []
      if (items.length) {
        questions = items.map(q => ({ ...q, answer: -1, _done: false }))
        session = String(res.data.session || '')
        st = res.data.state || {}
        const cb = applyCombatToQuiz(res?.data)
        combatExtra = { energy: cb.energy, maxEnergy: cb.maxEnergy }
      }
    }
    catch { /* 题库不可用时降级本地题池 */ }
    if (!questions)
      questions = dailyQuestions()
    Object.assign(quiz, baseQuizState({
      kind: 'daily',
      title: `每日岛主试炼 · ${daily.today || chinaDateKey()}`,
      questions,
      session,
      hearts: Number(st.hearts_left ?? 3),
      maxHearts: Number(st.max_hearts ?? 3),
      eliminate: Number(st.power_left?.eliminate ?? 1),
      shield: Number(st.power_left?.shield ?? 1),
      swaps: Number(st.power_left?.swap ?? 1),
      shieldOn: Boolean(st.shield_on),
      ...combatExtra,
      questionStartedAt: Date.now(),
    }))
    if (session)
      loadActiveRuns()
  }
  finally {
    dailyLoading.value = false
  }
}

/* 题塔挑战：20 层递进题包（越爬越难），服务端权威判题，爱心用完即止；层数 = 答对题数 */
async function startTower() {
  if (startingKey.value)
    return
  visiting.value = null
  startingKey.value = 'tower'
  try {
    const res = await gameApi.islandQuestions({ mode: 'tower' })
    const items = Array.isArray(res?.data?.items) ? res.data.items : []
    if (!items.length) {
      $message.info('题库暂时没有可用的题塔题目，稍后再试')
      return
    }
    const st = res?.data?.state || {}
    const cb = applyCombatToQuiz(res?.data)
    Object.assign(quiz, baseQuizState({
      kind: 'tower',
      title: '🗼 题塔挑战 · 20 层',
      questions: items.map(q => ({ ...q, answer: -1, _done: false })),
      session: String(res?.data?.session || ''),
      hearts: Number(st.hearts_left ?? 3),
      maxHearts: Number(st.max_hearts ?? 3),
      eliminate: Number(st.power_left?.eliminate ?? 1),
      shield: Number(st.power_left?.shield ?? 1),
      swaps: Number(st.power_left?.swap ?? 1),
      shieldOn: Boolean(st.shield_on),
      energy: cb.energy,
      maxEnergy: cb.maxEnergy,
      questionStartedAt: Date.now(),
    }))
    loadActiveRuns()
  }
  catch (e) {
    $message.warning(e.message || '题塔挑战开启失败，请稍后再试')
  }
  finally {
    startingKey.value = ''
  }
}

async function openTowerBoard() {
  towerBoard.show = true
  towerBoard.loading = true
  try {
    const res = await gameApi.islandTowerLeaderboard({ range: towerBoard.range })
    towerBoard.items = res.data?.leaderboard || []
    towerBoard.myRank = Number(res.data?.my_rank || 0)
    towerBoard.me = res.data?.me || null
  }
  catch (e) { $message.error(e.message || '题塔榜加载失败') }
  finally { towerBoard.loading = false }
}

function switchTowerRange(range) {
  if (towerBoard.range === range)
    return
  towerBoard.range = range
  openTowerBoard()
}

async function useIslandPower(kind) {
  if (quiz.answered || !currentQuestion.value || powerBusy.value)
    return
  if (quiz.session) {
    powerBusy.value = true
    const indexAtRequest = quiz.index
    const q = currentQuestion.value
    try {
      const res = await gameApi.islandPower({ session: quiz.session, question_id: q.question_id, power: kind })
      if (quiz.done || quiz.index !== indexAtRequest)
        return
      const d = res?.data || {}
      if (kind === 'eliminate') {
        const list = Array.isArray(d.eliminated) ? d.eliminated : []
        if (!list.length) {
          $message.info('本题无法使用排除两项')
          return
        }
        quiz.eliminated = list
        playTone(660, 0.08, 'sine', 0.03)
      }
      else if (kind === 'shield') {
        quiz.shieldOn = true
        playTone(520, 0.08, 'sine', 0.03)
        $message.info('护心盾已生效：下一次答错不扣爱心')
      }
      else if (kind === 'swap') {
        if (d.item) {
          const next = quiz.questions.slice()
          next[quiz.index] = { ...d.item, answer: -1, _done: false }
          quiz.questions = next
          quiz.eliminated = []
          quiz.reaction = ''
          quiz.questionStartedAt = Date.now()
          $message.info('已换一题')
        }
      }
      if (d.power_left)
        applyPowerLeft(d.power_left)
    }
    catch (e) {
      $message.warning(e.message || '道具暂时不可用，请稍后再试')
    }
    finally {
      powerBusy.value = false
    }
    return
  }
  // —— 本地题池 / 错题重练（离线回退）道具逻辑 ——
  if (kind === 'eliminate') {
    if (quiz.eliminate <= 0 || quiz.eliminated.length)
      return
    const q = currentQuestion.value
    if (!Number.isInteger(q.answer)) {
      $message.info('本题无法使用排除两项')
      return
    }
    const wrong = q.options.map((_, i) => i).filter(i => i !== q.answer)
    quiz.eliminated = wrong.slice(0, Math.min(2, Math.max(0, wrong.length - 1)))
    quiz.eliminate -= 1
    playTone(660, 0.08, 'sine', 0.03)
  }
  else if (kind === 'shield') {
    if (quiz.shield <= 0 || quiz.shieldOn)
      return
    quiz.shield -= 1
    quiz.shieldOn = true
    playTone(520, 0.08, 'sine', 0.03)
    $message.info('护心盾已生效：下一次答错不扣爱心')
  }
  else if (kind === 'swap') {
    if (quiz.swaps <= 0)
      return
    if (quiz.kind === 'review') {
      $message.info('错题重练不支持换题，认真把它拿下吧')
      return
    }
    const used = new Set([...quiz.questions.map(q => q.content), ...quiz.review.map(r => r.content)])
    const pool = quiz.kind === 'daily'
      ? Object.values(NODE_QUESTIONS).flat()
      : Object.entries(NODE_QUESTIONS)
          .filter(([k]) => k.startsWith(`${selected.value?.key}:`))
          .flatMap(([, list]) => list)
    const alt = pool.find(q => !used.has(q.content))
    if (!alt) {
      $message.info('没有更多可替换的题目了')
      return
    }
    const next = quiz.questions.slice()
    next[quiz.index] = { ...alt }
    quiz.questions = next
    quiz.swaps -= 1
    quiz.eliminated = []
    quiz.questionStartedAt = Date.now()
    $message.info('已换一题')
  }
}

function selectNode(node) {
  if (visiting.value) {
    $message.info('正在参观好友的小岛，点击「返回我的小岛」继续自己的冒险吧')
    return
  }
  selectedKey.value = node.key
  if (!node.unlocked)
    $message.info('先完成上一站至少一个关卡')
}

function openRecommendation() {
  if (!recommendation.value)
    return
  const node = nodes.value.find(n => n.key === recommendation.value.node_key)
  if (!node)
    return
  selectedKey.value = node.key
  startLevel(recommendation.value.level)
}

async function doCheckin() {
  checkingIn.value = true
  try {
    const res = await gameApi.islandCheckin()
    $message.success(res.message || '打卡成功')
    checkin.checked_today = true
    checkin.streak = Number(res.data?.streak || checkin.streak)
    points.value = Number(res.data?.points ?? points.value)
    await load()
    questsRef.value?.reload(true)
  }
  catch (e) { $message.error(e.message || '打卡失败') }
  finally { checkingIn.value = false }
}

/** 每关题量：从题池随机抽题，重玩不重复 */
const LEVEL_QUESTION_COUNT = 5

function shufflePool(list) {
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

async function startLevel(level) {
  if (!selected.value || startingKey.value)
    return
  visiting.value = null
  const node = selected.value
  const key = `${node.key}:${level}`
  startingKey.value = key
  try {
    // 优先从题库后端取题（服务端权威战局：判题/爱心/道具/计分全部服务端裁决），失败降级本地题池
    let questions = null
    let session = ''
    let runState = {}
    let combatExtra = { energy: 2, maxEnergy: 5 }
    try {
      const res = await gameApi.islandQuestions({ node: node.key, level, count: LEVEL_QUESTION_COUNT, mode: 'level' })
      const items = Array.isArray(res?.data?.items) ? res.data.items : []
      if (items.length) {
        questions = items.map(q => ({ ...q, answer: -1, _done: false }))
        session = String(res.data.session || '')
        runState = res.data.state || {}
        const cb = applyCombatToQuiz(res?.data)
        combatExtra = { energy: cb.energy, maxEnergy: cb.maxEnergy }
      }
    }
    catch { /* 题库不可用时降级本地题目 */ }

    if (!questions) {
      const pool = NODE_QUESTIONS[key] || []
      if (!pool.length) {
        $message.info('这一关的题目还在路上：在 NODE_QUESTIONS 里填入即可开始。')
        return
      }
      questions = shufflePool(pool).slice(0, Math.min(LEVEL_QUESTION_COUNT, pool.length)).map(q => ({ ...q }))
      runState = {}
    }

    Object.assign(quiz, baseQuizState({
      kind: 'level',
      title: `${node.name} · ${levelName(level)}`,
      nodeKey: node.key,
      level,
      questions,
      session,
      hearts: Number(runState.hearts_left ?? 3),
      maxHearts: Number(runState.max_hearts ?? 3),
      eliminate: Number(runState.power_left?.eliminate ?? 2),
      shield: Number(runState.power_left?.shield ?? 1),
      swaps: Number(runState.power_left?.swap ?? 1),
      shieldOn: Boolean(runState.shield_on),
      ...combatExtra,
      questionStartedAt: Date.now(),
    }))
    if (session)
      loadActiveRuns()
    if (session)
      $message.success(`已从题库取到 ${questions.length} 题（服务端权威判题）`)
  }
  finally {
    startingKey.value = ''
  }
}

const ISLAND_LETTERS = 'ABCDEFGH'
function letter(i) {
  return Number.isInteger(i) && i >= 0 ? (ISLAND_LETTERS[i] || String(i + 1)) : '?'
}

function optionType(i) {
  if (!quiz.judged || quiz.judgeFailed)
    return 'default'
  if (i === currentQuestion.value?.answer)
    return 'success'
  if (i === quiz.picked)
    return 'error'
  return 'default'
}

function toggleSound() {
  soundOn.value = !soundOn.value
  try {
    localStorage.setItem('ss-island-sound', soundOn.value ? '1' : '0')
  }
  catch { /* 忽略本地存储异常 */ }
  if (soundOn.value)
    playTone(880, 0.08, 'sine', 0.03)
}

let audioCtx = null
let speedTimer = null
function playTone(freq = 660, duration = 0.08, type = 'sine', gain = 0.04) {
  if (!soundOn.value)
    return
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const osc = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    osc.type = type
    osc.frequency.value = freq
    g.gain.value = gain
    osc.connect(g).connect(audioCtx.destination)
    osc.start()
    osc.stop(audioCtx.currentTime + duration)
  }
  catch {}
}

async function choose(i) {
  if (quiz.answered || quiz.done || savingResult.value)
    return
  const q = currentQuestion.value
  if (!q || !Array.isArray(q.options) || i < 0 || i >= q.options.length || quiz.eliminated.includes(i))
    return
  quiz.picked = i
  quiz.answered = true
  await runJudgement()
}

async function retryJudgement() {
  if (!quiz.judgeFailed || quiz.judging)
    return
  await runJudgement()
}

async function runJudgement() {
  const q = currentQuestion.value
  const idx = quiz.index
  if (!q || quiz.judging || quiz.judged)
    return
  quiz.judging = true
  quiz.judgeFailed = false
  let ok = true
  let lastCorrect = false
  let serverData = null
  // 服务端权威判题（后端取题且本题尚未揭晓答案）：题库题的 answer 初始为 -1（未知），判过后才回填真实答案
  if (quiz.session && Number.isInteger(q.question_id) && q.answer === -1) {
    try {
      const elapsedMs = Math.max(0, Math.min(120000, Date.now() - (quiz.questionStartedAt || Date.now())))
      const res = await gameApi.islandAnswer({ session: quiz.session, question_id: q.question_id, answer: quiz.picked, elapsed_ms: elapsedMs })
      const data = res?.data || {}
      serverData = data
      lastCorrect = Boolean(data.correct)
      // 本题已判过分：回填正确答案与解析，供选项高亮、回顾与错题本收录
      if (Number.isInteger(data.answer))
        q.answer = data.answer
      if (typeof data.explanation === 'string' && data.explanation)
        q.explanation = data.explanation
    }
    catch {
      ok = false
    }
  }
  else {
    lastCorrect = quiz.picked === q.answer
  }
  quiz.judging = false
  if (!ok) {
    // 判题服务没响应：不扣心、不计分、不进错题本，保留本次作答让用户重试（服务端幂等回放）
    quiz.judgeFailed = true
    return
  }
  // 判题等待期间已重开新局或切题：丢弃迟到结果
  if (quiz.done || quiz.index !== idx || currentQuestion.value !== q)
    return
  applyJudgement(lastCorrect, serverData)
}

function applyJudgement(correct, serverData = null) {
  quiz.judged = true
  quiz.judgeFailed = false
  quiz.lastCorrect = correct
  const q = currentQuestion.value
  const picked = quiz.picked

  if (serverData) {
    // 服务端权威状态：爱心/连击/道具次数/反应名/伤害都以服务端回包为准
    quiz.combo = Number(serverData.combo ?? 0)
    quiz.maxCombo = Math.max(quiz.maxCombo, Number(serverData.max_combo ?? quiz.combo))
    quiz.hearts = Math.max(0, Number(serverData.hearts_left ?? quiz.hearts))
    quiz.reaction = String(serverData.reaction || '')
    quiz.lastDamage = Number(serverData.damage || 0)
    quiz.lastArmorDamage = Number(serverData.armor_damage || 0)
    quiz.lastSkillNote = String(serverData.skill_note || '')
    quiz.lastSkillTriggered = Boolean(serverData.skill_triggered)
    if (serverData.energy != null)
      quiz.energy = Number(serverData.energy)
    if (serverData.max_energy != null)
      quiz.maxEnergy = Number(serverData.max_energy)
    if (serverData.armor_left != null)
      quiz.armorLeft = Math.max(0, Number(serverData.armor_left))
    if (serverData.armor_max != null)
      quiz.armorMax = Math.max(0, Number(serverData.armor_max))
    if (serverData.has_remaining != null)
      quiz.lastHasRemaining = Boolean(serverData.has_remaining)
    if (Number(serverData.armor_gained) > 0)
      $message.warning(`🔥 领主进入狂暴阶段，展开 ${serverData.armor_gained} 点元素护甲！先破甲再伤血`)
    if (serverData.armor_broken) {
      playTone(240, 0.12, 'square', 0.04)
      setTimeout(playTone, 100, 520, 0.12, 'triangle', 0.04)
    }
    if (serverData.power_left)
      applyPowerLeft(serverData.power_left)
    if (!correct && serverData.shield_used) {
      quiz.shieldOn = false
      $message.info('🛡️ 护心盾生效，抵挡了这次伤害！')
    }
  }
  else {
    if (correct) {
      quiz.combo += 1
      quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo)
      quiz.reaction = quiz.combo >= 5 ? '链式反应' : (quiz.combo >= 3 ? '剧烈燃烧' : (quiz.combo >= 2 ? '酸碱中和' : ''))
    }
    else {
      if (quiz.shieldOn) {
        quiz.shieldOn = false
        playTone(420, 0.12, 'sine', 0.04)
      }
      else {
        quiz.hearts = Math.max(0, quiz.hearts - 1)
        playTone(180, 0.15, 'sawtooth', 0.04)
      }
      quiz.combo = 0
      quiz.reaction = ''
    }
  }

  if (q)
    q._done = true
  if (correct) {
    quiz.correctCount += 1
    // 连对音效随 combo 升调，最高到 880×1.5，营造「越答越顺」的听感
    const base = 880 * Math.min(1.5, 1 + quiz.combo * 0.08)
    playTone(base, 0.09, 'triangle', 0.04)
    setTimeout(playTone, 90, base * 1.25, 0.07, 'triangle', 0.03)
    removeWrong(q)
    if (serverData && Number(serverData.damage) > 0) {
      pushDamagePop(Number(serverData.damage))
      playBossHit()
    }
  }
  else {
    addWrong(q)
    triggerWrongShake()
  }

  if (serverData && quiz.kind === 'boss') {
    quiz.bossHp = Number(serverData.boss_hp_left ?? quiz.bossHp)
    quiz.bossMaxHp = Math.max(1, Number(serverData.boss_max_hp ?? quiz.bossMaxHp))
    quiz.bossPhase = Number(serverData.boss_phase ?? quiz.bossPhase)
    quiz.bossDefeated = Boolean(serverData.boss_defeated)
    if (serverData.boss_killed_now && serverData.boss_reward) {
      const rw = serverData.boss_reward
      grantBossRewardLocal(rw)
      $message.success(`🎉 讨伐成功！+${rw.points || 0} 积分 · +${rw.dust || 0} ✦ 星尘 · +${rw.essence || 0} ✨ 精华`)
    }
    else if (serverData.boss_killed_now && !serverData.boss_reward) {
      quiz.bossKilledShown = true
      $message.success('🎖️ 切磋击倒领主！本次伤害已计入单局统计')
    }
  }
  if (quiz.kind === 'boss') {
    const arenaInfo = {
      correct: Boolean(correct),
      damage: Number(serverData?.damage || 0),
      armorDamage: Number(serverData?.armor_damage || 0),
      armorBroken: Boolean(serverData?.armor_broken),
      armorGained: Number(serverData?.armor_gained || 0),
      combo: quiz.combo,
      shieldUsed: Boolean(serverData?.shield_used),
      defeated: Boolean(quiz.bossDefeated),
    }
    if (quiz.bossDefeated)
      bossArenaRef.value?.playDefeat?.()
    else
      bossArenaRef.value?.playHit?.(arenaInfo)
  }

  quiz.review.push({
    content: q?.content || '',
    options: q?.options || [],
    answer: Number.isInteger(q?.answer) ? q.answer : -1,
    picked,
    correct,
    explanation: q?.explanation || '',
  })
  if (quiz.kind === 'level' && !quiz.session && !quiz.done) {
    // 本地题池回退模式：每答一题写一次进行中进度（completed=0 不累计尝试次数）
    const percent = Math.round((quiz.correctCount * 100) / quiz.questions.length)
    gameApi.islandSaveProgress({
      node_key: quiz.nodeKey,
      level: quiz.level,
      status: 'playing',
      score: percent,
      completed: 0,
    }).catch(() => {})
  }
}

async function nextQuestion() {
  if (quiz.done || quiz.judging || savingResult.value)
    return
  if (quiz.bossDefeated) {
    await finishQuiz()
    return
  }
  if (!quiz.judged)
    return
  if (quiz.hearts <= 0) {
    await finishQuiz()
    return
  }
  // 优先从当前位置向后找下一个未答题（兼容断点续玩中的题洞/乱序已答题）
  let nextIdx = -1
  for (let k = quiz.index + 1; k < quiz.questions.length; k++) {
    if (!quiz.questions[k]?._done) {
      nextIdx = k
      break
    }
  }
  if (nextIdx < 0) {
    for (let k = 0; k < quiz.index; k++) {
      if (!quiz.questions[k]?._done) {
        nextIdx = k
        break
      }
    }
  }
  if (nextIdx < 0 || (quiz.session && quiz.lastHasRemaining === false)) {
    await finishQuiz()
    return
  }
  quiz.index = nextIdx
  quiz.picked = -1
  quiz.answered = false
  quiz.judged = false
  quiz.judgeFailed = false
  quiz.lastCorrect = false
  quiz.eliminated = []
  quiz.reaction = ''
  quiz.lastDamage = 0
  quiz.lastArmorDamage = 0
  quiz.lastSkillNote = ''
  quiz.jamLocked = false
  quiz.questionStartedAt = Date.now()
}

function triggerResultFx(cleared) {
  if (quiz.fxDone)
    return
  quiz.fxDone = true
  if (cleared) {
    playTone(523, 0.12, 'triangle', 0.05)
    setTimeout(playTone, 120, 659, 0.12, 'triangle', 0.05)
    setTimeout(playTone, 240, 784, 0.16, 'triangle', 0.05)
    setTimeout(playTone, 380, 1046, 0.22, 'triangle', 0.05)
    triggerStarBurst()
  }
  else {
    playTone(330, 0.16, 'sine', 0.04)
    setTimeout(playTone, 180, 262, 0.22, 'sine', 0.04)
  }
}

function applySettle(data) {
  if (!data)
    return
  quiz.settle = data
  if (Number.isFinite(Number(data.score)))
    quiz.score = Number(data.score)
  if (Number.isFinite(Number(data.correct_count)))
    quiz.correctCount = Number(data.correct_count)
  if (Number.isFinite(Number(data.max_combo)))
    quiz.maxCombo = Math.max(quiz.maxCombo, Number(data.max_combo))
  quiz.stars = Number.isFinite(Number(data.stars)) ? Number(data.stars) : starsForScore(quiz.score)
  quiz.cleared = Boolean(data.cleared)
  if (data.mode === 'daily') {
    if (data.award != null)
      quiz.award = Number(data.award)
    if (data.record)
      daily.record = data.record
    if (data.streak != null)
      daily.streak = Number(data.streak)
    if (data.points != null)
      points.value = Number(data.points)
  }
  if (data.build)
    applyBuild(data.build)
  triggerResultFx(quiz.kind === 'boss' ? quiz.bossDefeated : quiz.cleared)
}

async function finishQuiz() {
  if (quiz.done || savingResult.value)
    return
  quiz.done = true
  if (!quiz.session) {
    quiz.score = quiz.questions.length ? Math.round((quiz.correctCount * 100) / quiz.questions.length) : 0
    quiz.cleared = quiz.kind === 'boss' ? quiz.bossDefeated : quiz.score >= 60
    quiz.stars = starsForScore(quiz.score)
    triggerResultFx(quiz.cleared)
  }
  await persistQuizResult()
}

/* 成绩入库单独抽出：网络失败时可在结算页点「重试保存」补交，不用整局重打 */
async function persistQuizResult() {
  if (savingResult.value)
    return
  savingResult.value = true
  quiz.saveError = ''
  try {
    if (quiz.kind === 'daily') {
      if (quiz.session) {
        const res = await gameApi.islandSettle({ session: quiz.session })
        applySettle(res?.data || {})
        $message.success(res.message || '试炼成绩已记录')
        cardsRef.value?.reload(true)
      }
      else {
        const res = await gameApi.islandDailySubmit({ score: quiz.score, correct_count: quiz.correctCount })
        quiz.award = Number(res.data?.points_awarded || 0)
        applyBuild(res.data?.build)
        Object.assign(daily, {
          record: res.data?.record || daily.record,
          streak: Number(res.data?.streak ?? daily.streak),
        })
        $message.success(res.message || '试炼成绩已记录')
      }
    }
    else if (quiz.kind === 'review') {
      $message.success(wrongList.value.length
        ? `错题重练完成，答对 ${quiz.correctCount} 题，错题本还剩 ${wrongList.value.length} 题`
        : '错题重练完成，错题本已全部掌握')
    }
    else if (quiz.kind === 'tower') {
      const res = await gameApi.islandSettle({ session: quiz.session })
      const d = res?.data || {}
      applySettle(d)
      $message.success(`题塔成绩已记录${d.dust_awarded ? ` · +${d.dust_awarded} ✦ 星尘` : ''}${d.essence_awarded ? ` · +${d.essence_awarded} ✨ 精华` : ''}${d.milestone_awarded ? ' · 🗼 里程碑达成！' : ''}${d.daily_bonus ? ' · 🎁 今日登塔礼！' : ''}`)
      await load()
      cardsRef.value?.reload(true)
    }
    else if (quiz.kind === 'boss') {
      const res = await gameApi.islandSettle({ session: quiz.session })
      applySettle(res?.data || {})
      $message.success(res.message || '讨伐结算完成')
      await load()
      bossRef.value?.reload()
      cardsRef.value?.reload(true)
    }
    else {
      if (quiz.session) {
        const res = await gameApi.islandSettle({ session: quiz.session })
        const d = res?.data || {}
        applySettle(d)
        $message.success(`${d.cleared ? '关卡通过，进度已保存' : '成绩已保存'}${d.dust_awarded ? ` · +${d.dust_awarded} ✦ 星尘` : ''}${d.essence_awarded ? ` · +${d.essence_awarded} ✨ 精华` : ''}${d.site_built ? '，站点建成' : ''}`)
        await load()
        cardsRef.value?.reload(true)
      }
      else {
        // 本地题池回退：沿用旧版保存接口
        const res = await gameApi.islandSaveProgress({
          node_key: quiz.nodeKey,
          level: quiz.level,
          status: quiz.cleared ? 'cleared' : 'playing',
          score: quiz.score,
          completed: 1,
        })
        const saved = res?.data || {}
        applyBuild(saved.build)
        const dustBonus = Number(saved.dust_awarded || 0)
        $message.success(`${quiz.cleared ? '关卡通过，进度已保存' : '成绩已保存'}${dustBonus > 0 ? ` · +${dustBonus} ✦ 星尘${saved.site_built ? '，站点建成' : ''}` : ''}`)
        await load()
      }
    }
    saveFailed.value = false
    loadActiveRuns()
    if (quiz.kind !== 'review') {
      questsRef.value?.reload(true)
    }
  }
  catch (e) {
    saveFailed.value = quiz.kind !== 'review'
    quiz.saveError = e?.message || ''
    $message.error(e.message || '保存失败，可点「重试保存」')
  }
  finally {
    savingResult.value = false
  }
}

const passHint = computed(() => {
  if (quiz.kind === 'review')
    return '重练答对会自动移出错题本'
  if (quiz.kind === 'boss')
    return '答对造成伤害：连击越高伤害越高 · 20 秒内作答有速度加成 · 击败领主领取首杀奖励'
  const total = quiz.questions.length
  if (!total)
    return ''
  return `通过线 60 分（答对 ${Math.ceil(total * 0.6)} 题）· 满分 3★ · 答对 ${Math.ceil(total * 0.8)} 题 2★`
})

const keyHintMax = computed(() => Math.min(8, currentQuestion.value?.options?.length || 4))

function onQuizKeydown(event) {
  if (!quiz.show || quiz.done || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
    return
  const tag = event.target && event.target.tagName
  if (tag && /INPUT|TEXTAREA|SELECT/.test(tag))
    return
  if (event.key === 'Enter') {
    if (quiz.answered && quiz.judged && !savingResult.value) {
      event.preventDefault()
      nextQuestion()
    }
    return
  }
  if (quiz.answered)
    return
  const key = String(event.key || '').toLowerCase()
  const index = /^[1-8]$/.test(key) ? Number(key) - 1 : (/^[a-h]$/.test(key) ? key.charCodeAt(0) - 97 : -1)
  if (index < 0)
    return
  const q = currentQuestion.value
  if (!q || index >= q.options.length || quiz.eliminated.includes(index))
    return
  event.preventDefault()
  choose(index)
}

const route = useRoute()

/* 支持外部「快速开始」直达：?daily=1 每日试炼 / ?review=1 错题重练 / ?summon=1 元素祈愿 / ?node=xxx&level=n 指定关卡 */
async function applyRouteStart() {
  const q = route.query || {}
  if (q.realm === '1') {
    nextTick(() => {
      const el = document.querySelector('[data-testid="island-realm"]')
      if (el && el.scrollIntoView)
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return
  }
  if (q.summon === '1') {
    summonShow.value = true
    return
  }
  if (q.tower === '1') {
    startTower()
    return
  }
  if (q.quests === '1') {
    questsRef.value?.reload(true)
    nextTick(() => {
      const el = document.getElementById('island-quests-card')
      if (el && el.scrollIntoView)
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return
  }
  if (q.resume === '1') {
    if (activeRuns.value.length)
      await resumeRun(activeRuns.value[0])
    else
      $message.info('当前没有未完成的战局，直接开启新挑战吧')
    return
  }
  if (q.daily === '1') {
    startDaily()
    return
  }
  if (q.boss === '1') {
    startBoss()
    return
  }
  if (q.visit) {
    const rawVisit = Array.isArray(q.visit) ? q.visit[0] : q.visit
    const visitId = Number(rawVisit)
    if (visitId > 0)
      await visitIsland(visitId)
    return
  }
  if (q.review === '1') {
    if (wrongList.value.length)
      startReview()
    else
      $message.info('错题本还是空的，先闯关吧')
    return
  }
  if (q.node) {
    const key = Array.isArray(q.node) ? q.node[0] : q.node
    const node = nodes.value.find(n => n.key === key)
    if (!node)
      return
    selectedKey.value = node.key
    if (!node.unlocked) {
      $message.info('先完成上一站至少一个关卡，才能登上这一站')
      return
    }
    const rawLevel = Array.isArray(q.level) ? q.level[0] : q.level
    const lv = Math.min(3, Math.max(1, Number(rawLevel) || 1))
    await startLevel(lv)
  }
}

onMounted(async () => {
  try {
    soundOn.value = localStorage.getItem('ss-island-sound') !== '0'
  }
  catch { /* 本地存储不可用时默认开启 */ }
  window.addEventListener('keydown', onQuizKeydown)
  speedTimer = setInterval(() => {
    nowTick.value = Date.now()
  }, 150)
  loadWrong()
  loadDaily()
  syncWrong()
  await Promise.all([load(), loadActiveRuns()])
  // 注意：本页由 layout 以 route.fullPath 作 key，不要用 router.replace 清 query（会重挂页面并清空当前局）
  applyRouteStart()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onQuizKeydown)
  if (speedTimer)
    clearInterval(speedTimer)
})
</script>

<style scoped>
.island-title {
  font-size: 20px;
  font-weight: 800;
}
.daily-card {
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.35);
  background: linear-gradient(120deg, rgba(245, 197, 66, 0.1), transparent 70%), var(--glass-bg);
}
.island-map-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  border-radius: 16px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
}
.island-map-scroll::-webkit-scrollbar {
  display: none;
}
.island-map-hint {
  display: none;
}
.island-scene-shell {
  width: 100%;
}
.island-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--app-text-3);
}
.island-legend b {
  color: rgb(var(--primary-color, 49, 108, 114));
  font-variant-numeric: tabular-nums;
}
.build-base {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
}
.build-row-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 4px;
  border-bottom: 1px dashed var(--n-border-color);
}
.build-row-item:last-child {
  border-bottom: none;
}
.build-meta {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 180px;
  flex: 1;
}
.build-icon {
  font-size: 20px;
  line-height: 1.2;
}
.codex-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.codex-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 4px;
  border: 1px dashed var(--n-border-color);
  border-radius: 10px;
  font-size: 12px;
  color: var(--app-text-3);
  opacity: 0.6;
  text-align: center;
}
.codex-cell.got {
  opacity: 1;
  border-style: solid;
  border-color: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 42%, var(--n-border-color));
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 7%, transparent);
  color: var(--n-text-color);
}
.codex-icon {
  font-size: 20px;
  line-height: 1.2;
}
.codex-name {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.selected-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 22px;
  border: 2px solid;
  flex-shrink: 0;
}
.selected-name {
  font-weight: 800;
}
.level-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
}
.rank {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 800;
  background: var(--n-color-embedded);
  flex-shrink: 0;
}
.rank-1 {
  background: #f5c542;
  color: #3a2a00;
}
.level-stars {
  color: #f5c542;
  font-size: 14px;
  letter-spacing: 1px;
}
.rank-2 {
  background: #cfd8e3;
  color: #2a3442;
}
.rank-3 {
  background: #d99a6c;
  color: #3a1f0a;
}
.board-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-meta {
  color: var(--app-text-3);
  font-size: 12px;
  white-space: nowrap;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.wrong-sync-tip {
  margin-top: 4px;
  font-size: 12px;
  color: var(--app-text-2);
}
.pass-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--app-text-3);
}
.kbd-hint {
  margin-top: 12px;
  font-size: 12px;
  color: var(--app-text-3);
}
@media (max-width: 767px) {
  .kbd-hint {
    display: none;
  }
}
.quiz-content {
  font-size: 17px;
  line-height: 1.8;
  font-weight: 600;
}
.quiz-result {
  text-align: center;
  padding: 12px;
}
.result-score {
  font-size: 40px;
  font-weight: 900;
  color: rgb(var(--primary-color, 49, 108, 114));
  margin-bottom: 8px;
}
.result-stars {
  font-size: 26px;
  color: #f5c542;
  letter-spacing: 4px;
  margin-bottom: 6px;
}
/* ---- 打磨动效（纯 CSS，零外部资源）---- */
.quiz-content.is-wrong-shake {
  animation: quiz-shake 0.4s ease;
}
@keyframes quiz-shake {
  20% {
    transform: translateX(-6px);
  }
  40% {
    transform: translateX(5px);
  }
  60% {
    transform: translateX(-4px);
  }
  80% {
    transform: translateX(3px);
  }
}
.result-score.is-pop {
  animation: score-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes score-pop {
  0% {
    transform: scale(0.4);
    opacity: 0;
  }
  70% {
    transform: scale(1.15);
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
.result-stars.is-burst {
  animation: star-burst 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes star-burst {
  0% {
    transform: scale(0.3) rotate(-30deg);
    opacity: 0;
  }
  60% {
    transform: scale(1.25) rotate(6deg);
  }
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}
.star-confetti {
  position: relative;
  height: 0;
}
.confetti-dot {
  position: absolute;
  left: 50%;
  top: -18px;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: hsl(var(--hue, 40), 85%, 60%);
  animation: confetti-fly 0.9s ease-out var(--delay, 0ms) forwards;
  opacity: 0;
}
@keyframes confetti-fly {
  0% {
    transform: translate(0, 0) rotate(0deg) scale(0.6);
    opacity: 1;
  }
  100% {
    transform: translate(var(--dx, 0), var(--dy, -60px)) rotate(280deg) scale(1);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .quiz-content.is-wrong-shake,
  .result-score.is-pop,
  .result-stars.is-burst,
  .confetti-dot {
    animation: none;
  }
}
.hearts {
  letter-spacing: 1px;
}
.review-row {
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
  font-size: 13px;
  line-height: 1.7;
}

@media (max-width: 900px) {
  .codex-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
/* 窄屏手机：小岛保持最小可读宽度，在卡片内横向滑动，避免六个站点文字互相压叠 */
@media (max-width: 767px) {
  .island-scene-shell {
    min-width: 640px;
  }
  .island-map-hint {
    display: block;
    margin-top: 6px;
    text-align: center;
    font-size: 12px;
    color: var(--app-text-3, #777);
  }
  .build-row-item {
    padding: 8px 0;
  }
}
.achievement {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px dashed var(--n-border-color);
  border-radius: 10px;
  opacity: 0.55;
  height: 100%;
}
.achievement.done {
  opacity: 1;
  border-style: solid;
  border-color: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 45%, var(--n-border-color));
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 6%, transparent);
}
.ach-icon {
  font-size: 26px;
  flex-shrink: 0;
}
.ach-main {
  min-width: 0;
}
.ach-main b {
  font-size: 13.5px;
}
.checkin-strip {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.checkin-day {
  flex: 0 0 auto;
  width: 52px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  padding: 6px 4px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  color: var(--app-text-3);
}
.checkin-day.checked {
  border-color: rgb(var(--primary-color, 49, 108, 114));
  color: rgb(var(--primary-color, 49, 108, 114));
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 8%, transparent);
}
.checkin-day.today {
  box-shadow: 0 0 0 2px color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 25%, transparent);
}
.cd-dot {
  font-size: 14px;
  font-weight: 700;
}
.cd-week {
  font-size: 12px;
}

/* ==================== 化学小岛 3.0 新增样式 ==================== */
.visit-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  margin-bottom: 10px;
  border-radius: 12px;
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.45);
  background: rgba(var(--primary-color, 49, 108, 114), 0.08);
}
.visit-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 13px;
  line-height: 1.5;
}
.visit-stats,
.visit-showcase {
  font-size: 12px;
  opacity: 0.86;
}
.visit-card-chip {
  display: inline-block;
  margin: 0 4px 2px 0;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.16);
  font-size: 12px;
}
.level-note {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
}
.boss-hud {
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: linear-gradient(120deg, rgba(99, 102, 241, 0.14), rgba(245, 197, 66, 0.08));
  border: 1px solid rgba(128, 128, 128, 0.22);
}
.boss-arena-wrap {
  position: relative;
  margin-bottom: 10px;
}
.arena-toggle-btn {
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 4;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 255, 0.35);
  background: rgba(10, 16, 40, 0.72);
  color: #c7d2fe;
  font-size: 11px;
  line-height: 1.6;
  cursor: pointer;
  backdrop-filter: blur(4px);
}
.arena-toggle-btn:hover {
  background: rgba(49, 46, 129, 0.82);
  color: #fff;
}
.arena-toggle-btn:focus-visible {
  outline: 2px solid #fde68a;
  outline-offset: 2px;
}
.boss-hud-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.boss-hud-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.boss-hud-name {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
}
.boss-hud-hp-text {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.boss-hud-hp-track {
  position: relative;
  height: 14px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.25);
  overflow: visible;
}
.boss-hud-hp-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.45s ease;
  min-width: 0;
}
.damage-pop {
  position: absolute;
  right: 4px;
  top: -16px;
  font-size: 15px;
  font-weight: 900;
  color: #f97316;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
  animation: damageRise 0.95s ease-out forwards;
  pointer-events: none;
  white-space: nowrap;
}
@keyframes damageRise {
  0% {
    opacity: 0;
    transform: translateY(8px) scale(0.8);
  }
  25% {
    opacity: 1;
    transform: translateY(0) scale(1.15);
  }
  100% {
    opacity: 0;
    transform: translateY(-26px) scale(1);
  }
}
.speed-bar-wrap {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.speed-label {
  font-size: 11px;
  opacity: 0.82;
}
.speed-bar {
  height: 6px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.22);
  overflow: hidden;
}
.speed-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f97316, #fde047);
  transition: width 0.15s linear;
}
.reaction-banner {
  display: inline-block;
  margin-bottom: 8px;
  padding: 4px 12px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(245, 197, 66, 0.28), rgba(239, 68, 68, 0.22));
  border: 1px solid rgba(245, 197, 66, 0.6);
  font-size: 13px;
  font-weight: 800;
  animation: reactionPop 0.35s ease;
}
@keyframes reactionPop {
  0% {
    transform: scale(0.7);
    opacity: 0;
  }
  70% {
    transform: scale(1.08);
    opacity: 1;
  }
  100% {
    transform: scale(1);
  }
}
.result-gains {
  margin: 6px 0 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.6;
}
.visit-rules {
  font-size: 12px;
  line-height: 1.65;
  margin-bottom: 10px;
}
.visit-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}
.visit-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  line-height: 1.45;
}
.visit-prosperity {
  font-size: 12px;
  font-weight: 700;
  color: #b45309;
}
@media (max-width: 640px) {
  .boss-hud-head {
    gap: 6px;
  }
  .visit-banner {
    padding: 8px 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .damage-pop,
  .reaction-banner {
    animation: none;
  }
}

/* ==================== 第 10 轮：委托/续玩/能量战技/狂暴护甲 样式 ==================== */
.quest-top-btn {
  display: inline-flex;
  align-items: center;
}
.resume-strip {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.35);
  background: linear-gradient(135deg, rgba(var(--primary-color, 49, 108, 114), 0.12), rgba(245, 197, 66, 0.08));
}
.resume-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}
.resume-title {
  font-weight: 700;
  font-size: 13px;
}
.resume-hint {
  font-size: 12px;
}
.resume-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.resume-card {
  display: flex;
  align-items: stretch;
  border: 1px solid rgba(128, 128, 128, 0.24);
  border-radius: 10px;
  background: var(--glass-bg, rgba(255, 255, 255, 0.7));
  overflow: hidden;
  min-width: min(100%, 215px);
}
.resume-go {
  flex: 1;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  padding: 8px 11px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.resume-go:hover {
  background: rgba(var(--primary-color, 49, 108, 114), 0.1);
}
.resume-name {
  font-size: 13px;
  font-weight: 600;
}
.resume-meta {
  font-size: 12px;
  opacity: 0.75;
}
.resume-drop {
  width: 32px;
  border: 0;
  border-left: 1px solid rgba(128, 128, 128, 0.2);
  background: transparent;
  color: inherit;
  opacity: 0.6;
  font-size: 16px;
  cursor: pointer;
}
.resume-drop:hover {
  opacity: 1;
  background: rgba(239, 68, 68, 0.12);
}
.armor-bar-wrap {
  margin-top: 6px;
}
.armor-label {
  font-size: 11px;
  font-weight: 700;
  color: #0284c7;
}
.armor-bar-track {
  height: 6px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.18);
  overflow: hidden;
  margin-top: 2px;
}
.armor-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #38bdf8, #2563eb);
  border-radius: 999px;
  transition: width 0.3s ease;
}
.boss-skill-banner {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 11px;
  margin-bottom: 10px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.42);
  font-size: 12px;
  line-height: 1.5;
}
.boss-skill-banner[data-effect='thunder_jam'] {
  background: rgba(168, 85, 247, 0.14);
  border-color: rgba(168, 85, 247, 0.45);
}
.boss-skill-banner[data-effect='prism_refract'] {
  background: rgba(14, 165, 233, 0.14);
  border-color: rgba(14, 165, 233, 0.48);
}
.energy-panel {
  margin-bottom: 10px;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(var(--primary-color, 49, 108, 114), 0.09);
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.24);
}
.energy-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}
.energy-title {
  font-weight: 600;
}
.energy-num {
  font-variant-numeric: tabular-nums;
}
.energy-orbs {
  display: inline-flex;
  gap: 4px;
}
.energy-orb {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(128, 128, 128, 0.25);
  display: inline-block;
  transition:
    background 0.2s,
    transform 0.2s;
}
.energy-orb.active {
  background: #f59e0b;
  box-shadow: 0 0 6px rgba(245, 158, 11, 0.65);
  transform: scale(1.1);
}
.energy-tip {
  font-size: 11px;
  margin-left: auto;
}
.skill-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 8px;
}
.jam-lock-tip {
  font-size: 12px;
  color: #9333ea;
  align-self: center;
}
.skill-note-line {
  margin-top: 5px;
  font-weight: 600;
  font-size: 12px;
}
@media (max-width: 640px) {
  .resume-card {
    width: 100%;
  }
  .energy-tip {
    width: 100%;
    margin-left: 0;
  }
  .skill-btns :deep(.n-button) {
    flex: 1 1 calc(50% - 4px);
  }
}
.visit-search-row {
  margin: 10px 0 12px;
}
.visit-search-input {
  width: min(360px, 70vw);
}
</style>

<!-- 手机端观感升级：样式独立成文件，避免与玩法分支的 scoped 样式互相覆盖 -->
<style scoped src="./styles/island-mobile.css"></style>

<style src="./styles/island-mobile-global.css"></style>
