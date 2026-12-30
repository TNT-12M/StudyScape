<template>
  <div class="result-page">
    <NCard class="result-summary-card">
      <div class="result-heading">
        <div class="result-intro">
          <span class="result-kicker"><i class="i-fe-check-circle" aria-hidden="true" /> 答卷已提交</span>
          <div class="result-title">
            {{ title }}
          </div>
          <div class="muted">
            提交时间：{{ formatDate(attempt?.submitted_at) }}
          </div>
        </div>
        <div class="result-actions">
          <NButton v-if="canRetry" type="primary" @click="$emit('retry')">
            <template #icon>
              <i class="i-fe-refresh-cw" aria-hidden="true" />
            </template>
            再练一组
          </NButton>
          <NButton type="warning" secondary :loading="addingAll" :disabled="!pendingWrong.length || addingId !== null" @click="addAllCurrent">
            <template #icon>
              <i class="i-fe-bookmark" aria-hidden="true" />
            </template>
            {{ pendingWrong.length ? `加入 ${pendingWrong.length} 道错题` : (wrongQuestions.length ? '错题已加入' : '暂无错题') }}
          </NButton>
          <NButton quaternary @click="$emit('back')">
            返回列表
          </NButton>
          <NButton secondary :loading="saving" @click="saveGrades">
            保存自评
          </NButton>
        </div>
      </div>
      <div class="result-summary-label">
        结果概览
      </div>
      <div class="summary-grid">
        <div v-for="item in summaryItems" :key="item.label" class="summary-item" :class="`summary-item--${item.tone || 'neutral'}`">
          <div class="muted">
            {{ item.label }}<span v-if="item.hint" class="summary-hint">（{{ item.hint }}）</span>
          </div>
          <strong>{{ item.value }}</strong>
        </div>
      </div>
    </NCard>
    <section v-if="questions.length" class="review-heading" aria-label="题目回顾">
      <h2>题目回顾</h2>
      <div class="review-filters" role="group" aria-label="筛选题目">
        <button v-for="item in filters" :key="item.key" type="button" :aria-pressed="filter === item.key" @click="filter = item.key">
          {{ item.label }} {{ item.count }}
        </button>
      </div>
    </section>
    <div v-for="(question, index) in questions" v-show="matchesFilter(question)" :key="question.id" class="result-item">
      <QuestionCard
        :question="question"
        :index="index"
        mode="review"
        :points="question.max_points || question.points"
        @update:grade="updateGrade"
      />
      <div class="wrong-add-row">
        <span class="result-question-status" :class="{ 'is-wrong': isWrong(question) }">
          {{ isUnanswered(question) ? '未作答' : (isWrong(question) ? '建议回顾这道题' : '查看答案与自评') }}
        </span>
        <NButton v-if="isWrong(question)" size="small" type="warning" secondary :loading="addingId === question.id" :disabled="addedIds.includes(question.id) || addingAll || addingId !== null" @click="addOne(question)">
          <template #icon>
            <i :class="addedIds.includes(question.id) ? 'i-fe-check' : 'i-fe-bookmark'" aria-hidden="true" />
          </template>
          {{ addedIds.includes(question.id) ? '已加入错题本' : '加入错题本' }}
        </NButton>
        <NButton v-if="isWrong(question)" size="small" type="info" ghost @click="openSimilar(question)">
          举一反三
        </NButton>
        <NButton size="small" type="primary" ghost @click="router.push({ name: 'AppAi', query: { question_id: question.id, source: 'result' } })">
          <template #icon>
            <i class="i-fe-message-circle" aria-hidden="true" />
          </template>
          问 AI
        </NButton>
      </div>
    </div>
    <NEmpty v-if="!activeFilterCount" :description="!questions.length ? '暂无结果' : (filter === 'wrong' ? '没有错题' : '没有未作答题')" />

    <!-- 举一反三：找相似题并直接开始练习 -->
    <NDrawer v-model:show="similar.show" width="min(420px, 100vw)" placement="right">
      <NDrawerContent title="举一反三" closable>
        <NSpin :show="similar.loading">
          <NAlert type="info" :show-icon="false" style="margin-bottom:12px">
            按教材单元、难度和知识点标签匹配相似题；勾选后可直接开始练习。
          </NAlert>
          <NEmpty v-if="!similar.loading && !similar.items.length" :description="similar.failed ? '相似题加载失败，请重新打开重试' : '暂时没有找到相似题'" />
          <NCheckboxGroup v-else v-model:value="similar.selected">
            <NSpace vertical size="medium">
              <NCheckbox v-for="item in similar.items" :key="item.id" :value="item.id" style="width:100%">
                <div class="similar-item">
                  <NSpace size="small" align="center">
                    <NTag size="tiny" type="info">
                      Q{{ item.id }}
                    </NTag>
                    <NTag size="tiny">
                      {{ difficultyLabel(item.difficulty) }}
                    </NTag>
                    <NTag v-if="item.textbook_unit" size="tiny" type="success">
                      {{ item.textbook_unit }}
                    </NTag>
                  </NSpace>
                  <div class="similar-content" v-html="renderRichText(item.content)" />
                </div>
              </NCheckbox>
            </NSpace>
          </NCheckboxGroup>
        </NSpin>
        <template #footer>
          <NSpace justify="space-between" align="center">
            <span class="muted">已选 {{ similar.selected.length }} 道</span>
            <NSpace>
              <NButton @click="similar.show = false">
                取消
              </NButton>
              <NButton type="primary" :loading="similar.starting" :disabled="!similar.selected.length" @click="startSimilar">
                练这几道
              </NButton>
            </NSpace>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<script setup>
import { NAlert, NButton, NCard, NCheckbox, NCheckboxGroup, NDrawer, NDrawerContent, NEmpty, NSpace, NSpin, NTag } from 'naive-ui'
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { phpPracticeApi, phpWrongBookApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import { answerIsFilled, formatDate, normalizeAnswer, renderRichText } from './question-utils'
import QuestionCard from './QuestionCard.vue'

const props = defineProps({
  title: { type: String, default: '答题结果' },
  attempt: { type: Object, default: null },
  questions: { type: Array, default: () => [] },
  summary: { type: Object, default: () => ({}) },
  saving: { type: Boolean, default: false },
  canRetry: { type: Boolean, default: false },
})
const emit = defineEmits(['back', 'save', 'retry'])
const router = useRouter()
const similar = reactive({ show: false, loading: false, failed: false, items: [], selected: [], base: null, starting: false })

function difficultyLabel(value) {
  return ({ 1: '基础', 2: '中等', 3: '困难' })[Number(value)] || '未分级'
}

async function openSimilar(question) {
  Object.assign(similar, { show: true, loading: true, failed: false, items: [], selected: [], base: null, starting: false })
  try {
    const result = await platformApi.similarQuestions(question.id, 8)
    similar.items = result.data?.items || []
    similar.base = result.data?.base || null
    similar.selected = similar.items.map(item => item.id)
  }
  catch (error) {
    similar.failed = true
    window.$message?.error(error.message || '相似题加载失败')
  }
  finally { similar.loading = false }
}

async function startSimilar() {
  if (!similar.base || !similar.selected.length)
    return
  similar.starting = true
  try {
    const result = await phpPracticeApi.start({
      education_level: similar.base.education_level,
      subject: similar.base.subject,
      count: similar.selected.length,
      duration_minutes: 0,
      question_ids: similar.selected,
    })
    similar.show = false
    router.push({ name: 'AppPractice', query: { attempt: result.data?.attempt_id } })
  }
  catch (error) { window.$message?.error(error.message || '开始练习失败') }
  finally { similar.starting = false }
}
const grades = ref({})
const summaryItems = computed(() => [
  { label: '总题数', value: props.summary.total_count || 0, tone: 'neutral' },
  { label: '已作答', value: props.summary.answered_count || 0, tone: 'neutral' },
  { label: '自动判对', value: props.summary.auto_correct_count ?? '—', hint: `已自动判 ${props.summary.auto_graded_count || 0} 题`, tone: 'success' },
  { label: '自动总分', value: props.summary.auto_score_total ?? '—', tone: 'success' },
  { label: '已自评', value: props.summary.graded_count || 0, tone: 'neutral' },
  { label: '自评正确', value: props.summary.correct_count || 0, tone: 'success' },
  { label: '自评总分', value: props.summary.self_score_total ?? '—', tone: 'accent' },
])
function updateGrade(grade) {
  grades.value = { ...grades.value, [grade.question_id]: grade }
}

const addingId = ref(null)
const addingAll = ref(false)
const addedIds = ref([])
const filter = ref('all')
const wrongQuestions = computed(() => props.questions.filter(isWrong))
const pendingWrong = computed(() => wrongQuestions.value.filter(q => !addedIds.value.includes(q.id)))
const filters = computed(() => [
  { key: 'all', label: '全部', count: props.questions.length },
  { key: 'wrong', label: '错题', count: wrongQuestions.value.length },
  { key: 'unanswered', label: '未作答', count: props.questions.filter(isUnanswered).length },
])
const activeFilterCount = computed(() => filters.value.find(item => item.key === filter.value)?.count ?? 0)

watch(() => props.attempt?.id, () => {
  filter.value = 'all'
  grades.value = {}
  addedIds.value = []
})

function isWrong(q) {
  return q.auto_correct === 0 || q.self_correct === 0 || q.is_correct === 0
}
function isUnanswered(question) {
  const answer = normalizeAnswer(question, question.student_answer)
  return !answerIsFilled(question, { [question.id]: answer })
}
function matchesFilter(question) {
  if (filter.value === 'wrong')
    return isWrong(question)
  if (filter.value === 'unanswered')
    return isUnanswered(question)
  return true
}
async function addWrong(q) {
  const attemptId = props.attempt?.id
  await phpWrongBookApi.add({
    question_id: q.id,
    knowledge_id: q.knowledge_id || 0,
    source: 'practice',
    student_answer: typeof q.student_answer === 'string' ? q.student_answer : JSON.stringify(q.student_answer ?? ''),
  })
  if (attemptId === props.attempt?.id && !addedIds.value.includes(q.id))
    addedIds.value.push(q.id)
}
async function addOne(q) {
  if (addingAll.value || addingId.value !== null || addedIds.value.includes(q.id))
    return
  addingId.value = q.id
  try {
    await addWrong(q)
    window.$message?.success('已加入错题本')
  }
  catch (err) { window.$message?.error(err.message || '加入失败') }
  finally { addingId.value = null }
}
async function addAllCurrent() {
  const wrongs = pendingWrong.value
  if (!wrongs.length || addingAll.value || addingId.value !== null)
    return
  addingAll.value = true
  let failed = 0
  try {
    for (const q of wrongs) {
      try {
        await addWrong(q)
      }
      catch {
        failed++
      }
    }
    if (failed === wrongs.length)
      window.$message?.error('错题加入失败，请重试')
    else if (failed)
      window.$message?.warning(`已加入 ${wrongs.length - failed} 道，${failed} 道失败，可重试`)
    else
      window.$message?.success(`已加入 ${wrongs.length} 道错题`)
  }
  finally {
    addingAll.value = false
  }
}
function saveGrades() {
  const values = props.questions.map(question => grades.value[question.id] || {
    question_id: question.id,
    self_correct: question.self_correct ?? null,
    self_score: question.self_score ?? null,
  })
  emit('save', values)
}
</script>

<style scoped>
.result-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}
.result-summary-card {
  min-width: 0;
  padding: 0 !important;
  border: 1px solid var(--ss-line) !important;
  border-radius: 16px !important;
  background: var(--ss-surface) !important;
  box-shadow: var(--ss-shadow) !important;
  backdrop-filter: none !important;
}
.result-summary-card > :deep(.n-card-content) {
  padding: 20px !important;
}
.result-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 18px;
  flex-wrap: wrap;
}
.result-intro {
  display: grid;
  gap: 6px;
}
.result-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ss-accent);
  font-size: 12px;
  font-weight: 750;
}
.result-title {
  color: var(--ss-ink);
  font-size: 23px;
  font-weight: 750;
}
.muted {
  color: var(--ss-muted);
  font-size: 13px;
}
.result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
.result-summary-label {
  margin-top: 22px;
  color: var(--ss-muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  margin-top: 9px;
}
.summary-item {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--ss-line);
  border-radius: 10px;
  background: var(--ss-subtle);
}
.summary-item strong {
  display: block;
  margin-top: 6px;
  color: var(--ss-ink);
  font-size: 22px;
  font-variant-numeric: tabular-nums;
}
.summary-item--success strong {
  color: var(--app-success);
}
.summary-item--accent strong {
  color: var(--ss-accent);
}
.summary-hint {
  font-size: 11px;
  color: var(--ss-muted);
}
.result-item {
  min-width: 0;
}
.wrong-add-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: -6px 0 14px;
  padding: 0 6px;
}
.result-question-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 1;
  min-width: 180px;
  color: var(--ss-muted);
  font-size: 12px;
}
.result-question-status.is-wrong {
  color: var(--app-warning);
}
.review-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 2px;
}
.review-heading h2 {
  margin: 0;
  color: var(--ss-ink);
  font-size: 17px;
  font-weight: 700;
}
.review-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.review-filters button {
  min-height: 36px;
  padding: 4px 9px;
  border: 1px solid var(--ss-line);
  border-radius: 8px;
  background: var(--ss-surface);
  color: var(--ss-muted);
  cursor: pointer;
}
.review-filters button[aria-pressed='true'] {
  border-color: var(--ss-accent);
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
  font-weight: 700;
}
.similar-item {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}
.similar-content {
  margin-top: 8px;
  line-height: 1.8;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.similar-content :deep(img) {
  max-width: 100%;
  height: auto;
}
@media (max-width: 720px) {
  .result-summary-card > :deep(.n-card-content) {
    padding: 16px !important;
  }
  .result-heading {
    align-items: stretch;
  }
  .result-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    justify-content: stretch;
  }
  .result-actions :deep(.n-button) {
    min-width: 0;
  }
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .summary-item:last-child {
    grid-column: 1 / -1;
  }
  .wrong-add-row {
    padding-inline: 0;
  }
  .result-question-status {
    flex-basis: 100%;
  }
}
</style>
