// 知识点学习：前端共享常量（学生端与管理端共用）
export const KNOWLEDGE_SUBJECTS = ['数学', '化学', '物理', '生物']

export const KNOWLEDGE_SUBJECT_OPTIONS = KNOWLEDGE_SUBJECTS.map(value => ({ label: value, value }))

export const KNOWLEDGE_LEVELS = [
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]

export const KNOWLEDGE_GRADES = [
  { label: '七年级', value: 'grade7', level: 'junior' },
  { label: '八年级', value: 'grade8', level: 'junior' },
  { label: '九年级', value: 'grade9', level: 'junior' },
  { label: '高一', value: 'high1', level: 'senior' },
  { label: '高二', value: 'high2', level: 'senior' },
  { label: '高三', value: 'high3', level: 'senior' },
]

export const KNOWLEDGE_MATERIAL_TYPES = [
  { label: '文字讲解', value: 'text' },
  { label: '补充阅读', value: 'reading' },
  { label: '动画', value: 'animation' },
  { label: '视频', value: 'video' },
  { label: '语音总结', value: 'audio' },
]

export const KNOWLEDGE_EXPLANATION_TYPES = [
  { label: '文字讲解', value: 'text' },
  { label: '视频链接', value: 'video' },
  { label: '音频链接', value: 'audio' },
]

const materialTypeMap = Object.fromEntries(KNOWLEDGE_MATERIAL_TYPES.map(item => [item.value, item.label]))
const explanationTypeMap = Object.fromEntries(KNOWLEDGE_EXPLANATION_TYPES.map(item => [item.value, item.label]))
const gradeMap = Object.fromEntries(KNOWLEDGE_GRADES.map(item => [item.value, item.label]))
const levelMap = Object.fromEntries(KNOWLEDGE_LEVELS.map(item => [item.value, item.label]))

export function knowledgeGradeLabel(value) {
  return gradeMap[value] || ''
}

export function knowledgeLevelLabel(value) {
  return levelMap[value] || '初中'
}

export function knowledgeTextbookVersionText(item) {
  const versions = Array.isArray(item?.textbook_versions)
    ? item.textbook_versions.filter(Boolean)
    : []
  if (versions.length)
    return versions.join(' / ')
  return item?.textbook_version || ''
}

export function knowledgeMaterialTypeLabel(value) {
  return materialTypeMap[value] || '学习资料'
}

export function knowledgeExplanationTypeLabel(value) {
  return explanationTypeMap[value] || '讲解'
}

export function knowledgeGradesForLevel(level) {
  if (!level)
    return KNOWLEDGE_GRADES
  return KNOWLEDGE_GRADES.filter(item => item.level === level)
}

export function knowledgeSubjectTagType(subject) {
  return { 数学: 'info', 化学: 'success', 物理: 'warning', 生物: 'error' }[subject] || 'default'
}

export function knowledgeMaterialIcon(type) {
  return { text: '📝', reading: '📖', animation: '🎞️', video: '🎬', audio: '🎧' }[type] || '📎'
}

export function knowledgeStatusLabel(status) {
  return status === 'published' ? '已发布' : '草稿'
}

export function knowledgeExplanationStatusLabel(status) {
  return { pending: '待审核', approved: '已通过', rejected: '已退回' }[status] || status || '未知'
}

export function isInternalMediaUrl(value) {
  return /^\/api\.php\?action=knowledge_media&token=[a-f0-9]{32}(?:&format=hls)?$/.test(String(value || '').trim())
}

function isHlsMediaUrl(value) {
  const url = String(value || '').trim()
  return /\.m3u8(?:[?#]|$)/i.test(url) || /[?&](?:format|type)=hls(?:&|$)/i.test(url)
}

export function isPlayableMediaUrl(value) {
  const url = String(value || '').trim()
  return isInternalMediaUrl(url)
    || isHlsMediaUrl(url)
    || /\.(?:mp4|webm|ogv|mov|m4v|mp3|m4a|aac|wav|ogg|flac|opus)(?:[?#]|$)/i.test(url)
}

export async function waitTranscode(jobId, transcodeStatus) {
  if (!jobId)
    throw new Error('缺少转码任务')
  for (let i = 0; i < 300; i++) {
    await new Promise(resolve => setTimeout(resolve, 2000))
    const result = await transcodeStatus(jobId)
    const status = result.data || {}
    if (status.status === 'done') {
      if (!status.url)
        throw new Error('转码完成但没有播放地址')
      return status.url
    }
    if (status.status === 'failed')
      throw new Error(status.error || '媒体转码失败')
  }
  throw new Error('转码超时，请稍后重试')
}

export function formatStudyTime(value) {
  const raw = String(value || '').trim()
  if (!raw)
    return ''
  const date = new Date(`${raw.replace(' ', 'T')}Z`)
  if (Number.isNaN(date.getTime()))
    return raw.slice(0, 16)
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
