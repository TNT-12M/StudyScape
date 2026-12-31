// 口令强度策略：与后端 passwordPolicyError() 同一口径，仅作前端预检，最终以服务端校验为准。
// 规则：8–128 位；不得是常见弱口令 / 纯重复字符 / 纯连续序列；不得与用户名或邮箱相同（用户名 ≥ 4 位时也不得包含用户名）；
// 少于 12 位时需同时含两类以上字符（字母 / 数字 / 符号），12 位以上视为口令短语不强制组合。
const WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '87654321',
  '88888888',
  '00000000',
  '11111111',
  'password',
  'password1',
  'password123',
  'p@ssw0rd',
  'passw0rd',
  'qwerty123',
  'qwertyuiop',
  '1q2w3e4r',
  'q1w2e3r4',
  '1qaz2wsx',
  'abc12345',
  'abcd1234',
  'a1234567',
  'a12345678',
  'iloveyou',
  'admin123',
  'admin888',
  'welcome1',
  'letmein1',
  'woaini520',
  'woaini1314',
  'studyscape',
  'xuejing123',
  'xuebu123',
])

/**
 * @param {string} password 新口令
 * @param {string} [username] 用户名（可空）
 * @param {string} [email] 邮箱（可空）
 * @returns {string|null} 不通过时返回提示文案，通过返回 null
 */
export function passwordPolicyError(password, username = '', email = '') {
  const value = String(password ?? '')
  const length = Array.from(value).length
  if (length < 8)
    return '密码至少 8 位'
  if (length > 128)
    return '密码过长（最多 128 位）'
  const lower = value.toLowerCase()
  if (WEAK_PASSWORDS.has(lower))
    return '密码过于简单，请换一个更难猜的密码'
  // 纯重复字符（aaaaaaaa）或整串是递增序列（abcdefgh / 12345678 等）
  if (/^(.)\1+$/su.test(value))
    return '密码过于简单，请换一个更难猜的密码'
  if (/^[a-z0-9]{8,}$/.test(lower) && '0123456789abcdefghijklmnopqrstuvwxyz'.includes(lower))
    return '密码过于简单，请换一个更难猜的密码'
  const name = String(username ?? '').trim().toLowerCase()
  if (name && (lower === name || (Array.from(name).length >= 4 && lower.includes(name))))
    return '密码不能与用户名相同或包含用户名'
  const mail = String(email ?? '').trim().toLowerCase()
  if (mail) {
    const mailLocal = mail.split('@')[0]
    if (lower === mail || (mailLocal && lower === mailLocal))
      return '密码不能与邮箱相同'
  }
  if (length < 12) {
    let classes = 0
    if (/\p{L}/u.test(value))
      classes++
    if (/\d/.test(value))
      classes++
    if (/[^\p{L}\d]/u.test(value))
      classes++
    if (classes < 2)
      return '密码需包含字母、数字、符号中的至少两类'
  }
  return null
}
