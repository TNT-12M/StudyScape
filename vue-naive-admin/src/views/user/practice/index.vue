<template>
  <AppPage class="student-overview" show-footer>
    <div v-if="view === 'list'" class="practice-page">
      <div class="practice-promo">
        <button type="button" class="practice-promo-card practice-promo-card--crazy" @click="router.push('/app/crazy')">
          <span class="promo-icon">⚡</span>
          <span class="promo-copy">
            <strong>疯狂刷题</strong>
            <small>逐题即时判分 · 连对打卡 · 错题重练</small>
          </span>
          <i>→</i>
        </button>
        <button type="button" class="practice-promo-card practice-promo-card--paper" @click="router.push('/app/free-paper')">
          <span class="promo-icon">🧩</span>
          <span class="promo-copy">
            <strong>自由组卷</strong>
            <small>像逛题库一样挑题，用试题栏组一份自己的试卷</small>
          </span>
          <i>→</i>
        </button>
      </div>
      <section class="practice-hero" aria-labelledby="practice-heading">
        <div>
          <span class="practice-kicker"><i class="i-fe-edit-2" aria-hidden="true" /> 自主练习</span>
          <h1 id="practice-heading">
            把今天的学习交给自己
          </h1>
          <p>选择学段和科目，生成一组适合当前状态的练习题。</p>
        </div>
        <div class="practice-hero-note">
          <i class="i-fe-target" aria-hidden="true" />
          <span><strong>{{ form.count }} 题</strong><small>{{ form.duration_minutes ? `${form.duration_minutes} 分钟` : '不限时' }}</small></span>
        </div>
      </section>
      <n-card v-if="view === 'list'" class="practice-panel" title="自由刷题" :bordered="true">
        <template #header-extra>
          <n-button secondary :loading="loading" @click="loadPage">
            刷新
          </n-button>
        </template>
        <n-tabs v-model:value="tab" type="line">
          <n-tab-pane name="config" tab="开始刷题">
            <n-form
              ref="formRef"
              :model="form"
              :rules="rules"
              label-placement="left"
              label-width="120"
              class="config-form"
            >
              <n-grid
                :cols="2"
                :x-gap="24"
                :y-gap="8"
                responsive="screen"
                item-responsive
              >
                <n-gi span="2 m:1">
                  <n-form-item label="选择学段" path="education_level">
                    <n-select
                      v-model:value="form.education_level"
                      :options="levelOptions"
                      placeholder="请选择学段"
                      @update:value="loadSubjects"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi span="2 m:1">
                  <n-form-item label="选择科目" path="subject">
                    <n-select
                      v-model:value="form.subject"
                      :options="subjectOptions"
                      :disabled="!form.education_level"
                      placeholder="请先选择学段"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi span="2 m:1">
                  <n-form-item label="题目数量" path="count">
                    <div class="count-control">
                      <n-input-number
                        v-model:value="form.count"
                        :min="1"
                        :max="50"
                      />
                      <div class="count-presets" aria-label="常用题量">
                        <button
                          v-for="count in countPresets"
                          :key="count"
                          type="button"
                          :aria-pressed="form.count === count"
                          @click="form.count = count"
                        >
                          {{ count }} 题
                        </button>
                      </div>
                    </div>
                  </n-form-item>
                </n-gi>
                <n-gi span="2 m:1">
                  <n-form-item label="难度">
                    <n-select
                      v-model:value="form.difficulty"
                      clearable
                      :options="difficultyOptions"
                      placeholder="不限难度"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi span="2 m:1">
                  <n-form-item label="时长（分钟）">
                    <n-input-number
                      v-model:value="form.duration_minutes"
                      :min="0"
                      :max="240"
                      :step="5"
                    /><span class="form-hint">0 表示不限时</span>
                  </n-form-item>
                </n-gi>
              </n-grid>
              <n-skeleton
                v-if="starting"
                text
                :repeat="3"
                style="margin: 8px 0 16px"
              />
              <div class="start-row">
                <span class="start-hint">
                  {{ form.subject ? `${form.subject} · ${form.count} 题` : '先选择学段和科目' }}
                </span>
                <n-button
                  type="primary"
                  size="large"
                  :loading="starting"
                  :disabled="!subjectOptions.length"
                  @click="startPractice"
                >
                  <template #icon>
                    <i class="i-fe-arrow-right" aria-hidden="true" />
                  </template>
                  开始刷题
                </n-button>
              </div>
            </n-form>
          </n-tab-pane>
          <n-tab-pane name="history" tab="我的刷题历史">
            <AttemptTable
              :attempts="practiceAttempts"
              :loading="loading"
              empty-text="还没有刷题记录"
              @resume="resumeAttempt"
              @result="showResult"
            />
          </n-tab-pane>
        </n-tabs>
      </n-card>
    </div>

    <AttemptRunner
      v-else-if="view === 'doing'"
      :title="`自由刷题 · ${currentSubject || '综合'}`"
      :questions="questions"
      :duration="attemptDuration"
      :started-at="startedAt"
      :submitting="submitting"
      :storage-key="draftKey"
      :attempt-id="currentAttemptId || 0"
      @submit="submitPractice"
    />
    <ResultPanel
      v-else
      :title="`自由刷题 · ${currentSubject || '结果'}`"
      :attempt="resultData.attempt"
      :questions="resultData.questions"
      :summary="resultData.summary"
      :saving="savingGrade"
      can-retry
      @back="backToList"
      @retry="retryPractice"
      @save="saveGrades"
    />
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpExamApi, phpPracticeApi } from '@/api/php-modules'
import { useSessionStore } from '@/store/modules/session'
import AttemptRunner from '@/views/user/components/AttemptRunner.vue'
import AttemptTable from '@/views/user/components/AttemptTable.vue'
import ResultPanel from '@/views/user/components/ResultPanel.vue'

const session = useSessionStore()
const route = useRoute()
const router = useRouter()
const view = ref('list')
const tab = ref('config')
const loading = ref(false)
const starting = ref(false)
const submitting = ref(false)
const savingGrade = ref(false)
const subjects = ref([])
const attempts = ref([])
const questions = ref([])
const resultData = ref({ attempt: null, questions: [], summary: {} })
const currentAttemptId = ref(null)
const currentSubject = ref('')
const attemptDuration = ref(0)
const startedAt = ref('')
const formRef = ref(null)
const form = reactive({
  education_level: null,
  subject: null,
  count: 10,
  duration_minutes: 0,
  difficulty: null,
})
const levelOptions = [
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]
const countPresets = [5, 10, 20]
const difficultyOptions = [
  { label: '基础', value: 1 },
  { label: '中等', value: 2 },
  { label: '困难', value: 3 },
]
const rules = {
  education_level: { required: true, message: '请选择学段', trigger: 'change' },
  subject: { required: true, message: '请选择科目', trigger: 'change' },
}
const subjectOptions = computed(() =>
  subjects.value.map(subject => ({ label: subject, value: subject })),
)
const practiceAttempts = computed(() =>
  attempts.value.filter(attempt => !attempt.paper_id && attempt.practice_mode !== 'crazy'),
)
const draftKey = computed(() =>
  currentAttemptId.value ? `practice-draft-${currentAttemptId.value}` : '',
)

async function loadPage() {
  loading.value = true
  try {
    const result = await phpExamApi.mine()
    attempts.value = result.data?.attempts || []
  }
  catch (error) {
    window.$message?.error(error.message || '历史记录加载失败')
  }
  finally {
    loading.value = false
  }
}

async function loadSubjects(level = form.education_level) {
  form.subject = null
  subjects.value = []
  if (!level)
    return
  try {
    const result = await phpPracticeApi.subjects({ education_level: level })
    subjects.value = result.data?.subjects || []
  }
  catch (error) {
    window.$message?.error(error.message || '科目加载失败')
  }
}

async function startPractice(questionIds = '') {
  if (starting.value)
    return
  try {
    if (!questionIds)
      await formRef.value?.validate()
  }
  catch {
    return
  }
  starting.value = true
  try {
    const result = await phpPracticeApi.start({ ...form, question_ids: questionIds })
    enterAttempt(result.data, form.subject)
  }
  catch (error) {
    window.$message?.error(error.message || '开始刷题失败')
  }
  finally {
    starting.value = false
  }
}

async function resumeAttempt(attempt) {
  try {
    const result = await phpExamApi.get(attempt.id)
    if (!result.data?.attempt || result.data.attempt.paper_id)
      throw new Error('该记录不是自由刷题答卷')
    if (result.data.attempt.status === 'submitted')
      return showResult(attempt)
    enterAttempt(result.data, result.data.subject || result.data.attempt.subject || attempt.subject || result.data.questions?.[0]?.subject)
  }
  catch (error) {
    window.$message?.error(error.message || '恢复作答失败')
  }
}

function enterAttempt(data, subject = '') {
  currentAttemptId.value = data.attempt_id || data.attempt?.id
  currentSubject.value = subject || data.subject || ''
  questions.value = data.questions || []
  attemptDuration.value = Number(data.attempt?.duration_minutes || 0)
  startedAt.value = data.attempt?.started_at || ''
  view.value = 'doing'
}

async function submitPractice(answers, forced = false) {
  if (!currentAttemptId.value)
    return
  submitting.value = true
  const payload = questions.value.map((question) => {
    let value = answers[question.id]
    if (
      (question.question_type === 'multi'
        || question.question_type === 'multiple'
        || question.question_type === 'multi_fill')
      && !Array.isArray(value)
    ) {
      value = []
    }
    if (!Array.isArray(value) && value == null)
      value = ''
    return { question_id: question.id, student_answer: value }
  })
  try {
    const result = await phpPracticeApi.submit({
      attempt_id: currentAttemptId.value,
      answers: payload,
    })
    if (result.data?.overdue || forced)
      window.$message?.warning('已提交，部分作答可能超时')
    await showResult({ id: currentAttemptId.value })
  }
  catch (error) {
    window.$message?.error(error.message || '提交失败')
  }
  finally {
    submitting.value = false
  }
}

async function showResult(attempt) {
  const id = attempt.id || currentAttemptId.value
  if (!id)
    return
  try {
    const result = await phpPracticeApi.result(id)
    resultData.value = result.data || {
      attempt: null,
      questions: [],
      summary: {},
    }
    currentAttemptId.value = id
    currentSubject.value
      = attempt.subject
        || result.data?.questions?.[0]?.subject
        || currentSubject.value
    view.value = 'result'
    await loadPage()
  }
  catch (error) {
    window.$message?.error(error.message || '结果加载失败')
  }
}

async function saveGrades(grades) {
  if (!currentAttemptId.value)
    return
  savingGrade.value = true
  try {
    await phpPracticeApi.selfGrade({
      attempt_id: currentAttemptId.value,
      grades,
    })
    window.$message?.success('自评已保存')
    await showResult({
      id: currentAttemptId.value,
      subject: currentSubject.value,
    })
  }
  catch (error) {
    window.$message?.error(error.message || '保存自评失败')
  }
  finally {
    savingGrade.value = false
  }
}

function backToList() {
  view.value = 'list'
  tab.value = 'history'
  loadPage()
}
function retryPractice() {
  view.value = 'list'
  tab.value = 'config'
}

onMounted(async () => {
  if (session.defaultEducationLevel) {
    form.education_level = session.defaultEducationLevel
    loadSubjects()
  }
  loadPage()
  const attemptId = Number(route.query.attempt)
  if (attemptId > 0)
    resumeAttempt({ id: attemptId })
  const questionIds = String(route.query.question_ids || '').trim()
  if (questionIds) {
    form.education_level = String(route.query.education_level || form.education_level || 'junior')
    form.subject = String(route.query.subject || '')
    form.count = Math.min(50, Math.max(1, Number(route.query.count || questionIds.split(',').length)))
    startPractice(questionIds)
  }
})
</script>

<style scoped>
.practice-promo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.practice-promo-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 14px 16px;
  font: inherit;
  text-align: left;
  border: none;
  border-radius: 15px;
  cursor: pointer;
  transition:
    transform 0.16s,
    box-shadow 0.16s;
}
.practice-promo-card:hover {
  transform: translateY(-1px);
}
.practice-promo-card--crazy {
  color: #fff;
  background: linear-gradient(120deg, #2a1a54, #7c2d12 68%, #c2410c);
  box-shadow: 0 8px 20px rgba(67, 20, 7, 0.19);
}
.practice-promo-card--paper {
  color: #fff;
  background: linear-gradient(120deg, #0b3b3c, #0f766e 62%, #14b8a6);
  box-shadow: 0 8px 20px rgba(15, 118, 110, 0.18);
}
.promo-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  font-size: 20px;
  background: rgba(255, 255, 255, 0.14);
  border-radius: 11px;
}
.promo-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.promo-copy strong {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.01em;
}
.promo-copy small {
  overflow: hidden;
  font-size: 10.5px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.75);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.practice-promo-card > i {
  font-size: 17px;
  font-style: normal;
  opacity: 0.8;
}
@media (max-width: 768px) {
  .practice-promo {
    grid-template-columns: 1fr;
    gap: 9px;
  }
  .practice-promo-card {
    padding: 12px 13px;
  }
  .promo-copy small {
    white-space: normal;
  }
}
.practice-page {
  display: grid;
  gap: 18px;
}
.practice-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  padding: clamp(22px, 4vw, 36px);
  color: var(--ss-hero-ink);
  border-radius: 18px;
  background: linear-gradient(115deg, var(--ss-hero), var(--ss-hero-end));
}
.practice-hero h1 {
  margin: 8px 0 6px;
  font-size: clamp(25px, 4vw, 36px);
}
.practice-hero p {
  margin: 0;
  color: var(--ss-hero-muted);
  font-size: 14px;
}
.practice-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ss-hero-accent);
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
}
.practice-hero-note {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 116px;
  padding: 12px 14px;
  border: 1px solid rgb(194 240 217 / 34%);
  border-radius: 12px;
  background: rgb(11 47 43 / 30%);
}
.practice-hero-note > i {
  color: var(--ss-hero-accent);
  font-size: 21px;
}
.practice-hero-note span {
  display: grid;
  gap: 2px;
}
.practice-hero-note strong {
  font-size: 18px;
}
.practice-hero-note small {
  color: var(--ss-hero-muted);
}
.practice-panel {
  padding: 0 !important;
}
.practice-panel :deep(.n-card-header) {
  padding: 18px 20px 12px !important;
}
.practice-panel :deep(.n-card-content) {
  padding: 0 20px 20px !important;
}
.config-form {
  max-width: 820px;
  padding: 20px 0 8px;
}
.count-control {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.count-presets {
  display: flex;
  gap: 5px;
}
.count-presets button {
  min-height: 32px;
  padding: 4px 9px;
  border: 1px solid var(--ss-line);
  border-radius: 7px;
  background: var(--ss-surface);
  color: var(--ss-muted);
  cursor: pointer;
  font-size: 12px;
}
.count-presets button[aria-pressed='true'],
.count-presets button:hover {
  border-color: var(--ss-accent);
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
  font-weight: 700;
}
.form-hint,
.start-hint {
  color: var(--ss-muted);
  font-size: 12px;
}
.form-hint {
  margin-left: 10px;
}
.start-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding-top: 4px;
  border-top: 1px solid var(--ss-line);
}
@media (max-width: 640px) {
  .practice-hero {
    align-items: flex-start;
    flex-direction: column;
  }
  .practice-hero-note {
    align-self: stretch;
  }
  .start-row {
    align-items: stretch;
    flex-direction: column;
  }
  .start-row :deep(.n-button) {
    width: 100%;
  }
}
</style>
