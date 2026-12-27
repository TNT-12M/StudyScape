<template>
  <n-modal
    :show="show"
    preset="card"
    :title="reviewTitle"
    style="width: min(760px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <template v-if="detailRow">
      <div class="detail-head">
        <NTag :type="statusTagType(detailRow.status)" size="small">
          {{ statusLabel(detailRow.status) }}
        </NTag>
        <NTag size="small" :bordered="false">
          {{ detailType === 'posts' ? '帖子' : '回复' }}
        </NTag>
        <NTag
          v-if="detailType === 'posts' && (detailRow.board_name || detailRow.board)"
          size="small"
          :bordered="false"
        >
          板块：{{ detailRow.board_name || detailRow.board }}
        </NTag>
        <span class="detail-meta">作者：{{ authorName(detailRow) }}（ID {{ detailRow.user_id }}）</span>
        <span class="detail-meta">{{ detailRow.created_at || '' }}</span>
      </div>
      <div v-if="detailType === 'posts' && detailRow.title" class="detail-title">
        {{ detailRow.title }}
      </div>

      <div class="detail-body">
        <div v-if="detailType === 'comments'" class="field-row">
          <span class="field-label">所属帖子</span>
          <div class="field-text">
            {{ detailRow.post_title || (detailRow.post_id ? `#${detailRow.post_id}` : '-') }}
          </div>
        </div>
        <div class="field-row">
          <span class="field-label">完整内容</span>
          <div class="field-text">
            {{ detailRow.content || '（无内容）' }}
          </div>
        </div>
        <div v-if="detailTags.length" class="field-row">
          <span class="field-label">标签</span>
          <div class="field-text">
            <n-space :size="6">
              <NTag v-for="tag in detailTags" :key="tag" size="small" :bordered="false">
                {{ tag }}
              </NTag>
            </n-space>
          </div>
        </div>
        <div v-if="detailImages.length" class="field-row">
          <span class="field-label">图片</span>
          <div class="field-text image-grid">
            <n-image
              v-for="t in detailImages"
              :key="t"
              :src="communityApi.imageUrl(t)"
              width="120"
              object-fit="cover"
              class="detail-image"
            />
          </div>
        </div>
        <div class="field-row">
          <span class="field-label">互动数据</span>
          <div class="field-text">
            点赞 {{ detailRow.like_count || 0 }}
            <template v-if="detailType === 'posts'">
              · 回复 {{ detailRow.comment_count || 0 }} · 浏览 {{ detailRow.view_count || 0 }}
            </template>
          </div>
        </div>
        <div v-if="detailRow.review_note" class="field-row">
          <span class="field-label">上次备注</span>
          <div class="field-text">
            {{ detailRow.review_note }}
          </div>
        </div>
        <div v-if="canManagePostFlags" class="field-row">
          <span class="field-label">运营</span>
          <div class="field-text flag-row">
            <span class="flag-item">
              置顶
              <n-switch
                :value="!!detailRow.is_pinned"
                :loading="flagSaving"
                @update:value="value => togglePostFlag('is_pinned', value)"
              />
            </span>
            <span class="flag-item">
              精选
              <n-switch
                :value="!!detailRow.is_featured"
                :loading="flagSaving"
                @update:value="value => togglePostFlag('is_featured', value)"
              />
            </span>
          </div>
        </div>
      </div>

      <div class="review-block">
        <div class="field-label">
          审核备注
        </div>
        <n-input
          v-model:value="reviewNote"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-count
          placeholder="通过可留空；驳回必须填写原因"
        />
      </div>
    </template>
    <template #footer>
      <n-space justify="end">
        <NButton @click="close">
          关闭
        </NButton>
        <template v-if="detailRow">
          <NButton v-if="detailRow.status !== 'hidden'" :loading="reviewing" @click="reviewContent('hidden')">
            隐藏
          </NButton>
          <NButton v-if="detailRow.status !== 'rejected'" type="error" :loading="reviewing" @click="reviewContent('rejected')">
            驳回
          </NButton>
          <NButton v-if="detailRow.status !== 'approved'" type="primary" :loading="reviewing" @click="reviewContent('approved')">
            通过
          </NButton>
        </template>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup>
import { NButton, NTag } from 'naive-ui'
import { computed, ref } from 'vue'
import { communityApi } from '@/api/community'
import { authorName, statusLabel, statusTagType } from '../meta'

defineProps({ show: Boolean })
const emit = defineEmits(['update:show', 'done'])

const detailRow = ref(null)
const detailType = ref('posts')
const reviewNote = ref('')
const reviewing = ref(false)
const flagSaving = ref(false)

const reviewTitle = computed(() => {
  const row = detailRow.value
  if (!row)
    return '审核详情'
  return `${detailType.value === 'posts' ? '帖子' : '回复'}审核 #${row.id}`
})

const detailTags = computed(() => {
  const tags = detailRow.value?.tags
  if (!Array.isArray(tags))
    return []
  return tags
    .map(tag => (tag && typeof tag === 'object' ? (tag.name || tag.label || String(tag.id ?? '')) : String(tag)))
    .filter(Boolean)
})

const detailImages = computed(() => {
  const images = detailRow.value?.images
  return Array.isArray(images) ? images.filter(Boolean) : []
})

const canManagePostFlags = computed(() => detailType.value === 'posts' && detailRow.value?.status === 'approved')

function open(row, type = 'posts') {
  detailRow.value = row
  detailType.value = type
  reviewNote.value = ''
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function reviewContent(status) {
  const row = detailRow.value
  if (!row)
    return
  if (status === 'rejected' && !reviewNote.value.trim()) {
    $message.warning('驳回时必须填写审核备注')
    return
  }
  reviewing.value = true
  try {
    await communityApi.adminReview({
      type: detailType.value === 'posts' ? 'post' : 'comment',
      id: row.id,
      status,
      note: reviewNote.value.trim(),
    })
    $message.success({ approved: '已通过审核', rejected: '已驳回', hidden: '已隐藏' }[status] || '已处理')
    close()
    emit('done')
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    reviewing.value = false
  }
}

async function togglePostFlag(field, value) {
  const row = detailRow.value
  if (!row)
    return
  const payload = {
    id: row.id,
    is_pinned: field === 'is_pinned' ? !!value : !!row.is_pinned,
    is_featured: field === 'is_featured' ? !!value : !!row.is_featured,
  }
  flagSaving.value = true
  try {
    await communityApi.adminPostSet(payload)
    row.is_pinned = payload.is_pinned
    row.is_featured = payload.is_featured
    $message.success('置顶 / 精选状态已更新')
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    flagSaving.value = false
  }
}

defineExpose({ open })
</script>

<style scoped>
.detail-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-meta {
  font-size: 12px;
  color: var(--app-text-3);
}

.detail-title {
  margin: 10px 0 4px;
  font-size: 15px;
  font-weight: 600;
  word-break: break-word;
}

.detail-body {
  margin-top: 12px;
  border-top: 1px solid var(--n-divider-color);
  padding-top: 12px;
}

.field-row {
  display: flex;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--n-divider-color);
}

.field-row:last-child {
  border-bottom: none;
}

.field-label {
  flex: none;
  width: 64px;
  font-size: 13px;
  color: var(--app-text-3);
}

.field-text {
  flex: 1;
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.65;
}

.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-image {
  border-radius: 6px;
  overflow: hidden;
}

.flag-row {
  display: flex;
  gap: 24px;
}

.flag-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.review-block {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
