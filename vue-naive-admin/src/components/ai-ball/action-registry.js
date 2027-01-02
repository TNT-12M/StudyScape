/**
 * AI 悬浮球动作白名单：前端唯一可执行的动作集合。
 * 规则：未登记的动作一律拒绝执行；readOnly:false 的动作只能由「确认卡」显式触发。
 */

const SAFE_PATH = /^\/app(?:\/[\w\-.:/]*)?$/
const ok = (message = '已完成') => ({ ok: true, message })
const deny = message => ({ ok: false, message })
function intOf(v) {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : 0
}

/** 仅允许跳到用户端 /app 下的页面，避免被诱导跳后台/外站 */
function go(ctx, path, query) {
  if (!SAFE_PATH.test(String(path || '')))
    return deny('跳转地址不在白名单内，已拒绝')
  ctx.router.push(query && typeof query === 'object' ? { path, query } : { path })
  return ok(`已打开 ${path}`)
}

/** 把 args 里的白名单键转成 query，跳到固定页面 */
function page(ctx, path, args, keys) {
  const query = {}
  keys.forEach((k) => {
    const raw = args?.[k]
    if (raw !== undefined && raw !== null && String(raw) !== '')
      query[k] = String(raw).slice(0, 80)
  })
  return go(ctx, path, Object.keys(query).length ? query : undefined)
}

export const ACTION_NAMES = [
  'navigate',
  'open_knowledge',
  'open_course',
  'open_material',
  'search_materials',
  'start_practice',
  'open_exam',
  'checkin',
  'gamification_tips',
]

export const ACTIONS = {
  navigate: {
    name: 'navigate',
    readOnly: true,
    argsSchema: { path: 'string' },
    run: (ctx, a = {}) => go(ctx, a.path, a.query),
  },
  open_knowledge: {
    name: 'open_knowledge',
    readOnly: true,
    argsSchema: { id: 'number' },
    run: (ctx, a) => {
      const id = intOf(a?.id)
      return id ? go(ctx, `/app/knowledge/${id}`) : deny('缺少知识点 id')
    },
  },
  open_course: {
    name: 'open_course',
    readOnly: true,
    argsSchema: { id: 'number' },
    run: (ctx, a) => {
      const id = intOf(a?.id)
      return id ? go(ctx, `/app/courses/${id}`) : deny('缺少课程 id')
    },
  },
  open_material: {
    name: 'open_material',
    readOnly: true,
    argsSchema: { id: 'number' },
    run: (ctx, a) => page(ctx, '/app/materials', a, ['id', 'keyword']),
  },
  search_materials: {
    name: 'search_materials',
    readOnly: true,
    argsSchema: { keyword: 'string' },
    run: (ctx, a) => page(ctx, '/app/materials', { keyword: a?.keyword ?? a?.q }, ['keyword']),
  },
  // 以下两项会产生学习/积分状态变化：确认之后也只把用户带到操作页，
  // 真正的提交（答题开始、签到滑动验证）保留在页面内由用户完成。
  start_practice: {
    name: 'start_practice',
    readOnly: false,
    argsSchema: { subject: 'string?', education_level: 'string?', count: 'number?', question_ids: 'string?' },
    run: (ctx, a) => {
      const r = page(ctx, '/app/practice', a, ['subject', 'education_level', 'count', 'question_ids'])
      return r.ok ? { ...r, message: '已到刷题页，请点「开始刷题」确认开始' } : r
    },
  },
  checkin: {
    name: 'checkin',
    readOnly: false,
    argsSchema: {},
    run: (ctx) => {
      const r = go(ctx, '/app')
      return r.ok ? { ...r, message: '签到需完成滑动验证，请到学习首页点「签到」' } : r
    },
  },
  open_exam: {
    name: 'open_exam',
    readOnly: true,
    argsSchema: { id: 'number?' },
    run: (ctx, a) => page(ctx, '/app/papers', a, ['id']),
  },
  gamification_tips: {
    name: 'gamification_tips',
    readOnly: true,
    argsSchema: {},
    run: (ctx, a) => page(ctx, '/app/games', a, ['mode']),
  },
}

/**
 * 执行入口：白名单校验 + 写操作确认校验。
 * @param {{router: object, route: object, confirmed?: boolean}} ctx
 */
export async function runAction(ctx, name, args) {
  const key = String(name || '')
  const def = Object.hasOwn(ACTIONS, key) ? ACTIONS[key] : null
  if (!def)
    return deny(`动作「${key || '未命名'}」不在白名单内，已拒绝执行`)
  if (!def.readOnly && !ctx?.confirmed)
    return deny('该操作会修改学习状态，请先点击卡片上的「确认执行」')
  try {
    return await def.run(ctx, args || {})
  }
  catch (e) {
    return deny(e?.message || '动作执行失败')
  }
}

export function isAllowed(name) {
  return Object.hasOwn(ACTIONS, String(name || ''))
}
