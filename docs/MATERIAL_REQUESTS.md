# 资料需求交付闭环

## 背景

资料需求原先只有 `pending / processing / fulfilled / rejected` 四个状态和一段 `admin_note`，管理员可以在没有交付任何资料、甚至不写备注的情况下把需求标成「已满足」。用户端也只能看到一句管理员回复，不知道具体交付了哪份资料、去哪里下载。

本功能把「需求 → 交付资料 → 用户下载 → 通知」串成可核验的闭环。

## 数据模型

迁移 **v51** 在 `05_db_schema.php` 创建：

```sql
CREATE TABLE material_request_deliveries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(request_id, material_id)
);
```

- 一条需求可关联多份资料；同一份资料不会重复关联。
- 关联指向 `materials.id`，资料删除后关联自然失效（列表查询用 `JOIN materials`）。
- 用户端只返回 `audit_status='approved'` 的资料；管理员端会额外看到 `audit_status`，便于发现关联后又被下架/待审的资料。

## 接口

### `admin_material_request_update`（POST，需要 `material_manage`）

原有参数 `id`、`request_action`、`admin_note` 保持不变，新增可选参数：

| 参数 | 类型 | 说明 |
|---|---|---|
| `material_ids` | JSON 数组字符串，如 `[7312,7313]` | 关联到该需求的资料 ID 列表；省略该字段表示不修改已有链接；传 `[]` 表示清空关联 |

校验规则：

1. `material_ids` 非法、资料不存在或未通过审核、单条需求超过 20 份 → 拒绝整个请求，不产生部分修改。
2. `request_action=fulfill` 时，至少需要 `admin_note`（非空）或至少关联一份资料，否则返回「标记已满足前，请关联至少一份资料或填写处理说明」。
3. `request_action=reject` 时必须填写 `admin_note`，否则返回「拒绝需求时请填写处理说明」。
4. `reopen` 保留已有 `admin_note` 与关联资料，状态回到 `pending`；`fulfill / processing` 用提交的 `material_ids` 整体替换原有关联。
5. 更新请求与替换关联在同一个 `BEGIN IMMEDIATE` 事务中完成，失败回滚。

成功响应示例：

```json
{"success":true,"message":"状态已更新","data":{"status":"fulfilled","linked_count":2}}
```

### 列表返回

`admin_material_request_list` 与 `material_request_list_mine` 的每个 item 新增 `deliveries` 数组：

```json
[
  {
    "id": 7312,
    "filename": "高二上数学复习讲义（人教A版·选择性必修第一册）.docx",
    "subject": "数学",
    "education_level": "senior",
    "category_id": 6,
    "file_size": 45894,
    "mime_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "uploaded_at": "2026-12-31 01:25:06",
    "linked_at": "2026-12-31 09:30:00"
  }
]
```

管理员端多一个 `audit_status` 字段；用户端不返回该字段，且只包含已审核资料。用户端仅在需求状态为 `processing`（处理中）或 `fulfilled`（已满足）时展示 `deliveries`；`pending`（含重新打开后）与 `rejected` 时返回空数组，避免把旧的/未最终确认的交付物当成有效结果。管理员端不受此限制，可看到全部已关联资料（含审核状态），便于重新处理。

## 站内通知

状态、处理说明或关联资料发生变化时，调用 `notifyUser()` 给需求提交人写入一条 `type='material_request'`、`audience='user'` 的通知，`related_id` 为需求 ID：

- `fulfill` → 标题「资料需求已满足」
- `processing` → 「资料需求处理中」
- `reject` → 「资料需求被拒绝」
- `reopen` → 「资料需求已重新打开」

正文包含需求标题、新状态、管理员说明（`reopen` 不附带旧说明）及关联数量；完全相同的重复提交不会重复发通知。

## 前端

- `views/admin/feedback/components/MaterialRequestInbox.vue`：需求详情新增「关联交付资料」远程多选（搜索 `material_list`，仅展示已审核资料），并展示交付数量列；提交前做与后端一致的前置校验。
- `views/admin/material-requests/index.vue`：改为复用 `MaterialRequestInbox`，与「反馈处理 → 资料需求」保持同一套交互。
- `views/user/material-requests/index.vue`：需求卡片展示「管理员为你关联的资料」，显示文件名、科目、大小，点击「下载」沿用 `material_get_token` + `material_download` 的一次性 token/水印/额度流程。
- `layouts/user/components/NotificationPanel.vue`：新增 `material_request: 📚` 图标映射。

## 验证

- `php -l`：`05_db_schema.php`、`38_material_actions.php` 通过。
- `eslint`：四个改动前端文件通过。
- `vite build`：前端生产构建通过。
- 本地 PHP 8.3 + SQLite 端到端测试 50 项断言全通过（覆盖权限隔离、参数校验、事务回滚、多资料关联/替换、用户端仅见已审核资料、待处理/已拒绝隐藏旧交付、通知去重、状态筛选、VIP 资料关联等）。
