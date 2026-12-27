export const CONTENT_STATUS_META = {
  pending: { label: '待审核', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '未通过', type: 'error' },
  hidden: { label: '已隐藏', type: 'default' },
}

export const REPORT_STATUS_META = {
  open: { label: '待处理', type: 'warning' },
  resolved: { label: '已处理', type: 'success' },
  dismissed: { label: '已驳回', type: 'default' },
}

export const REPORT_REASON_META = {
  spam: '垃圾广告',
  abuse: '辱骂攻击',
  harassment: '骚扰他人',
  porn: '色情低俗',
  pornographic: '色情低俗',
  illegal: '违法违规',
  politics: '政治敏感',
  privacy: '侵犯隐私',
  copyright: '侵权抄袭',
  misinformation: '虚假信息',
  other: '其他',
}

export const TARGET_TYPE_META = {
  post: '帖子',
  comment: '回复',
  community_post: '帖子',
  community_comment: '回复',
  user: '用户',
}

export function statusLabel(status) {
  return CONTENT_STATUS_META[status]?.label || status || '-'
}

export function statusTagType(status) {
  return CONTENT_STATUS_META[status]?.type || 'default'
}

export function reportStatusLabel(status) {
  return REPORT_STATUS_META[status]?.label || status || '-'
}

export function reportStatusTagType(status) {
  return REPORT_STATUS_META[status]?.type || 'default'
}

export function reasonLabel(reason) {
  return REPORT_REASON_META[reason] || reason || '-'
}

export function targetTypeLabel(type) {
  return TARGET_TYPE_META[type] || type || '-'
}

export function authorName(row) {
  return row?.nickname || row?.username || (row?.user_id ? `用户 ${row.user_id}` : '-')
}
