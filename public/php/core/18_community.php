<?php
/**
 * 问答社区 · 数据结构与通用能力
 *
 * community_posts     帖子（板块 / 标签 / 先审后发 / 置顶精选 / 计数）
 * community_comments  回复（支持一层楼中楼）
 * community_likes     点赞（帖子 / 回复）
 * community_reports   举报
 * community_media     帖子/回复图片（私有目录，按可见性鉴权输出）
 *
 * 内容一律按纯文本保存与转义输出，不解析 HTML；图片单独走 media token。
 */

_runOnce($db, 30, '问答社区：帖子 / 回复 / 点赞 / 举报 / 图片 / 禁言', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS community_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        board TEXT NOT NULL DEFAULT 'qa',
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'pending',
        review_note TEXT NOT NULL DEFAULT '',
        reviewer_id INTEGER,
        reviewed_at DATETIME,
        is_pinned INTEGER NOT NULL DEFAULT 0,
        is_featured INTEGER NOT NULL DEFAULT 0,
        view_count INTEGER NOT NULL DEFAULT 0,
        like_count INTEGER NOT NULL DEFAULT 0,
        comment_count INTEGER NOT NULL DEFAULT 0,
        last_activity_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_posts_status ON community_posts(status, is_pinned DESC, last_activity_at DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_posts_user ON community_posts(user_id, id DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_posts_board ON community_posts(board, status, last_activity_at DESC)');

    $db->exec("CREATE TABLE IF NOT EXISTS community_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        parent_id INTEGER NOT NULL DEFAULT 0,
        content TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        review_note TEXT NOT NULL DEFAULT '',
        reviewer_id INTEGER,
        reviewed_at DATETIME,
        like_count INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_comments_post ON community_comments(post_id, status, id ASC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_comments_user ON community_comments(user_id, id DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_comments_parent ON community_comments(parent_id)');

    $db->exec("CREATE TABLE IF NOT EXISTS community_likes (
        user_id INTEGER NOT NULL,
        target_type TEXT NOT NULL,
        target_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(user_id, target_type, target_id)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_likes_target ON community_likes(target_type, target_id)');

    $db->exec("CREATE TABLE IF NOT EXISTS community_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reporter_id INTEGER NOT NULL,
        target_type TEXT NOT NULL,
        target_id INTEGER NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        detail TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        resolution_note TEXT NOT NULL DEFAULT '',
        handled_by INTEGER,
        handled_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports(status, id DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_reports_target ON community_reports(target_type, target_id)');
    // 同一用户对同一目标只能有一条未处理举报
    $db->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_community_reports_open ON community_reports(reporter_id, target_type, target_id) WHERE status=\'open\'');

    $db->exec("CREATE TABLE IF NOT EXISTS community_media (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        access_token TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL,
        stored_name TEXT NOT NULL,
        original_name TEXT NOT NULL DEFAULT '',
        mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
        file_size INTEGER NOT NULL DEFAULT 0,
        width INTEGER,
        height INTEGER,
        post_id INTEGER NOT NULL DEFAULT 0,
        comment_id INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_media_user ON community_media(user_id, id DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_media_post ON community_media(post_id)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_community_media_comment ON community_media(comment_id)');

    if (!tableHasColumn($db, 'users', 'community_muted_until')) {
        $db->exec('ALTER TABLE users ADD COLUMN community_muted_until DATETIME');
    }
});

// ===================== 通用 =====================
function communityBoards(): array {
    return [
        'qa'        => ['name' => '学习问答', 'desc' => '知识点、题目、方法都可以问', 'icon' => '⁉️'],
        'share'     => ['name' => '经验分享', 'desc' => '学习方法、笔记与复盘', 'icon' => '💡'],
        'materials' => ['name' => '资料互助', 'desc' => '求资料、分享资料线索', 'icon' => '📚'],
        'chat'      => ['name' => '校园闲聊', 'desc' => '生活、心情与日常', 'icon' => '💬'],
    ];
}

function communityBoardKey(string $board): string {
    return array_key_exists($board, communityBoards()) ? $board : 'qa';
}

function communityBoardName(string $board): string {
    return communityBoards()[communityBoardKey($board)]['name'] ?? '学习问答';
}

function communityStatusValid(string $status, array $allowed = ['pending', 'approved', 'rejected', 'hidden', 'deleted']): string {
    return in_array($status, $allowed, true) ? $status : 'pending';
}

function communityMutedUntil(int $uid): ?string {
    global $db;
    $row = dbFetchOne($db, 'SELECT community_muted_until FROM users WHERE id=?', [$uid]);
    $until = (string)($row['community_muted_until'] ?? '');
    if ($until === '') return null;
    $ts = strtotime($until . ' UTC');
    if ($ts === false || $ts < time()) return null;
    return platformUtcToChina($until);
}

function communityMediaDir(): string {
    return platformRepoRoot() . '/data/StudyScape/community_media';
}

function communityMediaUrl(string $token): string {
    return '/api.php?action=community_image&token=' . $token;
}

// 图片可见性：已通过的帖子/回复对所有登录用户可见；待审的只有作者和管理员可见
function communityMediaVisible($db, array $media, int $uid): bool {
    if (isAdmin() || (int)$media['user_id'] === $uid) return true;
    if ((int)$media['post_id'] > 0) {
        $row = dbFetchOne($db, 'SELECT status FROM community_posts WHERE id=?', [(int)$media['post_id']]);
        return $row && $row['status'] === 'approved';
    }
    if ((int)$media['comment_id'] > 0) {
        $row = dbFetchOne($db, "SELECT c.status, p.status AS post_status FROM community_comments c JOIN community_posts p ON p.id=c.post_id WHERE c.id=?", [(int)$media['comment_id']]);
        return $row && $row['status'] === 'approved' && $row['post_status'] === 'approved';
    }
    return false;
}

function communityText(string $value, int $max): string {
    $value = trim(str_replace(["\r\n", "\r"], "\n", $value));
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
    return mb_substr($value, 0, $max, 'UTF-8');
}

function communityTags($raw): string {
    if (is_string($raw)) $raw = json_decode($raw, true);
    $out = [];
    if (is_array($raw)) {
        foreach (array_slice($raw, 0, 5) as $tag) {
            $tag = mb_substr(trim((string)$tag), 0, 20, 'UTF-8');
            if ($tag !== '' && !in_array($tag, $out, true)) $out[] = $tag;
        }
    }
    return json_encode($out, JSON_UNESCAPED_UNICODE);
}

// 帖子/回复的图片 token 绑定
function communityAttachMedia($db, int $uid, array $tokens, int $postId = 0, int $commentId = 0): int {
    $tokens = array_values(array_unique(array_map('strval', $tokens)));
    $tokens = array_slice($tokens, 0, 4);
    $count = 0;
    foreach ($tokens as $token) {
        if (!preg_match('/^[a-f0-9]{32}$/', $token)) continue;
        $media = dbFetchOne($db, 'SELECT id, post_id, comment_id FROM community_media WHERE access_token=? AND user_id=?', [$token, $uid]);
        if (!$media) continue;
        if ((int)$media['post_id'] > 0 || (int)$media['comment_id'] > 0) continue;
        dbQuery($db, 'UPDATE community_media SET post_id=?, comment_id=? WHERE id=?', [$postId, $commentId, (int)$media['id']]);
        $count++;
    }
    return $count;
}
