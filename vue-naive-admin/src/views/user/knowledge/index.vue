<template>
  <AppPage show-footer>
    <div class="knowledge-page">
      <n-card :bordered="false" class="intro-card">
        <div class="intro-head">
          <div>
            <h2 class="intro-title">
              知识点学习
            </h2>
            <p class="intro-desc">
              按学科、学段、教材版本和章节学习知识点，完成关联练习，回顾错题，查看经过审核的真人讲解。
            </p>
          </div>
          <n-space align="center">
            <n-button secondary @click="router.push('/app/knowledge/notes')">
              我的笔记
            </n-button>
            <n-button secondary @click="router.push('/app/knowledge/wrong')">
              错题回顾
            </n-button>
          </n-space>
        </div>
        <n-alert type="info" :show-icon="true" class="mvp-alert">
          MVP 建设中：当前仅展示已发布的部分教材与章节，数学、化学、物理、生物内容会持续补充。
        </n-alert>

        <n-form label-placement="top" class="filter-form">
          <n-grid :cols="4" :x-gap="14" :y-gap="4" responsive="screen" item-responsive>
            <n-gi span="4 m:1">
              <n-form-item label="学科">
                <n-select v-model:value="filters.subject" clearable :options="subjectOptions" placeholder="全部学科" @update:value="onSubjectChange" />
              </n-form-item>
            </n-gi>
            <n-gi span="4 m:1">
              <n-form-item label="学段">
                <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" @update:value="onLevelChange" />
              </n-form-item>
            </n-gi>
            <n-gi span="4 m:1">
              <n-form-item label="年级">
                <n-select v-model:value="filters.grade" clearable :options="gradeOptions" placeholder="全部年级" @update:value="onGradeChange" />
              </n-form-item>
            </n-gi>
            <n-gi span="4 m:1">
              <n-form-item label="教材版本">
                <n-select v-model:value="filters.textbook_version" clearable :options="textbookOptions" placeholder="全部版本" @update:value="onTextbookChange" />
              </n-form-item>
            </n-gi>
            <n-gi span="4 m:1">
              <n-form-item label="章节">
                <n-select v-model:value="filters.chapter" clearable :options="chapterOptions" placeholder="全部章节" @update:value="search" />
              </n-form-item>
            </n-gi>
            <n-gi span="4 m:2">
              <n-form-item label="关键词">
                <n-input v-model:value="filters.keyword" clearable placeholder="搜索知识点标题、摘要或章节" @keyup.enter="search" />
              </n-form-item>
            </n-gi>
            <n-gi span="4 m:1">
              <n-form-item label="操作">
                <n-space>
                  <n-button type="primary" :loading="loading" @click="search">
                    搜索
                  </n-button>
                  <n-button secondary @click="resetFilters">
                    重置
                  </n-button>
                </n-space>
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-form>
      </n-card>

      <n-card v-if="overview && (overview.learning_count || overview.mastered_count || overview.continue)" :bordered="false" class="study-overview">
        <div class="study-overview-row">
          <div class="study-stats">
            <n-tag type="success" size="small" :bordered="false">
              已掌握 {{ overview.mastered_count }}
            </n-tag>
            <n-tag type="info" size="small" :bordered="false">
              学习中 {{ overview.learning_count }}
            </n-tag>
            <n-tag :type="overview.due_count ? 'warning' : 'default'" size="small" :bordered="false">
              待复习 {{ overview.due_count }}
            </n-tag>
          </div>
          <n-space align="center" :size="8">
            <n-button v-if="overview.continue" size="small" secondary @click="openKnowledge(overview.continue)">
              继续学习：{{ overview.continue.title }}
            </n-button>
            <n-button v-if="reviewItems.length" size="small" @click="scrollToReview">
              复习队列
            </n-button>
          </n-space>
        </div>
      </n-card>

      <div class="result-bar">
        <span>共 {{ total }} 个已发布知识点</span>
        <n-button text :loading="loading" @click="loadPage">
          刷新
        </n-button>
      </div>

      <n-alert v-if="error" type="error" :title="error" closable class="error-alert" @close="error = ''" />

      <n-card v-if="reviewItems.length" ref="reviewCardRef" :bordered="false" title="复习队列" class="review-card">
        <div class="review-list">
          <div v-for="item in reviewItems" :key="item.knowledge_id" class="review-item">
            <div class="review-main">
              <RouterLink class="review-title" :to="`/app/knowledge/${item.knowledge_id}`">
                {{ item.title }}
              </RouterLink>
              <div class="review-meta">
                <n-tag size="small" :type="item.review_due ? 'warning' : 'default'" :bordered="false">
                  {{ item.review_due ? '待复习' : '下次复习' }}
                </n-tag>
                <span>{{ item.subject }} · 掌握度 {{ item.mastery }}%</span>
                <span v-if="item.wrong_count">错题 {{ item.wrong_count }}</span>
                <span v-if="item.next_review_at">复习时间 {{ formatReviewTime(item.next_review_at) }}</span>
              </div>
            </div>
            <n-button size="small" type="primary" :loading="reviewingId === item.knowledge_id" @click="completeReview(item)">
              完成复习
            </n-button>
          </div>
        </div>
      </n-card>

      <n-spin :show="loading">
        <n-grid v-if="items.length" :cols="3" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
          <n-gi v-for="item in items" :key="item.id" span="3 m:1">
            <RouterLink class="knowledge-card-link" :to="`/app/knowledge/${item.id}`">
              <n-card hoverable class="knowledge-card" :bordered="true">
                <div class="card-head">
                  <n-tag size="small" :type="knowledgeSubjectTagType(item.subject)">
                    {{ item.subject }}
                  </n-tag>
                  <n-tag size="small" :bordered="false">
                    {{ item.level_label }}
                  </n-tag>
                  <n-tag v-if="item.grade_label" size="small" :bordered="false">
                    {{ item.grade_label }}
                  </n-tag>
                </div>
                <div class="card-title">
                  {{ item.title }}
                </div>
                <div v-if="item.textbook_version || item.chapter" class="card-context">
                  {{ [item.textbook_version, item.chapter].filter(Boolean).join(' · ') }}
                </div>
                <p v-if="item.summary" class="card-summary">
                  {{ item.summary }}
                </p>
                <div v-if="item.key_points?.length" class="card-points">
                  <n-tag v-for="point in item.key_points.slice(0, 4)" :key="point" size="small" :bordered="false" type="success">
                    {{ point }}
                  </n-tag>
                </div>
                <div class="card-foot">
                  <span class="muted">{{ item.question_count || 0 }} 道关联练习</span>
                  <span class="card-go">开始学习</span>
                </div>
              </n-card>
            </RouterLink>
          </n-gi>
        </n-grid>

        <n-empty v-else-if="!loading" description="当前筛选条件下暂无已发布知识点，试试调整筛选或稍后再来" class="empty-state" />
      </n-spin>

      <div v-if="total > pageSize" class="pagination-wrap">
        <n-pagination
          :page="pagination.page"
          :page-size="pageSize"
          :item-count="total"
          :page-slot="5"
          @update:page="handlePageChange"
        />
      </div>
    </div>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpKnowledgeApi } from '@/api/php-modules'
import { useSessionStore } from '@/store/modules/session'
import { KNOWLEDGE_LEVELS, KNOWLEDGE_SUBJECT_OPTIONS, knowledgeSubjectTagType } from '@/utils/knowledge'

const router = useRouter()
const session = useSessionStore()

const loading = ref(false)
const error = ref('')
const items = ref([])
const total = ref(0)
const pageSize = 9
const pagination = reactive({ page: 1 })
const overview = ref(null)
const reviewItems = ref([])
const reviewingId = ref(null)
const reviewCardRef = ref(null)
let listRequestId = 0

const filters = reactive({
  subject: null,
  education_level: null,
  grade: null,
  textbook_version: null,
  chapter: null,
  keyword: '',
})

const options = reactive({
  subjects: KNOWLEDGE_SUBJECT_OPTIONS,
  levels: KNOWLEDGE_LEVELS,
  grades: [],
  textbooks: [],
  chapters: [],
})

const subjectOptions = computed(() => options.subjects.map(item => ({
  label: item.count > 0 ? `${item.label}（${item.count}）` : item.label,
  value: item.value,
})))
const levelOptions = computed(() => options.levels.map(item => ({
  label: item.count > 0 ? `${item.label}（${item.count}）` : item.label,
  value: item.value,
})))
const gradeOptions = computed(() => options.grades.map(item => ({
  label: item.count > 0 ? `${item.label}（${item.count}）` : item.label,
  value: item.value,
})))
const textbookOptions = computed(() => options.textbooks.map(item => ({
  label: item.count > 0 ? `${item.value}（${item.count}）` : item.value,
  value: item.value,
})))
const chapterOptions = computed(() => options.chapters.map(item => ({
  label: item.count > 0 ? `${item.value}（${item.count}）` : item.value,
  value: item.value,
})))

async function loadOptions() {
  try {
    const result = await phpKnowledgeApi.filterOptions({ ...filters })
    const data = result.data || {}
    options.subjects = data.subjects?.length ? data.subjects : KNOWLEDGE_SUBJECT_OPTIONS
    options.levels = data.levels?.length ? data.levels : KNOWLEDGE_LEVELS
    options.grades = data.grades || []
    options.textbooks = data.textbooks || []
    options.chapters = data.chapters || []
  }
  catch (err) {
    error.value = err.message || '筛选项加载失败'
  }
}

async function loadPage() {
  const requestId = ++listRequestId
  loading.value = true
  error.value = ''
  try {
    const result = await phpKnowledgeApi.list({
      ...filters,
      page: pagination.page,
      page_size: pageSize,
    })
    if (requestId !== listRequestId)
      return
    const data = result.data || {}
    items.value = data.items || []
    total.value = Number(data.total) || 0
  }
  catch (err) {
    if (requestId === listRequestId)
      error.value = err.message || '知识点加载失败'
  }
  finally {
    if (requestId === listRequestId)
      loading.value = false
  }
}

async function search() {
  pagination.page = 1
  await loadPage()
}

async function loadStudyOverview() {
  try {
    const [overviewResult, reviewResult] = await Promise.all([
      phpKnowledgeApi.learningOverview(),
      phpKnowledgeApi.reviewList(),
    ])
    overview.value = overviewResult.data || null
    reviewItems.value = reviewResult.data?.items || []
  }
  catch {
    // 学习概览失败不阻断知识点列表
  }
}

function formatReviewTime(value) {
  const raw = String(value || '').trim()
  if (!raw)
    return ''
  const date = new Date(`${raw.replace(' ', 'T')}Z`)
  if (Number.isNaN(date.getTime()))
    return raw.slice(0, 16)
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function scrollToReview() {
  reviewCardRef.value?.$el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function completeReview(item) {
  reviewingId.value = item.knowledge_id
  try {
    await phpKnowledgeApi.reviewComplete(item.knowledge_id)
    window.$message?.success('复习完成，已安排下次复习')
    await loadStudyOverview()
  }
  catch (err) {
    window.$message?.error(err.message || '完成复习失败')
  }
  finally {
    reviewingId.value = null
  }
}

async function onSubjectChange() {
  filters.grade = null
  filters.textbook_version = null
  filters.chapter = null
  await loadOptions()
  await search()
}

async function onLevelChange() {
  filters.grade = null
  filters.textbook_version = null
  filters.chapter = null
  await loadOptions()
  await search()
}

async function onGradeChange() {
  filters.textbook_version = null
  filters.chapter = null
  await loadOptions()
  await search()
}

async function onTextbookChange() {
  filters.chapter = null
  await loadOptions()
  await search()
}

async function resetFilters() {
  filters.subject = null
  filters.education_level = null
  filters.grade = null
  filters.textbook_version = null
  filters.chapter = null
  filters.keyword = ''
  await loadOptions()
  await search()
}

function handlePageChange(page) {
  pagination.page = page
  loadPage()
}

function openKnowledge(item) {
  router.push(`/app/knowledge/${item.id}`)
}

onMounted(async () => {
  if (session.defaultEducationLevel) {
    filters.education_level = session.defaultEducationLevel
  }
  await loadOptions()
  await loadPage()
  await loadStudyOverview()
})
</script>

<style scoped>
.knowledge-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.intro-card {
  background: linear-gradient(140deg, rgba(59, 130, 246, 0.12), var(--n-color));
}
.intro-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.intro-title {
  margin: 0;
  font-size: 24px;
}
.intro-desc {
  margin: 8px 0 0;
  color: var(--app-text-3);
  font-size: 13px;
  line-height: 1.7;
}
.mvp-alert {
  margin: 14px 0 4px;
}
.filter-form {
  margin-top: 8px;
}
.study-overview {
  border: 1px solid var(--n-divider-color);
}
.study-overview-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.study-stats {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.review-card {
  border: 1px solid var(--n-divider-color);
}
.review-list {
  display: flex;
  flex-direction: column;
}
.review-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--n-divider-color);
}
.review-item:last-child {
  border-bottom: none;
}
.review-main {
  min-width: 0;
}
.review-title {
  display: inline-block;
  font-weight: 600;
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.review-title:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
  text-decoration: underline;
}
.review-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 4px;
  color: var(--app-text-3);
  font-size: 12px;
}
.result-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--app-text-3);
  font-size: 13px;
}
.error-alert {
  margin-bottom: 4px;
}
.knowledge-card-link {
  display: block;
  height: 100%;
  color: inherit;
  text-decoration: none;
  border-radius: var(--n-border-radius, 8px);
}
.knowledge-card-link:focus-visible {
  outline-offset: 3px;
}
.knowledge-card {
  height: 100%;
  min-width: 0;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.15s ease;
}
.knowledge-card:hover {
  transform: translateY(-2px);
}
.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.card-title {
  margin-top: 10px;
  font-size: 17px;
  font-weight: 650;
  line-height: 1.5;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.card-context {
  margin-top: 6px;
  color: var(--app-text-3);
  font-size: 12px;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.card-summary {
  margin: 10px 0 0;
  color: var(--app-text-2);
  font-size: 13px;
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.card-points {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.card-points :deep(.n-tag) {
  max-width: 100%;
  height: auto;
  white-space: normal;
  line-height: 1.5;
}
.card-points :deep(.n-tag__content) {
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.card-foot {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--n-divider-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.card-go {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 10px;
  border: 1px solid rgb(var(--primary-color, 49, 108, 114));
  border-radius: 3px;
  color: rgb(var(--primary-color, 49, 108, 114));
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  transition:
    background-color 0.15s,
    color 0.15s;
}
.knowledge-card-link:hover .card-go {
  background: rgb(var(--primary-color, 49, 108, 114));
  color: #fff;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.empty-state {
  padding: 60px 0;
}
.pagination-wrap {
  display: flex;
  justify-content: center;
  padding: 8px 0 24px;
}
@media (max-width: 800px) {
  .knowledge-page {
    padding: 12px;
  }
  .intro-title {
    font-size: 20px;
  }
}
</style>
