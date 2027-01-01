<template>
  <AppPage full>
    <div ref="hostRef" class="book-host" :class="{ 'is-mobile': isMobile, 'is-focus-mobile': focusMode }">
      <div v-if="!isMobile" class="book-toolbar">
        <div class="book-toolbar-main">
          <strong>有机化学 · 3D 立体书</strong>
          <n-tag v-if="chapterTitle" size="small" type="info" :bordered="false">
            {{ chapterTitle }}
          </n-tag>
        </div>
        <n-space align="center" :size="8">
          <n-tag size="small" :type="syncTag.type" :bordered="false">
            {{ syncTag.text }}
          </n-tag>
          <n-button size="small" @click="reload">
            刷新
          </n-button>
          <n-button size="small" type="primary" @click="openNew">
            新窗口打开
          </n-button>
        </n-space>
      </div>
      <div v-if="isMobile || focusMode" class="book-mobilebar">
        <span class="bm-sync-dot" :class="syncDotClass" :title="syncTag.text" :aria-label="syncTag.text" role="status" />
        <span class="bm-chapter" :title="chapterTitle">{{ chapterTitle || '有机化学 · 3D 立体书' }}</span>
        <button v-if="!focusMode" type="button" class="bm-btn bm-icon" aria-label="刷新立体书" title="刷新" @click="reload">
          ↻
        </button>
        <button type="button" class="bm-btn bm-focus" @click="toggleFocus">
          {{ focusMode ? '退出全屏' : '全屏' }}
        </button>
      </div>
      <div class="book-frame-wrap">
        <iframe
          ref="frameRef"
          :src="src"
          class="book-frame"
          title="有机化学 3D 立体书"
          allow="autoplay; fullscreen; clipboard-write"
          @load="onFrameLoad"
        />
      </div>
    </div>
  </AppPage>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { bookApi } from '@/api/books'
import { useIsMobile } from '@/composables/useIsMobile'

// 立体书（public/apps/organic-book/index.html，Clayden 1298 页全书）在 iframe 内以 ?embed=1 运行，
// 通过 postMessage 与宿主交换进度；协议 v1（book:ready / book:spread / book:progress ↔
// book:progress:set / book:goto / book:ping），spread 形如 pdf-16，correct 为 3894 题 qid 字典。
const BOOK_SOURCE = 'organic-book'
const HOST_SOURCE = 'xuebu'
const SPREAD_PATTERN = /^[a-z0-9-]{1,32}$/i
const SAVE_DEBOUNCE = 1200

const route = useRoute()
const { isMobile } = useIsMobile()

const standaloneUrl = `${import.meta.env.BASE_URL}apps/organic-book/index.html`
const src = `${standaloneUrl}?embed=1`

const frameRef = ref(null)
const hostRef = ref(null)
const focusMode = ref(false)
const chapterTitle = ref('')
const hydrated = ref(false)
const saving = ref(false)
const savedOnce = ref(false)
const syncFailed = ref(false)

let saveTimer = 0
let hydrating = false
let readyHandled = false
let lastCorrect = {}
let lastSpread = ''

const syncTag = computed(() => {
  if (syncFailed.value)
    return { type: 'warning', text: '云端未同步 · 当前为本机进度' }
  if (saving.value)
    return { type: 'default', text: '正在同步到云端…' }
  if (savedOnce.value)
    return { type: 'success', text: '云端已同步' }
  if (hydrated.value)
    return { type: 'success', text: '已读取云端进度' }
  return { type: 'default', text: '正在加载进度…' }
})
const syncDotClass = computed(() => ({
  warn: syncFailed.value,
  busy: !syncFailed.value && saving.value,
  ok: !syncFailed.value && !saving.value && (hydrated.value || savedOnce.value),
}))

async function toggleFocus() {
  focusMode.value = !focusMode.value
  await nextTick()
  // iframe 尺寸变化后主动触发一次 resize，让 3D 画布与单页镜头立即按新视口重算
  try {
    frameRef.value?.contentWindow?.dispatchEvent(new Event('resize'))
  }
  catch { /* 跨源忽略 */ }
}

function onKeydown(e) {
  if (e.key === 'Escape' && focusMode.value)
    toggleFocus()
}

function post(type, payload = {}) {
  frameRef.value?.contentWindow?.postMessage({ source: HOST_SOURCE, type, payload }, window.location.origin)
}

function querySpread() {
  const raw = Array.isArray(route.query.spread) ? route.query.spread[0] : route.query.spread
  return typeof raw === 'string' && SPREAD_PATTERN.test(raw) ? raw : ''
}

function normalizeCorrect(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

// 握手后拉取云端进度：整体覆盖立体书（切换账号不会残留上一位用户的进度）
async function hydrate(payload) {
  hydrating = true
  hydrated.value = false
  syncFailed.value = false
  lastCorrect = normalizeCorrect(payload?.correct)
  let target = querySpread()
  try {
    const res = await bookApi.progressGet()
    const data = res.data || {}
    lastCorrect = normalizeCorrect(data.correct)
    post('book:progress:set', { correct: lastCorrect })
    if (!target && typeof data.last_spread === 'string' && SPREAD_PATTERN.test(data.last_spread))
      target = data.last_spread
  }
  catch {
    // 接口不可用（弱网 / 新接口未部署）时保留立体书本机进度，不阻塞使用
    syncFailed.value = true
  }
  finally {
    if (target)
      post('book:goto', { spread: target })
    hydrated.value = true
    savedOnce.value = false
    hydrating = false
  }
}

function scheduleSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(flushSave, SAVE_DEBOUNCE)
}

async function flushSave() {
  clearTimeout(saveTimer)
  saveTimer = 0
  if (!hydrated.value)
    return
  saving.value = true
  try {
    await bookApi.progressSave({ correct: lastCorrect, last_spread: lastSpread })
    savedOnce.value = true
    syncFailed.value = false
  }
  catch {
    syncFailed.value = true
  }
  finally {
    saving.value = false
  }
}

function onFrameLoad() {
  // 先落库防抖中的进度，再准备重新握手
  if (saveTimer)
    flushSave()
  hydrated.value = false
  readyHandled = false
  chapterTitle.value = ''
  // 立体书 init() 是同步执行的，book:ready 可能早于 iframe 的 load 事件到达；
  // 这里主动 ping 一次：已就绪的立体书立刻回 book:ready，未就绪的会在初始化完成后自行上报。
  post('book:ping')
}

function handleReady(payload) {
  if (hydrating || readyHandled)
    return // 同一次初始化只做一次云端同步（ping 应答与主动上报可能各来一条）
  readyHandled = true
  hydrate(payload)
}

function onMessage(e) {
  if (e.origin !== window.location.origin)
    return
  if (e.source !== frameRef.value?.contentWindow)
    return
  const data = e.data
  if (!data || data.source !== BOOK_SOURCE || typeof data.type !== 'string')
    return
  const payload = data.payload || {}
  if (data.type === 'book:ready') {
    handleReady(payload)
    return
  }
  if (data.type === 'book:spread') {
    chapterTitle.value = payload.chapterTitle || ''
    if (typeof payload.id === 'string' && SPREAD_PATTERN.test(payload.id))
      lastSpread = payload.id
    if (hydrated.value)
      scheduleSave()
    return
  }
  if (data.type === 'book:progress') {
    lastCorrect = normalizeCorrect(payload.correct)
    if (hydrated.value)
      scheduleSave()
  }
}

function reload() {
  frameRef.value?.contentWindow?.location?.reload()
}

function openNew() {
  window.open(standaloneUrl, '_blank', 'noopener')
}

onMounted(() => {
  window.addEventListener('message', onMessage)
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  window.removeEventListener('message', onMessage)
  window.removeEventListener('keydown', onKeydown)
  // 离开页面前把防抖中的进度立即落库
  if (saveTimer)
    flushSave()
})
</script>

<style scoped>
.book-host {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.book-toolbar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--app-fill-soft);
  border: 1px solid var(--n-border-color);
}
.book-toolbar-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.book-toolbar-main strong {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.book-frame-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  border-radius: 12px;
  overflow: hidden;
  background: #e7e0d4;
  box-shadow: 0 1px 3px rgba(15, 32, 25, 0.08);
}
.book-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  border: 0;
}
.book-host.is-mobile {
  gap: 0;
}
.book-host.is-mobile .book-frame-wrap {
  border-radius: 0;
  box-shadow: none;
}
.book-mobilebar {
  flex: 0 0 36px;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  background: #f4eee2;
  border-bottom: 1px solid rgba(20, 63, 57, 0.12);
  user-select: none;
}
.bm-sync-dot {
  flex: 0 0 7px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #c9a23f;
}
.bm-sync-dot.ok {
  background: #22a06b;
}
.bm-sync-dot.warn {
  background: #e0811f;
}
.bm-sync-dot.busy {
  background: #2b8ad6;
}
.bm-chapter {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  font-weight: 700;
  color: #143f39;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bm-btn {
  flex: 0 0 auto;
  height: 26px;
  min-width: 30px;
  padding: 0 9px;
  border: 1px solid rgba(20, 63, 57, 0.18);
  border-radius: 999px;
  background: #fffdf8;
  color: #143f39;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
}
.bm-btn.bm-focus {
  background: #0e5f57;
  color: #fff8e8;
  border-color: transparent;
}
.book-host.is-focus-mobile {
  position: fixed;
  inset: 0;
  z-index: 2000;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  background: #f4eee2;
  padding-top: env(safe-area-inset-top, 0px);
  padding-left: env(safe-area-inset-left, 0px);
  padding-right: env(safe-area-inset-right, 0px);
}
.book-host.is-focus-mobile .book-mobilebar {
  flex: 0 0 calc(40px + env(safe-area-inset-top, 0px));
  height: calc(40px + env(safe-area-inset-top, 0px));
  padding-top: env(safe-area-inset-top, 0px);
}
@media (max-height: 500px) and (orientation: landscape) {
  .book-mobilebar {
    flex: 0 0 28px;
    height: 28px;
    padding: 0 6px;
  }
  .book-mobilebar .bm-btn {
    height: 22px;
    font-size: 11px;
    min-width: 26px;
    padding: 0 7px;
  }
  .book-host.is-focus-mobile .book-mobilebar {
    flex: 0 0 calc(30px + env(safe-area-inset-top, 0px));
    height: calc(30px + env(safe-area-inset-top, 0px));
    padding-top: env(safe-area-inset-top, 0px);
  }
}
</style>
