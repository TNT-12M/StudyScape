<template>
  <div class="attempt-page">
    <n-card class="attempt-toolbar" :bordered="true">
      <div class="toolbar-content">
        <div>
          <div class="attempt-title">
            {{ title }}
          </div>
          <div class="muted">
            共 {{ questions.length }} 题<span v-if="duration">
              · {{ duration }} 分钟</span><span v-else> · 不限时</span>
          </div>
        </div>
        <n-space align="center">
          <span v-if="savingNow" class="muted save-status" role="status"><i class="spin i-fe-loader" aria-hidden="true" /> 正在保存…</span>
          <span v-else-if="lastSaved && !saveError" class="muted save-status" role="status"><i class="i-fe-check-circle" aria-hidden="true" /> 已保存 {{ lastSaved }}</span>
          <n-tag v-if="saveError" size="small" type="warning">
            自动保存失败，草稿已存本机
          </n-tag>
          <n-tag
            :type="
              remaining <= 60 && duration
                ? 'error'
                : remaining <= 300 && duration
                  ? 'warning'
                  : 'info'
            "
            size="large"
            class="timer-tag"
          >
            <i class="i-fe-clock" aria-hidden="true" /> {{ timerText }}
          </n-tag>
          <n-button quaternary @click="saveDraft">
            <template #icon>
              <i class="i-fe-save" aria-hidden="true" />
            </template>
            暂存草稿
          </n-button>
          <n-button type="primary" :loading="submitting" @click="submit()">
            <template #icon>
              <i class="i-fe-send" aria-hidden="true" />
            </template>
            提交答卷
          </n-button>
        </n-space>
      </div>
    </n-card>

    <n-grid
      :cols="5"
      :x-gap="18"
      :y-gap="18"
      responsive="screen"
      item-responsive
    >
      <n-gi span="5 m:1">
        <n-card title="题号导航" size="small" class="question-nav-card">
          <div class="question-nav">
            <n-button
              v-for="(question, index) in questions"
              :key="question.id"
              :type="
                currentIndex === index
                  ? 'primary'
                  : answerIsFilled(question, answers)
                    ? 'success'
                    : 'default'
              "
              size="small"
              @click="scrollToQuestion(index)"
            >
              {{ index + 1 }}
            </n-button>
          </div>
          <n-divider />
          <div class="progress-copy">
            <strong>{{ answeredCount }} / {{ questions.length }}</strong>
            <span>已作答</span>
          </div>
          <NProgress
            type="line"
            :percentage="progressPercent"
            :show-indicator="false"
            :height="6"
            :border-radius="6"
          />
          <span class="muted">提交后可查看参考答案与解析；客观题自动判分，主观题可自评</span>
        </n-card>
      </n-gi>
      <n-gi span="5 m:4">
        <QuestionCard
          v-for="(question, index) in questions"
          :key="question.id"
          :ref="(element) => setQuestionRef(element, index)"
          :question="question"
          :index="index"
          :answer="answers[question.id]"
          :points="question.paper_points || question.points"
          @update:answer="(value) => updateAnswer(question, value)"
        />
        <n-empty v-if="!questions.length" description="暂无题目" />
      </n-gi>
    </n-grid>
  </div>
</template>

<script setup>
import { NProgress } from 'naive-ui'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { getCsrfToken } from '@/api/php'
import { platformApi } from '@/api/platform'
import { clearCurrentQuestion, setCurrentQuestion } from '@/components/ai-ball/current-question'
import { answerIsFilled, normalizeAnswer, parseDbDate } from './question-utils'
import QuestionCard from './QuestionCard.vue'

const props = defineProps({
  title: { type: String, default: '答题' },
  questions: { type: Array, default: () => [] },
  duration: { type: Number, default: 0 },
  startedAt: { type: [String, Date], default: '' },
  submitting: { type: Boolean, default: false },
  storageKey: { type: String, default: '' },
  attemptId: { type: Number, default: 0 },
})
const emit = defineEmits(['submit', 'saved'])

const AUTOSAVE_DELAY = 1200

const answers = ref({})
const currentIndex = ref(0)
const remaining = ref(props.duration > 0 ? props.duration * 60 : 0)
const questionRefs = ref([])
const lastSaved = ref('')
const saveError = ref(false)
const savingNow = ref(false)
let timer
let autosaveTimer
let autoSubmitted = false
// 草稿加载完成前不触发自动保存：避免把初始空答案写回服务器，盖掉已有草稿
let hydrated = false
// 已落盘的答案快照（本机）
let persistedSnapshot = ''
// 服务器草稿接口已返回（考试没有服务端草稿，直接视为就绪）
let serverReady = false
// 最近一次与服务器一致的答案快照
let serverSnapshot = ''
let initialSnapshot = '{}'
let saveLoopRunning = false
let scrollObserver

const answeredCount = computed(
  () =>
    props.questions.filter(question =>
      answerIsFilled(question, answers.value),
    ).length,
)
const progressPercent = computed(() => props.questions.length
  ? Math.round((answeredCount.value / props.questions.length) * 100)
  : 0)
const timerText = computed(() => {
  if (!props.duration)
    return '不限时'
  const seconds = Math.max(remaining.value, 0)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
})

watch(() => props.questions, initialiseAnswers, { immediate: true })
watch(() => [props.duration, props.startedAt], startTimer, { immediate: true })
watch([currentIndex, () => props.questions], () => {
  setCurrentQuestion(props.questions[currentIndex.value])
}, { immediate: true })
watch(
  answers,
  () => {
    if (!hydrated)
      return
    clearTimeout(autosaveTimer)
    const snapshot = snapshotOfAnswers()
    const localDirty = snapshot !== persistedSnapshot
    // 服务器草稿就绪前只落本机，绝不把尚未合并服务器草稿的答案发上去
    const serverDirty = Boolean(props.attemptId) && serverReady && snapshot !== serverSnapshot
    if (!localDirty && !serverDirty)
      return
    autosaveTimer = setTimeout(flushDraft, AUTOSAVE_DELAY)
  },
  { deep: true },
)
onMounted(() => {
  nextTick(() => {
    loadDraft()
    setupScrollSpy()
  })
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('pagehide', handlePageHide)
})
onUnmounted(() => {
  clearInterval(timer)
  clearTimeout(autosaveTimer)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('pagehide', handlePageHide)
  scrollObserver?.disconnect()
  clearCurrentQuestion(props.questions[currentIndex.value]?.id)
  // 组件卸载（返回列表、切换页面）前把尚未落盘的作答保存下来
  if (hydrated && hasUnsavedChanges()) {
    const snapshot = snapshotOfAnswers()
    writeLocalDraft(snapshot)
    if (props.attemptId && serverReady)
      syncToServer()
  }
})

function snapshotOfAnswers() {
  return JSON.stringify(answers.value)
}

function hasUnsavedChanges() {
  const snapshot = snapshotOfAnswers()
  return snapshot !== persistedSnapshot || (Boolean(props.attemptId) && serverReady && snapshot !== serverSnapshot)
}

function nowLabel() {
  const date = new Date()
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

// 服务器 saved_at 形如 “2026-12-30 22:20:03”（已转北京时间），只展示时分；
// 本机时间直接存 “HH:mm”，“刚刚”等短文案原样展示。
function formatSavedAt(value) {
  if (!value)
    return ''
  const text = String(value).trim()
  const clock = text.match(/(\d{1,2}):(\d{2})/)
  if (clock && /\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(text))
    return `${clock[1].padStart(2, '0')}:${clock[2]}`
  return text.length > 12 ? `${text.slice(0, 12)}…` : text
}

function writeLocalDraft(snapshot) {
  if (!props.storageKey)
    return false
  try {
    localStorage.setItem(
      props.storageKey,
      JSON.stringify({ answers: JSON.parse(snapshot), savedAt: nowLabel() }),
    )
    return true
  }
  catch {
    return false
  }
}

function readLocalDraft() {
  if (!props.storageKey)
    return null
  try {
    const saved = JSON.parse(localStorage.getItem(props.storageKey) || 'null')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved))
      return null
    if (saved.answers && typeof saved.answers === 'object' && !Array.isArray(saved.answers))
      return { answers: saved.answers, savedAt: saved.savedAt || '' }
    // 兼容旧版直接存答案对象的草稿格式
    return { answers: saved, savedAt: '' }
  }
  catch {
    return null
  }
}

function initialiseAnswers(questions) {
  const initial = {}
  questions.forEach((question) => {
    initial[question.id] = normalizeAnswer(question, question.student_answer)
  })
  answers.value = initial
  persistedSnapshot = snapshotOfAnswers()
  initialSnapshot = persistedSnapshot
}

function startTimer() {
  clearInterval(timer)
  if (!props.duration) {
    remaining.value = 0
    return
  }
  const started = parseDbDate(props.startedAt)
  const tick = () => {
    remaining.value = Math.max(
      props.duration * 60 - Math.floor((Date.now() - started.getTime()) / 1000),
      0,
    )
    if (remaining.value === 0 && !autoSubmitted) {
      autoSubmitted = true
      window.$notification?.warning({
        title: '时间到',
        content: '系统将自动提交当前答卷',
      })
      submit(true)
    }
  }
  tick()
  timer = window.setInterval(tick, 1000)
}

async function loadDraft() {
  const initialMap = JSON.parse(initialSnapshot)
  // 1) 本机草稿立即生效，不等网络：刷新页面或断网时也能看到上一次的作答
  const local = readLocalDraft()
  if (local)
    answers.value = { ...answers.value, ...local.answers }
  const snapshotAfterLocal = snapshotOfAnswers()
  persistedSnapshot = snapshotAfterLocal
  hydrated = true

  if (!props.attemptId) {
    // 考试没有服务端草稿接口，自动保存落在本机
    serverReady = true
    if (local)
      lastSaved.value = formatSavedAt(local.savedAt) || '刚刚'
    return
  }

  // 2) 拉取服务器草稿（拿到后再允许向服务器同步）
  let serverAnswers = null
  let serverUpdatedAt = ''
  try {
    const result = await platformApi.getPracticeDraft(props.attemptId)
    const data = result.data?.answers
    if (data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length) {
      serverAnswers = data
      serverUpdatedAt = result.data?.updated_at || ''
    }
  }
  catch {}

  if (serverAnswers) {
    if (snapshotOfAnswers() === snapshotAfterLocal) {
      // 等待期间没有新作答：本机草稿 > 服务器草稿 > 题目自带答案
      answers.value = { ...answers.value, ...serverAnswers, ...(local?.answers || {}) }
    }
    else {
      // 等待期间用户已作答：服务器草稿只补充仍为空的题，不覆盖用户的新答案
      const patch = {}
      props.questions.forEach((question) => {
        if (!answerIsFilled(question, answers.value) && serverAnswers[question.id] !== undefined)
          patch[question.id] = serverAnswers[question.id]
      })
      if (Object.keys(patch).length)
        answers.value = { ...answers.value, ...patch }
    }
  }
  serverReady = true
  serverSnapshot = serverAnswers
    ? JSON.stringify({ ...initialMap, ...serverAnswers })
    : initialSnapshot
  const mergedSnapshot = snapshotOfAnswers()
  if (mergedSnapshot === serverSnapshot) {
    persistedSnapshot = mergedSnapshot
    lastSaved.value = formatSavedAt(serverUpdatedAt)
  }
  else if (local || snapshotOfAnswers() !== snapshotAfterLocal) {
    // 本机有比服务器更新的答案，或用户在加载期间已作答：立即补一次同步
    scheduleAutosave(0)
  }
}

function scheduleAutosave(delay = AUTOSAVE_DELAY) {
  clearTimeout(autosaveTimer)
  autosaveTimer = setTimeout(flushDraft, delay)
}

// 把当前作答落盘：总是先写本机（兜底），练习模式再异步同步服务器。
async function flushDraft(force = false) {
  if (!hydrated)
    return
  const snapshot = snapshotOfAnswers()
  const localDirty = snapshot !== persistedSnapshot
  const serverDirty = Boolean(props.attemptId) && serverReady && snapshot !== serverSnapshot
  if (!force && !localDirty && !serverDirty)
    return

  const storedLocal = (localDirty || force) ? writeLocalDraft(snapshot) : false
  if (storedLocal)
    persistedSnapshot = snapshot
  if (!props.attemptId) {
    if (props.storageKey && !storedLocal) {
      saveError.value = true
      return
    }
    persistedSnapshot = snapshot
    saveError.value = false
    lastSaved.value = nowLabel()
    emit('saved', JSON.parse(snapshot))
    return
  }
  // 服务器草稿尚未就绪时只落本机，loadDraft 完成后会补一次同步
  if (!serverReady)
    return
  if (force || serverDirty)
    await syncToServer(force)
}

// 串行同步服务器草稿：请求期间产生的新答案会在本轮结束后继续发送最新版本，
// 既不会并发乱序覆盖，也不会漏掉最后一次改动（最多多一次请求）。
async function syncToServer(force = false) {
  if (!props.attemptId)
    return
  if (saveLoopRunning)
    return
  saveLoopRunning = true
  savingNow.value = true
  try {
    while (true) {
      const snapshot = snapshotOfAnswers()
      if (!force && snapshot === serverSnapshot)
        break
      force = false
      try {
        const result = await platformApi.autosavePractice({
          attempt_id: props.attemptId,
          answers: JSON.parse(snapshot),
        })
        persistedSnapshot = snapshot
        serverSnapshot = snapshot
        lastSaved.value = formatSavedAt(result.data?.saved_at) || nowLabel()
        saveError.value = false
        emit('saved', JSON.parse(snapshot))
      }
      catch {
        saveError.value = true
        break
      }
      if (snapshotOfAnswers() === snapshot)
        break
    }
  }
  finally {
    saveLoopRunning = false
    savingNow.value = false
  }
}

async function saveDraft() {
  if (!hydrated)
    return
  await flushDraft(true)
  if (saveError.value) {
    window.$message?.error(props.attemptId ? '草稿保存失败，已保留本机副本' : '草稿暂存失败，请检查浏览器存储')
    return
  }
  window.$message?.success(props.attemptId ? '草稿已保存' : '草稿已暂存到本机')
}

// 切到后台 / 关闭页面：把没保存的答案写进本机；真正卸载前再尝试用 sendBeacon 补一次服务器同步
function handleVisibilityChange() {
  if (document.visibilityState === 'hidden' && hydrated && hasUnsavedChanges())
    flushDraft()
}
function handlePageHide() {
  if (!hydrated)
    return
  const snapshot = snapshotOfAnswers()
  if (!hasUnsavedChanges())
    return
  writeLocalDraft(snapshot)
  if (!props.attemptId || !props.storageKey || !serverReady || snapshot === serverSnapshot)
    return
  try {
    const form = new FormData()
    form.append('action', 'platform_practice_autosave')
    const token = getCsrfToken()
    if (token)
      form.append('csrf_token', token)
    form.append('attempt_id', String(props.attemptId))
    form.append('answers', snapshot)
    navigator.sendBeacon?.(import.meta.env.VITE_PHP_API_URL || '/api.php', form)
  }
  catch {}
}

// 滚动答题区时同步高亮当前看到的题号
function setupScrollSpy() {
  if (typeof IntersectionObserver === 'undefined')
    return
  const visibleIndexes = new Set()
  scrollObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const index = Number(entry.target.dataset.questionIndex)
        if (!Number.isInteger(index))
          return
        if (entry.isIntersecting)
          visibleIndexes.add(index)
        else
          visibleIndexes.delete(index)
      })
      if (visibleIndexes.size)
        currentIndex.value = Math.min(...visibleIndexes)
    },
    { rootMargin: '-120px 0px -55% 0px', threshold: 0 },
  )
  questionRefs.value.forEach((element, index) => {
    const node = element?.$el || element
    if (node instanceof Element) {
      node.dataset.questionIndex = String(index)
      scrollObserver.observe(node)
    }
  })
}

function updateAnswer(question, value) {
  answers.value = { ...answers.value, [question.id]: value }
}
function setQuestionRef(element, index) {
  if (element)
    questionRefs.value[index] = element
}
function scrollToQuestion(index) {
  currentIndex.value = index
  const target = questionRefs.value[index]?.$el || questionRefs.value[index]
  target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
}
function submit(forced = false) {
  if (!forced && answeredCount.value < props.questions.length) {
    $dialog.warning({
      title: '确认提交',
      content: `共 ${props.questions.length} 题，已作答 ${answeredCount.value} 题，确认提交？`,
      positiveText: '提交',
      negativeText: '继续作答',
      onPositiveClick: () => doSubmit(forced),
    })
    return
  }
  doSubmit(forced)
}

function doSubmit(forced) {
  clearInterval(timer)
  emit('submit', { ...answers.value }, forced)
}
</script>

<style scoped>
.attempt-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.attempt-toolbar {
  position: sticky;
  top: 10px;
  z-index: 5;
  padding: 0 !important;
  background: var(--ss-surface) !important;
  border: 1px solid var(--ss-line) !important;
  box-shadow: var(--ss-shadow) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
.attempt-toolbar:hover,
.question-nav-card:hover {
  border-color: var(--ss-line) !important;
  box-shadow: var(--ss-shadow) !important;
}
:global(html.dark) .attempt-toolbar,
:global(html.dark) .question-nav-card {
  background: var(--ss-surface) !important;
}
.attempt-toolbar :deep(.n-card__content) {
  padding: 14px 16px !important;
}
.toolbar-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.attempt-title {
  color: var(--ss-ink);
  font-size: 18px;
  font-weight: 750;
}
.muted {
  color: var(--ss-muted);
  font-size: 13px;
}
.save-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--app-success);
}
.save-status .spin {
  animation: save-spin 0.9s linear infinite;
}
@keyframes save-spin {
  to {
    transform: rotate(360deg);
  }
}
.timer-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-variant-numeric: tabular-nums;
}
.question-nav-card {
  position: sticky;
  top: 92px;
  background: var(--ss-surface) !important;
  border: 1px solid var(--ss-line) !important;
  box-shadow: var(--ss-shadow) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
.question-nav-card :deep(.n-card-header) {
  padding-bottom: 10px;
}
.question-nav {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
}
.question-nav :deep(.n-button) {
  min-width: 0;
  padding-inline: 0;
}
.progress-copy {
  display: flex;
  align-items: baseline;
  gap: 5px;
  color: var(--ss-muted);
  font-size: 12px;
}
.progress-copy strong {
  color: var(--ss-accent);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 800px) {
  .attempt-toolbar {
    /* 小屏工具栏较高，不吸顶，避免与下方吸顶的题号导航互相遮挡 */
    position: static;
  }
  .toolbar-content {
    align-items: stretch;
  }
  .toolbar-content > .n-space {
    width: 100%;
  }
  .toolbar-content > .n-space :deep(.n-button) {
    flex: 1;
  }
  .question-nav-card {
    position: sticky;
    top: 8px;
    z-index: 4;
  }
  .question-nav {
    display: flex;
    overflow-x: auto;
    padding-bottom: 3px;
  }
  .question-nav :deep(.n-button) {
    flex: 0 0 36px;
  }
}
@media (max-width: 767px) {
  .attempt-page {
    gap: 12px;
  }
  .toolbar-content {
    gap: 10px;
  }
  /* 题号导航改为单行横滑，几十道题时不再把答题区顶到屏幕外 */
  .question-nav {
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
    overflow-x: auto;
    padding: 2px 2px 6px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .question-nav::-webkit-scrollbar {
    display: none;
  }
  .question-nav :deep(.n-button) {
    flex: 0 0 auto;
    min-width: 42px;
    min-height: 38px;
  }
  .question-nav-card :deep(.n-divider) {
    margin: 10px 0;
  }
}
</style>
