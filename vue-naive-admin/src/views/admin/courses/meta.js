export const levelOptions = [
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]

export const accessOptions = [
  { label: '免费', value: 'free' },
  { label: 'VIP 专区', value: 'vip' },
]

export const courseStatusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已归档', value: 'archived' },
]

export const lessonStatusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
]

export function normalizeIdList(list) {
  const seen = new Set()
  const out = []
  for (const item of list || []) {
    const id = Number(String(item).trim())
    if (!Number.isInteger(id) || id <= 0 || seen.has(id))
      continue
    seen.add(id)
    out.push(id)
  }
  return out
}
