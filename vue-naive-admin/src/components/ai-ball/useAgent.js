/**
 * AI 悬浮球与后端的交互契约（Phase 1：只读导航助手）。
 * - ai_agent_plan：优先按 ai_chat 同款 NDJSON 流式；后端未就绪则降级为一次性 JSON；再失败则本地规则应答。
 * - study_today：拉「今日学习建议」；不存在时用 knowledge_learning_overview / checkin_status / wrong_book_list 组合。
 * - ai_status：available=false 或 remaining=0 时隐藏对话入口，只保留本地建议。
 */
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpAction, phpStreamPost } from '@/api/php'
import { phpAiApi } from '@/api/php-modules'
import { runAction } from './action-registry'
import { useCurrentQuestion } from './current-question'

let seq = 0
const newId = () => `ai${Date.now().toString(36)}${(seq += 1)}`
const toArr = v => (Array.isArray(v) ? v : (v ? [v] : []))

function buildContext(route) {
  const hash = String(window.location.hash || '').replace(/^#/, '')
  const path = hash.split('?')[0]
  return {
    route: {
      name: String(route?.name || ''),
      path: route?.path || path || '/',
      query: { ...(route?.query || {}) },
    },
    page_state: {
      hash_path: path,
      title: document.title || '',
      viewport: window.innerWidth < 768 ? 'mobile' : 'desktop',
    },
  }
}

function normalizePlan(raw) {
  const d = raw?.data ?? raw ?? {}
  return {
    content: String(d.reply ?? d.answer ?? d.message ?? ''),
    cards: toArr(d.cards),
    actions: toArr(d.actions),
  }
}

export function useAgent() {
  const route = useRoute()
  const router = useRouter()
  const currentQuestion = useCurrentQuestion()
  const messages = ref([])
  const sending = ref(false)
  const aiReady = ref(false)
  const probed = ref(false)
  const today = ref(null)
  let controller = null

  const chips = [
    { label: '继续刷题', need: 'practice', message: '我要继续刷题' },
    { label: '今日签到', need: 'checkin', message: '今天怎么签到领积分？' },
    { label: '推荐资料', need: 'materials', message: '给我推荐几份适合现在的资料' },
    { label: '复习错题', need: 'review', message: '我该复习哪些错题？' },
  ]

  /** 本地规则生成的「今日学习建议」卡，不依赖 AI 是否配置 */
  const suggestCards = computed(() => {
    const t = today.value
    if (!t)
      return []
    const items = []
    if (Number(t.due_count) > 0)
      items.push({ label: `待复习知识点 ${t.due_count} 个`, action: 'navigate', args: { path: '/app/knowledge' } })
    if (Number(t.wrong_pending) > 0)
      items.push({ label: `错题本待攻克 ${t.wrong_pending} 题`, action: 'navigate', args: { path: '/app/knowledge/wrong' } })
    if (!t.checked_in_today)
      items.push({ label: `连续 ${t.streak || 0} 天，今天还没签到`, action: 'checkin', args: {} })
    items.push({ label: '来一组混合练习保持手感', action: 'start_practice', args: { count: 10 } })
    return [{ kind: 'task', title: '今日学习建议', items }]
  })

  function applyEvent(m, ev) {
    if (ev.type === 'delta')
      m.content += String(ev.delta ?? ev.text ?? '')
    else if (ev.type === 'card')
      m.cards.push(...toArr(ev.card ?? ev.cards))
    else if (ev.type === 'action')
      m.actions.push(...toArr(ev.action ?? ev.actions))
    else if (ev.type === 'error')
      m.error = String(ev.message || '生成失败')
  }

  async function loadToday() {
    try {
      const res = await phpAction('study_today', {}, { method: 'GET', bypassCsrf: true })
      const d = res?.data || {}
      today.value = {
        due_count: Number(d.review?.due_count ?? d.due_count ?? 0),
        wrong_pending: Number(d.wrong?.pending ?? d.wrong_pending ?? 0),
        streak: Number(d.checkin?.streak ?? d.streak ?? 0),
        checked_in_today: Boolean(d.checkin?.checked_in_today ?? d.checked_in_today),
        tasks: toArr(d.tasks),
      }
    }
    catch {
      const [ov, ci, wb] = await Promise.allSettled([
        phpAction('knowledge_learning_overview', {}, { method: 'GET', bypassCsrf: true }),
        phpAction('checkin_status', {}, { method: 'GET', bypassCsrf: true }),
        phpAction('wrong_book_list', { page: 1, page_size: 1 }, { method: 'GET', bypassCsrf: true }),
      ])
      const o = ov.status === 'fulfilled' ? (ov.value?.data || {}) : {}
      const c = ci.status === 'fulfilled' ? (ci.value?.data || {}) : {}
      const w = wb.status === 'fulfilled' ? (wb.value?.data || {}) : {}
      today.value = {
        due_count: Number(o.due_count ?? 0),
        wrong_pending: Number(w.total ?? (Array.isArray(w.items) ? w.items.length : 0)),
        streak: Number(c.streak ?? 0),
        checked_in_today: Boolean(c.checked_in_today),
        tasks: [],
      }
    }
    return today.value
  }

  async function probe() {
    try {
      const res = await phpAction('ai_status', {}, { method: 'GET', bypassCsrf: true })
      const d = res?.data || {}
      aiReady.value = Boolean(d.available) && Number(d.remaining_tokens ?? d.remaining ?? 1) > 0
    }
    catch { aiReady.value = false }
    probed.value = true
    return aiReady.value
  }

  function localReply(m, text) {
    m.content = /资料|素材/.test(text)
      ? '我先把今天最该做的事列给你，点开即可直达。'
      : 'AI 助手暂时不可用，先按今日数据给你这几条建议。'
    m.cards = suggestCards.value
  }

  async function send(text, need) {
    const content = String(text || '').trim()
    if (!content || sending.value)
      return
    messages.value.push({ id: newId(), role: 'user', content })
    messages.value.push({ id: newId(), role: 'assistant', content: '', cards: [], actions: [], pending: true })
    const idx = messages.value.length - 1
    const live = () => messages.value[idx]
    sending.value = true
    controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    const payload = { message: content, context: buildContext(route), need: need || '' }
    let emitted = 0
    try {
      if (/[题号试卷刷资料素材截图关键词]/u.test(content) || /\d+\s*(?:道|题)/u.test(content)) {
        await phpAiApi.assistant({ message: content }, {
          signal: controller?.signal,
          onEvent: (ev) => {
            emitted += 1
            applyEvent(live(), ev)
          },
        })
        live().pending = false
        sending.value = false
        return
      }
      await phpStreamPost('ai_agent_plan', payload, {
        signal: controller?.signal,
        onEvent: (ev) => {
          emitted += 1
          applyEvent(live(), ev)
        },
      })
      live().pending = false
      sending.value = false
      return
    }
    catch (e) {
      if (controller?.signal?.aborted) {
        live().pending = false
        live().stopped = true
        sending.value = false
        return
      }
      if (emitted > 0) {
        live().error = String(e?.message || '生成中断')
        live().pending = false
        sending.value = false
        return
      }
    }
    try {
      const res = await phpAction('ai_agent_plan', payload)
      Object.assign(live(), normalizePlan(res))
      live().pending = false
    }
    catch {
      localReply(live(), content)
      live().pending = false
    }
    finally { sending.value = false }
  }

  async function askCurrentQuestion() {
    const question = currentQuestion.value
    if (!question?.id) {
      notify('当前页面没有可识别的题目。')
      return
    }
    if (sending.value)
      return

    const prompt = '请讲解当前这道题。先说明题目考查的知识点，再给出清晰的解题思路和步骤。'
    messages.value.push({ id: newId(), role: 'user', content: prompt })
    messages.value.push({ id: newId(), role: 'assistant', content: '', cards: [], actions: [], pending: true })
    const idx = messages.value.length - 1
    const live = () => messages.value[idx]
    sending.value = true
    controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    try {
      await phpAiApi.assistant({ question_id: question.id, message: prompt }, {
        signal: controller?.signal,
        onEvent: (ev) => {
          if (ev.type === 'delta')
            live().content += String(ev.delta || '')
          else if (ev.type === 'error')
            live().error = String(ev.message || 'AI 回答失败')
        },
      })
      live().pending = false
    }
    catch (error) {
      if (controller?.signal?.aborted) {
        live().pending = false
        live().stopped = true
      }
      else {
        live().pending = false
        live().error = error?.message || 'AI 回答失败'
      }
    }
    finally {
      sending.value = false
    }
  }

  async function sendImage(file, text = '') {
    if (!file || sending.value)
      return
    const prompt = String(text || '请识别图片中的题目，并说明解题思路。').trim()
    messages.value.push({ id: newId(), role: 'user', content: prompt, imageName: file.name })
    messages.value.push({ id: newId(), role: 'assistant', content: '', cards: [], actions: [], pending: true })
    const idx = messages.value.length - 1
    const live = () => messages.value[idx]
    sending.value = true
    controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    try {
      await phpAiApi.assistant({ message: prompt, image: file }, {
        signal: controller?.signal,
        onEvent: (ev) => {
          if (ev.type === 'delta')
            live().content += String(ev.delta || '')
          else if (ev.type === 'action')
            live().actions.push(...toArr(ev.action ?? ev.actions))
          else if (ev.type === 'error')
            live().error = String(ev.message || 'AI 回答失败')
        },
      })
      live().pending = false
    }
    catch (error) {
      live().pending = false
      live().error = controller?.signal?.aborted ? '已停止生成' : (error?.message || 'AI 回答失败')
    }
    finally {
      sending.value = false
    }
  }

  function stop() {
    try {
      controller?.abort()
    }
    catch { /* 忽略中断异常 */ }
  }

  function notify(message) {
    messages.value.push({ id: newId(), role: 'assistant', content: String(message || ''), cards: [], actions: [] })
  }

  async function execute(action, confirmed = false) {
    const name = action?.name ?? action?.action
    const args = action?.args ?? action?.payload ?? {}
    const result = await runAction({ router, route, confirmed }, name, args)
    if (result?.message)
      notify(result.message)
    return result
  }

  function reset() {
    stop()
    messages.value = []
  }

  return reactive({
    messages,
    sending,
    aiReady,
    probed,
    today,
    chips,
    suggestCards,
    currentQuestion,
    loadToday,
    probe,
    send,
    askCurrentQuestion,
    sendImage,
    stop,
    notify,
    execute,
    reset,
  })
}
