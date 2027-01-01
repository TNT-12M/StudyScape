<template>
  <div class="result-page">
    <n-card>
      <div class="result-heading">
        <div>
          <div class="result-title">
            {{ title }}
          </div>
          <div class="muted">
            提交时间：{{ formatDate(attempt?.submitted_at) }}
          </div>
        </div>
        <n-space>
          <n-button type="warning" :loading="addingAll" @click="addAllCurrent">
            一键加入本次错题
          </n-button>
          <n-button type="success" ghost @click="$emit('retry')">
            再练一组
          </n-button>
          <n-button @click="$emit('back')">
            返回列表
          </n-button>
          <n-button v-if="hasSelfGradable" type="primary" :loading="saving" @click="saveGrades">
            保存自评
          </n-button>
        </n-space>
      </div>
      <div class="summary-grid">
        <div v-for="item in summaryItems" :key="item.label" class="summary-item">
          <div class="muted">
            {{ item.label }}<span v-if="item.hint" class="summary-hint">（{{ item.hint }}）</span>
          </div>
          <strong>{{ item.value }}</strong>
        </div>
      </div>
    </n-card>
    <div v-for="(question, index) in questions" :key="question.id" class="result-item">
      <QuestionCard
        :question="question"
        :index="index"
        mode="review"
        :points="question.max_points || question.points"
        @update:grade="updateGrade"
      />
      <div class="wrong-add-row">
        <n-button v-if="isWrong(question)" size="small" type="warning" :loading="addingId === question.id" :disabled="addedIds.includes(question.id)" @click="addOne(question)">
          {{ addedIds.includes(question.id) ? '已加入错题本' : '加入错题本' }}
        </n-button>
        <n-button v-if="isWrong(question)" size="small" type="info" ghost @click="openSimilar(question)">
          举一反三
        </n-button>
        <n-button size="small" type="primary" ghost @click="router.push({ name: 'AppAi', query: { question_id: question.id, source: 'result' } })">
          问 AI
        </n-button>
      </div>
    </div>
    <n-empty v-if="!questions.length" description="暂无结果" />

    <!-- 举一反三：找相似题并直接开始练习 -->
    <n-drawer v-model:show="similar.show" :width="similarWidth" placement="right">
      <n-drawer-content title="举一反三" closable>
        <n-spin :show="similar.loading">
          <n-alert type="info" :show-icon="false" style="margin-bottom:12px">
            按教材单元、难度和知识点标签匹配相似题；勾选后可直接开始练习。
          </n-alert>
          <n-empty v-if="!similar.loading && !similar.items.length" description="暂时没有找到相似题" />
          <n-checkbox-group v-else v-model:value="similar.selected">
            <n-space vertical size="medium">
              <n-checkbox v-for="item in similar.items" :key="item.id" :value="item.id" style="width:100%">
                <div class="similar-item">
                  <n-space size="small" align="center">
                    <n-tag size="tiny" type="info">
                      Q{{ item.id }}
                    </n-tag>
                    <n-tag size="tiny">
                      {{ difficultyLabel(item.difficulty) }}
                    </n-tag>
                    <n-tag v-if="item.textbook_unit" size="tiny" type="success">
                      {{ item.textbook_unit }}
                    </n-tag>
                  </n-space>
                  <div class="similar-content" v-html="renderRichText(item.content)" />
                </div>
              </n-checkbox>
            </n-space>
          </n-checkbox-group>
        </n-spin>
        <template #footer>
          <n-space justify="space-between" align="center">
            <span class="muted">已选 {{ similar.selected.length }} 道</span>
            <n-space>
              <n-button @click="similar.show = false">
                取消
              </n-button>
              <n-button type="primary" :loading="similar.starting" :disabled="!similar.selected.length" @click="startSimilar">
                练这几道
              </n-button>
            </n-space>
          </n-space>
        </template>
      </n-drawer-content>
    </n-drawer>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpPracticeApi, phpWrongBookApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import { useIsMobile } from '@/composables/useIsMobile'
import { formatDate, renderRichText } from './question-utils'
import QuestionCard from './QuestionCard.vue'

const props = defineProps({
  title: { type: String, default: '答题结果' },
  attempt: { type: Object, default: null },
  questions: { type: Array, default: () => [] },
  summary: { type: Object, default: () => ({}) },
  saving: { type: Boolean, default: false },
})
const emit = defineEmits(['back', 'save', 'retry'])
const router = useRouter()
const { isMobile } = useIsMobile()
// 手机端“举一反三”抽屉几乎铺满视口，桌面保留 520px 侧栏
const similarWidth = computed(() => (isMobile.value ? '92%' : 520))
const similar = reactive({ show: false, loading: false, items: [], selected: [], base: null, starting: false })

function difficultyLabel(value) {
  return ({ 1: '基础', 2: '中等', 3: '困难' })[Number(value)] || '未分级'
}

async function openSimilar(question) {
  Object.assign(similar, { show: true, loading: true, items: [], selected: [], base: null, starting: false })
  try {
    const result = await platformApi.similarQuestions(question.id, 8)
    similar.items = result.data?.items || []
    similar.base = result.data?.base || null
    similar.selected = similar.items.map(item => item.id)
  }
  catch (error) { window.$message?.error(error.message || '相似题加载失败') }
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
const selfGradableQuestions = computed(() => props.questions.filter(isSelfGradable))
const hasSelfGradable = computed(() => selfGradableQuestions.value.length > 0)
const autoGradedQuestions = computed(() => props.questions.filter(isAutoGraded))

const summaryItems = computed(() => {
  const summary = props.summary || {}
  const items = [
    { label: '总题数', value: summary.total_count ?? props.questions.length ?? 0 },
    { label: '已作答', value: summary.answered_count ?? 0 },
  ]
  const autoGradedCount = summary.auto_graded_count ?? autoGradedQuestions.value.length
  if (autoGradedCount > 0) {
    const autoCorrect = Number(summary.auto_correct_count) || 0
    const autoWrong = summary.auto_wrong_count ?? Math.max(autoGradedCount - autoCorrect, 0)
    items.push(
      { label: '自动判对', value: autoCorrect, hint: `共自动判 ${autoGradedCount} 题` },
      { label: '自动判错', value: autoWrong },
      {
        label: '自动得分',
        value: summary.auto_score_total ?? '—',
        hint: summary.auto_max_score !== undefined ? `满分 ${summary.auto_max_score}` : '',
      },
    )
  }
  // 自评只针对系统无法自动判分的主观题；全为客观题时不展示自评统计
  if (hasSelfGradable.value) {
    items.push(
      { label: '已自评', value: summary.graded_count || 0, hint: `需自评 ${selfGradableQuestions.value.length} 题` },
      { label: '自评正确', value: summary.correct_count || 0 },
      { label: '自评总分', value: summary.self_score_total ?? '—' },
    )
  }
  return items
})
function updateGrade(grade) {
  grades.value = { ...grades.value, [grade.question_id]: grade }
}

const addingId = ref(null)
const addingAll = ref(false)
const addedIds = ref([])
function isAutoGraded(q) {
  return q.auto_correct !== null && q.auto_correct !== undefined
}
function isSelfGradable(q) {
  return !isAutoGraded(q)
}
function isWrong(q) {
  // 系统已自动判分的题只认 auto_correct，不受历史自评数据影响
  if (isAutoGraded(q))
    return q.auto_correct === 0
  return q.self_correct === 0 || q.is_correct === 0
}
async function addOne(q) {
  addingId.value = q.id
  try {
    await phpWrongBookApi.add({
      question_id: q.id,
      knowledge_id: q.knowledge_id || 0,
      source: 'practice',
      student_answer: typeof q.student_answer === 'string' ? q.student_answer : JSON.stringify(q.student_answer ?? ''),
    })
    if (!addedIds.value.includes(q.id))
      addedIds.value.push(q.id)
    window.$message?.success('已加入错题本')
  }
  catch (err) { window.$message?.error(err.message || '加入失败') }
  finally { addingId.value = null }
}
async function addAllCurrent() {
  const wrongs = props.questions.filter(isWrong)
  if (!wrongs.length) {
    window.$message?.info('本次没有错题')
    return
  }
  addingAll.value = true
  let n = 0
  let failed = 0
  let firstError = ''
  for (const q of wrongs) {
    try {
      await phpWrongBookApi.add({ question_id: q.id, knowledge_id: q.knowledge_id || 0, source: 'practice', student_answer: typeof q.student_answer === 'string' ? q.student_answer : JSON.stringify(q.student_answer ?? '') })
      if (!addedIds.value.includes(q.id))
        addedIds.value.push(q.id)
      n++
    }
    catch (err) {
      // 单条失败不中断其余错题，但必须如实反馈失败，不能把 0 道说成“已加入”
      failed++
      if (!firstError)
        firstError = err?.message || '加入失败'
    }
  }
  addingAll.value = false
  if (!failed) {
    window.$message?.success(`已把 ${n} 道错题加入错题本`)
  }
  else if (n > 0) {
    window.$message?.warning(`已加入 ${n} 道错题，${failed} 道失败：${firstError}`)
  }
  else {
    window.$message?.error(`加入错题本失败：${firstError}`)
  }
}
function saveGrades() {
  // 只提交需要人工自评的主观题；已自动判分的客观题不参与自评
  const values = selfGradableQuestions.value.map(question => grades.value[question.id] || {
    question_id: question.id,
    self_correct: question.self_correct ?? null,
    self_score: question.self_score ?? null,
  })
  if (!values.length) {
    window.$message?.info('本次题目均由系统自动判分，无需自评')
    return
  }
  emit('save', values)
}
</script>

<style scoped>
.result-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.result-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.result-title {
  font-size: 20px;
  font-weight: 700;
}
.muted {
  color: var(--app-text-3);
  font-size: 13px;
}
.summary-grid {
  margin-top: 20px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
}
.summary-item {
  padding: 12px;
  background: var(--n-color-modal);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
}
.summary-item strong {
  display: block;
  margin-top: 6px;
  font-size: 22px;
  color: rgb(var(--primary-color, 49, 108, 114));
}
.summary-hint {
  font-size: 12px;
  color: var(--app-text-3);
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
</style>
