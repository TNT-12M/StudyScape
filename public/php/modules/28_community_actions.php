<?php
/**
 * 问答社区 · 接口（action 前缀 community_* / admin_community_*）
 *
 * 用户端：板块列表、帖子详情、发帖、回复、点赞、举报、我的内容、图片上传/查看。
 * 管理端：内容审核、举报处理、禁言、置顶/精选、数据概览。
 * 先审后发：普通用户的内容为 pending，管理员/root 直接 approved。
 */

function communityActionHandles(string $action): bool {
    return str_starts_with($action, 'community_') || str_starts_with($action, 'admin_community_');
}

function communityRequirePostForWrite(string $action): void {
    static $read = [
        'community_list', 'community_detail', 'community_my', 'community_image',
        'community_user_profile', 'community_follow_list', 'community_pm_unread',
        'community_pm_threads', 'community_pm_thread',
        'admin_community_list', 'admin_community_reports', 'admin_community_stats',
    ];
    if (in_array($action, $read, true)) return;
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') jsonOut(false, '请使用 POST');
}

function communityAction($db, string $action): void {
    communityRequirePostForWrite($action);
    switch ($action) {
        // ============================================================
        // 用户端
        // ============================================================

        case 'community_list': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            [$page, $size, $offset] = platformPageParams(12, 50);
            $board = platformReq('board');
            $sort = platformReq('sort') === 'hot' ? 'hot' : 'latest';
            $keyword = platformReq('keyword');
            $where = ["(p.status='approved' OR (p.user_id=? AND p.status='pending'))"];
            $args = [$uid];
            if (platformReq('scope') === 'following') {
                $where[] = 'p.user_id IN (SELECT following_id FROM community_follows WHERE follower_id=?)';
                $args[] = $uid;
            }
            // 屏蔽的人不出现在我的信息流里
            $where[] = 'p.user_id NOT IN (SELECT blocked_id FROM community_blocks WHERE blocker_id=?)';
            $args[] = $uid;
            if ($board !== '' && array_key_exists($board, communityBoards())) { $where[] = 'p.board=?'; $args[] = $board; }
            if ($keyword !== '') {
                $where[] = '(p.title LIKE ? OR p.content LIKE ?)';
                $args[] = "%{$keyword}%";
                $args[] = "%{$keyword}%";
            }
            $w = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_posts p WHERE {$w}", $args)['c'] ?? 0);
            $order = $sort === 'hot'
                ? 'p.is_pinned DESC, (p.like_count*2 + p.comment_count*3 + p.view_count) DESC, p.id DESC'
                : 'p.is_pinned DESC, p.last_activity_at DESC, p.id DESC';
            $rows = dbFetchAll($db, "SELECT p.*, u.username, u.nickname, u.avatar
                FROM community_posts p LEFT JOIN users u ON u.id=p.user_id
                WHERE {$w} ORDER BY {$order} LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            $ids = array_column($rows, 'id');
            $media = $likes = [];
            if ($ids) {
                $in = implode(',', array_fill(0, count($ids), '?'));
                foreach (dbFetchAll($db, "SELECT post_id, access_token FROM community_media WHERE post_id IN ({$in}) ORDER BY id ASC", $ids) as $m) {
                    $media[(int)$m['post_id']][] = communityMediaUrl((string)$m['access_token']);
                }
                foreach (dbFetchAll($db, "SELECT target_id FROM community_likes WHERE user_id=? AND target_type='post' AND target_id IN ({$in})", array_merge([$uid], $ids)) as $l) {
                    $likes[(int)$l['target_id']] = true;
                }
            }
            $items = [];
            $canModerate = isAdmin();
            foreach ($rows as $r) {
                $items[] = communityFormatPost($r, $uid, $media[(int)$r['id']] ?? [], isset($likes[(int)$r['id']]), $canModerate);
            }
            jsonOut(true, '', [
                'items' => $items,
                'total' => $total,
                'page' => $page,
                'page_size' => $size,
                'boards' => communityBoardsOut(),
                'muted_until' => communityMutedUntil($uid),
                'can_moderate' => isAdmin(),
                'guidelines' => communityGuidelines(),
            ]);
            break;
        }

        case 'community_detail': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $id = platformReqInt('id', 0);
            $post = dbFetchOne($db, "SELECT p.*, u.username, u.nickname, u.avatar FROM community_posts p LEFT JOIN users u ON u.id=p.user_id WHERE p.id=?", [$id]);
            if (!$post) jsonOut(false, '帖子不存在');
            if ($post['status'] !== 'approved' && (int)$post['user_id'] !== $uid && !isAdmin()) jsonOut(false, '帖子不存在或未通过审核');
            if ((int)$post['user_id'] !== $uid && communityBlocked($uid, (int)$post['user_id'])) jsonOut(false, '帖子不存在');
            // 每会话每小时最多计一次浏览，避免刷新刷量
            $viewKey = 'community_view_' . $id;
            if (($post['status'] === 'approved') && (int)$post['user_id'] !== $uid && (time() - (int)($_SESSION[$viewKey] ?? 0) > 3600)) {
                dbQuery($db, 'UPDATE community_posts SET view_count=view_count+1 WHERE id=?', [$id]);
                $_SESSION[$viewKey] = time();
                $post['view_count'] = (int)$post['view_count'] + 1;
            }
            $media = [];
            foreach (dbFetchAll($db, 'SELECT access_token FROM community_media WHERE post_id=? ORDER BY id ASC', [$id]) as $m) {
                $media[] = communityMediaUrl((string)$m['access_token']);
            }
            $liked = (bool)dbFetchOne($db, "SELECT 1 FROM community_likes WHERE user_id=? AND target_type='post' AND target_id=?", [$uid, $id]);
            $canModerate = isAdmin();
            $postOut = communityFormatPost($post, $uid, $media, $liked, $canModerate);

            $commentRows = dbFetchAll($db, "SELECT c.*, u.username, u.nickname, u.avatar
                FROM community_comments c LEFT JOIN users u ON u.id=c.user_id
                WHERE c.post_id=? AND (c.status='approved' OR (c.user_id=? AND c.status='pending'))
                  AND c.user_id NOT IN (SELECT blocked_id FROM community_blocks WHERE blocker_id=?)
                ORDER BY c.id ASC LIMIT 500", [$id, $uid, $uid]);
            $commentIds = array_column($commentRows, 'id');
            $cMedia = $cLikes = [];
            if ($commentIds) {
                $in = implode(',', array_fill(0, count($commentIds), '?'));
                foreach (dbFetchAll($db, "SELECT comment_id, access_token FROM community_media WHERE comment_id IN ({$in}) ORDER BY id ASC", $commentIds) as $m) {
                    $cMedia[(int)$m['comment_id']][] = communityMediaUrl((string)$m['access_token']);
                }
                foreach (dbFetchAll($db, "SELECT target_id FROM community_likes WHERE user_id=? AND target_type='comment' AND target_id IN ({$in})", array_merge([$uid], $commentIds)) as $l) {
                    $cLikes[(int)$l['target_id']] = true;
                }
            }
            $nameById = [];
            foreach ($commentRows as $c) $nameById[(int)$c['id']] = (string)($c['nickname'] ?: $c['username']);
            $comments = [];
            foreach ($commentRows as $c) {
                $comments[] = [
                    'id' => (int)$c['id'],
                    'parent_id' => (int)$c['parent_id'],
                    'reply_to' => (int)$c['parent_id'] > 0 ? ($nameById[(int)$c['parent_id']] ?? '') : '',
                    'author' => ['id' => (int)$c['user_id'], 'name' => (string)($c['nickname'] ?: $c['username']), 'avatar' => (string)($c['avatar'] ?? '')],
                    'content' => (string)$c['content'],
                    'images' => $cMedia[(int)$c['id']] ?? [],
                    'like_count' => (int)$c['like_count'],
                    'liked' => isset($cLikes[(int)$c['id']]),
                    'status' => (string)$c['status'],
                    'is_mine' => (int)$c['user_id'] === $uid,
                    'created_at' => platformUtcToChina($c['created_at']),
                ];
            }
            jsonOut(true, '', [
                'post' => $postOut,
                'comments' => $comments,
                'muted_until' => communityMutedUntil($uid),
                'can_moderate' => $canModerate,
                'guidelines' => communityGuidelines(),
            ]);
            break;
        }

        case 'community_post_create': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            communityGuardMuted($uid);
            if (!siteRateAllowed('community_post_min_' . $uid, 3, 60)) jsonOut(false, '发帖过于频繁，请稍后再试');
            if (!siteRateAllowed('community_post_day_' . $uid, 10, 86400)) jsonOut(false, '今天发帖次数已用完');
            $title = communityText(platformReq('title'), 80);
            $content = communityText(platformReq('content'), 5000);
            if (mb_strlen($title, 'UTF-8') < 2) jsonOut(false, '标题至少 2 个字');
            if (mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '正文至少 2 个字');
            $board = communityBoardKey(platformReq('board', 'qa'));
            $tags = communityTags(platformReqJson('tags', []));
            $images = platformReqJson('image_tokens', []);
            $images = is_array($images) ? array_slice($images, 0, 4) : [];
            $approved = isAdmin();
            dbQuery($db, "INSERT INTO community_posts(user_id, board, title, content, tags, status, reviewer_id, reviewed_at, last_activity_at)
                VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)",
                [$uid, $board, $title, $content, $tags, $approved ? 'approved' : 'pending', $approved ? $uid : null, $approved ? platformNowUtc() : null]);
            $pid = (int)$db->lastInsertRowID();
            communityAttachMedia($db, $uid, $images, $pid, 0);
            platformStatsBump('community_post_created');
            jsonOut(true, $approved ? '发布成功' : '已提交，等待审核', ['id' => $pid, 'status' => $approved ? 'approved' : 'pending']);
            break;
        }

        case 'community_post_delete': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $id = platformReqInt('id', 0);
            $post = dbFetchOne($db, 'SELECT id, user_id, status FROM community_posts WHERE id=?', [$id]);
            if (!$post) jsonOut(false, '帖子不存在');
            if ((int)$post['user_id'] !== $uid && !isAdmin()) jsonOut(false, '无权删除');
            if ($post['status'] === 'deleted') jsonOut(false, '帖子已删除');
            dbQuery($db, "UPDATE community_posts SET status='deleted', updated_at=CURRENT_TIMESTAMP WHERE id=?", [$id]);
            jsonOut(true, '帖子已删除');
            break;
        }

        case 'community_comment_create': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            communityGuardMuted($uid);
            if (!siteRateAllowed('community_comment_min_' . $uid, 10, 60)) jsonOut(false, '回复过于频繁，请稍后再试');
            if (!siteRateAllowed('community_comment_day_' . $uid, 80, 86400)) jsonOut(false, '今天回复次数已用完');
            $postId = platformReqInt('post_id', 0);
            $post = dbFetchOne($db, 'SELECT id, user_id, status FROM community_posts WHERE id=?', [$postId]);
            if (!$post || $post['status'] !== 'approved') jsonOut(false, '帖子不存在或未通过审核');
            $parentId = platformReqInt('parent_id', 0);
            if ($parentId > 0) {
                $parent = dbFetchOne($db, "SELECT id, user_id FROM community_comments WHERE id=? AND post_id=? AND status='approved'", [$parentId, $postId]);
                if (!$parent) jsonOut(false, '回复的楼层不存在');
            }
            $content = communityText(platformReq('content'), 1000);
            if (mb_strlen($content, 'UTF-8') < 1) jsonOut(false, '回复内容不能为空');
            $images = platformReqJson('image_tokens', []);
            $images = is_array($images) ? array_slice($images, 0, 1) : [];
            $approved = isAdmin();
            dbQuery($db, "INSERT INTO community_comments(post_id, user_id, parent_id, content, status, reviewer_id, reviewed_at)
                VALUES(?,?,?,?,?,?,?)",
                [$postId, $uid, $parentId, $content, $approved ? 'approved' : 'pending', $approved ? $uid : null, $approved ? platformNowUtc() : null]);
            $cid = (int)$db->lastInsertRowID();
            communityAttachMedia($db, $uid, $images, 0, $cid);
            if ($approved) {
                dbQuery($db, 'UPDATE community_posts SET comment_count=comment_count+1, last_activity_at=CURRENT_TIMESTAMP WHERE id=?', [$postId]);
                communityNotifyReply($db, $post, $parentId, $uid, $content);
            }
            platformStatsBump('community_comment_created');
            jsonOut(true, $approved ? '回复成功' : '已提交，等待审核', ['id' => $cid, 'status' => $approved ? 'approved' : 'pending']);
            break;
        }

        case 'community_comment_delete': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $id = platformReqInt('id', 0);
            $row = dbFetchOne($db, 'SELECT id, user_id, post_id, status FROM community_comments WHERE id=?', [$id]);
            if (!$row) jsonOut(false, '回复不存在');
            if ((int)$row['user_id'] !== $uid && !isAdmin()) jsonOut(false, '无权删除');
            if ($row['status'] === 'deleted') jsonOut(false, '回复已删除');
            dbQuery($db, "UPDATE community_comments SET status='deleted', updated_at=CURRENT_TIMESTAMP WHERE id=?", [$id]);
            if ($row['status'] === 'approved') {
                dbQuery($db, 'UPDATE community_posts SET comment_count=MAX(0, comment_count-1) WHERE id=?', [(int)$row['post_id']]);
            }
            jsonOut(true, '回复已删除');
            break;
        }

        case 'community_like': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $type = platformReq('target_type') === 'comment' ? 'comment' : 'post';
            $targetId = platformReqInt('target_id', 0);
            if ($targetId <= 0) jsonOut(false, '参数无效');
            $table = $type === 'post' ? 'community_posts' : 'community_comments';
            $target = dbFetchOne($db, "SELECT id, status FROM {$table} WHERE id=?", [$targetId]);
            if (!$target || $target['status'] !== 'approved') jsonOut(false, '内容不存在或未通过审核');
            $db->exec('BEGIN IMMEDIATE');
            try {
                $exists = dbFetchOne($db, 'SELECT 1 FROM community_likes WHERE user_id=? AND target_type=? AND target_id=?', [$uid, $type, $targetId]);
                if ($exists) {
                    dbQuery($db, 'DELETE FROM community_likes WHERE user_id=? AND target_type=? AND target_id=?', [$uid, $type, $targetId]);
                    dbQuery($db, "UPDATE {$table} SET like_count=MAX(0, like_count-1) WHERE id=?", [$targetId]);
                    $liked = false;
                } else {
                    dbQuery($db, 'INSERT INTO community_likes(user_id, target_type, target_id) VALUES(?,?,?)', [$uid, $type, $targetId]);
                    dbQuery($db, "UPDATE {$table} SET like_count=like_count+1 WHERE id=?", [$targetId]);
                    $liked = true;
                }
                $count = (int)(dbFetchOne($db, "SELECT like_count FROM {$table} WHERE id=?", [$targetId])['like_count'] ?? 0);
                $db->exec('COMMIT');
            } catch (Throwable $e) {
                try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
                jsonOut(false, '操作失败，请重试');
            }
            jsonOut(true, $liked ? '已点赞' : '已取消', ['liked' => $liked, 'like_count' => $count]);
            break;
        }

        case 'community_report': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('community_report_' . $uid, 10, 86400)) jsonOut(false, '今天举报次数已用完');
            $type = platformReq('target_type') === 'comment' ? 'comment' : 'post';
            $targetId = platformReqInt('target_id', 0);
            $reason = platformReq('reason');
            $reasons = ['spam' => '广告/刷屏', 'abuse' => '辱骂/人身攻击', 'porn' => '色情低俗', 'illegal' => '违法/危险内容', 'other' => '其他'];
            if (!isset($reasons[$reason])) jsonOut(false, '请选择举报原因');
            $detail = communityText(platformReq('detail'), 500);
            $table = $type === 'post' ? 'community_posts' : 'community_comments';
            if (!dbFetchOne($db, "SELECT id FROM {$table} WHERE id=? AND status='approved'", [$targetId])) jsonOut(false, '内容不存在或未通过审核');
            try {
                dbQuery($db, 'INSERT INTO community_reports(reporter_id, target_type, target_id, reason, detail) VALUES(?,?,?,?,?)', [$uid, $type, $targetId, $reason, $detail]);
            } catch (Throwable $e) {
                jsonOut(false, '你已经举报过这条内容，等待管理员处理');
            }
            platformStatsBump('community_report_created');
            jsonOut(true, '举报已提交，管理员会尽快处理');
            break;
        }

        case 'community_my': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $posts = dbFetchAll($db, 'SELECT id, board, title, status, review_note, like_count, comment_count, view_count, created_at FROM community_posts WHERE user_id=? ORDER BY id DESC LIMIT 50', [$uid]);
            foreach ($posts as &$p) { $p['created_at'] = platformUtcToChina($p['created_at']); }
            unset($p);
            $comments = dbFetchAll($db, 'SELECT c.id, c.post_id, c.content, c.status, c.review_note, c.created_at, p.title AS post_title FROM community_comments c LEFT JOIN community_posts p ON p.id=c.post_id WHERE c.user_id=? ORDER BY c.id DESC LIMIT 50', [$uid]);
            foreach ($comments as &$c) { $c['created_at'] = platformUtcToChina($c['created_at']); }
            unset($c);
            jsonOut(true, '', ['posts' => $posts, 'comments' => $comments]);
            break;
        }

        case 'community_media_upload': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('community_media_' . $uid, 20, 86400)) jsonOut(false, '今天上传图片次数已用完');
            $file = $_FILES['file'] ?? null;
            if (!is_array($file)) jsonOut(false, '请选择图片');
            [$img, $w, $h] = platformWallpaperValidateImage($file, 3);
            $dir = communityMediaDir();
            if (!platformEnsureDir($dir)) { imagedestroy($img); jsonOut(false, '图片目录不可写，请联系管理员'); }
            $token = bin2hex(random_bytes(16));
            $stored = $token . '.jpg';
            $size = platformWallpaperSaveJpeg($img, $w, $h, $dir . '/' . $stored);
            dbQuery($db, 'INSERT INTO community_media(access_token, user_id, stored_name, original_name, mime_type, file_size, width, height) VALUES(?,?,?,?,?,?,?,?)',
                [$token, $uid, $stored, mb_substr((string)($file['name'] ?? ''), 0, 120, 'UTF-8'), 'image/jpeg', $size, $w, $h]);
            jsonOut(true, '图片已上传', ['token' => $token, 'url' => communityMediaUrl($token)]);
            break;
        }

        case 'community_image': {
            if (!isLoggedIn()) { http_response_code(401); echo '请先登录'; exit; }
            $uid = (int)getUid();
            $token = trim((string)($_GET['token'] ?? ''));
            if (!preg_match('/^[a-f0-9]{32}$/', $token)) { http_response_code(404); echo 'Not Found'; exit; }
            $media = dbFetchOne($db, 'SELECT * FROM community_media WHERE access_token=?', [$token]);
            if (!$media) { http_response_code(404); echo 'Not Found'; exit; }
            if (!communityMediaVisible($db, $media, $uid)) { http_response_code(403); echo 'Forbidden'; exit; }
            if (!preg_match('/^[a-f0-9]{32}\.jpg$/', (string)$media['stored_name'])) { http_response_code(404); echo 'Not Found'; exit; }
            $path = communityMediaDir() . '/' . $media['stored_name'];
            if (!is_file($path)) { http_response_code(404); echo 'Not Found'; exit; }
            session_write_close();
            header('Content-Type: image/jpeg');
            header('Content-Length: ' . filesize($path));
            header('Cache-Control: private, max-age=300');
            header('X-Content-Type-Options: nosniff');
            readfile($path);
            exit;
        }

        // ============================================================
        // 社交：用户主页 / 关注 / 粉丝 / 屏蔽 / 私信
        // ============================================================

        case 'community_user_profile': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $targetId = platformReqInt('user_id', 0);
            $target = dbFetchOne($db, 'SELECT id, username, nickname, avatar, role, is_member, member_until, bio, created_at FROM users WHERE id=? AND is_active=1', [$targetId]);
            if (!$target) jsonOut(false, '用户不存在或已停用');
            $isMe = $targetId === $uid;
            $followers = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_follows WHERE following_id=?', [$targetId])['c'] ?? 0);
            $following = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_follows WHERE follower_id=?', [$targetId])['c'] ?? 0);
            $isFollowing = (bool)dbFetchOne($db, 'SELECT 1 FROM community_follows WHERE follower_id=? AND following_id=?', [$uid, $targetId]);
            $blockedByMe = (bool)dbFetchOne($db, 'SELECT 1 FROM community_blocks WHERE blocker_id=? AND blocked_id=?', [$uid, $targetId]);
            $blocksMe = (bool)dbFetchOne($db, 'SELECT 1 FROM community_blocks WHERE blocker_id=? AND blocked_id=?', [$targetId, $uid]);
            $postCount = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_posts WHERE user_id=? AND status='approved'", [$targetId])['c'] ?? 0);
            $posts = dbFetchAll($db, "SELECT id, title, board, like_count, comment_count, created_at FROM community_posts WHERE user_id=? AND status='approved' ORDER BY id DESC LIMIT 10", [$targetId]);
            foreach ($posts as &$p) { $p['created_at'] = platformUtcToChina($p['created_at']); $p['board_name'] = communityBoardName((string)$p['board']); }
            unset($p);
            jsonOut(true, '', [
                'user' => [
                    'id' => (int)$target['id'],
                    'name' => (string)(($target['nickname'] ?? '') ?: $target['username']),
                    'username' => (string)$target['username'],
                    'avatar' => (string)($target['avatar'] ?? ''),
                    'bio' => (string)($target['bio'] ?? ''),
                    'role' => (string)($target['role'] ?? 'user'),
                    'vip' => platformVipActiveFromRow($target),
                    'joined_at' => platformUtcToChina($target['created_at'] ?? null),
                ],
                'stats' => ['posts' => $postCount, 'followers' => $followers, 'following' => $following],
                'is_me' => $isMe,
                'is_following' => $isFollowing,
                'is_blocked_by_me' => $blockedByMe,
                'blocks_me' => $blocksMe,
                'can_message' => !$isMe && !$blockedByMe && !$blocksMe,
                'posts' => $posts,
            ]);
            break;
        }

        case 'community_follow': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $targetId = platformReqInt('user_id', 0);
            if ($targetId <= 0 || $targetId === $uid) jsonOut(false, '参数无效');
            if (!dbFetchOne($db, 'SELECT id FROM users WHERE id=? AND is_active=1', [$targetId])) jsonOut(false, '用户不存在');
            if (communityBlocked($uid, $targetId)) jsonOut(false, '对方已被屏蔽，无法关注');
            if (!siteRateAllowed('community_follow_' . $uid, 60, 3600)) jsonOut(false, '关注过于频繁，请稍后再试');
            $exists = dbFetchOne($db, 'SELECT 1 FROM community_follows WHERE follower_id=? AND following_id=?', [$uid, $targetId]);
            if ($exists) {
                dbQuery($db, 'DELETE FROM community_follows WHERE follower_id=? AND following_id=?', [$uid, $targetId]);
                $following = false;
            } else {
                dbQuery($db, 'INSERT OR IGNORE INTO community_follows(follower_id, following_id) VALUES(?,?)', [$uid, $targetId]);
                $me = platformUser($uid);
                notifyUser($targetId, 'community', '有人关注了你', (string)(($me['nickname'] ?? '') ?: ($me['username'] ?? '用户')) . ' 关注了你', $uid);
                $following = true;
            }
            $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_follows WHERE following_id=?', [$targetId])['c'] ?? 0);
            jsonOut(true, $following ? '已关注' : '已取消关注', ['following' => $following, 'followers' => $count]);
            break;
        }

        case 'community_follow_list': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $targetId = platformReqInt('user_id', $uid);
            $type = platformReq('type') === 'following' ? 'following' : 'followers';
            [$page, $size, $offset] = platformPageParams(20, 100);
            if ($type === 'followers') {
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_follows WHERE following_id=?', [$targetId])['c'] ?? 0);
                $rows = dbFetchAll($db, "SELECT u.id, u.username, u.nickname, u.avatar, u.is_member, u.member_until, f.created_at
                    FROM community_follows f JOIN users u ON u.id=f.follower_id
                    WHERE f.following_id=? ORDER BY f.created_at DESC LIMIT ? OFFSET ?", [$targetId, $size, $offset]);
            } else {
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_follows WHERE follower_id=?', [$targetId])['c'] ?? 0);
                $rows = dbFetchAll($db, "SELECT u.id, u.username, u.nickname, u.avatar, u.is_member, u.member_until, f.created_at
                    FROM community_follows f JOIN users u ON u.id=f.following_id
                    WHERE f.follower_id=? ORDER BY f.created_at DESC LIMIT ? OFFSET ?", [$targetId, $size, $offset]);
            }
            $items = [];
            foreach ($rows as $r) {
                $b = communityUserBrief($r);
                $b['vip'] = platformVipActiveFromRow($r);
                $b['followed_at'] = platformUtcToChina($r['created_at']);
                $items[] = $b;
            }
            jsonOut(true, '', ['type' => $type, 'items' => $items, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        case 'community_block': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $targetId = platformReqInt('user_id', 0);
            if ($targetId <= 0 || $targetId === $uid) jsonOut(false, '参数无效');
            if (!dbFetchOne($db, 'SELECT id FROM users WHERE id=?', [$targetId])) jsonOut(false, '用户不存在');
            $exists = dbFetchOne($db, 'SELECT 1 FROM community_blocks WHERE blocker_id=? AND blocked_id=?', [$uid, $targetId]);
            if ($exists) {
                dbQuery($db, 'DELETE FROM community_blocks WHERE blocker_id=? AND blocked_id=?', [$uid, $targetId]);
                $blocked = false;
            } else {
                dbQuery($db, 'INSERT OR IGNORE INTO community_blocks(blocker_id, blocked_id) VALUES(?,?)', [$uid, $targetId]);
                dbQuery($db, 'DELETE FROM community_follows WHERE (follower_id=? AND following_id=?) OR (follower_id=? AND following_id=?)', [$uid, $targetId, $targetId, $uid]);
                $blocked = true;
            }
            jsonOut(true, $blocked ? '已屏蔽该用户' : '已取消屏蔽', ['blocked' => $blocked]);
            break;
        }

        case 'community_bio_save': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $bio = communityText(platformReq('bio'), 200);
            dbQuery($db, 'UPDATE users SET bio=? WHERE id=?', [$bio, $uid]);
            jsonOut(true, '简介已保存', ['bio' => $bio]);
            break;
        }

        case 'community_pm_unread': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_pm_messages WHERE recipient_id=? AND is_read=0 AND deleted_by_recipient=0', [$uid])['c'] ?? 0);
            jsonOut(true, '', ['unread' => $count]);
            break;
        }

        case 'community_pm_threads': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            [$page, $size, $offset] = platformPageParams(20, 100);
            $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_pm_threads WHERE user_low=? OR user_high=?', [$uid, $uid])['c'] ?? 0);
            $rows = dbFetchAll($db, "SELECT t.*,
                    CASE WHEN t.user_low=? THEN t.user_high ELSE t.user_low END AS peer_id,
                    (SELECT content FROM community_pm_messages m WHERE m.thread_id=t.id ORDER BY m.id DESC LIMIT 1) AS last_content,
                    (SELECT COUNT(*) FROM community_pm_messages m WHERE m.thread_id=t.id AND m.recipient_id=? AND m.is_read=0) AS unread
                FROM community_pm_threads t
                WHERE t.user_low=? OR t.user_high=?
                ORDER BY t.last_message_at DESC LIMIT ? OFFSET ?", [$uid, $uid, $uid, $uid, $size, $offset]);
            $peerIds = array_values(array_unique(array_map(static fn($r) => (int)$r['peer_id'], $rows)));
            $peers = [];
            if ($peerIds) {
                $in = implode(',', array_fill(0, count($peerIds), '?'));
                foreach (dbFetchAll($db, "SELECT id, username, nickname, avatar FROM users WHERE id IN ({$in})", $peerIds) as $u) $peers[(int)$u['id']] = communityUserBrief($u);
            }
            $items = [];
            foreach ($rows as $r) {
                $items[] = [
                    'id' => (int)$r['id'],
                    'peer' => $peers[(int)$r['peer_id']] ?? ['id' => (int)$r['peer_id'], 'name' => '已注销用户', 'avatar' => ''],
                    'last_content' => mb_substr((string)$r['last_content'], 0, 80, 'UTF-8'),
                    'last_message_at' => platformUtcToChina($r['last_message_at']),
                    'unread' => (int)$r['unread'],
                ];
            }
            jsonOut(true, '', ['items' => $items, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        case 'community_pm_thread': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $threadId = platformReqInt('thread_id', 0);
            $peerId = platformReqInt('peer_id', 0);
            if ($threadId > 0) {
                $thread = dbFetchOne($db, 'SELECT * FROM community_pm_threads WHERE id=?', [$threadId]);
                if (!$thread || ((int)$thread['user_low'] !== $uid && (int)$thread['user_high'] !== $uid)) jsonOut(false, '会话不存在');
            } elseif ($peerId > 0) {
                if ($peerId === $uid) jsonOut(false, '不能给自己发私信');
                if (!dbFetchOne($db, 'SELECT id FROM users WHERE id=? AND is_active=1', [$peerId])) jsonOut(false, '用户不存在');
                if (communityBlocked($uid, $peerId)) jsonOut(false, '对方已被屏蔽，无法发起私信');
                $thread = communityThreadOpen($uid, $peerId);
            } else {
                jsonOut(false, '参数无效');
            }
            $threadId = (int)$thread['id'];
            $peerId = communityThreadPeer($thread, $uid);
            $peer = dbFetchOne($db, 'SELECT id, username, nickname, avatar, is_member, member_until FROM users WHERE id=?', [$peerId]);
            $messages = dbFetchAll($db, "SELECT * FROM community_pm_messages
                WHERE thread_id=? AND ((sender_id=? AND deleted_by_sender=0) OR (recipient_id=? AND deleted_by_recipient=0))
                ORDER BY id ASC LIMIT 500", [$threadId, $uid, $uid]);
            dbQuery($db, 'UPDATE community_pm_messages SET is_read=1, read_at=CURRENT_TIMESTAMP WHERE thread_id=? AND recipient_id=? AND is_read=0', [$threadId, $uid]);
            $out = [];
            foreach ($messages as $m) {
                $out[] = [
                    'id' => (int)$m['id'],
                    'content' => (string)$m['content'],
                    'is_mine' => (int)$m['sender_id'] === $uid,
                    'is_read' => (int)$m['is_read'] === 1,
                    'created_at' => platformUtcToChina($m['created_at']),
                ];
            }
            jsonOut(true, '', [
                'thread_id' => $threadId,
                'peer' => $peer ? communityUserBrief($peer) : ['id' => $peerId, 'name' => '已注销用户', 'avatar' => ''],
                'peer_vip' => $peer ? platformVipActiveFromRow($peer) : false,
                'messages' => $out,
                'can_send' => !communityBlocked($uid, $peerId),
            ]);
            break;
        }

        case 'community_pm_send': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            communityGuardMuted($uid);
            if (!siteRateAllowed('community_pm_min_' . $uid, 20, 60)) jsonOut(false, '发送过于频繁，请稍后再试');
            if (!siteRateAllowed('community_pm_day_' . $uid, 200, 86400)) jsonOut(false, '今天私信次数已用完');
            $threadId = platformReqInt('thread_id', 0);
            $peerId = platformReqInt('peer_id', 0);
            if ($threadId > 0) {
                $thread = dbFetchOne($db, 'SELECT * FROM community_pm_threads WHERE id=?', [$threadId]);
                if (!$thread || ((int)$thread['user_low'] !== $uid && (int)$thread['user_high'] !== $uid)) jsonOut(false, '会话不存在');
                $peerId = communityThreadPeer($thread, $uid);
            } elseif ($peerId > 0) {
                if ($peerId === $uid) jsonOut(false, '不能给自己发私信');
                if (!dbFetchOne($db, 'SELECT id FROM users WHERE id=? AND is_active=1', [$peerId])) jsonOut(false, '用户不存在');
                $thread = communityThreadOpen($uid, $peerId);
                $threadId = (int)$thread['id'];
            } else {
                jsonOut(false, '参数无效');
            }
            if (communityBlocked($uid, $peerId)) jsonOut(false, '对方已被屏蔽，无法发送私信');
            $content = communityText(platformReq('content'), 2000);
            if ($content === '') jsonOut(false, '私信内容不能为空');
            dbQuery($db, 'INSERT INTO community_pm_messages(thread_id, sender_id, recipient_id, content) VALUES(?,?,?,?)', [$threadId, $uid, $peerId, $content]);
            $mid = (int)$db->lastInsertRowID();
            dbQuery($db, 'UPDATE community_pm_threads SET last_message_id=?, last_message_at=CURRENT_TIMESTAMP WHERE id=?', [$mid, $threadId]);
            notifyUser($peerId, 'community', '收到新私信', mb_substr($content, 0, 80, 'UTF-8'), $threadId);
            platformStatsBump('community_pm_sent');
            jsonOut(true, '已发送', ['thread_id' => $threadId, 'message_id' => $mid]);
            break;
        }

        // ============================================================
        // 管理端
        // ============================================================

        case 'admin_community_list': {
            requireAdmin();
            $type = platformReq('type') === 'comments' ? 'comments' : 'posts';
            $status = platformReq('status', 'pending');
            [$page, $size, $offset] = platformPageParams(20, 100);
            $where = ['1=1']; $args = [];
            if ($status !== 'all') { $where[] = 'x.status=?'; $args[] = communityStatusValid($status); }
            $keyword = platformReq('keyword');
            if ($keyword !== '') {
                $where[] = $type === 'posts' ? '(x.title LIKE ? OR x.content LIKE ?)' : 'x.content LIKE ?';
                $args[] = "%{$keyword}%";
                if ($type === 'posts') $args[] = "%{$keyword}%";
            }
            $board = platformReq('board');
            if ($type === 'posts' && $board !== '' && array_key_exists($board, communityBoards())) { $where[] = 'x.board=?'; $args[] = $board; }
            $w = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_{$type} x WHERE {$w}", $args)['c'] ?? 0);
            if ($type === 'posts') {
                $rows = dbFetchAll($db, "SELECT x.*, u.username, u.nickname FROM community_posts x LEFT JOIN users u ON u.id=x.user_id
                    WHERE {$w} ORDER BY x.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
                $ids = array_column($rows, 'id');
                $images = [];
                if ($ids) {
                    $in = implode(',', array_fill(0, count($ids), '?'));
                    foreach (dbFetchAll($db, "SELECT post_id, access_token FROM community_media WHERE post_id IN ({$in})", $ids) as $m) {
                        $images[(int)$m['post_id']][] = communityMediaUrl((string)$m['access_token']);
                    }
                }
                foreach ($rows as &$r) {
                    $r['tags'] = json_decode((string)$r['tags'], true) ?: [];
                    $r['images'] = $images[(int)$r['id']] ?? [];
                    $r['created_at'] = platformUtcToChina($r['created_at']);
                    $r['board_name'] = communityBoardName((string)$r['board']);
                }
                unset($r);
            } else {
                $rows = dbFetchAll($db, "SELECT x.*, u.username, u.nickname, p.title AS post_title FROM community_comments x
                    LEFT JOIN users u ON u.id=x.user_id LEFT JOIN community_posts p ON p.id=x.post_id
                    WHERE {$w} ORDER BY x.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
                foreach ($rows as &$r) { $r['created_at'] = platformUtcToChina($r['created_at']); }
                unset($r);
            }
            $counts = [];
            foreach (dbFetchAll($db, "SELECT status, COUNT(*) AS c FROM community_{$type} GROUP BY status") as $c) $counts[$c['status']] = (int)$c['c'];
            jsonOut(true, '', ['type' => $type, 'items' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size, 'counts' => $counts]);
            break;
        }

        case 'admin_community_review': {
            $operator = requireAdmin();
            $type = platformReq('type') === 'comment' ? 'comment' : 'post';
            $id = platformReqInt('id', 0);
            $status = platformReq('status');
            if (!in_array($status, ['approved', 'rejected', 'hidden'], true)) jsonOut(false, '审核状态无效');
            $note = communityText(platformReq('note'), 200);
            $table = $type === 'post' ? 'community_posts' : 'community_comments';
            $item = dbFetchOne($db, "SELECT * FROM {$table} WHERE id=?", [$id]);
            if (!$item) jsonOut(false, '内容不存在');
            if ($item['status'] === 'deleted') jsonOut(false, '内容已删除');
            $fromStatus = (string)$item['status'];
            dbQuery($db, "UPDATE {$table} SET status=?, review_note=?, reviewer_id=?, reviewed_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?",
                [$status, $note, $operator, $id, $fromStatus]);
            if ($db->changes() === 0) jsonOut(false, '内容已被其他管理员处理');

            $post = null;
            if ($type === 'comment') {
                $post = dbFetchOne($db, 'SELECT id, user_id, title FROM community_posts WHERE id=?', [(int)$item['post_id']]);
                if ($fromStatus !== 'approved' && $status === 'approved' && $post) {
                    dbQuery($db, 'UPDATE community_posts SET comment_count=comment_count+1, last_activity_at=CURRENT_TIMESTAMP WHERE id=?', [(int)$post['id']]);
                } elseif ($fromStatus === 'approved' && $status !== 'approved' && $post) {
                    dbQuery($db, 'UPDATE community_posts SET comment_count=MAX(0, comment_count-1) WHERE id=?', [(int)$post['id']]);
                }
            }
            // 通知作者
            if ($status === 'approved') {
                notifyUser((int)$item['user_id'], 'community', '内容已通过审核', $type === 'post' ? '你的帖子已发布。' : '你的回复已发布。', $id);
                if ($type === 'comment' && $post && (int)$post['user_id'] !== (int)$item['user_id']) {
                    notifyUser((int)$post['user_id'], 'community', '收到新回复', mb_substr((string)$item['content'], 0, 80, 'UTF-8'), (int)$post['id']);
                }
            } elseif ($status === 'rejected') {
                notifyUser((int)$item['user_id'], 'community', '内容未通过审核', '原因：' . ($note ?: '内容不符合社区规范'), $id);
            } elseif ($status === 'hidden') {
                notifyUser((int)$item['user_id'], 'community', '内容已被隐藏', '原因：' . ($note ?: '被举报或违反社区规范'), $id);
            }
            platformStatsBump('community_reviewed');
            log_admin_action('community_review_' . $type, (int)$item['user_id']);
            jsonOut(true, '审核完成', ['id' => $id, 'status' => $status]);
            break;
        }

        case 'admin_community_reports': {
            requireAdmin();
            $status = platformReq('status', 'open');
            [$page, $size, $offset] = platformPageParams(20, 100);
            $where = $status === 'all' ? '1=1' : 'r.status=?';
            $args = $status === 'all' ? [] : [$status];
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_reports r WHERE {$where}", $args)['c'] ?? 0);
            $rows = dbFetchAll($db, "SELECT r.*, u.username AS reporter_name
                FROM community_reports r LEFT JOIN users u ON u.id=r.reporter_id
                WHERE {$where} ORDER BY r.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            foreach ($rows as &$r) {
                $r['created_at'] = platformUtcToChina($r['created_at']);
                $r['handled_at'] = platformUtcToChina($r['handled_at'] ?? null);
                if ($r['target_type'] === 'post') {
                    $target = dbFetchOne($db, 'SELECT id, title AS excerpt, status, user_id FROM community_posts WHERE id=?', [(int)$r['target_id']]);
                } else {
                    $target = dbFetchOne($db, 'SELECT id, content AS excerpt, status, user_id FROM community_comments WHERE id=?', [(int)$r['target_id']]);
                }
                $r['target'] = $target ?: null;
            }
            unset($r);
            jsonOut(true, '', ['items' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        case 'admin_community_report_handle': {
            $operator = requireAdmin();
            $id = platformReqInt('id', 0);
            $decision = platformReq('decision');
            if (!in_array($decision, ['dismiss', 'resolve', 'hide_target', 'delete_target'], true)) jsonOut(false, '处理方式无效');
            $note = communityText(platformReq('note'), 200);
            $report = dbFetchOne($db, 'SELECT * FROM community_reports WHERE id=?', [$id]);
            if (!$report) jsonOut(false, '举报不存在');
            if ($report['status'] !== 'open') jsonOut(false, '举报已处理');
            $db->exec('BEGIN IMMEDIATE');
            try {
                $final = in_array($decision, ['dismiss'], true) ? 'dismissed' : 'resolved';
                dbQuery($db, "UPDATE community_reports SET status=?, resolution_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP WHERE id=? AND status='open'",
                    [$final, $note, $operator, $id]);
                if ($db->changes() === 0) { $db->exec('ROLLBACK'); jsonOut(false, '举报已被其他管理员处理'); }
                if ($decision === 'hide_target' || $decision === 'delete_target') {
                    $newStatus = $decision === 'hide_target' ? 'hidden' : 'deleted';
                    if ($report['target_type'] === 'post') {
                        dbQuery($db, 'UPDATE community_posts SET status=? WHERE id=?', [$newStatus, (int)$report['target_id']]);
                    } else {
                        $c = dbFetchOne($db, 'SELECT post_id, status FROM community_comments WHERE id=?', [(int)$report['target_id']]);
                        dbQuery($db, 'UPDATE community_comments SET status=? WHERE id=?', [$newStatus, (int)$report['target_id']]);
                        if ($c && $c['status'] === 'approved') {
                            dbQuery($db, 'UPDATE community_posts SET comment_count=MAX(0, comment_count-1) WHERE id=?', [(int)$c['post_id']]);
                        }
                    }
                }
                $db->exec('COMMIT');
            } catch (Throwable $e) {
                try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
                jsonOut(false, '处理失败，请重试');
            }
            notifyUser((int)$report['reporter_id'], 'community', '举报已处理', $final === 'resolved' ? '感谢举报，内容已处理。' : '感谢举报，经核查暂未发现违规。');
            log_admin_action('community_report_handle', (int)$report['reporter_id']);
            jsonOut(true, '举报已处理', ['id' => $id, 'status' => $final]);
            break;
        }

        case 'admin_community_mute': {
            $operator = requireAdmin();
            $uid = platformReqInt('user_id', 0);
            $days = platformReqInt('days', 0);
            if ($uid <= 0 || !platformUser($uid)) jsonOut(false, '用户不存在');
            if ($days < 0 || $days > 365) jsonOut(false, '禁言天数需在 0-365 之间');
            $until = $days > 0 ? gmdate('Y-m-d H:i:s', time() + $days * 86400) : null;
            dbQuery($db, 'UPDATE users SET community_muted_until=? WHERE id=?', [$until, $uid]);
            notifyUser($uid, 'community', $days > 0 ? '社区禁言' : '社区禁言已解除', $days > 0 ? "你被禁言 {$days} 天，原因由管理员记录。" : '你可以正常发言了。');
            log_admin_action('community_mute', $uid);
            jsonOut(true, $days > 0 ? "已禁言 {$days} 天" : '已解除禁言', ['user_id' => $uid, 'muted_until' => $until ? platformUtcToChina($until) : null]);
            break;
        }

        case 'admin_community_post_set': {
            requireAdmin();
            $id = platformReqInt('id', 0);
            $pinned = platformReqInt('is_pinned', 0) ? 1 : 0;
            $featured = platformReqInt('is_featured', 0) ? 1 : 0;
            if (!dbFetchOne($db, 'SELECT id FROM community_posts WHERE id=?', [$id])) jsonOut(false, '帖子不存在');
            dbQuery($db, 'UPDATE community_posts SET is_pinned=?, is_featured=? WHERE id=?', [$pinned, $featured, $id]);
            jsonOut(true, '已更新', ['id' => $id, 'is_pinned' => $pinned, 'is_featured' => $featured]);
            break;
        }

        case 'admin_community_stats': {
            requireAdmin();
            $counts = [];
            foreach (['community_posts' => 'posts', 'community_comments' => 'comments'] as $table => $label) {
                foreach (dbFetchAll($db, "SELECT status, COUNT(*) AS c FROM {$table} GROUP BY status") as $r) {
                    $counts[$label][$r['status']] = (int)$r['c'];
                }
            }
            $reports = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_reports WHERE status='open'")['c'] ?? 0);
            $muted = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM users WHERE community_muted_until IS NOT NULL AND community_muted_until > datetime('now')")['c'] ?? 0);
            $todayPosts = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_posts WHERE created_at >= datetime('now','-1 day')")['c'] ?? 0);
            $boards = [];
            foreach (dbFetchAll($db, "SELECT board, COUNT(*) AS c FROM community_posts WHERE status='approved' GROUP BY board") as $r) {
                $boards[] = ['board' => $r['board'], 'name' => communityBoardName((string)$r['board']), 'count' => (int)$r['c']];
            }
            $social = [
                'follows' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_follows')['c'] ?? 0),
                'pm_threads' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_pm_threads')['c'] ?? 0),
                'pm_messages_24h' => (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM community_pm_messages WHERE created_at >= datetime('now','-1 day')")['c'] ?? 0),
                'blocks' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM community_blocks')['c'] ?? 0),
            ];
            jsonOut(true, '', ['counts' => $counts, 'open_reports' => $reports, 'muted_users' => $muted, 'posts_24h' => $todayPosts, 'boards' => $boards, 'social' => $social]);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}

// ===================== 本模块辅助 =====================
function communityBoardsOut(): array {
    $out = [];
    foreach (communityBoards() as $key => $item) {
        $out[] = ['key' => $key, 'name' => $item['name'], 'desc' => $item['desc'], 'icon' => $item['icon']];
    }
    return $out;
}

function communityGuidelines(): array {
    return [
        '友善交流：不辱骂、不人身攻击、不歧视。',
        '不发广告、刷屏、违法或危险内容；不侵犯他人隐私。',
        '题目与资料请注明来源；不确定的内容标注「求确认」。',
        '未成年人请在监护人指导下使用，不要公开个人联系方式。',
        '所有内容先审后发；违规内容会被隐藏或删除，严重者禁言。',
    ];
}

function communityGuardMuted(int $uid): void {
    $until = communityMutedUntil($uid);
    if ($until !== null) jsonOut(false, "你已被禁言至 {$until}");
}

function communityNotifyReply($db, array $post, int $parentId, int $uid, string $content): void {
    $excerpt = mb_substr($content, 0, 80, 'UTF-8');
    if ((int)$post['user_id'] !== $uid) {
        notifyUser((int)$post['user_id'], 'community', '收到新回复', $excerpt, (int)$post['id']);
    }
    if ($parentId > 0) {
        $parent = dbFetchOne($db, 'SELECT user_id FROM community_comments WHERE id=?', [$parentId]);
        if ($parent && (int)$parent['user_id'] !== $uid && (int)$parent['user_id'] !== (int)$post['user_id']) {
            notifyUser((int)$parent['user_id'], 'community', '收到新回复', $excerpt, (int)$post['id']);
        }
    }
}

function communityFormatPost(array $row, int $uid, array $images = [], bool $liked = false, ?bool $canModerate = null): array {
    $isMine = (int)$row['user_id'] === $uid;
    $status = (string)$row['status'];
    $canModerate ??= isAdmin();
    return [
        'id' => (int)$row['id'],
        'board' => (string)$row['board'],
        'board_name' => communityBoardName((string)$row['board']),
        'title' => (string)$row['title'],
        'content' => (string)$row['content'],
        'tags' => json_decode((string)$row['tags'], true) ?: [],
        'author' => [
            'id' => (int)$row['user_id'],
            'name' => (string)(($row['nickname'] ?? '') ?: ($row['username'] ?? '')),
            'avatar' => (string)($row['avatar'] ?? ''),
        ],
        'images' => $images,
        'like_count' => (int)$row['like_count'],
        'comment_count' => (int)$row['comment_count'],
        'view_count' => (int)$row['view_count'],
        'liked' => $liked,
        'is_mine' => $isMine,
        'is_pinned' => (int)$row['is_pinned'] === 1,
        'is_featured' => (int)$row['is_featured'] === 1,
        'status' => $isMine || $canModerate ? $status : ($status === 'approved' ? 'approved' : ''),
        'status_label' => communityPostStatusLabel($status),
        'review_note' => $isMine || $canModerate ? (string)$row['review_note'] : '',
        'created_at' => platformUtcToChina($row['created_at']),
        'last_activity_at' => platformUtcToChina($row['last_activity_at'] ?? null),
    ];
}

function communityPostStatusLabel(string $status): string {
    return [
        'pending' => '审核中',
        'approved' => '已发布',
        'rejected' => '未通过',
        'hidden' => '已隐藏',
        'deleted' => '已删除',
    ][$status] ?? $status;
}
