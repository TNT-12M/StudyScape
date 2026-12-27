/**
 * 通用展示格式化工具（跨页面复用，避免各处重复实现）
 */

/** 字节数 → 人类可读大小（B / KB / MB / GB） */
export function formatFileSize(value) {
  let size = Number(value) || 0
  const units = ['B', 'KB', 'MB', 'GB']
  let index = 0
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index += 1
  }
  return `${size.toFixed(index ? 1 : 0)} ${units[index]}`
}

/** 选项下标 → 字母（0 → A） */
export function optionLetter(index) {
  return String.fromCharCode(65 + (Number(index) || 0))
}

/** 资料需求状态 → NTag type */
export function materialRequestTagType(status) {
  if (status === 'fulfilled')
    return 'success'
  if (status === 'processing')
    return 'warning'
  if (status === 'rejected')
    return 'error'
  return 'info'
}
