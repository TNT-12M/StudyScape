<?php
/**
 * 学科工具书 · 云端进度（有机化学 3D 立体书）
 *
 * 立体书整本（1298 页 Clayden 教材）以静态目录 public/apps/organic-book/ 提供
 * （index.html + 4 个同源 PDF 分片），由学生端宿主页 /app/books/organic-chemistry
 * 以 iframe + postMessage 嵌入；宿主页把随堂检测进度（3894 题）与上次阅读跨页
 * 落到 book_progress，实现跨设备同步。
 */

_runOnce($db, 50, '立体书：云端学习进度', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS book_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        book_key TEXT NOT NULL DEFAULT 'organic-3d-v1',
        payload TEXT NOT NULL DEFAULT '{}',
        last_spread TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, book_key)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_book_progress_user ON book_progress(user_id, updated_at DESC)');
});

// 立体书标识（一本书记录一条），后续接入新书时按书区分即可
function bookOrganicKey(): string {
    return 'organic-3d-v1';
}

// 旧版 8 章小书的 27 个题号（仅用于兼容历史进度，不再作为白名单上限）
function bookOrganicQuestionIds(): array {
    return [
        'shape-1', 'shape-2', 'shape-3',
        'alkene-1', 'alkene-2', 'alkene-3',
        'resonance-1', 'resonance-2', 'resonance-3',
        'ethanol-1', 'ethanol-2', 'ethanol-3',
        'ester-1', 'ester-2', 'ester-3',
        'sulfur-1', 'sulfur-2', 'sulfur-3',
        'galvanic-1', 'galvanic-2', 'galvanic-3',
        'distillation-1', 'distillation-2', 'distillation-3',
        'titration-1', 'titration-2', 'titration-3',
    ];
}

// 旧版章节 id（book:spread 上报的 slug，仅兼容旧记录）
function bookOrganicSpreadIds(): array {
    return ['shape', 'alkene', 'resonance', 'ethanol', 'ester', 'sulfur', 'galvanic', 'distillation', 'titration'];
}

// 新版全书合法题号：1298 页 × 3 题，形如 q0_0 … q1297_2（与立体书 Xuebu.DATA.quizzes 的 q.id 一致）
function bookOrganicQuestionValid(string $key): bool {
    if (in_array($key, bookOrganicQuestionIds(), true)) return true;
    return (bool)preg_match('/^q(\d{1,4})_([0-2])$/', $key, $m) && (int)$m[1] >= 0 && (int)$m[1] < 1298;
}

// 新版合法阅读位置：pdf-<跨页号>（0…649，对应立体书 stage.spread）；同时接受旧版章节 slug
function bookOrganicSpreadValid(string $spread): bool {
    if ($spread === '') return false;
    if (in_array($spread, bookOrganicSpreadIds(), true)) return true;
    return (bool)preg_match('/^pdf-(\d{1,3})$/', $spread, $m) && (int)$m[1] >= 0 && (int)$m[1] < 650;
}

// 进度清洗：只保留合法题号且值为真的键（最多 3894 + 27 条），防止脏键 / 超大数据落库
function bookProgressClean($raw): array {
    if (!is_array($raw)) return [];
    $out = [];
    foreach ($raw as $k => $v) {
        $key = (string)$k;
        if (!bookOrganicQuestionValid($key)) continue;
        if (!$v || $v === 'false' || $v === '0') continue;
        $out[$key] = true;
        if (count($out) >= 3921) break;
    }
    return $out;
}
