# 安全审查与加固记录

审查范围：平台运营底座（`16_platform.php` / `25_*` / `26_*`）、课程系统（`17_courses.php` / `27_*`）、媒体鉴权与前端富文本渲染的共享路径。
结论按「发现 → 处理」记录；未修项写明原因和残余风险。

## 已修复

| # | 严重度 | 位置 | 问题 | 处理 |
| --- | --- | --- | --- | --- |
| 1 | 高 | `25_platform_user_actions.php`、`27_course_actions.php` | 写接口同时接受 GET；CSRF 只校验 POST，攻击者可诱导已登录用户用 GET 改状态（身份、限额、积分兑换等） | 增加 `platformRequirePostForWrite()` / `courseRequirePostForWrite()`：除白名单读接口外一律要求 POST；端到端测试新增「GET 不能执行写操作」 |
| 2 | 高 | `04_config_and_auth.php` | 用户口令用可逆的 sodium secretbox 保存，数据库 + 密钥文件同时泄露即可还原全部明文口令 | 新口令改用 `password_hash(PASSWORD_DEFAULT)`；`passwordMatches()` 兼容旧密文/明文；登录成功时自动升级为哈希；`06_db_utils` 的遗留迁移排除已是哈希的口令，避免二次哈希锁死账号 |
| 3 | 中高 | `vue-naive-admin/src/views/user/components/question-utils.js` | 富文本消毒是黑名单 + `innerHTML`，存在 mXSS / 未列出的危险标签绕过风险，而全站大量 `v-html` 依赖它 | 改为 DOMParser 惰性文档 + 标签/属性白名单（与后端允许标签一致），只保留安全的 `img/src` |
| 4 | 中 | `vue-naive-admin/src/views/admin/audit/index.vue` | 审核详情用 `innerHTML` 解析不可信内容，`<img onerror>` 可在管理员页面执行 | 改用 DOMParser 惰性文档，只取 `textContent` |
| 5 | 中 | `16_platform.php` | 积分/VIP 先读后写且读在事务外，并发发放会互相覆盖（丢失更新） | `platformPointChange` / `platformVipGrant` / `platformVipRevoke` 的读改写放进 `BEGIN IMMEDIATE` 事务 |
| 6 | 中 | `16_platform.php`、`20_action_router.php`、`27_course_actions.php` | 限额「先判断后计数」存在并发竞争，可超出每日上限 | 改为条件自增（`WHERE count < limit`）并在创建作答前占位，失败退还；下载与课程练习同样处理 |
| 7 | 低 | `16_platform.php` | 审核项可被两个管理员同时处理，可能重复入库 | 完成状态更新加 `AND status='pending'` 并检查影响行数；提交前复核状态 |
| 8 | 中 | `25_platform_user_actions.php` | 壁纸投稿：无频率限制；解码前不校验尺寸（解压炸弹）；审核时直接拼接数据库文件名 | 每日 5 次限流；先 `getimagesize` 限 4096×4096/16MP 再解码；文件名强制 `pending_<uid>_<hex>.jpg`；审核用条件更新防重复搬运 |
| 9 | 中 | `27_course_actions.php` | 课时可绑定任意媒体 token，内容管理员可能把他人私有讲解视频挂到课程变相公开 | 保存时只接受 `purpose='course'` 的媒体；播放时 `courseMediaVisible()` 再按已发布课程 + 试看/VIP 判定 |
| 10 | 低 | `20_action_router.php` | 资料存储名用 `uniqid()`，可预测且可能撞名 | 改为 `mat_` + `random_bytes(16)` |
| 11 | 低 | `22_knowledge_actions.php` | 媒体票据密钥首次并发创建时，不同进程可能各用不同密钥 | 写盘后回读文件内容作为权威密钥 |
| 12 | 可用性 | `22_knowledge_actions.php` | Windows 上 `is_writable()` 对可写目录返回 false，媒体票据直接 500 | 以实际写入结果为准，失败再回退读已有文件 |
| 13 | 功能 | `20_action_router.php` | `knowledge_media_ticket` 未注册，前端拿播放凭证报「未知操作」 | 补上 case |
| 14 | 中 | `core/04_config_and_auth.php`、`modules/30_auth_actions.php`、`modules/32_user_actions.php`、`modules/35_admin_actions.php` | 口令强度只有零散的长度判断（注册端甚至不校验）：6 位纯数字、常见弱口令、与用户名相同的口令都能设置 | 统一 `passwordPolicyError()`：8–128 位；拒绝常见弱口令 / 纯重复字符 / 纯连续序列；不得与用户名或邮箱相同（用户名 ≥ 4 位时也不得包含用户名）；少于 12 位须含两类以上字符（字母 / 数字 / 符号）。注册、重置密码、修改密码、后台建号（`create_root` / `admin_create_user`）全部接入；校验放在消耗滑动验证 / 邮箱验证码之前，失败不烧一次性凭证。登录不校验，已有账号的旧口令照常可用；前端注册 / 找回 / 改密 / 后台建号同步预检 |
| 15 | 高 | `vue-naive-admin/src/store/modules/auth.js`、`src/utils/http/interceptors.js`、`src/api/php-modules.js`、`src/main.js` | 上游模板遗留 Pinia `accessToken` 持久化与 `Authorization: Bearer` 注入；OCR 导出还会读取旧 `localStorage.token` 并拼入 URL。令牌可被 XSS 读取，放进 URL 还会进入历史记录与访问日志 | 删除令牌状态、持久化配置与请求头注入；普通接口统一依赖 `withCredentials` 的 HttpOnly 会话 Cookie。启动时清理旧 `vue-naivue-admin_auth`、`accessToken`、`token` 缓存（保留主题、偏好和答题草稿）；OCR 导出只保留 `batch_id`，由管理员会话 Cookie 鉴权。 |
| 16 | 中 | `public/php/core/02_session.php`、`core/12_user_and_db.php`、`modules/30_auth_actions.php`、`core/08_site_and_ocr.php` | 会话 Cookie 仅在 PHP 直连 HTTPS 时加 `Secure`，反向代理终止 TLS 时可能漏加；登出只销毁服务端 Session，未按相同属性让浏览器 Cookie 过期 | 统一 `studyscapeIsHttps()` 识别 `HTTPS`、443 端口、`X-Forwarded-Proto` 与 `SESSION_COOKIE_SECURE` 强制开关；会话 Cookie 固定 `HttpOnly`、`SameSite=Lax`、HTTPS 下 `Secure`，开启 `session.use_strict_mode` 与仅 Cookie 模式；`invalidateSession()` 用相同的 `HttpOnly/Secure/SameSite` 属性过期 Cookie，普通登出也走该函数。 |

## 加固后仍存在的边界（未修 / 需产品决策）

| 项 | 说明 |
| --- | --- |
| 支付与备案 | 未接入在线支付；VIP 只来自后台发放、积分兑换、签到与活动，符合当前排期。 |
| 管理员自审 | root 可以审核自己的上传。当前只有一个 root，强制互审会阻塞运营；团队扩大后可加「审核人 ≠ 提交人」。 |
| HLS 分片鉴权开销 | 每个分片都会做一次可见性校验；已为 `lessons(video_token)`、媒体 token 建索引，并把非 VIP 课程提前返回。 |
| SQLite 并发 | WAL + `busy_timeout=30s`，写事务仍会串行；高并发写（批量导入）时可能等待。 |
| 上传体积 | 普通接口 2MB、大文件入口 50MB，由 Nginx/PHP 配置决定；课程长视频建议继续走转码后的 HLS。 |
| 双因素 | 管理员账号没有 2FA；建议后续加。 |
| GET 读接口 | 排行榜、课程列表等读接口不做 CSRF 校验（无状态变更），符合设计。 |

## 复现验证

```bash
# PHP 语法
find public/php -name '*.php' -exec php -l {} \; | grep -v 'No syntax errors'

# 前端
cd vue-naive-admin && npm run build

# 后端端到端（本地 PHP server 8099 + 测试库）
pwsh -File ../_gh/ss/platform-e2e.ps1   # 含 GET 写操作拒绝用例
php ../_gh/ss/create-test-user.php .
pwsh -File ../_gh/ss/quota-e2e.ps1       # 普通用户限额 / VIP 资料
pwsh -File ../_gh/ss/course-e2e.ps1      # 课程 / 视频鉴权 / 进度 / 练习
```

### 浏览器令牌与静态壳复核

- 在前端源码中检索 `accessToken`、`vue-naivue-admin_auth`、`Authorization`，只应剩启动清理列表与外部题库 API 的说明文字；浏览器登录接口不返回访问令牌，也不写入 `localStorage` / `sessionStorage`。
- 启动清理只删除旧认证键 `vue-naivue-admin_auth`、`accessToken`、`token`，主题、偏好、答题草稿等非敏感本地数据保持不变。
- 首页静态壳 `vue-naive-admin/index.html` 与构建产物均使用 `<html lang="zh-CN">`；该属性在拉取最新 `main` 时已正确。
