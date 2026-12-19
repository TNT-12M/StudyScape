import { phpAction } from '@/api/php'

const get = (action, payload = {}) => phpAction(action, payload, { method: 'GET' })
const post = (action, payload = {}) => phpAction(action, payload)

const apiBase = () => import.meta.env.VITE_PHP_API_URL || '/api.php'

export const communityApi = {
  // 用户端
  list: payload => get('community_list', payload),
  detail: id => get('community_detail', { id }),
  createPost: payload => post('community_post_create', payload),
  deletePost: id => post('community_post_delete', { id }),
  createComment: payload => post('community_comment_create', payload),
  deleteComment: id => post('community_comment_delete', { id }),
  like: payload => post('community_like', payload),
  report: payload => post('community_report', payload),
  mine: () => get('community_my'),
  uploadImage: file => post('community_media_upload', { file }),
  imageUrl: token => `${apiBase()}?action=community_image&token=${token}`,
  userProfile: userId => get('community_user_profile', { user_id: userId }),
  follow: userId => post('community_follow', { user_id: userId }),
  followList: payload => get('community_follow_list', payload),
  block: userId => post('community_block', { user_id: userId }),
  saveBio: bio => post('community_bio_save', { bio }),
  pmUnread: () => get('community_pm_unread'),
  pmThreads: payload => get('community_pm_threads', payload),
  pmThread: payload => get('community_pm_thread', payload),
  pmSend: payload => post('community_pm_send', payload),

  // 管理端
  adminList: payload => get('admin_community_list', payload),
  adminReview: payload => post('admin_community_review', payload),
  adminReports: payload => get('admin_community_reports', payload),
  adminReportHandle: payload => post('admin_community_report_handle', payload),
  adminMute: payload => post('admin_community_mute', payload),
  adminPostSet: payload => post('admin_community_post_set', payload),
  adminStats: () => get('admin_community_stats'),
}
