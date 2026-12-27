<?php
/**
 * 外部 API · 资料通道（material_*）
 *
 * 让运营方用脚本把资料直接传到资料中心，复用站内完全相同的落盘与校验链路：
 *   家里云 bridge 存储 → PDF 平台水印 → 源/成品双 SHA256 校验 → 失败回滚删除 → 入库
 * 鉴权沿用 question-api.php 的 Bearer api key（questionApiAuthenticate 已完成并累计 usage_count）。
 *
 * 与站内 material_upload 的差异（有意为之）：
 *   1. 不接受压缩包（zip/rar/7z）：站内的「解压 → 预览 → 确认」两步流程依赖会话，
 *      外部脚本无法交互，误传压缩包会静默产生半态数据，故直接拒绝并给出指引。
 *   2. 按 SHA256 幂等去重：脚本重跑/断点续传是常态，重复资料计 skipped 且不占用带宽。
 *   3. 逐文件独立处理（不包大事务）：bridge 是网络 IO，事务里夹网络请求会长时间持锁。
 */

function materialApiHandles(string $action): bool {
    return $action === 'materials' || $action === 'material_meta';
}

/** 允许的资料扩展名（与站内白名单一致，去掉压缩包） */
function materialApiAllowedExts(): array {
    return ['pdf', 'doc', 'docx', 'txt', 'md', 'xls', 'xlsx', 'ppt', 'pptx'];
}

/** 单文件上限与单次文件数上限 */
const MATERIAL_API_MAX_BYTES = 52428800;   // 50MB，与站内 material_upload 相同
const MATERIAL_API_MAX_FILES = 10;

/** 探测 MIME：finfo → mime_content_type → file 命令（照抄站内三级降级） */
function materialApiDetectMime(string $absPath): string {
    $mime = '';
    if (function_exists('finfo_open')) {
        $finfo = @finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo) { $mime = (string)@finfo_file($finfo, $absPath); @finfo_close($finfo); }
    }
    if (!$mime && function_exists('mime_content_type')) $mime = (string)@mime_content_type($absPath);
    if (!$mime) $mime = trim((string)@shell_exec(sprintf('file --mime-type -b %s', escapeshellarg($absPath))));
    return $mime ?: 'application/octet-stream';
}

/** 密钥创建人（materials.uploaded_by 归属），查不到返回 null */
function materialApiOwner(SQLite3 $db, array $apiKey): ?int {
    $row = dbFetchOne($db, 'SELECT created_by FROM main.api_keys WHERE id=?', [(int)$apiKey['id']]);
    $by = $row['created_by'] ?? null;
    return $by === null ? null : (int)$by;
}

/** 资料分类是否存在（站内上传没做这层校验，外部通道补上，避免脏分类） */
function materialApiCategoryOk(SQLite3 $db, int $categoryId, string $educationLevel): bool {
    if ($categoryId <= 0) return true;
    $row = dbFetchOne($db, 'SELECT id FROM main.material_categories WHERE id=?', [$categoryId]);
    if (!$row) return false;
    $level = trim((string)($row['education_level'] ?? ''));
    return $level === '' || $educationLevel === '' || $level === $educationLevel;
}

/**
 * GET ?action=materials —— 只读列表，供脚本核验落库结果
 * 筛选：subject / education_level / access_level / category_id / keyword / sha256
 */
function materialApiList(SQLite3 $db, array $query): array {
    $page = max(1, (int)($query['page'] ?? 1));
    $pageSize = min(200, max(1, (int)($query['page_size'] ?? 50)));
    $where = ['1=1']; $args = [];
    if (isset($query['subject']) && trim((string)$query['subject']) !== '') { $where[] = 'subject=?'; $args[] = trim((string)$query['subject']); }
    $level = strtolower(trim((string)($query['education_level'] ?? '')));
    if ($level !== '') { $where[] = 'education_level=?'; $args[] = $level; }
    $access = strtolower(trim((string)($query['access_level'] ?? '')));
    if ($access !== '') { $where[] = 'access_level=?'; $args[] = $access; }
    $cat = (int)($query['category_id'] ?? 0);
    if ($cat > 0) { $where[] = 'category_id=?'; $args[] = $cat; }
    $sha = strtolower(trim((string)($query['sha256'] ?? '')));
    if ($sha !== '') { $where[] = '(sha256=? OR source_sha256=?)'; array_push($args, $sha, $sha); }
    $kw = trim((string)($query['keyword'] ?? ''));
    if ($kw !== '') { $where[] = '(filename LIKE ? OR description LIKE ?)'; $args[] = '%' . $kw . '%'; $args[] = '%' . $kw . '%'; }
    $wSql = implode(' AND ', $where);

    $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM main.materials WHERE $wSql", $args)['c'] ?? 0);
    $rows = dbFetchAll($db,
        "SELECT id, filename, file_size, mime_type, subject, education_level, category_id, access_level,
                sha256, source_sha256, downloads, description, remark, source_note, audit_status, uploaded_at, updated_at
         FROM main.materials WHERE $wSql ORDER BY id DESC LIMIT ? OFFSET ?",
        array_merge($args, [$pageSize, ($page - 1) * $pageSize]));

    return [
        'materials' => array_map(static fn($r) => [
            'id' => (int)$r['id'],
            'filename' => (string)$r['filename'],
            'size' => (int)$r['file_size'],
            'mime_type' => (string)($r['mime_type'] ?? ''),
            'subject' => (string)($r['subject'] ?? ''),
            'education_level' => (string)($r['education_level'] ?? ''),
            'category_id' => $r['category_id'] === null ? null : (int)$r['category_id'],
            'access_level' => (string)($r['access_level'] ?? 'free'),
            'sha256' => (string)($r['sha256'] ?? ''),
            'source_sha256' => (string)($r['source_sha256'] ?? ''),
            'downloads' => (int)($r['downloads'] ?? 0),
            'description' => (string)($r['description'] ?? ''),
            'remark' => (string)($r['remark'] ?? ''),
            'source_note' => (string)($r['source_note'] ?? ''),
            'audit_status' => (string)($r['audit_status'] ?? ''),
            'uploaded_at' => (string)($r['uploaded_at'] ?? ''),
        ], $rows),
        'pagination' => ['page' => $page, 'page_size' => $pageSize, 'total' => $total, 'total_pages' => (int)ceil($total / $pageSize)],
    ];
}

/**
 * POST ?action=materials（multipart/form-data）—— 上传资料
 * 文件字段：files[]（多个）或 file（单个）；元数据走表单字段，整批共用。
 */
function materialApiUpload(SQLite3 $db, array $apiKey): void {
    $files = [];
    if (isset($_FILES['files']) && is_array($_FILES['files']['name'] ?? null)) {
        foreach ($_FILES['files']['name'] as $i => $name) {
            $files[] = ['name' => $name, 'tmp_name' => $_FILES['files']['tmp_name'][$i] ?? '',
                        'size' => (int)($_FILES['files']['size'][$i] ?? 0), 'error' => (int)($_FILES['files']['error'][$i] ?? 1)];
        }
    } elseif (isset($_FILES['file']) && !is_array($_FILES['file']['name'])) {
        $f = $_FILES['file'];
        $files[] = ['name' => (string)$f['name'], 'tmp_name' => (string)$f['tmp_name'], 'size' => (int)$f['size'], 'error' => (int)$f['error']];
    }
    if (!$files) questionApiResponse(400, false, '未收到文件：请用 multipart 表单字段 files[]（或 file）');
    if (count($files) > MATERIAL_API_MAX_FILES) questionApiResponse(422, false, '单次最多上传 ' . MATERIAL_API_MAX_FILES . ' 个文件');

    // 整批共用的元数据
    $rawLevel = strtolower(trim((string)($_POST['education_level'] ?? '')));
    if ($rawLevel === '') questionApiResponse(400, false, 'education_level 必填（junior 或 senior）');
    if (!in_array($rawLevel, ['junior', 'senior'], true)) questionApiResponse(422, false, 'education_level 只能是 junior 或 senior');
    $access = strtolower(trim((string)($_POST['access_level'] ?? 'free')));
    if (!in_array($access, ['free', 'vip'], true)) questionApiResponse(422, false, 'access_level 只能是 free 或 vip');
    $subject = mb_substr(sanitizeInput((string)($_POST['subject'] ?? '')), 0, 40);
    $desc = mb_substr(sanitizeInput((string)($_POST['description'] ?? '')), 0, 300);
    $remark = mb_substr(sanitizeInput((string)($_POST['remark'] ?? '')), 0, 200);
    $categoryId = (int)($_POST['category_id'] ?? 0);
    if ($categoryId > 0 && !materialApiCategoryOk($db, $categoryId, $rawLevel)) {
        questionApiResponse(422, false, 'category_id 不存在，或与所选学段不匹配');
    }
    $owner = materialApiOwner($db, $apiKey);
    $source = 'api_key:' . (int)$apiKey['id'] . ':' . mb_substr((string)$apiKey['name'], 0, 40);

    $uploaded = 0; $skipped = 0; $errors = []; $ids = [];
    foreach ($files as $index => $f) {
        $label = (string)$f['name'];
        if ($f['error'] !== UPLOAD_ERR_OK) {
            $reasons = [1 => '超出服务器 upload_max_filesize', 2 => '超出表单 max_file_size', 3 => '上传中断', 4 => '未选择文件', 6 => '服务器临时目录不可用', 7 => '文件写入被拒绝'];
            $errors[] = ['index' => $index, 'filename' => $label, 'message' => '上传失败：' . ($reasons[$f['error']] ?? '错误码 ' . $f['error'])];
            continue;
        }
        if ($f['tmp_name'] === '' || !is_uploaded_file($f['tmp_name'])) {
            $errors[] = ['index' => $index, 'filename' => $label, 'message' => '非法的上传来源'];
            continue;
        }
        if ($f['size'] <= 0) { $errors[] = ['index' => $index, 'filename' => $label, 'message' => '空文件']; continue; }
        if ($f['size'] > MATERIAL_API_MAX_BYTES) {
            $errors[] = ['index' => $index, 'filename' => $label, 'message' => '超过 50MB 单文件上限'];
            continue;
        }
        $ext = strtolower(pathinfo($label, PATHINFO_EXTENSION));
        if (in_array($ext, ['zip', 'rar', '7z'], true)) {
            $errors[] = ['index' => $index, 'filename' => $label, 'message' => '外部 API 不接受压缩包（解压需人工确认），请改用后台「资料管理」上传，或先解压后逐个上传'];
            continue;
        }
        if (!in_array($ext, materialApiAllowedExts(), true)) {
            $errors[] = ['index' => $index, 'filename' => $label, 'message' => '不允许的扩展名：' . ($ext ?: '未知') . '，仅允许 ' . implode('/', materialApiAllowedExts())];
            continue;
        }

        // 显示名：允许覆盖，但扩展名始终以实际文件为准（防伪造）
        $custom = trim((string)($_POST['filename'] ?? ''));
        $displayName = count($files) === 1 && $custom !== '' ? $custom : $label;
        if (strtolower(pathinfo($displayName, PATHINFO_EXTENSION)) !== $ext) {
            $displayName = preg_replace('/\.[^.]+$/', '', $displayName) . '.' . $ext;
        }
        $displayName = mb_substr(preg_replace('/[\\/:*?"<>|\x00-\x1F]/', '', $displayName), 0, 180);
        if ($displayName === '') $displayName = 'material.' . $ext;

        [$fileB64, $sourceSha, $sourceSize] = _file_b64_sha($f['tmp_name']);

        // 幂等：同一份内容不再重复走网络与入库
        $dup = dbFetchOne($db, 'SELECT id, filename FROM main.materials WHERE sha256=? OR source_sha256=? LIMIT 1', [$sourceSha, $sourceSha]);
        if ($dup) {
            $skipped++;
            $ids[] = ['index' => $index, 'material_id' => (int)$dup['id'], 'filename' => (string)$dup['filename'], 'status' => 'skipped'];
            @unlink($f['tmp_name']);
            continue;
        }

        $stored = preg_replace('/[^A-Za-z0-9._-]/', '', 'mat_' . bin2hex(random_bytes(16)) . '.' . $ext);
        $mime = materialApiDetectMime($f['tmp_name']);
        $isPdf = $ext === 'pdf';

        $bridgeRes = _bridge_storage('/storage/store', [
            'stored_name' => $stored, 'sha256' => $sourceSha, 'size' => $sourceSize,
            'mime' => $mime, 'file_b64' => $fileB64,
            'watermark_platform' => $isPdf, 'title' => $displayName,
        ], 1);
        @unlink($f['tmp_name']);

        if (!$bridgeRes['ok']) {
            $err = $bridgeRes['error'] ?: '家里云存储失败';
            $errors[] = ['index' => $index, 'filename' => $displayName,
                'message' => str_contains($err, 'worker offline')
                    ? '家里云存储未上线（bridge-client 离线），文件未发布'
                    : ($isPdf ? 'PDF 平台水印生成失败，原件未发布：' : '存储到家里云失败：') . $err];
            continue;
        }
        $data = $bridgeRes['data'];
        $homeSourceSha = (string)($data['source_sha256'] ?? '');
        $finalSha = (string)($data['sha256'] ?? '');
        $finalSize = (int)($data['size'] ?? 0);
        $watermarkVersion = (int)($data['watermark_version'] ?? 0);
        if ($homeSourceSha === '' || !hash_equals($sourceSha, $homeSourceSha)) {
            _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
            $errors[] = ['index' => $index, 'filename' => $displayName, 'message' => '源文件传输校验失败，已回滚删除'];
            continue;
        }
        if ($finalSha === '' || $finalSize <= 0 || ($isPdf && $watermarkVersion !== 1)) {
            _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
            $errors[] = ['index' => $index, 'filename' => $displayName, 'message' => '平台版文件校验失败，资料未入库'];
            continue;
        }

        $watermarkStatus = $isPdf ? 'ready' : 'not_applicable';
        try {
            dbQuery($db,
                "INSERT INTO materials(filename, stored_name, file_path, file_size, mime_type, subject, description, uploaded_by,
                        education_level, category_id, access_level, remark, source_note, sha256, source_sha256, storage_node,
                        revision, platform_watermark_version, platform_watermark_status, platform_watermarked_at, processing_error)
                 VALUES(?,?,?, ?,?,?, ?,?, ?,?, ?, ?,?, ?,?, 'home', 1, ?,?, CASE WHEN ?='ready' THEN CURRENT_TIMESTAMP ELSE NULL END, NULL)",
                [$displayName, $stored, '', $finalSize, $mime, $subject, $desc, $owner,
                 $rawLevel, $categoryId > 0 ? $categoryId : null, $access, $remark, $source,
                 $finalSha, $sourceSha, $isPdf ? 1 : null, $watermarkStatus, $watermarkStatus]);
        } catch (Throwable $e) {
            _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
            error_log('material api insert failed: ' . $e->getMessage());
            $errors[] = ['index' => $index, 'filename' => $displayName, 'message' => '资料入库失败，已回滚存储文件'];
            continue;
        }
        $newId = (int)$db->lastInsertRowID();
        $uploaded++;
        $ids[] = ['index' => $index, 'material_id' => $newId, 'filename' => $displayName, 'status' => 'uploaded', 'sha256' => $finalSha, 'size' => $finalSize];
    }

    if (function_exists('publicOverviewCacheInvalidate')) publicOverviewCacheInvalidate();
    // 注意：这里不能用 notifyRootsOnContentUpload()——它内部先调 currentUser()（定义在 core/11_auth.php），
    // 而 question-api.php 的加载链不含 11_auth.php；且它只在「当前会话是内容管理员」时才发通知，
    // 外部密钥通道没有会话，语义上本就该直接通知 root。notifyRoots 自带 try/catch 且不依赖 session。
    if ($uploaded > 0 && function_exists('notifyRoots')) {
        try {
            notifyRoots('content_upload', '外部 API 上传了资料',
                '密钥「' . (string)$apiKey['name'] . '」通过题库 API 上传了 ' . $uploaded . ' 份资料，请抽空确认分类与可见性。',
                (int)($ids[count($ids) - 1]['material_id'] ?? 0));
        } catch (Throwable $e) {
            // 通知失败绝不能把已成功的上传变成 500（文件和库行都已落定）
            error_log('material api notify failed: ' . $e->getMessage());
        }
    }
    if ($uploaded === 0 && $skipped === 0 && $errors) questionApiResponse(422, false, '所有文件均未通过处理', [
        'uploaded' => 0, 'skipped' => 0, 'errors' => $errors, 'items' => $ids]);
    // 必须写 {$var}：全角逗号「，」的 UTF-8 字节均 ≥0x80，PHP 把 "$uploaded，重复跳过" 解析成一个变量名
    questionApiResponse(200, true, "上传完成：新增 {$uploaded}，重复跳过 {$skipped}，失败 " . count($errors), [
        'uploaded' => $uploaded, 'skipped' => $skipped, 'errors' => $errors, 'items' => $ids]);
}

/** POST ?action=material_meta（JSON）—— 批量改资料元数据，不动文件本体 */
function materialApiMetaUpdate(SQLite3 $db, array $payload): array {
    $updates = $payload['updates'] ?? null;
    if (!is_array($updates) || !$updates) questionApiResponse(400, false, 'updates 必须是非空数组');
    if (count($updates) > 100) questionApiResponse(422, false, '单次最多更新 100 条资料');

    $allowed = ['subject', 'description', 'remark', 'source_note', 'education_level', 'access_level', 'category_id'];
    $updated = 0; $notFound = 0; $errors = [];
    $catCache = [];
    foreach ($updates as $index => $item) {
        if (!is_array($item) || (int)($item['id'] ?? 0) <= 0) { $errors[] = ['index' => $index, 'message' => '每项必须包含正整数 id']; continue; }
        $id = (int)$item['id'];
        $row = dbFetchOne($db, 'SELECT id, education_level FROM main.materials WHERE id=?', [$id]);
        if (!$row) { $notFound++; $errors[] = ['index' => $index, 'message' => "资料不存在: $id"]; continue; }

        $sets = []; $args = [];
        foreach ($allowed as $field) {
            if (!array_key_exists($field, $item)) continue;
            $val = $item[$field];
            if ($field === 'education_level') {
                $val = strtolower(trim((string)$val));
                if (!in_array($val, ['junior', 'senior'], true)) { $errors[] = ['index' => $index, 'message' => 'education_level 只能是 junior 或 senior']; continue 2; }
            } elseif ($field === 'access_level') {
                $val = strtolower(trim((string)$val));
                if (!in_array($val, ['free', 'vip'], true)) { $errors[] = ['index' => $index, 'message' => 'access_level 只能是 free 或 vip']; continue 2; }
            } elseif ($field === 'category_id') {
                $val = (int)$val;
                if ($val < 0) { $errors[] = ['index' => $index, 'message' => 'category_id 不能为负']; continue 2; }
                if ($val > 0) {
                    if (!isset($catCache[$val])) {
                        $c = dbFetchOne($db, 'SELECT id FROM main.material_categories WHERE id=?', [$val]);
                        $catCache[$val] = $c !== null && $c !== false;
                    }
                    if (!$catCache[$val]) { $errors[] = ['index' => $index, 'message' => "category_id 不存在: $val"]; continue 2; }
                }
            } else {
                $val = mb_substr(sanitizeInput((string)$val), 0, $field === 'description' ? 300 : ($field === 'subject' ? 40 : 200));
            }
            $sets[] = "$field=?"; $args[] = $val;
        }
        if (!$sets) { $errors[] = ['index' => $index, 'message' => '没有可更新的字段，允许：' . implode('/', $allowed)]; continue; }
        $args[] = $id;
        dbQuery($db, 'UPDATE main.materials SET ' . implode(',', $sets) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?', $args);
        $updated++;
    }
    return ['updated' => $updated, 'not_found' => $notFound, 'errors' => $errors];
}
