<?php
/**
 * 资料中心、下载与需求接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在统一 try/catch 内委托给 materialAction($db, $action)。
 */

function materialActionHandles(string $action): bool {
    return in_array($action, [
        'material_list',
        'material_upload',
        'material_extract',
        'material_batch_confirm',
        'material_update',
        'material_delete',
        'material_category_list',
        'material_category_add',
        'material_category_update',
        'material_category_delete',
        'material_request_submit',
        'material_request_list_mine',
        'admin_material_request_list',
        'admin_material_request_update',
        'material_get_token',
        'material_download',
    ], true);
}

/**
 * 解析资料需求关联的资料 ID 列表。
 * 前端以 JSON 数组字符串提交；兼容直接传数组。返回 null 表示参数非法。
 */
function materialRequestParseMaterialIds($raw): ?array {
    if (is_array($raw)) {
        $list = $raw;
    } else {
        $raw = trim((string)$raw);
        if ($raw === '') return [];
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) return null;
        $list = $decoded;
    }
    $ids = [];
    foreach ($list as $value) {
        if (is_int($value)) {
            $id = $value;
        } elseif (is_string($value) && ctype_digit(trim($value))) {
            $id = (int)trim($value);
        } else {
            return null;
        }
        if ($id <= 0) return null;
        $ids[$id] = $id;
    }
    return array_values($ids);
}

/** 当前已关联的资料 ID（按关联顺序）。 */
function materialRequestLinkedIds($db, int $requestId): array {
    $rows = dbFetchAll($db, 'SELECT material_id FROM material_request_deliveries WHERE request_id=? ORDER BY id ASC', [$requestId]);
    $ids = [];
    foreach ($rows as $row) $ids[] = (int)$row['material_id'];
    return $ids;
}

/**
 * 批量查询资料需求的关联资料，避免列表页 N+1 查询。
 * $approvedOnly=true 时只返回已通过审核的资料（用户端展示用）。
 */
function materialRequestDeliveriesMap($db, array $requestIds, bool $approvedOnly = false): array {
    $ids = [];
    foreach ($requestIds as $rid) {
        $rid = (int)$rid;
        if ($rid > 0) $ids[$rid] = $rid;
    }
    if (!$ids) return [];
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $sql = "SELECT d.request_id, d.created_at AS linked_at, m.id, m.filename, m.subject, m.education_level,
                   m.category_id, m.file_size, m.mime_type, m.uploaded_at, COALESCE(m.audit_status, 'approved') AS audit_status
            FROM material_request_deliveries d
            JOIN materials m ON m.id = d.material_id
            WHERE d.request_id IN ($placeholders)";
    if ($approvedOnly) $sql .= " AND COALESCE(m.audit_status, 'approved') = 'approved'";
    $sql .= ' ORDER BY d.id ASC';
    $rows = dbFetchAll($db, $sql, array_values($ids));
    $map = [];
    foreach ($rows as $row) {
        $requestId = (int)$row['request_id'];
        unset($row['request_id']);
        $row['id'] = (int)$row['id'];
        $row['file_size'] = (int)$row['file_size'];
        if ($row['category_id'] !== null) $row['category_id'] = (int)$row['category_id'];
        if ($approvedOnly) {
            unset($row['audit_status']);
        } else {
            $row['audit_status'] = (string)$row['audit_status'];
        }
        $map[$requestId][] = $row;
    }
    return $map;
}

function materialAction($db, string $action): void {
    switch ($action) {
            // ============== P2-C：资料下载 ======================
            // =====================================================

            // ---------- 资料列表（登录即可；按 subject/category/keyword 过滤） ----------
            case 'material_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $subject = sanitizeInput($_POST['subject'] ?? $_GET['subject'] ?? '');
                $keyword = sanitizeInput($_POST['keyword'] ?? $_GET['keyword'] ?? '');
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? $_GET['education_level'] ?? '', '');
                $categoryId = isset($_POST['category_id']) ? (int)$_POST['category_id'] : (isset($_GET['category_id']) ? (int)$_GET['category_id'] : 0);
                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $pageSize = (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 0);
                if ($pageSize <= 0) $pageSize = 0; // 0 表示不分页
                // 管理员在资料中心可选择"全部学段"查看所有资料（不再强制必须选具体学段）；
                // 若需限制学段仅用于筛选，空值即代表跨学段浏览。
                $where = ['1=1']; $args = [];
                if ($educationLevel !== '') { $where[] = 'education_level=?'; $args[] = $educationLevel; }
                if ($subject !== '') { $where[] = "subject=?"; $args[] = $subject; }
                if ($categoryId > 0) { $where[] = 'category_id=?'; $args[] = $categoryId; }
                if ($keyword !== '') { $where[] = "(filename LIKE ? OR description LIKE ?)"; $args[] = "%$keyword%"; $args[] = "%$keyword%"; }
                $wSql = implode(' AND ', $where);

                // 总数
                $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials WHERE $wSql", $args);
                $total = (int)($totalRow['c'] ?? 0);

                $limitSql = ''; $limitArgs = [];
                if ($pageSize > 0) {
                    $offset = ($page - 1) * $pageSize;
                    $limitSql = " LIMIT ? OFFSET ?";
                    $limitArgs = [$pageSize, $offset];
                }

                $rows = dbFetchAll($db, "SELECT id, filename, file_size, mime_type, subject, description, uploaded_at, updated_at, downloads, education_level, category_id, access_level, remark, source_note, audit_status FROM materials WHERE $wSql ORDER BY id DESC{$limitSql}", array_merge($args, $limitArgs));
                // 科目选项跟随学段/分类过滤，避免选择高中后仍出现初中科目
                $subjectWhere = ["subject IS NOT NULL AND subject <> ''"];
                $subjectArgs = [];
                if ($educationLevel !== '') { $subjectWhere[] = 'education_level=?'; $subjectArgs[] = $educationLevel; }
                if ($categoryId > 0) { $subjectWhere[] = 'category_id=?'; $subjectArgs[] = $categoryId; }
                $subjects = dbFetchAll($db, 'SELECT DISTINCT subject FROM materials WHERE ' . implode(' AND ', $subjectWhere) . ' ORDER BY subject ASC', $subjectArgs);
                // 分类列表：如果选了学段就只返回该学段的分类
                $catWhere = ''; $catArgs = [];
                if ($educationLevel !== '') { $catWhere = 'WHERE education_level=?'; $catArgs[] = $educationLevel; }
                $categories = dbFetchAll($db, "SELECT id, name, education_level, sort_order FROM material_categories {$catWhere} ORDER BY sort_order ASC, id ASC", $catArgs);
                $materialAccess = platformMaterialAccessInfo((int)getUid(), ['access_level' => 'vip']);
                foreach ($rows as &$r) {
                    $r['file_size'] = (int)$r['file_size'];
                    $r['downloads'] = (int)$r['downloads'];
                    $r['access_level'] = ($r['access_level'] ?? 'free') === 'vip' ? 'vip' : 'free';
                    $r['needs_vip'] = $r['access_level'] === 'vip' && !$materialAccess['vip_active'] && !$materialAccess['is_admin'];
                    $r['can_download'] = !$r['needs_vip'] || $materialAccess['free_remaining'] > 0;
                    // 保持 UTC 字符串，由前端根据本地时区转换显示
                }
                unset($r);
                jsonOut(true, "", [
                    'materials' => $rows,
                    'subjects' => array_column($subjects, 'subject'),
                    'categories' => $categories,
                    'education_levels' => ['junior', 'senior'],
                    'can_upload' => isAdmin(),
                    'total' => $total,
                    'page' => $page,
                    'page_size' => $pageSize > 0 ? $pageSize : $total,
                    'access' => $materialAccess,
                ]);
                break;

            // ---------- 管理员上传 ----------
            case 'material_upload':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                if (empty($_FILES['file'])) jsonOut(false, "请选择文件");
                $f = $_FILES['file'];
                if (!is_uploaded_file($f['tmp_name']) || $f['error'] !== UPLOAD_ERR_OK) {
                    jsonOut(false, "文件上传失败，错误码：" . ($f['error'] ?? 'unknown'));
                }
                // 50MB
                $max = 50 * 1024 * 1024;
                if ((int)$f['size'] > $max) jsonOut(false, "文件超过 50MB 上限");
                // 扩展名白名单（以实际上传文件为准，防止伪造）
                $allowedExts = ['pdf','doc','docx','txt','md','xls','xlsx','ppt','pptx','zip','rar','7z'];
                $archiveExts = ['zip','rar','7z'];  // 压缩包要自动解压
                $realName = (string)$f['name'];
                $ext = strtolower(pathinfo($realName, PATHINFO_EXTENSION));
                if (!in_array($ext, $allowedExts, true)) {
                    jsonOut(false, "不允许的扩展名：$ext。仅允许：" . implode('/', $allowedExts));
                }

                // ===== 压缩包走解压流程（两步：extract → 前端展示 → confirm 入库）=====
                if (in_array($ext, $archiveExts, true)) {
                    _material_extract_archive($f, $realName, $ext);  // 调顶级函数（内部 jsonOut exit）
                }
                // 显示文件名：优先用前端传入的 filename，否则用原始文件名
                $customName = trim((string)($_POST['filename'] ?? ''));
                $origName = $customName !== '' ? $customName : $realName;
                // 确保扩展名一致（安全：扩展名始终以实际上传文件为准）
                $origExt = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
                if ($origExt !== $ext) {
                    $origName = preg_replace('/\.[^.]+$/', '', $origName) . '.' . $ext;
                }
                // MIME 粗略过滤（不强制，仅做参考）
                $mime = '';
                if (function_exists('finfo_open')) {
                    $finfo = @finfo_open(FILEINFO_MIME_TYPE);
                    if ($finfo) {
                        $mime = @finfo_file($finfo, $f['tmp_name']);
                        @finfo_close($finfo);
                    }
                }
                if (!$mime && function_exists('mime_content_type')) {
                    $mime = @mime_content_type($f['tmp_name']);
                }
                if (!$mime) {
                    $cmd = sprintf('file --mime-type -b %s', escapeshellarg($f['tmp_name']));
                    $mime = trim((string)@shell_exec($cmd));
                }

                $subject = sanitizeInput($_POST['subject'] ?? '');
                $desc    = sanitizeInput($_POST['description'] ?? '');
                $categoryId = (int)($_POST['category_id'] ?? 0);
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请选择所属学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);

                // 安全存储文件名
                $matDir = __DIR__ . '/../../../materials';
                // 用 CSPRNG 而不是 uniqid：时间可预测，且更不容易撞名
                $stored = 'mat_' . bin2hex(random_bytes(16)) . '.' . $ext;
                $stored = preg_replace('/[^A-Za-z0-9._-]/', '', $stored);

                // ===== 所有资料统一走 bridge；PDF 成功加平台水印后才发布 =====
                [$fileB64, $sourceSha, $sourceSize] = _file_b64_sha($f['tmp_name']);
                $isPdf = $ext === 'pdf';
                $bridgeRes = _bridge_storage('/storage/store', [
                    'stored_name' => $stored,
                    'sha256' => $sourceSha,
                    'size' => $sourceSize,
                    'mime' => $mime,
                    'file_b64' => $fileB64,
                    'watermark_platform' => $isPdf,
                    'title' => $origName,
                ]);
                @unlink($f['tmp_name']);

                if (!$bridgeRes['ok']) {
                    $err = $bridgeRes['error'] ?: '家里云存储失败';
                    if (str_contains($err, 'worker offline')) jsonOut(false, "家里云存储未上线，请检查 bridge-client");
                    jsonOut(false, ($isPdf ? 'PDF 平台水印生成失败，原件未发布：' : '存储到家里云失败：') . $err);
                }

                $data = $bridgeRes['data'];
                $homeSourceSha = (string)($data['source_sha256'] ?? '');
                $finalSha = (string)($data['sha256'] ?? '');
                $finalSize = (int)($data['size'] ?? 0);
                $watermarkVersion = (int)($data['watermark_version'] ?? 0);
                if ($homeSourceSha === '' || !hash_equals($sourceSha, $homeSourceSha)) {
                    _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                    jsonOut(false, "源文件传输校验失败 (source={$sourceSha} home_source={$homeSourceSha})");
                }
                if ($finalSha === '' || $finalSize <= 0 || ($isPdf && $watermarkVersion !== 1)) {
                    _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                    jsonOut(false, '平台版文件校验失败，资料未入库');
                }

                $watermarkStatus = $isPdf ? 'ready' : 'not_applicable';
                dbQuery($db,
                    "INSERT INTO materials(filename, stored_name, file_path, file_size, mime_type, subject, description, uploaded_by, education_level, category_id, sha256, source_sha256, storage_node, revision, platform_watermark_version, platform_watermark_status, platform_watermarked_at, processing_error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,CASE WHEN ?='ready' THEN CURRENT_TIMESTAMP ELSE NULL END,NULL)",
                    [$origName, $stored, '', $finalSize, $mime, $subject, $desc, getUid(), $educationLevel, $categoryId > 0 ? $categoryId : null, $finalSha, $sourceSha, 'home', $isPdf ? 1 : null, $watermarkStatus, $watermarkStatus]
                );
                $newId = (int)$db->lastInsertRowID();
                publicOverviewCacheInvalidate();
                notifyRootsOnContentUpload('内容管理员上传了新资料', '「' . $origName . '」已上传，请抽空确认内容与分类。', $newId);
                jsonOut(true, "上传成功（家里云存储）", [
                    'material_id' => $newId, 'filename' => $origName,
                    'size' => $finalSize, 'source_sha256' => $sourceSha,
                    'sha256' => $finalSha, 'watermark_version' => $watermarkVersion,
                    'education_level' => $educationLevel,
                ]);
                break;

            // ---------- 压缩包解压入口（独立上传走此 case, material_upload 里也调同函数）----------
            case 'material_extract':
                requireContentPermission('material_manage');
                if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) jsonOut(false, '请上传压缩包');
                $f = $_FILES['file'];
                $ext = strtolower(pathinfo((string)$f['name'], PATHINFO_EXTENSION));
                if (!in_array($ext, ['zip','rar','7z'], true)) jsonOut(false, '仅支持 zip/rar/7z');
                _material_extract_archive($f, (string)$f['name'], $ext);  // 内部 jsonOut exit
                break;

            // ---------- 批量确认入库（前端展示后调此接口）----------
            case 'material_batch_confirm':
                requireContentPermission('material_manage');
                $token = trim((string)($_POST['token'] ?? ''));
                if ($token === '' || !preg_match('/^ext_[a-f0-9]{16}$/', $token)) jsonOut(false, 'token 无效');
                $tmpDir = __DIR__ . '/../../../materials/tmp_extract/' . $token;
                if (!is_dir($tmpDir)) jsonOut(false, '临时目录已过期，请重新上传');

                $meta = json_decode(@file_get_contents($tmpDir . '/.meta') ?: '', true);
                $items = json_decode($_POST['items'] ?? '[]', true);
                if (!is_array($items) || !count($items)) jsonOut(false, '没有选中任何文件');

                $matDir = __DIR__ . '/../../../materials';
                $okExt = ['pdf','doc','docx','txt','md','xls','xlsx','ppt','pptx','jpg','jpeg','png','gif','webp','bmp'];
                $uploadedBy = getUid();
                $successCount = 0;
                $errors = [];

                foreach ($items as $idx => $it) {
                    $filename = sanitizeInput((string)($it['filename'] ?? ''));
                    if ($filename === '' || preg_match('/[\/\\\\]/', $filename)) { $errors[] = "第 $idx 项文件名非法"; continue; }
                    $src = $tmpDir . '/' . $filename;
                    if (!is_file($src)) { $errors[] = "文件丢失: $filename"; continue; }
                    $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
                    if (!in_array($ext, $okExt, true)) { $errors[] = "扩展名不支持: $filename"; continue; }

                    $level = validateEducationLevel($it['education_level'] ?? 'junior');
                    $subject = sanitizeInput($it['subject'] ?? '');
                    $categoryId = (int)($it['category_id'] ?? 0);
                    $desc = sanitizeInput($it['description'] ?? '');

                    $mime = '';
                    if (function_exists('finfo_open')) {
                        $finfo = @finfo_open(FILEINFO_MIME_TYPE);
                        if ($finfo) { $mime = @finfo_file($finfo, $src); @finfo_close($finfo); }
                    }

                    $stored = 'mat_' . bin2hex(random_bytes(8)) . '.' . $ext;
                    $stored = preg_replace('/[^A-Za-z0-9._-]/', '', $stored);
                    try {
                        [$fileB64, $sourceSha, $sourceSize] = _file_b64_sha($src);
                    } catch (Throwable $e) {
                        $errors[] = "读取失败: $filename ({$e->getMessage()})";
                        continue;
                    }
                    $isPdf = $ext === 'pdf';
                    $bridgeRes = _bridge_storage('/storage/store', [
                        'stored_name' => $stored, 'sha256' => $sourceSha,
                        'size' => $sourceSize, 'mime' => $mime, 'file_b64' => $fileB64,
                        'watermark_platform' => $isPdf, 'title' => $filename,
                    ]);
                    if (!$bridgeRes['ok']) {
                        $errors[] = ($isPdf ? "PDF 水印失败" : "远端存储失败") . ": $filename ({$bridgeRes['error']})";
                        continue;
                    }
                    $data = $bridgeRes['data'];
                    $homeSourceSha = (string)($data['source_sha256'] ?? '');
                    $finalSha = (string)($data['sha256'] ?? '');
                    $finalSize = (int)($data['size'] ?? 0);
                    $watermarkVersion = (int)($data['watermark_version'] ?? 0);
                    if ($homeSourceSha === '' || !hash_equals($sourceSha, $homeSourceSha) || $finalSha === '' || $finalSize <= 0 || ($isPdf && $watermarkVersion !== 1)) {
                        _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                        $errors[] = "远端校验失败: $filename";
                        continue;
                    }
                    $watermarkStatus = $isPdf ? 'ready' : 'not_applicable';
                    try {
                        dbQuery($db,
                            "INSERT INTO materials(filename, stored_name, file_path, file_size, mime_type, subject, description, uploaded_by, education_level, category_id, sha256, source_sha256, storage_node, revision, platform_watermark_version, platform_watermark_status, platform_watermarked_at, processing_error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,CASE WHEN ?='ready' THEN CURRENT_TIMESTAMP ELSE NULL END,NULL)",
                            [$filename, $stored, '', $finalSize, $mime, $subject, $desc, $uploadedBy, $level, $categoryId > 0 ? $categoryId : null, $finalSha, $sourceSha, 'home', $isPdf ? 1 : null, $watermarkStatus, $watermarkStatus]
                        );
                        @unlink($src);
                        $successCount++;
                    } catch (Throwable $e) {
                        _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                        $errors[] = "入库失败: $filename ({$e->getMessage()})";
                    }
                }

                // 成功项已删除；失败项连同元数据保留，便于修正后重试
                $remaining = array_values(array_filter(glob($tmpDir . '/*') ?: [], function($path) {
                    return is_file($path) && basename($path) !== '.meta';
                }));
                if (!$remaining) {
                    @unlink($tmpDir . '/.meta');
                    @rmdir($tmpDir);
                }

                // 顺便清其他过期的 tmp_extract 目录（>24h）
                foreach (glob(__DIR__ . '/../../../materials/tmp_extract/*/.meta') as $mf) {
                    $m = json_decode(@file_get_contents($mf) ?: '', true);
                    if (isset($m['created']) && time() - (int)$m['created'] > 86400) {
                        $oldDir = dirname($mf);
                        foreach (glob($oldDir . '/*') as $og) @unlink($og);
                        @rmdir($oldDir);
                    }
                }

                if ($successCount > 0) {
                    publicOverviewCacheInvalidate();
                    notifyRootsOnContentUpload('内容管理员批量上传了资料', "本次批量入库 $successCount 个文件，请抽空确认。", 0);
                }
                jsonOut(true, "批量入库完成：成功 $successCount 个" . ($errors ? '，' . count($errors) . ' 个跳过' : ''), [
                    'success_count' => $successCount,
                    'errors' => $errors,
                ]);
                break;

            // ---------- 管理员编辑资料元数据 ----------
            case 'material_update':
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                if (!dbFetchOne($db, 'SELECT id FROM materials WHERE id=?', [$id])) jsonOut(false, '资料不存在');
                $filename = trim((string)($_POST['filename'] ?? ''));
                $subject = sanitizeInput($_POST['subject'] ?? '');
                $desc = sanitizeInput($_POST['description'] ?? '');
                $categoryId = (int)($_POST['category_id'] ?? 0);
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请选择所属学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);
                if ($filename === '') jsonOut(false, '文件名不能为空');
                dbQuery($db, 'UPDATE materials SET filename=?, subject=?, description=?, education_level=?, category_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$filename, $subject, $desc, $educationLevel, $categoryId > 0 ? $categoryId : null, $id]);
                publicOverviewCacheInvalidate();
                jsonOut(true, '资料信息已更新');
                break;

            // ---------- 管理员删除 ----------
            case 'material_delete':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                $mat = dbFetchOne($db, "SELECT * FROM materials WHERE id=?", [$id]);
                if (!$mat) jsonOut(false, "资料不存在");
                $absPath = __DIR__ . '/../../../' . trim(str_replace('/', DIRECTORY_SEPARATOR, $mat['file_path']), '\\/');
                try {
                    $db->exec('BEGIN');
                    dbQuery($db, "DELETE FROM materials WHERE id=?", [$id]);
                    if (file_exists($absPath)) @unlink($absPath);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "删除失败：" . $e->getMessage());
                }
                publicOverviewCacheInvalidate();
                jsonOut(true, "已删除");
                break;

            // ---------- 资料分类列表 ----------
            case 'material_category_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? $_GET['education_level'] ?? '', '');
                $where = []; $args = [];
                if ($educationLevel !== '') { $where[] = 'education_level=?'; $args[] = $educationLevel; }
                $wSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
                $rows = dbFetchAll($db, "SELECT id, name, education_level, sort_order FROM material_categories {$wSql} ORDER BY sort_order ASC, id ASC", $args);
                foreach ($rows as &$r) {
                    $r['id'] = (int)$r['id'];
                    $r['sort_order'] = (int)$r['sort_order'];
                    // 每个分类下的资料数量
                    $cnt = dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials WHERE category_id=?", [$r['id']]);
                    $r['material_count'] = (int)($cnt['c'] ?? 0);
                }
                unset($r);
                jsonOut(true, "", ['categories' => $rows]);
                break;

            // ---------- 资料分类新增 ----------
            case 'material_category_add':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $name = trim(preg_replace('/\s+/u', ' ', (string)($_POST['name'] ?? '')));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? 'junior');
                $sortOrder = (int)($_POST['sort_order'] ?? 0);
                if ($name === '') jsonOut(false, "分类名称不能为空");
                // 同一学段内名称不能重复（DB UNIQUE 索引兜底，这里提前给出友好提示）
                $exist = dbFetchOne($db, "SELECT id FROM material_categories WHERE name=? AND education_level=?", [$name, $educationLevel]);
                if ($exist) jsonOut(false, "该学段下已有同名分类");
                try {
                    dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", [$name, $educationLevel, $sortOrder]);
                } catch (Exception $e) {
                    if (stripos($e->getMessage(), 'UNIQUE constraint') !== false) {
                        jsonOut(false, "该学段下已有同名分类");
                    }
                    throw $e;
                }
                jsonOut(true, "分类已创建", ['id' => (int)$db->lastInsertRowID()]);
                break;

            // ---------- 资料分类编辑 ----------
            case 'material_category_update':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                $name = trim(preg_replace('/\s+/u', ' ', (string)($_POST['name'] ?? '')));
                $sortOrder = (int)($_POST['sort_order'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                if ($name === '') jsonOut(false, "分类名称不能为空");
                $cat = dbFetchOne($db, "SELECT * FROM material_categories WHERE id=?", [$id]);
                if (!$cat) jsonOut(false, "分类不存在");
                // 检查重名
                $exist = dbFetchOne($db, "SELECT id FROM material_categories WHERE name=? AND education_level=? AND id<>?", [$name, $cat['education_level'], $id]);
                if ($exist) jsonOut(false, "该学段下已有同名分类");
                try {
                    dbQuery($db, "UPDATE material_categories SET name=?, sort_order=? WHERE id=?", [$name, $sortOrder, $id]);
                } catch (Exception $e) {
                    if (stripos($e->getMessage(), 'UNIQUE constraint') !== false) {
                        jsonOut(false, "该学段下已有同名分类");
                    }
                    throw $e;
                }
                jsonOut(true, "分类已更新");
                break;

            // ---------- 资料分类删除 ----------
            case 'material_category_delete':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                $cat = dbFetchOne($db, "SELECT * FROM material_categories WHERE id=?", [$id]);
                if (!$cat) jsonOut(false, "分类不存在");
                // 有资料的分类不能删
                $cnt = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials WHERE category_id=?", [$id])['c'];
                if ($cnt > 0) jsonOut(false, "该分类下还有 {$cnt} 份资料，无法删除");
                dbQuery($db, "DELETE FROM material_categories WHERE id=?", [$id]);
                jsonOut(true, "分类已删除");
                break;

            // ---------- 资料需求反馈：用户提交 ----------
            case 'material_request_submit':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $title = trim(strip_tags((string)($_POST['title'] ?? '')));
                $content = trim(strip_tags((string)($_POST['content'] ?? '')));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? '', '');
                $subject = trim(strip_tags((string)($_POST['subject'] ?? '')));
                $contact = trim(strip_tags((string)($_POST['contact'] ?? '')));
                if ($content === '' || mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '需求描述至少 2 个字符');
                if (mb_strlen($content, 'UTF-8') > 500) jsonOut(false, '需求描述不能超过 500 个字符');
                if (mb_strlen($title, 'UTF-8') > 50) jsonOut(false, '标题不能超过 50 个字符');
                if (mb_strlen($subject, 'UTF-8') > 30) jsonOut(false, '科目不能超过 30 个字符');
                if (mb_strlen($contact, 'UTF-8') > 50) jsonOut(false, '联系方式不能超过 50 个字符');
                if (preg_match('/[\x00-\x1F\x7F]/u', $content)) jsonOut(false, '内容包含非法字符');
                $user = currentUser();
                [$dayStart, $dayEnd] = chinaTodayUtcBounds();
                try {
                    $db->exec('BEGIN IMMEDIATE');
                    if (!$user || !in_array($user['role'], ['root', 'content_admin'], true)) {
                        $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM material_requests WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $dayStart, $dayEnd])['c'] ?? 0);
                        if ($count >= 5) {
                            $db->exec('ROLLBACK');
                            jsonOut(false, '每位用户每天最多提交 5 条资料需求，请明天再试');
                        }
                    }
                    dbQuery($db,
                        'INSERT INTO material_requests(user_id, title, content, education_level, subject, contact) VALUES(?,?,?,?,?,?)',
                        [$uid, $title, $content, $educationLevel, $subject, $contact]
                    );
                    $newId = (int)$db->lastInsertRowID();
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                    jsonOut(false, '提交失败：' . $e->getMessage());
                }
                jsonOut(true, '需求已提交，我们会尽快处理', ['id' => $newId]);
                break;

            // ---------- 资料需求反馈：我的列表 ----------
            case 'material_request_list_mine':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM material_requests WHERE user_id=?', [$uid])['c'] ?? 0);
                $items = dbFetchAll($db,
                    'SELECT id, title, content, education_level, subject, contact, status, admin_note, handled_at, created_at, updated_at FROM material_requests WHERE user_id=? ORDER BY id DESC LIMIT ? OFFSET ?',
                    [$uid, $size, ($page - 1) * $size]
                );
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'handled_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                $deliveries = materialRequestDeliveriesMap($db, array_column($items, 'id'), true);
                foreach ($items as &$item) {
                    // 仅在处理中/已满足时向用户展示交付资料；待处理（含重新打开）与已拒绝不展示。
                    $visible = in_array((string)$item['status'], ['processing', 'fulfilled'], true);
                    $item['deliveries'] = $visible ? ($deliveries[(int)$item['id']] ?? []) : [];
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            // ---------- 资料需求反馈：管理员列表 ----------
            case 'admin_material_request_list':
                $adminUid = requireContentPermission('material_manage');
                $page = max(1, (int)($_POST['page'] ?? 1));
                $size = max(1, min(100, (int)($_POST['page_size'] ?? 20)));
                $status = trim((string)($_POST['status'] ?? ''));
                $keyword = trim((string)($_POST['keyword'] ?? ''));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? '', '');
                $where = ['1=1']; $args = [];
                if (in_array($status, ['pending', 'processing', 'fulfilled', 'rejected'], true)) { $where[] = 'r.status=?'; $args[] = $status; }
                if ($educationLevel !== '') { $where[] = 'r.education_level=?'; $args[] = $educationLevel; }
                if ($keyword !== '') {
                    $where[] = '(r.title LIKE ? OR r.content LIKE ? OR r.subject LIKE ? OR u.username LIKE ?)';
                    $like = '%' . $keyword . '%';
                    array_push($args, $like, $like, $like, $like);
                }
                $whereSql = implode(' AND ', $where);
                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM material_requests r JOIN users u ON u.id=r.user_id WHERE $whereSql", $args)['c'] ?? 0);
                $items = dbFetchAll($db,
                    "SELECT r.id, r.user_id, u.username, r.title, r.content, r.education_level, r.subject, r.contact, r.status, r.admin_note, r.handled_by, r.handled_at, r.created_at, r.updated_at
                     FROM material_requests r LEFT JOIN users u ON u.id=r.user_id
                     WHERE $whereSql ORDER BY r.id DESC LIMIT ? OFFSET ?",
                    array_merge($args, [$size, ($page - 1) * $size])
                );
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'handled_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                $deliveries = materialRequestDeliveriesMap($db, array_column($items, 'id'), false);
                foreach ($items as &$item) {
                    $item['deliveries'] = $deliveries[(int)$item['id']] ?? [];
                }
                unset($item);
                log_admin_action('list_material_requests', $adminUid);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            // ---------- 资料需求反馈：管理员处理 ----------
            case 'admin_material_request_update':
                $adminUid = requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                $action = trim((string)($_POST['request_action'] ?? ''));
                $note = trim(strip_tags((string)($_POST['admin_note'] ?? '')));
                if ($id <= 0 || mb_strlen($note, 'UTF-8') > 500) jsonOut(false, '参数无效或备注过长');
                $allowedActions = ['fulfill', 'reject', 'processing', 'reopen'];
                if (!in_array($action, $allowedActions, true)) jsonOut(false, '操作无效');
                $req = dbFetchOne($db, 'SELECT id, user_id, title, status, admin_note FROM material_requests WHERE id=?', [$id]);
                if (!$req) jsonOut(false, '需求不存在');
                $statusMap = ['fulfill' => 'fulfilled', 'reject' => 'rejected', 'processing' => 'processing', 'reopen' => 'pending'];
                $status = $statusMap[$action];
                $oldStatus = (string)$req['status'];
                $oldNote = (string)($req['admin_note'] ?? '');
                $oldIds = materialRequestLinkedIds($db, $id);

                $hasMaterialIds = array_key_exists('material_ids', $_POST);
                $submittedIds = [];
                if ($hasMaterialIds) {
                    $submittedIds = materialRequestParseMaterialIds($_POST['material_ids']);
                    if ($submittedIds === null) jsonOut(false, '关联资料参数无效');
                    if (count($submittedIds) > 20) jsonOut(false, '单条需求最多关联 20 份资料');
                    if ($submittedIds) {
                        $placeholders = implode(',', array_fill(0, count($submittedIds), '?'));
                        $rows = dbFetchAll($db, "SELECT id, COALESCE(audit_status, 'approved') AS audit_status FROM materials WHERE id IN ($placeholders)", $submittedIds);
                        $approved = [];
                        foreach ($rows as $row) {
                            if ((string)$row['audit_status'] === 'approved') $approved[(int)$row['id']] = true;
                        }
                        foreach ($submittedIds as $mid) {
                            if (!isset($approved[$mid])) jsonOut(false, '关联资料不存在或尚未通过审核：#' . $mid);
                        }
                    }
                }
                $targetIds = $hasMaterialIds ? $submittedIds : $oldIds;

                if ($action === 'fulfill' && $note === '' && !count($targetIds)) {
                    jsonOut(false, '标记已满足前，请关联至少一份资料或填写处理说明');
                }
                if ($action === 'reject' && $note === '') {
                    jsonOut(false, '拒绝需求时请填写处理说明');
                }

                try {
                    $db->exec('BEGIN IMMEDIATE');
                    if ($action === 'reopen') {
                        dbQuery($db,
                            'UPDATE material_requests SET status=?, handled_by=NULL, handled_at=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                            [$status, $id]
                        );
                    } else {
                        dbQuery($db,
                            'UPDATE material_requests SET status=?, admin_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                            [$status, $note, $adminUid, $id]
                        );
                    }
                    if ($hasMaterialIds) {
                        dbQuery($db, 'DELETE FROM material_request_deliveries WHERE request_id=?', [$id]);
                        foreach ($targetIds as $mid) {
                            dbQuery($db,
                                'INSERT OR IGNORE INTO material_request_deliveries(request_id, material_id, created_by) VALUES(?,?,?)',
                                [$id, $mid, $adminUid]
                            );
                        }
                    }
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                    error_log('admin_material_request_update failed: ' . $e->getMessage());
                    jsonOut(false, '更新失败，请稍后重试');
                }

                $newNote = $action === 'reopen' ? $oldNote : $note;
                $sortedOld = $oldIds;
                $sortedNew = $targetIds;
                sort($sortedOld);
                sort($sortedNew);
                $changed = $status !== $oldStatus || $newNote !== $oldNote || $sortedOld !== $sortedNew;
                if ($changed) {
                    $statusLabels = ['pending' => '待处理', 'processing' => '处理中', 'fulfilled' => '已满足', 'rejected' => '已拒绝'];
                    $notifyTitles = [
                        'fulfill' => '资料需求已满足',
                        'reject' => '资料需求被拒绝',
                        'processing' => '资料需求处理中',
                        'reopen' => '资料需求已重新打开',
                    ];
                    $reqTitle = trim((string)($req['title'] ?? ''));
                    $body = '你的资料需求' . ($reqTitle !== '' ? '「' . $reqTitle . '」' : ' #' . $id)
                        . '状态更新为「' . $statusLabels[$status] . '」';
                    if ($action !== 'reopen' && $newNote !== '') $body .= '：' . $newNote;
                    if (count($targetIds) > 0 && in_array($action, ['fulfill', 'processing'], true)) {
                        $body .= '（已关联 ' . count($targetIds) . ' 份资料）';
                    }
                    $body = mb_substr($body, 0, 180, 'UTF-8');
                    notifyUser((int)$req['user_id'], 'material_request', $notifyTitles[$action], $body, $id);
                }
                log_admin_action('update_material_request_' . $action, $id);
                jsonOut(true, '状态已更新', ['status' => $status, 'linked_count' => count($targetIds)]);
                break;

            // ---------- 申请下载 token（登录即可；一次性；5 分钟有效） ----------
            case 'material_get_token':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                platformQuotaGate((int)getUid(), 'download');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                $mat = dbFetchOne($db, "SELECT * FROM materials WHERE id=?", [$id]);
                if (!$mat) jsonOut(false, "资料不存在");
                $uid = (int)getUid();
                $access = platformMaterialAccessInfo($uid, $mat);
                if (!$access['allowed']) {
                    jsonOut(false, "该资料为 VIP 资料，免费份数已用完，开通 VIP 后可下载", ['access' => $access]);
                }
                $user = dbFetchOne($db, "SELECT id, username FROM users WHERE id=?", [$uid]);
                if (!$user || trim((string)$user['username']) === '') jsonOut(false, '无法读取当前用户身份，请重新登录');
                $username = (string)$user['username'];
                $isPdf = strtolower(pathinfo((string)$mat['filename'], PATHINFO_EXTENSION)) === 'pdf'
                    || strtolower((string)($mat['mime_type'] ?? '')) === 'application/pdf';
                $variantName = '';
                $variantSha = '';
                if ($isPdf) {
                    if (($mat['storage_node'] ?? '') !== 'home'
                        || ($mat['platform_watermark_status'] ?? '') !== 'ready'
                        || (int)($mat['platform_watermark_version'] ?? 0) !== 1) {
                        jsonOut(false, '该 PDF 尚未完成平台水印处理，暂不可下载');
                    }
                    $revision = max(1, (int)($mat['revision'] ?? 1));
                    $identityHash = hash('sha256', $id . '|' . $revision . '|' . $uid . '|' . $username);
                    $expectedVariant = 'matv_' . substr($identityHash, 0, 40) . '.pdf';
                    $variant = dbFetchOne($db,
                        'SELECT variant_name, sha256, file_size FROM material_download_variants WHERE material_id=? AND user_id=? AND username=? AND material_revision=?',
                        [$id, $uid, $username, $revision]
                    );
                    if ($variant) {
                        // 校验已有专属文件；连接类错误（status=0）时信任数据库记录，避免把临时网络抖动
                        // 误判为“文件失效”而反复重新渲染
                        $inspect = _bridge_storage('/storage/inspect', [
                            'stored_name' => $variant['variant_name'], 'storage_scope' => 'variant',
                        ], 2, 30);
                        $inspectData = $inspect['data'];
                        $sizeOk = (int)($inspectData['size'] ?? 0) === (int)$variant['file_size'];
                        $shaOk = hash_equals((string)$variant['sha256'], (string)($inspectData['sha256'] ?? ''));
                        if (($inspect['ok'] && $sizeOk && $shaOk) || (int)$inspect['status'] === 0) {
                            $variantName = (string)$variant['variant_name'];
                            $variantSha = (string)$variant['sha256'];
                        }
                    }
                    if ($variantName === '') {
                        // 并发防护：同一用户对同一资料只允许一个渲染任务，其余请求等待复用结果
                        $lockFile = sys_get_temp_dir() . '/ss_variant_' . substr($identityHash, 0, 24) . '.lock';
                        $lk = @fopen($lockFile, 'c');
                        $locked = $lk ? flock($lk, LOCK_EX | LOCK_NB) : false;
                        if (!$locked) {
                            // 已有请求在渲染：最多等 30 秒复用其结果
                            for ($w = 0; $w < 30; $w++) {
                                sleep(1);
                                $again = dbFetchOne($db,
                                    'SELECT variant_name, sha256, file_size FROM material_download_variants WHERE material_id=? AND user_id=? AND username=? AND material_revision=?',
                                    [$id, $uid, $username, $revision]);
                                if ($again && (string)$again['variant_name'] === $expectedVariant) {
                                    $variantName = (string)$again['variant_name'];
                                    $variantSha = (string)$again['sha256'];
                                    break;
                                }
                            }
                            if ($lk) fclose($lk);
                            if ($variantName === '') {
                                jsonOut(false, '专属水印文件正在生成中，请稍候几秒后重试');
                            }
                        } else {
                            $variantName = $expectedVariant;
                            // 传输层错误重试 1 次（每次渲染可能耗时较久，不做多次重复渲染）
                            $variantRes = _bridge_storage('/storage/prepare-variant', [
                                'stored_name' => $mat['stored_name'], 'variant_name' => $variantName,
                                'username' => $username, 'user_id' => $uid,
                            ], 1, 190);
                            if (!$variantRes['ok']) {
                                flock($lk, LOCK_UN);
                                fclose($lk);
                                $reason = $variantRes['error'] ?: ($variantRes['status'] === 0 ? '存储桥连接超时' : '存储后端不可用');
                                jsonOut(false, "服务端准备专属水印文件失败：{$reason}。请稍后重试，若连续失败请联系管理员。");
                            }
                            $variantData = $variantRes['data'];
                            $variantSha = (string)($variantData['sha256'] ?? '');
                            $variantSize = (int)($variantData['size'] ?? 0);
                            if ($variantSha === '' || $variantSize <= 0 || ($variantData['variant_name'] ?? '') !== $variantName) {
                                flock($lk, LOCK_UN);
                                fclose($lk);
                                jsonOut(false, '服务端专属水印文件校验失败，请稍后重试');
                            }
                            dbQuery($db,
                                "INSERT INTO material_download_variants(material_id,user_id,username,material_revision,variant_name,sha256,file_size) VALUES(?,?,?,?,?,?,?) ON CONFLICT(material_id,user_id,username,material_revision) DO UPDATE SET variant_name=excluded.variant_name,sha256=excluded.sha256,file_size=excluded.file_size,updated_at=CURRENT_TIMESTAMP",
                                [$id, $uid, $username, $revision, $variantName, $variantSha, $variantSize]
                            );
                            flock($lk, LOCK_UN);
                            fclose($lk);
                        }
                    }
                }
                if (!isset($_SESSION['download_tokens']) || !is_array($_SESSION['download_tokens'])) {
                    $_SESSION['download_tokens'] = [];
                }
                // 清理过期 token
                $now = time();
                foreach ($_SESSION['download_tokens'] as $t => $info) {
                    if ($info['expires'] < $now) unset($_SESSION['download_tokens'][$t]);
                }
                $token = bin2hex(random_bytes(16));
                $_SESSION['download_tokens'][$token] = [
                    'material_id' => (int)$mat['id'],
                    'filename' => $mat['filename'],
                    'stored_name' => $mat['stored_name'],
                    'file_path' => $mat['file_path'],
                    'is_pdf' => $isPdf,
                    'variant_name' => $variantName,
                    'variant_sha256' => $variantSha,
                    'username' => $username,
                    'expires' => $now + 300, // 5 分钟
                    'uid' => $uid,
                    'access_level' => (string)($mat['access_level'] ?? 'free'),
                ];
                jsonOut(true, "", ['download_token' => $token]);
                break;

            // ---------- 下载直链（GET 携带 token；一次性消耗；过期失效） ----------
            case 'material_download':
                // GET 直链：用 $_GET 取
                $token = (string)($_GET['token'] ?? $_POST['token'] ?? '');
                if ($token === '' || !isset($_SESSION['download_tokens']) || !isset($_SESSION['download_tokens'][$token])) {
                    http_response_code(403);
                    $http_status = 403;
                    $title = '下载链接已失效';
                    $message = '您的下载链接无效或已过期，请返回资料中心重新获取。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                $info = $_SESSION['download_tokens'][$token];
                if (!is_array($info) || ($info['expires'] ?? 0) < time()) {
                    unset($_SESSION['download_tokens'][$token]);
                    http_response_code(410);
                    $http_status = 410;
                    $title = '下载链接已过期';
                    $message = '您的下载链接已过期，请返回资料中心重新获取。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                if (!isLoggedIn() || getUid() !== (int)($info['uid'] ?? 0)) {
                    http_response_code(403);
                    $http_status = 403;
                    $title = '下载链接不属于您';
                    $message = '当前登录用户与下载链接不匹配，请重新登录后在资料中心获取。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                $tokenUser = dbFetchOne($db, 'SELECT username FROM users WHERE id=?', [(int)getUid()]);
                if (!$tokenUser || !hash_equals((string)($info['username'] ?? ''), (string)$tokenUser['username'])) {
                    unset($_SESSION['download_tokens'][$token]);
                    http_response_code(409);
                    $http_status = 409;
                    $title = '用户身份已变化';
                    $message = '用户名已变化，请返回资料中心重新生成专属水印文件。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                $quotaInfo = platformQuotaInfo((int)getUid(), 'download');
                if (!$quotaInfo['exempt'] && (int)$quotaInfo['remaining'] <= 0) {
                    http_response_code(429);
                    $http_status = 429;
                    $title = '今日下载次数已用完';
                    $message = '普通用户每日下载有限额，明天再来或开通 VIP 享受更多次数。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                // ★ token 不一次性消费 — 留 5 分钟宽限让 iOS Safari 重试/预检
                // unset($_SESSION['download_tokens'][$token]);  // 之前注释掉, 改为过期自动清理

                // ===== 先查 DB 拿到 stored_name + sha256 =====
                $mid = (int)($info['material_id'] ?? 0);
                $storedName = (string)($info['stored_name'] ?? '');
                $expectedSha = '';
                $node = '';
                if ($mid > 0) {
                    $row = dbFetchOne($db, "SELECT stored_name, sha256, storage_node FROM materials WHERE id=?", [$mid]);
                    if ($row) {
                        $storedName = $row['stored_name'];
                        $expectedSha = $row['sha256'] ?? '';
                        $node = $row['storage_node'] ?? '';
                    }
                }
                if ($storedName === '') {
                    http_response_code(404);
                    include __DIR__ . '/../../error.php';
                    exit;
                }

                $isPdf = !empty($info['is_pdf']);
                if ($isPdf) {
                    $storedName = (string)($info['variant_name'] ?? '');
                    $expectedSha = (string)($info['variant_sha256'] ?? '');
                    if ($storedName === '' || $expectedSha === '') {
                        http_response_code(409);
                        $title = '专属水印文件未就绪';
                        $message = '请返回资料中心重新获取下载链接。';
                        include __DIR__ . '/../../error.php';
                        exit;
                    }
                }

                // 非 PDF 保留历史本地兼容；PDF 只允许从 variant scope 获取
                $matDir = __DIR__ . '/../../../materials';
                $localAbs = $matDir . DIRECTORY_SEPARATOR . $storedName;
                $useLocal = !$isPdf && ($node === '' || $node === 'local') && is_file($localAbs);
                $filename = (string)($info['filename'] ?? 'download');

                // 下载时再校验一次 VIP/免费份数，防止先生成多个 token 再一起下载
                $accessNow = platformMaterialAccessInfo((int)getUid(), ['access_level' => (string)($info['access_level'] ?? 'free')]);
                if (!$accessNow['allowed']) {
                    http_response_code(403);
                    $http_status = 403;
                    $title = 'VIP 资料';
                    $message = '免费份数已用完，开通 VIP 后可下载该资料。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }

                // 到这里文件/专属水印已就绪，才真正消耗今日下载额度与免费份数
                if (!platformQuotaConsume((int)getUid(), 'download', !$quotaInfo['exempt'])) {
                    http_response_code(429);
                    $http_status = 429;
                    $title = '今日下载次数已用完';
                    $message = '普通用户每日下载有限额，明天再来或开通 VIP 享受更多次数。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                platformStatsBump('material_downloaded');
                if ($accessNow['needs_vip']) {
                    platformMaterialRecordAccess((int)getUid(), (int)($info['material_id'] ?? 0), 'free');
                }

                if (!$useLocal) {
                    // 流式直传：边从桥读边发给用户，不落地 tmp，立即开始下载
                    if ($mid > 0) {
                        dbQuery($db, "UPDATE materials SET downloads = COALESCE(downloads,0) + 1 WHERE id=?", [$mid]);
                    }
                    $sentSize = null; $sentSha = null;
                    $okStream = _bridge_storage_stream([
                        'stored_name' => $storedName,
                        'storage_scope' => $isPdf ? 'variant' : 'material',
                    ], $filename, $sentSize, $sentSha);
                    if (!$okStream && (int)$sentSize === 0) {
                        // 尚未输出任何字节，可安全报错
                        http_response_code(502);
                        $http_status = 502;
                        $title = '存储后端暂不可用';
                        $message = '家里云存储暂不可用或文件不存在，请稍后重试。';
                        include __DIR__ . '/../../error.php';
                    }
                    exit;
                }

                // 本地路径：保留原样输出
                $contentLen = filesize($localAbs);
                if ($mid > 0) {
                    dbQuery($db, "UPDATE materials SET downloads = COALESCE(downloads,0) + 1 WHERE id=?", [$mid]);
                }
                header('Content-Type: application/octet-stream');
                header('Accept-Ranges: bytes');
                header('X-Content-Type-Options: nosniff');
                header('Content-Length: ' . $contentLen);
                if (preg_match('/MSIE|Trident|Edge/i', $_SERVER['HTTP_USER_AGENT'] ?? '')) {
                    header('Content-Disposition: attachment; filename="' . rawurlencode($filename) . '"');
                } else {
                    header('Content-Disposition: attachment; filename="' . str_replace('"', '', $filename) . '"; filename*=UTF-8\'\'' . rawurlencode($filename));
                }
                header('Cache-Control: no-store, no-cache, must-revalidate');
                header('Pragma: no-cache');
                $fh = fopen($localAbs, 'rb');
                if ($fh) {
                    while (!feof($fh)) { echo fread($fh, 65536); if (connection_status() !== 0) break; }
                    fclose($fh);
                }
                exit;

        default:
            jsonOut(false, '未知操作');
    }
    return;
}
