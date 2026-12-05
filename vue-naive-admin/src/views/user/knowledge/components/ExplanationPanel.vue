<template>
  <n-card :bordered="false" class="explanation-panel">
    <template #header>
      <div class="panel-head">
        <span>真人讲解</span>
        <n-tag size="small" :bordered="false">
          {{ items.length }} 条展示中
        </n-tag>
      </div>
    </template>

    <n-alert type="info" :show-icon="true" class="panel-alert">
      真人讲解由同学提交，须经管理员审核通过后才会公开展示。
    </n-alert>

    <n-spin :show="loading">
      <div v-if="items.length" class="explanation-list">
        <n-card v-for="item in items" :key="item.id" size="small" class="explanation-item">
          <div class="explanation-head">
            <span class="author">{{ item.author_name }}<span v-if="item.is_mine" class="mine">（我）</span></span>
            <n-space size="small" align="center">
              <n-tag size="small" :bordered="false">
                {{ knowledgeExplanationTypeLabel(item.media_type) }}
              </n-tag>
              <span class="date">{{ formatDate(item.created_at) }}</span>
            </n-space>
          </div>
          <div v-if="item.content" class="explanation-content" v-html="renderRichText(item.content)" />
          <div v-if="item.media_url" class="explanation-media">
            <video
              v-if="item.media_type === 'video' && isInternalMediaUrl(item.media_url)"
              controls
              preload="metadata"
              class="explanation-video"
              :src="item.media_url"
            />
            <n-button v-else tag="a" :href="item.media_url" target="_blank" rel="noopener noreferrer" size="small" secondary type="primary">
              打开{{ knowledgeExplanationTypeLabel(item.media_type) }}
            </n-button>
          </div>
        </n-card>
      </div>
      <n-empty v-else description="还没有通过审核的真人讲解，欢迎你来分享" />
    </n-spin>

    <n-divider />

    <n-collapse>
      <n-collapse-item title="我也来讲一讲（提交后需审核）" name="submit">
        <n-form label-placement="top" class="explanation-form">
          <n-form-item label="讲解形式">
            <n-select v-model:value="form.media_type" :options="typeOptions" />
          </n-form-item>
          <n-form-item :label="form.media_type === 'text' ? '讲解内容' : '讲解说明（可选）'">
            <n-input
              v-model:value="form.content"
              type="textarea"
              :rows="5"
              maxlength="3000"
              show-count
              :placeholder="form.media_type === 'text' ? '分享你的理解、思路或易错提醒' : '可以补充讲解要点或适用场景'"
            />
          </n-form-item>
          <n-form-item v-if="form.media_type !== 'text'" label="媒体链接" required>
            <n-space vertical style="width: 100%">
              <n-space v-if="form.media_type === 'video'" align="center" :size="8">
                <n-upload :show-file-list="false" accept="video/mp4,.mp4" :custom-request="uploadVideo">
                  <n-button size="small" :loading="uploadingVideo">
                    上传 MP4
                  </n-button>
                </n-upload>
                <span class="upload-hint">支持 MP4，上传后可在站内直接播放</span>
              </n-space>
              <template v-if="form.media_type === 'video' && isInternalMediaUrl(form.media_url)">
                <n-space align="center" :size="8">
                  <n-tag size="small" type="success" :bordered="false">
                    MP4 已上传，可在站内预览
                  </n-tag>
                  <n-button size="tiny" quaternary @click="form.media_url = ''">
                    移除视频
                  </n-button>
                </n-space>
                <video
                  controls
                  preload="metadata"
                  class="upload-preview"
                  :src="form.media_url"
                />
              </template>
              <n-input v-else v-model:value="form.media_url" :placeholder="form.media_type === 'video' ? '也可以粘贴外部视频链接' : 'https:// 开头的音频链接'" />
            </n-space>
          </n-form-item>
          <n-space justify="end">
            <n-button type="primary" :loading="submitting" @click="submit">
              提交讲解
            </n-button>
          </n-space>
        </n-form>
      </n-collapse-item>

      <n-collapse-item v-if="myItems.length" title="我的提交记录" name="mine">
        <div class="my-list">
          <div v-for="item in myItems" :key="item.id" class="my-item">
            <div class="my-head">
              <span class="my-title">{{ item.knowledge_title || '知识点' }}</span>
              <n-tag size="small" :type="statusType(item.status)">
                {{ knowledgeExplanationStatusLabel(item.status) }}
              </n-tag>
            </div>
            <div class="date">
              提交于 {{ formatDate(item.created_at) }}
            </div>
            <video
              v-if="item.media_type === 'video' && isInternalMediaUrl(item.media_url)"
              controls
              preload="metadata"
              class="my-video"
              :src="item.media_url"
            />
            <div v-if="item.review_note" class="review-note">
              审核备注：{{ item.review_note }}
            </div>
          </div>
        </div>
      </n-collapse-item>
    </n-collapse>
  </n-card>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { phpKnowledgeApi } from '@/api/php-modules'
import {
  KNOWLEDGE_EXPLANATION_TYPES,
  knowledgeExplanationStatusLabel,
  knowledgeExplanationTypeLabel,
} from '@/utils/knowledge'
import { formatDate, renderRichText } from '@/views/user/components/question-utils'

const props = defineProps({
  knowledgeId: { type: Number, required: true },
  items: { type: Array, default: () => [] },
  myItems: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
})
const emit = defineEmits(['refresh'])

const submitting = ref(false)
const uploadingVideo = ref(false)
const typeOptions = KNOWLEDGE_EXPLANATION_TYPES
const form = reactive({ media_type: 'text', content: '', media_url: '' })

watch(() => form.media_type, () => {
  form.media_url = ''
})

function statusType(status) {
  return { pending: 'warning', approved: 'success', rejected: 'error' }[status] || 'default'
}

function isInternalMediaUrl(value) {
  return /^\/api\.php\?action=knowledge_media&token=[a-f0-9]{32}$/.test(String(value || '').trim())
}

async function uploadVideo(options = {}) {
  const raw = options?.file?.file
  if (!raw)
    return
  if (raw.size > 50 * 1024 * 1024) {
    window.$message?.warning('MP4 文件不能超过 50MB')
    options.onError?.(new Error('文件过大'))
    return
  }
  uploadingVideo.value = true
  try {
    const result = await phpKnowledgeApi.uploadMedia(raw, 'explanation')
    form.media_url = result.data?.url || ''
    window.$message?.success('MP4 已上传，提交讲解后等待审核')
    options.onFinish?.()
  }
  catch (error) {
    window.$message?.error(error.message || 'MP4 上传失败')
    options.onError?.(error)
  }
  finally {
    uploadingVideo.value = false
  }
}

async function submit() {
  const content = form.content.trim()
  const mediaUrl = form.media_url.trim()
  if (form.media_type === 'text' && !content) {
    window.$message?.warning('请输入讲解内容')
    return
  }
  if (form.media_type !== 'text' && !mediaUrl) {
    window.$message?.warning('请上传 MP4 或填写视频/音频链接')
    return
  }
  if (mediaUrl && !isInternalMediaUrl(mediaUrl) && !/^https?:\/\//i.test(mediaUrl)) {
    window.$message?.warning('媒体链接必须以 http:// 或 https:// 开头')
    return
  }
  submitting.value = true
  try {
    const result = await phpKnowledgeApi.submitExplanation({
      knowledge_id: props.knowledgeId,
      media_type: form.media_type,
      content,
      media_url: mediaUrl,
    })
    window.$message?.success(result.message || '已提交，等待管理员审核')
    form.content = ''
    form.media_url = ''
    emit('refresh')
  }
  catch (error) {
    window.$message?.error(error.message || '提交讲解失败')
  }
  finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.panel-alert {
  margin-bottom: 14px;
}
.explanation-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.explanation-item {
  background: var(--n-color-embedded);
}
.explanation-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.author {
  font-weight: 600;
}
.mine {
  color: var(--n-text-color-3);
  font-size: 12px;
}
.date {
  color: var(--n-text-color-3);
  font-size: 12px;
}
.explanation-content {
  margin-top: 10px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.explanation-content :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
}
.explanation-media {
  margin-top: 10px;
}
.explanation-video {
  width: 100%;
  max-width: 560px;
  max-height: 360px;
  border-radius: 6px;
  background: #000;
}
.upload-preview {
  width: 100%;
  max-width: 560px;
  max-height: 320px;
  border-radius: 6px;
  background: #000;
}
.my-video {
  width: 100%;
  max-width: 480px;
  max-height: 280px;
  margin-top: 8px;
  border-radius: 6px;
  background: #000;
}
.upload-hint {
  color: var(--n-text-color-3);
  font-size: 12px;
}
.explanation-form {
  max-width: 760px;
}
.my-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.my-item {
  padding: 10px 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
}
.my-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.my-title {
  font-weight: 600;
}
.review-note {
  margin-top: 6px;
  color: var(--n-text-color-3);
  font-size: 13px;
  overflow-wrap: anywhere;
}
</style>
