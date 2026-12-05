# StudyScape 应用部署（源码解密启动）

目标：把 StudyScape 应用部署到 `192.168.9.126:/home/mc/studyscape-app`，
并且只让知识点模块的 PHP 源码以 AES-256-GCM 密文落盘；启动时用
3 分钟源码解密令牌解密到受保护运行目录。

## 目录

```text
/home/mc/studyscape-app/
├── public/                 # Web 根目录（api.php、StudyScape 构建产物、其余 PHP）
├── exam.db                 # 主业务库
├── data/study_questions.db # 题库
├── data/StudyScape/knowledge_media/
├── php/php                 # 静态 PHP 8.2 运行时（bulk 构建，含 sqlite3/sodium/mbstring/gd/curl）
├── php.ini
├── router.php
├── secure/knowledge_actions.enc  # 加密后的知识点模块 PHP 源码
├── runtime/secure/         # 启动时解密的明文模块（0600，Web 不可访问）
├── runtime/sessions/
├── runtime/ss_password.bin # 与 exam.db 对应的 libsodium 密码密钥
├── public_key.b64          # 密钥系统 Ed25519 公钥
├── unlock_source.py        # 从 key-system/ 复制
├── start_app.sh
└── stop_app.sh
```

## 关键步骤

1. 拷贝 `public/`、`exam.db`、`data/study_questions.db`、
   `data/StudyScape/knowledge_media/`。
2. 拷贝静态 PHP 到 `php/`，验证：

   ```bash
   ./php/php -c php.ini -m
   ```

3. 从密钥系统复制公钥：

   ```bash
   cp ~/studyscape-key-system/keys/public_raw.b64 public_key.b64
   ```

4. 在密钥系统上加密知识点模块：

   ```bash
   cd ~/studyscape-key-system
   python3 encrypt_module.py \
     --input ~/studyscape-app/tmp/knowledge_actions.php \
     --output ~/studyscape-app/secure/knowledge_actions.enc
   ```

   然后删除 `public/php/modules/22_knowledge_actions.php` 和临时明文文件。

5. 启动应用：

   ```bash
   cd ~/studyscape-app
   ./start_app.sh
   # 粘贴密钥系统生成的 3 分钟源码解密密钥
   ```

   启动脚本会调用本机 `http://127.0.0.1:8093/decrypt-key` **单次兑换** AES 材料；
   令牌不含长期 AES 密钥，兑换一次后失效。服务启动后持续运行；重启需要新的 3 分钟密钥。

6. 停止：

   ```bash
   ./stop_app.sh
   ```

## 安全说明

- `runtime/secure/knowledge_actions.php` 权限 0600，目录 0700；
- `/php/`、`/vendor/` 在 `router.php` 中直接 404，运行时明文不在 Web 根目录；
- 前端构建产物必须下发浏览器，无法加密；本方案只加密知识点模块 PHP 源码；
- 拥有 SSH/root 权限的服务器管理员仍可读取运行时明文，这是 PHP 运行时的固有限制；
- 密钥服务使用 HTTP 局域网地址，不要直接暴露公网。
