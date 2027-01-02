<template>
  <AppPage>
    <div class="ai-page">
      <n-card size="small" :bordered="false" class="status-card">
        <n-space justify="space-between" align="center" :wrap="true">
          <div>
            <n-space align="center">
              <h2 class="page-title">
                AI 答疑
              </h2>
              <n-tag :type="isVip ? 'success' : 'warning'">
                {{ isVip ? 'VIP 已开通' : '仅限 VIP' }}
              </n-tag>
            </n-space>
            <n-text depth="3">
              北京时间每日最多 10 次，回答仅供学习参考。
            </n-text>
          </div>
          <n-statistic label="今日剩余输出 token" :value="remaining" suffix="token" />
        </n-space>
      </n-card>

      <n-alert v-if="error" type="error" closable @close="error = ''">
        {{ error }}
      </n-alert>
      <n-alert v-else-if="isVip && !serviceAvailable" type="warning">
        AI 服务尚未配置，请联系管理员。
      </n-alert>

      <div class="workspace">
        <n-card size="small" title="会话" class="sidebar-card">
          <template #header-extra>
            <n-button size="small" type="primary" :disabled="!isVip || !serviceAvailable" @click="showCreate = true">
              新建
            </n-button>
          </template>
          <n-spin :show="listLoading">
            <div class="conversation-list">
              <button
                v-for="item in conversations"
                :key="item.id"
                class="conversation-item"
                :class="{ active: String(item.id) === String(activeId) }"
                @click="openConversation(item.id)"
              >
                <span class="conversation-title">{{ item.title || item.question_title || `会话 #${item.id}` }}</span>
                <n-button text type="error" size="tiny" @click.stop="deleteConversation(item.id)">
                  删除
                </n-button>
              </button>
              <n-empty v-if="!listLoading && !conversations.length" size="small" description="暂无会话" />
            </div>
          </n-spin>
        </n-card>

        <n-card size="small" class="chat-card">
          <template #header>
            <div class="chat-title">
              {{ activeConversation?.title || activeConversation?.question_title || '选择或新建会话' }}
            </div>
          </template>
          <n-spin :show="conversationLoading">
            <div v-if="question" class="question-summary">
              <n-space align="center">
                <n-tag size="small">
                  题目 #{{ question.id }}
                </n-tag><n-text depth="3">
                  {{ question.subject || '' }}
                </n-text>
              </n-space>
              <div class="question-text" v-html="renderRichText(question.content || question.question || '')" />
              <n-text depth="3" class="authority-note">
                题目摘要仅用于界面展示，AI 以服务端保存的题目数据为准。
              </n-text>
            </div>

            <div ref="messageList" class="messages">
              <div v-if="!activeId" class="empty-chat">
                <n-empty description="请选择会话，或从题库选择题目新建答疑" />
              </div>
              <div v-for="(item, index) in messages" :key="item.id || index" class="message" :class="messageRole(item)">
                <div class="message-label">
                  {{ messageRole(item) === 'user' ? '我' : 'AI' }}
                </div>
                <div class="message-body">
                  <div class="message-content" v-html="renderRichText(messageContent(item))" />
                  <span v-if="generating && index === messages.length - 1 && messageRole(item) === 'assistant'" class="cursor">▍</span>
                </div>
              </div>
            </div>
          </n-spin>

          <div class="composer">
            <n-input
              v-model:value="draft"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 5 }"
              :disabled="!activeId || !isVip || generating"
              placeholder="继续追问（Enter 发送，Shift+Enter 换行）"
              @keydown="handleKeydown"
            />
            <n-button v-if="generating" type="error" @click="stopGeneration">
              停止生成
            </n-button>
            <n-button v-else type="primary" :disabled="!canSend" @click="sendMessage">
              发送
            </n-button>
          </div>
        </n-card>
      </div>
    </div>

    <n-modal v-model:show="showCreate" preset="card" title="选择题目创建会话" class="create-modal">
      <n-input-group>
        <n-input v-model:value="searchKeyword" clearable placeholder="搜索题干或解析" @keyup.enter="searchQuestions" />
        <n-button type="primary" :loading="questionLoading" @click="searchQuestions">
          搜索
        </n-button>
      </n-input-group>
      <n-spin :show="questionLoading">
        <div class="question-results">
          <button v-for="item in questionResults" :key="item.id" class="question-result" @click="createConversation(item.id, 'ai_page')">
            <n-tag size="tiny">
              #{{ item.id }}
            </n-tag>
            <span>{{ plainText(item.content || item.question || '') }}</span>
          </button>
          <n-empty v-if="!questionLoading && searched && !questionResults.length" description="未找到题目" />
        </div>
      </n-spin>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpAiApi, phpQuestionsApi } from '@/api/php-modules'
import { renderRichText } from '@/views/user/components/question-utils'

const route = useRoute()
const router = useRouter()
const status = ref({})
const conversations = ref([])
const activeId = ref(null)
const activeConversation = ref(null)
const question = ref(null)
const messages = ref([])
const draft = ref('')
const error = ref('')
const listLoading = ref(false)
const conversationLoading = ref(false)
const generating = ref(false)
const showCreate = ref(false)
const searchKeyword = ref('')
const questionResults = ref([])
const questionLoading = ref(false)
const searched = ref(false)
const messageList = ref(null)
let controller = null

const isVip = computed(() => Boolean(status.value.is_vip ?? status.value.vip))
const serviceAvailable = computed(() => status.value.available !== false)
const remaining = computed(() => Number(status.value.remaining_tokens ?? status.value.remaining ?? status.value.remaining_count ?? status.value.quota_remaining ?? 0))
const canSend = computed(() => activeId.value && (!status.value.vip_required || isVip.value) && serviceAvailable.value && remaining.value > 0 && draft.value.trim())

function payloadData(result) {
  return result?.data || result || {}
}
function messageRole(item) {
  return item.role === 'user' || item.type === 'user' ? 'user' : 'assistant'
}
function messageContent(item) {
  return item.content ?? item.message ?? item.text ?? ''
}
function plainText(value) {
  return String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
}
async function scrollBottom() {
  await nextTick()
  if (messageList.value)
    messageList.value.scrollTop = messageList.value.scrollHeight
}

async function loadStatus() {
  try {
    const data = payloadData(await phpAiApi.status())
    status.value = { ...(data.status || data) }
  }
  catch (err) {
    if (/VIP/.test(err.message || '')) {
      status.value = { is_vip: false, remaining: 0 }
      return
    }
    throw err
  }
}
async function loadConversations() {
  listLoading.value = true
  try {
    const data = payloadData(await phpAiApi.conversations())
    conversations.value = data.items || data.conversations || (Array.isArray(data) ? data : [])
  }
  finally { listLoading.value = false }
}
async function openConversation(id) {
  if (generating.value)
    stopGeneration()
  activeId.value = id
  conversationLoading.value = true
  error.value = ''
  try {
    const data = payloadData(await phpAiApi.conversation(id))
    activeConversation.value = data.conversation || data
    messages.value = data.messages || activeConversation.value.messages || []
    const questionId = activeConversation.value.question_id || data.question_id
    question.value = data.question || null
    if (!question.value && questionId) {
      const result = await phpQuestionsApi.get(questionId)
      question.value = payloadData(result).question || payloadData(result)
    }
    await scrollBottom()
  }
  catch (err) { error.value = err.message || '会话加载失败' }
  finally { conversationLoading.value = false }
}
async function createConversation(questionId, source) {
  if (!questionId || (status.value.vip_required && !isVip.value))
    return
  error.value = ''
  try {
    const data = payloadData(await phpAiApi.create({ question_id: questionId, source: source || 'ai_page' }))
    const id = data.id || data.conversation_id || data.conversation?.id
    if (!id)
      throw new Error('创建会话失败：未返回会话 ID')
    showCreate.value = false
    await loadConversations()
    await openConversation(id)
    await router.replace({ name: 'AppAi' })
  }
  catch (err) { error.value = err.message || '创建会话失败' }
}
async function deleteConversation(id) {
  try {
    await phpAiApi.remove(id)
    if (String(activeId.value) === String(id)) {
      activeId.value = null
      activeConversation.value = null
      question.value = null
      messages.value = []
    }
    await loadConversations()
  }
  catch (err) { error.value = err.message || '删除会话失败' }
}
async function searchQuestions() {
  questionLoading.value = true
  searched.value = true
  try {
    const data = payloadData(await phpQuestionsApi.list({ keyword: searchKeyword.value.trim(), page: 1, page_size: 20 }))
    questionResults.value = data.items || []
  }
  catch (err) { error.value = err.message || '题目搜索失败' }
  finally { questionLoading.value = false }
}
async function sendMessage() {
  const content = draft.value.trim()
  if (!content || !canSend.value)
    return
  draft.value = ''
  messages.value.push({ role: 'user', content })
  const assistant = { role: 'assistant', content: '' }
  messages.value.push(assistant)
  generating.value = true
  error.value = ''
  controller = new AbortController()
  await scrollBottom()
  try {
    await phpAiApi.chat({ conversation_id: activeId.value, message: content }, {
      signal: controller.signal,
      onEvent(event) {
        if (event.type === 'meta' && (event.remaining_tokens !== undefined || event.remaining !== undefined))
          status.value.remaining_tokens = event.remaining_tokens ?? event.remaining
        else if (event.type === 'delta')
          assistant.content += event.delta ?? event.content ?? event.text ?? ''
        else if (event.type === 'error')
          throw new Error(event.message || '生成失败')
        scrollBottom()
      },
    })
    await Promise.all([loadStatus(), loadConversations()])
  }
  catch (err) {
    if (err.name !== 'AbortError')
      error.value = err.message || '生成失败'
    messages.value.splice(-2, 2)
    if (err.name !== 'AbortError')
      await loadStatus().catch(() => {})
  }
  finally {
    generating.value = false
    controller = null
  }
}
function stopGeneration() {
  controller?.abort()
}
function handleKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    sendMessage()
  }
}

onMounted(async () => {
  try {
    await Promise.all([loadStatus(), loadConversations()])
    const questionId = Number(route.query.question_id)
    if (questionId)
      await createConversation(questionId, String(route.query.source || 'link'))
    else if (route.query.id)
      await openConversation(route.query.id)
  }
  catch (err) { error.value = err.message || 'AI 答疑加载失败' }
})
onBeforeUnmount(stopGeneration)
</script>

<style scoped>
.ai-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: calc(100vh - 150px);
}
.status-card {
  background: linear-gradient(
    135deg,
    color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 12%, var(--n-color)),
    var(--n-color)
  );
}
.page-title {
  margin: 0;
  font-size: 22px;
}
.workspace {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 16px;
  flex: 1;
  min-height: 580px;
}
.sidebar-card,
.chat-card {
  height: 100%;
}
.conversation-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 65vh;
  overflow-y: auto;
}
.conversation-item,
.question-result {
  width: 100%;
  border: 0;
  color: var(--n-text-color);
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.conversation-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border-radius: 8px;
}
.conversation-item:hover,
.conversation-item.active {
  background: var(--app-hover);
}
.conversation-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chat-card :deep(.n-card__content) {
  display: flex;
  flex-direction: column;
  height: calc(100% - 50px);
}
.chat-title {
  font-weight: 600;
}
.question-summary {
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color-modal);
}
.question-text {
  margin: 8px 0;
  line-height: 1.6;
  max-height: 120px;
  overflow: auto;
}
.question-text :deep(img) {
  max-width: 100%;
  max-height: 100px;
  object-fit: contain;
}
.authority-note {
  display: block;
  font-size: 12px;
}
.messages {
  flex: 1;
  min-height: 260px;
  max-height: 52vh;
  overflow-y: auto;
  padding: 8px;
}
.empty-chat {
  padding: 80px 0;
}
.message {
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.message.user {
  align-items: flex-end;
}
.message-label {
  color: var(--app-text-3);
  font-size: 12px;
  margin: 0 6px 4px;
}
.message-body {
  max-width: 82%;
  padding: 10px 14px;
  overflow-wrap: anywhere;
  line-height: 1.7;
  border-radius: 12px;
  background: var(--n-color-modal);
}
.message-content :deep(p) {
  margin: 0 0 0.75em;
}
.message-content :deep(p:last-child) {
  margin-bottom: 0;
}
.message-content :deep(pre) {
  max-width: 100%;
  overflow-x: auto;
  white-space: pre-wrap;
}
.message-content :deep(img) {
  max-width: 100%;
}
.message.user .message-body {
  color: #fff;
  background: rgb(var(--primary-color, 49, 108, 114));
}
.cursor {
  animation: blink 1s infinite;
}
.composer {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color);
}
.create-modal {
  width: min(680px, 92vw);
}
.question-results {
  max-height: 55vh;
  overflow-y: auto;
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.question-result {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 10px;
  border-radius: 8px;
}
.question-result:hover {
  background: var(--app-hover);
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
@media (max-width: 700px) {
  .ai-page {
    min-height: calc(100vh - 130px);
    padding: 12px;
  }
  .workspace {
    grid-template-columns: 1fr;
    min-height: 0;
  }
  .sidebar-card {
    height: auto;
  }
  .conversation-list {
    max-height: 180px;
  }
  .chat-card {
    min-height: 520px;
  }
  .messages {
    max-height: 45vh;
  }
  .message-body {
    max-width: 92%;
  }
  .composer {
    flex-wrap: wrap;
  }
  .composer :deep(.n-input) {
    width: 100%;
  }
}
</style>
