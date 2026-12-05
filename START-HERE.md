# StudyScape 完整发布包

**知识点学习与真人讲解模块 版权所有 © 2026 侯世博（houshibo0101）**

## 包含内容

- StudyScape 完整源码（PHP + Vue）
- 已构建的前端 `public/StudyScape`
- 演示数据库 `exam.db`
- 演示题库 `data/study_questions.db`
- 演示知识点媒体
- Linux x86_64 静态 PHP 8.2.19（含 sqlite3 / sodium / mbstring / gd / curl）
- 启动脚本、路由、`php.ini`
- 著作权声明 `COPYRIGHT.md`、项目说明 `README.md`
- 密钥系统源码 `key-system/`（不含私钥、不含 AES 密钥）
- 加密部署说明 `deploy/studyscape-app/`

## 运行（Linux x86_64）

```bash
unzip StudyScape-2026-12-05.zip
cd StudyScape-2026-12-05
chmod +x start-demo.sh php/php
./start-demo.sh
```

打开：

```text
http://127.0.0.1:8082/StudyScape/
```

演示账号：

- 学生：`demo` / `demo1234`
- 管理员：`lian` / `lian120208`

## 说明

- 这是**完整源码 + 演示数据**发布包；知识点模块源码是明文，方便开发和二次部署。
- `runtime/ss_password.bin` 是与演示数据库配套的密码密钥；正式使用请更换数据库和密钥。
- 静态 PHP 是 Linux x86_64 版本；其他系统请安装 PHP 8.2+，并确保 sqlite3、sodium、mbstring、gd、curl、openssl 扩展可用。
- 包内**不包含**密钥系统的私钥、模块 AES 密钥、3 分钟令牌数据；`key-system/keys` 和 `key-system/data` 已排除。
- 如果要之前 `.126` 那种“知识点模块源码加密 + 3 分钟密钥启动”的部署包，需要单独配置密钥服务；本包是可直接运行的源码/演示包。
- 对外分发前请确认你已获得相应授权；`COPYRIGHT.md` 是著作权声明，不自动授予复制、部署或转售权利。
