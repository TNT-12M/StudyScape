<template>
  <AppPage>
    <n-spin :show="loading">
      <n-space v-if="post" vertical size="large">
        <n-card :bordered="false">
          <template #header>
            <n-space align="center" size="small">
              <n-button size="tiny" quaternary @click="router.back()">
                ← 返回
              </n-button>
              <n-tag size="tiny" type="info">
                {{ post.board_name }}
              </n-tag>
              <n-tag v-if="post.is_pinned" size="tiny" type="error">
                置顶
              </n-tag>
              <n-tag v-if="post.is_featured" size="tiny" type="warning">
                精选
              </n-tag>
              <n-tag v-if="post.is_mine && post.status !== 'approved'" size="tiny" :type="post.status === 'pending' ? 'info' : 'error'">
                {{ post.status_label }}
              </n-tag>
            </n-space>
          </template>

          <h1 class="detail-title">
            {{ post.title }}
          </h1>
          <n-space align="center" size="small" style="margin-bottom:14px">
            <RouterLink
              class="author-avatar"
              :to="{ name: 'AppCommunityUser', params: { id: post.author.id } }"
              :aria-label="`查看 ${post.author.name || '用户'} 的主页`"
            >
              <n-avatar round :size="30" :src="post.author.avatar">
                {{ (post.author.name || 'U').slice(0, 1) }}
              </n-avatar>
            </RouterLink>
            <strong class="author-name">
              <RouterLink :to="{ name: 'AppCommunityUser', params: { id: post.author.id } }">
                {{ post.author.name }}
              </RouterLink>
            </strong>
            <span class="muted">{{ post.created_at }}</span>
          </n-space>
          <div class="detail-content">
            {{ post.content }}
          </div>
          <div v-if="post.images.length" class="post-images">
            <n-image
              v-for="(src, i) in post.images" :key="i"
              :src="src" width="180" object-fit="cover" lazy
            />
          </div>
          <n-space v-if="post.tags.length" size="small" style="margin-top:10px">
            <n-tag v-for="tag in post.tags" :key="tag" size="tiny" type="success">
              #{{ tag }}
            </n-tag>
          </n-space>
          <n-alert v-if="post.review_note" type="warning" :show-icon="false" style="margin-top:12px">
            审核备注：{{ post.review_note }}
          </n-alert>

          <n-divider />
          <n-space justify="space-between" align="center">
            <n-space size="large">
              <n-button text :type="post.liked ? 'error' : 'default'" @click="likePost">
                {{ post.liked ? '❤️' : '🤍' }} {{ post.like_count }}
              </n-button>
              <span class="muted">💬 {{ post.comment_count }} · 👁 {{ post.view_count }}</span>
            </n-space>
            <n-space>
              <n-button size="small" @click="openReport('post', post.id)">
                举报
              </n-button>
              <n-button v-if="post.is_mine || canModerate" size="small" type="error" ghost @click="deletePost">
                删除
              </n-button>
            </n-space>
          </n-space>
        </n-card>

        <n-card :bordered="false">
          <template #header>
            <span>全部回复（{{ comments.length }}）</span>
          </template>

          <n-empty v-if="!comments.length" description="还没有回复，来说两句" style="padding:24px 0" />
          <n-list v-else>
            <n-list-item v-for="c in comments" :key="c.id">
              <n-thing>
                <template #header>
                  <n-space align="center" size="small">
                    <n-avatar round :size="24" :src="c.author.avatar">
                      {{ (c.author.name || 'U').slice(0, 1) }}
                    </n-avatar>
                    <strong>{{ c.author.name }}</strong>
                    <n-tag v-if="c.status !== 'approved'" size="tiny" type="info">
                      审核中
                    </n-tag>
                    <span class="muted">{{ c.created_at }}</span>
                  </n-space>
                </template>
                <div class="comment-content">
                  <span v-if="c.reply_to" class="reply-to">回复 @{{ c.reply_to }}：</span>{{ c.content }}
                </div>
                <div v-if="c.images.length" class="post-images">
                  <n-image v-for="(src, i) in c.images" :key="i" :src="src" width="90" object-fit="cover" lazy />
                </div>
                <template #action>
                  <n-space size="small">
                    <n-button text size="tiny" :type="c.liked ? 'error' : 'default'" @click="likeComment(c)">
                      {{ c.liked ? '❤️' : '🤍' }} {{ c.like_count }}
                    </n-button>
                    <n-button text size="tiny" @click="setReply(c)">
                      回复
                    </n-button>
                    <n-button v-if="c.is_mine || canModerate" text size="tiny" type="error" @click="deleteComment(c)">
                      删除
                    </n-button>
                    <n-button text size="tiny" @click="openReport('comment', c.id)">
                      举报
                    </n-button>
                  </n-space>
                </template>
              </n-thing>
            </n-list-item>
          </n-list>

          <n-divider />
          <div v-if="mutedUntil" class="muted">
            你已被禁言至 {{ mutedUntil }}，暂时不能回复。
          </div>
          <n-space v-else vertical>
            <div class="comment-form-title">
              {{ commentForm.parent_id ? `回复 @${commentForm.replyToName}` : '发表回复' }}
              <n-button v-if="commentForm.parent_id" text size="tiny" @click="commentForm.parent_id = 0; commentForm.replyToName = ''">
                取消回复
              </n-button>
            </div>
            <n-input
              v-model:value="commentForm.content"
              type="textarea" :rows="3" maxlength="1000" show-count
              :placeholder="commentForm.parent_id ? '回复内容会先经过审核' : '友善交流，内容会先经过审核'"
            />
            <n-space align="center">
              <n-button size="small" :loading="commentForm.uploading" :disabled="commentForm.images.length >= 1" @click="pickCommentImage">
                添加图片
              </n-button>
              <input ref="commentFileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onCommentImage">
              <n-image v-if="commentForm.images.length" :src="commentForm.images[0].url" width="80" />
              <n-button type="primary" size="small" :loading="commentForm.saving" @click="submitComment">
                提交回复
              </n-button>
            </n-space>
          </n-space>
        </n-card>
      </n-space>
      <n-empty v-else-if="!loading" description="帖子不存在或未通过审核" style="padding:80px 0" />
    </n-spin>

    <n-modal v-model:show="report.show" preset="card" title="举报内容" style="width:min(480px,94vw)">
      <n-form label-placement="top">
        <n-form-item label="原因">
          <n-select v-model:value="report.reason" :options="reportReasons" />
        </n-form-item>
        <n-form-item label="补充说明">
          <n-input v-model:value="report.detail" type="textarea" :rows="3" maxlength="500" show-count placeholder="可选，说明具体问题" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button @click="report.show = false">
            取消
          </n-button>
          <n-button type="primary" :loading="report.saving" @click="submitReport">
            提交举报
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { communityApi } from '@/api/community'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const post = ref(null)
const comments = ref([])
const mutedUntil = ref('')
const canModerate = ref(false)
const commentFileInput = ref(null)

const commentForm = reactive({
  content: '',
  images: [],
  parent_id: 0,
  replyToName: '',
  saving: false,
  uploading: false,
})
const report = reactive({ show: false, targetType: 'post', targetId: 0, reason: 'spam', detail: '', saving: false })
const reportReasons = [
  { label: '广告 / 刷屏', value: 'spam' },
  { label: '辱骂 / 人身攻击', value: 'abuse' },
  { label: '色情低俗', value: 'porn' },
  { label: '违法 / 危险内容', value: 'illegal' },
  { label: '其他', value: 'other' },
]

async function load() {
  loading.value = true
  try {
    const res = await communityApi.detail(route.params.id)
    post.value = res.data?.post || null
    comments.value = res.data?.comments || []
    mutedUntil.value = res.data?.muted_until || ''
    canModerate.value = Boolean(res.data?.can_moderate)
  }
  catch (e) {
    post.value = null
    $message.error(e.message || '帖子加载失败')
  }
  finally { loading.value = false }
}

async function likePost() {
  try {
    const res = await communityApi.like({ target_type: 'post', target_id: post.value.id })
    post.value.liked = Boolean(res.data?.liked)
    post.value.like_count = Number(res.data?.like_count || 0)
  }
  catch (e) { $message.error(e.message || '操作失败') }
}

async function likeComment(comment) {
  try {
    const res = await communityApi.like({ target_type: 'comment', target_id: comment.id })
    comment.liked = Boolean(res.data?.liked)
    comment.like_count = Number(res.data?.like_count || 0)
  }
  catch (e) { $message.error(e.message || '操作失败') }
}

function setReply(comment) {
  commentForm.parent_id = comment.id
  commentForm.replyToName = comment.author.name
  document.querySelector('.comment-form-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function pickCommentImage() {
  commentFileInput.value?.click()
}
async function onCommentImage(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return
  if (file.size > 3 * 1024 * 1024)
    return $message.warning('图片不能超过 3MB')
  commentForm.uploading = true
  try {
    const res = await communityApi.uploadImage(file)
    commentForm.images = [{ token: res.data?.token, url: res.data?.url }]
  }
  catch (e) { $message.error(e.message || '图片上传失败') }
  finally { commentForm.uploading = false }
}

async function submitComment() {
  if (!commentForm.content.trim())
    return $message.warning('回复内容不能为空')
  commentForm.saving = true
  try {
    const res = await communityApi.createComment({
      post_id: post.value.id,
      parent_id: commentForm.parent_id,
      content: commentForm.content.trim(),
      image_tokens: commentForm.images.map(i => i.token),
    })
    $message.success(res.message || '已提交')
    commentForm.content = ''
    commentForm.images = []
    commentForm.parent_id = 0
    commentForm.replyToName = ''
    await load()
  }
  catch (e) { $message.error(e.message || '回复失败') }
  finally { commentForm.saving = false }
}

function deletePost() {
  $dialog.warning({
    title: '删除帖子',
    content: '确认删除这篇帖子？删除后不可恢复。',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await communityApi.deletePost(post.value.id)
        $message.success('已删除')
        router.back()
      }
      catch (e) { $message.error(e.message || '删除失败') }
    },
  })
}

function deleteComment(comment) {
  $dialog.warning({
    title: '删除回复',
    content: '确认删除这条回复？',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await communityApi.deleteComment(comment.id)
        $message.success('已删除')
        await load()
      }
      catch (e) { $message.error(e.message || '删除失败') }
    },
  })
}

function openReport(type, id) {
  Object.assign(report, { show: true, targetType: type, targetId: id, reason: 'spam', detail: '', saving: false })
}

async function submitReport() {
  report.saving = true
  try {
    const res = await communityApi.report({ target_type: report.targetType, target_id: report.targetId, reason: report.reason, detail: report.detail.trim() })
    $message.success(res.message || '举报已提交')
    report.show = false
  }
  catch (e) { $message.error(e.message || '举报失败') }
  finally { report.saving = false }
}

onMounted(load)
</script>

<style scoped>
.detail-title {
  margin: 0 0 10px;
  font-size: 24px;
}
.author-avatar {
  display: inline-flex;
  border-radius: 50%;
}
.author-name a {
  color: inherit;
  text-decoration: none;
}
.author-name a:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.detail-content {
  line-height: 1.95;
  font-size: 15px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.post-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.comment-content {
  white-space: pre-wrap;
  line-height: 1.8;
  margin-top: 4px;
  overflow-wrap: anywhere;
}
.reply-to {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.comment-form-title {
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
</style>
