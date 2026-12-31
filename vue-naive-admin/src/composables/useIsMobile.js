import { computed, ref } from 'vue'

/**
 * 响应式设备检测（手机 / 平板 / 桌面）
 * 判定顺序：
 *  1. URL ?mobile=1 / ?mobile=0 强制指定（会话内保持）
 *  2. 视口宽度 < 768px 一律按手机布局
 *  3. 手机 UA 或粗指针设备横屏时（宽度超过 768 但高度很矮）仍按手机布局
 *  4. 其余宽度 < 1024px 视为平板
 * 每次 resize / orientationchange 都会重新计算。
 */
const WIDTH_BREAKPOINT = 768
const TABLET_BREAKPOINT = 1024
const FORCE_KEY = 'studyscape_mobile_force'

const state = {
  isMobile: ref(false),
  isTablet: ref(false),
  width: ref(typeof window !== 'undefined' ? window.innerWidth : 1280),
  height: ref(typeof window !== 'undefined' ? window.innerHeight : 800),
  force: null, // 'mobile' | 'desktop' | null
  listenersBound: false,
}

function isPhoneUA() {
  if (typeof navigator === 'undefined')
    return false
  const ua = navigator.userAgent.toLowerCase()
  return /iphone|ipod|android.+mobile|windows phone|blackberry|opera mini|iemobile|silk/.test(ua)
}

function isCoarsePointer() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
    return false
  try {
    return window.matchMedia('(pointer: coarse)').matches
  }
  catch {
    return false
  }
}

function readForce() {
  if (typeof window === 'undefined')
    return null
  try {
    const params = new URLSearchParams(window.location.search)
    const m = params.get('mobile')
    if (m === '1' || m === 'true') {
      sessionStorage.setItem(FORCE_KEY, 'mobile')
      return 'mobile'
    }
    if (m === '0' || m === 'false') {
      sessionStorage.setItem(FORCE_KEY, 'desktop')
      return 'desktop'
    }
    const saved = sessionStorage.getItem(FORCE_KEY)
    if (saved === 'mobile' || saved === 'desktop')
      return saved
  }
  catch { /* 隐私模式下 storage 可能不可用 */ }
  return null
}

function updateFromWidth() {
  if (typeof window === 'undefined')
    return
  const w = window.innerWidth
  const h = window.innerHeight
  state.width.value = w
  state.height.value = h
  const force = state.force ?? (state.force = readForce())
  if (force) {
    state.isMobile.value = force === 'mobile'
    state.isTablet.value = force === 'mobile' ? false : w >= WIDTH_BREAKPOINT && w < TABLET_BREAKPOINT
    return
  }
  const phoneLike = isPhoneUA() || isCoarsePointer()
  // 手机横屏（如 844×390、932×430）宽度已超过 768，但仍然是手机
  const landscapePhone = phoneLike && w <= TABLET_BREAKPOINT && Math.min(w, h) < 520 && h < w
  state.isMobile.value = w < WIDTH_BREAKPOINT || landscapePhone
  state.isTablet.value = !state.isMobile.value && w < TABLET_BREAKPOINT
}

function bindListeners() {
  if (state.listenersBound || typeof window === 'undefined')
    return
  state.listenersBound = true
  let raf = 0
  const schedule = () => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(updateFromWidth)
  }
  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', schedule)
  window.visualViewport?.addEventListener('resize', schedule)
}

export function useIsMobile() {
  state.force = readForce()
  updateFromWidth()
  bindListeners()

  return {
    isMobile: computed(() => state.isMobile.value),
    isTablet: computed(() => state.isTablet.value),
    isForceMobile: computed(() => state.force === 'mobile'),
    isForceDesktop: computed(() => state.force === 'desktop'),
    width: computed(() => state.width.value),
    height: computed(() => state.height.value),
    // 工具：临时强制切换（存 sessionStorage 刷新后也保持）
    toggleForce() {
      const cur = state.force ?? (state.isMobile.value ? 'mobile' : 'desktop')
      const next = cur === 'mobile' ? 'desktop' : 'mobile'
      try {
        sessionStorage.setItem(FORCE_KEY, next)
      }
      catch { /* ignore */ }
      state.force = next
      updateFromWidth()
    },
  }
}
