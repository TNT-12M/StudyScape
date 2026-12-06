# StudyScape 完整发布包（不含源码加密）

**知识点学习与真人讲解模块 版权所有 © 2026 侯世勃（houshibo0101）**

## 包含内容

- StudyScape 完整源码（PHP + Vue）
- 已构建前端 `public/StudyScape`
- 演示数据库 `exam.db`
- 演示题库 `data/study_questions.db`
- 演示知识点媒体
- Linux x86_64 静态 PHP 8.2.19
- 启动脚本、路由、`php.ini`
- 著作权声明 `COPYRIGHT.md`、项目说明 `README.md`

## 不包含

- `key-system/` 密钥系统
- 知识点源码加载器
- `api.php` 的源码加密改造
- 加密部署脚本
- 私钥、AES 密钥、加密 blob

知识点模块就是普通 PHP 源码，正常部署即可运行，不需要密钥服务。

## 运行（Linux x86_64）

```bash
unzip StudyScape-full-no-encryption-2026-12-05.zip
cd StudyScape-full-no-encryption-2026-12-05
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

- 这是完整功能、无源码加密版本；登录页和页脚保留版权声明。
- 静态 PHP 是 Linux x86_64 版本；其他系统请安装 PHP 8.2+，并确保 sqlite3、sodium、mbstring、gd、curl、openssl 扩展可用。
- 演示数据库、`runtime/ss_password.bin` 和媒体仅用于演示，正式使用请更换数据库和密码密钥。
- `COPYRIGHT.md` 为纯版权声明，不涉及加密。
