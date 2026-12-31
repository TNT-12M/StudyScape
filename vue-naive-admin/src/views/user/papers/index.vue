<template>
  <AppPage :class="{ 'student-overview': view === 'list' || view === 'paper' }" show-footer>
    <div v-if="view === 'list'" class="papers-page">
      <section class="papers-hero" aria-labelledby="papers-heading">
        <div class="papers-hero-copy">
          <span class="papers-kicker"><i class="i-fe-clipboard" aria-hidden="true" /> 组卷考试</span>
          <h1 id="papers-heading">
            用一场考试检验阶段所学
          </h1>
          <p>选一套试卷，按考试节奏独立完成，交卷后再对照参考答案与自评。</p>
        </div>
        <div class="papers-hero-note" aria-label="可参加的试卷数量">
          <strong>{{ papers.length }}</strong>
          <span>套可参加的试卷</span>
        </div>
      </section>

      <section class="papers-panel" aria-labelledby="papers-list-heading">
        <header class="papers-panel-head">
          <h2 id="papers-list-heading">
            考试中心
          </h2>
          <div class="papers-panel-actions">
            <n-button secondary size="small" @click="router.push('/app/free-paper')">
              <template #icon>
                <i class="i-fe-clipboard" aria-hidden="true" />
              </template>
              自由组卷
            </n-button>
            <n-button secondary size="small" :loading="loading" @click="loadList">
              <template #icon>
                <i class="i-fe-refresh-cw" aria-hidden="true" />
              </template>
              刷新
            </n-button>
          </div>
        </header>
        <n-tabs v-model:value="tab" type="line">
          <n-tab-pane name="available" tab="可参加的试卷">
            <n-spin :show="loading">
              <div v-if="papers.length" class="paper-grid">
                <article v-for="paper in papers" :key="paper.id" class="paper-card">
                  <div class="paper-card-head">
                    <h3>{{ paper.name }}</h3>
                    <n-tag v-if="paper.is_published" size="small" type="success">
                      已发布
                    </n-tag>
                  </div>
                  <p class="paper-description">
                    {{ paper.description || '暂无介绍' }}
                  </p>
                  <div class="paper-meta">
                    <span><i class="i-fe-file-text" aria-hidden="true" /> {{ paper.question_count || 0 }} 题</span>
                    <span><i class="i-fe-clock" aria-hidden="true" /> {{ paper.duration_minutes || 0 }} 分钟</span>
                  </div>
                  <div class="paper-card-foot">
                    <n-button type="primary" size="small" @click="showPaper(paper.id)">
                      查看试卷
                    </n-button>
                  </div>
                </article>
              </div>
              <n-empty v-else-if="!loading" description="暂无已发布试卷" class="empty" />
            </n-spin>
          </n-tab-pane>
          <n-tab-pane name="history" tab="我的考试历史">
            <AttemptTable
              :attempts="examAttempts"
              :loading="loading"
              empty-text="还没有参加考试"
              @resume="resumeAttempt"
              @result="showResult"
            />
          </n-tab-pane>
        </n-tabs>
      </section>
    </div>

    <div v-else-if="view === 'paper'" class="papers-page">
      <section class="paper-detail-hero" aria-labelledby="paper-detail-heading">
        <n-button quaternary size="small" class="paper-back" @click="view = 'list'">
          <template #icon>
            <i class="i-fe-arrow-left" aria-hidden="true" />
          </template>
          返回试卷列表
        </n-button>
        <span class="papers-kicker"><i class="i-fe-file-text" aria-hidden="true" /> 试卷详情</span>
        <h1 id="paper-detail-heading">
          {{ selectedPaper?.name || '试卷详情' }}
        </h1>
        <p>{{ selectedPaper?.description || '暂无介绍' }}</p>
        <div class="paper-meta">
          <span><i class="i-fe-file-text" aria-hidden="true" /> {{ previewQuestions.length }} 题</span>
          <span><i class="i-fe-clock" aria-hidden="true" /> {{ selectedPaper?.duration_minutes || 0 }} 分钟</span>
        </div>
      </section>

      <section class="papers-panel" aria-labelledby="paper-preview-heading">
        <header class="papers-panel-head">
          <h2 id="paper-preview-heading">
            题型预览
          </h2>
        </header>
        <div v-if="previewQuestions.length" class="paper-preview-list">
          <div v-for="(question, index) in previewQuestions" :key="question.id" class="preview-item">
            <div class="preview-row">
              <span><b>第 {{ index + 1 }} 题</b> · {{ questionTypeLabel(question.question_type) }}</span>
              <span class="muted">{{ question.paper_points || question.points || 1 }} 分</span>
            </div>
            <div class="preview-content" v-html="renderQuestionContent(question)" />
          </div>
        </div>
        <n-empty v-else description="这份试卷暂无题目" class="empty" />
      </section>

      <div class="paper-start-bar">
        <span class="paper-start-note">
          <i class="i-fe-info" aria-hidden="true" />
          开始考试后将立即计时，请确认有完整时间完成答卷。
        </span>
        <div class="paper-start-actions">
          <n-button secondary :disabled="!selectedPaper" @click="router.push({ path: '/app/crazy', query: { paper_id: selectedPaper?.id } })">
            ⚡ 疯狂刷题
          </n-button>
          <n-button type="primary" :loading="starting" @click="startExam">
            开始考试
          </n-button>
        </div>
      </div>
    </div>

    <AttemptRunner
      v-else-if="view === 'doing'"
      :title="selectedPaper?.name || '组卷考试'"
      :questions="questions"
      :duration="attemptDuration"
      :started-at="startedAt"
      :submitting="submitting"
      :storage-key="draftKey"
      @submit="submitExam"
    />
    <ResultPanel
      v-else
      :title="`${selectedPaper?.name || '组卷考试'} · 结果`"
      :attempt="resultData.attempt"
      :questions="resultData.questions"
      :summary="resultData.summary"
      :saving="savingGrade"
      @back="backToList"
      @save="saveGrades"
    />
  </AppPage>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpExamApi, phpPapersApi } from '@/api/php-modules'
import AttemptRunner from '@/views/user/components/AttemptRunner.vue'
import AttemptTable from '@/views/user/components/AttemptTable.vue'
import {
  questionTypeLabel,
  renderQuestionContent,
} from '@/views/user/components/question-utils'
import ResultPanel from '@/views/user/components/ResultPanel.vue'

const route = useRoute()
const router = useRouter()
const view = ref('list')
const tab = ref('available')
const loading = ref(false)
const starting = ref(false)
const submitting = ref(false)
const savingGrade = ref(false)
const papers = ref([])
const attempts = ref([])
const selectedPaper = ref(null)
const previewQuestions = ref([])
const questions = ref([])
const currentAttemptId = ref(null)
const attemptDuration = ref(0)
const startedAt = ref('')
const resultData = ref({ attempt: null, questions: [], summary: {} })
const draftKey = computed(() =>
  currentAttemptId.value ? `exam-draft-${currentAttemptId.value}` : '',
)
const examAttempts = computed(() =>
  attempts.value.filter(attempt => attempt.paper_id),
)

async function loadList() {
  loading.value = true
  try {
    const [paperResult, attemptResult] = await Promise.all([
      phpPapersApi.list(),
      phpExamApi.mine(),
    ])
    papers.value = paperResult.data?.papers || []
    attempts.value = attemptResult.data?.attempts || []
  }
  catch (error) {
    window.$message?.error(error.message || '考试列表加载失败')
  }
  finally {
    loading.value = false
  }
}

async function showPaper(id) {
  try {
    const result = await phpPapersApi.get(id)
    selectedPaper.value = result.data?.paper || null
    previewQuestions.value = result.data?.questions || []
    view.value = 'paper'
  }
  catch (error) {
    window.$message?.error(error.message || '试卷加载失败')
  }
}

async function startExam() {
  if (!selectedPaper.value?.id)
    return
  $dialog.warning({
    title: '开始考试',
    content: '开始考试后计时将启动，确认开始？',
    positiveText: '开始',
    negativeText: '取消',
    onPositiveClick: () => doStartExam(),
  })
}

async function doStartExam() {
  starting.value = true
  try {
    const result = await phpExamApi.start(selectedPaper.value.id)
    enterAttempt(result.data)
  }
  catch (error) {
    window.$message?.error(error.message || '开始考试失败')
  }
  finally {
    starting.value = false
  }
}

async function resumeAttempt(attempt) {
  try {
    const result = await phpExamApi.get(attempt.id)
    if (!result.data?.attempt || !(result.data.attempt.paper_id || result.data.paper?.id))
      throw new Error('该记录不是考试答卷')
    if (result.data.attempt.status === 'submitted')
      return showResult(attempt)
    selectedPaper.value = result.data?.paper || { name: attempt.paper_name }
    enterAttempt(result.data)
  }
  catch (error) {
    window.$message?.error(error.message || '恢复考试失败')
  }
}

function enterAttempt(data) {
  currentAttemptId.value = data.attempt_id || data.attempt?.id
  selectedPaper.value = data.paper || selectedPaper.value
  questions.value = data.questions || []
  attemptDuration.value = Number(
    data.attempt?.duration_minutes
    || selectedPaper.value?.duration_minutes
    || 0,
  )
  startedAt.value = data.attempt?.started_at || ''
  view.value = 'doing'
}

async function submitExam(answers, forced = false) {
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
    const result = await phpExamApi.submit({
      attempt_id: currentAttemptId.value,
      answers: payload,
    })
    if (result.data?.overdue || forced)
      window.$message?.warning('已提交，部分作答可能超时')
    await showResult({ id: currentAttemptId.value })
  }
  catch (error) {
    window.$message?.error(error.message || '提交答卷失败')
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
    const result = await phpExamApi.result(id)
    resultData.value = result.data || {
      attempt: null,
      questions: [],
      summary: {},
    }
    currentAttemptId.value = id
    selectedPaper.value = result.data?.paper || selectedPaper.value
    view.value = 'result'
    await loadList()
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
    await phpExamApi.selfGrade({ attempt_id: currentAttemptId.value, grades })
    window.$message?.success('自评已保存')
    await showResult({ id: currentAttemptId.value })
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
  loadList()
}
onMounted(() => {
  loadList()
  const attemptId = Number(route.query.attempt)
  if (Number.isSafeInteger(attemptId) && attemptId > 0) {
    tab.value = 'history'
    resumeAttempt({ id: attemptId })
  }
})
</script>

<style scoped>
.papers-page {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.papers-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  min-width: 0;
  padding: clamp(22px, 4vw, 36px);
  color: var(--ss-hero-ink);
  border-radius: 18px;
  background: linear-gradient(115deg, var(--ss-hero), var(--ss-hero-end));
}
.papers-hero-copy {
  min-width: 0;
}
.papers-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ss-hero-accent);
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
}
.papers-hero h1,
.paper-detail-hero h1 {
  margin: 8px 0 6px;
  font-size: clamp(25px, 4vw, 36px);
  font-weight: 750;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.papers-hero p {
  margin: 0;
  color: var(--ss-hero-muted);
  font-size: 14px;
  line-height: 1.6;
}
.papers-hero-note {
  display: grid;
  gap: 2px;
  flex: 0 0 auto;
  min-width: 124px;
  padding: 12px 14px;
  border: 1px solid rgb(194 240 217 / 34%);
  border-radius: 12px;
  background: rgb(11 47 43 / 30%);
  text-align: center;
}
.papers-hero-note strong {
  font-size: 24px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.papers-hero-note span {
  color: var(--ss-hero-muted);
  font-size: 12px;
}
.papers-panel {
  min-width: 0;
  padding: 16px 18px 18px;
  border: 1px solid var(--ss-line);
  border-radius: 15px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
}
.papers-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 34px;
  margin-bottom: 4px;
}
.papers-panel-head h2 {
  margin: 0;
  color: var(--ss-ink);
  font-size: 16px;
  font-weight: 700;
}
.papers-panel-actions,
.paper-start-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.paper-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}
.paper-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 14px;
  border: 1px solid var(--ss-line);
  border-radius: 13px;
  background: var(--ss-surface);
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
.paper-card:hover {
  border-color: var(--ss-accent);
  box-shadow: var(--ss-shadow);
  transform: translateY(-1px);
}
.paper-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.paper-card-head h3 {
  margin: 0;
  color: var(--ss-ink);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.paper-card-head :deep(.n-tag) {
  flex-shrink: 0;
}
.paper-description {
  margin: 8px 0 10px;
  min-height: 44px;
  color: var(--ss-muted);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.paper-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--ss-muted);
  font-size: 12px;
}
.paper-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.paper-meta i {
  color: var(--ss-accent);
  font-size: 14px;
}
.paper-card-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: auto;
  padding-top: 12px;
}
.paper-detail-hero {
  min-width: 0;
  padding: clamp(18px, 3vw, 28px);
  border: 1px solid var(--ss-line);
  border-radius: 16px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
}
.paper-detail-hero .papers-kicker {
  color: var(--ss-accent);
}
.paper-detail-hero h1 {
  color: var(--ss-ink);
  font-size: clamp(22px, 3vw, 30px);
}
.paper-detail-hero p {
  margin: 0 0 12px;
  color: var(--ss-muted);
  font-size: 14px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.paper-back {
  margin-bottom: 10px;
}
.paper-preview-list {
  display: grid;
  gap: 10px;
}
.preview-item {
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--ss-line);
  border-radius: 11px;
  background: var(--ss-surface);
}
.preview-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  color: var(--ss-ink);
}
.preview-content {
  margin-top: 8px;
  color: var(--app-text-2);
  line-height: 1.6;
  max-height: 100px;
  overflow: hidden;
}
.preview-content :deep(img) {
  max-width: 100%;
  max-height: 100px;
  object-fit: contain;
}
.paper-start-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 18px;
  border: 1px solid var(--ss-line);
  border-radius: 14px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
}
.paper-start-note {
  display: inline-flex;
  align-items: flex-start;
  gap: 7px;
  color: var(--ss-muted);
  font-size: 13px;
  line-height: 1.5;
}
.paper-start-note i {
  flex: 0 0 auto;
  margin-top: 2px;
  color: var(--ss-accent);
}
.muted {
  color: var(--ss-muted);
  font-size: 13px;
}
.empty {
  padding: 56px 0;
}
@media (max-width: 640px) {
  .papers-hero {
    align-items: flex-start;
    flex-direction: column;
  }
  .papers-hero-note {
    display: flex;
    align-items: baseline;
    align-self: stretch;
    gap: 8px;
    text-align: left;
  }
  .paper-start-bar {
    align-items: stretch;
    flex-direction: column;
  }
  .paper-start-bar :deep(.n-button) {
    width: 100%;
  }
}
</style>
