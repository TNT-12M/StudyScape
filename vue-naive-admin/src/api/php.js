import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_PHP_API_URL || '/api.php',
  timeout: 30000,
  withCredentials: true,
})

// 大文件入口：与普通接口分离，Nginx 单独放宽到 50MB
const bigApi = axios.create({
  baseURL: import.meta.env.VITE_UPLOAD_URL || '/upload.php',
  timeout: 180000,
  withCredentials: true,
})

// 只有这些 action 走大文件入口
const BIG_UPLOAD_ACTIONS = new Set([
  'ocr_batch_create',
  'ocr_batch_import_json',
  'ocr_batch_commit',
  'import_questions_json',
  'import_special_questions_json',
  'material_upload',
  'material_extract',
  'knowledge_upload_media',
  'ai_assistant',
])

let csrfToken = ''

function appendValue(form, key, value) {
  if (value === undefined || value === null)
    return
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    form.append(key, value)
    return
  }
  if (typeof value === 'object') {
    form.append(key, JSON.stringify(value))
    return
  }
  form.append(key, String(value))
}

function toFormData(action, payload = {}, includeCsrf = true) {
  const form = new FormData()
  form.append('action', action)
  if (includeCsrf && csrfToken)
    form.append('csrf_token', csrfToken)
  Object.entries(payload).forEach(([key, value]) => appendValue(form, key, value))
  return form
}

function installResponseInterceptors(client) {
  client.interceptors.response.use(
    (response) => {
      const body = response.data
      if (body && typeof body === 'object' && body.csrf_token)
        csrfToken = body.csrf_token
      if (body && typeof body === 'object' && 'success' in body) {
        if (!body.success) {
          const error = new Error(body.message || '请求失败')
          error.response = response
          error.legacy = body
          handleAuthExpired(error.message)
          throw error
        }
        return body
      }
      return body
    },
    (error) => {
      if (error.response?.status === 413) {
        const data = error.response.data
        error.message = (data && typeof data === 'object' && data.message)
          ? data.message
          : '文件超过服务器上传上限（普通接口 2MB，题库/资料/OCR 为 50MB），请压缩或分批提交'
      }
      else if (!error.response) {
        error.message = '网络连接失败，请检查网络后重试'
      }
      return Promise.reject(error)
    },
  )
}
installResponseInterceptors(api)
installResponseInterceptors(bigApi)

// 会话过期时给出明确提示并回到登录页，避免用户只看到一串「请先登录」
function handleAuthExpired(message) {
  if (!/请先登录|会话已失效|登录已过期/.test(String(message || '')))
    return
  const hash = String(window.location.hash || '')
  if (/^#\/(?:login|welcome)/.test(hash))
    return
  try {
    window.$message?.warning('登录已过期，请重新登录')
  }
  catch {}
  window.location.hash = '#/login'
}

export async function phpAction(action, payload = {}, options = {}) {
  const method = (options.method || 'POST').toUpperCase()
  const bypassCsrf = options.bypassCsrf === true
  const timeout = options.timeout || (BIG_UPLOAD_ACTIONS.has(action) ? 180000 : 30000)
  // 大文件类 action 走 /upload.php，其余仍走 /api.php
  const client = BIG_UPLOAD_ACTIONS.has(action) ? bigApi : api
  if (method === 'GET') {
    const response = await client.get('', {
      params: { action, ...payload },
      timeout,
    })
    return response
  }
  return client.post('', toFormData(action, payload, !bypassCsrf), { timeout })
}

export async function phpStreamPost(action, payload = {}, options = {}) {
  const url = BIG_UPLOAD_ACTIONS.has(action)
    ? (import.meta.env.VITE_UPLOAD_URL || '/upload.php')
    : (import.meta.env.VITE_PHP_API_URL || '/api.php')
  const response = await fetch(url, {
    method: 'POST',
    body: toFormData(action, payload, options.bypassCsrf !== true),
    credentials: 'include',
    signal: options.signal,
  })
  if (!response.ok) {
    const text = await response.text()
    let message = `请求失败（${response.status}）`
    try {
      message = JSON.parse(text)?.message || message
    }
    catch {
      if (text.trim())
        message = text.trim()
    }
    handleAuthExpired(message)
    throw new Error(message)
  }
  if (!response.body)
    throw new Error('当前浏览器不支持流式响应')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const dispatch = (line) => {
    if (!line.trim())
      return
    let event
    try {
      event = JSON.parse(line)
    }
    catch {
      throw new Error('服务器返回了无效的流式数据')
    }
    if (event.csrf_token)
      csrfToken = event.csrf_token
    if (event.success === false) {
      handleAuthExpired(event.message)
      throw new Error(event.message || '请求失败')
    }
    if (!event.type)
      throw new Error('服务器返回了无效的流式数据')
    options.onEvent?.(event)
  }

  while (true) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    lines.forEach(dispatch)
    if (done)
      break
  }
  dispatch(buffer)
}

export function getCaptchaUrl() {
  return `${import.meta.env.VITE_PHP_API_URL || '/api.php'}?action=captcha&t=${Date.now()}`
}

export function clearPhpSessionState() {
  csrfToken = ''
}

export function getCsrfToken() {
  return csrfToken
}

export default phpAction
