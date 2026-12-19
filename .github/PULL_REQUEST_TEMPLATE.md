<!--
标题用 Conventional Commits：fix(scope): 说明 / feat(scope): 说明
一个 PR 只做一件事。完整规范见 CONTRIBUTING.md
-->

## 改了什么

## 为什么改

（关联的用户反馈 / issue 编号，线上现象）

## 怎么验的

- [ ] 后端 `php -l` 全部通过，接口手工请求返回正常
- [ ] 前端 `npm run build` 成功，实际点开改动页面（不是只看代码）
- [ ] UI 改动已附截图/录屏
- [ ] 涉及 DB 结构：迁移可重复执行，且说明了回滚方式
- [ ] `CHANGELOG.md` 的 `[Unreleased]` 已加条目

## 提交前自查

- [ ] 分支从最新 `origin/main` 切出，**没有** force push、**没有**直接推 `main`
- [ ] 没有新增 CSRF 白名单 / 绕过权限校验；确需添加时在下面单独说明
- [ ] 没有提交密钥、`.env`、`bridge_key.txt`、生产 `.db`
- [ ] 没有调用 `clear_users` / `reset_db` 等破坏性接口做测试

## 发布影响

- 版本号预期：`patch` / `minor` / `major`（哪个？）
- 上线是否需要额外步骤（新环境变量、迁移脚本、重启服务）：
