# 远程 M3U8 课程批量导入

脚本：`bulk_import_courses.py`

它做的事对应的正是：

```text
bulk_import_courses.py 直连 m3u8 拉流转 HLS 建课入库
```

## 一句话说明

在服务器上运行 `bulk_import_courses.py`，读取课程清单后，用服务器自带的 `bin/ffmpeg` **直接连接远程 M3U8**，拉流转码为本地 **AES-128 加密 HLS**，再自动创建 StudyScape 知识点、视频学习资料和播放媒体记录。

不需要先上传视频，也不需要手动下载 MP4；远程 M3U8 就是源。

## 它导入到哪里

StudyScape 没有单独的“课程表”，当前知识模块的课程内容按以下方式入库：

```text
课程清单里的一个课程/课时
  ↓
一个知识点 knowledge_points
  ↓
一个视频学习资料 knowledge_materials
  ↓
一份 AES-128 加密 HLS knowledge_hls/<token>/
  ↓
一条媒体记录 knowledge_media_files
  ↓
一条导入映射 knowledge_course_imports（用于幂等/更新）
```

- 一个课程只有单个 `m3u8_url`：生成一个知识点。
- 一个课程有 `lessons`：每个 lesson 生成一个知识点。
- 所有视频都会像站内上传的视频一样，走播放凭证 + HLS 密钥/分片鉴权。
- 学习资料媒体地址形如：

```text
/api.php?action=knowledge_media&token=<32位token>&format=hls
```

## 前置条件

1. 已部署新版 StudyScape，数据库已到 **v38**（应用首次访问会自动迁移）。正式导入必须通过 API 登录，账号角色须为 `root` 或 `content_admin`，并具有 `knowledge_manage` 权限。
2. 服务器有可执行文件：

```text
bin/ffmpeg
```

Linux 发布包已自带；检查：

```bash
chmod +x bulk_import_courses.py bin/ffmpeg bin/transcode_worker.sh
./bin/ffmpeg -version
```

3. Python 3.8+（只用标准库）。
4. 清单里的 `m3u8_url` 必须是服务器能访问的 `http://` 或 `https://` 地址。
5. 如果远程 m3u8/分片需要鉴权，在清单里填 `headers`（或 CSV 的 `referer`、`cookie`、`user_agent`、`authorization`）。

## 快速开始

```bash
cd /path/to/StudyScape-full-no-encryption-2026-12-05

# 先校验清单，不联网、不写库
python3 bulk_import_courses.py examples/courses.sample.json --dry-run

# 正式导入：交互输入 API 用户名和密码
python3 bulk_import_courses.py courses.json

# 指定用户名和 API 地址，密码仍由安全提示读取
python3 bulk_import_courses.py courses.json --username content_manager --api-url http://127.0.0.1/api.php

# 重新运行会跳过已导入的 external_id
python3 bulk_import_courses.py courses.json

# 更新已导入课程（元数据更新；m3u8 URL 没变时复用已有加密 HLS）
python3 bulk_import_courses.py courses.json --update

# 先导入为草稿
python3 bulk_import_courses.py courses.json --draft
```

API 登录成功后，登录用户名会作为入库创建人/修改人；脚本会核对服务端返回的用户名及权限。登录 token 仅保存在当前进程内。

日志默认写到：

```text
logs/bulk_import_courses.log
```

## JSON 清单

顶层可以是数组，或 `{ "courses": [...] }`。

### 单课程：一个 M3U8 对应一个知识点

```json
[
  {
    "external_id": "chem-redox-001",
    "title": "氧化还原反应",
    "subject": "化学",
    "education_level": "senior",
    "grade": "high1",
    "textbook_versions": ["人教版", "苏教版"],
    "chapter": "第一章 物质及其变化",
    "summary": "从化合价升降和电子转移角度认识氧化还原反应。",
    "content_html": "<p>氧化还原反应的本质是电子转移。</p>",
    "key_points": ["化合价升降", "电子转移"],
    "difficulties": ["氧化剂与还原剂的判断"],
    "common_mistakes": ["把氧化反应等同于得氧"],
    "m3u8_url": "https://example.com/courses/redox/master.m3u8",
    "video_title": "氧化还原反应导入课",
    "headers": {
      "Referer": "https://example.com/",
      "Cookie": "session=..."
    },
    "sort_order": 10
  }
]
```

### 多课时课程

```json
{
  "external_id": "chem-organic-001",
  "course_title": "有机化学基础",
  "subject": "化学",
  "education_level": "senior",
  "grade": "high2",
  "textbook_versions": ["人教版"],
  "chapter": "第二章 烃和卤代烃",
  "sort_order": 20,
  "lessons": [
    {
      "external_id": "chem-organic-001-lesson-01",
      "title": "烃的结构与性质",
      "m3u8_url": "https://example.com/courses/organic/lesson-01/master.m3u8",
      "video_title": "第1讲 烃的结构与性质"
    },
    {
      "external_id": "chem-organic-001-lesson-02",
      "title": "官能团与反应",
      "m3u8_url": "https://example.com/courses/organic/lesson-02/master.m3u8",
      "video_title": "第2讲 官能团与反应"
    }
  ]
}
```

lesson 会继承 course 的学科、学段、年级、章节、版本等字段，也可以单独覆盖。

### JSON 字段

| 字段 | 说明 |
|---|---|
| `external_id` | 幂等 ID；不填会按学科/年级/标题/章节生成稳定哈希 |
| `title` | 知识点标题；课时必填或可自动生成 |
| `course_title` | 课程标题；多课时用于分组 |
| `subject` | `数学`/`化学`/`物理`/`生物`，也支持 `math`/`chemistry`/`physics`/`biology` |
| `education_level` | `junior`/`senior`，也支持 `初中`/`高中`；未写可由 grade 推导 |
| `grade` | `grade7`~`grade9`、`high1`~`high3`，也支持 七/八/九年级、高一/高二/高三 |
| `textbook_versions` | 数组或 `|` 分隔字符串；最多 12 个 |
| `chapter` | 章节 |
| `summary` | 摘要 |
| `content_html` / `content` | 知识点讲解 HTML |
| `key_points` | 数组或 `|` 分隔 |
| `difficulties` | 数组或 `|` 分隔 |
| `common_mistakes` | 数组或 `|` 分隔 |
| `m3u8_url` | 远程 HLS 地址；主播放列表或媒体播放列表均可 |
| `video_title` | 视频学习资料标题 |
| `video_content` | 可选视频说明 |
| `headers` | 对象：`Referer`、`Cookie`、`User-Agent`、`Authorization`、`Origin` 等 |
| `sort_order` | 排序 |
| `status` | `published`/`draft`；默认 `published`；`--draft` 会强制草稿 |
| `lessons` | 可选，课时数组；每个课时入库为一个知识点 |

## CSV 清单

CSV 一行代表一个课程/知识点；列表字段用 `|` 分隔，`textbook_versions` 可用 `|` 分隔多个版本。

表头：

```text
external_id,course_title,title,subject,education_level,grade,textbook_versions,chapter,summary,key_points,m3u8_url,video_title,referer,cookie,sort_order
```

示例见 `examples/courses.sample.csv`。

## M3U8 拉流与加密

脚本实际调用服务器 `bin/ffmpeg`：

```text
远程 m3u8（主播放列表/媒体播放列表均可）
  → ffmpeg 拉取远程分片
  → H.264 + AAC 转码
  → 本地 AES-128 加密 HLS
     index.m3u8
     key.bin
     seg_00000.ts ...
  → 写入 knowledge_media_files / knowledge_points / knowledge_materials
```

- 主播放列表交给 ffmpeg 选择可播放的码率。
- 远程已有的 AES-128 加密 HLS，ffmpeg 会自动读取远程密钥并重新加密成本地密钥。
- 输出永远使用本站新生成的 `key.bin`，不复用远程密钥。
- 支持在清单里为每个地址单独设置 `Referer`、`Cookie`、`User-Agent`、`Authorization`。
- 单个课程转码失败会记录日志并继续下一个；加 `--stop-on-error` 可立即停止。
- 默认每次失败重试 2 次；可用 `--retries` 调整。

可选参数：

```text
--api-url URL            API 地址（默认 http://127.0.0.1/api.php）
--username USER          API 用户名；不填则交互输入
--password VALUE         API 密码；仅供自动化，不填则安全提示输入
--no-effects             禁用彩色效果和动画延时
--ffmpeg PATH            指定 ffmpeg（默认 bin/ffmpeg）
--db PATH                指定 exam.db（默认应用根目录）
--hls-dir PATH           本地 HLS 根目录
--log-file PATH          日志文件
--preset veryfast        libx264 preset
--crf 23                 画质
--max-width 1280         最大输出宽度
--hls-time 6             分片时长
--ffmpeg-timeout 3600    单课程超时秒数
--update                 更新已导入课程
--dry-run                只校验/打印计划
--draft                  全部强制草稿
--stop-on-error          遇到失败立即停止
--user-agent / --referer / --cookie / --authorization  默认请求头（清单覆盖）
```

## 重要说明

- 正式导入必须先登录 API；`--dry-run` 不要求登录。密码默认使用隐藏输入，避免写入命令历史；`--password` 仅供受控自动化环境。
- API token 只保存在进程内，不写入磁盘或日志。
- 导入脚本会直接使用服务器网络访问远程 M3U8；远程地址、令牌、Cookie 需要由提供课程的一方授权。
- 带 DRM（Widevine/FairPlay/PlayReady）或无法被 ffmpeg 读取的受保护地址，脚本无法绕过，会失败并记录日志。
- 远程签名 URL 过期前必须先导入；脚本不会刷新第三方链接的签名。
- 清单里的 `content_html` 由管理员提供，脚本按原文写入；请不要导入不可信 HTML。
- `--update` 会替换该知识点下原有的 **视频学习资料**（`material_type='video'`），保留其他类型资料；`external_id` 必须稳定，否则会被当作新知识点。
- 课程视频最终走站内加密 HLS、播放凭证、key/分片鉴权；这与手动上传视频的反扒链路一致。
- 这是服务端批量工具；不要在浏览器或公开接口暴露它。只允许管理员/运维登录服务器执行。
- 如果课程是音频-only 流，当前脚本按视频课程处理，ffmpeg 没有视频流会失败；可先用 ffmpeg 转成视频或扩展脚本。
