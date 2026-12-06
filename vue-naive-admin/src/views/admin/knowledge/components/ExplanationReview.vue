<template>
  <div class="explanation-review">
    <n-card :bordered="false">
      <template #header>
        <div class="card-head">
          <span>真人讲解审核</span>
          <NSpace align="center">
            <n-select v-model:value="filters.status" :options="statusOptions" style="width: 140px" @update:value="reload" />
            <NButton secondary :loading="loading" @click="loadList">
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>
      <n-alert type="info" :show-icon="true" class="tip-alert">
        学生提交的讲解默认待审核，审核通过后才会在学生端公开展示。
      </n-alert>
      <n-data-table
        :columns="columns"
        :data="items"
        :loading="loading"
        :row-key="row => row.id"
        :pagination="false"
        :scroll-x="980"
      />
      <n-empty v-if="!loading && !items.length" description="当前筛选下没有讲解记录" class="empty-state" />
      <div v-if="total > pageSize" class="pagination-wrap">
        <n-pagination :page="pagination.page" :page-size="pageSize" :item-count="total" :page-slot="5" @update:page="handlePageChange" />
      </div>
    </n-card>

    <n-modal v-model:show="showModal" preset="card" title="审核真人讲解" style="width: min(760px, 94vw)">
      <div v-if="current" class="review-detail">
        <div class="detail-row">
          <span class="detail-label">知识点</span>
          <span>{{ current.knowledge_title || '-' }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">提交人</span>
          <span>{{ current.author_name }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">形式</span>
          <NTag size="small" :bordered="false">
            {{ knowledgeExplanationTypeLabel(current.media_type) }}
          </NTag>
        </div>
        <div class="detail-row">
          <span class="detail-label">提交时间</span>
          <span>{{ formatDate(current.created_at) }}</span>
        </div>
        <div v-if="current.content" class="detail-content" v-html="renderRichText(current.content)" />
        <div v-if="current.media_url" class="detail-media">
          <HybridVideoPlayer
            v-if="(current.media_type === 'video' || current.media_type === 'audio') && isPlayableMediaUrl(current.media_url)"
            :src="current.media_url"
            :kind="current.media_type === 'audio' ? 'audio' : 'video'"
            class="review-video"
          />
          <NButton v-else tag="a" :href="current.media_url" target="_blank" rel="noopener noreferrer" size="small" secondary type="primary">
            打开媒体链接
          </NButton>
        </div>
        <n-form label-placement="top" class="review-form">
          <n-form-item label="审核备注（退回时建议填写，将通知提交人）">
            <n-input v-model:value="reviewNote" type="textarea" :rows="3" maxlength="500" show-count placeholder="例如：讲解思路清晰，可展示；或需要补充哪部分内容" />
          </n-form-item>
        </n-form>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showModal = false">
            取消
          </NButton>
          <NButton type="error" :loading="saving" @click="submitReview('reject')">
            退回
          </NButton>
          <NButton type="success" :loading="saving" @click="submitReview('approve')">
            通过并公开
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </div>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { h, onMounted, reactive, ref } from 'vue'
import { phpAdminKnowledgeApi } from '@/api/php-modules'
import { knowledgeExplanationStatusLabel, knowledgeExplanationTypeLabel } from '@/utils/knowledge'
import { formatDate, plainTextSummary, renderRichText } from '@/views/user/components/question-utils'
import HybridVideoPlayer from '@/views/user/knowledge/components/HybridVideoPlayer.vue'

const loading = ref(false)
const saving = ref(false)
const items = ref([])
const total = ref(0)
const pageSize = 10
const pagination = reactive({ page: 1 })
const filters = reactive({ status: 'pending' })
const showModal = ref(false)
const current = ref(null)
const reviewNote = ref('')
const statusOptions = [
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已退回', value: 'rejected' },
  { label: '全部', value: 'all' },
]

const columns = [
  { title: 'ID', key: 'id', width: 70 },
  { title: '知识点', key: 'knowledge_title', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '提交人', key: 'author_name', width: 110, ellipsis: { tooltip: true } },
  {
    title: '形式',
    key: 'media_type',
    width: 100,
    render: row => h(NTag, { size: 'small', bordered: false }, { default: () => knowledgeExplanationTypeLabel(row.media_type) }),
  },
  {
    title: '内容摘要',
    key: 'content',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row) => {
      if (row.content)
        return plainTextSummary(row.content, 70)
      return row.media_url ? '（媒体链接讲解）' : '-'
    },
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => h(NTag, {
      size: 'small',
      type: row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'error' : 'warning',
    }, { default: () => knowledgeExplanationStatusLabel(row.status) }),
  },
  { title: '提交时间', key: 'created_at', width: 170, render: row => formatDate(row.created_at) },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, { size: 'small', type: row.status === 'pending' ? 'primary' : 'default', onClick: () => openReview(row) }, {
          default: () => row.status === 'pending' ? '审核' : '查看',
        }),
      ],
    }),
  },
]

async function loadList() {
  loading.value = true
  try {
    const result = await phpAdminKnowledgeApi.explanationList({
      ...filters,
      page: pagination.page,
      page_size: pageSize,
    })
    const data = result.data || {}
    items.value = data.items || []
    total.value = Number(data.total) || 0
  }
  catch (error) {
    window.$message?.error(error.message || '讲解列表加载失败')
  }
  finally {
    loading.value = false
  }
}

function reload() {
  pagination.page = 1
  loadList()
}

function handlePageChange(page) {
  pagination.page = page
  loadList()
}

function isInternalMediaUrl(value) {
  return /^\/api\.php\?action=knowledge_media&token=[a-f0-9]{32}(?:&format=hls)?$/.test(String(value || '').trim())
}

function isPlayableMediaUrl(value) {
  const url = String(value || '').trim()
  return isInternalMediaUrl(url)
    || /\.m3u8(?:[?#]|$)/i.test(url)
    || /[?&](?:format|type)=hls(?:&|$)/i.test(url)
    || /\.(?:mp4|webm|ogv|mov|m4v|mp3|m4a|aac|wav|ogg|flac|opus)(?:[?#]|$)/i.test(url)
}

function openReview(row) {
  current.value = row
  reviewNote.value = row.review_note || ''
  showModal.value = true
}

async function submitReview(decision) {
  if (!current.value)
    return
  saving.value = true
  try {
    const result = await phpAdminKnowledgeApi.reviewExplanation({
      id: current.value.id,
      decision,
      review_note: reviewNote.value,
    })
    window.$message?.success(result.message || '审核完成')
    showModal.value = false
    await loadList()
  }
  catch (error) {
    window.$message?.error(error.message || '审核失败')
  }
  finally {
    saving.value = false
  }
}

onMounted(loadList)
</script>

<style scoped>
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.tip-alert {
  margin-bottom: 14px;
}
.empty-state {
  padding: 50px 0;
}
.pagination-wrap {
  display: flex;
  justify-content: center;
  padding-top: 16px;
}
.review-detail {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.detail-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
}
.detail-label {
  width: 72px;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}
.detail-content {
  margin-top: 6px;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  line-height: 1.8;
  max-height: 280px;
  overflow-y: auto;
  overflow-wrap: anywhere;
}
.detail-content :deep(img) {
  max-width: 100%;
  max-height: 240px;
  object-fit: contain;
}
.detail-media {
  margin-top: 4px;
}
.review-video {
  width: 100%;
  max-width: 560px;
  max-height: 320px;
  border-radius: 6px;
  background: #000;
}
.review-form {
  margin-top: 10px;
}
</style>
