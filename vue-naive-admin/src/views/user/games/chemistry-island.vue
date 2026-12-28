<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card :bordered="false" class="island-card">
        <template #header>
          <n-space align="center" size="small" wrap>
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
            <n-tag size="small">
              总积分 {{ points }}
            </n-tag>
          </n-space>
        </template>
        <template #header-extra>
          <n-space align="center">
            <n-tag v-if="checkin.streak" size="small" type="warning">
              🔥 连续 {{ checkin.streak }} 天
            </n-tag>
            <n-tag v-if="daily.streak" size="small" type="info">
              ⚡ 试炼连胜 {{ daily.streak }} 天
            </n-tag>
            <n-button
              type="primary" size="small"
              :disabled="checkin.checked_today" :loading="checkingIn"
              @click="doCheckin"
            >
              {{ checkin.checked_today ? '今日已打卡' : `每日打卡 +${checkin.points_per_checkin}` }}
            </n-button>
          </n-space>
        </template>

        <div class="island-map">
          <div class="sun" />
          <div class="cloud c1">
            ☁️
          </div>
          <div class="cloud c2">
            ☁️
          </div>
          <div class="island-shape" />
          <svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline :points="routePoints" />
          </svg>
          <button
            v-for="node in nodes" :key="node.key"
            class="node" :class="{ locked: !node.unlocked, selected: selected?.key === node.key }"
            :style="{ 'left': `${node.x}%`, 'top': `${node.y}%`, '--node-color': node.color }"
            :title="node.unlocked ? node.name : '先完成上一站'"
            type="button"
            @click="selectNode(node)"
          >
            <span class="node-icon">{{ node.unlocked ? node.icon : '🔒' }}</span>
            <span class="node-name">{{ node.name }}</span>
            <span class="node-stars">{{ '★'.repeat(node.stars) }}<span class="dim">{{ '★'.repeat(3 - node.stars) }}</span></span>
          </button>
        </div>
      </n-card>

      <n-card :bordered="false" class="daily-card">
        <n-space align="center" justify="space-between" wrap>
          <div>
            <div class="selected-name">
              ⚡ 每日岛主试炼 · 跨站 5 题
            </div>
            <div class="muted">
              <template v-if="daily.record">
                今日最佳 {{ daily.record.best_score }} 分 · 已挑战 {{ daily.record.attempts }} 次 · 连续达标 {{ daily.streak }} 天
              </template>
              <template v-else>
                每天一套固定跨站混编题，达标 60 分可得 +{{ daily.points_per_clear }} 积分
              </template>
            </div>
          </div>
          <n-space align="center" size="small">
            <n-tag v-if="daily.record && daily.record.points_awarded" size="small" type="success">
              ✅ 今日已达标
            </n-tag>
            <n-button size="small" @click="openDailyBoard">
              🏆 试炼榜
            </n-button>
            <n-button type="warning" size="small" :loading="dailyLoading" @click="startDaily">
              {{ daily.record ? '再冲一次' : '开始试炼' }}
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <n-card :bordered="false" class="wrong-card">
        <n-space align="center" justify="space-between" wrap>
          <div>
            <div class="selected-name">
              📕 错题重练 · 本地错题本
            </div>
            <div class="muted">
              <template v-if="wrongList.length">
                答错的题会自动收进这里，重练答对后自动移出 · 待复习 {{ wrongList.length }} 题
              </template>
              <template v-else>
                答错的题会自动收进这里，重练答对后自动移出；当前没有待复习错题
              </template>
            </div>
          </div>
          <n-space align="center" size="small">
            <n-button v-if="wrongList.length" size="tiny" quaternary @click="clearWrongList">
              清空
            </n-button>
            <n-button type="info" size="small" :disabled="!wrongList.length" @click="startReview">
              开始重练
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16">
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
                <div v-for="lv in selected.levels" :key="lv.level" class="level-row">
                  <div>
                    <b>{{ levelName(lv.level) }}</b>
                    <div class="muted">
                      <template v-if="lv.status === 'cleared'">
                        已通关 · 最好 {{ lv.best_score }} 分
                      </template>
                      <template v-else-if="lv.attempts">
                        已尝试 {{ lv.attempts }} 次 · 最好 {{ lv.best_score }} 分
                      </template>
                      <template v-else>
                        尚未挑战
                      </template>
                    </div>
                  </div>
                  <n-space align="center">
                    <span v-if="lv.stars" class="level-stars">{{ '★'.repeat(lv.stars) }}</span>
                    <n-tag v-if="lv.status === 'cleared'" size="small" type="success">
                      ★ 已通关
                    </n-tag>
                    <n-button size="small" :disabled="!selected.unlocked" @click="startLevel(lv.level)">
                      挑战
                    </n-button>
                  </n-space>
                </div>
              </n-space>
            </template>
            <n-empty v-else description="点击上方小岛上的站点" />
          </n-card>
        </n-gi>

        <n-gi>
          <n-card title="小岛榜单" :bordered="false">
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

      <n-card :bordered="false" title="小岛成就">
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
    </n-space>

    <!-- 答题弹窗 -->
    <n-modal v-model:show="quiz.show" preset="card" :title="quiz.title" style="width:min(640px,94vw)" :mask-closable="false">
      <template v-if="!quiz.done">
        <n-space align="center" justify="space-between" style="margin-bottom:12px">
          <n-tag size="small" type="info">
            第 {{ quiz.index + 1 }} / {{ quiz.questions.length }} 题
          </n-tag>
          <n-space size="small" align="center">
            <span class="hearts">{{ '❤️'.repeat(quiz.hearts) }}{{ '🤍'.repeat(3 - quiz.hearts) }}</span>
            <n-tag v-if="quiz.combo >= 2" size="small" type="warning">
              连对 x{{ quiz.combo }}
            </n-tag>
            <n-tag v-if="quiz.shield > 0" size="small" type="info">
              🛡️ 护心盾 {{ quiz.shield }}
            </n-tag>
            <span class="muted">答对 {{ quiz.correctCount }} 题</span>
          </n-space>
        </n-space>
        <div class="quiz-content">
          {{ currentQuestion?.content }}
        </div>
        <n-space v-if="!quiz.answered" size="small" style="margin-top:12px" wrap>
          <n-button size="tiny" :disabled="quiz.eliminate <= 0 || quiz.eliminated.length > 0" @click="useIslandPower('eliminate')">
            🔍 排除两项 ×{{ quiz.eliminate }}
          </n-button>
          <n-button size="tiny" :disabled="quiz.shield <= 0" @click="useIslandPower('shield')">
            🛡️ 护心盾 ×{{ quiz.shield }}
          </n-button>
          <n-button size="tiny" :disabled="quiz.swaps <= 0" @click="useIslandPower('swap')">
            ⏭️ 换一题 ×{{ quiz.swaps }}
          </n-button>
        </n-space>
        <n-space vertical style="margin-top:14px">
          <n-button
            v-for="(opt, i) in currentQuestion?.options || []" :key="i"
            block :disabled="quiz.answered || quiz.eliminated.includes(i)" :type="optionType(i)" :ghost="!quiz.answered"
            @click="choose(i)"
          >
            {{ letter(i) }}. {{ opt }}
          </n-button>
        </n-space>
        <n-alert v-if="quiz.answered" :type="quiz.lastCorrect ? 'success' : 'error'" :show-icon="false" style="margin-top:12px">
          {{ quiz.lastCorrect ? '答对了！' : '答错了。' }}
          <template v-if="currentQuestion?.explanation">
            {{ currentQuestion.explanation }}
          </template>
        </n-alert>
        <n-space justify="end" style="margin-top:14px">
          <n-button v-if="quiz.answered" type="primary" @click="nextQuestion">
            {{ quiz.index + 1 >= quiz.questions.length ? '查看结果' : '下一题' }}
          </n-button>
        </n-space>
      </template>
      <template v-else>
        <div class="quiz-result">
          <div class="result-score">
            {{ quiz.score }} 分
          </div>
          <div class="result-stars">
            {{ '★'.repeat(starsForScore(quiz.score)) }}{{ '☆'.repeat(3 - starsForScore(quiz.score)) }}
          </div>
          <n-tag :type="quiz.cleared ? 'success' : 'warning'" size="large">
            {{ resultTitle }}
          </n-tag>
          <p class="muted">
            答对 {{ quiz.correctCount }} / {{ quiz.questions.length }} 题 · 最高连对 {{ quiz.maxCombo }}<template v-if="quiz.kind !== 'review'">
              · 通过线 60 分
            </template>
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
          <n-space justify="center">
            <n-button @click="quiz.show = false">
              返回小岛
            </n-button>
            <n-button type="primary" :disabled="quiz.kind === 'review' && !wrongList.length" @click="retryQuiz">
              {{ quiz.kind === 'review' ? '继续重练' : '再挑战一次' }}
            </n-button>
          </n-space>
        </div>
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
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'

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
  ],
  'element_forest:2': [
    { content: '下列元素中属于金属元素的是？', options: ['钠', '氧', '氯', '硫'], answer: 0, explanation: '钠是金属元素，氧、氯、硫均为非金属元素。' },
    { content: '化合物中氧元素通常显的化合价是？', options: ['-2', '+2', '-1', '0'], answer: 0, explanation: '氧在大多数化合物中显 -2 价，过氧化物中为 -1 价。' },
    { content: '下列物质属于单质的是？', options: ['水', '氧气', '二氧化碳', '氯化钠'], answer: 1, explanation: '氧气由氧元素一种元素组成，属于单质。' },
    { content: '氯化钠的化学式是？', options: ['NaCl', 'NaOH', 'HCl', 'Na₂CO₃'], answer: 0, explanation: '钠显 +1 价、氯显 -1 价，按 1:1 组成 NaCl。' },
    { content: '二氧化碳中碳元素的化合价为？', options: ['+2', '+4', '-4', '0'], answer: 1, explanation: '氧为 -2 价，化合物化合价代数和为 0，故碳为 +4 价。' },
  ],
  'element_forest:3': [
    { content: '下列物质中，属于氧化物的是？', options: ['O₂', 'H₂O', 'KMnO₄', 'NaCl'], answer: 1, explanation: '氧化物是由两种元素组成且其中一种为氧的化合物；O₂ 是单质，KMnO₄ 含三种元素。' },
    { content: '已知镁元素显 +2 价，则氧化镁的化学式为？', options: ['MgO', 'Mg₂O', 'MgO₂', 'Mg₂O₂'], answer: 0, explanation: 'Mg²⁺ 与 O²⁻ 按 1:1 结合，化学式为 MgO。' },
    { content: '下列物质中氮元素化合价最高的是？', options: ['NH₃', 'N₂', 'HNO₃', 'NO'], answer: 2, explanation: 'NH₃ 中 N 为 -3，N₂ 中为 0，NO 中为 +2，HNO₃ 中为 +5，最高。' },
    { content: '「2H₂O」中数字「2」表示的含义正确的是？', options: ['2 个氢原子', '2 个水分子', '2 个氢分子', '水中含 2 个氢元素'], answer: 1, explanation: '化学式前的系数表示分子个数，2H₂O 表示 2 个水分子。' },
    { content: '生铁和钢性能不同的主要原因是？', options: ['含碳量不同', '含铁量不同', '颜色不同', '产地不同'], answer: 0, explanation: '生铁含碳量约 2%～4.3%，钢约 0.03%～2%，含碳量差异决定性能。' },
  ],
  'periodic_lighthouse:1': [
    { content: '氧元素的元素符号是？', options: ['O', 'H', 'C', 'N'], answer: 0, explanation: 'O 表示氧，H 氢、C 碳、N 氮。' },
    { content: '原子中带正电的粒子是？', options: ['质子', '电子', '中子', '分子'], answer: 0, explanation: '质子带正电，电子带负电，中子不带电。' },
    { content: '地壳中含量居第一位的金属元素是？', options: ['铁', '铝', '钙', '钠'], answer: 1, explanation: '地壳中含量前四位是氧、硅、铝、铁，铝是含量最高的金属元素。' },
    { content: '氢元素的元素符号是？', options: ['He', 'H', 'Hg', 'Ho'], answer: 1, explanation: 'H 表示氢；He 是氦，Hg 是汞。' },
    { content: '一个水分子中含有的氢原子个数是？', options: ['1', '2', '3', '4'], answer: 1, explanation: 'H₂O 的下标 2 表示一个水分子含 2 个氢原子。' },
  ],
  'periodic_lighthouse:2': [
    { content: '在原子中，原子序数一定等于？', options: ['中子数', '质子数', '相对原子质量', '电子层数'], answer: 1, explanation: '原子序数 = 核电荷数 = 质子数 = 核外电子数（中性原子）。' },
    { content: '某元素原子序数为 12，其核外电子数为？', options: ['10', '12', '14', '24'], answer: 1, explanation: '中性原子中核外电子数等于原子序数，即 12。' },
    { content: '元素周期表中，周期数等于原子的？', options: ['最外层电子数', '电子层数', '质子数', '中子数'], answer: 1, explanation: '周期数 = 核外电子层数；主族序数 = 最外层电子数。' },
    { content: '钠原子的核外电子排布为 2、8、1，它位于第几周期？', options: ['第一周期', '第二周期', '第三周期', '第四周期'], answer: 2, explanation: '有 3 个电子层，所以位于第三周期。' },
    { content: '最外层电子数为 8（氦为 2）的原子，其化学性质通常？', options: ['非常活泼', '比较稳定', '易失电子', '易得电子'], answer: 1, explanation: '达到相对稳定结构，稀有气体元素的化学性质很稳定。' },
  ],
  'periodic_lighthouse:3': [
    { content: '元素周期表中同一主族元素性质相似，主要原因是？', options: ['电子层数相同', '最外层电子数相同', '质子数相同', '中子数相同'], answer: 1, explanation: '最外层电子数决定元素的主要化学性质。' },
    { content: '同一周期从左到右，原子半径的总体变化趋势是？', options: ['逐渐增大', '逐渐减小', '保持不变', '先增大后减小'], answer: 1, explanation: '电子层数相同而核电荷数增大，原子核对电子吸引增强，半径逐渐减小。' },
    { content: '钠原子（2、8、1）在化学反应中容易？', options: ['失去 1 个电子', '得到 1 个电子', '得到 7 个电子', '不发生变化'], answer: 0, explanation: '最外层只有 1 个电子，易失去形成带 1 个单位正电荷的钠离子 Na⁺。' },
    { content: '氯原子（2、8、7）在化学反应中容易？', options: ['失去 7 个电子', '得到 1 个电子', '失去 1 个电子', '得到 8 个电子'], answer: 1, explanation: '最外层 7 个电子，易得到 1 个电子达到 8 电子稳定结构，形成 Cl⁻。' },
    { content: '下列关于元素周期表的说法，正确的是？', options: ['目前共有 7 个周期', '所有元素都是金属', '原子序数越大半径一定越大', '同一周期最外层电子数都相同'], answer: 0, explanation: '现行元素周期表有 7 个周期、18 个族（16 个族列）；同周期最外层电子数递增。' },
  ],
  'reaction_canyon:1': [
    { content: '下列属于化学变化的是？', options: ['铁生锈', '冰融化', '水蒸发', '玻璃破碎'], answer: 0, explanation: '铁生锈有新物质铁锈生成，是化学变化；其余只改变状态或形状。' },
    { content: '蜡烛燃烧的主要产物是？', options: ['水和二氧化碳', '只有水', '只有二氧化碳', '氧气'], answer: 0, explanation: '石蜡燃烧生成水和二氧化碳，属于化学变化。' },
    { content: '化学反应前后一定不变的是？', options: ['分子种类', '原子种类与数目', '物质种类', '分子数目'], answer: 1, explanation: '质量守恒定律的微观实质：原子种类、数目、质量都不变。' },
    { content: '下列现象属于物理变化的是？', options: ['纸张燃烧', '食物腐败', '酒精挥发', '钢铁锈蚀'], answer: 2, explanation: '酒精挥发只是状态改变，没有新物质生成。' },
    { content: '镁条燃烧时最明显的现象是？', options: ['发出耀眼白光，生成白色固体', '产生大量白雾', '生成黑色固体', '发出蓝紫色火焰'], answer: 0, explanation: '镁在氧气中燃烧发出耀眼白光，放热，生成白色氧化镁固体。' },
  ],
  'reaction_canyon:2': [
    { content: '反应 2H₂ + O₂ = 2H₂O 中，还原剂是？', options: ['H₂', 'O₂', 'H₂O', '没有还原剂'], answer: 0, explanation: '氢气得氧被氧化，作还原剂；氧气提供氧，作氧化剂。' },
    { content: '「一变多」的化学反应属于哪种基本反应类型？', options: ['化合反应', '分解反应', '置换反应', '复分解反应'], answer: 1, explanation: '分解反应是由一种反应物生成两种或两种以上生成物的反应。' },
    { content: '配平化学方程式时应依据？', options: ['质量守恒定律', '能量守恒定律', '分子大小不变', '反应快慢'], answer: 0, explanation: '配平使反应前后各元素原子数目相等，依据是质量守恒定律。' },
    { content: '下列反应属于置换反应的是？', options: ['C + O₂ = CO₂', '2KClO₃ = 2KCl + 3O₂↑', 'Fe + CuSO₄ = FeSO₄ + Cu', 'HCl + NaOH = NaCl + H₂O'], answer: 2, explanation: '置换反应是单质与化合物反应生成另一种单质和另一种化合物。' },
    { content: '铁与稀硫酸反应生成的气体是？', options: ['氧气', '氢气', '二氧化碳', '二氧化硫'], answer: 1, explanation: 'Fe + H₂SO₄ = FeSO₄ + H₂↑，活泼金属与稀酸反应放出氢气。' },
  ],
  'reaction_canyon:3': [
    { content: '将铁钉放入硫酸铜溶液，充分反应后溶液质量会？', options: ['增大', '减小', '不变', '无法判断'], answer: 1, explanation: '每 56 份铁进入溶液，置换出 64 份铜析出，溶液质量减少。' },
    { content: '下列反应能发生且产物正确的是？', options: ['Cu + 2HCl = CuCl₂ + H₂↑', 'Fe + 2AgNO₃ = Fe(NO₃)₂ + 2Ag', 'Ag + CuSO₄ = Ag₂SO₄ + Cu', 'Zn + 2NaOH = Zn(OH)₂ + H₂↑'], answer: 1, explanation: '铁的活动性强于银，可置换出银；铜、银在氢之后不能与稀盐酸反应置换氢。' },
    { content: '中和反应一定生成？', options: ['盐和水', '气体和沉淀', '单质和化合物', '只有盐'], answer: 0, explanation: '酸与碱作用生成盐和水的反应叫中和反应。' },
    { content: '在反应 A + 2B = 2C 中，若 8 g A 与足量 B 恰好反应生成 20 g C，则参加反应的 B 质量为？', options: ['4 g', '8 g', '12 g', '28 g'], answer: 2, explanation: '由质量守恒：m(B) = 20 - 8 = 12 g。' },
    { content: '下列过程中，物质被氧化的是？', options: ['CuO → Cu（失去氧）', 'Fe → Fe₂O₃（得到氧）', 'CO₂ → CO（失去氧）', 'H₂O → H₂（失去氧）'], answer: 1, explanation: '物质得到氧或失去电子的过程是氧化；铁得到氧变成氧化铁被氧化。' },
  ],
  'lab_dock:1': [
    { content: '取用粉末状药品应使用？', options: ['药匙', '镊子', '坩埚钳', '滴管'], answer: 0, explanation: '粉末状固体用药匙或纸槽，块状固体用镊子。' },
    { content: '给试管中的液体加热时，液体体积不应超过试管容积的？', options: ['1/3', '1/2', '2/3', '全部'], answer: 0, explanation: '防止沸腾溅出，液体体积一般不超过试管容积的 1/3。' },
    { content: '使用酒精灯时，应用哪部分火焰加热？', options: ['焰心', '内焰', '外焰', '任意部分'], answer: 2, explanation: '外焰与空气接触充分、温度最高，加热效率最好。' },
    { content: '用量筒量取液体读数时，视线应与？', options: ['液面上缘相平', '凹液面最低处相平', '液面下缘相平', '任意角度'], answer: 1, explanation: '读数时视线与量筒内液体凹液面的最低处保持水平。' },
    { content: '洗过的玻璃仪器洗净的标准是？', options: ['内壁无水珠', '内壁附着的水既不聚成水滴也不成股流下', '内壁完全干燥', '摸起来光滑'], answer: 1, explanation: '水膜均匀、既不聚滴也不成股流下，表明内壁已洗净。' },
  ],
  'lab_dock:2': [
    { content: '稀释浓硫酸的正确操作是？', options: ['把水沿器壁缓缓倒入浓硫酸中', '把浓硫酸沿器壁缓缓倒入水中并不断搅拌', '两者同时快速混合', '先加热再混合'], answer: 1, explanation: '浓硫酸密度大且溶解放热，必须「酸入水、沿器壁、慢慢倒、不断搅」。' },
    { content: '过滤操作中的「三靠」不包括？', options: ['烧杯口紧靠玻璃棒', '玻璃棒下端轻靠三层滤纸一侧', '漏斗下端管口紧靠烧杯内壁', '滤纸边缘紧靠漏斗口'], answer: 3, explanation: '三靠指烧杯口靠玻璃棒、玻璃棒靠三层滤纸、漏斗下端靠烧杯内壁；滤纸边缘应低于漏斗边缘。' },
    { content: '检查装置气密性的常用方法是？', options: ['直接加热', '把导管一端浸入水中，用手紧握容器外壁看是否有气泡', '倒入大量水', '用嘴吹气'], answer: 1, explanation: '手握使容器内气体受热膨胀，导管口冒气泡说明装置气密性良好。' },
    { content: '用托盘天平称量物体时，应遵循？', options: ['左码右物', '左物右码', '任意放置', '先加砝码再放物体'], answer: 1, explanation: '托盘天平使用规则为「左物右码」，加砝码先大后小。' },
    { content: '给试管里的固体加热时，试管口应？', options: ['略向上倾斜', '略向下倾斜', '竖直向上', '水平放置'], answer: 1, explanation: '略向下倾斜可防止冷凝水倒流回热的试管底部导致炸裂。' },
  ],
  'lab_dock:3': [
    { content: '除去二氧化碳中混有的少量氯化氢气体，宜通过？', options: ['氢氧化钠溶液', '饱和碳酸氢钠溶液', '浓硫酸', '澄清石灰水'], answer: 1, explanation: '饱和 NaHCO₃ 溶液可吸收 HCl 且几乎不吸收 CO₂；NaOH、石灰水会吸收 CO₂。' },
    { content: '鉴别硬水与软水最常用的试剂是？', options: ['肥皂水', '食盐水', '紫色石蕊试液', '澄清石灰水'], answer: 0, explanation: '加入肥皂水振荡：泡沫多、浮渣少的是软水，反之是硬水。' },
    { content: '如果不慎将少量浓硫酸沾到皮肤上，应立即？', options: ['先用大量水冲洗，再涂上 3%～5% 碳酸氢钠溶液', '直接涂氢氧化钠溶液', '用布擦干后不管', '用酒精擦拭'], answer: 0, explanation: '立即用大量水冲洗以稀释并带走热量，再用弱碱性碳酸氢钠溶液中和。' },
    { content: '用排水法收集气体时，若导管口刚有气泡就立刻收集，会导致？', options: ['气体更纯', '收集的气体混有装置内空气', '气体体积变大', '气体全部逸出'], answer: 1, explanation: '应先排尽装置内空气，待气泡连续均匀冒出时再开始收集。' },
    { content: '过滤后滤液仍然浑浊，可能的原因是？', options: ['滤纸破损或液面高于滤纸边缘', '漏斗下端靠烧杯壁', '玻璃棒下端靠三层滤纸', '滤纸边缘低于漏斗边缘'], answer: 0, explanation: '滤纸破损或液面超过滤纸边缘会使固体颗粒直接进入滤液。' },
  ],
  'mole_beach:1': [
    { content: '1 mol 任何物质含有的粒子数约为？', options: ['6.02×10²³', '3.14×10²³', '1.6×10¹⁹', '9.8×10²³'], answer: 0, explanation: '阿伏加德罗常数 NA ≈ 6.02×10²³ mol⁻¹。' },
    { content: '水的摩尔质量约为？', options: ['18 g/mol', '2 g/mol', '32 g/mol', '44 g/mol'], answer: 0, explanation: 'H₂O 的相对分子质量为 18，摩尔质量数值相同，单位为 g/mol。' },
    { content: '物质的量的符号和基本单位分别是？', options: ['m 和 g', 'n 和 mol', 'V 和 L', 'c 和 mol/L'], answer: 1, explanation: '物质的量用 n 表示，单位是摩尔（mol），是国际单位制七个基本量之一。' },
    { content: '1 mol 氧气（O₂）的质量是？', options: ['16 g', '32 g', '64 g', '2 g'], answer: 1, explanation: 'O₂ 相对分子质量为 32，1 mol 质量为 32 g。' },
    { content: '0.5 mol 水中约含有的水分子数为？', options: ['3.01×10²³', '6.02×10²³', '1.204×10²⁴', '0.5×10²³'], answer: 0, explanation: 'N = n × NA = 0.5 × 6.02×10²³ ≈ 3.01×10²³。' },
  ],
  'mole_beach:2': [
    { content: '36 g 水的物质的量是？', options: ['1 mol', '2 mol', '3 mol', '18 mol'], answer: 1, explanation: 'n = m/M = 36/18 = 2 mol。' },
    { content: '标准状况下，1 mol 任何气体的体积约为？', options: ['1 L', '11.2 L', '22.4 L', '44.8 L'], answer: 2, explanation: '标准状况（0℃、101 kPa）下气体摩尔体积 Vm ≈ 22.4 L/mol。' },
    { content: '标准状况下 11.2 L 二氧化碳的物质的量是？', options: ['0.25 mol', '0.5 mol', '1 mol', '2 mol'], answer: 1, explanation: 'n = V/Vm = 11.2/22.4 = 0.5 mol。' },
    { content: '2 mol 硫酸（H₂SO₄）中含氢原子的物质的量为？', options: ['2 mol', '4 mol', '6 mol', '8 mol'], answer: 1, explanation: '每个 H₂SO₄ 含 2 个 H 原子，2 mol × 2 = 4 mol 氢原子。' },
    { content: '相同质量的氧气和氢气，所含分子数之比（O₂:H₂）为？', options: ['1:1', '1:8', '1:16', '16:1'], answer: 2, explanation: '设质量均为 m，n(O₂):n(H₂) = (m/32):(m/2) = 1:16，分子数之比等于物质的量之比。' },
  ],
  'mole_beach:3': [
    { content: '某溶液溶质物质的量浓度为 2 mol/L，取 50 mL 其中含溶质的物质的量为？', options: ['0.01 mol', '0.05 mol', '0.1 mol', '1 mol'], answer: 2, explanation: 'n = cV = 2×0.050 = 0.1 mol。' },
    { content: '将 1 mol 溶质配成 500 mL 溶液，其物质的量浓度为？', options: ['0.5 mol/L', '1 mol/L', '2 mol/L', '5 mol/L'], answer: 2, explanation: 'c = n/V = 1/0.5 = 2 mol/L；注意体积指溶液体积而非溶剂体积。' },
    { content: '从 1 L 2 mol/L 的 NaCl 溶液中取出 100 mL，取出部分的浓度是？', options: ['0.2 mol/L', '0.5 mol/L', '2 mol/L', '20 mol/L'], answer: 2, explanation: '溶液均一稳定，取出任意体积浓度不变，仍为 2 mol/L。' },
    { content: '等物质的量的 CO 和 CO₂ 中，氧原子个数之比为？', options: ['1:1', '1:2', '2:1', '3:2'], answer: 1, explanation: '设各 1 mol，CO 含 1 mol O 原子，CO₂ 含 2 mol O 原子，比为 1:2。' },
    { content: '标准状况下 22.4 L 氮气所含分子数约为？', options: ['3.01×10²³', '6.02×10²³', '1.204×10²⁴', '2.24×10²³'], answer: 1, explanation: '22.4 L 为 1 mol，分子数约 6.02×10²³。' },
  ],
  'atom_peak:1': [
    { content: '原子核由什么组成？', options: ['质子和中子', '质子和电子', '中子和电子', '只有质子'], answer: 0, explanation: '原子核由质子和中子构成（普通氢原子只有质子、无中子），电子在核外运动。' },
    { content: '决定元素种类的是？', options: ['质子数', '中子数', '电子数', '相对原子质量'], answer: 0, explanation: '质子数（核电荷数）决定元素种类。' },
    { content: '原子中质量几乎全部集中在？', options: ['电子', '原子核', '核外空间', '质子与电子各半'], answer: 1, explanation: '电子质量约为质子的 1/1836，原子质量主要集中在原子核。' },
    { content: '氢原子（氕）的原子核中含有？', options: ['1 个质子、1 个中子', '1 个质子、0 个中子', '0 个质子、1 个中子', '1 个质子、1 个电子'], answer: 1, explanation: '普通氢原子（氕）核内只有 1 个质子，没有中子，电子在核外。' },
    { content: '关于原子和分子的说法，正确的是？', options: ['分子一定比原子大', '原子在化学变化中不可再分', '分子一定由不同种原子构成', '原子不带电说明没有电子'], answer: 1, explanation: '化学变化中分子可分、原子不可再分；原子不带电是因为质子数与电子数相等。' },
  ],
  'atom_peak:2': [
    { content: '钠原子失去 1 个电子后形成的粒子是？', options: ['Na⁻', 'Na⁺', 'Ne', 'Na₂'], answer: 1, explanation: '失去 1 个带负电的电子，质子数比电子数多 1，形成阳离子 Na⁺。' },
    { content: '氯原子得到 1 个电子后形成的离子符号是？', options: ['Cl⁺', 'Cl⁻', 'Cl₂', 'Cl'], answer: 1, explanation: '得到 1 个电子形成带 1 个单位负电荷的阴离子 Cl⁻。' },
    { content: '质子数相同而中子数不同的同一元素的不同原子互称？', options: ['同素异形体', '同位素', '同分异构体', '同系物'], answer: 1, explanation: '如碳-12 与碳-14 质子数均为 6、中子数不同，互为同位素。' },
    { content: '某元素原子核外电子排布为 2、8、8，其原子序数是？', options: ['8', '16', '18', '20'], answer: 2, explanation: '核外电子总数 = 2+8+8 = 18，中性原子原子序数 = 18（氩）。' },
    { content: '镁离子 Mg²⁺ 的核外电子数是？', options: ['10', '12', '14', '2'], answer: 0, explanation: '镁原子序数 12，失去 2 个电子后剩 10 个电子，与氖原子电子排布相同。' },
  ],
  'atom_peak:3': [
    { content: '某原子的质子数为 11、中子数为 12，其相对原子质量约为？', options: ['11', '12', '23', '24'], answer: 2, explanation: '相对原子质量 ≈ 质子数 + 中子数 = 11 + 12 = 23（钠）。' },
    { content: '某元素原子最外层电子数为 6，且有三个电子层，它在周期表中位于？', options: ['第二周期第ⅥA族', '第三周期第ⅥA族', '第三周期第ⅡA族', '第二周期第ⅦA族'], answer: 1, explanation: '三个电子层 → 第三周期；最外层 6 个电子 → 第ⅥA族（硫）。' },
    { content: '下列关于 Na 和 Na⁺ 的说法，正确的是？', options: ['质子数不同', '电子数相同', '化学性质相同', '核电荷数相同'], answer: 3, explanation: '原子变成离子只改变核外电子数，质子数（核电荷数）不变；二者化学性质差异很大。' },
    { content: '两种元素原子的质子数分别为 6 和 8，它们形成化合物的化学式可能是？', options: ['CO₂', 'NaCl', 'MgO', 'H₂O'], answer: 0, explanation: '6 号是碳、8 号是氧，可形成 CO 或 CO₂。' },
    { content: '已知某离子 X²⁻ 核外有 10 个电子，则 X 的原子序数为？', options: ['8', '10', '12', '14'], answer: 0, explanation: 'X²⁻ 比中性原子多 2 个电子，故中性原子电子数 = 10 - 2 = 8，原子序数为 8（氧）。' },
  ],
}

/* 六站知识速览：给闯关补一段可复用的考点提示 */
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
const checkingIn = ref(false)
const achievements = reactive({ items: [], earned: 0, total: 0 })
const checkinDays = ref([])
const recommendation = ref(null)
const dailyLoading = ref(false)
const daily = reactive({ today: '', record: null, points_per_clear: 10, streak: 0 })
const dailyBoard = reactive({ show: false, loading: false, items: [], myRank: 0, myStreak: 0 })

/* 本地错题本：答错自动收录，重练答对自动移出，仅存本机 localStorage */
const WRONG_KEY = 'ss-island-wrong-v1'
const wrongList = ref([])

/* 小岛榜单区间：all 总榜 | week 本周榜 */
const boardRange = ref('all')
const boardLoading = ref(false)
const boardRank = ref(0)

const selected = computed(() => nodes.value.find(n => n.key === selectedKey.value) || null)
const routePoints = computed(() => nodes.value.map(n => `${n.x},${n.y}`).join(' '))

const quiz = reactive({
  show: false,
  kind: 'level', // level | daily | review
  title: '',
  nodeKey: '',
  level: 1,
  questions: [],
  eliminate: 2,
  shield: 1,
  swaps: 1,
  eliminated: [],
  award: 0,
  index: 0,
  picked: -1,
  answered: false,
  lastCorrect: false,
  correctCount: 0,
  score: 0,
  cleared: false,
  done: false,
  hearts: 3,
  combo: 0,
  maxCombo: 0,
  review: [],
})
const currentQuestion = computed(() => quiz.questions[quiz.index] || null)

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
  if (quiz.kind === 'review')
    return quiz.cleared ? '错题重练达标！' : '继续巩固，把错题拿下'
  return quiz.cleared ? '关卡通过！' : '再试一次就能通过'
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
    if (!selectedKey.value && nodes.value.length)
      selectedKey.value = nodes.value[0].key
    if (!nodes.value.some(n => n.key === selectedKey.value) && nodes.value.length)
      selectedKey.value = nodes.value[0].key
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

/* ---------------- 本地错题本 ---------------- */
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
  wrongList.value = [...wrongList.value, entry[0]]
  saveWrong()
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
}

function clearWrongList() {
  if (!wrongList.value.length)
    return
  wrongList.value = []
  saveWrong()
  $message.success('错题本已清空')
}

function startReview() {
  const list = wrongList.value.slice(0, 20)
  if (!list.length) {
    $message.info('当前没有待复习的错题')
    return
  }
  Object.assign(quiz, {
    show: true,
    kind: 'review',
    title: `错题重练 · 本地错题本（${list.length} 题）`,
    nodeKey: '',
    level: 0,
    questions: list.map(q => ({
      content: q.content,
      options: q.options.slice(),
      answer: q.answer,
      explanation: q.explanation,
    })),
    index: 0,
    picked: -1,
    answered: false,
    lastCorrect: false,
    correctCount: 0,
    score: 0,
    cleared: false,
    done: false,
    hearts: 3,
    combo: 0,
    maxCombo: 0,
    review: [],
    eliminate: 2,
    shield: 1,
    swaps: 0,
    eliminated: [],
    award: 0,
  })
}

function retryQuiz() {
  if (quiz.kind === 'daily')
    startDaily()
  else if (quiz.kind === 'review')
    startReview()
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

function startDaily() {
  const questions = dailyQuestions()
  Object.assign(quiz, {
    show: true,
    kind: 'daily',
    title: `每日岛主试炼 · ${daily.today || chinaDateKey()}`,
    nodeKey: '',
    level: 0,
    questions,
    index: 0,
    picked: -1,
    answered: false,
    lastCorrect: false,
    correctCount: 0,
    score: 0,
    cleared: false,
    done: false,
    hearts: 3,
    combo: 0,
    maxCombo: 0,
    review: [],
    eliminate: 1,
    shield: 1,
    swaps: 1,
    eliminated: [],
    award: 0,
  })
}

function useIslandPower(kind) {
  if (quiz.answered || !currentQuestion.value)
    return
  if (kind === 'eliminate') {
    if (quiz.eliminate <= 0 || quiz.eliminated.length)
      return
    const wrong = currentQuestion.value.options.map((_, i) => i).filter(i => i !== currentQuestion.value.answer)
    quiz.eliminated = wrong.slice(0, Math.min(2, Math.max(0, wrong.length - 1)))
    quiz.eliminate -= 1
    playTone(660, 0.08, 'sine', 0.03)
  }
  else if (kind === 'shield') {
    if (quiz.shield <= 0)
      return
    quiz.shield -= 1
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
    $message.info('已换一题')
  }
}

function selectNode(node) {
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
  }
  catch (e) { $message.error(e.message || '打卡失败') }
  finally { checkingIn.value = false }
}

function startLevel(level) {
  if (!selected.value)
    return
  const questions = NODE_QUESTIONS[`${selected.value.key}:${level}`] || []
  if (!questions.length) {
    $message.info('这一关的题目还在路上：在 NODE_QUESTIONS 里填入即可开始。')
    return
  }
  Object.assign(quiz, {
    show: true,
    kind: 'level',
    title: `${selected.value.name} · ${levelName(level)}`,
    nodeKey: selected.value.key,
    level,
    questions: questions.map(q => ({ ...q })),
    index: 0,
    picked: -1,
    answered: false,
    lastCorrect: false,
    correctCount: 0,
    score: 0,
    cleared: false,
    done: false,
    hearts: 3,
    combo: 0,
    maxCombo: 0,
    review: [],
    eliminate: 2,
    shield: 1,
    swaps: 1,
    eliminated: [],
    award: 0,
  })
}

function letter(i) {
  return 'ABCD'[i] || '?'
}

function optionType(i) {
  if (!quiz.answered)
    return 'default'
  if (i === currentQuestion.value?.answer)
    return 'success'
  if (i === quiz.picked)
    return 'error'
  return 'default'
}

let audioCtx = null
function playTone(freq = 660, duration = 0.08, type = 'sine', gain = 0.04) {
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
  if (quiz.answered)
    return
  quiz.picked = i
  quiz.answered = true
  quiz.lastCorrect = i === currentQuestion.value?.answer
  if (quiz.lastCorrect) {
    quiz.correctCount += 1
    quiz.combo += 1
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo)
    playTone(1046, 0.1, 'triangle', 0.04)
    removeWrong(currentQuestion.value)
  }
  else {
    if (quiz.shield > 0) {
      quiz.shield -= 1
      playTone(420, 0.12, 'sine', 0.04)
    }
    else {
      quiz.hearts = Math.max(0, quiz.hearts - 1)
      playTone(180, 0.15, 'sawtooth', 0.04)
    }
    quiz.combo = 0
    addWrong(currentQuestion.value)
  }
  quiz.review.push({
    content: currentQuestion.value?.content || '',
    options: currentQuestion.value?.options || [],
    answer: currentQuestion.value?.answer ?? -1,
    picked: i,
    correct: quiz.lastCorrect,
    explanation: currentQuestion.value?.explanation || '',
  })
  if (quiz.kind === 'level') {
    // 实时保存进度：每答一题就写一次（状态仍是进行中）
    const percent = Math.round(quiz.correctCount * 100 / quiz.questions.length)
    gameApi.islandSaveProgress({
      node_key: quiz.nodeKey,
      level: quiz.level,
      status: 'playing',
      score: percent,
    }).catch(() => {})
  }
}

async function nextQuestion() {
  if (quiz.hearts <= 0 || quiz.index + 1 >= quiz.questions.length) {
    await finishQuiz()
    return
  }
  quiz.index += 1
  quiz.picked = -1
  quiz.answered = false
  quiz.lastCorrect = false
  quiz.eliminated = []
}

async function finishQuiz() {
  quiz.score = Math.round(quiz.correctCount * 100 / quiz.questions.length)
  quiz.cleared = quiz.score >= 60
  quiz.done = true
  playTone(quiz.cleared ? 784 : 330, 0.16, 'triangle', 0.05)
  if (quiz.cleared)
    setTimeout(playTone, 140, 1046, 0.2, 'triangle', 0.05)
  try {
    if (quiz.kind === 'daily') {
      const res = await gameApi.islandDailySubmit({ score: quiz.score, correct_count: quiz.correctCount })
      quiz.award = Number(res.data?.points_awarded || 0)
      Object.assign(daily, {
        record: res.data?.record || daily.record,
        streak: Number(res.data?.streak ?? daily.streak),
      })
      $message.success(res.message || '试炼成绩已记录')
    }
    else if (quiz.kind === 'review') {
      $message.success(wrongList.value.length
        ? `错题重练完成，答对 ${quiz.correctCount} 题，错题本还剩 ${wrongList.value.length} 题`
        : '错题重练完成，错题本已全部掌握')
    }
    else {
      await gameApi.islandSaveProgress({
        node_key: quiz.nodeKey,
        level: quiz.level,
        status: quiz.cleared ? 'cleared' : 'playing',
        score: quiz.score,
      })
      $message.success(quiz.cleared ? '关卡通过，进度已保存' : '成绩已保存')
      await load()
    }
  }
  catch (e) { $message.error(e.message || '保存失败') }
}

onMounted(() => {
  loadWrong()
  load()
  loadDaily()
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
.island-map {
  position: relative;
  height: 420px;
  border-radius: 16px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 55%, #1f6f7a 0%, #14505f 45%, #0d3140 100%);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.sun {
  position: absolute;
  right: 8%;
  top: 8%;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: radial-gradient(circle, #ffe58a, #f5c542 70%);
  box-shadow: 0 0 40px rgba(245, 197, 66, 0.65);
}
.cloud {
  position: absolute;
  font-size: 30px;
  opacity: 0.75;
  animation: drift 26s linear infinite;
}
.cloud.c1 {
  top: 12%;
  left: 8%;
}
.cloud.c2 {
  top: 22%;
  left: 55%;
  animation-duration: 34s;
  animation-delay: -8s;
}
@keyframes drift {
  0% {
    transform: translateX(-10px);
  }
  50% {
    transform: translateX(18px);
  }
  100% {
    transform: translateX(-10px);
  }
}
.island-shape {
  position: absolute;
  inset: 12% 10% 10%;
  background: radial-gradient(ellipse at 50% 45%, #6fbf73 0%, #4a9a58 42%, #2f6f45 70%, #235237 100%);
  border-radius: 48% 52% 44% 56% / 46% 44% 56% 54%;
  box-shadow:
    inset 0 -18px 40px rgba(0, 0, 0, 0.25),
    0 18px 40px rgba(0, 0, 0, 0.25);
  opacity: 0.92;
}
.route {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.route polyline {
  fill: none;
  stroke: rgba(255, 255, 255, 0.55);
  stroke-width: 0.6;
  stroke-dasharray: 2 1.6;
  stroke-linecap: round;
}
.node {
  position: absolute;
  transform: translate(-50%, -50%);
  border: none;
  background: transparent;
  color: #fff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 0;
  width: 96px;
}
.node-icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 26px;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--node-color) 85%, #fff), var(--node-color));
  border: 3px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.35);
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}
.node:hover .node-icon {
  transform: translateY(-3px) scale(1.05);
}
.node.selected .node-icon {
  box-shadow:
    0 0 0 4px rgba(255, 255, 255, 0.35),
    0 10px 24px rgba(0, 0, 0, 0.45);
}
.node.locked {
  opacity: 0.65;
}
.node.locked .node-icon {
  filter: grayscale(0.7);
}
.node-name {
  font-size: 12px;
  font-weight: 700;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
  white-space: nowrap;
}
.node-stars {
  font-size: 11px;
  color: #f5c542;
  letter-spacing: 1px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
}
.node-stars .dim {
  color: rgba(255, 255, 255, 0.35);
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
  .island-map {
    height: 330px;
  }
  .node {
    width: 74px;
  }
  .node-icon {
    width: 42px;
    height: 42px;
    font-size: 21px;
  }
  .node-name {
    font-size: 10.5px;
  }
  .node-stars {
    font-size: 9px;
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
  font-size: 11px;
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
  font-size: 10px;
}
</style>
