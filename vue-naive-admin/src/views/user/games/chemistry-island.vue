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
