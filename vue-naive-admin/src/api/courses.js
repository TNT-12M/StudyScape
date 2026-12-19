import { phpAction } from '@/api/php'

const get = (action, payload = {}) => phpAction(action, payload, { method: 'GET' })
const post = (action, payload = {}) => phpAction(action, payload)

export const courseApi = {
  // 用户端
  list: payload => get('course_list', payload),
  detail: id => get('course_detail', { id }),
  lesson: lessonId => get('course_lesson', { lesson_id: lessonId }),
  saveProgress: payload => post('course_progress_save', payload),
  practiceStart: lessonId => post('course_practice_start', { lesson_id: lessonId }),
  myLearning: () => get('course_my_learning'),

  // 管理端
  adminList: payload => get('admin_course_list', payload),
  adminGet: id => get('admin_course_get', { id }),
  adminSave: payload => post('admin_course_save', payload),
  adminDelete: payload => post('admin_course_delete', payload),
  adminLessonSave: payload => post('admin_course_lesson_save', payload),
  adminLessonDelete: id => post('admin_course_lesson_delete', { id }),
  adminProgress: courseId => get('admin_course_progress_list', { course_id: courseId }),
}
