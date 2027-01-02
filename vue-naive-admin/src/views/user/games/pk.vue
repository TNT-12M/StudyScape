<template>
  <AppPage ref="pkPageRef" class="pk-page" :class="{ 'is-mobile-pk': compactUi }">
    <n-card :bordered="false" class="pk-main-card" :class="{ 'is-focus': focusMode }">
      <template #header>
        <span>做题 PK 擂台赛</span>
      </template>
      <template #header-extra>
        <n-space>
          <n-tag size="small" type="info">
            {{ modeLabel }}
          </n-tag>
          <n-button size="small" @click="openNew">
            新窗口打开
          </n-button>
        </n-space>
      </template>

      <div class="pk-mode-bar">
        <!-- 手机/窄容器用原生按钮网格分段：规避 radio-group 的 __splitor 与边框圆角错位，触控区规整 -->
        <div v-if="compactUi" class="pk-mode-grid" role="radiogroup" aria-label="对战模式">
          <button
            v-for="m in mobileModeOptions"
            :key="m.value"
            type="button"
            role="radio"
            class="pk-mode-btn"
            :class="{ active: mode === m.value }"
            :aria-checked="mode === m.value"
            @click="mode = m.value; applyMode(m.value)"
          >
            {{ m.label }}
          </button>
        </div>
        <n-radio-group v-else v-model:value="mode" size="small" class="pk-mode-tabs" @update:value="applyMode">
          <n-radio-button value="local">
            双人同屏
          </n-radio-button>
          <n-radio-button value="ai">
            人机对战
          </n-radio-button>
          <n-radio-button value="challenge">
            好友挑战
          </n-radio-button>
          <n-radio-button value="sprint">
            限时冲刺
          </n-radio-button>
        </n-radio-group>
        <n-select v-if="mode === 'ai'" v-model:value="aiLevel" :options="aiLevelOptions" class="pk-ai-select" style="width:130px" @update:value="applyAiLevel" />
        <div v-if="compactUi" class="pk-mobile-tools">
          <n-button
            size="small"
            secondary
            class="pk-settings-btn"
            :type="settingsOpen ? 'primary' : 'default'"
            :aria-expanded="settingsOpen"
            aria-label="题库与挑战设置"
            title="题库与挑战设置"
            @click="settingsOpen = !settingsOpen"
          >
            ⚙️ 题库
          </n-button>
          <n-button size="small" secondary :disabled="!iframeReady" aria-label="复制挑战链接" title="复制挑战链接" @click="copyChallenge">
            🔗 分享
          </n-button>
          <n-button size="small" secondary :type="focusMode ? 'warning' : 'default'" :aria-label="focusMode ? '退出全屏查看战绩' : '全屏擂台'" :title="focusMode ? '退出全屏（Esc）查看战绩' : '全屏对战'" @click="focusMode = !focusMode">
            {{ focusMode ? '✕ 退出' : '⛶ 全屏' }}
          </n-button>
        </div>
        <n-button v-if="!compactUi" size="small" :disabled="!iframeReady" @click="copyChallenge">
          🔗 复制挑战链接
        </n-button>
      </div>

      <div class="pk-advanced" :class="{ 'is-open': settingsOpen }">
        <n-space wrap align="center" size="small" class="pk-challenge-tags">
          <n-tag v-if="challengeInfo" size="small" type="success">
            {{ challengeInfo }}
          </n-tag>
          <n-tag v-if="challengeStats.attempts" size="small" type="info">
            已有 {{ challengeStats.attempts }} 人挑战 · 最高 {{ challengeStats.best_score }} 分
          </n-tag>
          <n-tag v-if="challengeStats.my_best !== null" size="small" type="warning">
            我的最佳 {{ challengeStats.my_best }} 分 · 第 {{ challengeStats.my_rank }} 名
          </n-tag>
          <n-tag v-if="challengeResult" size="small" type="success">
            {{ challengeResult }}
          </n-tag>
          <n-tag v-if="challengeExpiresAt" size="small" type="info">
            ⏳ 截止 {{ challengeExpiresAt }}
          </n-tag>
        </n-space>
        <div v-if="shareLink" class="share-box">
          <span class="share-label">短链已复制 · {{ shareLink.length }} 字符（只带 8 位挑战码，不含题目与答案）：</span>
          <code class="share-link">{{ shareLink }}</code>
          <n-button size="tiny" tertiary @click="copyShareLink">
            再复制
          </n-button>
        </div>
        <n-space wrap align="center" class="pk-filter-bar">
          <n-select v-model:value="filters.education_level" :options="levelOptions" aria-label="学段" style="width:120px" @update:value="loadSubjects" />
          <n-select v-model:value="filters.subject" :options="subjectOptions" placeholder="全部科目" aria-label="科目" clearable style="width:140px" />
          <n-select v-model:value="filters.difficulty" :options="difficultyOptions" placeholder="全部难度" aria-label="难度" clearable style="width:130px" />
          <n-input-number v-model:value="filters.count" :min="1" :max="30" aria-label="取题数量" placeholder="题数" style="width:150px" />
          <n-button type="primary" :loading="loadingBank" :disabled="!iframeReady" @click="loadFromBank">
            从题库取题
          </n-button>
          <n-button :disabled="!iframeReady" @click="useDemo">
            使用示例题
          </n-button>
          <n-tag v-if="bankInfo" size="small" type="success">
            {{ bankInfo }}
          </n-tag>
        </n-space>
      </div>

      <iframe ref="iframeRef" :src="src" :style="frameStyle" class="pk-frame" title="做题 PK 擂台赛" allow="autoplay" allowfullscreen @load="onIframeLoad" />
      <div class="muted pk-help-muted">
        内置 176 道九大学科精选题，可在擂台内按学科/难度筛选；支持双人抢答、人机对战、好友挑战与 60 秒限时冲刺，每局还有排除两项/冻结对手道具、双倍回合与 S/A/B/C 评级。
        快捷键：Q/P 抢答、数字 1–8 或字母 A–H 选项、Esc 暂停（暂停会遮住题目，切出页面也会自动暂停）。
        点「复制挑战链接」会生成一条 8 位短码短链（24 小时内有效，链接只带挑战码、不含题目与答案），好友打开后与你同题 PK；旧版长链接仍可正常打开。
      </div>
    </n-card>

    <n-grid :cols="isMobile || compactPk ? 1 : 2" :x-gap="16" :y-gap="16">
      <n-gi>
        <n-card title="我的 PK 战绩" :bordered="false">
          <template #header-extra>
            <n-space align="center" size="small">
              <n-tag v-if="pkRank" size="small" type="warning">
                {{ pkRange === 'week' ? '本周' : '全站' }}第 {{ pkRank }} 名
              </n-tag>
              <n-button size="tiny" :loading="statsLoading" @click="loadStats">
                刷新
              </n-button>
            </n-space>
          </template>
          <template v-if="stats.games">
            <n-grid :cols="4" :x-gap="8" :y-gap="8">
              <n-gi>
                <div class="stat-box">
                  <b>{{ stats.games }}</b><span>总场次</span>
                </div>
              </n-gi>
              <n-gi>
                <div class="stat-box">
                  <b>{{ stats.wins }}</b><span>胜场</span>
                </div>
              </n-gi>
              <n-gi>
                <div class="stat-box">
                  <b>{{ stats.best_score }}</b><span>最高分</span>
                </div>
              </n-gi>
              <n-gi>
                <div class="stat-box">
                  <b>{{ stats.sprint_best }}</b><span>冲刺最佳</span>
                </div>
              </n-gi>
            </n-grid>
            <n-list v-if="stats.recent.length" size="small" style="margin-top:10px">
              <n-list-item v-for="(row, i) in stats.recent" :key="i">
                <n-space align="center" size="small" justify="space-between" style="width:100%">
                  <span>
                    <n-tag size="tiny" :type="row.result === 'win' ? 'success' : row.result === 'lose' ? 'error' : 'default'">
                      {{ resultLabel(row.result) }}
                    </n-tag>
                    {{ modeName(row.mode) }}
                  </span>
                  <span class="muted-inline">
                    {{ row.score }} : {{ row.opponent_score }}
                    <template v-if="row.grade"> · {{ row.grade }} 级</template>
                  </span>
                </n-space>
              </n-list-item>
            </n-list>
          </template>
          <n-empty v-else description="还没有战绩，打完一局会自动记录" size="small" />
        </n-card>
      </n-gi>
      <n-gi>
        <n-card title="PK 排行榜" :bordered="false">
          <template #header-extra>
            <n-radio-group v-model:value="pkRange" size="small" @update:value="loadStats">
              <n-radio-button value="all">
                总榜
              </n-radio-button>
              <n-radio-button value="week">
                本周
              </n-radio-button>
            </n-radio-group>
          </template>
          <n-list v-if="pkBoard.length" size="small">
            <n-list-item v-for="(row, i) in pkBoard" :key="row.user_id">
              <n-space align="center" size="small" style="width:100%">
                <span class="rank" :class="{ top: i < 3 }">{{ i + 1 }}</span>
                <span class="board-name">{{ row.name }}</span>
                <span class="board-meta">最高 {{ row.best_score }} 分 · {{ row.wins }} 胜 / {{ row.games }} 场</span>
              </n-space>
            </n-list-item>
          </n-list>
          <n-empty v-else description="还没有人上榜，打一局就能抢第一" size="small" />
          <div class="muted" style="margin-top:8px">
            排名先按单局最高分，再按胜场与总场次。
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <n-card title="擂台成就" :bordered="false" style="margin-top:16px">
      <template #header-extra>
        <n-tag size="small" type="success">
          已获得 {{ achievements.earned }} / {{ achievements.total }}
        </n-tag>
      </template>
      <n-grid :cols="isMobile || compactPk ? 2 : 3" :x-gap="12" :y-gap="12">
        <n-gi v-for="item in achievements.items" :key="item.key">
          <div class="achievement" :class="{ done: item.done }">
            <span class="ach-icon">{{ item.icon }}</span>
            <div class="ach-main">
              <b>{{ item.name }}</b>
              <div class="ach-desc">
                {{ item.desc }}
              </div>
            </div>
          </div>
        </n-gi>
      </n-grid>
    </n-card>
  </AppPage>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { gameApi } from '@/api/games'
import { phpQuestionsApi } from '@/api/php-modules'
import { useIsMobile } from '@/composables/useIsMobile'
import { useSessionStore } from '@/store'
import { copyToClipboard as copyText } from '@/utils/clipboard'

const { isMobile } = useIsMobile()

/* 窄容器（平板竖屏带侧栏时内容列常只有 480–600px）同样启用手机紧凑擂台外壳 */
const pkPageRef = ref(null)
const compactPk = ref(false)
const compactUi = computed(() => isMobile.value || compactPk.value)
let pageResizeObserver = null
let frameResizeObserver = null

function pageScrollerEl() {
  const root = pkPageRef.value?.$el || document.querySelector('.pk-page.app-page')
  return root instanceof HTMLElement ? root : null
}

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const src = `${import.meta.env.BASE_URL}games/pk-arena.html`
const iframeRef = ref(null)
const iframeReady = ref(false)
const loadingBank = ref(false)
const bankInfo = ref('')
const bankSession = ref('')
let bankLoadSeq = 0
let subjectLoadSeq = 0
const subjects = ref([])
const filters = reactive({ education_level: 'junior', subject: null, difficulty: null, count: 10 })

const mode = ref('local')
const aiLevel = ref('normal')
const challengeInfo = ref('')
const lastEnd = ref(null)
const pendingChallenge = ref(null)
const statsLoading = ref(false)
const pkRank = ref(0)
const pkBoard = ref([])
const pkRange = ref('all')
const challengeToken = ref('')
const challengeResult = ref('')
const challengeExpiresAt = ref('')
const shareLink = ref('')
const settingsOpen = ref(false)
// 手机端进入擂台默认沉浸对战（铺满视口，避免外层顶栏+底栏挤掉一半答题高度），点「退出」即可看战绩与排行榜
const focusMode = ref(isMobile.value)
const frameHeightPx = ref(0)
const frameStyle = computed(() => (
  compactUi.value && !focusMode.value && frameHeightPx.value > 0
    ? { height: `${frameHeightPx.value}px` }
    : undefined
))

function updateFrameHeight() {
  if (!compactUi.value || focusMode.value) {
    frameHeightPx.value = 0
    return
  }
  nextTick(() => {
    const el = iframeRef.value
    if (!el)
      return
    const rect = el.getBoundingClientRect()
    const tabbar = document.querySelector('.mobile-tabbar')
    const tabRect = tabbar && getComputedStyle(tabbar).display !== 'none' ? tabbar.getBoundingClientRect() : null
    const bottomLimit = tabRect && tabRect.top > rect.top ? tabRect.top : window.innerHeight
    const h = Math.floor(bottomLimit - rect.top - 8)
    // 横屏矮视口允许到 220px，竖屏至少 260px，避免超高内容被压缩在 iframe 内部
    const minH = window.innerHeight > window.innerWidth ? 260 : 210
    const nextH = Math.max(minH, h)
    if (Math.abs(nextH - frameHeightPx.value) > 1)
      frameHeightPx.value = nextH
  })
}

let frameMeasureRaf = 0
function scheduleFrameMeasure() {
  cancelAnimationFrame(frameMeasureRaf)
  frameMeasureRaf = requestAnimationFrame(updateFrameHeight)
}

function onPkKeydown(e) {
  if (e.key === 'Escape' && focusMode.value) {
    e.preventDefault()
    focusMode.value = false
  }
}

watch([settingsOpen, compactUi, focusMode], () => {
  nextTick(() => {
    scheduleFrameMeasure()
    const scroller = pageScrollerEl()
    if (scroller)
      scroller.style.overflow = focusMode.value ? 'hidden' : ''
    if (focusMode.value)
      window.scrollTo({ top: 0 })
  })
})
const challengeStats = reactive({ attempts: 0, best_score: 0, my_best: null, my_rank: 0 })
const stats = reactive({ games: 0, wins: 0, draws: 0, losses: 0, best_score: 0, avg_score: 0, sprint_best: 0, recent: [] })
const achievements = reactive({ items: [], earned: 0, total: 0 })

const modeNames = { local: '双人同屏', ai: '人机对战', challenge: '好友挑战', sprint: '限时冲刺' }
const mobileModeOptions = [
  { value: 'local', label: '双人同屏' },
  { value: 'ai', label: '人机对战' },
  { value: 'challenge', label: '好友挑战' },
  { value: 'sprint', label: '限时冲刺' },
]
const resultNames = { win: '胜', lose: '负', draw: '平', done: '完成' }
const modeName = value => modeNames[value] || '对局'
const resultLabel = value => resultNames[value] || '完成'

const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const difficultyOptions = [{ label: '基础', value: 1 }, { label: '中等', value: 2 }, { label: '困难', value: 3 }]
const aiLevelOptions = [{ label: 'AI 简单', value: 'easy' }, { label: 'AI 普通', value: 'normal' }, { label: 'AI 困难', value: 'hard' }]
const subjectOptions = computed(() => subjects.value.map(s => ({ label: s, value: s })))
const modeLabel = computed(() => ({ local: '双人同屏', ai: '人机对战', challenge: '好友挑战', sprint: '限时冲刺' })[mode.value] || '双人同屏')

function iframeApi() {
  return iframeRef.value?.contentWindow?.SS_PK
}

function openNew() {
  window.open(src, '_blank', 'noopener')
}

function applyMode(value) {
  iframeApi()?.setMode(value)
  if (value === 'challenge' && pendingChallenge.value)
    iframeApi()?.setChallenge(pendingChallenge.value)
}

function applyAiLevel(value) {
  iframeApi()?.setAiLevel(value)
}

async function loadSubjects() {
  filters.subject = null
  const seq = ++subjectLoadSeq
  try {
    const res = await phpQuestionsApi.subjects({ education_level: filters.education_level })
    if (seq !== subjectLoadSeq)
      return
    subjects.value = res.data?.subjects || []
  }
  catch {
    if (seq === subjectLoadSeq)
      subjects.value = []
  }
}

async function loadFromBank() {
  const seq = ++bankLoadSeq
  loadingBank.value = true
  try {
    const res = await gameApi.pkQuestions({ ...filters })
    if (seq !== bankLoadSeq)
      return
    const items = res.data?.items || []
    if (!items.length) {
      window.$message.warning('没有取到可用题目，换个科目或难度试试')
      return
    }
    bankSession.value = res.data?.session || ''
    iframeApi()?.setQuestions(items)
    bankInfo.value = `已载入 ${items.length} 道题库单选题`
    window.$message.success(bankInfo.value)
    if (isMobile.value)
      settingsOpen.value = false
  }
  catch (e) {
    if (seq === bankLoadSeq)
      window.$message.error(e.message || '取题失败')
  }
  finally {
    if (seq === bankLoadSeq)
      loadingBank.value = false
  }
}

function useDemo() {
  bankLoadSeq += 1
  loadingBank.value = false
  bankSession.value = ''
  iframeApi()?.setQuestions([])
  bankInfo.value = '使用内置示例题'
  if (isMobile.value)
    settingsOpen.value = false
}

/* ---------------- 好友挑战链接（兼容旧长链接） ---------------- */
function decodePayload(str) {
  const b = String(str).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4))
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

async function copyChallenge() {
  const api = iframeApi()
  if (!api)
    return
  const name = session.user?.nickname || session.user?.username || '好友'
  const score = lastEnd.value ? Number(lastEnd.value.scores?.[0] || 0) : 0
  const payload = api.buildChallenge(name, score)
  const questionCount = payload?.questions?.length || 0
  if (!questionCount) {
    // 题库题：前端没有答案，把当前判题会话交给服务端生成挑战快照（答案不经过浏览器）
    if (!bankSession.value) {
      window.$message.warning('当前没有可用题目，请先取题或使用示例题')
      return
    }
    payload.session = bankSession.value
  }
  // 挑战内容存服务端，链接只带 24 位短 token；生产环境为 Hash 路由，需用 vue-router 生成完整 href
  let resolved
  try {
    const res = await gameApi.pkChallengeCreate(payload)
    const token = res.data?.token
    if (!token)
      throw new Error('未获取到挑战编号')
    resolved = router.resolve({ name: 'AppGamePk', query: { c: token } })
  }
  catch (e) {
    window.$message.error(e.message || '生成挑战链接失败')
    return
  }
  const link = new URL(resolved.href, window.location.href).href
  const ok = await copyText(link)
  if (!ok) {
    window.$message.error('复制失败，请手动复制地址栏内容')
    return
  }
  shareLink.value = link
  challengeInfo.value = questionCount ? `已复制 · ${questionCount} 题 · 挑战分 ${score}` : `已复制 · 题库同题 · 挑战分 ${score}`
  window.$message.success(`短链已复制（${link.length} 字符），发给好友即可同题 PK`)
}

async function copyShareLink() {
  if (!shareLink.value)
    return
  const ok = await copyText(shareLink.value)
  if (ok)
    window.$message.success('短链已复制')
}

async function loadStats() {
  statsLoading.value = true
  try {
    const res = await gameApi.pkStats({ range: pkRange.value })
    Object.assign(stats, res.data?.stats || {})
    Object.assign(achievements, res.data?.achievements || { items: [], earned: 0, total: 0 })
    pkBoard.value = res.data?.leaderboard || []
    pkRank.value = Number(res.data?.my_rank || 0)
  }
  catch { /* 未登录或接口失败时保持默认 */ }
  finally { statsLoading.value = false }
}

async function submitChallengeResult(score) {
  if (!challengeToken.value)
    return
  try {
    const res = await gameApi.pkChallengeSubmit({ token: challengeToken.value, score })
    Object.assign(challengeStats, res.data?.stats || {})
    challengeResult.value = res.data?.beat_creator
      ? `🎉 超过了发起人（最佳 ${challengeStats.my_best} 分）`
      : `本次第 ${challengeStats.my_rank} 名（最佳 ${challengeStats.my_best} 分）`
  }
  catch { /* 挑战回执失败不打断结算 */ }
}

async function submitPkResult(data) {
  const scores = Array.isArray(data.scores) ? data.scores : [0, 0]
  const myScore = Number(scores[0] || 0)
  const opponentScore = data.mode === 'challenge' ? Number(data.shadowScore || 0) : Number(scores[1] || 0)
  try {
    const res = await gameApi.pkResultSubmit({
      mode: data.mode,
      score: myScore,
      opponent_score: opponentScore,
      rounds: Number(data.rounds) || 10,
      seconds: Number(data.seconds) || 25,
      grade: data.grade || '',
    })
    Object.assign(stats, res.data?.stats || {})
    if (res.data?.achievements)
      Object.assign(achievements, res.data.achievements)
    pkBoard.value = res.data?.leaderboard || pkBoard.value
    pkRank.value = Number(res.data?.my_rank || 0)
  }
  catch { /* 战绩上报失败不打断游戏体验 */ }
  if (data.mode === 'challenge')
    await submitChallengeResult(myScore)
}

async function onMessage(event) {
  // 只接受当前擂台 iframe 发来的消息：避免其他窗口/iframe 冒充答题请求触发判题接口
  if (event.source && event.source !== iframeRef.value?.contentWindow)
    return
  const data = event.data
  if (!data)
    return
  if (data.type === 'ss-pk-answer') {
    const sessionAtRequest = bankSession.value
    try {
      const res = await gameApi.pkAnswer({ session: sessionAtRequest, question_id: data.questionId, answer: data.answer, attempt: data.attempt })
      iframeApi()?.resolveAnswer(data.requestId, res.data)
    }
    catch (e) {
      iframeApi()?.rejectAnswer(data.requestId, e.message || '判题失败')
    }
    return
  }
  if (data.type === 'ss-pk-power') {
    const sessionAtRequest = bankSession.value
    try {
      const res = await gameApi.pkPower({ session: sessionAtRequest, question_id: data.questionId, power: data.power || 'eliminate' })
      iframeApi()?.resolvePower(data.requestId, res.data || {})
    }
    catch (e) {
      iframeApi()?.rejectPower(data.requestId, e.message || '道具暂时不可用')
    }
    return
  }
  if (data.type === 'ss-pk-finish') {
    const sessionAtRequest = bankSession.value
    try {
      const res = await gameApi.pkFinish({ session: sessionAtRequest })
      iframeApi()?.resolveFinish(data.requestId, res.data?.review || {})
      // 只清理本次请求使用的会话：若期间用户已另取新题（新会话），不要误清
      if (bankSession.value === sessionAtRequest)
        bankSession.value = ''
    }
    catch (e) {
      iframeApi()?.rejectFinish(data.requestId, e.message || '获取回顾失败')
    }
    return
  }
  if (data.type === 'ss-pk-end') {
    lastEnd.value = data
    if (modeNames[data.mode])
      mode.value = data.mode
    submitPkResult(data)
    if (data.usesServer)
      refreshBankForNext()
  }
}

/* 题库题对局结束后原判题会话已被消费：后台取一组新题并换新会话，保证「再来一局」仍可判题 */
async function refreshBankForNext() {
  const seq = ++bankLoadSeq
  try {
    const res = await gameApi.pkQuestions({ ...filters })
    const items = res.data?.items || []
    if (!items.length)
      throw new Error('empty')
    if (seq !== bankLoadSeq)
      return
    bankSession.value = res.data?.session || ''
    iframeApi()?.setQuestions(items, { start: false })
    bankInfo.value = `已载入 ${items.length} 道题库单选题`
  }
  catch {
    if (seq !== bankLoadSeq)
      return
    bankSession.value = ''
    iframeApi()?.setQuestions([], { start: false })
    bankInfo.value = '题库暂时不可用，下一局改用内置题库'
  }
}

/* 好友挑战可能与 iframe 加载乱序完成：两边就绪后同步一次（只应用一次） */
const challengeApplied = ref(false)
function applyChallengeIfReady() {
  if (!pendingChallenge.value || challengeApplied.value)
    return
  if (!iframeReady.value)
    return
  const api = iframeApi()
  if (!api)
    return
  challengeApplied.value = true
  if (api.setChallenge(pendingChallenge.value))
    mode.value = 'challenge'
  else
    window.$message.error('挑战链接内容无效')
}

function onIframeLoad() {
  iframeReady.value = true
  scheduleFrameMeasure()
  const api = iframeApi()
  if (!api)
    return
  api.setAiLevel(aiLevel.value)
  if (pendingChallenge.value) {
    applyChallengeIfReady()
  }
  else {
    api.setMode(mode.value)
  }
}

onMounted(async () => {
  window.addEventListener('message', onMessage)
  window.addEventListener('keydown', onPkKeydown)
  window.addEventListener('resize', scheduleFrameMeasure)
  const rootEl = pageScrollerEl()
  if (rootEl && typeof ResizeObserver !== 'undefined') {
    pageResizeObserver = new ResizeObserver(() => {
      compactPk.value = rootEl.clientWidth > 0 && rootEl.clientWidth < 820
      scheduleFrameMeasure()
    })
    pageResizeObserver.observe(rootEl)
    const modeBar = rootEl.querySelector('.pk-mode-grid') || rootEl.querySelector('.pk-mode-bar')
    if (modeBar) {
      frameResizeObserver = new ResizeObserver(scheduleFrameMeasure)
      frameResizeObserver.observe(modeBar)
    }
    compactPk.value = rootEl.clientWidth > 0 && rootEl.clientWidth < 820
  }
  scheduleFrameMeasure()
  if (session.defaultEducationLevel)
    filters.education_level = session.defaultEducationLevel
  await Promise.all([loadSubjects(), loadStats()])
  const shortToken = Array.isArray(route.query.c) ? route.query.c[0] : route.query.c
  const legacy = Array.isArray(route.query.challenge) ? route.query.challenge[0] : route.query.challenge
  if (shortToken) {
    try {
      const res = await gameApi.pkChallengeGet(shortToken)
      const data = res.data?.challenge
      if (!Array.isArray(data?.questions) || !data.questions.length)
        throw new Error('empty')
      pendingChallenge.value = data
      mode.value = 'challenge'
      challengeToken.value = shortToken
      challengeExpiresAt.value = String(res.data?.expires_at || '')
      Object.assign(challengeStats, res.data?.stats || { attempts: 0, best_score: 0, my_best: null, my_rank: 0 })
      challengeResult.value = ''
      challengeInfo.value = `来自 ${data.name || '好友'} 的挑战 · 目标 ${Number(data.score) || 0} 分`
      settingsOpen.value = true
    }
    catch (e) {
      window.$message.error(e.message || '挑战链接无效或已过期')
    }
  }
  else if (legacy) {
    // 兼容此前已发出的内嵌题目长链接
    try {
      const data = decodePayload(legacy)
      if (!Array.isArray(data?.questions) || !data.questions.length)
        throw new Error('empty')
      pendingChallenge.value = data
      mode.value = 'challenge'
      challengeExpiresAt.value = ''
      challengeInfo.value = `来自 ${data.name || '好友'} 的挑战 · 目标 ${Number(data.score) || 0} 分`
    }
    catch {
      window.$message.error('挑战链接无效或已损坏')
    }
  }
  // iframe 可能早于接口返回加载完成：在这里补一次同步
  applyChallengeIfReady()
  // 支持外部直达指定模式（?mode=sprint / ai / local），好友挑战链接优先
  if (!shortToken && !legacy) {
    const m = Array.isArray(route.query.mode) ? route.query.mode[0] : route.query.mode
    if (['local', 'ai', 'challenge', 'sprint'].includes(m) && m !== 'challenge') {
      mode.value = m
      applyMode(m)
    }
  }
})

onUnmounted(() => {
  window.removeEventListener('message', onMessage)
  window.removeEventListener('keydown', onPkKeydown)
  window.removeEventListener('resize', scheduleFrameMeasure)
  pageResizeObserver?.disconnect()
  frameResizeObserver?.disconnect()
  cancelAnimationFrame(frameMeasureRaf)
  const scroller = pageScrollerEl()
  if (scroller)
    scroller.style.overflow = ''
})
</script>

<style scoped>
.pk-mode-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.pk-challenge-tags {
  margin-bottom: 8px;
}
.pk-filter-bar {
  margin-bottom: 4px;
}
.pk-frame {
  width: 100%;
  height: 78vh;
  min-height: 560px;
  border: 0;
  border-radius: 12px;
  background: #0d1424;
}
.muted {
  margin-top: 10px;
  color: var(--app-text-3);
  font-size: 12px;
}
.share-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 0 0 12px;
  padding: 8px 10px;
  border: 1px dashed var(--n-border-color);
  border-radius: 10px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  font-size: 12px;
}
.share-label {
  color: var(--app-text-3);
}
.share-link {
  flex: 1;
  min-width: 200px;
  overflow-wrap: anywhere;
  font-size: 12px;
  color: rgb(var(--primary-color, 49, 108, 114));
  user-select: all;
}
.stat-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 6px;
  border-radius: 10px;
  background: var(--app-fill-soft);
}
.stat-box b {
  font-size: 22px;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--primary-color));
}
.stat-box span {
  font-size: 12px;
  color: var(--app-text-3);
}
.muted-inline {
  color: var(--app-text-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rank {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  background: var(--app-fill-soft);
  color: var(--app-text-2);
  flex: 0 0 22px;
}
.rank.top {
  background: rgba(245, 197, 66, 0.22);
  color: #b8860b;
}
.board-name {
  font-weight: 600;
  min-width: 60px;
}
.board-meta {
  margin-left: auto;
  color: var(--app-text-3);
  font-size: 12px;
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
  font-size: 24px;
  flex-shrink: 0;
}
.ach-main {
  min-width: 0;
}
.ach-main b {
  font-size: 13.5px;
}
.ach-desc {
  color: var(--app-text-3);
  font-size: 12px;
  margin-top: 2px;
}
/* 手机/窄容器端：模式切换独占满宽一行（四个按钮好按不省略），工具胶囊一行，筛选/分享收进可折叠面板 */
.is-mobile-pk .pk-main-card {
  --n-padding-top: 8px !important;
  --n-padding-bottom: 8px !important;
  --n-padding-left: 6px !important;
  --n-padding-right: 6px !important;
}
.is-mobile-pk .pk-main-card :deep(.n-card-header) {
  display: none;
}
.is-mobile-pk .pk-main-card :deep(.n-card-content) {
  padding-top: 0 !important;
}
.is-mobile-pk .pk-help-muted {
  display: none;
}
.is-mobile-pk .pk-mode-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px 6px;
  margin-bottom: 6px;
  min-width: 0;
}
.is-mobile-pk .pk-mode-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  flex: 1 1 100%;
  width: 100%;
  height: 42px;
  padding: 3px;
  gap: 3px;
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.24);
  border-radius: 12px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.08));
  box-sizing: border-box;
}
.is-mobile-pk .pk-mode-btn {
  appearance: none;
  min-width: 0;
  height: 34px;
  padding: 0 4px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--app-text-2, var(--n-text-color));
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.is-mobile-pk .pk-mode-btn.active {
  background: rgb(var(--primary-color, 49, 108, 114));
  color: #fff;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(var(--primary-color, 49, 108, 114), 0.28);
}
.is-mobile-pk .pk-mode-btn:focus-visible {
  outline: 2px solid rgb(var(--primary-color, 49, 108, 114));
  outline-offset: 1px;
}
.is-mobile-pk .pk-mode-bar :deep(.n-radio-button .n-radio-button__label) {
  width: 100%;
  overflow: visible;
  text-overflow: clip;
  text-align: center;
}
.is-mobile-pk .pk-ai-select {
  flex: 1 1 104px;
  width: auto !important;
  min-width: 100px;
  max-width: 150px;
}
.is-mobile-pk .pk-mobile-tools {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 6px !important;
  margin-left: auto;
}
.is-mobile-pk .pk-mobile-tools > :deep(div) {
  margin: 0 !important;
}
.is-mobile-pk .pk-mobile-tools :deep(.n-button) {
  min-width: 58px;
  height: 36px;
  padding: 0 8px;
  font-size: 12px;
  border-radius: 10px;
  white-space: nowrap;
}
@media (max-width: 370px) {
  .is-mobile-pk .pk-mobile-tools :deep(.n-button) {
    min-width: 52px;
    padding: 0 6px;
    font-size: 11.5px;
  }
  .is-mobile-pk .pk-ai-select {
    min-width: 96px;
  }
  .is-mobile-pk .pk-mode-bar :deep(.n-radio-button) {
    font-size: 12px;
  }
}
.is-mobile-pk .pk-advanced {
  display: none;
  padding: 8px;
  margin-bottom: 6px;
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
  background: var(--app-fill-soft);
}
.is-mobile-pk .pk-advanced.is-open {
  display: block;
}
.is-mobile-pk .pk-advanced .pk-challenge-tags {
  margin-bottom: 6px;
}
.is-mobile-pk .pk-advanced :deep(.n-tag) {
  max-width: 100%;
  height: auto;
  white-space: normal;
}
.is-mobile-pk .pk-filter-bar {
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px !important;
  margin-bottom: 0 !important;
  align-items: center !important;
}
.is-mobile-pk .pk-filter-bar > :deep(div) {
  margin: 0 !important;
  width: 100% !important;
  max-width: none !important;
  min-width: 0;
}
.is-mobile-pk .pk-filter-bar > :deep(div:has(.n-tag)) {
  grid-column: 1 / -1;
}
.is-mobile-pk .pk-filter-bar :deep(.n-select),
.is-mobile-pk .pk-filter-bar :deep(.n-input-number) {
  width: 100% !important;
  min-width: 0;
}
.is-mobile-pk .pk-filter-bar :deep(.n-button) {
  width: 100%;
  min-height: 38px;
}
.is-mobile-pk .pk-frame {
  height: 380px;
  min-height: 0;
  border-radius: 10px;
}
/* 手机端战绩与成就小卡不挤字 */
.is-mobile-pk .stat-box {
  padding: 8px 4px;
}
.is-mobile-pk .stat-box b {
  font-size: 19px;
}
.is-mobile-pk .stat-box span {
  font-size: 11.5px;
}
.is-mobile-pk .board-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.is-mobile-pk .board-meta {
  flex: 0 0 auto;
  font-size: 11.5px;
}
.is-mobile-pk .pk-main-card.is-focus {
  position: fixed;
  inset: 0;
  z-index: 1500;
  margin: 0 !important;
  border-radius: 0;
  display: flex;
  flex-direction: column;
  background: var(--n-color);
}
.is-mobile-pk .pk-main-card.is-focus :deep(.n-card-content) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: max(4px, env(safe-area-inset-top, 0px)) !important;
  padding-left: max(4px, env(safe-area-inset-left, 0px)) !important;
  padding-right: max(4px, env(safe-area-inset-right, 0px)) !important;
  padding-bottom: max(4px, env(safe-area-inset-bottom, 0px)) !important;
}
.is-mobile-pk .pk-main-card.is-focus .pk-advanced {
  display: none !important;
}
.is-mobile-pk .pk-main-card.is-focus .pk-frame {
  flex: 1;
  height: auto !important;
  min-height: 0;
  border-radius: 0;
}
/* 手机横屏：模式分段与工具按钮并成一排，把高度留给擂台 */
@media (max-height: 500px) and (orientation: landscape) {
  .is-mobile-pk .pk-mode-bar {
    flex-wrap: nowrap;
    gap: 6px;
  }
  .is-mobile-pk .pk-mode-grid {
    flex: 1 1 auto;
    height: 36px;
    padding: 2px;
  }
  .is-mobile-pk .pk-mode-btn {
    height: 30px;
    font-size: 12px;
  }
  .is-mobile-pk .pk-ai-select {
    flex: 0 0 96px;
    min-width: 96px;
  }
  .is-mobile-pk .pk-mobile-tools {
    flex: 0 0 auto;
    gap: 4px !important;
  }
  .is-mobile-pk .pk-mobile-tools :deep(.n-button) {
    min-width: 48px;
    height: 34px;
    padding: 0 6px;
    font-size: 11.5px;
  }
  .is-mobile-pk .pk-frame {
    min-height: 0;
  }
  .is-mobile-pk .pk-main-card.is-focus .pk-frame {
    min-height: 0;
  }
}
</style>
