<?php
/**
 * 学科工具书 · 接口（action 前缀 book_*）
 *
 * 有机化学 3D 立体书的云端进度：只读写当前登录用户自己的记录，
 * 不放游戏 / 题库表里，便于独立回滚。
 */

function bookActionHandles(string $action): bool {
    return str_starts_with($action, 'book_');
}

function bookRequirePostForWrite(string $action): void {
    static $read = ['book_progress_get'];
    if (in_array($action, $read, true)) return;
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') jsonOut(false, '请使用 POST');
}

function bookAction($db, string $action): void {
    bookRequirePostForWrite($action);
    switch ($action) {
        case 'book_progress_get': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $row = dbFetchOne($db, 'SELECT payload, last_spread, updated_at FROM book_progress WHERE user_id=? AND book_key=?', [$uid, bookOrganicKey()]);
            $decoded = $row ? json_decode((string)$row['payload'], true) : [];
            $spread = $row ? (string)$row['last_spread'] : '';
            if (!in_array($spread, bookOrganicSpreadIds(), true)) $spread = '';
            jsonOut(true, '', [
                'correct' => bookProgressClean($decoded),
                'last_spread' => $spread,
                'updated_at' => $row && !empty($row['updated_at']) ? platformUtcToChina((string)$row['updated_at']) : null,
            ]);
            break;
        }

        case 'book_progress_save': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('book_progress_save_' . $uid, 120, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
            $correct = bookProgressClean(platformReqJson('correct', []));
            $spread = trim((string)platformReq('last_spread'));
            if (!in_array($spread, bookOrganicSpreadIds(), true)) $spread = '';
            $json = json_encode($correct, JSON_UNESCAPED_UNICODE);
            if ($json === false) $json = '{}';
            // last_spread 传空（例如宿主还没收到过章节切换）时保留原值，不把已记住的阅读位置冲掉
            dbQuery($db, "INSERT INTO book_progress(user_id, book_key, payload, last_spread) VALUES(?,?,?,?)
                ON CONFLICT(user_id, book_key) DO UPDATE SET payload=excluded.payload,
                    last_spread=CASE WHEN excluded.last_spread<>'' THEN excluded.last_spread ELSE book_progress.last_spread END,
                    updated_at=CURRENT_TIMESTAMP",
                [$uid, bookOrganicKey(), $json, $spread]);
            jsonOut(true, '', ['count' => count($correct), 'last_spread' => $spread]);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}
