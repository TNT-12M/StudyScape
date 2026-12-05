# StudyScape 知识点模块源码解密系统

为 StudyScape 的「知识点学习 / 真人讲解」**PHP 模块源码**提供：

- AES-256-GCM 源码加密
- SHA-256 密文完整性校验
- Ed25519 签名的 **180 秒源码解密令牌**
- 启动时解密到受保护运行目录，Web 用户无法直接访问源码
- 登录用户 `mc`、3 分钟短时令牌、私钥不出 `.126`

> 说明：SHA-256 是哈希/完整性算法，本身不是可逆加密；源码加密使用 AES-256-GCM，
> SHA-256 用于校验密文，Ed25519 用于签发 3 分钟授权令牌。

## 组成

```text
key-system/
├── server.py            # 登录 + 生成 3 分钟源码解密令牌
├── issue_token.py       # 命令行签发（测试/应急）
├── encrypt_module.py    # AES-256-GCM 加密知识点模块源码
├── unlock_source.py     # 校验令牌、AES 解密、输出运行时源码
├── start.sh / stop.sh   # 密钥服务启停
├── keys/                # 私钥、公钥、模块 AES 密钥、密文 SHA-256（运行时生成）
├── data/                # 登录用户/会话/签发审计（运行时生成）
└── README.md
```

## 已经部署的环境

- 密钥服务：`http://192.168.9.126:8093/`
- 登录用户：`mc`
- 应用目录：`/home/mc/studyscape-app/`
- 应用端口：`8082`
- 应用 URL：`http://192.168.9.126:8082/StudyScape/`
- 密钥服务通过用户级 crontab 开机启动 + 每 5 分钟保活
- 应用**不自动启动**：每次启动必须提供新的 3 分钟源码解密令牌

## 首次初始化

首次访问 `http://192.168.9.126:8093/` 时，只允许从
`192.168.9.107` 或本机设置 `mc` 密码。初始化完成后 `/setup` 关闭。

当前实例已经完成 mc 密码设置，不再显示首次初始化页。

## 加密知识点模块

在密钥服务器上执行（输入是明文模块，输出是部署用密文）：

```bash
cd ~/studyscape-key-system
python3 encrypt_module.py \
  --input ~/studyscape-app/tmp/knowledge_actions.php \
  --output ~/studyscape-app/secure/knowledge_actions.enc
```

脚本会：

- 生成或复用 `keys/module_aes.key`（32 字节，0600）
- 生成 `secure/knowledge_actions.enc`
- 计算并写入 `keys/module_sha256.txt`
- 打印 SHA-256

加密完成后**删除明文模块**：

```bash
rm -f ~/studyscape-app/tmp/knowledge_actions.php
rm -f ~/studyscape-app/public/php/modules/22_knowledge_actions.php
```

应用启动时由 `unlock_source.py` 解密到：

```text
/home/mc/studyscape-app/runtime/secure/knowledge_actions.php  (0600)
```

`runtime/` 不在 Web 根目录下，且 `/php/` 路由被 404 拦截。
应用通过 `public/php/core/22_source_loader.php` 加载解密后的模块。

## 生成 3 分钟密钥

1. 打开 `http://192.168.9.126:8093/`
2. 使用用户 `mc` 和密码登录
3. 点击「生成新的 3 分钟密钥」
4. 复制密钥

或命令行（测试/应急）：

```bash
cd ~/studyscape-key-system
python3 issue_token.py
```

令牌载荷包含 `scope=source-decrypt`、`sha`（密文 SHA-256）、`iat`、`exp`、`jti`。
**令牌不包含长期 AES 密钥**；应用启动时向本机密钥服务 `POST /decrypt-key`
单次换取 AES 材料，令牌校验签名、scope、SHA-256、有效期和**恰好 180 秒** TTL。
令牌为一次性、仅允许本机 `127.0.0.1` 兑换。

## 启动 / 停止应用

```bash
cd ~/studyscape-app

# 启动：会提示输入 3 分钟源码解密密钥
./start_app.sh

# 也可以把密钥作为参数（会短暂出现在进程/历史中，建议交互输入）
./start_app.sh "<TOKEN>"

# 停止并删除运行时明文源码
./stop_app.sh
```

每次启动：

1. 删除旧的 `runtime/secure/knowledge_actions.php`
2. 校验令牌和密文 SHA-256
3. AES-256-GCM 解密到 `runtime/secure/knowledge_actions.php`（0600）
4. 启动 PHP 内置服务器
5. 令牌到期后**不再用于解密**；已经启动的服务继续运行
6. 重启应用必须重新生成密钥

## 公钥 / 密钥轮换

应用目录的 `public_key.b64` 来自：

```bash
cat ~/studyscape-key-system/keys/public_raw.b64
```

如果重新生成 Ed25519 密钥对，需要同步更新应用的 `public_key.b64`。
如果重新加密知识点模块，`module_aes.key` / `module_sha256.txt` 会更新；
新令牌会自动携带新的 SHA-256。

**请备份** `keys/private.pem`、`keys/module_aes.key` 和
`keys/module_sha256.txt`。丢失后将无法生成可用的解密令牌。

## 安全边界

- 私钥和模块 AES 密钥只保存在 `.126` 的 `keys/`，不进应用、不进 Git
- 解密后的模块在 `runtime/secure/`，权限 0600、目录 0700，Web 不可访问
- 密钥令牌 180 秒，应用只接受 180 秒 TTL
- 应用登录用户仍是 `mc`；密钥服务密码使用 PBKDF2-HMAC-SHA256
- 密钥服务使用 HTTP（局域网），未配置 TLS；不要在公网直接暴露 8093
- **拥有 SSH/root 权限的服务器管理员仍可读取运行时解密文件**；这是 PHP 运行时
  解密的固有限制，应用层面的“看不到源码”只针对 Web 用户
- 前端构建产物（JS/CSS）必须下发到浏览器，无法真正加密；本方案只加密
  知识点模块的 PHP 源码，前端 `.vue` 源码不部署到服务器

## 著作权

知识点学习与真人讲解模块 © 2026 侯世博（GitHub: houshibo0101）。
原有 StudyScape 代码及第三方组件继续遵循各自许可证。
