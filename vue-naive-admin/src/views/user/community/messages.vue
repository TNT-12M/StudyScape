<template>
  <AppPage>
    <n-card :bordered="false" class="pm-card">
      <template #header>
        <n-space align="center" size="small">
          <span class="page-title">私信</span>
          <n-tag size="small" type="info">
            {{ unread }} 条未读
          </n-tag>
        </n-space>
      </template>
      <template #header-extra>
        <n-space size="small">
          <n-button size="small" @click="$router.push('/app/community')">
            ← 返回社区
          </n-button>
          <n-button size="small" :loading="threadsLoading" @click="loadThreads">
            刷新
          </n-button>
        </n-space>
      </template>

      <n-grid :cols="isMobile ? 1 : 3" :x-gap="16" :y-gap="16">
        <n-gi v-if="!isMobile || mobileView === 'list'">
          <n-spin :show="threadsLoading">
            <n-list v-if="threads.length" clickable class="thread-list">
              <n-list-item
                v-for="item in threads" :key="item.id"
                :class="{ active: activeThreadId === item.id }"
                role="button"
                tabindex="0"
                :aria-current="activeThreadId === item.id ? 'true' : undefined"
                @click="openThread(item)"
                @keydown.enter="openThread(item)"
                @keydown.space.prevent="openThread(item)"
              >
                <n-thing>
                  <template #header>
                    <n-space align="center" size="small">
                      <n-avatar round :size="26" :src="item.peer.avatar">
                        {{ (item.peer.name || 'U').slice(0, 1) }}
                      </n-avatar>
                      <span>{{ item.peer.name }}</span>
                      <n-badge v-if="item.unread" :value="item.unread" />
                    </n-space>
                  </template>
                  <template #description>
                    <div class="thread-excerpt">
                      {{ item.last_content || '（暂无消息）' }}
                    </div>
                    <div class="muted">
                      {{ item.last_message_at }}
                    </div>
                  </template>
                </n-thing>
              </n-list-item>
            </n-list>
            <n-empty v-else description="还没有私信，去社区找人聊聊吧" style="padding:40px 0" />
          </n-spin>
        </n-gi>

        <n-gi v-if="!isMobile || mobileView === 'thread'" :span="isMobile ? 1 : 2">
          <n-card v-if="peer" :bordered="true" size="small">
            <template #header>
              <n-space align="center" size="small">
                <n-button v-if="isMobile" size="tiny" quaternary @click="mobileView = 'list'">
                  ← 返回
                </n-button>
                <n-avatar round :size="26" :src="peer.avatar">
                  {{ (peer.name || 'U').slice(0, 1) }}
                </n-avatar>
                <span>{{ peer.name }}</span>
                <n-tag v-if="peerVip" size="tiny" type="warning">
                  VIP
                </n-tag>
              </n-space>
            </template>
            <template #header-extra>
              <n-button size="tiny" @click="$router.push({ name: 'AppCommunityUser', params: { id: peer.id } })">
                查看主页
              </n-button>
            </template>

            <n-spin :show="messagesLoading">
              <div ref="messagesBox" class="messages-box">
                <n-empty v-if="!messages.length" description="还没有消息，打个招呼吧" />
                <div v-for="m in messages" :key="m.id" class="bubble-row" :class="{ mine: m.is_mine }">
                  <div class="bubble" :class="{ mine: m.is_mine }">
                    <div class="bubble-content">
                      {{ m.content }}
                    </div>
                    <div class="bubble-time">
                      {{ m.created_at }}
                      <span v-if="m.is_mine && m.is_read"> · 已读</span>
                    </div>
                  </div>
                </div>
              </div>
            </n-spin>

            <n-space vertical style="margin-top:12px">
              <n-alert v-if="!canSend" type="warning" :show-icon="false">
                你们之间存在屏蔽关系，暂时不能发送私信。
              </n-alert>
              <n-input
                v-model:value="content"
                type="textarea" :rows="3" maxlength="2000" show-count
                placeholder="输入私信内容，Ctrl+Enter 发送"
                :disabled="!canSend"
                @keydown.ctrl.enter.prevent="send"
              />
              <n-space justify="end">
                <n-button type="primary" size="small" :loading="sending" :disabled="!canSend || !content.trim()" @click="send">
                  发送
                </n-button>
              </n-space>
            </n-space>
          </n-card>
          <n-empty v-else description="从左侧选择一个会话" style="padding:80px 0" />
        </n-gi>
      </n-grid>
    </n-card>
  </AppPage>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { communityApi } from '@/api/community'
import { useIsMobile } from '@/composables/useIsMobile'

const route = useRoute()
const { isMobile } = useIsMobile()
const threads = ref([])
const threadsLoading = ref(false)
const unread = ref(0)
const activeThreadId = ref(0)
const peer = ref(null)
const peerVip = ref(false)
const messages = ref([])
const messagesLoading = ref(false)
const content = ref('')
const sending = ref(false)
const canSend = ref(true)
const mobileView = ref('list')
const messagesBox = ref(null)
let messageRequestId = 0

async function loadThreads() {
  threadsLoading.value = true
  try {
    const res = await communityApi.pmThreads({ page: 1, page_size: 50 })
    threads.value = res.data?.items || []
    unread.value = threads.value.reduce((sum, item) => sum + Number(item.unread || 0), 0)
  }
  catch (e) { $message.error(e.message || '会话加载失败') }
  finally { threadsLoading.value = false }
}

async function openThread(item) {
  activeThreadId.value = item.id
  mobileView.value = 'thread'
  await loadMessages({ thread_id: item.id })
}

async function openPeer(peerId) {
  mobileView.value = 'thread'
  await loadMessages({ peer_id: peerId })
}

async function loadMessages(params) {
  const requestId = ++messageRequestId
  messagesLoading.value = true
  try {
    const res = await communityApi.pmThread(params)
    if (requestId !== messageRequestId)
      return
    activeThreadId.value = Number(res.data?.thread_id || 0)
    peer.value = res.data?.peer || null
    peerVip.value = Boolean(res.data?.peer_vip)
    messages.value = res.data?.messages || []
    canSend.value = Boolean(res.data?.can_send)
    await nextTick()
    if (requestId !== messageRequestId)
      return
    if (messagesBox.value)
      messagesBox.value.scrollTop = messagesBox.value.scrollHeight
    await loadThreads()
  }
  catch (e) {
    if (requestId === messageRequestId)
      $message.error(e.message || '私信加载失败')
  }
  finally {
    if (requestId === messageRequestId)
      messagesLoading.value = false
  }
}

async function send() {
  const text = content.value.trim()
  if (!text || !activeThreadId.value)
    return
  sending.value = true
  try {
    await communityApi.pmSend({ thread_id: activeThreadId.value, content: text })
    content.value = ''
    await loadMessages({ thread_id: activeThreadId.value })
  }
  catch (e) { $message.error(e.message || '发送失败') }
  finally { sending.value = false }
}

onMounted(async () => {
  await loadThreads()
  if (route.query.peer)
    openPeer(Number(route.query.peer))
})
</script>

<style scoped>
.page-title {
  font-size: 18px;
  font-weight: 700;
}
.thread-list {
  max-height: 64vh;
  overflow-y: auto;
}
.thread-list :deep(.n-list-item) {
  border-radius: 8px;
}
.active {
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 8%, transparent);
}
.thread-excerpt {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.messages-box {
  height: 48vh;
  overflow-y: auto;
  padding: 8px;
  border-radius: 8px;
  background: var(--n-color-embedded);
}
.bubble-row {
  display: flex;
  margin-bottom: 10px;
}
.bubble-row.mine {
  justify-content: flex-end;
}
.bubble {
  max-width: 78%;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
}
.bubble.mine {
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 14%, var(--n-color));
}
.bubble-content {
  white-space: pre-wrap;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.bubble-time {
  margin-top: 4px;
  font-size: 11px;
  color: var(--app-text-3);
  text-align: right;
}
</style>
