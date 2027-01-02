<template>
  <div class="ai-ball-root" :class="{ 'is-mobile': isMobile }">
    <!-- 悬浮球按钮 -->
    <button
      v-if="!open"
      class="ai-ball-btn"
      :class="{ 'ai-ball-busy': agent.sending }"
      aria-label="AI 学习助手"
      @click="openBall"
    >
      <span v-if="agent.sending" class="ai-ball-spinner" />
      <span v-else class="ai-ball-icon">✦</span>
    </button>

    <!-- 对话面板 -->
    <div v-else class="ai-ball-panel" role="dialog" aria-label="AI 学习助手">
      <div class="ai-ball-head">
        <span class="ai-ball-head-title">
          学习助手
          <NTag v-if="agent.probed && !agent.aiReady" size="tiny" :bordered="false" type="info">
            本地建议
          </NTag>
        </span>
        <div class="ai-ball-head-actions">
          <NButton
            v-if="agent.currentQuestion"
            size="tiny"
            type="primary"
            secondary
            :disabled="agent.sending"
            @click="agent.askCurrentQuestion()"
          >
            问当前题
          </NButton>
          <NButton quaternary size="tiny" @click="agent.reset(); agent.loadToday()">
            清空
          </NButton>
          <NButton quaternary size="tiny" aria-label="关闭" @click="open = false">
            ✕
          </NButton>
        </div>
      </div>

      <div ref="listRef" class="ai-ball-list">
        <div v-if="!agent.messages.length" class="ai-ball-welcome">
          <p>你好，我是你的学习小助手 👋</p>
          <p class="ai-ball-welcome-sub">
            {{ agent.today ? '下面是今天最值得做的事，点一下就能直达。' : '看看今天该做点什么？' }}
          </p>
          <MessageCards :cards="agent.suggestCards" @run="onRun" />
        </div>

        <template v-for="m in agent.messages" :key="m.id">
          <div class="ai-ball-msg" :class="m.role === 'user' ? 'is-user' : 'is-ai'">
            <div v-if="m.content" class="ai-ball-bubble">
              {{ m.content }}
              <span v-if="m.pending && !m.content" class="ai-ball-typing">…</span>
            </div>
            <div v-if="m.pending && !m.content" class="ai-ball-bubble ai-ball-bubble--pending">
              正在思考<span class="ai-ball-dots">…</span>
            </div>
            <div v-if="m.stopped" class="ai-ball-note">
              已停止生成
            </div>
            <div v-if="m.error" class="ai-ball-note ai-ball-note--err">
              {{ m.error }}
            </div>
            <MessageCards :cards="m.cards" @run="onRun" />
            <div v-if="m.actions?.length" class="ai-ball-actions">
              <NButton
                v-for="(a, i) in m.actions"
                :key="i"
                size="tiny"
                tertiary
                @click="agent.execute(a)"
              >
                {{ actionLabel(a) }}
              </NButton>
            </div>
          </div>
        </template>
      </div>

      <div class="ai-ball-chips">
        <button
          v-for="c in agent.chips"
          :key="c.label"
          class="ai-ball-chip"
          @click="agent.send(c.message, c.need)"
        >
          {{ c.label }}
        </button>
      </div>

      <form class="ai-ball-input" @submit.prevent="submit">
        <input
          ref="imageInput"
          class="ai-ball-file-input"
          type="file"
          accept="image/*"
          @change="onImageChange"
        >
        <NButton size="tiny" quaternary :disabled="agent.sending" @click="imageInput?.click()">
          图片
        </NButton>
        <input
          v-model="draft"
          :disabled="agent.sending"
          maxlength="2000"
          placeholder="问问今天该做什么…"
          @keydown.esc="open = false"
        >
        <NButton
          v-if="agent.sending"
          size="tiny"
          quaternary
          type="warning"
          @click="agent.stop()"
        >
          停止
        </NButton>
        <NButton v-else size="tiny" type="primary" attr-type="submit" :disabled="!draft.trim()">
          发送
        </NButton>
      </form>
      <div v-if="agent.currentQuestion" class="ai-ball-current-question">
        当前题目：{{ currentQuestionLabel }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { NButton, NTag } from 'naive-ui'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { setCurrentQuestion } from './current-question'
import MessageCards from './MessageCards.vue'
import { useAgent } from './useAgent'

const { isMobile } = useIsMobile()
const agent = useAgent()
const open = ref(false)
const draft = ref('')
const listRef = ref(null)
const imageInput = ref(null)

onMounted(() => {
  agent.loadToday()
  agent.probe()
  window.addEventListener('studyscape-ai-question', handleQuestionRequest)
})

onUnmounted(() => {
  window.removeEventListener('studyscape-ai-question', handleQuestionRequest)
})

watch(() => agent.messages.length, async () => {
  await nextTick()
  listRef.value?.scrollTo?.({ top: listRef.value.scrollHeight, behavior: 'smooth' })
})

function openBall() {
  open.value = true
  agent.loadToday()
}

function handleQuestionRequest(event) {
  if (!event.detail?.id)
    return
  setCurrentQuestion(event.detail)
  open.value = true
  nextTick(() => agent.askCurrentQuestion())
}

function submit() {
  const text = draft.value.trim()
  if (!text)
    return
  draft.value = ''
  agent.send(text)
}

function onImageChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file)
    return
  const text = draft.value.trim()
  draft.value = ''
  agent.sendImage(file, text)
}

const currentQuestionLabel = computed(() => {
  const q = agent.currentQuestion
  if (!q)
    return ''
  const text = String(q.content || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
  return `Q${q.id} · ${text.slice(0, 42)}${text.length > 42 ? '…' : ''}`
})

function onRun(action) {
  agent.execute(action, true)
}

function actionLabel(action) {
  const name = action?.name ?? action?.action ?? ''
  const map = {
    navigate: '前往',
    open_knowledge: '打开知识点',
    open_course: '打开课程',
    open_material: '查看资料',
    search_materials: '搜资料',
    start_practice: '去刷题',
    open_exam: '去看试卷',
    checkin: '去签到',
    gamification_tips: '去看看',
  }
  return map[name] || name || '执行'
}
</script>

<style scoped>
.ai-ball-root {
  position: fixed;
  right: 20px;
  bottom: 24px;
  z-index: 900;
}
.ai-ball-root.is-mobile {
  right: 14px;
  bottom: calc(76px + env(safe-area-inset-bottom, 0px)); /* 避开底部导航与设备安全区 */
}
.ai-ball-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  background: var(--n-primary-color, #18a058);
  color: #fff;
  font-size: 22px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}
.ai-ball-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
}
.ai-ball-busy {
  opacity: 0.85;
}
.ai-ball-spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: ai-ball-spin 0.8s linear infinite;
}
@keyframes ai-ball-spin {
  to {
    transform: rotate(360deg);
  }
}
.ai-ball-panel {
  display: flex;
  flex-direction: column;
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  border-radius: 0;
  background: var(--n-color, #fff);
  border: 1px solid rgba(128, 128, 128, 0.3);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.22);
  overflow: hidden;
}
.ai-ball-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.2);
}
.ai-ball-head-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 14px;
}
.ai-ball-head-actions {
  display: flex;
  gap: 2px;
}
.ai-ball-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ai-ball-welcome {
  font-size: 13px;
  line-height: 1.6;
}
.ai-ball-welcome p {
  margin: 0 0 4px;
}
.ai-ball-welcome-sub {
  opacity: 0.72;
}
.ai-ball-msg.is-user {
  align-self: flex-end;
  max-width: 85%;
}
.ai-ball-msg.is-ai {
  align-self: flex-start;
  max-width: 95%;
}
.ai-ball-bubble {
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}
.is-user .ai-ball-bubble {
  background: var(--n-primary-color, #18a058);
  color: #fff;
}
.is-ai .ai-ball-bubble {
  background: rgba(128, 128, 128, 0.12);
}
.ai-ball-bubble--pending {
  opacity: 0.7;
}
.ai-ball-dots {
  animation: ai-ball-blink 1.2s infinite;
}
@keyframes ai-ball-blink {
  50% {
    opacity: 0.3;
  }
}
.ai-ball-note {
  font-size: 12px;
  opacity: 0.65;
  margin-top: 4px;
}
.ai-ball-note--err {
  color: #d03050;
  opacity: 1;
}
.ai-ball-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.ai-ball-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px 0;
}
.ai-ball-chip {
  border: 1px solid rgba(128, 128, 128, 0.35);
  background: transparent;
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s ease;
}
.ai-ball-chip:hover {
  background: rgba(128, 128, 128, 0.12);
}
.ai-ball-input {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
}
.ai-ball-input input {
  flex: 1;
  min-width: 0;
  border: 1px solid rgba(128, 128, 128, 0.35);
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 13px;
  background: transparent;
  color: inherit;
  outline: none;
}
.ai-ball-file-input {
  display: none;
}
.ai-ball-input input:focus {
  border-color: var(--n-primary-color, #18a058);
}
.ai-ball-current-question {
  padding: 0 12px 8px;
  color: var(--app-text-3, #888);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (prefers-reduced-motion: reduce) {
  .ai-ball-spinner,
  .ai-ball-dots {
    animation: none;
  }
  .ai-ball-btn:hover {
    transform: none;
  }
}
</style>
