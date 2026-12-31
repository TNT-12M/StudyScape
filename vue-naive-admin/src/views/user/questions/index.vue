<template>
  <AppPage show-footer>
    <n-card title="题库浏览" :bordered="false">
      <template #header-extra>
        <n-button secondary :loading="loading" @click="loadQuestions">
          刷新
        </n-button>
      </template>
      <!-- 桌面端：完整筛选条 -->
      <n-form v-if="!isMobile" inline label-placement="left" class="filters">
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

      <!-- 手机端：关键词常驻 + 高级筛选可折叠，避免筛选项占满整屏 -->
      <div v-else class="filters filters--mobile">
        <div class="mobile-search-row">
          <n-input v-model:value="filters.keyword" clearable placeholder="搜索题干或解析" @keyup.enter="search" />
          <n-button type="primary" :loading="loading" @click="search">
            搜索
          </n-button>
        </div>
        <div class="mobile-filter-bar">
          <n-button secondary size="small" @click="showMoreFilters = !showMoreFilters">
            {{ showMoreFilters ? '收起筛选' : '筛选条件' }}
            <span v-if="activeFilterCount && !showMoreFilters" class="filter-count">{{ activeFilterCount }}</span>
          </n-button>
          <n-button v-if="hasActiveFilters" quaternary size="small" @click="clearFilters">
            清除筛选
          </n-button>
        </div>
        <div v-show="showMoreFilters" class="mobile-filters-grid">
          <n-form-item label="学段">
            <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" @update:value="changeLevel" />
          </n-form-item>
          <n-form-item label="科目">
            <n-select v-model:value="filters.subject" clearable :options="subjectOptions" placeholder="全部科目" @update:value="search" />
          </n-form-item>
          <n-form-item label="题型">
            <n-select v-model:value="filters.qtype" clearable :options="questionTypeOptions" placeholder="全部题型" @update:value="search" />
          </n-form-item>
          <n-form-item label="难度">
            <n-select v-model:value="filters.difficulty" clearable :options="difficultyOptions" placeholder="全部难度" @update:value="search" />
          </n-form-item>
          <n-form-item label="标签">
            <n-select v-model:value="filters.tag" clearable filterable :options="tagOptions" placeholder="全部标签" @update:value="search" />
          </n-form-item>
          <n-form-item label="教材单元">
            <n-select v-model:value="filters.textbook_unit" clearable filterable :options="unitOptions" placeholder="全部单元" @update:value="search" />
          </n-form-item>
        </div>
      </div>

      <n-space v-if="error" align="center" class="alert">
        <n-alert type="error" :title="error" closable @close="error = ''" />
        <n-button size="small" @click="loadQuestions">
          重试
        </n-button>
      </n-space>
      <n-spin :show="loading">
        <n-skeleton v-if="loading && !questions.length" text :repeat="8" style="margin-bottom: 16px;" />
        <!-- 手机端：题干卡片列表，阅读和点按都无需横向拖动 -->
        <template v-if="isMobile">
          <div v-if="questions.length" class="question-mobile-list">
            <article v-for="row in questions" :key="row.id" class="question-mobile-card">
              <div class="qm-head">
                <span class="qm-id">#{{ row.id }}</span>
                <div class="qm-tags">
                  <n-tag size="small" :bordered="false" type="info">
                    {{ row.subject || '未分类' }}
                  </n-tag>
                  <n-tag size="small" :bordered="false">
                    {{ questionTypeLabel(row.question_type) }}
                  </n-tag>
                  <n-tag v-if="row.difficulty" size="small" :bordered="false" type="warning">
                    {{ difficultyLabel(row.difficulty) }}
                  </n-tag>
                </div>
              </div>
              <div class="qm-content" v-html="renderRichText(row.content || '')" />
              <div v-if="row.options?.length" class="qm-options">
                <div v-for="(option, index) in row.options" :key="index" class="qm-option">
                  <span class="qm-option-letter">{{ String.fromCharCode(65 + index) }}.</span>
                  <span class="qm-option-text" v-html="renderOption(option)" />
                </div>
              </div>
              <div class="qm-foot">
                <span class="qm-meta">{{ levelLabel(row.education_level) }} · {{ row.points ?? 1 }} 分</span>
                <n-button size="small" type="primary" secondary @click="askAi(row.id, 'question_bank')">
                  问 AI
                </n-button>
              </div>
            </article>
          </div>
          <div v-if="questions.length" class="question-mobile-pager">
            <n-pagination
              :page="pagination.page"
              :page-count="Math.max(1, pagination.pageCount)"
              :page-size="pagination.pageSize"
              @update:page="handlePageChange"
            />
          </div>
        </template>
        <n-data-table
          v-else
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
import { useIsMobile } from '@/composables/useIsMobile'
import { useSessionStore } from '@/store/modules/session'
import { questionTypeLabel, renderOption, renderRichText } from '@/views/user/components/question-utils'

const session = useSessionStore()
const { isMobile } = useIsMobile()
const router = useRouter()
const showMoreFilters = ref(false)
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
const activeFilterCount = computed(() =>
  [filters.subject, filters.qtype, filters.difficulty, filters.tag, filters.textbook_unit]
    .filter(v => v !== '' && v !== null && v !== undefined)
    .length,
)

function difficultyLabel(value) {
  return ({ 1: '基础', 2: '中等', 3: '困难' })[Number(value)] || '未分级'
}

function levelLabel(value) {
  return ({ junior: '初中', senior: '高中' })[value] || value || '—'
}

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
  min-height: 34px;
}

/* ---------- 手机端 ---------- */
.filters--mobile {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  margin-bottom: 14px;
}
.mobile-search-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.mobile-search-row .n-input {
  flex: 1;
  min-width: 0;
}
.mobile-search-row .n-button {
  flex-shrink: 0;
}
.mobile-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  margin-left: 6px;
  padding: 0 5px;
  border-radius: 9px;
  font-size: 11px;
  line-height: 1;
  color: #fff;
  background: rgb(var(--primary-color, 49, 108, 114));
}
.mobile-filters-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--app-fill-soft, rgba(0, 0, 0, 0.03));
}
.mobile-filters-grid :deep(.n-form-item) {
  margin: 0;
  min-width: 0;
  width: 100%;
}
@media (max-width: 359px) {
  .mobile-filters-grid {
    grid-template-columns: 1fr;
  }
}
.question-mobile-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.question-mobile-card {
  border: 1px solid var(--glass-border-soft, rgba(0, 0, 0, 0.08));
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--app-fill-soft, rgba(0, 0, 0, 0.03));
}
.qm-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.qm-id {
  font-size: 12px;
  color: var(--app-text-3, #777);
  line-height: 22px;
  flex-shrink: 0;
}
.qm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: flex-end;
  flex: 1;
  min-width: 0;
}
.qm-content {
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.7;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
}
.qm-content :deep(img) {
  max-width: 100%;
  max-height: 110px;
  object-fit: contain;
}
.qm-options {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--app-text-2, #444);
}
.qm-option {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  overflow-wrap: anywhere;
}
.qm-option-letter {
  flex-shrink: 0;
  font-weight: 600;
}
.qm-option-text {
  flex: 1;
  min-width: 0;
}
.qm-option-text :deep(img) {
  max-width: 100%;
  max-height: 60px;
  object-fit: contain;
}
.qm-foot {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--glass-border-soft, rgba(0, 0, 0, 0.08));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.qm-meta {
  font-size: 12px;
  color: var(--app-text-3, #777);
}
.question-mobile-pager {
  display: flex;
  justify-content: center;
  padding: 14px 0 4px;
}
</style>
