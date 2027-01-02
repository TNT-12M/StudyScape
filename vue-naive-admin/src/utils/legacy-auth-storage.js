// 旧版 Pinia 持久化的 auth store、独立的 Bearer 键及 OCR 导出曾读取的旧 token 键。
// 仅删除遗留认证数据，不影响主题、偏好、草稿等其他本地存储。
export const LEGACY_AUTH_STORAGE_KEYS = ['vue-naivue-admin_auth', 'accessToken', 'token']

export function purgeLegacyAuthStorage() {
  for (const storageName of ['localStorage', 'sessionStorage']) {
    try {
      const storage = globalThis[storageName]
      if (!storage)
        continue
      for (const key of LEGACY_AUTH_STORAGE_KEYS)
        storage.removeItem(key)
    }
    catch {
      // 浏览器禁用存储或处于受限上下文时，不影响登录与会话初始化。
    }
  }
}
