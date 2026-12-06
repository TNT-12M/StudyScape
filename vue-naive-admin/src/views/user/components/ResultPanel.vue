<template>
  <div class="result-page">
    <n-card>
      <div class="result-heading">
        <div>
          <div class="result-title">{{ title }}</div>
          <div class="muted">提交时间：{{ formatDate(attempt?.submitted_at) }}</div>
        </div>
        <n-space>
          <n-button type="warning" :loading="addingAll" @click="addAllCurrent">一键加入本次错题</n-button>
          <n-button @click="$emit('back')">返回列表</n-button>
          <n-button type="primary" :loading="saving" @click="saveGrades">保存自评</n-button>
        </n-space>
      </div>
      <n-grid :cols="7" :x-gap="12" :y-gap="12" responsive="screen" item-responsive class="summary-grid">
        <n-gi v-for="item in summaryItems" :key="item.label" span="7 l:1">
          <div class="summary-item">
            <div class="muted">{{ item.label }}<span v-if="item.hint" class="summary-hint">（{{ item.hint }}）</span></div>
            <strong>{{ item.value }}</strong>
          </div>
        </n-gi>
      </n-grid>
    </n-card>
    <div v-for="(question, index) in questions" :key="question.id" class="result-item">
      <QuestionCard
        :question="question"
        :index="index"
        mode="review"
        :points="question.max_points || question.points"
        @update:grade="updateGrade"
      />
      <div v-if="isWrong(question)" class="wrong-add-row">
        <n-button size="small" type="warning" :loading="addingId === question.id" :disabled="addedIds.includes(question.id)" @click="addOne(question)">
          {{ addedIds.includes(question.id) ? '已加入错题本' : '加入错题本' }}
        </n-button>
      </div>
    </div>
    <n-empty v-if="!questions.length" description="暂无结果" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import QuestionCard from './QuestionCard.vue'
import { formatDate } from './question-utils'
import { phpWrongBookApi } from '@/api/php-modules'

const props = defineProps({
  title: { type: String, default: '答题结果' },
  attempt: { type: Object, default: null },
  questions: { type: Array, default: () => [] },
  summary: { type: Object, default: () => ({}) },
  saving: { type: Boolean, default: false },
})
const emit = defineEmits(['back', 'save'])
const grades = ref({})
const summaryItems = computed(() => [
  { label: '总题数', value: props.summary.total_count || 0 },
  { label: '已作答', value: props.summary.answered_count || 0 },
  // ★ 自动判题统计（优先展示，客观题直接出结果）
  { label: '自动判对', value: props.summary.auto_correct_count ?? '—', hint: `已自动判 ${props.summary.auto_graded_count || 0} 题` },
  { label: '自动总分', value: props.summary.auto_score_total ?? '—' },
  // 自评统计（人工补充/修正主观题）
  { label: '已自评', value: props.summary.graded_count || 0 },
  { label: '自评正确', value: props.summary.correct_count || 0 },
  { label: '自评总分', value: props.summary.self_score_total ?? '—' },
])
function updateGrade(grade) { grades.value = { ...grades.value, [grade.question_id]: grade } }

const addingId = ref(null)
const addingAll = ref(false)
const addedIds = ref([])
function isWrong(q) { return q.auto_correct === 0 || q.self_correct === 0 || q.is_correct === 0 }
async function addOne(q) {
  addingId.value = q.id
  try {
    await phpWrongBookApi.add({
      question_id: q.id,
      knowledge_id: q.knowledge_id || 0,
      source: 'practice',
      student_answer: typeof q.student_answer === 'string' ? q.student_answer : JSON.stringify(q.student_answer ?? ''),
    })
    if (!addedIds.value.includes(q.id)) addedIds.value.push(q.id)
    window.$message?.success('已加入错题本')
  }
  catch (err) { window.$message?.error(err.message || '加入失败') }
  finally { addingId.value = null }
}
async function addAllCurrent() {
  const wrongs = props.questions.filter(isWrong)
  if (!wrongs.length) { window.$message?.info('本次没有错题'); return }
  addingAll.value = true
  let n = 0
  for (const q of wrongs) {
    try {
      await phpWrongBookApi.add({ question_id: q.id, knowledge_id: q.knowledge_id || 0, source: 'practice', student_answer: typeof q.student_answer === 'string' ? q.student_answer : JSON.stringify(q.student_answer ?? '') })
      if (!addedIds.value.includes(q.id)) addedIds.value.push(q.id)
      n++
    }
    catch { /* 单条失败不中断 */ }
  }
  window.$message?.success(`已把 ${n} 道错题加入错题本`)
  addingAll.value = false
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
.result-page { display: flex; flex-direction: column; gap: 16px; }
.result-heading { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.result-title { font-size: 20px; font-weight: 700; }
.muted { color: var(--n-text-color-3); font-size: 13px; }
.summary-grid { margin-top: 20px; }
.summary-item { padding: 12px; background: var(--n-color-modal); border: 1px solid var(--n-border-color); border-radius: 6px; }
.summary-item strong { display: block; margin-top: 6px; font-size: 22px; color: var(--n-primary-color); }
.summary-hint { font-size: 11px; color: var(--n-text-color-3); }
</style>
