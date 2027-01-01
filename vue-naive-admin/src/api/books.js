import { phpAction } from '@/api/php'

const get = (action, payload = {}) => phpAction(action, payload, { method: 'GET' })
const post = (action, payload = {}) => phpAction(action, payload)

export const bookApi = {
  /** 读取当前登录用户的立体书进度：{ correct: { qid: true }, last_spread } */
  progressGet: () => get('book_progress_get'),
  /** 保存立体书进度（整体覆盖）：{ correct, last_spread } */
  progressSave: payload => post('book_progress_save', payload),
}
