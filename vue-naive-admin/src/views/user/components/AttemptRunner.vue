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
          <span v-if="lastSaved" class="muted save-status"><i class="i-fe-check-circle" aria-hidden="true" /> 已保存 {{ lastSaved }}</span>
          <n-tag v-if="saveError" size="small" type="warning">
            自动保存失败，草稿仍在本地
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
          <span class="muted">提交后可查看参考答案并自评</span>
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
import { platformApi } from '@/api/platform'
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

const answers = ref({})
const currentIndex = ref(0)
const remaining = ref(props.duration > 0 ? props.duration * 60 : 0)
const questionRefs = ref([])
const lastSaved = ref('')
const saveError = ref(false)
let timer
let autosaveTimer
let autoSubmitted = false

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
watch(
  answers,
  () => {
    if (!props.attemptId)
      return
    clearTimeout(autosaveTimer)
    autosaveTimer = setTimeout(pushDraft, 1500)
  },
  { deep: true },
)
onMounted(() => nextTick(() => loadDraft()))
onUnmounted(() => {
  clearInterval(timer)
  clearTimeout(autosaveTimer)
})

function initialiseAnswers(questions) {
  const initial = {}
  questions.forEach((question) => {
    initial[question.id] = normalizeAnswer(question, question.student_answer)
  })
  answers.value = initial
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
  if (props.storageKey) {
    try {
      const saved = JSON.parse(
        localStorage.getItem(props.storageKey) || 'null',
      )
      if (saved && typeof saved === 'object')
        answers.value = { ...answers.value, ...saved }
    }
    catch {}
  }
  if (!props.attemptId)
    return
  try {
    const result = await platformApi.getPracticeDraft(props.attemptId)
    const serverAnswers = result.data?.answers
    if (
      serverAnswers
      && typeof serverAnswers === 'object'
      && Object.keys(serverAnswers).length
    ) {
      answers.value = { ...answers.value, ...serverAnswers }
    }
    lastSaved.value = result.data?.updated_at || ''
  }
  catch {}
}

async function pushDraft() {
  if (!props.attemptId)
    return
  try {
    const result = await platformApi.autosavePractice({
      attempt_id: props.attemptId,
      answers: answers.value,
    })
    lastSaved.value = result.data?.saved_at || ''
    saveError.value = false
    emit('saved', answers.value)
  }
  catch {
    saveError.value = true
  }
}

function saveDraft() {
  if (props.storageKey)
    localStorage.setItem(props.storageKey, JSON.stringify(answers.value))
  window.$message?.success('草稿已暂存')
  emit('saved', answers.value)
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
.timer-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-variant-numeric: tabular-nums;
}
.question-nav-card {
  position: sticky;
  top: 92px;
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
    position: sticky;
    top: 0;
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
    top: 4px;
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
</style>
