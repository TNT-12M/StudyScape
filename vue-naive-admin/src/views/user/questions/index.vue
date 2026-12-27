<template>
  <AppPage show-footer>
    <n-card title="题库浏览" :bordered="false">
      <template #header-extra>
        <n-button secondary :loading="loading" @click="loadQuestions">
          刷新
        </n-button>
      </template>
      <n-form inline label-placement="left" class="filters">
        <n-form-item label="学段">
          <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" style="width: 140px" @update:value="changeLevel" />
        </n-form-item>
        <n-form-item label="科目">
          <n-select v-model:value="filters.subject" clearable :options="subjectOptions" placeholder="全部科目" style="width: 170px" @update:value="search" />
        </n-form-item>
        <n-form-item label="题型">
          <n-select v-model:value="filters.qtype" clearable :options="questionTypeOptions" placeholder="全部题型" style="width: 150px" @update:value="search" />
        </n-form-item>
        <n-form-item label="难度">
          <n-select v-model:value="filters.difficulty" clearable :options="difficultyOptions" placeholder="全部难度" style="width: 130px" @update:value="search" />
        </n-form-item>
        <n-form-item label="标签">
          <n-select v-model:value="filters.tag" clearable filterable :options="tagOptions" placeholder="全部标签" style="width: 160px" @update:value="search" />
        </n-form-item>
        <n-form-item label="教材单元">
          <n-select v-model:value="filters.textbook_unit" clearable filterable :options="unitOptions" placeholder="全部单元" style="width: 190px" @update:value="search" />
        </n-form-item>
        <n-form-item label="关键词">
          <n-input v-model:value="filters.keyword" clearable placeholder="搜索题干或解析" style="width: 240px" @keyup.enter="search" />
        </n-form-item>
        <n-form-item>
          <n-button type="primary" @click="search">
            搜索
          </n-button>
        </n-form-item>
      </n-form>

      <n-space v-if="error" align="center" class="alert">
        <n-alert type="error" :title="error" closable @close="error = ''" />
        <n-button size="small" @click="loadQuestions">
          重试
        </n-button>
      </n-space>
      <n-spin :show="loading">
        <n-skeleton v-if="loading && !questions.length" text :repeat="8" style="margin-bottom: 16px;" />
        <n-data-table
          :columns="columns"
          :data="questions"
          :loading="loading"
          :pagination="pagination"
          :row-key="row => row.id"
          :scroll-x="1250"
          remote
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
        <n-empty v-if="!loading && !questions.length" class="empty">
          <template #description>
            {{ hasActiveFilters ? '暂无符合条件的题目，试试放宽或清除筛选条件' : '题库暂无题目' }}
          </template>
          <n-button v-if="hasActiveFilters" size="small" secondary @click="clearFilters">
            清除筛选
          </n-button>
        </n-empty>
      </n-spin>
    </n-card>
  </AppPage>
</template>

<script setup>
import { computed, h, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpQuestionsApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import { useSessionStore } from '@/store/modules/session'
import { renderOption, renderRichText } from '@/views/user/components/question-utils'

const session = useSessionStore()
const router = useRouter()
const questions = ref([])
const subjects = ref([])
const loading = ref(false)
const error = ref('')
const filters = reactive({ education_level: '', subject: '', qtype: '', keyword: '', difficulty: null, tag: null, textbook_unit: null })
const filterOptions = ref({ difficulties: [], tags: [], textbook_units: [] })
const pagination = reactive({ page: 1, pageSize: 10, itemCount: 0, pageCount: 0, showSizePicker: true, pageSizes: [10, 20, 50] })
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const questionTypeOptions = [
  { label: '单选题', value: 'single' },
  { label: '多选题', value: 'multiple' },
  { label: '判断题', value: 'judge' },
  { label: '填空题', value: 'fill' },
  { label: '多空填空题', value: 'multi_fill' },
  { label: '简答题', value: 'short' },
]
const subjectOptions = computed(() => subjects.value.map(subject => ({ label: subject, value: subject })))
const difficultyOptions = computed(() => (filterOptions.value.difficulties || []).map(d => ({ label: d.label, value: d.value })))
const tagOptions = computed(() => (filterOptions.value.tags || []).map(t => ({ label: `${t.name} (${t.use_count})`, value: t.name })))
const unitOptions = computed(() => (filterOptions.value.textbook_units || []).map(u => ({
  label: [u.textbook_version, u.textbook_unit, u.textbook_chapter].filter(Boolean).join(' · '),
  value: u.textbook_unit,
})))
const columns = [
  { title: 'ID', key: 'id', width: 80, fixed: 'left' },
  { title: '科目', key: 'subject', width: 120 },
  { title: '题型', key: 'question_type', width: 120 },
  { title: '分类', key: 'category', width: 120 },
  { title: '学段', key: 'education_level', width: 100 },
  { title: '题干', key: 'content', minWidth: 300, ellipsis: { tooltip: true }, render: row => renderContent(row) },
  { title: '选项', key: 'options', minWidth: 220, ellipsis: { tooltip: true }, render: row => renderOptionsCell(row.options) },
  { title: '难度', key: 'difficulty', width: 80 },
  { title: '分值', key: 'points', width: 80 },
  { title: '创建时间', key: 'created_at', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: row => h('button', {
      class: 'ai-action-button',
      onClick: () => askAi(row.id, 'question_bank'),
    }, '问 AI'),
  },
]

function askAi(questionId, source) {
  router.push({ name: 'AppAi', query: { question_id: questionId, source } })
}

function renderContent(row) {
  return h('div', { class: 'question-content', innerHTML: renderRichText(row.content || '') })
}

function renderOptionsCell(options) {
  if (!Array.isArray(options) || !options.length)
    return '-'
  return h('div', { class: 'option-cell' }, options.map((option, index) =>
    h('div', { class: 'option-cell-item', key: index }, [
      h('span', { class: 'option-cell-letter' }, `${String.fromCharCode(65 + index)}.`),
      h('span', { class: 'option-cell-text', innerHTML: renderOption(option) }),
    ]),
  ))
}

async function loadSubjects() {
  try {
    const result = await phpQuestionsApi.subjects({ education_level: filters.education_level })
    subjects.value = result.data?.subjects || []
  }
  catch (err) { error.value = err.message || '科目加载失败' }
}

async function loadQuestions() {
  loading.value = true
  error.value = ''
  try {
    const result = await phpQuestionsApi.list({ ...filters, page: pagination.page, page_size: pagination.pageSize })
    const data = result.data || {}
    questions.value = data.items || []
    pagination.itemCount = Number(data.total) || 0
    pagination.pageCount = Number(data.total_pages) || 0
  }
  catch (err) { error.value = err.message || '题库加载失败' }
  finally { loading.value = false }
}

async function changeLevel() {
  filters.subject = ''
  pagination.page = 1
  await loadSubjects()
  await loadQuestions()
}

function search() {
  pagination.page = 1
  loadQuestions()
}

const hasActiveFilters = computed(() =>
  Boolean(filters.subject || filters.qtype || filters.keyword || filters.difficulty || filters.tag || filters.textbook_unit),
)

function clearFilters() {
  Object.assign(filters, { subject: '', qtype: '', keyword: '', difficulty: null, tag: null, textbook_unit: null })
  pagination.page = 1
  loadQuestions()
}

function handlePageChange(page) {
  pagination.page = page
  loadQuestions()
}

function handlePageSizeChange(pageSize) {
  pagination.pageSize = pageSize
  pagination.page = 1
  loadQuestions()
}

onMounted(async () => {
  if (session.defaultEducationLevel) {
    filters.education_level = session.defaultEducationLevel
  }
  platformApi.questionFilters()
    .then((res) => { filterOptions.value = res.data || filterOptions.value })
    .catch(() => {})
  await loadSubjects()
  await loadQuestions()
})
</script>

<style scoped>
.filters {
  margin-bottom: 18px;
}
.alert {
  margin-bottom: 18px;
}
.question-content {
  max-height: 88px;
  overflow: hidden;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.question-content :deep(img) {
  max-width: 100%;
  max-height: 80px;
  object-fit: contain;
}
.option-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.option-cell-item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.option-cell-letter {
  flex-shrink: 0;
  font-weight: 600;
}
.option-cell-text {
  flex: 1;
  min-width: 0;
}
.option-cell-text :deep(img) {
  display: block;
  max-width: 100%;
  max-height: 56px;
  object-fit: contain;
}
.empty {
  padding: 70px 0;
}
:deep(.ai-action-button) {
  border: 0;
  padding: 5px 10px;
  border-radius: 6px;
  color: #fff;
  background: rgb(var(--primary-color, 49, 108, 114));
  cursor: pointer;
}
</style>
