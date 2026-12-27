/**
 * 读取 CSS 自定义属性的实际计算值。
 *
 * 为什么需要：ECharts 的配置项是 JS 值，交给 zrender/Canvas 渲染，
 * 不会像 DOM CSS 那样解析 `var(...)`。直接把 'var(--app-text-2)' 传给 ECharts
 * 只会得到 undefined（表现为默认色或错误色）。要在 JS 里用主题色，必须先
 * 通过 getComputedStyle 取出真实颜色字符串。
 *
 * @param {string} name     CSS 变量名，例如 '--app-text-2'
 * @param {string} fallback 取不到时的兜底颜色
 * @returns {string} 形如 'rgb(51, 54, 57)' 的颜色值
 */
export function readCssVar(name, fallback = '') {
  if (typeof window === 'undefined' || !name)
    return fallback
  const fromBody = getComputedStyle(document.body).getPropertyValue(name).trim()
  if (fromBody)
    return fromBody
  const fromRoot = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return fromRoot || fallback
}

/**
 * 生成一个「随明暗主题重算」的取色函数。
 *
 * computed 不会追踪 CSS 变量的变化，因此把响应式的 isDark 显式读一次作为依赖，
 * 主题切换时图表配置才会重新计算并拿到新的颜色。
 *
 * @param {() => boolean} isDark 返回当前是否暗色的响应式取值
 * @returns {(name: string, fallback?: string) => string} 随主题重算的取色函数
 */
export function createThemeColorReader(isDark) {
  return (name, fallback = '') => {
    // 显式依赖：主题切换时触发调用方 computed 重算
    void (typeof isDark === 'function' ? isDark() : false)
    return readCssVar(name, fallback)
  }
}
