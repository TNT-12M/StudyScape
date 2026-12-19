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
              <n-button size="small" :loading="loading" @click="load">
                刷新
              </n-button>
            </template>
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
            <n-empty v-else description="还没有人上榜，来当第一个岛主" />
            <div class="muted" style="margin-top:10px">
              排名先按通关关卡数，再按最好成绩，最后按打卡次数。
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
          <span class="muted">答对 {{ quiz.correctCount }} 题</span>
        </n-space>
        <div class="quiz-content">
          {{ currentQuestion?.content }}
        </div>
        <n-space vertical style="margin-top:14px">
          <n-button
            v-for="(opt, i) in currentQuestion?.options || []" :key="i"
            block :disabled="quiz.answered" :type="optionType(i)" :ghost="!quiz.answered"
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
          <n-tag :type="quiz.cleared ? 'success' : 'warning'" size="large">
            {{ quiz.cleared ? '关卡通过！' : '再试一次就能通过' }}
          </n-tag>
          <p class="muted">
            答对 {{ quiz.correctCount }} / {{ quiz.questions.length }} 题 · 通过线 60 分
          </p>
          <n-space justify="center">
            <n-button @click="quiz.show = false">
              返回小岛
            </n-button>
            <n-button type="primary" @click="startLevel(quiz.level)">
              再挑战一次
            </n-button>
          </n-space>
        </div>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'

/* ============================================================
 * 题目配置（框架阶段）
 * key = `${nodeKey}:${level}`，level 为 1/2/3
 * 每题：{ content, options: [...], answer: 0, explanation }
 * 目前只演示了「元素森林」第一关，其余关卡填空即可自动启用。
 * ============================================================ */
const NODE_QUESTIONS = {
  'element_forest:1': [
    { content: '下列元素符号表示铁的是？', options: ['Fe', 'Cu', 'Ag', 'Au'], answer: 0, explanation: 'Fe 是铁，Cu 是铜，Ag 是银，Au 是金。' },
    { content: '空气中体积分数最大的气体是？', options: ['氧气', '氮气', '二氧化碳', '稀有气体'], answer: 1, explanation: '氮气约占空气体积的 78%。' },
    { content: '下列物质中属于纯净物的是？', options: ['空气', '蒸馏水', '食盐水', '生铁'], answer: 1, explanation: '蒸馏水只由水一种物质组成。' },
  ],
  // 'periodic_lighthouse:1': [...]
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

const selected = computed(() => nodes.value.find(n => n.key === selectedKey.value) || null)
const routePoints = computed(() => nodes.value.map(n => `${n.x},${n.y}`).join(' '))

const quiz = reactive({
  show: false,
  title: '',
  nodeKey: '',
  level: 1,
  questions: [],
  index: 0,
  picked: -1,
  answered: false,
  lastCorrect: false,
  correctCount: 0,
  score: 0,
  cleared: false,
  done: false,
})
const currentQuestion = computed(() => quiz.questions[quiz.index] || null)

function levelName(level) {
  return ({ 1: '基础关', 2: '进阶关', 3: '挑战关' })[level] || `第 ${level} 关`
}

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
    if (!selectedKey.value && nodes.value.length)
      selectedKey.value = nodes.value[0].key
    if (!nodes.value.some(n => n.key === selectedKey.value) && nodes.value.length)
      selectedKey.value = nodes.value[0].key
  }
  catch (e) { $message.error(e.message || '小岛加载失败') }
  finally { loading.value = false }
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

async function choose(i) {
  if (quiz.answered)
    return
  quiz.picked = i
  quiz.answered = true
  quiz.lastCorrect = i === currentQuestion.value?.answer
  if (quiz.lastCorrect)
    quiz.correctCount += 1
  // 实时保存进度：每答一题就写一次（状态仍是进行中）
  const percent = Math.round(quiz.correctCount * 100 / quiz.questions.length)
  gameApi.islandSaveProgress({
    node_key: quiz.nodeKey,
    level: quiz.level,
    status: 'playing',
    score: percent,
  }).catch(() => {})
}

async function nextQuestion() {
  if (quiz.index + 1 < quiz.questions.length) {
    quiz.index += 1
    quiz.picked = -1
    quiz.answered = false
    quiz.lastCorrect = false
    return
  }
  // 结算
  quiz.score = Math.round(quiz.correctCount * 100 / quiz.questions.length)
  quiz.cleared = quiz.score >= 60
  quiz.done = true
  try {
    await gameApi.islandSaveProgress({
      node_key: quiz.nodeKey,
      level: quiz.level,
      status: quiz.cleared ? 'cleared' : 'playing',
      score: quiz.score,
    })
    $message.success(quiz.cleared ? '关卡通过，进度已保存' : '成绩已保存')
    await load()
  }
  catch (e) { $message.error(e.message || '保存失败') }
}

onMounted(load)
</script>

<style scoped>
.island-title {
  font-size: 20px;
  font-weight: 800;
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
  color: var(--n-text-color-3);
  font-size: 12px;
  white-space: nowrap;
}
.muted {
  color: var(--n-text-color-3);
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
  color: var(--n-primary-color);
  margin-bottom: 8px;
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
  border-color: color-mix(in srgb, var(--n-primary-color) 45%, var(--n-border-color));
  background: color-mix(in srgb, var(--n-primary-color) 6%, transparent);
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
  color: var(--n-text-color-3);
}
.checkin-day.checked {
  border-color: var(--n-primary-color);
  color: var(--n-primary-color);
  background: color-mix(in srgb, var(--n-primary-color) 8%, transparent);
}
.checkin-day.today {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--n-primary-color) 25%, transparent);
}
.cd-dot {
  font-size: 14px;
  font-weight: 700;
}
.cd-week {
  font-size: 10px;
}
</style>
