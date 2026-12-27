/**
 * 复制文本到剪贴板：优先 Clipboard API，失败时退回 execCommand。
 * @param {string} text 待复制文本
 * @returns {Promise<boolean>} 是否复制成功
 */
export async function copyToClipboard(text) {
  const value = String(text ?? '')
  if (!value)
    return false
  try {
    await navigator.clipboard.writeText(value)
    return true
  }
  catch {
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  }
}
