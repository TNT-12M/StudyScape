<template>
  <AppPage show-footer>
    <div class="wrong-page">
      <div class="page-top">
        <n-button quaternary @click="router.push('/app/knowledge')">
          ← 返回知识点学习
        </n-button>
      </div>

      <n-card :bordered="false" class="head-card">
        <div class="head-row">
          <div>
            <h2 class="head-title">
              我的错题本
            </h2>
            <p class="head-desc">
              这里是你主动收藏的错题（知识点学习 + 刷题），互相独立、只自己可见。
            </p>
          </div>
          <div class="head-actions">
            <n-button secondary :loading="addingAll" @click="addAllWrong">
              一键加入所有错题
            </n-button>
            <n-button secondary :loading="loading" @click="loadPage">
              刷新
            </n-button>
          </div>
        </div>
        <n-form inline label-placement="left" class="filter-form">
          <n-form-item label="学科">
            <n-select v-model:value="filters.subject" clearable :options="subjectOptions" placeholder="全部学科" style="width: 150px" @update:value="search" />
          </n-form-item>
          <n-form-item label="学段">
            <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" style="width: 150px" @update:value="search" />
          </n-form-item>
          <n-form-item>
            <n-button type="primary" @click="search">
              筛选
            </n-button>
          </n-form-item>
        </n-form>
      </n-card>

      <n-alert v-if="error" type="error" :title="error" closable @close="error = ''" />

      <n-spin :show="loading">
        <div v-if="items.length" class="wrong-list">
          <n-card v-for="item in items" :key="`${item.knowledge_id}-${item.question_id}`" :bordered="true" class="wrong-card">
            <template #header>
              <div class="wrong-head">
                <div class="wrong-head-left">
                  <n-tag size="small" :type="knowledgeSubjectTagType(item.subject)">
                    {{ item.subject }}
                  </n-tag>
                  <n-tag size="small" :bordered="false">
                    {{ item.level_label }}
                  </n-tag>
                  <n-tag v-if="item.grade_label" size="small" :bordered="false">
                    {{ item.grade_label }}
                  </n-tag>
                  <n-button text type="primary" @click="router.push(`/app/knowledge/${item.knowledge_id}`)">
                    {{ item.knowledge_title }}
                  </n-button>
                </div>
                <span class="muted">{{ formatDate(item.updated_at || item.submitted_at) }}</span>
              </div>
            </template>
            <div class="question-meta">
              <n-tag size="small" type="info">
                {{ questionTypeLabel(item.question_type) }}
              </n-tag>
              <span v-if="item.chapter" class="muted">{{ item.textbook_version }} · {{ item.chapter }}</span>
            </div>
            <div class="question-content" v-html="renderQuestionContent(item)" />
            <!-- 错题回顾同样展示完整选项，避免只看到字母答案 -->
            <ReviewOptions :question="item" />
            <div class="review-row wrong-answer">
              <b>你的答案：</b><span v-html="renderAnswer(item, item.student_answer)" />
            </div>
            <div class="review-row">
              <b>参考答案：</b><span v-html="renderAnswer(item, item.correct_answer)" />
            </div>
            <div v-if="item.explanation" class="explanation-row">
              <div class="review-label">
                解析
              </div>
              <div class="rich-text" v-html="renderRichText(item.explanation)" />
            </div>
            <div class="wrong-actions">
              <n-button v-if="item.knowledge_id" size="small" type="primary" ghost @click="router.push(`/app/knowledge/${item.knowledge_id}`)">
                回到知识点重练
              </n-button>
              <n-button size="small" type="info" ghost @click="router.push({ name: 'AppAi', query: { question_id: item.question_id, source: 'wrong_book' } })">
                问 AI
              </n-button>
              <n-button size="small" type="error" ghost :loading="removingId === item.question_id" @click="removeItem(item)">
                已掌握，移出错题本
              </n-button>
            </div>
          </n-card>
        </div>
        <n-empty v-else-if="!loading" description="暂无错题，继续保持！" class="empty-state">
          <template #extra>
            <n-button size="small" @click="router.push('/app/knowledge')">
              去学习知识点
            </n-button>
          </template>
        </n-empty>
      </n-spin>

      <div v-if="total > pageSize" class="pagination-wrap">
        <n-pagination :page="pagination.page" :page-size="pageSize" :item-count="total" :page-slot="5" @update:page="handlePageChange" />
      </div>
    </div>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpWrongBookApi } from '@/api/php-modules'
import { KNOWLEDGE_LEVELS, KNOWLEDGE_SUBJECT_OPTIONS, knowledgeSubjectTagType } from '@/utils/knowledge'
import {
  formatDate,
  questionTypeLabel,
  renderAnswer,
  renderQuestionContent,
  renderRichText,
} from '@/views/user/components/question-utils'
import ReviewOptions from '@/views/user/components/ReviewOptions.vue'

const router = useRouter()
const loading = ref(false)
const error = ref('')
const items = ref([])
const total = ref(0)
const pageSize = 10
const pagination = reactive({ page: 1 })
const filters = reactive({ subject: null, education_level: null })
const subjectOptions = computed(() => KNOWLEDGE_SUBJECT_OPTIONS)
const levelOptions = KNOWLEDGE_LEVELS

async function loadPage() {
  loading.value = true
  error.value = ''
  try {
    const result = await phpWrongBookApi.list({
      ...filters,
      page: pagination.page,
      page_size: pageSize,
    })
    const data = result.data || {}
    items.value = data.items || []
    total.value = Number(data.total) || 0
  }
  catch (err) {
    error.value = err.message || '错题加载失败'
  }
  finally {
    loading.value = false
  }
}

function search() {
  pagination.page = 1
  loadPage()
}

function handlePageChange(page) {
  pagination.page = page
  loadPage()
}

const addingAll = ref(false)
const removingId = ref(null)

async function addAllWrong() {
  addingAll.value = true
  try {
    const res = await phpWrongBookApi.addAll()
    window.$message?.success(res.message || '已加入')
    pagination.page = 1
    loadPage()
  }
  catch (err) { window.$message?.error(err.message || '操作失败') }
  finally { addingAll.value = false }
}

async function removeItem(item) {
  removingId.value = item.question_id
  try {
    await phpWrongBookApi.remove(item.question_id)
    window.$message?.success('已移出错题本')
    loadPage()
  }
  catch (err) { window.$message?.error(err.message || '移除失败') }
  finally { removingId.value = null }
}

onMounted(loadPage)
</script>

<style scoped>
.wrong-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.head-card {
  background: linear-gradient(140deg, rgba(239, 68, 68, 0.12), var(--n-color));
}
.head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.head-title {
  margin: 0;
  font-size: 22px;
}
.head-desc {
  margin: 8px 0 0;
  color: var(--app-text-3);
  font-size: 13px;
}
.filter-form {
  margin-top: 12px;
}
.wrong-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.wrong-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.wrong-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.question-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.question-content {
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.question-content :deep(img) {
  max-width: 100%;
  max-height: 360px;
  object-fit: contain;
}
.question-content :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
.review-row {
  padding: 10px 12px;
  margin-top: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow-wrap: anywhere;
}
.wrong-answer {
  border-color: rgba(208, 48, 80, 0.35);
  background: rgba(208, 48, 80, 0.04);
}
.review-row :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
}
.explanation-row {
  padding: 12px;
  margin-top: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  background: var(--n-color-embedded);
}
.review-label {
  font-weight: 600;
  margin-bottom: 6px;
}
.rich-text {
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.rich-text :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
}
.wrong-actions {
  margin-top: 12px;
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
  .wrong-page {
    padding: 0;
    gap: 12px;
  }
  .head-row {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .head-card :deep(.n-card__content) {
    padding: 16px;
  }
  .filter-form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .filter-form :deep(.n-form-item) {
    width: 100%;
    margin-right: 0;
  }
  .filter-form :deep(.n-form-item-label) {
    width: 100%;
    text-align: left;
  }
  .filter-form :deep(.n-form-item-blank) {
    width: 100%;
  }
  .filter-form :deep(.n-select) {
    width: 100% !important;
  }
  .filter-form :deep(.n-form-item:last-child) .n-button {
    width: 100%;
  }
  .wrong-card :deep(.n-card__content) {
    padding: 14px;
  }
  .wrong-head {
    align-items: flex-start;
  }
  .wrong-head-left {
    min-width: 0;
  }
  .wrong-head-left :deep(.n-button) {
    max-width: 100%;
    white-space: normal;
    text-align: left;
  }
  .wrong-actions .n-button {
    width: 100%;
  }
  .pagination-wrap :deep(.n-pagination) {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 6px;
  }
}
</style>
