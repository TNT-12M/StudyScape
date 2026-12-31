<template>
  <AppPage>
    <n-spin :show="loading">
      <n-space v-if="user" vertical size="large">
        <n-card :bordered="false">
          <div class="profile-head">
            <n-avatar round :size="72" :src="user.avatar">
              {{ (user.name || 'U').slice(0, 1) }}
            </n-avatar>
            <div class="profile-main">
              <n-space align="center" size="small">
                <h2 class="profile-name">
                  {{ user.name }}
                </h2>
                <n-tag v-if="user.vip" type="warning" size="small">
                  ✨ VIP
                </n-tag>
                <n-tag v-if="['root', 'content_admin'].includes(user.role)" size="small" type="error">
                  {{ user.role === 'root' ? '管理员' : '内容管理员' }}
                </n-tag>
              </n-space>
              <div class="muted">
                @{{ user.username }} · 加入于 {{ user.joined_at || '未知' }}
              </div>
              <div class="profile-bio">
                {{ user.bio || '这个人很懒，还没有写简介。' }}
              </div>
            </div>
          </div>

          <n-grid :cols="4" :x-gap="12" style="margin-top:18px">
            <n-gi>
              <div class="stat">
                <strong>{{ stats.posts }}</strong><span>帖子</span>
              </div>
            </n-gi>
            <n-gi>
              <div class="stat">
                <strong>{{ stats.followers }}</strong><span>粉丝</span>
              </div>
            </n-gi>
            <n-gi>
              <div class="stat">
                <strong>{{ stats.following }}</strong><span>关注</span>
              </div>
            </n-gi>
            <n-gi>
              <div class="stat">
                <strong>{{ isMe ? '我' : (isFollowing ? '已关注' : '未关注') }}</strong><span>关系</span>
              </div>
            </n-gi>
          </n-grid>

          <n-space style="margin-top:16px" wrap>
            <template v-if="!isMe">
              <n-button type="primary" :disabled="blocksMe || isBlockedByMe" :loading="followLoading" @click="toggleFollow">
                {{ isFollowing ? '取消关注' : '关注' }}
              </n-button>
              <n-button :disabled="!canMessage" @click="openMessages">
                私信
              </n-button>
              <n-button :type="isBlockedByMe ? 'error' : 'default'" ghost :loading="blockLoading" @click="toggleBlock">
                {{ isBlockedByMe ? '取消屏蔽' : '屏蔽' }}
              </n-button>
            </template>
            <n-button v-else @click="$router.push('/app/profile')">
              编辑简介
            </n-button>
          </n-space>

          <n-alert v-if="blocksMe" type="warning" :show-icon="false" style="margin-top:12px">
            对方已屏蔽你，无法关注或发送私信。
          </n-alert>
          <n-alert v-else-if="isBlockedByMe" type="info" :show-icon="false" style="margin-top:12px">
            你已屏蔽该用户：对方不会出现在你的信息流里，也不能与你互相关注或私信。
          </n-alert>
        </n-card>

        <n-card :bordered="false">
          <n-tabs v-model:value="tab" type="line" @update:value="onTabChange">
            <n-tab-pane name="posts" :tab="`最近帖子 (${posts.length})`">
              <n-list v-if="posts.length">
                <n-list-item v-for="p in posts" :key="p.id">
                  <n-thing :title="p.title" :description="`${p.board_name} · ${p.created_at} · ❤️ ${p.like_count} · 💬 ${p.comment_count}`" />
                  <template #suffix>
                    <n-button size="tiny" @click="$router.push({ name: 'AppCommunityDetail', params: { id: p.id } })">
                      查看
                    </n-button>
                  </template>
                </n-list-item>
              </n-list>
              <n-empty v-else description="还没有公开发布的帖子" />
            </n-tab-pane>
            <n-tab-pane name="followers" :tab="`粉丝 (${stats.followers})`">
              <n-spin :show="followState.loading">
                <n-list v-if="followState.items.length">
                  <n-list-item v-for="u in followState.items" :key="u.id">
                    <n-space
                      align="center"
                      style="cursor:pointer"
                      role="link"
                      tabindex="0"
                      :aria-label="`查看 ${u.name || '用户'} 的主页`"
                      @click="openUser(u.id)"
                      @keydown.enter="openUser(u.id)"
                      @keydown.space.prevent="openUser(u.id)"
                    >
                      <n-avatar round :size="30" :src="u.avatar">
                        {{ (u.name || 'U').slice(0, 1) }}
                      </n-avatar>
                      <span>{{ u.name }}</span>
                      <n-tag v-if="u.vip" size="tiny" type="warning">
                        VIP
                      </n-tag>
                    </n-space>
                  </n-list-item>
                </n-list>
                <n-empty v-else description="还没有粉丝" />
                <n-pagination
                  v-if="followState.total > 20"
                  v-model:page="followState.page" style="margin-top:12px;justify-content:center"
                  :item-count="followState.total" :page-size="20" @update:page="p => loadFollow('followers', p)"
                />
              </n-spin>
            </n-tab-pane>
            <n-tab-pane name="following" :tab="`关注 (${stats.following})`">
              <n-spin :show="followState.loading">
                <n-list v-if="followState.items.length">
                  <n-list-item v-for="u in followState.items" :key="u.id">
                    <n-space
                      align="center"
                      style="cursor:pointer"
                      role="link"
                      tabindex="0"
                      :aria-label="`查看 ${u.name || '用户'} 的主页`"
                      @click="openUser(u.id)"
                      @keydown.enter="openUser(u.id)"
                      @keydown.space.prevent="openUser(u.id)"
                    >
                      <n-avatar round :size="30" :src="u.avatar">
                        {{ (u.name || 'U').slice(0, 1) }}
                      </n-avatar>
                      <span>{{ u.name }}</span>
                      <n-tag v-if="u.vip" size="tiny" type="warning">
                        VIP
                      </n-tag>
                    </n-space>
                  </n-list-item>
                </n-list>
                <n-empty v-else description="还没有关注任何人" />
                <n-pagination
                  v-if="followState.total > 20"
                  v-model:page="followState.page" style="margin-top:12px;justify-content:center"
                  :item-count="followState.total" :page-size="20" @update:page="p => loadFollow('following', p)"
                />
              </n-spin>
            </n-tab-pane>
          </n-tabs>
        </n-card>
      </n-space>
      <n-empty v-else-if="!loading" description="用户不存在或已停用" style="padding:80px 0" />
    </n-spin>
  </AppPage>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { communityApi } from '@/api/community'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const user = ref(null)
const stats = reactive({ posts: 0, followers: 0, following: 0 })
const isMe = ref(false)
const isFollowing = ref(false)
const isBlockedByMe = ref(false)
const blocksMe = ref(false)
const canMessage = ref(false)
const followLoading = ref(false)
const blockLoading = ref(false)
const posts = ref([])
const tab = ref('posts')
const followType = ref('followers')
const followState = reactive({ loading: false, items: [], total: 0, page: 1 })

async function load() {
  loading.value = true
  try {
    const res = await communityApi.userProfile(route.params.id)
    const data = res.data || {}
    user.value = data.user || null
    Object.assign(stats, data.stats || {})
    isMe.value = Boolean(data.is_me)
    isFollowing.value = Boolean(data.is_following)
    isBlockedByMe.value = Boolean(data.is_blocked_by_me)
    blocksMe.value = Boolean(data.blocks_me)
    canMessage.value = Boolean(data.can_message)
    posts.value = data.posts || []
    followState.items = []
    followState.total = 0
    if (tab.value !== 'posts')
      loadFollow(tab.value === 'following' ? 'following' : 'followers', 1)
  }
  catch (e) {
    user.value = null
    $message.error(e.message || '用户信息加载失败')
  }
  finally { loading.value = false }
}

async function toggleFollow() {
  followLoading.value = true
  try {
    const res = await communityApi.follow(Number(route.params.id))
    isFollowing.value = Boolean(res.data?.following)
    stats.followers = Number(res.data?.followers || 0)
    $message.success(res.message || '已更新')
  }
  catch (e) { $message.error(e.message || '操作失败') }
  finally { followLoading.value = false }
}

async function toggleBlock() {
  blockLoading.value = true
  try {
    const res = await communityApi.block(Number(route.params.id))
    isBlockedByMe.value = Boolean(res.data?.blocked)
    $message.success(res.message || '已更新')
    await load()
  }
  catch (e) { $message.error(e.message || '操作失败') }
  finally { blockLoading.value = false }
}

function openMessages() {
  router.push({ name: 'AppCommunityMessages', query: { peer: route.params.id } })
}
function openUser(id) {
  if (Number(id) === Number(route.params.id))
    return
  router.push({ name: 'AppCommunityUser', params: { id } })
}

async function loadFollow(type, page = 1) {
  followType.value = type
  followState.loading = true
  try {
    const res = await communityApi.followList({ user_id: route.params.id, type, page, page_size: 20 })
    followState.items = res.data?.items || []
    followState.total = Number(res.data?.total || 0)
    followState.page = page
  }
  catch (e) { $message.error(e.message || '列表加载失败') }
  finally { followState.loading = false }
}

function onTabChange(name) {
  if (name === 'posts')
    return
  loadFollow(name === 'following' ? 'following' : 'followers', 1)
}

watch(() => route.params.id, load)
onMounted(load)
</script>

<style scoped>
.profile-head {
  display: flex;
  gap: 18px;
  align-items: flex-start;
}
.profile-main {
  flex: 1;
  min-width: 0;
}
.profile-name {
  margin: 0;
  font-size: 22px;
}
.profile-bio {
  margin-top: 10px;
  line-height: 1.8;
  white-space: pre-wrap;
  color: var(--app-text-2);
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px;
  border-radius: 8px;
  background: var(--n-color-embedded);
}
.stat strong {
  font-size: 20px;
  color: rgb(var(--primary-color, 49, 108, 114));
}
.stat span {
  font-size: 12px;
  color: var(--app-text-3);
}
.muted {
  color: var(--app-text-3);
  font-size: 12.5px;
}
</style>
