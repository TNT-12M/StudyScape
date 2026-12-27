<template>
  <AppPage>
    <n-card :bordered="false">
      <template #header>
        <span>做题 PK 擂台赛</span>
      </template>
      <template #header-extra>
        <n-space>
          <n-tag size="small" type="info">
            {{ modeLabel }}
          </n-tag>
          <n-button size="small" @click="openNew">
            新窗口打开
          </n-button>
        </n-space>
      </template>

      <n-space wrap align="center" style="margin-bottom:12px">
        <n-radio-group v-model:value="mode" size="small" @update:value="applyMode">
          <n-radio-button value="local">
            双人同屏
          </n-radio-button>
          <n-radio-button value="ai">
            人机对战
          </n-radio-button>
          <n-radio-button value="challenge">
            好友挑战
          </n-radio-button>
        </n-radio-group>
        <n-select v-if="mode === 'ai'" v-model:value="aiLevel" :options="aiLevelOptions" style="width:130px" @update:value="applyAiLevel" />
        <n-button size="small" :disabled="!iframeReady" @click="copyChallenge">
          🔗 复制挑战链接
        </n-button>
        <n-tag v-if="challengeInfo" size="small" type="success">
          {{ challengeInfo }}
        </n-tag>
      </n-space>

      <n-space wrap align="center" style="margin-bottom:12px">
        <n-select v-model:value="filters.education_level" :options="levelOptions" style="width:120px" @update:value="loadSubjects" />
        <n-select v-model:value="filters.subject" :options="subjectOptions" placeholder="全部科目" clearable style="width:140px" />
        <n-select v-model:value="filters.difficulty" :options="difficultyOptions" placeholder="全部难度" clearable style="width:130px" />
        <n-input-number v-model:value="filters.count" :min="1" :max="30" style="width:120px" />
        <n-button type="primary" :loading="loadingBank" :disabled="!iframeReady" @click="loadFromBank">
          从题库取题
        </n-button>
        <n-button :disabled="!iframeReady" @click="useDemo">
          使用示例题
        </n-button>
        <n-tag v-if="bankInfo" size="small" type="success">
          {{ bankInfo }}
        </n-tag>
      </n-space>

      <iframe ref="iframeRef" :src="src" class="pk-frame" title="做题 PK 擂台赛" allow="autoplay" @load="onIframeLoad" />
      <div class="muted">
        题目在 <code>vue-naive-admin/public/games/pk-arena.html</code> 的 <code>QUESTIONS</code> 数组里填写；也可以由父页面调用 <code>window.SS_PK.setQuestions([...])</code> 注入。
        点「复制挑战链接」会生成一条短链接（24 小时内有效），好友打开后与你同题 PK。
      </div>
    </n-card>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { gameApi } from '@/api/games'
import { phpQuestionsApi } from '@/api/php-modules'
import { useSessionStore } from '@/store'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const src = `${import.meta.env.BASE_URL}games/pk-arena.html`
const iframeRef = ref(null)
const iframeReady = ref(false)
const loadingBank = ref(false)
const bankInfo = ref('')
const bankSession = ref('')
const subjects = ref([])
const filters = reactive({ education_level: 'junior', subject: null, difficulty: null, count: 10 })

const mode = ref('local')
const aiLevel = ref('normal')
const challengeInfo = ref('')
const lastEnd = ref(null)
const pendingChallenge = ref(null)

const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const difficultyOptions = [{ label: '基础', value: 1 }, { label: '中等', value: 2 }, { label: '困难', value: 3 }]
const aiLevelOptions = [{ label: 'AI 简单', value: 'easy' }, { label: 'AI 普通', value: 'normal' }, { label: 'AI 困难', value: 'hard' }]
const subjectOptions = computed(() => subjects.value.map(s => ({ label: s, value: s })))
const modeLabel = computed(() => ({ local: '双人同屏', ai: '人机对战', challenge: '好友挑战' })[mode.value] || '双人同屏')

function iframeApi() {
  return iframeRef.value?.contentWindow?.SS_PK
}

function openNew() {
  window.open(src, '_blank', 'noopener')
}

function applyMode(value) {
  iframeApi()?.setMode(value)
  if (value === 'challenge' && pendingChallenge.value)
    iframeApi()?.setChallenge(pendingChallenge.value)
}

function applyAiLevel(value) {
  iframeApi()?.setAiLevel(value)
}

async function loadSubjects() {
  filters.subject = null
  try {
    const res = await phpQuestionsApi.subjects({ education_level: filters.education_level })
    subjects.value = res.data?.subjects || []
  }
  catch { subjects.value = [] }
}

async function loadFromBank() {
  loadingBank.value = true
  try {
    const res = await gameApi.pkQuestions({ ...filters })
    const items = res.data?.items || []
    bankSession.value = res.data?.session || ''
    if (!items.length) {
      window.$message.warning('没有取到可用题目，换个科目或难度试试')
      return
    }
    iframeApi()?.setQuestions(items)
    bankInfo.value = `已载入 ${items.length} 道题库单选题`
    window.$message.success(bankInfo.value)
  }
  catch (e) { window.$message.error(e.message || '取题失败') }
  finally { loadingBank.value = false }
}

function useDemo() {
  bankSession.value = ''
  iframeApi()?.setQuestions([])
  bankInfo.value = '使用内置示例题'
}

/* ---------------- 好友挑战链接 ---------------- */
function encodePayload(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodePayload(str) {
  const b = String(str).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4))
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  }
  catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

async function copyChallenge() {
  const api = iframeApi()
  if (!api)
    return
  const name = session.user?.nickname || session.user?.username || '好友'
  const score = lastEnd.value ? Number(lastEnd.value.scores?.[0] || 0) : 0
  const payload = api.buildChallenge(name, score)
  if (!payload?.questions?.length) {
    window.$message.warning('当前没有可用题目，请先取题或使用示例题')
    return
  }
  // 挑战内容存服务端，链接只带 24 位短 token；生产环境为 Hash 路由，需用 vue-router 生成完整 href
  let resolved
  try {
    const res = await gameApi.pkChallengeCreate(payload)
    const token = res.data?.token
    if (!token) throw new Error('未获取到挑战编号')
    resolved = router.resolve({ name: 'AppGamePk', query: { c: token } })
  }
  catch (e) {
    window.$message.error(e.message || '生成挑战链接失败')
    return
  }
  const link = new URL(resolved.href, window.location.href).href
  const ok = await copyText(link)
  if (!ok) {
    window.$message.error('复制失败，请手动复制地址栏内容')
    return
  }
  challengeInfo.value = `已复制 · ${payload.questions.length} 题 · 挑战分 ${score}`
  window.$message.success('挑战链接已复制，发给好友即可同题 PK')
}

async function onMessage(event) {
  const data = event.data
  if (!data)
    return
  if (data.type === 'ss-pk-answer') {
    try {
      const res = await gameApi.pkAnswer({ session: bankSession.value, question_id: data.questionId, answer: data.answer, attempt: data.attempt })
      iframeApi()?.resolveAnswer(data.requestId, res.data)
    }
    catch (e) {
      iframeApi()?.rejectAnswer(data.requestId, e.message || '判题失败')
    }
    return
  }
  if (data.type === 'ss-pk-finish') {
    try {
      const res = await gameApi.pkFinish({ session: bankSession.value })
      iframeApi()?.resolveFinish(data.requestId, res.data?.review || {})
      bankSession.value = ''
    }
    catch (e) {
      iframeApi()?.rejectFinish(data.requestId, e.message || '获取回顾失败')
    }
    return
  }
  if (data.type === 'ss-pk-end')
    lastEnd.value = data
}

function onIframeLoad() {
  iframeReady.value = true
  const api = iframeApi()
  if (!api)
    return
  api.setAiLevel(aiLevel.value)
  if (pendingChallenge.value) {
    if (api.setChallenge(pendingChallenge.value)) {
      mode.value = 'challenge'
    }
    else {
      window.$message.error('挑战链接内容无效')
    }
  }
  else {
    api.setMode(mode.value)
  }
}

onMounted(async () => {
  window.addEventListener('message', onMessage)
  if (session.defaultEducationLevel)
    filters.education_level = session.defaultEducationLevel
  await loadSubjects()
  const shortToken = Array.isArray(route.query.c) ? route.query.c[0] : route.query.c
  const legacy = Array.isArray(route.query.challenge) ? route.query.challenge[0] : route.query.challenge
  if (shortToken) {
    try {
      const res = await gameApi.pkChallengeGet(shortToken)
      const data = res.data?.challenge
      if (!Array.isArray(data?.questions) || !data.questions.length)
        throw new Error('empty')
      pendingChallenge.value = data
      mode.value = 'challenge'
      challengeInfo.value = `来自 ${data.name || '好友'} 的挑战 · 目标 ${Number(data.score) || 0} 分`
    }
    catch (e) {
      window.$message.error(e.message || '挑战链接无效或已过期')
    }
  }
  else if (legacy) {
    // 兼容此前已发出的内嵌题目长链接
    try {
      const data = decodePayload(legacy)
      if (!Array.isArray(data?.questions) || !data.questions.length)
        throw new Error('empty')
      pendingChallenge.value = data
      mode.value = 'challenge'
      challengeInfo.value = `来自 ${data.name || '好友'} 的挑战 · 目标 ${Number(data.score) || 0} 分`
    }
    catch {
      window.$message.error('挑战链接无效或已损坏')
    }
  }
})

onUnmounted(() => window.removeEventListener('message', onMessage))
</script>

<style scoped>
.pk-frame {
  width: 100%;
  height: 78vh;
  min-height: 560px;
  border: 0;
  border-radius: 12px;
  background: #0d1424;
}
.muted {
  margin-top: 10px;
  color: var(--n-text-color-3);
  font-size: 12px;
}
@media (max-width: 768px) {
  .pk-frame {
    height: calc(100vh - 220px);
    min-height: 420px;
  }
}
</style>
