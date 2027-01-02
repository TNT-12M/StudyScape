<template>
  <n-card class="realm-card" :bordered="false" data-testid="island-realm">
    <template #header>
      <n-space align="center" size="small" wrap class="realm-head-space">
        <span class="realm-title">💎 元素秘境 · 3D 晶洞共鸣</span>
        <n-tag v-if="best.best_score" size="small" type="success">
          最佳 {{ best.best_score }} 分
        </n-tag>
        <n-tag v-if="best.best_combo" size="small" type="warning">
          🔥 最高连击 x{{ best.best_combo }}
        </n-tag>
        <n-tag size="small" :type="reward.claimed_today ? 'default' : 'warning'" data-testid="realm-reward-tag">
          🎁 每日首胜 +{{ reward.dust }} ✦ +{{ reward.essence }} ✨{{ reward.claimed_today ? '（今日已领）' : '' }}
        </n-tag>
      </n-space>
    </template>
    <template #header-extra>
      <n-button size="small" class="realm-board-btn" @click="openBoard">
        🏆 秘境榜
      </n-button>
    </template>

    <div class="realm-stage-wrap">
      <div class="realm-stage" :class="{ running, 'is-result': !!result }">
        <IslandRealmScene3D
          v-if="!fallback && elements.length"
          ref="sceneRef"
          :elements="elements"
          :disabled="!running"
          :round="roundKey"
          @pick="pick"
          @fallback="fallback = true"
        />
        <div v-else class="realm-fallback" aria-hidden="true">
          <span v-for="el in elements" :key="el.symbol" class="rf-gem" :style="{ '--c': el.color }">{{ el.symbol }}</span>
        </div>

        <!-- 开始前引导 -->
        <div v-if="!running && !result && !starting" class="realm-overlay realm-intro">
          <h3>🔮 点亮晶洞，用元素水晶合成物质！</h3>
          <p class="realm-intro-desc">
            一轮 {{ targetCount }} 个目标物质、限时 {{ Math.round(timeLimitMs / 1000) }} 秒。看懂化学式，点击 3D 水晶收集原子——个数刚好对上就能合成成功！
          </p>
          <ul class="realm-rules">
            <li v-for="(r, i) in rules" :key="i">
              {{ r }}
            </li>
          </ul>
          <n-button type="primary" size="large" class="realm-start-btn" :loading="starting" :disabled="loading" @click="start">
            ⛏️ 进入晶洞
          </n-button>
        </div>

        <!-- 进行中 HUD -->
        <template v-if="running && currentTarget">
          <div class="realm-hud">
            <div class="realm-target" data-testid="realm-target">
              <span class="rt-step">目标 {{ targetIndex + 1 }} / {{ targets.length }}</span>
              <span class="rt-main">
                <b class="rt-name">{{ currentTarget.name }}</b>
                <span class="rt-formula">{{ currentTarget.formula }}</span>
              </span>
              <span class="rt-sub">{{ currentTarget.cat }} · {{ currentTarget.atom_count }} 个原子</span>
            </div>
            <div class="realm-hud-right">
              <div class="realm-dots" aria-hidden="true">
                <span v-for="n in targets.length" :key="n" class="realm-dot" :class="{ on: n <= solvedCount, cur: n === targetIndex + 1 }" />
              </div>
              <div v-if="combo >= 2" class="realm-combo" :data-combo="combo">
                🔥 连击 x{{ combo }} · 全对再 +{{ combo * 2 }}
              </div>
              <div class="realm-timer" :class="{ danger: remainingMs < 15000 }" role="timer" aria-live="off">
                <div class="realm-timer-track">
                  <div class="realm-timer-fill" :style="{ width: `${remainingPercent}%` }" />
                </div>
                <span class="realm-timer-text">{{ secondsLeft }}s</span>
              </div>
              <button type="button" class="realm-quit-btn" @click="quitRun">
                放弃本轮
              </button>
            </div>
          </div>

          <div class="realm-collect">
            <span class="rc-label">已收集</span>
            <b class="rc-value" data-testid="realm-collected">{{ collectedText || '—' }}</b>
            <span v-if="hintMsg" class="realm-hint-msg" :class="{ bad: hintBad }" role="status" aria-live="polite">{{ hintMsg }}</span>
          </div>
        </template>
      </div>
    </div>

    <!-- 元素水晶按钮（键盘可达 + WebGL 降级时仍完整可玩） -->
    <div class="realm-elements" role="group" aria-label="元素水晶：点击收集原子">
      <button
        v-for="el in elements"
        :key="el.symbol"
        type="button"
        class="realm-el-btn"
        :class="{ wrong: wrongSymbol === el.symbol, has: (picked[el.symbol] || 0) > 0 }"
        :style="{ '--el-color': el.color || '#7dd3fc' }"
        :data-symbol="el.symbol"
        :disabled="!running || submitting"
        :aria-label="`${el.name} ${el.symbol} 水晶${(picked[el.symbol] || 0) > 0 ? `，已收集 ${picked[el.symbol]} 个` : ''}`"
        @click="pick(el.symbol)"
      >
        <span class="el-sym">{{ el.symbol }}</span>
        <span class="el-name">{{ el.name }}</span>
        <span class="el-count">{{ picked[el.symbol] || 0 }}</span>
      </button>
    </div>
    <p class="realm-foot-hint">
      💡 顺序不限，但每个元素的个数必须和化学式完全一致；点多了会「元素过量」打断连击并扣 2 秒。可拖动 3D 晶洞旋转视角。
    </p>

    <!-- 结算 -->
    <div v-if="result && !result.error" class="realm-result" data-testid="realm-result">
      <div class="rr-head">
        <div class="rr-score" :class="{ cleared: result.cleared }">
          <b>{{ result.score }}</b>
          <span>分</span>
        </div>
        <div class="rr-main">
          <div class="rr-tags">
            <n-tag :type="result.cleared ? 'success' : 'warning'" size="large">
              {{ result.cleared ? '✨ 共鸣成功 · 秘境通关！' : '未达 60 分 · 再来一次' }}
            </n-tag>
            <n-tag v-if="result.best && result.score >= result.best.best_score" size="small" type="error">
              🏅 新纪录！
            </n-tag>
          </div>
          <p class="rr-stats">
            合成成功 <b>{{ result.correct_count }} / {{ result.total }}</b> · 最高连击 <b>x{{ result.max_combo }}</b> · 用时 <b>{{ (Number(result.elapsed_ms || 0) / 1000).toFixed(1) }}s</b>
            <template v-if="myRank">
              · 当前第 <b>{{ myRank }}</b> 名
            </template>
          </p>
          <p v-if="result.reward && result.reward.claimed_now" class="rr-reward ok">
            🎁 每日首胜奖励已到账：+{{ result.reward.dust }} ✦ 星尘 · +{{ result.reward.essence }} ✨ 精华
          </p>
          <p v-else-if="result.cleared" class="rr-reward">
            🎁 今日首胜奖励已领过，明天再来拿；继续冲高分刷新秘境榜！
          </p>
          <p v-else class="rr-reward">
            达标 60 分（合成成功 3 个以上）即可领取每日首胜奖励 +{{ reward.dust }} ✦ +{{ reward.essence }} ✨
          </p>
        </div>
        <div class="rr-actions">
          <n-button type="primary" class="realm-retry-btn" :loading="starting" @click="start">
            再探一次
          </n-button>
          <n-button secondary @click="openBoard">
            看秘境榜
          </n-button>
        </div>
      </div>
      <div class="rr-review">
        <div v-for="(t, i) in targets" :key="t.id" class="rr-row" :class="{ solved: solvedIds.includes(t.id) }">
          <span class="rr-row-idx">{{ solvedIds.includes(t.id) ? '✅' : '▫️' }} {{ i + 1 }}</span>
          <b class="rr-row-name">{{ t.name }} <span class="rr-row-formula">{{ t.formula }}</span></b>
          <span class="rr-row-fact">{{ t.fact }}</span>
        </div>
      </div>
    </div>
    <div v-else-if="result && result.error" class="realm-result realm-result-error" data-testid="realm-result-error">
      <p>本局成绩提交失败：{{ result.message }}</p>
      <p class="muted">
        别担心，本局结果还在——点击下方按钮重试提交即可（服务端幂等，不会重复计分）。
      </p>
      <n-button type="primary" :loading="submitting" @click="retrySubmit">
        重试提交
      </n-button>
    </div>

    <!-- 秘境榜 -->
    <n-modal v-model:show="boardShow" preset="card" class="island-list-modal" title="🏆 元素秘境榜" style="width:min(560px,94vw)">
      <div class="board-head">
        <span class="muted">按最佳得分 → 全对用时更短 → 累计合成数排序。</span>
        <n-radio-group v-model:value="boardRange" size="small" @update:value="loadBoard">
          <n-radio-button value="all">
            总榜
          </n-radio-button>
          <n-radio-button value="week">
            本周
          </n-radio-button>
        </n-radio-group>
      </div>
      <n-spin :show="boardLoading">
        <div v-if="boardRows.length" class="board-list">
          <div v-for="row in boardRows" :key="row.user_id" class="board-row" :class="{ me: row.is_me }">
            <span class="board-rank">{{ rankLabel(row.rank) }}</span>
            <span class="board-name">{{ row.name }}<em v-if="row.is_me">（我）</em></span>
            <span class="board-score">{{ row.best_score }} 分</span>
            <span class="board-sub muted">
              <template v-if="row.best_time_ms">全对 {{ (row.best_time_ms / 1000).toFixed(1) }}s</template>
              <template v-else>连击 x{{ row.best_combo }}</template>
              · 累计 {{ row.total_solved }} 个
            </span>
          </div>
        </div>
        <n-empty v-else :description="boardLoading ? '加载中…' : '虚位以待，第一个探秘者就是你！'" />
      </n-spin>
      <div class="board-foot muted">
        {{ boardMyRank ? `我的排名：第 ${boardMyRank} 名` : '我暂未上榜' }}
      </div>
    </n-modal>
  </n-card>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { gameApi } from '@/api/games'
import { atomsText, parseFormulaAtoms } from '../realmFormula'
import IslandRealmScene3D from './IslandRealmScene3D.vue'

const props = defineProps({
  soundOn: { type: Boolean, default: true },
})
const emit = defineEmits(['dust-change'])
const DUST_CHANGE_EVENT = 'dust-change'

const loading = ref(false)
const starting = ref(false)
const running = ref(false)
const submitting = ref(false)
const fallback = ref(false)
const sceneRef = ref(null)

const elements = ref([])
const targets = ref([])
const targetIndex = ref(0)
const picked = ref({})
const combo = ref(0)
const maxCombo = ref(0)
const solvedCount = ref(0)
const mistakes = ref(0)
const session = ref('')
const solvedLog = ref([])
const solvedIds = ref([])
const result = ref(null)
const roundKey = ref(0)
const wrongSymbol = ref('')
const hintMsg = ref('')
const hintBad = ref(false)
const timeLimitMs = ref(75000)
const threshold = ref(60)
const targetCount = ref(5)
const rules = ref([])
const elapsed = ref(0)
const remaining = ref(75000)

const best = reactive({ best_score: 0, best_combo: 0, best_time_ms: 0, total_solved: 0, total_runs: 0, cleared_runs: 0 })
const myRank = ref(0)
const reward = reactive({ dust: 15, essence: 8, claimed_today: false })

const boardShow = ref(false)
const boardLoading = ref(false)
const boardRange = ref('all')
const boardRows = ref([])
const boardMyRank = ref(0)

let startedAt = 0
let penaltyMs = 0
let timerId = 0
let advanceTimer = 0
let lock = false
let hintTimer = 0
let hiddenAt = 0
let lastSubmitPayload = null

const currentTarget = computed(() => targets.value[targetIndex.value] || null)
const collectedText = computed(() => atomsText(picked.value))
const remainingMs = computed(() => remaining.value)
const secondsLeft = computed(() => Math.max(0, Math.ceil(remaining.value / 1000)))
const remainingPercent = computed(() => Math.max(0, Math.min(100, (remaining.value * 100) / Math.max(1, timeLimitMs.value))))

function rankLabel(n) {
  if (n === 1)
    return '🥇'
  if (n === 2)
    return '🥈'
  if (n === 3)
    return '🥉'
  return String(n)
}

/* ==================== 音效（WebAudio 合成，无外部资源） ==================== */
let audioCtx = null
function beep(freq = 620, dur = 0.08, type = 'triangle', gain = 0.04, delay = 0) {
  if (!props.soundOn)
    return
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC)
      return
    if (!audioCtx)
      audioCtx = new AC()
    if (audioCtx.state === 'suspended')
      audioCtx.resume().catch(() => {})
    const t0 = audioCtx.currentTime + delay
    const osc = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    g.gain.setValueAtTime(gain, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g)
    g.connect(audioCtx.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
  }
  catch { /* 无音频环境时静默 */ }
}

/* ==================== 引导数据 ==================== */
function applyBootstrap(d) {
  if (!d)
    return
  if (Array.isArray(d.elements) && d.elements.length)
    elements.value = d.elements
  if (d.time_limit_ms)
    timeLimitMs.value = Number(d.time_limit_ms)
  if (d.threshold)
    threshold.value = Number(d.threshold)
  if (d.targets_count)
    targetCount.value = Number(d.targets_count)
  if (Array.isArray(d.rules))
    rules.value = d.rules
  if (d.reward) {
    reward.dust = Number(d.reward.dust ?? reward.dust)
    reward.essence = Number(d.reward.essence ?? reward.essence)
    reward.claimed_today = Boolean(d.reward.claimed_today)
  }
  if (d.best) {
    Object.assign(best, {
      best_score: Number(d.best.best_score || 0),
      best_combo: Number(d.best.best_combo || 0),
      best_time_ms: Number(d.best.best_time_ms || 0),
      total_solved: Number(d.best.total_solved || 0),
      total_runs: Number(d.best.total_runs || 0),
      cleared_runs: Number(d.best.cleared_runs || 0),
    })
  }
  if (d.my_rank != null)
    myRank.value = Number(d.my_rank || 0)
  if (Array.isArray(d.leaderboard)) {
    boardRows.value = d.leaderboard
    boardMyRank.value = Number(d.my_rank || 0)
  }
}

async function loadBootstrap(silent = false) {
  if (!silent)
    loading.value = true
  try {
    const res = await gameApi.islandRealmBootstrap()
    applyBootstrap(res?.data || {})
  }
  catch {
    /* 未登录或接口异常时保持默认引导 */
  }
  finally {
    loading.value = false
  }
}

/* ==================== 计时 ==================== */
function tick() {
  if (!running.value)
    return
  elapsed.value = Math.max(0, Date.now() - startedAt - penaltyMs)
  remaining.value = Math.max(0, timeLimitMs.value - elapsed.value)
  if (remaining.value <= 0)
    finishRun('timeout')
}
function stopTimer() {
  if (timerId) {
    clearInterval(timerId)
    timerId = 0
  }
}
function startTimer() {
  stopTimer()
  elapsed.value = 0
  remaining.value = timeLimitMs.value
  timerId = setInterval(tick, 100)
}
function onVisibility() {
  if (!running.value)
    return
  if (document.hidden) {
    hiddenAt = Date.now()
    stopTimer()
  }
  else if (hiddenAt) {
    startedAt += Date.now() - hiddenAt
    hiddenAt = 0
    startTimer()
  }
}

/* ==================== 开局 ==================== */
function clearHint() {
  hintMsg.value = ''
  hintBad.value = false
  if (hintTimer) {
    clearTimeout(hintTimer)
    hintTimer = 0
  }
}
function showHint(text, bad = false, autoHide = 0) {
  hintMsg.value = text
  hintBad.value = bad
  if (hintTimer)
    clearTimeout(hintTimer)
  hintTimer = autoHide
    ? setTimeout(() => {
        hintMsg.value = ''
        hintBad.value = false
        hintTimer = 0
      }, autoHide)
    : 0
}

async function start() {
  if (starting.value || running.value)
    return
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = 0
  }
  starting.value = true
  clearHint()
  try {
    const res = await gameApi.islandRealmStart()
    const d = res?.data || {}
    const list = Array.isArray(d.targets) ? d.targets : []
    if (!list.length) {
      $message.warning('秘境暂时没有可用的目标物质，请稍后再试')
      return
    }
    const parsed = []
    for (const t of list) {
      const atoms = parseFormulaAtoms(t.ascii || t.formula)
      if (!atoms)
        continue
      parsed.push({ ...t, _atoms: atoms })
    }
    if (!parsed.length) {
      $message.warning('目标化学式解析失败，请稍后再试')
      return
    }
    targets.value = parsed
    session.value = String(d.session || '')
    timeLimitMs.value = Number(d.time_limit_ms || timeLimitMs.value)
    targetIndex.value = 0
    picked.value = {}
    combo.value = 0
    maxCombo.value = 0
    solvedCount.value = 0
    mistakes.value = 0
    solvedLog.value = []
    solvedIds.value = []
    result.value = null
    wrongSymbol.value = ''
    roundKey.value += 1
    penaltyMs = 0
    lock = false
    lastSubmitPayload = null
    startedAt = Date.now()
    running.value = true
    sceneRef.value?.clearMolecule?.()
    startTimer()
    beep(523, 0.09, 'triangle', 0.045)
    beep(784, 0.12, 'triangle', 0.045, 0.09)
  }
  catch (e) {
    $message.warning(e.message || '秘境开启失败，请稍后再试')
  }
  finally {
    starting.value = false
  }
}

function flashWrong(symbol, text) {
  wrongSymbol.value = symbol
  showHint(text, true, 1800)
  setTimeout(() => {
    if (wrongSymbol.value === symbol)
      wrongSymbol.value = ''
  }, 520)
}

function pick(symbol) {
  if (!running.value || submitting.value || lock || !currentTarget.value)
    return
  const t = currentTarget.value
  const atoms = t._atoms || {}
  const need = Number(atoms[symbol] || 0)
  const cur = Number(picked.value[symbol] || 0)
  if (need <= 0 || cur >= need) {
    // 元素过量：打断连击 + 扣 2 秒
    combo.value = 0
    mistakes.value += 1
    penaltyMs += 2000
    sceneRef.value?.pulse?.(symbol, false)
    beep(170, 0.14, 'sawtooth', 0.045)
    flashWrong(symbol, `⚗️ ${symbol} 元素过量！${t.name} 不需要更多的 ${symbol}`)
    tick()
    return
  }
  const next = { ...picked.value, [symbol]: cur + 1 }
  picked.value = next
  sceneRef.value?.pulse?.(symbol, true)
  beep(480 + cur * 70, 0.06, 'triangle', 0.035)
  // 计数恰好与目标一致 → 合成成功
  const keys = Object.keys(atoms)
  const done = keys.every(k => Number(next[k] || 0) === Number(atoms[k]))
  if (done)
    onSolved(t)
}

function onSolved(t) {
  lock = true
  combo.value += 1
  maxCombo.value = Math.max(maxCombo.value, combo.value)
  solvedCount.value += 1
  solvedLog.value.push({ id: t.id, atoms: { ...t._atoms } })
  solvedIds.value.push(t.id)
  clearHint()
  showHint(`✨ 合成成功：${t.name} ${t.formula}！`, false)
  sceneRef.value?.celebrate?.(t._atoms)
  beep(659, 0.09, 'triangle', 0.05)
  beep(880, 0.12, 'triangle', 0.05, 0.09)
  beep(1174, 0.16, 'triangle', 0.045, 0.19)
  const isLast = targetIndex.value + 1 >= targets.value.length
  advanceTimer = setTimeout(() => {
    advanceTimer = 0
    if (!running.value) {
      lock = false
      return
    }
    if (isLast) {
      lock = false
      finishRun('done')
      return
    }
    targetIndex.value += 1
    picked.value = {}
    wrongSymbol.value = ''
    clearHint()
    roundKey.value += 1
    sceneRef.value?.clearMolecule?.()
    lock = false
  }, isLast ? 900 : 780)
}

function quitRun() {
  if (!running.value)
    return
  stopTimer()
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = 0
  }
  running.value = false
  lock = false
  picked.value = {}
  clearHint()
  sceneRef.value?.clearMolecule?.()
  if (session.value)
    gameApi.islandRealmAbandon({ session: session.value }).catch(() => {})
  $message.info('已退出本轮探索，随时可以重新进入晶洞')
}

/* ==================== 结算与提交 ==================== */
async function finishRun(reason = 'done') {
  if (!running.value)
    return
  running.value = false
  stopTimer()
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = 0
  }
  lock = false
  const finalElapsed = reason === 'timeout'
    ? Math.min(timeLimitMs.value + 5000, Math.max(0, timeLimitMs.value + penaltyMs))
    : Math.min(timeLimitMs.value + 5000, Math.max(0, Date.now() - startedAt - penaltyMs))
  lastSubmitPayload = {
    session: session.value,
    elapsed_ms: Math.round(Math.min(timeLimitMs.value + 5000, finalElapsed)),
    answers: solvedLog.value.slice(),
  }
  await submitPayload()
}

async function submitPayload() {
  if (!lastSubmitPayload || submitting.value)
    return
  submitting.value = true
  try {
    const res = await gameApi.islandRealmSubmit(lastSubmitPayload)
    const d = res?.data || {}
    result.value = d
    if (d.best) {
      Object.assign(best, {
        best_score: Number(d.best.best_score || 0),
        best_combo: Number(d.best.best_combo || 0),
        best_time_ms: Number(d.best.best_time_ms || 0),
        total_solved: Number(d.best.total_solved || 0),
        total_runs: Number(d.best.total_runs || 0),
        cleared_runs: Number(d.best.cleared_runs || 0),
      })
    }
    if (d.my_rank != null)
      myRank.value = Number(d.my_rank || 0)
    if (d.reward_state)
      reward.claimed_today = Boolean(d.reward_state.claimed_today)
    if (d.build && d.build.dust != null)
      emit(DUST_CHANGE_EVENT, Number(d.build.dust))
    if (d.reward?.claimed_now)
      $message.success(`每日首胜奖励到账：+${d.reward.dust} ✦ · +${d.reward.essence} ✨`)
    else if (d.cleared)
      $message.success(res?.message || '秘境通关！')
    else
      $message.info(res?.message || '秘境探索结束')
    beep(d.cleared ? 784 : 330, 0.12, 'triangle', 0.05)
    if (d.cleared)
      beep(1046, 0.2, 'triangle', 0.05, 0.13)
    refreshLeaderboardQuiet()
  }
  catch (e) {
    result.value = { error: true, message: e?.message || '网络异常' }
    $message.warning('成绩提交失败，可点击「重试提交」')
  }
  finally {
    submitting.value = false
  }
}

function retrySubmit() {
  if (submitting.value)
    return
  result.value = null
  submitPayload()
}

async function refreshLeaderboardQuiet() {
  try {
    const res = await gameApi.islandRealmLeaderboard({ range: boardRange.value })
    const d = res?.data || {}
    boardRows.value = Array.isArray(d.leaderboard) ? d.leaderboard : []
    boardMyRank.value = Number(d.my_rank || 0)
    if (d.best)
      Object.assign(best, { best_score: Number(d.best.best_score || 0), best_combo: Number(d.best.best_combo || 0), best_time_ms: Number(d.best.best_time_ms || 0) })
    const bs = await gameApi.islandRealmBootstrap()
    if (bs?.data?.reward)
      reward.claimed_today = Boolean(bs.data.reward.claimed_today)
  }
  catch { /* 静默刷新失败不影响结算展示 */ }
}

async function loadBoard() {
  boardLoading.value = true
  try {
    const res = await gameApi.islandRealmLeaderboard({ range: boardRange.value })
    const d = res?.data || {}
    boardRows.value = Array.isArray(d.leaderboard) ? d.leaderboard : []
    boardMyRank.value = Number(d.my_rank || 0)
  }
  catch (e) {
    $message.warning(e.message || '秘境榜加载失败')
  }
  finally {
    boardLoading.value = false
  }
}
function openBoard() {
  boardShow.value = true
  loadBoard()
}

onMounted(() => {
  loadBootstrap()
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  stopTimer()
  if (advanceTimer)
    clearTimeout(advanceTimer)
  if (hintTimer)
    clearTimeout(hintTimer)
  document.removeEventListener('visibilitychange', onVisibility)
  try {
    if (audioCtx && audioCtx.state !== 'closed')
      audioCtx.close?.()
  }
  catch { /* ignore */ }
})

defineExpose({ start, reload: loadBootstrap })
</script>

<style scoped>
.realm-card {
  border: 1px solid rgba(103, 232, 249, 0.25);
  background:
    radial-gradient(1200px 300px at 8% -10%, rgba(59, 130, 246, 0.14), transparent 60%),
    var(--n-card-color, transparent);
}
.realm-title {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.3px;
}
.realm-stage-wrap {
  border-radius: 12px;
}
.realm-stage {
  position: relative;
  width: 100%;
  height: 360px;
  border-radius: 12px;
  overflow: hidden;
  background: #050b1e;
  border: 1px solid rgba(125, 211, 252, 0.18);
}
.realm-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-content: center;
  justify-content: center;
  padding: 20px;
  background: radial-gradient(ellipse at 50% 35%, #12305c 0%, #050b1e 75%);
}
.rf-gem {
  width: 46px;
  height: 60px;
  display: grid;
  place-items: center;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(160deg, var(--c), color-mix(in srgb, var(--c) 40%, #0b1226));
  clip-path: polygon(50% 0, 100% 28%, 82% 100%, 18% 100%, 0 28%);
  text-shadow: 0 0 8px rgba(0, 0, 0, 0.55);
}
.realm-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px 24px;
  text-align: center;
  color: #e0f2fe;
  background: linear-gradient(180deg, rgba(4, 12, 30, 0.72), rgba(4, 12, 30, 0.86));
  backdrop-filter: blur(2px);
}
.realm-intro h3 {
  margin: 0;
  font-size: 19px;
  color: #f0f9ff;
  text-shadow: 0 0 18px rgba(103, 232, 249, 0.45);
}
.realm-intro-desc {
  margin: 0;
  max-width: 560px;
  font-size: 13px;
  line-height: 1.7;
  color: #bae6fd;
}
.realm-rules {
  margin: 4px 0 8px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  line-height: 1.55;
  color: #cbd5e1;
  max-width: 560px;
  text-align: left;
}
.realm-rules li::before {
  content: '◆ ';
  color: #67e8f9;
  font-size: 9px;
}
.realm-start-btn {
  margin-top: 4px;
}
.realm-hud {
  position: absolute;
  left: 12px;
  right: 12px;
  top: 10px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  pointer-events: none;
  z-index: 2;
}
.realm-target {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(6, 20, 44, 0.78);
  border: 1px solid rgba(125, 211, 252, 0.32);
  backdrop-filter: blur(5px);
  color: #e0f2fe;
  max-width: 62%;
}
.rt-step {
  font-size: 11px;
  color: #7dd3fc;
  font-weight: 700;
  letter-spacing: 0.4px;
}
.rt-main {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.rt-name {
  font-size: 17px;
  font-weight: 800;
}
.rt-formula {
  font-size: 18px;
  font-weight: 800;
  color: #fde68a;
  text-shadow: 0 0 12px rgba(253, 230, 138, 0.45);
  letter-spacing: 0.5px;
}
.rt-sub {
  font-size: 11px;
  color: #93c5fd;
}
.realm-hud-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}
.realm-dots {
  display: flex;
  gap: 5px;
}
.realm-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgba(148, 163, 184, 0.35);
  border: 1px solid rgba(148, 163, 184, 0.5);
}
.realm-dot.on {
  background: #34d399;
  border-color: #6ee7b7;
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.8);
}
.realm-dot.cur {
  outline: 2px solid rgba(253, 230, 138, 0.8);
  outline-offset: 2px;
}
.realm-combo {
  padding: 2px 9px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.88), rgba(239, 68, 68, 0.88));
  color: #fff;
  font-size: 11.5px;
  font-weight: 800;
  animation: combo-pop 0.4s ease;
}
@keyframes combo-pop {
  0% {
    transform: scale(0.8);
  }
  60% {
    transform: scale(1.12);
  }
  100% {
    transform: scale(1);
  }
}
.realm-timer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(6, 20, 44, 0.78);
  border: 1px solid rgba(125, 211, 252, 0.32);
}
.realm-timer-track {
  width: 86px;
  height: 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.3);
  overflow: hidden;
}
.realm-timer-fill {
  height: 100%;
  background: linear-gradient(90deg, #22d3ee, #a5f3fc);
  transition: width 0.12s linear;
}
.realm-timer-text {
  font-size: 12px;
  font-weight: 800;
  color: #e0f2fe;
  font-variant-numeric: tabular-nums;
  min-width: 30px;
  text-align: right;
}
.realm-timer.danger .realm-timer-fill {
  background: linear-gradient(90deg, #f59e0b, #ef4444);
}
.realm-timer.danger .realm-timer-text {
  color: #fca5a5;
}
.realm-collect {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 92%;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(6, 20, 44, 0.8);
  border: 1px solid rgba(125, 211, 252, 0.3);
  backdrop-filter: blur(5px);
  color: #e0f2fe;
  font-size: 12.5px;
  pointer-events: none;
  z-index: 2;
  flex-wrap: wrap;
  justify-content: center;
}
.rc-label {
  color: #7dd3fc;
  font-size: 11px;
}
.rc-value {
  font-size: 14px;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.3px;
}
.realm-hint-msg {
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.25);
  color: #a7f3d0;
  font-weight: 700;
  animation: hint-in 0.25s ease;
}
.realm-hint-msg.bad {
  background: rgba(239, 68, 68, 0.28);
  color: #fecaca;
}
@keyframes hint-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.realm-stage-actions {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 3;
}
.realm-quit-btn {
  pointer-events: auto;
  border: 1px solid rgba(148, 163, 184, 0.4);
  background: rgba(15, 23, 42, 0.78);
  color: #cbd5e1;
  font-size: 11.5px;
  padding: 4px 10px;
  border-radius: 8px;
  cursor: pointer;
  min-height: 32px;
}
.realm-quit-btn:hover {
  background: rgba(51, 65, 85, 0.85);
}
.realm-elements {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  gap: 6px;
  margin-top: 12px;
}
.realm-el-btn {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 8px 2px 7px;
  border-radius: 10px;
  cursor: pointer;
  color: #f8fafc;
  background: linear-gradient(165deg, color-mix(in srgb, var(--el-color) 42%, #0b1226), rgba(8, 15, 34, 0.92));
  border: 1px solid color-mix(in srgb, var(--el-color) 55%, transparent);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 3px 10px rgba(2, 6, 23, 0.3);
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease,
    filter 0.12s ease;
  min-height: 56px;
  overflow: hidden;
}
.realm-el-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow:
    0 0 16px color-mix(in srgb, var(--el-color) 55%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.25);
}
.realm-el-btn:active:not(:disabled) {
  transform: translateY(1px) scale(0.97);
}
.realm-el-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  filter: saturate(0.7);
}
.realm-el-btn:focus-visible {
  outline: 2px solid #fde68a;
  outline-offset: 2px;
}
.realm-el-btn.has {
  box-shadow:
    0 0 0 1px var(--el-color),
    0 0 14px color-mix(in srgb, var(--el-color) 55%, transparent);
}
.realm-el-btn.wrong {
  animation: el-shake 0.42s ease;
  border-color: #ef4444;
  box-shadow: 0 0 16px rgba(239, 68, 68, 0.75);
}
@keyframes el-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-4px);
  }
  40% {
    transform: translateX(4px);
  }
  60% {
    transform: translateX(-3px);
  }
  80% {
    transform: translateX(3px);
  }
}
.el-sym {
  font-size: 17px;
  font-weight: 900;
  line-height: 1.15;
  text-shadow: 0 0 10px color-mix(in srgb, var(--el-color) 80%, transparent);
}
.el-name {
  font-size: 10px;
  opacity: 0.82;
  line-height: 1.2;
}
.el-count {
  position: absolute;
  top: 2px;
  right: 4px;
  font-size: 10px;
  font-weight: 800;
  color: #0b1226;
  background: var(--el-color);
  border-radius: 999px;
  min-width: 14px;
  height: 14px;
  line-height: 14px;
  text-align: center;
  padding: 0 3px;
  opacity: 0;
  transform: scale(0.6);
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.realm-el-btn.has .el-count {
  opacity: 1;
  transform: scale(1);
}
.realm-foot-hint {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--app-text-3, #94a3b8);
}
.realm-result {
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(103, 232, 249, 0.07);
  border: 1px solid rgba(103, 232, 249, 0.28);
}
.rr-head {
  display: flex;
  gap: 14px;
  align-items: center;
  flex-wrap: wrap;
}
.rr-score {
  display: flex;
  align-items: baseline;
  gap: 3px;
  font-weight: 900;
  color: #94a3b8;
  min-width: 84px;
}
.rr-score b {
  font-size: 44px;
  line-height: 1;
}
.rr-score.cleared {
  color: #fbbf24;
  text-shadow: 0 0 18px rgba(251, 191, 36, 0.45);
}
.rr-main {
  flex: 1;
  min-width: 220px;
}
.rr-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.rr-stats {
  margin: 6px 0 2px;
  font-size: 12.5px;
  line-height: 1.7;
}
.rr-reward {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.85;
}
.rr-reward.ok {
  color: #16a34a;
  font-weight: 700;
  opacity: 1;
}
.rr-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rr-review {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed rgba(148, 163, 184, 0.35);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rr-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: baseline;
  font-size: 12px;
  line-height: 1.6;
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.08));
}
.rr-row.solved {
  background: rgba(34, 197, 94, 0.1);
}
.rr-row-idx {
  font-weight: 700;
  white-space: nowrap;
}
.rr-row-name {
  white-space: nowrap;
}
.rr-row-formula {
  color: #d97706;
}
.rr-row-fact {
  opacity: 0.75;
  flex: 1;
  min-width: 180px;
}
.realm-result-error {
  color: #b45309;
}
.board-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
  font-size: 12px;
}
.board-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.board-row {
  display: grid;
  grid-template-columns: 34px 1fr auto;
  grid-template-rows: auto auto;
  gap: 0 8px;
  align-items: center;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.08));
  font-size: 13px;
}
.board-row.me {
  background: rgba(34, 211, 238, 0.16);
  border: 1px solid rgba(34, 211, 238, 0.4);
}
.board-rank {
  grid-row: 1 / 3;
  text-align: center;
  font-weight: 800;
}
.board-name {
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-name em {
  font-style: normal;
  color: #0891b2;
  font-size: 11px;
}
.board-score {
  text-align: right;
  font-weight: 800;
  color: #f59e0b;
}
.board-sub {
  grid-column: 2 / 4;
  font-size: 11px;
}
.board-foot {
  margin-top: 10px;
  font-size: 12px;
}
@media (max-width: 767px) {
  .realm-stage {
    height: 250px;
  }
  .realm-elements {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .realm-target {
    max-width: 68%;
    padding: 6px 9px;
  }
  .rt-name {
    font-size: 14.5px;
  }
  .rt-formula {
    font-size: 15px;
  }
  .realm-collect {
    bottom: 8px;
    font-size: 11.5px;
    padding: 4px 10px;
  }
  .realm-timer-track {
    width: 56px;
  }
  .realm-intro h3 {
    font-size: 16px;
  }
  .realm-intro-desc {
    font-size: 12px;
  }
  .realm-rules {
    display: none;
  }
  .rr-score b {
    font-size: 36px;
  }
  .rr-actions {
    flex-direction: row;
    width: 100%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .realm-combo,
  .realm-hint-msg,
  .realm-el-btn.wrong {
    animation: none;
  }
  .realm-el-btn {
    transition: none;
  }
}

/* ==================== 化学小岛手机/窄容器适配 ==================== */

/* 舞台压到 30dvh：目标 + 3D 水晶 + 9 个元素钮尽量同屏 */

/* 3×3 大水晶按钮：好按、对称、数量始终可见 */
</style>
