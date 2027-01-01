<?php
/**
 * 自由组卷 / 疯狂刷题 公共辅助函数。
 *
 * 说明：
 * - 个人试卷仍保存在 papers / paper_questions，仅以 papers.is_personal=1 + created_by 归属区分；
 * - 疯狂刷题复用 exam_attempts(attempt_type='practice', practice_mode='crazy') 与 exam_answers；
 * - 所有学生端读取题目时都不返回 correct_answer / explanation，逐题提交后才由 crazy_check 公布。
 */

if (!function_exists('freePaperEligibleSql')) {
    /** 可进入试题栏的题目范围（与题库质检对齐：下架/劣质题不参与组卷）。 */
    function freePaperEligibleSql(string $alias = ''): string
    {
        $prefix = $alias !== '' ? $alias . '.' : '';
        return "COALESCE({$prefix}quality, 'good') NOT IN ('trash', 'poor')";
    }
}

if (!function_exists('freePaperCastQuestion')) {
    /** 把数据库题目行转换为前端安全使用的结构。 */
    function freePaperCastQuestion(array $q): array
    {
        $q['id'] = (int)($q['id'] ?? 0);
        if (isset($q['options']) && is_string($q['options'])) {
            $decoded = json_decode($q['options'], true);
            $q['options'] = is_array($decoded) ? $decoded : null;
        } elseif (isset($q['options']) && !is_array($q['options'])) {
            $q['options'] = null;
        }
        $q['difficulty'] = isset($q['difficulty']) ? (int)$q['difficulty'] : 1;
        $q['points'] = isset($q['points']) ? (float)$q['points'] : 1.0;
        $q['is_html'] = !empty($q['is_html']) ? 1 : 0;
        return decorateQuestion($q);
    }
}

if (!function_exists('freePaperNormalizeEntries')) {
    /**
     * 解析 {id, points} / id 混合数组。
     * 返回 ['items'=>[['id'=>int,'points'=>float|null],...], 'duplicate'=>bool]。
     */
    function freePaperNormalizeEntries($raw): array
    {
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            $raw = is_array($decoded) ? $decoded : [];
        }
        if (!is_array($raw)) $raw = [];

        $items = [];
        $seen = [];
        $duplicate = false;
        foreach ($raw as $entry) {
            if (is_array($entry)) {
                $id = (int)($entry['id'] ?? $entry['question_id'] ?? 0);
                $points = array_key_exists('points', $entry) ? $entry['points'] : null;
            } else {
                $id = (int)$entry;
                $points = null;
            }
            if ($id <= 0) continue;
            if (isset($seen[$id])) $duplicate = true;
            $seen[$id] = true;
            $items[] = [
                'id' => $id,
                'points' => $points === null || $points === '' ? null : (float)$points,
            ];
        }
        return ['items' => $items, 'duplicate' => $duplicate];
    }
}

if (!function_exists('freePaperLoadQuestionMap')) {
    /**
     * 按 ID 批量读取可用题目（含答案，仅供服务端校验/判题，不得直接输出给学生）。
     * @return array<int,array>
     */
    function freePaperLoadQuestionMap($db, array $ids): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn($id) => $id > 0)));
        if (!$ids) return [];
        $in = implode(',', array_fill(0, count($ids), '?'));
        $rows = dbFetchAll($db, "SELECT * FROM questions WHERE id IN ($in) AND " . freePaperEligibleSql(), $ids);
        $map = [];
        foreach ($rows as $row) $map[(int)$row['id']] = $row;
        return $map;
    }
}

if (!function_exists('freePaperFetchOwnedPaper')) {
    /** 读取当前用户的个人试卷；不存在或非本人一律返回 null。 */
    function freePaperFetchOwnedPaper($db, int $pid, int $uid): ?array
    {
        if ($pid <= 0 || $uid <= 0) return null;
        $row = dbFetchOne($db, "SELECT * FROM papers WHERE id=? AND is_personal=1 AND created_by=?", [$pid, $uid]);
        return $row ?: null;
    }
}

if (!function_exists('freePaperEnrichOwnedPaper')) {
    /** 给个人试卷补充题量、总分、题型分布和作答统计。 */
    function freePaperEnrichOwnedPaper($db, array $row, int $uid): array
    {
        $pid = (int)$row['id'];
        $agg = dbFetchOne($db, "SELECT COUNT(*) AS question_count, COALESCE(SUM(points), 0) AS total_points FROM paper_questions WHERE paper_id=?", [$pid]);
        $typeRows = dbFetchAll(
            $db,
            "SELECT q.question_type, COUNT(*) AS c
             FROM paper_questions pq JOIN questions q ON q.id=pq.question_id
             WHERE pq.paper_id=? GROUP BY q.question_type",
            [$pid]
        );
        $typeCounts = [];
        foreach ($typeRows as $tr) $typeCounts[(string)$tr['question_type']] = (int)$tr['c'];

        $subjectRows = dbFetchAll(
            $db,
            "SELECT DISTINCT q.subject
             FROM paper_questions pq JOIN questions q ON q.id=pq.question_id
             WHERE pq.paper_id=? ORDER BY q.subject ASC",
            [$pid]
        );
        $subjects = array_values(array_filter(array_map(fn($r) => (string)($r['subject'] ?? ''), $subjectRows)));

        $att = dbFetchOne(
            $db,
            "SELECT COUNT(*) AS total,
                    COALESCE(SUM(CASE WHEN status='submitted' THEN 1 ELSE 0 END), 0) AS submitted,
                    MAX(CASE WHEN status='in_progress' THEN id END) AS in_progress_attempt_id,
                    MAX(CASE WHEN status='submitted' THEN id END) AS last_submitted_attempt_id
             FROM exam_attempts WHERE paper_id=? AND user_id=?",
            [$pid, $uid]
        ) ?: [];

        $row['id'] = $pid;
        $row['duration_minutes'] = (int)$row['duration_minutes'];
        $row['is_published'] = (int)($row['is_published'] ?? 0);
        $row['is_personal'] = (int)($row['is_personal'] ?? 1);
        $row['created_by'] = !empty($row['created_by']) ? (int)$row['created_by'] : null;
        $row['question_count'] = (int)($agg['question_count'] ?? 0);
        $row['total_points'] = round((float)($agg['total_points'] ?? 0), 2);
        $row['type_counts'] = $typeCounts;
        $row['subjects'] = $subjects;
        $row['attempt_count'] = (int)($att['total'] ?? 0);
        $row['submitted_attempt_count'] = (int)($att['submitted'] ?? 0);
        $row['in_progress_attempt_id'] = !empty($att['in_progress_attempt_id']) ? (int)$att['in_progress_attempt_id'] : null;
        $row['last_submitted_attempt_id'] = !empty($att['last_submitted_attempt_id']) ? (int)$att['last_submitted_attempt_id'] : null;
        return $row;
    }
}

if (!function_exists('freePaperCreateCrazyAttempt')) {
    /**
     * 创建疯狂刷题 attempt。题目顺序按传入 $ids 原样保留，每题使用题库 points 判分。
     * @throws RuntimeException
     */
    function freePaperCreateCrazyAttempt($db, int $uid, array $ids, string $title, array $pointOverrides = []): int
    {
        $ids = array_values(array_map('intval', $ids));
        if (!$ids) throw new RuntimeException('请至少选择一道题目');
        $cleanOverrides = [];
        foreach ($ids as $qid) {
            if (array_key_exists($qid, $pointOverrides)) {
                $pts = (float)$pointOverrides[$qid];
                if (is_finite($pts) && $pts >= 0) $cleanOverrides[(string)$qid] = round($pts, 2);
            }
        }
        $overrideJson = $cleanOverrides ? json_encode($cleanOverrides, JSON_UNESCAPED_UNICODE) : '';
        try {
            $db->exec('BEGIN');
            dbQuery(
                $db,
                "INSERT INTO exam_attempts(attempt_type, paper_id, user_id, duration_minutes, status, practice_mode, title, point_overrides)
                 VALUES('practice', NULL, ?, 0, 'in_progress', 'crazy', ?, ?)",
                [$uid, $title, $overrideJson]
            );
            $aid = (int)$db->lastInsertRowID();
            foreach ($ids as $qid) {
                dbQuery($db, "INSERT INTO exam_answers(attempt_id, question_id) VALUES(?, ?)", [$aid, (int)$qid]);
            }
            $db->exec('COMMIT');
            return $aid;
        } catch (Throwable $e) {
            @$db->exec('ROLLBACK');
            throw $e;
        }
    }
}

if (!function_exists('freePaperBuildCrazyState')) {
    /**
     * 读取一次疯狂刷题的恢复状态：已判分的题返回答案与解析，未判分的题不泄露答案。
     */
    function freePaperBuildCrazyState($db, array $att): array
    {
        $aid = (int)$att['id'];
        $ansRows = dbFetchAll($db, "SELECT * FROM exam_answers WHERE attempt_id=? ORDER BY id ASC", [$aid]);
        $links = array_map(fn($r) => ['question_id' => (int)$r['question_id']], $ansRows);
        $attemptPoints = examB_attemptQuestionPoints($db, $att);
        $safeRows = examB_loadQuestionsForStudent($db, $links);
        $safeMap = [];
        foreach ($safeRows as $q) {
            // 若本次刷题沿用来源试卷的分值，恢复到前端后仍按该分值展示/统计。
            $q['points'] = (float)($attemptPoints[(int)$q['id']] ?? $q['points']);
            $safeMap[(int)$q['id']] = $q;
        }

        $answerRows = examB_loadQuestionsWithAnswer($db, array_column($ansRows, 'question_id'));
        $answerMap = [];
        foreach ($answerRows as $q) {
            $q['points'] = (float)($attemptPoints[(int)$q['id']] ?? $q['points']);
            $answerMap[(int)$q['id']] = $q;
        }

        $questions = [];
        foreach ($ansRows as $a) {
            $qid = (int)$a['question_id'];
            $revealed = ($a['judged_at'] ?? null) !== null || ($a['auto_correct'] ?? null) !== null || ($a['self_correct'] ?? null) !== null;
            if ($revealed) {
                if (!isset($answerMap[$qid])) continue;
                $q = $answerMap[$qid];
                $q['correct_answer'] = (string)($q['correct_answer'] ?? '');
                $q['explanation'] = (string)($q['explanation'] ?? '');
            } else {
                if (!isset($safeMap[$qid])) continue;
                $q = $safeMap[$qid];
                unset($q['correct_answer'], $q['explanation']);
            }

            $sa = $a['student_answer'];
            if (is_string($sa) && $sa !== '' && in_array($q['question_type'] ?? '', ['multi', 'multiple', 'multi_fill', 'fill'], true)) {
                $decoded = json_decode($sa, true);
                if (is_array($decoded)) $sa = $decoded;
            }
            $q['student_answer'] = $sa;
            $q['judged'] = $revealed;
            $q['auto_correct'] = isset($a['auto_correct']) && $a['auto_correct'] !== null ? (int)$a['auto_correct'] : null;
            $q['auto_score'] = isset($a['auto_score']) && $a['auto_score'] !== null ? (float)$a['auto_score'] : null;
            $q['self_correct'] = isset($a['self_correct']) && $a['self_correct'] !== null ? (int)$a['self_correct'] : null;
            $q['self_score'] = isset($a['self_score']) && $a['self_score'] !== null ? (float)$a['self_score'] : null;
            $q['judged_at'] = $a['judged_at'] ?? null;
            $questions[] = $q;
        }

        $title = trim((string)($att['title'] ?? ''));
        if ($title === '') $title = '疯狂刷题';
        return [
            'attempt' => examB_getAttemptRow($db, $aid),
            'title' => $title,
            'questions' => $questions,
        ];
    }
}

if (!function_exists('freePaperFindCrazyAttempt')) {
    /** 仅允许本人且确实属于疯狂刷题模式的 attempt。 */
    function freePaperFindCrazyAttempt($db, int $aid, int $uid): ?array
    {
        if ($aid <= 0 || $uid <= 0) return null;
        $row = dbFetchOne(
            $db,
            "SELECT * FROM exam_attempts WHERE id=? AND user_id=? AND attempt_type='practice' AND practice_mode='crazy'",
            [$aid, $uid]
        );
        return $row ?: null;
    }
}
