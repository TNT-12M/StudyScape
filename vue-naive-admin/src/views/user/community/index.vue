<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card :bordered="false">
        <template #header>
          <n-space align="center" size="small">
            <span class="page-title">问答社区</span>
            <n-tag size="small" type="info">
              先审后发
            </n-tag>
            <n-tag v-if="canModerate" size="small" type="warning">
              管理员
            </n-tag>
          </n-space>
        </template>
        <template #header-extra>
          <n-space>
            <n-badge :value="pmUnread" :max="99" :show="pmUnread > 0">
              <n-button size="small" @click="openMessages">
                ✉️ 私信
              </n-button>
            </n-badge>
            <n-button size="small" @click="openMine">
              我的内容
            </n-button>
            <n-button size="small" type="primary" @click="openCreate">
              发帖
            </n-button>
          </n-space>
        </template>

        <n-alert v-if="mutedUntil" type="warning" :show-icon="false" style="margin-bottom:12px">
          你已被禁言至 {{ mutedUntil }}，暂时不能发帖或回复。
        </n-alert>
        <n-collapse>
          <n-collapse-item title="社区规范" name="guide">
            <ul class="guide-list">
              <li v-for="(line, i) in guidelines" :key="i">
                {{ line }}
              </li>
            </ul>
          </n-collapse-item>
        </n-collapse>

        <n-space wrap align="center" class="community-filters" style="margin-top:14px">
          <n-radio-group v-model:value="board" size="small" @update:value="search">
            <n-radio-button value="">
              全部
            </n-radio-button>
            <n-radio-button v-for="b in boards" :key="b.key" :value="b.key">
              {{ b.icon }} {{ b.name }}
            </n-radio-button>
          </n-radio-group>
          <n-radio-group v-model:value="sort" size="small" @update:value="search">
            <n-radio-button value="latest">
              最新
            </n-radio-button>
            <n-radio-button value="hot">
              热门
            </n-radio-button>
            <n-radio-button value="following">
              关注
            </n-radio-button>
          </n-radio-group>
          <n-input v-model:value="keyword" clearable placeholder="搜索标题或正文" style="width:240px" @keyup.enter="search" />
          <n-button size="small" @click="search">
            搜索
          </n-button>
        </n-space>
      </n-card>

      <n-spin :show="loading">
        <n-space vertical size="medium">
          <n-card v-for="post in posts" :key="post.id" size="small" hoverable class="post-card">
            <div class="post-head">
              <RouterLink
                class="author-avatar"
                :to="{ name: 'AppCommunityUser', params: { id: post.author.id } }"
                :aria-label="`查看 ${post.author.name || '用户'} 的主页`"
              >
                <n-avatar round :size="34" :src="post.author.avatar">
                  {{ (post.author.name || 'U').slice(0, 1) }}
                </n-avatar>
              </RouterLink>
              <div class="post-author">
                <strong class="author-link">
                  <RouterLink :to="{ name: 'AppCommunityUser', params: { id: post.author.id } }">
                    {{ post.author.name }}
                  </RouterLink>
                </strong>
                <span class="muted">{{ post.created_at }} · {{ post.board_name }}</span>
              </div>
              <n-space size="small">
                <n-tag v-if="post.is_pinned" size="tiny" type="error">
                  置顶
                </n-tag>
                <n-tag v-if="post.is_featured" size="tiny" type="warning">
                  精选
                </n-tag>
                <n-tag
                  v-if="post.is_mine && post.status !== 'approved'"
                  size="tiny" :type="post.status === 'pending' ? 'info' : 'error'"
                >
                  {{ post.status_label }}
                </n-tag>
              </n-space>
            </div>

            <h3 class="post-title">
              <RouterLink :to="{ name: 'AppCommunityDetail', params: { id: post.id } }">
                {{ post.title }}
              </RouterLink>
            </h3>
            <RouterLink class="post-content" :to="{ name: 'AppCommunityDetail', params: { id: post.id } }">
              {{ post.content }}
            </RouterLink>
            <div v-if="post.images.length" class="post-images">
              <n-image
                v-for="(src, i) in post.images" :key="i"
                :src="src" width="120" height="90"
                object-fit="cover" lazy
              />
            </div>
            <n-space v-if="post.tags.length" size="small" style="margin-top:8px">
              <n-tag v-for="tag in post.tags" :key="tag" size="tiny" type="success">
                #{{ tag }}
              </n-tag>
            </n-space>

            <div class="post-footer">
              <n-space size="large" align="center">
                <n-button text :type="post.liked ? 'error' : 'default'" @click="toggleLike(post)">
                  {{ post.liked ? '❤️' : '🤍' }} {{ post.like_count }}
                </n-button>
                <n-button text @click="openDetail(post)">
                  💬 {{ post.comment_count }}
                </n-button>
                <span class="muted">👁 {{ post.view_count }}</span>
              </n-space>
              <n-button size="tiny" @click="openDetail(post)">
                查看详情
              </n-button>
            </div>
          </n-card>
          <n-empty v-if="!loading && !posts.length" description="还没有帖子，来发第一帖吧" style="padding:60px 0" />
        </n-space>
      </n-spin>

      <n-pagination
        v-if="total > pageSize"
        v-model:page="page" style="justify-content:center"
        :item-count="total" :page-size="pageSize" @update:page="load"
      />
    </n-space>

    <!-- 发帖 -->
    <n-modal v-model:show="create.show" preset="card" title="发布帖子" style="width:min(680px,94vw)" :mask-closable="false">
      <n-form label-placement="top">
        <n-grid :cols="2" :x-gap="12">
          <n-form-item-gi label="板块">
            <n-select v-model:value="create.form.board" :options="boardOptions" />
          </n-form-item-gi>
          <n-form-item-gi label="标签">
            <n-dynamic-tags v-model:value="create.form.tags" :max="5" />
          </n-form-item-gi>
        </n-grid>
        <n-form-item label="标题">
          <n-input v-model:value="create.form.title" maxlength="80" show-count placeholder="一句话说清问题或主题" />
        </n-form-item>
        <n-form-item label="正文">
          <n-input v-model:value="create.form.content" type="textarea" :rows="8" maxlength="5000" show-count placeholder="纯文本即可，支持换行；图片请单独上传" />
        </n-form-item>
        <n-form-item label="图片（最多 4 张）">
          <n-space vertical style="width:100%">
            <n-space>
              <n-button size="small" :loading="create.uploading" :disabled="create.form.images.length >= 4" @click="pickImage">
                添加图片
              </n-button>
              <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onImageChange">
              <span class="muted">JPG / PNG / WEBP，≤3MB</span>
            </n-space>
            <n-space>
              <div v-for="(img, i) in create.form.images" :key="img.token" class="upload-preview">
                <n-image :src="img.url" width="96" height="72" object-fit="cover" />
                <n-button size="tiny" type="error" ghost @click="create.form.images.splice(i, 1)">
                  移除
                </n-button>
              </div>
            </n-space>
          </n-space>
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button @click="create.show = false">
            取消
          </n-button>
          <n-button type="primary" :loading="create.saving" @click="submitPost">
            发布
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 我的内容 -->
    <n-drawer v-model:show="mine.show" :width="isMobile ? '92%' : 560">
      <n-drawer-content title="我的内容" closable>
        <n-spin :show="mine.loading">
          <n-tabs type="line">
            <n-tab-pane name="posts" :tab="`我的帖子 (${mine.posts.length})`">
              <n-list v-if="mine.posts.length">
                <n-list-item v-for="p in mine.posts" :key="p.id">
                  <n-thing :title="p.title" :description="`${p.board} · ${p.created_at}`">
                    <template #header-extra>
                      <n-tag size="tiny" :type="statusType(p.status)">
                        {{ statusLabel(p.status) }}
                      </n-tag>
                    </template>
                    <span v-if="p.review_note" class="muted">备注：{{ p.review_note }}</span>
                  </n-thing>
                  <template #suffix>
                    <n-button size="tiny" @click="openDetailById(p.id)">
                      查看
                    </n-button>
                  </template>
                </n-list-item>
              </n-list>
              <n-empty v-else description="还没有帖子" />
            </n-tab-pane>
            <n-tab-pane name="comments" :tab="`我的回复 (${mine.comments.length})`">
              <n-list v-if="mine.comments.length">
                <n-list-item v-for="c in mine.comments" :key="c.id">
                  <n-thing :title="c.post_title || `帖子 #${c.post_id}`" :description="`${c.created_at} · ${statusLabel(c.status)}`">
                    <div class="mine-comment">
                      {{ c.content }}
                    </div>
                    <span v-if="c.review_note" class="muted">备注：{{ c.review_note }}</span>
                  </n-thing>
                </n-list-item>
              </n-list>
              <n-empty v-else description="还没有回复" />
            </n-tab-pane>
          </n-tabs>
        </n-spin>
      </n-drawer-content>
    </n-drawer>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { communityApi } from '@/api/community'
import { useIsMobile } from '@/composables/useIsMobile'

const router = useRouter()
const { isMobile } = useIsMobile()

const loading = ref(false)
const posts = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 12
let listRequestId = 0
const board = ref('')
const sort = ref('latest')
const keyword = ref('')
const boards = ref([])
const mutedUntil = ref('')
const canModerate = ref(false)
const guidelines = ref([])
const pmUnread = ref(0)

const boardOptions = computed(() => boards.value.map(b => ({ label: `${b.icon} ${b.name}`, value: b.key })))

const fileInput = ref(null)
const create = reactive({
  show: false,
  saving: false,
  uploading: false,
  form: { board: 'qa', title: '', content: '', tags: [], images: [] },
})
const mine = reactive({ show: false, loading: false, posts: [], comments: [] })

function statusLabel(status) {
  return ({ pending: '审核中', approved: '已发布', rejected: '未通过', hidden: '已隐藏', deleted: '已删除' })[status] || status
}
function statusType(status) {
  return ({ pending: 'info', approved: 'success', rejected: 'error', hidden: 'warning', deleted: 'default' })[status] || 'default'
}

async function load() {
  const requestId = ++listRequestId
  loading.value = true
  try {
    const res = await communityApi.list({
      board: board.value,
      sort: sort.value === 'following' ? 'latest' : sort.value,
      scope: sort.value === 'following' ? 'following' : '',
      keyword: keyword.value.trim(),
      page: page.value,
      page_size: pageSize,
    })
    if (requestId !== listRequestId)
      return
    posts.value = res.data?.items || []
    total.value = Number(res.data?.total || 0)
    boards.value = res.data?.boards || boards.value
    mutedUntil.value = res.data?.muted_until || ''
    canModerate.value = Boolean(res.data?.can_moderate)
    guidelines.value = res.data?.guidelines || guidelines.value
  }
  catch (e) {
    if (requestId === listRequestId)
      $message.error(e.message || '社区加载失败')
  }
  finally {
    if (requestId === listRequestId)
      loading.value = false
  }
}

function search() {
  page.value = 1
  load()
}

function openDetail(post) {
  router.push({ name: 'AppCommunityDetail', params: { id: post.id } })
}
function openMessages() {
  router.push({ name: 'AppCommunityMessages' })
}
async function loadPmUnread() {
  try {
    const res = await communityApi.pmUnread()
    pmUnread.value = Number(res.data?.unread || 0)
  }
  catch { /* 未读加载失败时静默 */ }
}
function openDetailById(id) {
  mine.show = false
  router.push({ name: 'AppCommunityDetail', params: { id } })
}

async function toggleLike(post) {
  try {
    const res = await communityApi.like({ target_type: 'post', target_id: post.id })
    post.liked = Boolean(res.data?.liked)
    post.like_count = Number(res.data?.like_count || 0)
  }
  catch (e) { $message.error(e.message || '操作失败') }
}

function openCreate() {
  Object.assign(create.form, { board: 'qa', title: '', content: '', tags: [], images: [] })
  create.show = true
}
function pickImage() {
  fileInput.value?.click()
}
async function onImageChange(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return
  if (!/^image\/(?:jpeg|png|webp)$/.test(file.type)) {
    $message.warning('仅支持 JPG / PNG / WEBP')
    return
  }
  if (file.size > 3 * 1024 * 1024) {
    $message.warning('图片不能超过 3MB')
    return
  }
  create.uploading = true
  try {
    const res = await communityApi.uploadImage(file)
    create.form.images.push({ token: res.data?.token, url: res.data?.url })
  }
  catch (e) { $message.error(e.message || '图片上传失败') }
  finally { create.uploading = false }
}

async function submitPost() {
  const f = create.form
  if (f.title.trim().length < 2)
    return $message.warning('标题至少 2 个字')
  if (f.content.trim().length < 2)
    return $message.warning('正文至少 2 个字')
  create.saving = true
  try {
    const res = await communityApi.createPost({
      board: f.board,
      title: f.title.trim(),
      content: f.content.trim(),
      tags: f.tags,
      image_tokens: f.images.map(i => i.token),
    })
    $message.success(res.message || '已提交')
    create.show = false
    await load()
  }
  catch (e) { $message.error(e.message || '发布失败') }
  finally { create.saving = false }
}

async function openMine() {
  mine.show = true
  mine.loading = true
  try {
    const res = await communityApi.mine()
    mine.posts = res.data?.posts || []
    mine.comments = res.data?.comments || []
  }
  catch (e) { $message.error(e.message || '加载失败') }
  finally { mine.loading = false }
}

onMounted(() => {
  load()
  loadPmUnread()
})
</script>

<style scoped>
.page-title {
  font-size: 20px;
  font-weight: 700;
}
.guide-list {
  margin: 0;
  padding-left: 18px;
  line-height: 1.9;
  font-size: 13px;
}
.post-card {
  transition: border-color 0.15s;
}
.post-card:hover {
  border-color: rgb(var(--primary-color, 49, 108, 114));
}
.post-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.post-author {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.author-avatar {
  display: inline-flex;
  flex-shrink: 0;
  border-radius: 50%;
}
.author-link {
  cursor: pointer;
}
.author-link a {
  color: inherit;
  text-decoration: none;
}
.author-link:hover,
.author-link a:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.post-title {
  margin: 12px 0 6px;
  font-size: 17px;
  cursor: pointer;
}
.post-title a {
  display: block;
  color: inherit;
  text-decoration: none;
}
.post-title:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.post-content {
  color: var(--app-text-2);
  line-height: 1.8;
  font-size: 13.5px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  cursor: pointer;
}
.post-content:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.post-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.post-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.upload-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
}
.mine-comment {
  white-space: pre-wrap;
  line-height: 1.7;
  margin-top: 4px;
}

/* 手机与平板竖屏：版块/排序切换改为可横滑的分段条，搜索框独占一行 */
@media (max-width: 1023px) {
  .community-filters {
    display: flex !important;
    flex-direction: column;
    align-items: stretch !important;
    gap: 8px !important;
  }
  .community-filters :deep(.n-space-item) {
    max-width: 100%;
    min-width: 0;
  }
  .community-filters :deep(.n-radio-group) {
    display: flex;
    flex-wrap: nowrap;
    width: 100%;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .community-filters :deep(.n-radio-group::-webkit-scrollbar) {
    display: none;
  }
  .community-filters :deep(.n-radio-button) {
    flex: 0 0 auto;
    white-space: nowrap;
  }
  .community-filters :deep(.n-input) {
    width: 100% !important;
  }
  .post-head {
    align-items: flex-start;
  }
  .post-head :deep(.n-avatar) {
    flex-shrink: 0;
  }
  .post-footer {
    flex-wrap: wrap;
    gap: 8px;
  }
  .post-footer :deep(.n-button) {
    min-height: 32px;
  }
}
</style>
