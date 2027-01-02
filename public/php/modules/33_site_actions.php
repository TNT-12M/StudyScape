<?php
/**
 * 站点管理、作文素材、访问统计与安全监控接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在巨型 switch 之前委托给 siteAction($db, $action)。
 */

function siteActionHandles(string $action): bool {
    return in_array($action, [
        'admin_qr_upload',
        'admin_site_icon_upload',
        'admin_wallpaper_list',
        'admin_wallpaper_upload',
        'admin_wallpaper_delete',
        'writing_material_public',
        'writing_material_list',
        'admin_writing_material_list',
        'admin_writing_material_save',
        'admin_writing_material_delete',
        'admin_writing_material_mode',
        'admin_announcement_list',
        'admin_announcement_create',
        'admin_announcement_update',
        'admin_announcement_delete',
        'admin_announcement_publish',
        'admin_access_stats',
        'security_scan_status',
        'security_scan_force',
        'security_scan_quick',
        'security_scan_check',
        'security_ip_list',
        'security_ip_ban',
        'security_ip_unban',
        'security_ip_logs',
    ], true);
}

function siteAction($db, string $action): void {
    switch ($action) {
            // ---------- 群聊/公众号二维码上传（仅 root，存服务器 data/qr 目录） ----------
            case 'admin_qr_upload':
                requireRoot();
                $qrKey = (string)($_POST['key'] ?? '');
                if (!in_array($qrKey, ['wechat-group', 'official-account'], true)) jsonOut(false, '二维码类型无效');
                $qrFile = $_FILES['file'] ?? null;
                if (!is_array($qrFile)) jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                $qrErr = (int)($qrFile['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($qrErr === UPLOAD_ERR_INI_SIZE || $qrErr === UPLOAD_ERR_FORM_SIZE) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                if ($qrErr !== UPLOAD_ERR_OK) jsonOut(false, '请选择要上传的二维码图片');
                if ((int)($qrFile['size'] ?? 0) <= 0 || (int)$qrFile['size'] > 2 * 1024 * 1024) jsonOut(false, '二维码图片不能为空且不能超过 2MB');
                $qrInfo = @getimagesize($qrFile['tmp_name']);
                $qrMimeMap = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
                $qrMime = $qrInfo['mime'] ?? '';
                if (!$qrInfo || !isset($qrMimeMap[$qrMime])) jsonOut(false, '仅支持 PNG / JPG / WEBP 图片');
                if (($qrInfo[0] ?? 0) < 200 || ($qrInfo[1] ?? 0) < 200) jsonOut(false, '二维码图片尺寸过小，建议 600×600 以上');
                $qrDir = dirname(dirname(dirname(__DIR__))) . '/data/qr';
                if (!is_dir($qrDir) && !@mkdir($qrDir, 0750, true) && !is_dir($qrDir)) jsonOut(false, '二维码目录创建失败，请检查 data 目录权限');
                foreach (glob($qrDir . '/' . $qrKey . '.*') ?: [] as $qrOld) @unlink($qrOld);
                $qrPath = $qrDir . '/' . $qrKey . '.' . $qrMimeMap[$qrMime];
                if (!move_uploaded_file($qrFile['tmp_name'], $qrPath)) jsonOut(false, '二维码保存失败，请检查服务器目录权限');
                @chmod($qrPath, 0644);
                log_admin_action('upload_qr_' . $qrKey);
                jsonOut(true, '二维码已上传', [
                    'key' => $qrKey,
                    'url' => '/api.php?action=qr_image&key=' . $qrKey,
                    'version' => (int)filemtime($qrPath),
                ]);
                break;

            // ---------- 全站站点图标上传（仅 root，存服务器 data/branding 目录） ----------
            case 'admin_site_icon_upload':
                requireRoot();
                $iconFile = $_FILES['file'] ?? null;
                if (!is_array($iconFile)) jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                $iconErr = (int)($iconFile['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($iconErr === UPLOAD_ERR_INI_SIZE || $iconErr === UPLOAD_ERR_FORM_SIZE) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                if ($iconErr !== UPLOAD_ERR_OK) jsonOut(false, '请选择要上传的图标图片');
                if (!is_uploaded_file($iconFile['tmp_name'])) jsonOut(false, '非法的上传请求');
                if ((int)($iconFile['size'] ?? 0) <= 0 || (int)$iconFile['size'] > 2 * 1024 * 1024) jsonOut(false, '图标图片不能为空且不能超过 2MB');
                $iconInfo = @getimagesize($iconFile['tmp_name']);
                $iconMimeMap = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
                $iconMime = $iconInfo['mime'] ?? '';
                if (!$iconInfo || !isset($iconMimeMap[$iconMime])) jsonOut(false, '仅支持 PNG / JPG / WEBP 图片');
                $iconW = (int)($iconInfo[0] ?? 0);
                $iconH = (int)($iconInfo[1] ?? 0);
                if ($iconW < 64 || $iconH < 64) jsonOut(false, '图标尺寸过小，请上传 64×64 以上的图片');
                if ($iconW > 4096 || $iconH > 4096 || $iconW * $iconH > 16000000) jsonOut(false, '图标尺寸过大，请控制在 4096×4096 以内');
                if (!function_exists('imagecreatefromstring')) jsonOut(false, '服务器未启用 GD 扩展，无法处理图标');
                $iconSrc = @imagecreatefromstring(@file_get_contents($iconFile['tmp_name']));
                if (!$iconSrc) jsonOut(false, '图片内容校验失败，请更换图片后重试');
                $srcW = imagesx($iconSrc);
                $srcH = imagesy($iconSrc);
                if ($srcW !== $iconW || $srcH !== $iconH) {
                    imagedestroy($iconSrc);
                    jsonOut(false, '图片内容校验失败，请更换图片后重试');
                }
                // 居中裁成正方形并重新编码为 256×256 PNG，丢弃 EXIF 与任何附加数据
                $side = min($srcW, $srcH);
                $sx = (int)(($srcW - $side) / 2);
                $sy = (int)(($srcH - $side) / 2);
                $iconDst = imagecreatetruecolor(256, 256);
                imagealphablending($iconDst, false);
                imagesavealpha($iconDst, true);
                $iconTransparent = imagecolorallocatealpha($iconDst, 0, 0, 0, 127);
                imagefilledrectangle($iconDst, 0, 0, 255, 255, $iconTransparent);
                imagecopyresampled($iconDst, $iconSrc, 0, 0, $sx, $sy, 256, 256, $side, $side);
                imagedestroy($iconSrc);
                $iconDir = dirname(dirname(dirname(__DIR__))) . '/data/branding';
                if (!is_dir($iconDir) && !@mkdir($iconDir, 0750, true) && !is_dir($iconDir)) {
                    imagedestroy($iconDst);
                    jsonOut(false, '图标目录创建失败，请检查 data 目录权限');
                }
                foreach (glob($iconDir . '/site-icon.*') ?: [] as $iconOld) @unlink($iconOld);
                $iconPath = $iconDir . '/site-icon.png';
                if (!@imagepng($iconDst, $iconPath, 6)) {
                    imagedestroy($iconDst);
                    jsonOut(false, '图标保存失败，请检查服务器目录权限');
                }
                imagedestroy($iconDst);
                @chmod($iconPath, 0644);
                $iconCheck = @getimagesize($iconPath);
                if (!$iconCheck || ($iconCheck['mime'] ?? '') !== 'image/png') jsonOut(false, '图标校验失败，请重试');
                log_admin_action('upload_site_icon');
                jsonOut(true, '网站图标已更新，全站立即生效', [
                    'url' => '/api.php?action=site_icon',
                    'version' => (int)filemtime($iconPath),
                ]);
                break;

            // ---------- 壁纸：列出（登录即可，用于个人资料页选壁纸） ----------
            case 'admin_wallpaper_list':
                // 登录即可看列表（用户选自己壁纸需要）；上传/删除才需要管理员
                if (!isLoggedIn()) jsonOut(false, '请先登录');

                // 内置壁纸（静态文件，文件名不带扩展名，前端拼接 .jpg）
                $builtIn = [
                    ['id' => 'builtin-0', 'filename' => '', 'display_name' => '默认深色', 'is_builtin' => true],
                    ['id' => 'builtin-1', 'filename' => 'wallpaper-1', 'display_name' => '壁纸 1', 'is_builtin' => true],
                    ['id' => 'builtin-2', 'filename' => 'wallpaper-2', 'display_name' => '壁纸 2', 'is_builtin' => true],
                    ['id' => 'builtin-3', 'filename' => 'wallpaper-3', 'display_name' => '壁纸 3', 'is_builtin' => true],
                    ['id' => 'builtin-4', 'filename' => 'wallpaper-4', 'display_name' => '壁纸 4', 'is_builtin' => true],
                ];

                // 管理员上传的壁纸（DB）
                $rows = dbFetchAll($db, 'SELECT id, filename, display_name, file_size, width, height, created_at FROM site_wallpapers ORDER BY id DESC');
                $uploads = [];
                foreach ($rows as $r) {
                    $uploads[] = [
                        'id' => (int)$r['id'],
                        'filename' => (string)$r['filename'],
                        'display_name' => (string)($r['display_name'] ?: $r['filename']),
                        'file_size' => (int)$r['file_size'],
                        'width' => $r['width'] !== null ? (int)$r['width'] : null,
                        'height' => $r['height'] !== null ? (int)$r['height'] : null,
                        'created_at' => formatDbUtcTimestamp($r['created_at'] ?? ''),
                        'is_builtin' => false,
                    ];
                }

                jsonOut(true, '', [
                    'built_in' => $builtIn,
                    'uploads'  => $uploads,
                    'wallpapers_dir' => 'assets/wallpapers',
                ]);
                break;

            // ---------- 壁纸：管理员上传（服务端硬拦截 requireAdmin） ----------
            case 'admin_wallpaper_upload':
                requireAdmin(); // 硬校验：非管理员直接 jsonOut 退出，前端隐藏也没用

                $displayName = trim((string)($_POST['display_name'] ?? ''));
                if (mb_strlen($displayName, 'UTF-8') > 60) jsonOut(false, '壁纸名称不能超过 60 字');
                $file = $_FILES['file'] ?? null;
                if (!is_array($file)) jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                $err = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                if ($err !== UPLOAD_ERR_OK) jsonOut(false, '请选择要上传的图片');
                if (!is_uploaded_file($file['tmp_name'])) jsonOut(false, '非法的上传请求');
                $size = (int)($file['size'] ?? 0);
                if ($size <= 0 || $size > 5 * 1024 * 1024) jsonOut(false, '图片不能为空且不能超过 5MB');

                // 真实解码校验（防止伪造扩展名）
                if (!function_exists('imagecreatefromstring')) jsonOut(false, '服务器未启用 GD 扩展');
                $raw = @file_get_contents($file['tmp_name']);
                if ($raw === false || $raw === '') jsonOut(false, '图片读取失败');
                $img = @imagecreatefromstring($raw);
                unset($raw);
                if (!$img) jsonOut(false, '图片内容无效或已损坏（仅支持 JPG/PNG/WEBP）');

                $w = imagesx($img);
                $h = imagesy($img);
                if ($w < 200 || $h < 100) { imagedestroy($img); jsonOut(false, '壁纸尺寸过小，至少 200×100'); }
                if ($w > 4096 || $h > 4096 || $w * $h > 16000000) {
                    imagedestroy($img); jsonOut(false, '壁纸尺寸过大，请控制在 4096×4096 以内');
                }

                // 重新编码为 JPEG（丢弃 EXIF/元数据，防路径穿越+安全）
                $wallpaperDir = ensureWallpaperDir();
                if ($wallpaperDir === false) {
                    imagedestroy($img);
                    jsonOut(false, '壁纸目录创建失败，请联系服务器管理员检查 public/admin/assets/ 目录权限');
                }
                // 随机文件名，不带扩展名（前端拼接 .jpg）
                $baseName = 'user_' . bin2hex(random_bytes(8));
                $targetPath = $wallpaperDir . '/' . $baseName . '.jpg';
                $canvas = imagecreatetruecolor($w, $h);
                $white = imagecolorallocate($canvas, 255, 255, 255);
                imagefilledrectangle($canvas, 0, 0, $w - 1, $h - 1, $white);
                imagecopy($canvas, $img, 0, 0, 0, 0, $w, $h);
                imagedestroy($img);
                $saved = @imagejpeg($canvas, $targetPath, 85);
                imagedestroy($canvas);
                if (!$saved) jsonOut(false, '壁纸保存失败，请检查服务器目录权限');
                @chmod($targetPath, 0644);

                // 落盘后再校验一次文件真实存在 + 是图片
                if (!@getimagesize($targetPath)) {
                    @unlink($targetPath);
                    jsonOut(false, '壁纸保存校验失败，请重试');
                }
                $finalSize = (int)filesize($targetPath);

                dbQuery($db, 'INSERT INTO site_wallpapers(filename, display_name, uploader_id, file_size, width, height) VALUES(?,?,?,?,?,?)', [
                    $baseName, $displayName, (int)getUid(), $finalSize, $w, $h,
                ]);
                $newId = (int)$db->lastInsertRowid();
                log_admin_action('upload_wallpaper');

                jsonOut(true, '壁纸上传成功', [
                    'id'   => $newId,
                    'filename' => $baseName,
                    'display_name' => $displayName,
                    'width' => $w,
                    'height' => $h,
                    'file_size' => $finalSize,
                ]);
                break;

            // ---------- 壁纸：管理员删除（服务端硬拦截 requireAdmin） ----------
            case 'admin_wallpaper_delete':
                requireAdmin(); // 硬拦截

                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数无效');
                $row = dbFetchOne($db, 'SELECT id, filename FROM site_wallpapers WHERE id=?', [$id]);
                if (!$row) jsonOut(false, '壁纸不存在或已删除');
                $filename = (string)$row['filename'];
                // 只允许删除 DB 记录对应的（内置的不在 DB 里，删不到）
                // DB 存的 filename 不带 .jpg（upload 时 baseName = user_xxx）
                if (!preg_match('/^user_[a-f0-9]+$/', $filename)) {
                    jsonOut(false, '内置壁纸不可删除');
                }
                // 双目录查找：主目录 + 备选目录（文件带 .jpg 扩展名）
                $wpRoot = dirname(dirname(dirname(__DIR__)));
                $primary = $wpRoot . '/public/admin/assets/wallpapers';
                $fallback = $wpRoot . '/public/assets/wallpapers';
                $filePath = null;
                $wallpaperDir = null;
                foreach ([$primary, $fallback] as $dir) {
                    $candidate = $dir . '/' . $filename . '.jpg';
                    if (is_file($candidate)) {
                        $filePath = $candidate;
                        $wallpaperDir = $dir;
                        break;
                    }
                }
                // 即使找不到文件也删 DB（文件可能手动被清理），但仍需校验路径安全
                if ($filePath !== null) {
                    $rp = realpath($filePath);
                    if ($rp === false || !str_starts_with($rp, realpath($wallpaperDir) . DIRECTORY_SEPARATOR)) {
                        jsonOut(false, '非法路径');
                    }
                }
                dbQuery($db, 'DELETE FROM site_wallpapers WHERE id=?', [$id]);
                if ($filePath !== null) @unlink($filePath);
                log_admin_action('delete_wallpaper');
                jsonOut(true, '壁纸已删除', ['id' => $id]);
                break;

            // ---------- 公告管理（仅 root） ----------
            // ===== 作文素材：API/手动模式 + 手动素材管理 =====
            case 'writing_material_public':
                if (!getUid()) jsonOut(false, '请先登录');
                $wmMode = appSettingGet('writing_material_mode', 'api') === 'manual' ? 'manual' : 'api';
                $wmPayload = ['mode' => $wmMode, 'zh' => null, 'en' => null];
                if ($wmMode === 'manual') {
                    $wmDay = (int)date('Ymd');
                    foreach (['zh', 'en'] as $wmLang) {
                        $wmRows = dbFetchAll($db, 'SELECT id, content, translation, author FROM writing_materials WHERE lang=? AND is_active=1 ORDER BY id ASC', [$wmLang]);
                        if ($wmRows) {
                            $wmRow = $wmRows[$wmDay % count($wmRows)];
                            $wmPayload[$wmLang] = [
                                'content' => (string)$wmRow['content'],
                                'translation' => (string)$wmRow['translation'],
                                'author' => (string)$wmRow['author'],
                            ];
                        }
                    }
                }
                jsonOut(true, '', $wmPayload);
                break;

            // 作文素材库：用户端浏览全部已发布素材（分页 + 语言 + 关键词）
            case 'writing_material_list':
                if (!getUid()) jsonOut(false, '请先登录');
                $wmLang = trim((string)($_POST['lang'] ?? $_GET['lang'] ?? ''));
                if (!in_array($wmLang, ['zh', 'en'], true)) $wmLang = '';
                $wmKeyword = sanitizeInput($_POST['keyword'] ?? $_GET['keyword'] ?? '');
                $wmPage = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $wmSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $wmWhere = ['is_active=1']; $wmArgs = [];
                if ($wmLang !== '') { $wmWhere[] = 'lang=?'; $wmArgs[] = $wmLang; }
                if ($wmKeyword !== '') { $wmWhere[] = '(content LIKE ? OR translation LIKE ? OR author LIKE ?)'; $wmArgs[] = "%{$wmKeyword}%"; $wmArgs[] = "%{$wmKeyword}%"; $wmArgs[] = "%{$wmKeyword}%"; }
                $wmWhereSql = implode(' AND ', $wmWhere);
                $wmTotal = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM writing_materials WHERE {$wmWhereSql}", $wmArgs)['c'] ?? 0);
                $wmRows = dbFetchAll($db, "SELECT id, lang, content, translation, author, created_at FROM writing_materials WHERE {$wmWhereSql} ORDER BY id DESC LIMIT ? OFFSET ?", array_merge($wmArgs, [$wmSize, ($wmPage - 1) * $wmSize]));
                foreach ($wmRows as &$wmRow) {
                    $wmRow['created_at'] = formatDbUtcTimestamp($wmRow['created_at'] ?? '');
                }
                unset($wmRow);
                jsonOut(true, '', [
                    'items' => $wmRows,
                    'total' => $wmTotal,
                    'page' => $wmPage,
                    'page_size' => $wmSize,
                    'mode' => appSettingGet('writing_material_mode', 'api') === 'manual' ? 'manual' : 'api',
                ]);
                break;

            case 'admin_writing_material_list':
                requireRoot();
                $wmItems = dbFetchAll($db, 'SELECT id, lang, content, translation, author, is_active, created_at, updated_at FROM writing_materials ORDER BY id DESC');
                foreach ($wmItems as &$wmItem) {
                    $wmItem['is_active'] = (bool)$wmItem['is_active'];
                    foreach (['created_at', 'updated_at'] as $wmField) {
                        if ($wmItem[$wmField] !== null) $wmItem[$wmField] = formatDbUtcTimestamp($wmItem[$wmField]);
                    }
                }
                unset($wmItem);
                jsonOut(true, '', [
                    'items' => $wmItems,
                    'mode' => appSettingGet('writing_material_mode', 'api') === 'manual' ? 'manual' : 'api',
                ]);
                break;

            case 'admin_writing_material_save':
                $wmAdminUid = requireRoot();
                $wmId = (int)($_POST['id'] ?? 0);
                $wmLang = trim((string)($_POST['lang'] ?? 'zh')) === 'en' ? 'en' : 'zh';
                $wmContent = trim((string)($_POST['content'] ?? ''));
                $wmTranslation = trim((string)($_POST['translation'] ?? ''));
                $wmAuthor = trim((string)($_POST['author'] ?? ''));
                $wmActive = (int)($_POST['is_active'] ?? 1) ? 1 : 0;
                if ($wmContent === '') jsonOut(false, '素材内容不能为空');
                if (mb_strlen($wmContent) > 2000) jsonOut(false, '素材内容不能超过 2000 字');
                if (mb_strlen($wmTranslation) > 2000) jsonOut(false, '译文不能超过 2000 字');
                if (mb_strlen($wmAuthor) > 60) jsonOut(false, '出处不能超过 60 字');
                if ($wmId > 0) {
                    if (!dbFetchOne($db, 'SELECT id FROM writing_materials WHERE id=?', [$wmId])) jsonOut(false, '素材不存在');
                    dbQuery($db, 'UPDATE writing_materials SET lang=?, content=?, translation=?, author=?, is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$wmLang, $wmContent, $wmTranslation, $wmAuthor, $wmActive, $wmId]);
                    log_admin_action('update_writing_material', $wmAdminUid, ['id' => $wmId]);
                    jsonOut(true, '素材已更新', ['id' => $wmId]);
                }
                dbQuery($db, 'INSERT INTO writing_materials(lang, content, translation, author, is_active, created_by) VALUES(?, ?, ?, ?, ?, ?)', [$wmLang, $wmContent, $wmTranslation, $wmAuthor, $wmActive, $wmAdminUid]);
                $wmNewId = (int)$db->lastInsertRowID();
                log_admin_action('create_writing_material', $wmAdminUid, ['id' => $wmNewId]);
                jsonOut(true, '素材已添加', ['id' => $wmNewId]);
                break;

            case 'admin_writing_material_delete':
                $wmAdminUid = requireRoot();
                $wmDelId = (int)($_POST['id'] ?? 0);
                if ($wmDelId <= 0) jsonOut(false, '参数错误');
                dbQuery($db, 'DELETE FROM writing_materials WHERE id=?', [$wmDelId]);
                log_admin_action('delete_writing_material', $wmAdminUid, ['id' => $wmDelId]);
                jsonOut(true, '素材已删除');
                break;

            case 'admin_writing_material_mode':
                $wmAdminUid = requireRoot();
                $wmNewMode = trim((string)($_POST['mode'] ?? 'api')) === 'manual' ? 'manual' : 'api';
                appSettingSet('writing_material_mode', $wmNewMode);
                log_admin_action('set_writing_material_mode', $wmAdminUid, ['mode' => $wmNewMode]);
                jsonOut(true, $wmNewMode === 'manual' ? '已切换为手动素材' : '已切换为调用 API');
                break;

            case 'admin_announcement_list':
                $adminUid = requireRoot();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $size = max(1, min(100, (int)($_POST['page_size'] ?? 20)));
                $status = trim((string)($_POST['status'] ?? ''));
                $where = ['1=1']; $args = [];
                if ($status === 'published') { $where[] = 'is_published=1'; }
                elseif ($status === 'draft') { $where[] = 'is_published=0'; }
                $whereSql = implode(' AND ', $where);
                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM announcements WHERE $whereSql", $args)['c'] ?? 0);
                $items = dbFetchAll($db, "SELECT a.id, a.title, a.content, a.is_published, a.published_at, a.created_by, u.username AS creator_name, a.created_at, a.updated_at FROM announcements a LEFT JOIN users u ON u.id=a.created_by WHERE $whereSql ORDER BY a.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, ($page - 1) * $size]));
                foreach ($items as &$item) {
                    $item['is_published'] = (bool)$item['is_published'];
                    foreach (['published_at', 'created_at', 'updated_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                log_admin_action('list_announcements', $adminUid);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            case 'admin_announcement_create':
                $adminUid = requireRoot();
                $title = trim((string)($_POST['title'] ?? ''));
                $content = trim((string)($_POST['content'] ?? ''));
                if ($title === '' || mb_strlen($title) > 100) jsonOut(false, '标题不能为空且不超过 100 字');
                if (mb_strlen($content) > 10000) jsonOut(false, '内容不能超过 10000 字');
                dbQuery($db, 'INSERT INTO announcements(title, content, is_published, created_by) VALUES(?, ?, 0, ?)', [$title, $content, $adminUid]);
                $aid = (int)$db->lastInsertRowID();
                log_admin_action('create_announcement', $adminUid, ['id' => $aid, 'title' => $title]);
                jsonOut(true, '公告已创建', ['id' => $aid]);
                break;

            case 'admin_announcement_update':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                $title = trim((string)($_POST['title'] ?? ''));
                $content = trim((string)($_POST['content'] ?? ''));
                if ($id <= 0) jsonOut(false, '参数错误');
                if ($title === '' || mb_strlen($title) > 100) jsonOut(false, '标题不能为空且不超过 100 字');
                if (mb_strlen($content) > 10000) jsonOut(false, '内容不能超过 10000 字');
                $ann = dbFetchOne($db, 'SELECT id, is_published FROM announcements WHERE id=?', [$id]);
                if (!$ann) jsonOut(false, '公告不存在');
                if ($ann['is_published']) jsonOut(false, '已发布的公告不能修改');
                dbQuery($db, 'UPDATE announcements SET title=?, content=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$title, $content, $id]);
                log_admin_action('update_announcement', $adminUid, ['id' => $id]);
                jsonOut(true, '公告已更新');
                break;

            case 'admin_announcement_delete':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                $ann = dbFetchOne($db, 'SELECT id, is_published FROM announcements WHERE id=?', [$id]);
                if (!$ann) jsonOut(false, '公告不存在');
                dbQuery($db, 'DELETE FROM announcements WHERE id=?', [$id]);
                log_admin_action('delete_announcement', $adminUid, ['id' => $id]);
                jsonOut(true, '公告已删除');
                break;

            case 'admin_announcement_publish':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                $ann = dbFetchOne($db, 'SELECT id, title, content, is_published FROM announcements WHERE id=?', [$id]);
                if (!$ann) jsonOut(false, '公告不存在');
                if ($ann['is_published']) jsonOut(false, '该公告已发布');

                // 标记为已发布（公告是全局的，通过 notification_list 动态合并展示，
                // 不再给每个用户物理插入通知记录，新注册用户也能看到历史公告）
                dbQuery($db, 'UPDATE announcements SET is_published=1, published_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$id]);
                $userCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE is_active=1')['c'] ?? 0);
                log_admin_action('publish_announcement', $adminUid, ['id' => $id, 'active_users' => $userCount]);
                jsonOut(true, "公告已发布，所有用户均可在通知中心查看", ['active_users' => $userCount]);
                break;

            case 'admin_access_stats':
                requireAdmin();
                $tz = new DateTimeZone('Asia/Shanghai');
                $today = new DateTimeImmutable('now', $tz);
                $metrics = [
                    'question_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM questions')['c'] ?? 0),
                    'subject_count' => (int)(dbFetchOne($db, 'SELECT COUNT(DISTINCT subject) AS c FROM questions')['c'] ?? 0),
                    'material_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM materials')['c'] ?? 0),
                ];
                if (isRoot()) {
                    $metrics = array_merge($metrics, [
                        'user_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users')['c'] ?? 0),
                        'active_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE is_active=1')['c'] ?? 0),
                        'published_paper_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM papers WHERE is_published=1 AND COALESCE(is_personal,0)=0')['c'] ?? 0),
                        'download_count' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(downloads),0) AS c FROM materials')['c'] ?? 0),
                    ]);
                }
                $trend = [];
                $todayUv = 0; $todayPv = 0; $uv7d = 0; $pv7d = 0; $uvPeriod = 0; $pvPeriod = 0; $monthSummary = []; $peak = ['date' => null, 'uv' => 0];
                // 题库分布（科目维度）
                $bySubjectRows = dbFetchAll($db, 'SELECT subject, COUNT(*) AS c FROM questions GROUP BY subject ORDER BY c DESC');
                $by_subject = [];
                foreach ($bySubjectRows as $r) {
                    $by_subject[] = ['subject' => $r['subject'] ?: '未分类', 'count' => (int)$r['c']];
                }
                // 题库分布（题型维度）
                $byTypeRows = dbFetchAll($db, "SELECT question_type, COUNT(*) AS c FROM questions GROUP BY question_type");
                $typeLabels = ['single' => '单选题', 'multiple' => '多选题', 'judge' => '判断题', 'fill' => '填空题'];
                $by_type = [];
                foreach ($byTypeRows as $r) {
                    $by_type[] = ['type' => $r['question_type'], 'label' => $typeLabels[$r['question_type']] ?? $r['question_type'], 'count' => (int)$r['c']];
                }
                // 资料分布（科目维度）
                $matSubjRows = dbFetchAll($db, 'SELECT subject, COUNT(*) AS c FROM materials GROUP BY subject ORDER BY c DESC');
                $material_by_subject = [];
                foreach ($matSubjRows as $r) {
                    $material_by_subject[] = ['subject' => $r['subject'] ?: '未分类', 'count' => (int)$r['c']];
                }
                $days = (int)($_POST['days'] ?? 7);
                if (!in_array($days, [7, 30, 90], true)) $days = 7;
                if (isRoot()) {
                    for ($i = $days - 1; $i >= 0; $i--) {
                        $date = $today->modify('-' . $i . ' days')->format('Y-m-d');
                        $row = dbFetchOne($db, 'SELECT uv_count, pv_count FROM site_visit_daily WHERE stat_date=?', [$date]);
                        $trend[] = ['date' => $date, 'label' => substr($date, 5), 'uv' => (int)($row['uv_count'] ?? 0), 'pv' => (int)($row['pv_count'] ?? 0)];
                    }
                    $lastPoint = $trend[$days - 1] ?? ['uv' => 0, 'pv' => 0];
                    $todayUv = (int)$lastPoint['uv'];
                    $todayPv = (int)$lastPoint['pv'];
                    $uvPeriod = array_sum(array_column($trend, 'uv'));
                    $pvPeriod = array_sum(array_column($trend, 'pv'));
                    $last7 = array_slice($trend, -7);
                    $uv7d = array_sum(array_column($last7, 'uv'));
                    $pv7d = array_sum(array_column($last7, 'pv'));
                    foreach ($trend as $point) { if ((int)$point['uv'] > (int)$peak['uv']) $peak = $point; }
                    $open = dbFetchOne($db, "SELECT COUNT(*) AS c FROM user_feedback WHERE status IN ('open','processing')");
                    $metrics['feedback_open_count'] = (int)($open['c'] ?? 0);
                    $metrics['attempt_count'] = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_attempts')['c'] ?? 0);
                    $metrics['answer_count'] = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_answers')['c'] ?? 0);
                    $metrics['online_count'] = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM users WHERE last_seen_at IS NOT NULL AND last_seen_at >= datetime('now','-10 minutes')")['c'] ?? 0);
                    $monthStart = $today->format('Y-m-01');
                    $monthPv = (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(pv_count),0) AS c FROM site_visit_daily WHERE stat_date >= ?', [$monthStart])['c'] ?? 0);
                    $monthUv = (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(uv_count),0) AS c FROM site_visit_daily WHERE stat_date >= ?', [$monthStart])['c'] ?? 0);
                    $monthNewUsers = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE date(created_at) >= ?', [$monthStart])['c'] ?? 0);
                    $monthAnswers = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_answers a JOIN exam_attempts t ON t.id=a.attempt_id WHERE date(t.started_at) >= ?', [$monthStart])['c'] ?? 0);
                    $monthSummary = ['month' => $today->format('Y-m'), 'pv' => $monthPv, 'uv' => $monthUv, 'new_users' => $monthNewUsers, 'answers' => $monthAnswers];
                }
                jsonOut(true, '', array_merge($metrics, ['timezone' => 'Asia/Shanghai', 'days' => $days, 'today' => ['date' => $today->format('Y-m-d'), 'uv' => $todayUv, 'pv' => $todayPv], 'summary' => ['uv_7d' => $uv7d, 'pv_7d' => $pv7d, 'uv_period' => $uvPeriod, 'pv_period' => $pvPeriod, 'average_uv' => round($uvPeriod / $days, 2), 'peak_uv' => (int)$peak['uv'], 'peak_date' => $peak['date']], 'month_summary' => $monthSummary, 'trend' => $trend, 'by_subject' => $by_subject, 'by_type' => $by_type, 'material_by_subject' => $material_by_subject]));
                break;

            // ==================== 安全监控 ====================
            case 'security_scan_status':
                requireAdmin();
                $lastScan = dbFetchOne($db, "SELECT * FROM security_scan_log WHERE scan_type='nginx_log' ORDER BY id DESC LIMIT 1");
                $ipCount = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips WHERE risk_level IN ('high','medium')");
                $highCount = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips WHERE risk_level='high'");
                $totalIpCount = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips");
                jsonOut(true, '', [
                    'last_scan' => $lastScan,
                    'total_abnormal' => (int)($ipCount['c'] ?? 0),
                    'high_risk' => (int)($highCount['c'] ?? 0),
                    'total_ip_count' => (int)($totalIpCount['c'] ?? 0),
                ]);
                break;

            case 'security_scan_force':
                requireAdmin();
                $result = triggerSecurityScan(true, true);
                $lastScan = dbFetchOne($db, "SELECT * FROM security_scan_log WHERE scan_type='nginx_log' ORDER BY id DESC LIMIT 1");

                // 额外的调试信息（帮助排查启动问题）
                $debug = [
                    'os' => PHP_OS,
                    'php_os' => PHP_OS_FAMILY ?? 'unknown',
                    'python3_path' => '',
                    'python3_version' => '',
                    'script_exists' => file_exists(dirname(dirname(dirname(__DIR__))) . '/security/log_monitor.py'),
                    'log_exists' => file_exists('/www/wwwlogs/120.79.161.207.log'),
                    'db_exists' => file_exists(dirname(dirname(dirname(__DIR__))) . '/exam.db'),
                    'functions' => [
                        'popen' => function_exists('popen'),
                        'pclose' => function_exists('pclose'),
                        'shell_exec' => function_exists('shell_exec'),
                        'exec' => function_exists('exec'),
                        'proc_open' => function_exists('proc_open'),
                    ],
                ];

                // 测试 python3 是否可用
                $pythonBin = 'python3';
                if (function_exists('shell_exec')) {
                    $pythonPath = @shell_exec('which python3 2>/dev/null || which python 2>/dev/null');
                    $debug['python3_path'] = trim($pythonPath ?? '');
                    $ver = @shell_exec('python3 --version 2>&1');
                    if (!$ver) $ver = @shell_exec('python --version 2>&1');
                    $debug['python3_version'] = trim($ver ?? '');
                }

                jsonOut($result['success'], $result['message'], [
                    'last_scan' => $lastScan,
                    'scan_id' => $result['scan_id'],
                    'skipped' => $result['skipped'],
                    'launch_info' => $result['message'],
                    'debug' => $debug,
                ]);
                break;

            // 快速扫描（纯 PHP 模式，同步执行，秒级出结果）
            case 'security_scan_quick':
                requireAdmin();
                $logPath = '/www/wwwlogs/120.79.161.207.log';
                $envFile = dirname(dirname(dirname(__DIR__))) . '/security.env';
                if (file_exists($envFile)) {
                    $envLines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
                    foreach ($envLines as $line) {
                        if (str_starts_with(trim($line), '#')) continue;
                        if (str_starts_with($line, 'NGINX_LOG_PATH=')) {
                            $logPath = trim(substr($line, 15));
                        }
                    }
                }

                // 先插入一条 running 记录
                dbQuery($db, "INSERT INTO security_scan_log(scan_type, started_at, status) VALUES('nginx_log', ?, 'running')", [
                    date('Y-m-d H:i:s')
                ]);
                $scanId = $db->lastInsertRowID();

                $result = phpSecurityScan($logPath, $scanId);
                $lastScan = dbFetchOne($db, "SELECT * FROM security_scan_log WHERE id=?", [$scanId]);

                // 异步触发地理位置补全（后台 Python 脚本，不阻塞返回）
                _triggerGeoLookup();

                jsonOut($result['success'], $result['message'], [
                    'last_scan' => $lastScan,
                    'scan_id' => $scanId,
                    'mode' => 'php',
                ]);
                break;

            // 安全扫描自检：检查环境、路径是否正确
            case 'security_scan_check':
                requireAdmin();
                $logPath = '/www/wwwlogs/120.79.161.207.log';
                $envFile = dirname(dirname(dirname(__DIR__))) . '/security.env';
                if (file_exists($envFile)) {
                    $envLines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
                    foreach ($envLines as $line) {
                        if (str_starts_with(trim($line), '#')) continue;
                        if (str_starts_with($line, 'NGINX_LOG_PATH=')) {
                            $logPath = trim(substr($line, 15));
                        }
                    }
                }
                $dbPath = dirname(dirname(dirname(__DIR__))) . '/exam.db';
                $scriptPath = dirname(dirname(dirname(__DIR__))) . '/security/log_monitor.py';
                $pythonBin = strtoupper(substr(PHP_OS, 0, 3)) === 'WIN' ? 'python' : 'python3';

                $checks = [
                    'log_path' => $logPath,
                    'log_exists' => file_exists($logPath),
                    'log_size' => file_exists($logPath) ? filesize($logPath) : 0,
                    'script_path' => $scriptPath,
                    'script_exists' => file_exists($scriptPath),
                    'db_path' => $dbPath,
                    'db_exists' => file_exists($dbPath),
                    'php_os' => PHP_OS,
                    'python_bin' => $pythonBin,
                    'popen_available' => function_exists('popen'),
                    'shell_exec_available' => function_exists('shell_exec'),
                    'python_version' => '',
                ];

                // 尝试检测 python 是否可用
                if (function_exists('shell_exec')) {
                    $ver = @shell_exec($pythonBin . ' --version 2>&1');
                    $checks['python_version'] = trim($ver ?: '');
                }

                jsonOut(true, '', $checks);
                break;

            case 'security_ip_list':
                requireAdmin();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $pageSize = min(100, max(10, (int)($_POST['page_size'] ?? 20)));
                $offset = ($page - 1) * $pageSize;
                $risk = $_POST['risk_level'] ?? '';

                $where = "WHERE risk_level IN ('high','medium')";
                $params = [];
                if ($risk === 'high' || $risk === 'medium') {
                    $where = "WHERE risk_level=?";
                    $params[] = $risk;
                } elseif ($risk === 'all') {
                    $where = '';
                    $params = [];
                }

                $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips $where", $params);
                $total = (int)($totalRow['c'] ?? 0);

                $rows = dbFetchAll($db, "SELECT * FROM security_ips $where ORDER BY api_count DESC LIMIT ? OFFSET ?", array_merge($params, [$pageSize, $offset]));

                // 关联用户（通过 last_login_ip 匹配）
                $ips = array_column($rows, 'ip');
                $userMap = [];

                // 检测哪些 IP 已在 Nginx 封禁列表中（用统一 helper 自动探测路径）
                $bannedIps = [];
                $banConf = _getBanFilePath();
                if (is_readable($banConf)) {
                    $content = @file_get_contents($banConf);
                    if ($content !== false) {
                        if (preg_match_all('/deny\s+([0-9a-fA-F.:]+)\s*;/', $content, $m)) {
                            $bannedIps = array_flip($m[1]);
                        }
                    }
                }
                if ($ips) {
                    $placeholders = implode(',', array_fill(0, count($ips), '?'));
                    $userRows = dbFetchAll($db, "SELECT id, username, nickname, email, last_login_ip FROM users WHERE last_login_ip IN ($placeholders)", $ips);
                    foreach ($userRows as $u) {
                        $ip = $u['last_login_ip'];
                        if (!isset($userMap[$ip])) $userMap[$ip] = [];
                        $userMap[$ip][] = [
                            'id' => (int)$u['id'],
                            'username' => $u['username'],
                            'nickname' => $u['nickname'] ?? '',
                            'email' => $u['email'] ?? '',
                        ];
                    }
                }

                $list = [];
                foreach ($rows as $r) {
                    $scenarios = [];
                    if (!empty($r['scenarios'])) {
                        $decoded = json_decode($r['scenarios'], true);
                        if (is_array($decoded)) $scenarios = $decoded;
                    }
                    $list[] = [
                        'id' => (int)$r['id'],
                        'ip' => $r['ip'],
                        'api_count' => (int)$r['api_count'],
                        'scan_count' => (int)$r['scan_count'],
                        'total_count' => (int)$r['total_count'],
                        'status_404' => (int)$r['status_404'],
                        'risk_level' => $r['risk_level'],
                        'location' => $r['location'] ?? '',
                        'last_seen' => $r['last_seen'] ?? '',
                        'first_detected' => $r['first_detected'] ?? '',
                        'scenarios' => $scenarios,
                        'users' => $userMap[$r['ip']] ?? [],
                        'banned' => isset($bannedIps[$r['ip']]),
                    ];
                }

                jsonOut(true, '', [
                    'list' => $list,
                    'total' => $total,
                    'page' => $page,
                    'page_size' => $pageSize,
                ]);
                break;

            // ==================== 安全: 封禁 IP ====================
            case 'security_ip_ban':
                requireAdmin();
                $ip = trim((string)($_POST['ip'] ?? ''));
                if ($ip === '') jsonOut(false, '请提供 IP');
                $result = securityBanIp($ip);
                jsonOut($result['ok'], $result['message']);
                break;

            // ==================== 安全: 解封 IP ====================
            case 'security_ip_unban':
                requireAdmin();
                $ip = trim((string)($_POST['ip'] ?? ''));
                if ($ip === '') jsonOut(false, '请提供 IP');
                $result = securityUnbanIp($ip);
                jsonOut($result['ok'], $result['message']);
                break;

            // ==================== 安全: 查看某个 IP 的请求日志 ====================
            case 'security_ip_logs':
                requireAdmin();
                $ip = trim((string)($_POST['ip'] ?? ''));
                if ($ip === '') jsonOut(false, '请提供 IP');
                $limit = min(2000, max(10, (int)($_POST['limit'] ?? 500)));
                $result = securityGetIpLogs($ip, $limit);
                jsonOut(true, '', $result);
                break;

        default:
            jsonOut(false, '未知操作');
    }
}
