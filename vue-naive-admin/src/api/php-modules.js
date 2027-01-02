import phpAction, { phpStreamPost } from './php'

export const phpAuthApi = {
  login: data => phpAction('login', data, { bypassCsrf: true }),
  register: data => phpAction('register', data, { bypassCsrf: true }),
  logout: () => phpAction('logout'),
  checkSession: () => phpAction('check_session', {}, { bypassCsrf: true }),
  // 滑动验证码（auth 通用，purpose 区分 session：register / forgot_email / reset）
  authCaptcha: purpose => phpAction('auth_captcha', { purpose }, { bypassCsrf: true }),
  captchaVerify: data => phpAction('captcha_verify', data),
  sendEmailCode: data => phpAction('send_email_code', data, { bypassCsrf: true }),
  lookupResetEmail: data => phpAction('lookup_reset_email', data, { bypassCsrf: true }),
  resetPassword: data => phpAction('reset_password', data, { bypassCsrf: true }),
}

export const phpAiApi = {
  status: () => phpAction('ai_status', {}, { method: 'GET' }),
  conversations: () => phpAction('ai_conversations', {}, { method: 'GET' }),
  conversation: id => phpAction('ai_conversation', { id }, { method: 'GET' }),
  create: data => phpAction('ai_conversation_create', data),
  remove: id => phpAction('ai_conversation_delete', { id }),
  chat: (data, options = {}) => phpStreamPost('ai_chat', data, options),
  assistant: (data, options = {}) => phpStreamPost('ai_assistant', data, options),
  // AI 悬浮球规划助手（NDJSON：delta/card/action/done，登录即可用，不占答疑配额）
  agentPlan: (data, options = {}) => phpStreamPost('ai_agent_plan', data, options),
}

export const phpAdminAiApi = {
  get: () => phpAction('admin_ai_config', {}, { method: 'GET' }),
  save: data => phpAction('admin_ai_config_save', data),
  fetchModels: data => phpAction('admin_ai_models', data),
}

export const phpVisitApi = {
  record: () => phpAction('record_visit', {}, { bypassCsrf: true }),
}

export const phpPublicApi = {
  overview: () => phpAction('public_overview', {}, { bypassCsrf: true }),
}

export const phpProfileApi = {
  update: data => phpAction('update_profile', data),
  uploadAvatar: data => phpAction('avatar_upload', data),
  changePassword: data => phpAction('change_password', data),
}

export const phpDashboardApi = {
  get: () => phpAction('get_dashboard'),
}

export const phpCheckinApi = {
  status: () => phpAction('checkin_status', {}, { bypassCsrf: true }),
  captcha: () => phpAction('checkin_captcha', {}, { bypassCsrf: true }),
  submit: data => phpAction('checkin_submit', data),
}

export const phpQuestionApiKeyApi = {
  list: () => phpAction('api_key_list'),
  create: data => phpAction('api_key_create', data),
  updatePermissions: data => phpAction('api_key_permissions_update', data),
  toggle: data => phpAction('api_key_toggle', data),
  deleteLogs: data => phpAction('question_api_delete_logs', data),
}

export const phpQuestionsApi = {
  stats: () => phpAction('question_stats'),
  subjects: data => phpAction('get_subjects', data, { bypassCsrf: true }),
  list: data => phpAction('list_questions', data, { bypassCsrf: true }),
  get: (id, data = {}) => phpAction('get_question', { id, ...data }, { bypassCsrf: true }),
  add: data => phpAction('add_question', data),
  update: data => phpAction('update_question', data),
  remove: id => phpAction('delete_question', { id }),
  importJson: data => phpAction('import_questions_json', data),
  importSpecial: data => phpAction('import_special_questions_json', data, { timeout: 600000 }),
  specialImportProgress: job_id => phpAction('get_special_import_progress', { job_id }),
  bulkMove: data => phpAction('bulk_move_questions', data),
  bulkCategory: data => phpAction('bulk_update_question_category', data),
  bulkSubject: data => phpAction('bulk_update_question_subject', data),
  bulkRemove: data => phpAction('bulk_delete_questions', data),
  importOcr: data => phpAction('import_questions_json', data),
  qualityScanAll: () => phpAction('quality_scan_all', {}, { timeout: 180000 }),
  qualityTrash: data => phpAction('quality_trash', data),
}

export const phpPapersApi = {
  list: data => phpAction('paper_list', data, { bypassCsrf: true }),
  get: id => phpAction('paper_get', { id }, { bypassCsrf: true }),
  save: data => phpAction('paper_save', data),
  publish: paper_id => phpAction('paper_publish', { paper_id }),
  unpublish: paper_id => phpAction('paper_unpublish', { paper_id }),
  remove: paper_id => phpAction('paper_delete', { paper_id }),
}

export const phpExamApi = {
  start: paper_id => phpAction('attempt_start_exam', { paper_id }),
  get: attempt_id => phpAction('attempt_get', { attempt_id }, { bypassCsrf: true }),
  submit: data => phpAction('attempt_submit', data),
  result: attempt_id => phpAction('attempt_result', { attempt_id }, { bypassCsrf: true }),
  selfGrade: data => phpAction('attempt_self_grade', data),
  mine: () => phpAction('attempt_list_mine', {}, { bypassCsrf: true }),
}

export const phpPracticeApi = {
  subjects: data => phpAction('practice_subjects', data, { bypassCsrf: true }),
  start: data => phpAction('practice_start', data),
  submit: data => phpAction('practice_submit', data),
  result: attempt_id => phpAction('practice_result', { attempt_id }, { bypassCsrf: true }),
  selfGrade: data => phpAction('practice_self_grade', data),
}

// 自由组卷（学生自建试卷）与疯狂刷题（逐题即时判分）
export const phpFreePaperApi = {
  // 试题栏选题：仅返回题面与元信息，不返回答案/解析
  bank: data => phpAction('paper_bank_list', data, { bypassCsrf: true }),
  // 我的试卷
  mine: () => phpAction('free_paper_list', {}, { bypassCsrf: true }),
  get: id => phpAction('free_paper_get', { id }, { bypassCsrf: true }),
  save: data => phpAction('free_paper_save', data),
  remove: paper_id => phpAction('free_paper_delete', { paper_id }),
  start: paper_id => phpAction('free_paper_start', { paper_id }),
  // 疯狂刷题
  crazyStart: data => phpAction('crazy_start', data),
  crazyGet: attempt_id => phpAction('crazy_get', { attempt_id }, { bypassCsrf: true }),
  crazyCheck: data => phpAction('crazy_check', data),
  crazyMark: data => phpAction('crazy_mark', data),
  crazyFinish: attempt_id => phpAction('crazy_finish', { attempt_id }),
}

// 知识点学习（学生端）：读接口走 CSRF 白名单，写接口仍带 CSRF
export const phpKnowledgeApi = {
  filterOptions: data => phpAction('knowledge_filter_options', data, { bypassCsrf: true }),
  learningOverview: () => phpAction('knowledge_learning_overview', {}, { bypassCsrf: true }),
  reviewList: () => phpAction('knowledge_review_list', {}, { bypassCsrf: true }),
  markStudied: knowledge_id => phpAction('knowledge_mark_studied', { knowledge_id }),
  reviewComplete: knowledge_id => phpAction('knowledge_review_complete', { knowledge_id }),
  bookmarkToggle: knowledge_id => phpAction('knowledge_bookmark_toggle', { knowledge_id }),
  bookmarkList: () => phpAction('knowledge_bookmark_list', {}, { bypassCsrf: true }),
  noteList: (knowledge_id = 0) => phpAction('knowledge_note_list', knowledge_id ? { knowledge_id } : {}, { bypassCsrf: true }),
  noteSave: data => phpAction('knowledge_note_save', data),
  noteDelete: id => phpAction('knowledge_note_delete', { id }),
  exportNotes: () => phpAction('knowledge_export_notes', {}),
  exportPoint: knowledge_id => phpAction('knowledge_export_point', { knowledge_id }),
  list: data => phpAction('knowledge_list', data, { bypassCsrf: true }),
  detail: id => phpAction('knowledge_detail', { id }, { bypassCsrf: true }),
  submitAnswer: data => phpAction('knowledge_submit_answer', data),
  explanations: (knowledge_id, data = {}) => phpAction('knowledge_explanation_list', { knowledge_id, ...data }, { bypassCsrf: true }),
  submitExplanation: data => phpAction('knowledge_explanation_submit', data),
  myExplanations: data => phpAction('knowledge_my_explanations', data, { bypassCsrf: true }),
  uploadMedia: (file, purpose = 'explanation') => phpAction('knowledge_upload_media', { file, purpose }, { timeout: 600000 }),
  mediaTicket: token => phpAction('knowledge_media_ticket', { token }),
  transcodeStatus: job_id => phpAction('knowledge_transcode_status', { job_id }),
}

// 全站错题本：用户主动收藏，每个用户独立
export const phpWrongBookApi = {
  list: data => phpAction('wrong_book_list', data, { bypassCsrf: true }),
  add: data => phpAction('wrong_book_add', data),
  addAll: (data = {}) => phpAction('wrong_book_add_all', data),
  remove: question_id => phpAction('wrong_book_remove', { question_id }),
}

// 知识点学习（内容管理员）：后端 requireContentPermission 校验
export const phpAdminKnowledgeApi = {
  list: data => phpAction('admin_knowledge_list', data),
  get: id => phpAction('admin_knowledge_get', { id }),
  save: data => phpAction('admin_knowledge_save', data),
  publish: (id, status = 'published') => phpAction('admin_knowledge_publish', { id, status }),
  batchImport: data => phpAction('admin_knowledge_batch_import', data),
  batchPublish: ids => phpAction('admin_knowledge_batch_publish', { ids }),
  batchLink: data => phpAction('admin_knowledge_batch_link', data),
  coverage: () => phpAction('admin_knowledge_coverage', {}),
  transcodeStatus: phpKnowledgeApi.transcodeStatus,
  explanationList: data => phpAction('admin_knowledge_explanation_list', data),
  reviewExplanation: data => phpAction('admin_knowledge_explanation_review', data),
  uploadMedia: (file, purpose = 'material') => phpAction('knowledge_upload_media', { file, purpose }, { timeout: 600000 }),
}

export const phpMaterialsApi = {
  list: data => phpAction('material_list', data, { bypassCsrf: true }),
  upload: data => phpAction('material_upload', data, { timeout: 120000 }),
  update: data => phpAction('material_update', data),
  remove: id => phpAction('material_delete', { id }),
  token: id => phpAction('material_get_token', { id }),
  downloadUrl: token => `${import.meta.env.VITE_PHP_API_URL || '/api.php'}?action=material_download&token=${encodeURIComponent(token)}`,
  categoryList: data => phpAction('material_category_list', data, { bypassCsrf: true }),
  categoryAdd: data => phpAction('material_category_add', data),
  categoryUpdate: data => phpAction('material_category_update', data),
  categoryRemove: id => phpAction('material_category_delete', { id }),
  extract: data => phpAction('material_extract', data, { timeout: 60000 }), // zip → 清单
  batchConfirm: data => phpAction('material_batch_confirm', data, { timeout: 120000 }), // 批量入库
}

// 资料需求反馈
export const phpMaterialRequestApi = {
  submit: data => phpAction('material_request_submit', data),
  mine: data => phpAction('material_request_list_mine', data, { bypassCsrf: true }),
  list: data => phpAction('admin_material_request_list', data),
  update: data => phpAction('admin_material_request_update', data),
}

export const phpOcrApi = {
  create: data => phpAction('ocr_batch_create', data),
  importJson: data => phpAction('ocr_batch_import_json', data),
  list: data => phpAction('ocr_batch_list', data),
  get: batch_id => phpAction('ocr_batch_get', { batch_id }),
  retry: batch_id => phpAction('ocr_batch_retry', { batch_id }),
  remove: batch_id => phpAction('ocr_batch_delete', { batch_id }),
  commit: data => phpAction('ocr_batch_commit', data),
  setMeta: data => phpAction('ocr_batch_set_meta', data),
  // 下载 AI 提示词纯文本 (返回文件下载, 不走 phpAction JSON 封装)
  export: (batch_id) => {
    const baseURL = `${import.meta.env.VITE_API_BASE || '/api.php'}?action=ocr_batch_export`
    const url = `${baseURL}&batch_id=${encodeURIComponent(batch_id)}&t=${Date.now()}`
    // 管理员会话由浏览器随同源导航自动携带（HttpOnly Cookie），不把任何令牌放进 URL。
    window.location.href = url
    return Promise.resolve()
  },
}

export const phpFeedbackApi = {
  submit: data => phpAction('feedback_submit', data),
  mine: data => phpAction('feedback_list_mine', data, { bypassCsrf: true }),
  reply: data => phpAction('feedback_reply', data),
  thread: id => phpAction('feedback_thread', { id }, { bypassCsrf: true }),
}

// 用户个性化设置：壁纸 / 首次引导
export const phpSettingsApi = {
  get: () => phpAction('user_settings_get', {}, { bypassCsrf: true }),
  save: data => phpAction('user_settings_save', data),
  guideState: () => phpAction('user_guide_state', {}, { bypassCsrf: true }),
  guideDone: () => phpAction('user_guide_done'),
  // 壁纸管理（列表登录可读，上传/删除管理员）
  wallpaperList: () => phpAction('admin_wallpaper_list', {}, { bypassCsrf: true }),
  wallpaperUpload: data => phpAction('admin_wallpaper_upload', data, { timeout: 60000 }),
  wallpaperDelete: id => phpAction('admin_wallpaper_delete', { id }),
}

// 站点引导配置（仅 root）
export const phpAdminGuideApi = {
  get: () => phpAction('admin_guide_get', {}, { bypassCsrf: true }),
  save: data => phpAction('admin_guide_save', data),
}

export const phpNotificationApi = {
  list: data => phpAction('notification_list', data, { bypassCsrf: true }),
  unreadCount: scope => phpAction('notification_unread_count', scope ? { scope } : {}, { bypassCsrf: true }),
  markRead: (id, relatedId, scope) => phpAction('notification_mark_read', {
    ...(id ? { id, related_id: relatedId || 0 } : {}),
    ...(scope ? { scope } : {}),
  }),
  // 单条删除传 id，全部清空不传
  clear: (id, scope) => phpAction('notification_clear', {
    ...(id ? { id } : {}),
    ...(scope ? { scope } : {}),
  }),
}

export const phpAdminFeedbackApi = {
  list: data => phpAction('admin_feedback_list', data),
  update: data => phpAction('admin_feedback_update', data),
  thread: id => phpAction('feedback_thread', { id }, { bypassCsrf: true }),
  reply: data => phpAction('feedback_reply', data),
  adopt: (id, replyContent) => phpAction('admin_feedback_update', { id, feedback_action: 'adopt', reply_content: replyContent || '' }),
  ignore: id => phpAction('admin_feedback_update', { id, feedback_action: 'ignore' }),
  reopen: id => phpAction('admin_feedback_update', { id, feedback_action: 'reopen' }),
}

export const phpAdminAnnouncementApi = {
  list: data => phpAction('admin_announcement_list', data),
  create: data => phpAction('admin_announcement_create', data),
  update: data => phpAction('admin_announcement_update', data),
  remove: id => phpAction('admin_announcement_delete', { id }),
  publish: id => phpAction('admin_announcement_publish', { id }),
}

export const phpWritingMaterialApi = {
  public: () => phpAction('writing_material_public', {}),
  list: data => phpAction('writing_material_list', data, { method: 'GET' }),
  adminList: () => phpAction('admin_writing_material_list', {}),
  save: data => phpAction('admin_writing_material_save', data),
  remove: id => phpAction('admin_writing_material_delete', { id }),
  setMode: mode => phpAction('admin_writing_material_mode', { mode }),
}

export const phpAdminApi = {
  panel: () => phpAction('get_admin_panel'),
  accessStats: data => phpAction('admin_access_stats', data || {}, { bypassCsrf: true }),
  statistics: data => phpAction('admin_access_stats', data || {}, { bypassCsrf: true }),
  securityScanStatus: () => phpAction('security_scan_status', {}, { bypassCsrf: true }),
  securityScanQuick: () => phpAction('security_scan_quick', {}),
  securityScanForce: () => phpAction('security_scan_force', {}),
  securityScanCheck: () => phpAction('security_scan_check', {}),
  securityIpList: data => phpAction('security_ip_list', data),
  securityIpBan: ip => phpAction('security_ip_ban', { ip }),
  securityIpUnban: ip => phpAction('security_ip_unban', { ip }),
  securityIpLogs: (ip, limit = 500) => phpAction('security_ip_logs', { ip, limit }, { bypassCsrf: true }),
  createUser: data => phpAction('admin_create_user', data),
  uploadQr: data => phpAction('admin_qr_upload', data),
  uploadSiteIcon: data => phpAction('admin_site_icon_upload', data),
  toggleUser: user_id => phpAction('toggle_user', { user_id }),
  grantRoot: user_id => phpAction('grant_root', { user_id }),
  revokeRoot: user_id => phpAction('revoke_root', { user_id }),
  grantContentAdmin: user_id => phpAction('grant_content_admin', { user_id }),
  revokeContentAdmin: user_id => phpAction('revoke_content_admin', { user_id }),
  removeUser: user_id => phpAction('delete_user', { user_id }),
}

export const phpMemberApi = {
  userOptions: () => phpAction('member_user_options'),
  generate: data => phpAction('member_generate', data),
  list: data => phpAction('member_list', data),
  reveal: code_id => phpAction('member_code_reveal', { code_id }),
  revoke: code_id => phpAction('member_revoke', { code_id }),
  request: data => phpAction('member_request', data),
  preview: token => phpAction('member_confirm_preview', { token }, { bypassCsrf: true }),
  confirm: token => phpAction('member_confirm', { token }, { bypassCsrf: true }),
}

export const phpStudyApi = {
  today: () => phpAction('study_today', {}, { method: 'GET' }),
  report: days => phpAction('study_report', { days }, { method: 'GET' }),
}
