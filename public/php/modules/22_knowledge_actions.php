<?php
/**
 * 知识点学习模块（理科 MVP）
 *
 * 数据说明：
 * - 知识点 / 学习资料 / 题目关联 / 作答记录 / 真人讲解都存放在主业务库 exam.db。
 * - 关联题目只保存 questions.id，不复制任何题目字段。
 * - questions 表使用现有「不带 schema 前缀」的查询方式，兼容 qdb ATTACH 与同库兜底。
 *
 * 所有 action 由 20_action_router.php 的 case 分发到本文件的 knowledgeAction* 函数。
 */

// ===================== 基础常量 / 校验 =====================

// ===================== 统一分页响应 =====================

function knowledgePaginatedOut(array $items, int $total, int $page, int $pageSize): void {
    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
    ]);
}

function knowledgeSubjectOptions(): array {
    return ['数学' => '数学', '化学' => '化学', '物理' => '物理', '生物' => '生物'];
}

function knowledgeGradeOptions(): array {
    return [
        'grade7' => ['label' => '七年级', 'level' => 'junior'],
        'grade8' => ['label' => '八年级', 'level' => 'junior'],
        'grade9' => ['label' => '九年级', 'level' => 'junior'],
        'high1'  => ['label' => '高一',   'level' => 'senior'],
        'high2'  => ['label' => '高二',   'level' => 'senior'],
        'high3'  => ['label' => '高三',   'level' => 'senior'],
    ];
}

function knowledgeLevelLabel(string $level): string {
    return $level === 'senior' ? '高中' : '初中';
}

function knowledgeGradeLabel(string $grade): string {
    $options = knowledgeGradeOptions();
    return $options[$grade]['label'] ?? '';
}

function knowledgeMaterialTypes(): array {
    return [
        'text'      => '文字讲解',
        'reading'   => '补充阅读',
        'animation' => '动画',
        'video'     => '视频',
        'audio'     => '语音总结',
    ];
}

function knowledgeExplanationTypes(): array {
    return [
        'text'  => '文字讲解',
        'video' => '视频链接',
        'audio' => '音频链接',
    ];
}

/**
 * 学科只允许数学/化学/物理/生物，并兼容几个常见英文别名。
 */
function knowledgeSubjectValue($raw, bool $required = true): string {
    $value = normalizeSubject(trim((string)$raw));
    $alias = ['math' => '数学', 'mathematics' => '数学', 'chemistry' => '化学', 'physics' => '物理', 'biology' => '生物'];
    $lower = strtolower($value);
    if (isset($alias[$lower])) $value = $alias[$lower];
    if ($value === '') {
        if ($required) jsonOut(false, '请选择学科');
        return '';
    }
    if (!isset(knowledgeSubjectOptions()[$value])) {
        jsonOut(false, '学科无效，仅支持数学、化学、物理、生物');
    }
    return $value;
}

function knowledgeGradeValue($raw, string $level = ''): string {
    $value = strtolower(trim((string)$raw));
    if ($value === '') return '';
    $options = knowledgeGradeOptions();
    if (!isset($options[$value])) jsonOut(false, '年级无效');
    if ($level !== '' && $options[$value]['level'] !== $level) jsonOut(false, '年级与学段不匹配');
    return $value;
}

/**
 * 纯文本字段：去控制字符/标签，限制长度。
 */
function knowledgePlainText($raw, int $maxLength, string $label, bool $required = false): string {
    $value = (string)$raw;
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
    $value = trim(strip_tags($value));
    if ($value === '') {
        if ($required) jsonOut(false, $label . '不能为空');
        return '';
    }
    if (mb_strlen($value, 'UTF-8') > $maxLength) {
        jsonOut(false, $label . '不能超过 ' . $maxLength . ' 个字符');
    }
    return $value;
}

/**
 * 考点/难点/易错点：接受 JSON 数组或换行文本，统一存 JSON 数组字符串。
 */
function knowledgeListField($raw, string $label): string {
    $items = [];
    if (is_array($raw)) {
        $items = $raw;
    } else {
        $text = trim((string)$raw);
        if ($text !== '') {
            $decoded = json_decode($text, true);
            $items = is_array($decoded) ? $decoded : (preg_split('/\r\n|\r|\n/', $text) ?: []);
        }
    }
    $out = [];
    foreach ($items as $item) {
        if (!is_scalar($item)) continue;
        $text = trim(strip_tags((string)$item));
        $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $text) ?? '';
        if ($text === '') continue;
        if (mb_strlen($text, 'UTF-8') > 300) $text = mb_substr($text, 0, 300, 'UTF-8');
        $out[] = $text;
        if (count($out) >= 50) break;
    }
    return json_encode($out, JSON_UNESCAPED_UNICODE);
}

function knowledgeListParse($json): array {
    if (!is_string($json) || $json === '') return [];
    $decoded = json_decode($json, true);
    if (!is_array($decoded)) return [];
    $out = [];
    foreach ($decoded as $item) {
        if (is_scalar($item) && trim((string)$item) !== '') $out[] = (string)$item;
    }
    return $out;
}

function knowledgeMediaUrl($raw, bool $required = false): string {
    $value = trim((string)$raw);
    if ($value === '') {
        if ($required) jsonOut(false, '请填写媒体链接');
        return '';
    }
    if (strlen($value) > 1000) jsonOut(false, '媒体链接过长');
    // 本站上传的 MP4 走鉴权流式接口，允许保存站内地址。
    if (preg_match('#^/api\.php\?action=knowledge_media&token=[a-f0-9]{32}(?:&format=hls)?$#', $value)) {
        return $value;
    }
    $parts = parse_url($value);
    $scheme = strtolower((string)($parts['scheme'] ?? ''));
    $host = (string)($parts['host'] ?? '');
    if ($parts === false || !filter_var($value, FILTER_VALIDATE_URL)
        || !in_array($scheme, ['http', 'https'], true) || $host === ''
        || isset($parts['user']) || isset($parts['pass'])) {
        jsonOut(false, '媒体链接必须是有效的 http 或 https 地址');
    }
    return $value;
}

function knowledgeDecodeArray($raw): array {
    if (is_array($raw)) return $raw;
    if (!is_string($raw) || trim($raw) === '') return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function knowledgeDecodeRow(array $row): array {
    $row['id'] = (int)$row['id'];
    $row['sort_order'] = (int)($row['sort_order'] ?? 0);
    $row['key_points'] = knowledgeListParse($row['key_points'] ?? '');
    $row['difficulties'] = knowledgeListParse($row['difficulties'] ?? '');
    $row['common_mistakes'] = knowledgeListParse($row['common_mistakes'] ?? '');
    $row['question_count'] = (int)($row['question_count'] ?? 0);
    $row['material_count'] = (int)($row['material_count'] ?? 0);
    $row['grade_label'] = knowledgeGradeLabel((string)($row['grade'] ?? ''));
    $row['level_label'] = knowledgeLevelLabel((string)($row['education_level'] ?? 'junior'));
    return $row;
}

function knowledgePublishedPoint($db, int $id, bool $requirePublished = true): array {
    if ($id <= 0) jsonOut(false, '知识点ID无效');
    $sql = $requirePublished
        ? "SELECT * FROM knowledge_points WHERE id=? AND status='published'"
        : "SELECT * FROM knowledge_points WHERE id=?";
    $row = dbFetchOne($db, $sql, [$id]);
    if (!$row) jsonOut(false, $requirePublished ? '知识点不存在或未发布' : '知识点不存在');
    return $row;
}

function knowledgeMaterials($db, int $knowledgeId): array {
    $rows = dbFetchAll($db,
        "SELECT id, material_type, title, content, media_url, sort_order, created_at, updated_at
         FROM knowledge_materials WHERE knowledge_point_id=? ORDER BY sort_order ASC, id ASC",
        [$knowledgeId]);
    foreach ($rows as &$row) {
        $row['id'] = (int)$row['id'];
        $row['sort_order'] = (int)$row['sort_order'];
    }
    unset($row);
    return $rows;
}

/**
 * 学生端关联题目：未作答的题目绝不返回 correct_answer / explanation。
 */
function knowledgeStudentQuestions($db, int $knowledgeId, int $uid): array {
    if (!_findTableSchema($db, 'questions')) return [];
    $links = dbFetchAll($db,
        "SELECT question_id, sort_order FROM knowledge_question_links WHERE knowledge_point_id=? ORDER BY sort_order ASC, id ASC",
        [$knowledgeId]);
    if (!$links) return [];

    $ids = [];
    foreach ($links as $link) {
        $qid = (int)$link['question_id'];
        if ($qid > 0) $ids[$qid] = $qid;
    }
    if (!$ids) return [];
    $ids = array_values($ids);
    $in = implode(',', array_fill(0, count($ids), '?'));

    $rows = dbFetchAll($db,
        "SELECT id, subject, education_level, question_type, category, content, options, difficulty, points, is_html
         FROM questions WHERE id IN ($in)", $ids);
    $byId = [];
    foreach ($rows as $row) {
        $row['id'] = (int)$row['id'];
        $row['options'] = $row['options'] ? json_decode($row['options'], true) : null;
        $row['difficulty'] = (int)$row['difficulty'];
        $row['points'] = (float)$row['points'];
        $row['is_html'] = !empty($row['is_html']) ? 1 : 0;
        $row['display_id'] = 'Q' . $row['id'];
        $byId[$row['id']] = $row;
    }

    // 当前用户在本知识点下的作答记录（只读自己的）
    $answers = [];
    $ansRows = dbFetchAll($db,
        "SELECT question_id, student_answer, is_correct, submitted_at
         FROM knowledge_answers WHERE user_id=? AND knowledge_point_id=?",
        [$uid, $knowledgeId]);
    foreach ($ansRows as $ans) {
        $answers[(int)$ans['question_id']] = $ans;
    }

    // 仅对已作答题目补正确答案与解析
    $fullMap = [];
    if ($answers) {
        $answeredIds = array_keys($answers);
        $in2 = implode(',', array_fill(0, count($answeredIds), '?'));
        $fullRows = dbFetchAll($db,
            "SELECT id, correct_answer, explanation FROM questions WHERE id IN ($in2)",
            $answeredIds);
        foreach ($fullRows as $full) {
            $fullMap[(int)$full['id']] = $full;
        }
    }

    $out = [];
    foreach ($links as $link) {
        $qid = (int)$link['question_id'];
        if (!isset($byId[$qid])) continue;
        $question = $byId[$qid];
        $question['sort_order'] = (int)$link['sort_order'];
        if (isset($answers[$qid])) {
            $ans = $answers[$qid];
            $question['student_answer'] = $ans['student_answer'];
            $question['is_correct'] = $ans['is_correct'] !== null ? (int)$ans['is_correct'] : null;
            $question['submitted_at'] = $ans['submitted_at'];
            if (isset($fullMap[$qid])) {
                $question['correct_answer'] = $fullMap[$qid]['correct_answer'] ?? '';
                $question['explanation'] = $fullMap[$qid]['explanation'] ?? '';
            }
        }
        $out[] = $question;
    }
    return $out;
}

function knowledgeExplanationCount($db, int $knowledgeId): int {
    $row = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_explanations WHERE knowledge_point_id=? AND status='approved'",
        [$knowledgeId]);
    return (int)($row['c'] ?? 0);
}

function knowledgeLearningMetrics($db, int $uid, int $knowledgeId): array {
    $totalRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_question_links WHERE knowledge_point_id=?",
        [$knowledgeId]);
    $total = (int)($totalRow['c'] ?? 0);
    $answerRow = dbFetchOne($db,
        "SELECT SUM(CASE WHEN is_correct IS NOT NULL THEN 1 ELSE 0 END) AS answered,
                SUM(CASE WHEN is_correct=1 THEN 1 ELSE 0 END) AS correct
         FROM knowledge_answers WHERE user_id=? AND knowledge_point_id=?",
        [$uid, $knowledgeId]);
    $answered = (int)($answerRow['answered'] ?? 0);
    $correct = (int)($answerRow['correct'] ?? 0);
    $mastery = $total > 0 ? (int)round($correct / $total * 100) : 0;
    $mastered = $total > 0 && $answered >= min(3, $total) && $mastery >= 80;
    return [
        'question_count' => $total,
        'answered_count' => $answered,
        'correct_count' => $correct,
        'mastery' => max(0, min(100, $mastery)),
        'mastered' => $mastered,
    ];
}

function knowledgeLearningStatePayload($db, int $uid, int $knowledgeId): array {
    $metrics = knowledgeLearningMetrics($db, $uid, $knowledgeId);
    $row = dbFetchOne($db,
        "SELECT status, mastery, review_stage, next_review_at, last_studied_at, last_reviewed_at
         FROM knowledge_learning_state WHERE user_id=? AND knowledge_point_id=?",
        [$uid, $knowledgeId]);
    $status = (string)($row['status'] ?? '');
    if ($status === '') {
        $status = $metrics['answered_count'] > 0
            ? ($metrics['mastered'] ? 'mastered' : 'learning')
            : 'not_started';
    }
    $next = $row['next_review_at'] ?? null;
    $reviewDue = false;
    if ($next !== null && $next !== '') {
        $ts = strtotime($next . ' UTC');
        $reviewDue = $ts !== false && $ts <= time();
    }
    return [
        'status' => $status,
        'mastery' => $metrics['mastery'],
        'review_stage' => (int)($row['review_stage'] ?? 0),
        'next_review_at' => $next,
        'last_studied_at' => $row['last_studied_at'] ?? null,
        'last_reviewed_at' => $row['last_reviewed_at'] ?? null,
        'review_due' => $reviewDue,
        'question_count' => $metrics['question_count'],
        'answered_count' => $metrics['answered_count'],
        'correct_count' => $metrics['correct_count'],
        'has_state' => $row !== null,
    ];
}

function knowledgeUpsertLearningState($db, int $uid, int $knowledgeId, bool $markStudied = false): array {
    $metrics = knowledgeLearningMetrics($db, $uid, $knowledgeId);
    $now = gmdate('Y-m-d H:i:s');
    $nextReview = gmdate('Y-m-d H:i:s', time() + 86400);
    $row = dbFetchOne($db,
        "SELECT review_stage, next_review_at FROM knowledge_learning_state
         WHERE user_id=? AND knowledge_point_id=?",
        [$uid, $knowledgeId]);
    $status = $metrics['mastered'] ? 'mastered' : 'learning';
    if (!$row) {
        dbQuery($db,
            "INSERT INTO knowledge_learning_state
                (user_id, knowledge_point_id, status, mastery, review_stage, next_review_at, last_studied_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            [$uid, $knowledgeId, $status, $metrics['mastery'], $nextReview, $now]);
    } else {
        $next = $row['next_review_at'] ?: $nextReview;
        dbQuery($db,
            "UPDATE knowledge_learning_state
             SET status=?, mastery=?, next_review_at=?, last_studied_at=?, updated_at=CURRENT_TIMESTAMP
             WHERE user_id=? AND knowledge_point_id=?",
            [$status, $metrics['mastery'], $next, $now, $uid, $knowledgeId]);
    }
    return knowledgeLearningStatePayload($db, $uid, $knowledgeId);
}

function knowledgeReviewIntervalDays(int $stage): int {
    $intervals = [1, 3, 7, 15, 30];
    return $intervals[max(0, min(4, $stage))] ?? 30;
}

// ===================== 学生端 action =====================

function knowledgeActionFilterOptions($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');

    $subjectRaw = $_POST['subject'] ?? $_GET['subject'] ?? '';
    $subject = trim((string)$subjectRaw) !== '' ? knowledgeSubjectValue($subjectRaw, false) : '';
    $levelRaw = $_POST['education_level'] ?? $_GET['education_level'] ?? '';
    $level = trim((string)$levelRaw) !== '' ? validateEducationLevel($levelRaw, '') : '';
    $grade = knowledgeGradeValue($_POST['grade'] ?? $_GET['grade'] ?? '', $level);
    $textbook = knowledgePlainText($_POST['textbook_version'] ?? $_GET['textbook_version'] ?? '', 60, '教材版本');
    $chapter = knowledgePlainText($_POST['chapter'] ?? $_GET['chapter'] ?? '', 80, '章节');

    $baseWhere = ["status='published'"];
    $baseParams = [];
    if ($subject !== '') { $baseWhere[] = 'subject=?'; $baseParams[] = $subject; }
    if ($level !== '') { $baseWhere[] = 'education_level=?'; $baseParams[] = $level; }
    if ($grade !== '') { $baseWhere[] = 'grade=?'; $baseParams[] = $grade; }
    if ($textbook !== '') { $baseWhere[] = 'textbook_version=?'; $baseParams[] = $textbook; }
    if ($chapter !== '') { $baseWhere[] = 'chapter=?'; $baseParams[] = $chapter; }
    $baseSql = 'WHERE ' . implode(' AND ', $baseWhere);

    // 学科与学段统计（不受自身筛选影响，保证四个学科始终可选）
    $subjectRows = dbFetchAll($db, "SELECT subject, COUNT(*) AS c FROM knowledge_points WHERE status='published' GROUP BY subject");
    $subjectCount = [];
    foreach ($subjectRows as $row) $subjectCount[(string)$row['subject']] = (int)$row['c'];
    $subjects = [];
    foreach (knowledgeSubjectOptions() as $value => $label) {
        $subjects[] = ['value' => $value, 'label' => $label, 'count' => $subjectCount[$value] ?? 0];
    }

    $levelRows = dbFetchAll($db, "SELECT education_level, COUNT(*) AS c FROM knowledge_points WHERE status='published' GROUP BY education_level");
    $levelCount = [];
    foreach ($levelRows as $row) $levelCount[(string)$row['education_level']] = (int)$row['c'];
    $levels = [
        ['value' => 'junior', 'label' => '初中', 'count' => $levelCount['junior'] ?? 0],
        ['value' => 'senior', 'label' => '高中', 'count' => $levelCount['senior'] ?? 0],
    ];

    // 年级：按当前学科 + 学段过滤
    $gradeWhere = ["status='published'", "grade<>''"];
    $gradeParams = [];
    if ($subject !== '') { $gradeWhere[] = 'subject=?'; $gradeParams[] = $subject; }
    if ($level !== '') { $gradeWhere[] = 'education_level=?'; $gradeParams[] = $level; }
    $gradeRows = dbFetchAll($db,
        "SELECT grade, COUNT(*) AS c FROM knowledge_points WHERE " . implode(' AND ', $gradeWhere) . " GROUP BY grade",
        $gradeParams);
    $gradeCount = [];
    foreach ($gradeRows as $row) $gradeCount[(string)$row['grade']] = (int)$row['c'];
    $grades = [];
    foreach (knowledgeGradeOptions() as $value => $meta) {
        if (!isset($gradeCount[$value])) continue;
        $grades[] = ['value' => $value, 'label' => $meta['label'], 'count' => $gradeCount[$value]];
    }

    // 教材版本：按学科 + 学段 + 年级过滤
    $tbWhere = $gradeWhere;
    $tbParams = $gradeParams;
    $tbWhere = array_values(array_filter($tbWhere, function ($item) { return $item !== "grade<>''"; }));
    if ($grade !== '') { $tbWhere[] = 'grade=?'; $tbParams[] = $grade; }
    $tbWhere[] = "textbook_version<>''";
    $tbRows = dbFetchAll($db,
        "SELECT textbook_version, COUNT(*) AS c FROM knowledge_points WHERE " . implode(' AND ', $tbWhere) . " GROUP BY textbook_version ORDER BY textbook_version ASC",
        $tbParams);
    $textbooks = [];
    foreach ($tbRows as $row) {
        $textbooks[] = ['value' => (string)$row['textbook_version'], 'count' => (int)$row['c']];
    }

    // 章节：再叠加教材版本
    $chapterWhere = $tbWhere;
    $chapterParams = $tbParams;
    if ($textbook !== '') { $chapterWhere[] = 'textbook_version=?'; $chapterParams[] = $textbook; }
    $chapterWhere[] = "chapter<>''";
    $chapterRows = dbFetchAll($db,
        "SELECT chapter, COUNT(*) AS c FROM knowledge_points WHERE " . implode(' AND ', $chapterWhere) . " GROUP BY chapter ORDER BY chapter ASC LIMIT 300",
        $chapterParams);
    $chapters = [];
    foreach ($chapterRows as $row) {
        $chapters[] = ['value' => (string)$row['chapter'], 'count' => (int)$row['c']];
    }

    $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM knowledge_points $baseSql", $baseParams);
    jsonOut(true, '', [
        'subjects' => $subjects,
        'levels' => $levels,
        'grades' => $grades,
        'textbooks' => $textbooks,
        'chapters' => $chapters,
        'total' => (int)($totalRow['c'] ?? 0),
        'filters' => [
            'subject' => $subject,
            'education_level' => $level,
            'grade' => $grade,
            'textbook_version' => $textbook,
            'chapter' => $chapter,
        ],
    ]);
}

function knowledgeActionList($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');

    $subjectRaw = $_POST['subject'] ?? $_GET['subject'] ?? '';
    $subject = trim((string)$subjectRaw) !== '' ? knowledgeSubjectValue($subjectRaw, false) : '';
    $levelRaw = $_POST['education_level'] ?? $_GET['education_level'] ?? '';
    $level = trim((string)$levelRaw) !== '' ? validateEducationLevel($levelRaw, '') : '';
    $grade = knowledgeGradeValue($_POST['grade'] ?? $_GET['grade'] ?? '', $level);
    $textbook = knowledgePlainText($_POST['textbook_version'] ?? $_GET['textbook_version'] ?? '', 60, '教材版本');
    $chapter = knowledgePlainText($_POST['chapter'] ?? $_GET['chapter'] ?? '', 80, '章节');
    $keyword = knowledgePlainText($_POST['keyword'] ?? $_GET['keyword'] ?? '', 60, '关键词');
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 9)));

    $where = ["kp.status='published'"];
    $params = [];
    if ($subject !== '') { $where[] = 'kp.subject=?'; $params[] = $subject; }
    if ($level !== '') { $where[] = 'kp.education_level=?'; $params[] = $level; }
    if ($grade !== '') { $where[] = 'kp.grade=?'; $params[] = $grade; }
    if ($textbook !== '') { $where[] = 'kp.textbook_version=?'; $params[] = $textbook; }
    if ($chapter !== '') { $where[] = 'kp.chapter=?'; $params[] = $chapter; }
    if ($keyword !== '') {
        $where[] = '(kp.title LIKE ? OR kp.summary LIKE ? OR kp.chapter LIKE ?)';
        $like = '%' . $keyword . '%';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }
    $whereSql = 'WHERE ' . implode(' AND ', $where);

    $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM knowledge_points kp $whereSql", $params);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;
    $rows = dbFetchAll($db,
        "SELECT kp.id, kp.subject, kp.education_level, kp.grade, kp.textbook_version, kp.chapter,
                kp.title, kp.summary, kp.key_points, kp.sort_order, kp.updated_at, kp.published_at,
                (SELECT COUNT(*) FROM knowledge_question_links l WHERE l.knowledge_point_id=kp.id) AS question_count
         FROM knowledge_points kp $whereSql
         ORDER BY kp.sort_order ASC, kp.id DESC LIMIT ? OFFSET ?",
        array_merge($params, [$pageSize, $offset]));

    $items = [];
    foreach ($rows as $row) $items[] = knowledgeDecodeRow($row);

    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

function knowledgeActionDetail($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $id = (int)($_POST['id'] ?? $_GET['id'] ?? 0);
    $row = knowledgePublishedPoint($db, $id, true);
    $knowledge = knowledgeDecodeRow($row);
    $questions = knowledgeStudentQuestions($db, $id, $uid);
    $materials = knowledgeMaterials($db, $id);

    $answered = 0;
    $correct = 0;
    foreach ($questions as $question) {
        if (array_key_exists('student_answer', $question)
            && $question['student_answer'] !== null
            && $question['student_answer'] !== '') {
            $answered++;
            if (($question['is_correct'] ?? null) === 1) $correct++;
        }
    }

    platformStatsBump('knowledge_viewed');
    jsonOut(true, '', [
        'knowledge' => $knowledge,
        'materials' => $materials,
        'questions' => $questions,
        'progress' => [
            'question_count' => count($questions),
            'answered_count' => $answered,
            'correct_count' => $correct,
        ],
        'learning_state' => knowledgeLearningStatePayload($db, $uid, $id),
        'bookmarked' => (bool)dbFetchOne($db,
            "SELECT id FROM knowledge_bookmarks WHERE user_id=? AND knowledge_point_id=?",
            [$uid, $id]),
        'notes' => knowledgeUserNotes($db, $uid, $id),
        'explanation_count' => knowledgeExplanationCount($db, $id),
    ]);
}

function knowledgeActionSubmitAnswer($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    $questionId = (int)($_POST['question_id'] ?? 0);
    if ($knowledgeId <= 0 || $questionId <= 0) jsonOut(false, '参数错误');

    knowledgePublishedPoint($db, $knowledgeId, true);
    $link = dbFetchOne($db,
        "SELECT id FROM knowledge_question_links WHERE knowledge_point_id=? AND question_id=?",
        [$knowledgeId, $questionId]);
    if (!$link) jsonOut(false, '该题目未关联到当前知识点');
    if (!_findTableSchema($db, 'questions')) jsonOut(false, '题库暂不可用');

    $question = dbFetchOne($db,
        "SELECT id, question_type, correct_answer, explanation, points FROM questions WHERE id=?",
        [$questionId]);
    if (!$question) jsonOut(false, '题目不存在');

    $raw = $_POST['answer'] ?? '';
    if (is_array($raw)) {
        $filled = false;
        foreach ($raw as $item) {
            if (trim((string)$item) !== '') { $filled = true; break; }
        }
        if (!$filled) jsonOut(false, '请先作答');
        $answer = json_encode(array_values($raw), JSON_UNESCAPED_UNICODE);
    } else {
        $answer = trim((string)$raw);
        if ($answer === '' || $answer === '[]') jsonOut(false, '请先作答');
        // 前端会把数组序列化成 JSON 字符串（多选/多空填空）
        $decoded = json_decode($answer, true);
        if (is_array($decoded)) {
            $filled = false;
            foreach ($decoded as $item) {
                if (trim((string)$item) !== '') { $filled = true; break; }
            }
            if (!$filled) jsonOut(false, '请先作答');
        }
    }
    if (mb_strlen($answer, 'UTF-8') > 5000) jsonOut(false, '答案内容过长');

    $correctAnswer = $question['correct_answer'] === null ? null : (string)$question['correct_answer'];
    [$autoCorrect, $autoScore, $gradeStatus] = examB_autoGrade(
        (string)$question['question_type'],
        $answer,
        $correctAnswer,
        (float)($question['points'] ?? 1.0)
    );
    $isCorrect = $autoCorrect === null ? null : (int)$autoCorrect;
    $now = gmdate('Y-m-d H:i:s');

    dbQuery($db,
        "INSERT INTO knowledge_answers
            (user_id, knowledge_point_id, question_id, student_answer, is_correct, attempt_count, submitted_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT(user_id, knowledge_point_id, question_id) DO UPDATE SET
            student_answer=excluded.student_answer,
            is_correct=excluded.is_correct,
            attempt_count=knowledge_answers.attempt_count+1,
            submitted_at=excluded.submitted_at,
            updated_at=CURRENT_TIMESTAMP",
        [$uid, $knowledgeId, $questionId, $answer, $isCorrect, $now]);

    $learningState = knowledgeUpsertLearningState($db, $uid, $knowledgeId, true);

    jsonOut(true, '已提交', [
        'question_id' => $questionId,
        'student_answer' => $answer,
        'is_correct' => $isCorrect,
        'auto_grade_status' => $gradeStatus,
        'auto_score' => $autoScore === null ? null : (float)$autoScore,
        'correct_answer' => $question['correct_answer'] ?? '',
        'explanation' => $question['explanation'] ?? '',
        'submitted_at' => $now,
        'learning_state' => $learningState,
    ]);
}

function knowledgeActionWrongQuestions($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();

    $subjectRaw = $_POST['subject'] ?? $_GET['subject'] ?? '';
    $subject = trim((string)$subjectRaw) !== '' ? knowledgeSubjectValue($subjectRaw, false) : '';
    $levelRaw = $_POST['education_level'] ?? $_GET['education_level'] ?? '';
    $level = trim((string)$levelRaw) !== '' ? validateEducationLevel($levelRaw, '') : '';
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 10)));

    if (!_findTableSchema($db, 'questions')) {
        jsonOut(true, '', ['items' => [], 'total' => 0, 'page' => $page, 'page_size' => $pageSize, 'total_pages' => 0]);
    }

    $where = ["a.user_id=?", "a.is_correct=0", "kp.status='published'"];
    $params = [$uid];
    if ($subject !== '') { $where[] = 'kp.subject=?'; $params[] = $subject; }
    if ($level !== '') { $where[] = 'kp.education_level=?'; $params[] = $level; }
    $whereSql = 'WHERE ' . implode(' AND ', $where);

    $totalRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_answers a
         JOIN knowledge_points kp ON kp.id=a.knowledge_point_id
         JOIN questions q ON q.id=a.question_id
         $whereSql", $params);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;

    $rows = dbFetchAll($db,
        "SELECT a.question_id, a.student_answer, a.is_correct, a.submitted_at, a.updated_at,
                kp.id AS knowledge_id, kp.title AS knowledge_title, kp.subject, kp.education_level,
                kp.grade, kp.textbook_version, kp.chapter,
                q.question_type, q.content, q.options, q.correct_answer, q.explanation,
                q.difficulty, q.points, q.is_html
         FROM knowledge_answers a
         JOIN knowledge_points kp ON kp.id=a.knowledge_point_id
         JOIN questions q ON q.id=a.question_id
         $whereSql
         ORDER BY a.updated_at DESC, a.id DESC LIMIT ? OFFSET ?",
        array_merge($params, [$pageSize, $offset]));

    $items = [];
    foreach ($rows as $row) {
        $row['question_id'] = (int)$row['question_id'];
        $row['knowledge_id'] = (int)$row['knowledge_id'];
        $row['options'] = $row['options'] ? json_decode($row['options'], true) : null;
        $row['difficulty'] = (int)$row['difficulty'];
        $row['points'] = (float)$row['points'];
        $row['is_html'] = !empty($row['is_html']) ? 1 : 0;
        $row['is_correct'] = $row['is_correct'] !== null ? (int)$row['is_correct'] : null;
        $row['display_id'] = 'Q' . $row['question_id'];
        $row['grade_label'] = knowledgeGradeLabel((string)($row['grade'] ?? ''));
        $row['level_label'] = knowledgeLevelLabel((string)($row['education_level'] ?? 'junior'));
        $items[] = $row;
    }

    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

/** 全站错题本：用户主动收藏，互相独立 */
function wrongBookAdd($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $qid = (int)($_POST['question_id'] ?? 0);
    if ($qid <= 0) jsonOut(false, '参数不完整');
    $kid = (int)($_POST['knowledge_id'] ?? 0);
    $source = substr((string)($_POST['source'] ?? ''), 0, 20);
    $ans = substr((string)($_POST['student_answer'] ?? ''), 0, 4000);
    dbQuery($db,
        "INSERT INTO wrong_book (user_id, question_id, knowledge_id, source, student_answer)
         VALUES (?,?,?,?,?)
         ON CONFLICT(user_id, question_id) DO UPDATE SET
           knowledge_id=CASE WHEN excluded.knowledge_id > 0 THEN excluded.knowledge_id ELSE wrong_book.knowledge_id END,
           source=excluded.source,
           student_answer=excluded.student_answer",
        [$uid, $qid, $kid, $source, $ans]);
    jsonOut(true, '已加入错题本', ['question_id' => $qid]);
}

function wrongBookAddAll($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    // 一键加入：知识点练习的错题
    $rows = dbFetchAll($db,
        "SELECT question_id, knowledge_point_id, student_answer FROM knowledge_answers
         WHERE user_id=? AND is_correct=0", [$uid]);
    $n = 0;
    $skipped = 0;
    try {
        $db->exec('BEGIN');
        foreach ($rows as $r) {
            dbQuery($db,
                "INSERT INTO wrong_book (user_id, question_id, knowledge_id, source, student_answer)
                 VALUES (?,?,?,?,?)
                 ON CONFLICT(user_id, question_id) DO NOTHING",
                [$uid, (int)$r['question_id'], (int)$r['knowledge_point_id'], 'knowledge', (string)$r['student_answer']]);
            if ($db->changes() > 0) $n++; else $skipped++;
        }
        // 刷题/考试的错题：只认系统自动判分结果；主观题才看自评。
        // 已自动判对的题即使残留旧自评也不算错题，避免「答对却被加入错题本」。
        if (_findTableSchema($db, 'exam_answers') && _findTableSchema($db, 'exam_attempts')) {
            $rows2 = dbFetchAll($db,
                "SELECT ea.question_id, ea.student_answer FROM exam_answers ea
                 JOIN exam_attempts et ON et.id=ea.attempt_id
                 WHERE et.user_id=? AND et.status='submitted'
                   AND (
                     (ea.auto_correct IS NOT NULL AND ea.auto_correct=0)
                     OR (ea.auto_correct IS NULL AND ea.self_correct=0)
                   )
                 ORDER BY ea.id ASC", [$uid]);
            foreach ($rows2 as $r) {
                dbQuery($db,
                    "INSERT INTO wrong_book (user_id, question_id, knowledge_id, source, student_answer)
                     VALUES (?,?,?,?,?)
                     ON CONFLICT(user_id, question_id) DO NOTHING",
                    [$uid, (int)$r['question_id'], 0, 'practice', (string)$r['student_answer']]);
                if ($db->changes() > 0) $n++; else $skipped++;
            }
        }
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        @$db->exec('ROLLBACK');
        jsonOut(false, '加入错题本失败：' . $e->getMessage());
    }
    $message = $n > 0 ? "已把 $n 道错题加入错题本" : '没有新的错题需要加入';
    jsonOut(true, $message, ['count' => $n, 'skipped' => $skipped]);
}

function wrongBookList($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 10)));
    $subjectRaw = $_POST['subject'] ?? $_GET['subject'] ?? '';
    $subject = trim((string)$subjectRaw) !== '' ? knowledgeSubjectValue($subjectRaw, false) : '';
    $levelRaw = $_POST['education_level'] ?? $_GET['education_level'] ?? '';
    $level = trim((string)$levelRaw) !== '' ? validateEducationLevel($levelRaw, '') : '';

    $where = ['w.user_id=?'];
    $params = [$uid];
    if ($subject !== '') { $where[] = 'kp.subject=?'; $params[] = $subject; }
    if ($level !== '') { $where[] = 'kp.education_level=?'; $params[] = $level; }
    $whereSql = 'WHERE ' . implode(' AND ', $where);

    $totalRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM wrong_book w
         LEFT JOIN knowledge_points kp ON kp.id=w.knowledge_id
         $whereSql", $params);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;

    $rows = dbFetchAll($db,
        "SELECT w.question_id, w.student_answer, w.source, w.created_at,
                kp.id AS knowledge_id, kp.title AS knowledge_title, kp.subject, kp.education_level,
                kp.grade, kp.textbook_version, kp.chapter,
                q.question_type, q.content, q.options, q.correct_answer, q.explanation,
                q.difficulty, q.points, q.is_html
         FROM wrong_book w
         LEFT JOIN knowledge_points kp ON kp.id=w.knowledge_id
         JOIN questions q ON q.id=w.question_id
         $whereSql
         ORDER BY w.created_at DESC, w.id DESC LIMIT ? OFFSET ?",
        array_merge($params, [$pageSize, $offset]));

    $items = [];
    foreach ($rows as $row) {
        $row['question_id'] = (int)$row['question_id'];
        $row['knowledge_id'] = (int)($row['knowledge_id'] ?? 0);
        $row['options'] = $row['options'] ? json_decode($row['options'], true) : null;
        $row['difficulty'] = (int)$row['difficulty'];
        $row['points'] = (float)$row['points'];
        $row['is_html'] = !empty($row['is_html']) ? 1 : 0;
        $row['is_correct'] = 0;
        $row['display_id'] = 'Q' . $row['question_id'];
        $row['grade_label'] = knowledgeGradeLabel((string)($row['grade'] ?? ''));
        $row['level_label'] = knowledgeLevelLabel((string)($row['education_level'] ?? 'junior'));
        $items[] = $row;
    }
    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

function wrongBookRemove($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $qid = (int)($_POST['question_id'] ?? 0);
    if ($qid <= 0) jsonOut(false, '参数不完整');
    dbQuery($db, "DELETE FROM wrong_book WHERE user_id=? AND question_id=?", [$uid, $qid]);
    jsonOut(true, '已移出错题本');
}

function knowledgeActionLearningOverview($db): void {    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();

    $rows = dbFetchAll($db,
        "SELECT s.status, COUNT(*) AS c
         FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
         GROUP BY s.status",
        [$uid]);
    $counts = ['learning' => 0, 'mastered' => 0];
    foreach ($rows as $row) {
        $status = (string)($row['status'] ?? '');
        if (isset($counts[$status])) $counts[$status] = (int)($row['c'] ?? 0);
    }

    $dueRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c
         FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
           AND s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now')",
        [$uid]);

    $continueRow = dbFetchOne($db,
        "SELECT s.knowledge_point_id, s.mastery, s.next_review_at, s.last_studied_at,
                kp.title, kp.subject, kp.education_level, kp.grade, kp.textbook_version, kp.chapter
         FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
         ORDER BY s.last_studied_at DESC, s.updated_at DESC LIMIT 1",
        [$uid]);

    $continue = null;
    if ($continueRow) {
        $continueMetrics = knowledgeLearningMetrics($db, $uid, (int)$continueRow['knowledge_point_id']);
        $continue = [
            'knowledge_id' => (int)$continueRow['knowledge_point_id'],
            'id' => (int)$continueRow['knowledge_point_id'],
            'title' => (string)$continueRow['title'],
            'subject' => (string)$continueRow['subject'],
            'education_level' => (string)$continueRow['education_level'],
            'grade' => (string)$continueRow['grade'],
            'textbook_version' => (string)$continueRow['textbook_version'],
            'chapter' => (string)$continueRow['chapter'],
            'mastery' => $continueMetrics['mastery'],
            'next_review_at' => $continueRow['next_review_at'],
            'last_studied_at' => $continueRow['last_studied_at'],
        ];
    }

    jsonOut(true, '', [
        'learning_count' => $counts['learning'],
        'mastered_count' => $counts['mastered'],
        'due_count' => (int)($dueRow['c'] ?? 0),
        'continue' => $continue,
    ]);
}

function knowledgeActionReviewList($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();

    $rows = dbFetchAll($db,
        "SELECT s.knowledge_point_id, s.status, s.mastery, s.review_stage,
                s.next_review_at, s.last_studied_at, s.last_reviewed_at,
                kp.title, kp.subject, kp.education_level, kp.grade,
                kp.textbook_version, kp.chapter,
                (SELECT COUNT(*) FROM knowledge_answers a
                  WHERE a.user_id=s.user_id AND a.knowledge_point_id=s.knowledge_point_id AND a.is_correct=0) AS wrong_count
         FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
         ORDER BY CASE WHEN s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now') THEN 0 ELSE 1 END,
                  s.next_review_at ASC, s.last_studied_at DESC
         LIMIT 50",
        [$uid]);

    $now = time();
    $items = [];
    foreach ($rows as $row) {
        $metrics = knowledgeLearningMetrics($db, $uid, (int)$row['knowledge_point_id']);
        $next = $row['next_review_at'] ?? null;
        $due = false;
        if ($next !== null && $next !== '') {
            $ts = strtotime($next . ' UTC');
            $due = $ts !== false && $ts <= $now;
        }
        $items[] = [
            'knowledge_id' => (int)$row['knowledge_point_id'],
            'id' => (int)$row['knowledge_point_id'],
            'title' => (string)$row['title'],
            'subject' => (string)$row['subject'],
            'education_level' => (string)$row['education_level'],
            'grade' => (string)$row['grade'],
            'textbook_version' => (string)$row['textbook_version'],
            'chapter' => (string)$row['chapter'],
            'status' => $metrics['mastered'] ? 'mastered' : (string)$row['status'],
            'mastery' => $metrics['mastery'],
            'review_stage' => (int)$row['review_stage'],
            'next_review_at' => $next,
            'last_studied_at' => $row['last_studied_at'],
            'last_reviewed_at' => $row['last_reviewed_at'],
            'review_due' => $due,
            'wrong_count' => (int)($row['wrong_count'] ?? 0),
        ];
    }

    jsonOut(true, '', ['items' => $items, 'total' => count($items)]);
}

function knowledgeActionMarkStudied($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    if ($knowledgeId <= 0) jsonOut(false, '参数错误');
    knowledgePublishedPoint($db, $knowledgeId, true);
    $state = knowledgeUpsertLearningState($db, $uid, $knowledgeId, true);
    jsonOut(true, '已标记学习', ['learning_state' => $state]);
}

function knowledgeActionReviewComplete($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    if ($knowledgeId <= 0) jsonOut(false, '参数错误');
    knowledgePublishedPoint($db, $knowledgeId, true);

    $row = dbFetchOne($db,
        "SELECT review_stage FROM knowledge_learning_state WHERE user_id=? AND knowledge_point_id=?",
        [$uid, $knowledgeId]);
    if (!$row) {
        knowledgeUpsertLearningState($db, $uid, $knowledgeId, true);
        $row = dbFetchOne($db,
            "SELECT review_stage FROM knowledge_learning_state WHERE user_id=? AND knowledge_point_id=?",
            [$uid, $knowledgeId]);
    }
    $nextStage = min(4, (int)($row['review_stage'] ?? 0) + 1);
    $days = knowledgeReviewIntervalDays($nextStage);
    $nextReview = gmdate('Y-m-d H:i:s', time() + $days * 86400);
    $metrics = knowledgeLearningMetrics($db, $uid, $knowledgeId);
    $status = $metrics['mastered'] ? 'mastered' : 'learning';
    dbQuery($db,
        "UPDATE knowledge_learning_state
         SET status=?, mastery=?, review_stage=?, next_review_at=?, last_reviewed_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP
         WHERE user_id=? AND knowledge_point_id=?",
        [$status, $metrics['mastery'], $nextStage, $nextReview, $uid, $knowledgeId]);

    jsonOut(true, '复习完成', [
        'learning_state' => knowledgeLearningStatePayload($db, $uid, $knowledgeId),
        'next_review_days' => $days,
    ]);
}

function knowledgeUserBookmarks($db, int $uid, int $knowledgeId = 0): array {
    $where = 'b.user_id=?';
    $params = [$uid];
    if ($knowledgeId > 0) {
        $where .= ' AND b.knowledge_point_id=?';
        $params[] = $knowledgeId;
    }
    $rows = dbFetchAll($db,
        "SELECT b.id, b.knowledge_point_id, b.created_at,
                kp.title, kp.subject, kp.education_level, kp.grade,
                kp.textbook_version, kp.chapter
         FROM knowledge_bookmarks b
         JOIN knowledge_points kp ON kp.id=b.knowledge_point_id
         WHERE $where AND kp.status='published'
         ORDER BY b.created_at DESC",
        $params);
    $items = [];
    foreach ($rows as $row) {
        $row['knowledge_point_id'] = (int)$row['knowledge_point_id'];
        $row['id'] = (int)$row['id'];
        $row['level_label'] = knowledgeLevelLabel((string)$row['education_level']);
        $items[] = $row;
    }
    return $items;
}

function knowledgeUserNotes($db, int $uid, int $knowledgeId = 0): array {
    $where = 'n.user_id=?';
    $params = [$uid];
    if ($knowledgeId > 0) {
        $where .= ' AND n.knowledge_point_id=?';
        $params[] = $knowledgeId;
    }
    $rows = dbFetchAll($db,
        "SELECT n.id, n.knowledge_point_id, n.note_type, n.quote, n.content, n.color,
                n.created_at, n.updated_at,
                kp.title, kp.subject, kp.education_level, kp.grade,
                kp.textbook_version, kp.chapter
         FROM knowledge_notes n
         JOIN knowledge_points kp ON kp.id=n.knowledge_point_id
         WHERE $where AND kp.status='published'
         ORDER BY n.updated_at DESC, n.id DESC
         LIMIT 200",
        $params);
    $items = [];
    foreach ($rows as $row) {
        $row['id'] = (int)$row['id'];
        $row['knowledge_point_id'] = (int)$row['knowledge_point_id'];
        $row['level_label'] = knowledgeLevelLabel((string)$row['education_level']);
        $items[] = $row;
    }
    return $items;
}

function knowledgeActionBookmarkToggle($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    if ($knowledgeId <= 0) jsonOut(false, '参数错误');
    knowledgePublishedPoint($db, $knowledgeId, true);
    $exists = dbFetchOne($db,
        "SELECT id FROM knowledge_bookmarks WHERE user_id=? AND knowledge_point_id=?",
        [$uid, $knowledgeId]);
    if ($exists) {
        dbQuery($db, "DELETE FROM knowledge_bookmarks WHERE user_id=? AND knowledge_point_id=?", [$uid, $knowledgeId]);
        jsonOut(true, '已取消收藏', ['bookmarked' => false]);
    }
    dbQuery($db,
        "INSERT INTO knowledge_bookmarks(user_id, knowledge_point_id, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
        [$uid, $knowledgeId]);
    jsonOut(true, '已收藏', ['bookmarked' => true]);
}

function knowledgeActionBookmarkList($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $items = knowledgeUserBookmarks($db, (int)getUid());
    jsonOut(true, '', ['items' => $items, 'total' => count($items)]);
}

function knowledgeActionNoteList($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $knowledgeId = (int)($_POST['knowledge_id'] ?? $_GET['knowledge_id'] ?? 0);
    $items = knowledgeUserNotes($db, (int)getUid(), $knowledgeId);
    jsonOut(true, '', ['items' => $items, 'total' => count($items)]);
}

function knowledgeActionNoteSave($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    if ($knowledgeId <= 0) jsonOut(false, '参数错误');
    knowledgePublishedPoint($db, $knowledgeId, true);
    $type = strtolower(trim((string)($_POST['note_type'] ?? 'note')));
    if (!in_array($type, ['note', 'highlight'], true)) jsonOut(false, '笔记类型无效');
    $quote = knowledgePlainText($_POST['quote'] ?? '', 1000, '划线内容');
    $content = knowledgePlainText($_POST['content'] ?? '', 2000, '笔记内容');
    if ($type === 'highlight' && $quote === '') jsonOut(false, '请先选择要划线的文字');
    if ($type === 'note' && $quote === '' && $content === '') jsonOut(false, '请填写笔记或选择原文');
    $color = strtolower(trim((string)($_POST['color'] ?? 'yellow')));
    if (!in_array($color, ['yellow', 'green', 'blue'], true)) $color = 'yellow';
    dbQuery($db,
        "INSERT INTO knowledge_notes(user_id, knowledge_point_id, note_type, quote, content, color, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
        [$uid, $knowledgeId, $type, $quote, $content, $color]);
    $id = (int)$db->lastInsertRowID();
    $row = dbFetchOne($db,
        "SELECT id, knowledge_point_id, note_type, quote, content, color, created_at, updated_at
         FROM knowledge_notes WHERE id=? AND user_id=?",
        [$id, $uid]);
    jsonOut(true, $type === 'highlight' ? '已保存划线' : '笔记已保存', ['note' => $row]);
}

function knowledgeActionNoteDelete($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $id = (int)($_POST['id'] ?? 0);
    if ($id <= 0) jsonOut(false, '参数错误');
    $row = dbFetchOne($db, "SELECT id FROM knowledge_notes WHERE id=? AND user_id=?", [$id, $uid]);
    if (!$row) jsonOut(false, '笔记不存在');
    dbQuery($db, "DELETE FROM knowledge_notes WHERE id=? AND user_id=?", [$id, $uid]);
    jsonOut(true, '已删除');
}

function knowledgeExportMarkdownEscape(string $text): string {
    return str_replace(["\r\n", "\r"], "\n", trim($text));
}

function knowledgeActionExportNotes($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $bookmarks = knowledgeUserBookmarks($db, $uid);
    $notes = knowledgeUserNotes($db, $uid);
    $lines = ['# 我的知识点笔记', '', '> StudyScape 知识点学习 · 导出时间 ' . gmdate('Y-m-d H:i') . ' UTC', ''];
    $lines[] = '## 收藏的知识点';
    $lines[] = '';
    if (!$bookmarks) {
        $lines[] = '暂无收藏。';
    } else {
        foreach ($bookmarks as $item) {
            $lines[] = '- ' . $item['title'] . '（' . $item['subject'] . ' · ' . $item['level_label'] . '）';
        }
    }
    $lines[] = '';
    $lines[] = '## 笔记与划线';
    $lines[] = '';
    if (!$notes) {
        $lines[] = '暂无笔记。';
    } else {
        $grouped = [];
        foreach ($notes as $note) {
            $grouped[$note['knowledge_point_id']]['title'] = $note['title'];
            $grouped[$note['knowledge_point_id']]['subject'] = $note['subject'];
            $grouped[$note['knowledge_point_id']]['items'][] = $note;
        }
        foreach ($grouped as $group) {
            $lines[] = '### ' . $group['title'] . '（' . $group['subject'] . '）';
            $lines[] = '';
            foreach ($group['items'] as $note) {
                if (($note['quote'] ?? '') !== '') $lines[] = '> ' . knowledgeExportMarkdownEscape((string)$note['quote']);
                if (($note['content'] ?? '') !== '') $lines[] = knowledgeExportMarkdownEscape((string)$note['content']);
                $lines[] = '';
            }
        }
    }
    jsonOut(true, '', [
        'markdown' => implode("\n", $lines),
        'filename' => 'StudyScape-notes-' . gmdate('Ymd') . '.md',
    ]);
}

function knowledgeActionExportPoint($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    if ($knowledgeId <= 0) jsonOut(false, '参数错误');
    $row = knowledgePublishedPoint($db, $knowledgeId, true);
    $knowledge = knowledgeDecodeRow($row);
    $notes = knowledgeUserNotes($db, $uid, $knowledgeId);
    $bookmarks = knowledgeUserBookmarks($db, $uid, $knowledgeId);
    $lines = [
        '# ' . $knowledge['title'],
        '',
        '- 学科：' . $knowledge['subject'],
        '- 学段：' . $knowledge['level_label'],
        '- 年级：' . ($knowledge['grade_label'] ?: '-'),
        '- 教材/章节：' . trim($knowledge['textbook_version'] . ' ' . $knowledge['chapter']),
        '',
        '## 摘要',
        '',
        $knowledge['summary'] ?: '（暂无摘要）',
        '',
    ];
    if (!empty($knowledge['content_html'])) {
        $plain = html_entity_decode(strip_tags((string)$knowledge['content_html']), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $plain = trim(preg_replace("/\n{3,}/", "\n\n", $plain) ?? $plain);
        $lines[] = '## 知识点讲解';
        $lines[] = '';
        $lines[] = $plain ?: '（暂无正文）';
        $lines[] = '';
    }
    foreach ([['key_points', '考点'], ['difficulties', '难点'], ['common_mistakes', '易错点']] as [$field, $label]) {
        if (empty($knowledge[$field])) continue;
        $lines[] = '## ' . $label;
        $lines[] = '';
        foreach ($knowledge[$field] as $item) $lines[] = '- ' . $item;
        $lines[] = '';
    }
    $lines[] = '## 我的笔记与划线';
    $lines[] = '';
    if (!$notes) {
        $lines[] = '暂无笔记。';
    } else {
        foreach ($notes as $note) {
            if (($note['quote'] ?? '') !== '') $lines[] = '> ' . knowledgeExportMarkdownEscape((string)$note['quote']);
            if (($note['content'] ?? '') !== '') $lines[] = knowledgeExportMarkdownEscape((string)$note['content']);
            $lines[] = '';
        }
    }
    if ($bookmarks) {
        $lines[] = '---';
        $lines[] = '';
        $lines[] = '已收藏此知识点。';
    }
    jsonOut(true, '', [
        'markdown' => implode("\n", $lines),
        'filename' => 'StudyScape-' . preg_replace('/[^\p{L}\p{N}_-]+/u', '-', $knowledge['title']) . '.md',
    ]);
}

function knowledgeActionExplanationList($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? $_GET['knowledge_id'] ?? 0);
    knowledgePublishedPoint($db, $knowledgeId, true);
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));

    $totalRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_explanations WHERE knowledge_point_id=? AND status='approved'",
        [$knowledgeId]);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;

    $rows = dbFetchAll($db,
        "SELECT e.id, e.user_id, e.media_type, e.media_url, e.content, e.created_at, e.updated_at,
                COALESCE(NULLIF(u.nickname, ''), u.username, '匿名同学') AS author_name
         FROM knowledge_explanations e
         LEFT JOIN users u ON u.id=e.user_id
         WHERE e.knowledge_point_id=? AND e.status='approved'
         ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?",
        [$knowledgeId, $pageSize, $offset]);

    $items = [];
    foreach ($rows as $row) {
        $row['id'] = (int)$row['id'];
        $row['is_mine'] = (int)$row['user_id'] === $uid;
        unset($row['user_id']);
        $items[] = $row;
    }

    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

function knowledgeActionExplanationSubmit($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $knowledgeId = (int)($_POST['knowledge_id'] ?? 0);
    $knowledge = knowledgePublishedPoint($db, $knowledgeId, true);

    $mediaType = strtolower(trim((string)($_POST['media_type'] ?? 'text')));
    if (!isset(knowledgeExplanationTypes()[$mediaType])) jsonOut(false, '讲解类型无效');
    $contentRaw = (string)($_POST['content'] ?? '');
    if (mb_strlen($contentRaw, 'UTF-8') > 20000) jsonOut(false, '讲解内容过长');
    $content = sanitizeHtmlContent($contentRaw);
    if (mb_strlen($content, 'UTF-8') > 8000) jsonOut(false, '讲解内容不能超过 8000 个字符');
    $url = knowledgeMediaUrl($_POST['media_url'] ?? '', $mediaType !== 'text');

    if ($mediaType === 'text') {
        if ($content === '') jsonOut(false, '请输入文字讲解');
        $url = '';
    }

    if (!siteRateAllowed('knowledge_explanation_' . $uid, 10, 3600)) {
        jsonOut(false, '提交过于频繁，请稍后再试');
    }
    $pendingRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_explanations WHERE user_id=? AND status='pending'", [$uid]);
    if ((int)($pendingRow['c'] ?? 0) >= 5) {
        jsonOut(false, '你有较多讲解正在等待审核，请等待审核后再提交');
    }

    dbQuery($db,
        "INSERT INTO knowledge_explanations(knowledge_point_id, user_id, content, media_type, media_url, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
        [$knowledgeId, $uid, $content, $mediaType, $url]);
    $explanationId = (int)$db->lastInsertRowID();

    try {
        $author = (string)($_SESSION['username'] ?? '学生');
        notifyRoots('knowledge_explanation', '真人讲解待审核',
            sprintf('用户 %s 提交了《%s》的真人讲解，请及时审核。', $author, (string)$knowledge['title']),
            $explanationId);
    } catch (Throwable $e) {
        error_log('knowledge explanation notify failed: ' . $e->getMessage());
    }

    jsonOut(true, '已提交，等待管理员审核', ['id' => $explanationId, 'status' => 'pending']);
}

function knowledgeActionMyExplanations($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 10)));

    $totalRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_explanations e
         JOIN knowledge_points kp ON kp.id=e.knowledge_point_id
         WHERE e.user_id=? AND kp.status='published'", [$uid]);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;

    $rows = dbFetchAll($db,
        "SELECT e.id, e.knowledge_point_id, e.media_type, e.media_url, e.content, e.status,
                e.review_note, e.reviewed_at, e.created_at, kp.title AS knowledge_title, kp.subject
         FROM knowledge_explanations e
         JOIN knowledge_points kp ON kp.id=e.knowledge_point_id
         WHERE e.user_id=? AND kp.status='published'
         ORDER BY e.id DESC LIMIT ? OFFSET ?",
        [$uid, $pageSize, $offset]);

    $items = [];
    foreach ($rows as $row) {
        $row['id'] = (int)$row['id'];
        $row['knowledge_point_id'] = (int)$row['knowledge_point_id'];
        $items[] = $row;
    }

    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

// ===================== 管理端 action =====================

function adminKnowledgeActionList($db): void {
    requireContentPermission('knowledge_manage');

    $subjectRaw = $_POST['subject'] ?? $_GET['subject'] ?? '';
    $subject = trim((string)$subjectRaw) !== '' ? knowledgeSubjectValue($subjectRaw, false) : '';
    $levelRaw = $_POST['education_level'] ?? $_GET['education_level'] ?? '';
    $level = trim((string)$levelRaw) !== '' ? validateEducationLevel($levelRaw, '') : '';
    $status = strtolower(trim((string)($_POST['status'] ?? $_GET['status'] ?? '')));
    if ($status !== '' && !in_array($status, ['draft', 'published'], true)) jsonOut(false, '状态无效');
    $keyword = knowledgePlainText($_POST['keyword'] ?? $_GET['keyword'] ?? '', 60, '关键词');
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 10)));

    $where = [];
    $params = [];
    if ($subject !== '') { $where[] = 'kp.subject=?'; $params[] = $subject; }
    if ($level !== '') { $where[] = 'kp.education_level=?'; $params[] = $level; }
    if ($status !== '') { $where[] = 'kp.status=?'; $params[] = $status; }
    if ($keyword !== '') {
        $where[] = '(kp.title LIKE ? OR kp.summary LIKE ? OR kp.chapter LIKE ?)';
        $like = '%' . $keyword . '%';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }
    $whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

    $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM knowledge_points kp $whereSql", $params);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;

    $rows = dbFetchAll($db,
        "SELECT kp.id, kp.subject, kp.education_level, kp.grade, kp.textbook_version, kp.chapter,
                kp.title, kp.summary, kp.key_points, kp.sort_order, kp.status,
                kp.created_at, kp.updated_at, kp.published_at,
                COALESCE(NULLIF(u.nickname, ''), u.username, '') AS creator_name,
                (SELECT COUNT(*) FROM knowledge_question_links l WHERE l.knowledge_point_id=kp.id) AS question_count,
                (SELECT COUNT(*) FROM knowledge_materials m WHERE m.knowledge_point_id=kp.id) AS material_count
         FROM knowledge_points kp
         LEFT JOIN users u ON u.id=kp.created_by
         $whereSql
         ORDER BY kp.sort_order ASC, kp.id DESC LIMIT ? OFFSET ?",
        array_merge($params, [$pageSize, $offset]));

    $items = [];
    foreach ($rows as $row) $items[] = knowledgeDecodeRow($row);

    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

function adminKnowledgeActionGet($db): void {
    requireContentPermission('knowledge_manage');
    $id = (int)($_POST['id'] ?? $_GET['id'] ?? 0);
    $row = knowledgePublishedPoint($db, $id, false);
    $knowledge = knowledgeDecodeRow($row);
    $materials = knowledgeMaterials($db, $id);

    $questionIds = [];
    $linked = [];
    if (_findTableSchema($db, 'questions')) {
        $rows = dbFetchAll($db,
            "SELECT l.question_id, l.sort_order, q.subject, q.education_level, q.question_type, q.content
             FROM knowledge_question_links l
             LEFT JOIN questions q ON q.id=l.question_id
             WHERE l.knowledge_point_id=? ORDER BY l.sort_order ASC, l.id ASC",
            [$id]);
        foreach ($rows as $link) {
            $qid = (int)$link['question_id'];
            $questionIds[] = $qid;
            $linked[] = [
                'id' => $qid,
                'subject' => $link['subject'] ?? '',
                'education_level' => $link['education_level'] ?? '',
                'question_type' => $link['question_type'] ?? '',
                'content' => $link['content'] ?? '',
            ];
        }
    }

    jsonOut(true, '', [
        'knowledge' => $knowledge,
        'materials' => $materials,
        'question_ids' => $questionIds,
        'linked_questions' => $linked,
    ]);
}

function adminKnowledgeActionBatchImport($db): void {
    requireContentPermission('knowledge_manage');
    $uid = (int)getUid();
    $payload = (string)($_POST['payload'] ?? '');
    if (trim($payload) === '') jsonOut(false, '请粘贴 CSV 或 JSON 内容');
    if (mb_strlen($payload, 'UTF-8') > 500000) jsonOut(false, '导入内容过长');
    $status = strtolower(trim((string)($_POST['status'] ?? 'draft')));
    if (!in_array($status, ['draft', 'published'], true)) jsonOut(false, '导入状态无效');

    $rows = [];
    try {
        $rows = knowledgeBatchParseRows($payload);
    } catch (Throwable $e) {
        jsonOut(false, $e->getMessage() ?: '导入内容格式不正确');
    }
    if (!$rows) jsonOut(false, '没有解析到可导入的知识点');
    if (count($rows) > 200) jsonOut(false, '单次最多导入 200 个知识点');

    $imported = 0;
    $errors = [];
    try {
        $db->exec('BEGIN IMMEDIATE');
        foreach ($rows as $index => $rawRow) {
            try {
                $row = knowledgeBatchNormalizeRow($rawRow);
                $publishedAt = $status === 'published' ? gmdate('Y-m-d H:i:s') : null;
                dbQuery($db,
                    "INSERT INTO knowledge_points
                        (subject, education_level, grade, textbook_version, chapter, title, summary,
                         content_html, key_points, difficulties, common_mistakes, sort_order, status,
                         created_by, updated_by, published_at, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                    [$row['subject'], $row['education_level'], $row['grade'], $row['textbook_version'],
                     $row['chapter'], $row['title'], $row['summary'], $row['content_html'],
                     $row['key_points'], $row['difficulties'], $row['common_mistakes'],
                     $row['sort_order'], $status, $uid, $uid, $publishedAt]);
                $imported++;
            } catch (Throwable $e) {
                $errors[] = ['row' => $index + 1, 'message' => $e->getMessage()];
            }
        }
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        error_log('knowledge batch import failed: ' . $e->getMessage());
        jsonOut(false, '批量导入失败，请稍后重试');
    }

    try { log_admin_action('knowledge_batch_import', 0); } catch (Throwable $ignored) {}
    jsonOut(true, "导入完成：成功 {$imported} 条", [
        'imported' => $imported,
        'failed' => count($errors),
        'errors' => array_slice($errors, 0, 20),
    ]);
}

function adminKnowledgeActionBatchPublish($db): void {
    requireContentPermission('knowledge_manage');
    $ids = knowledgeBatchIntIds($_POST['ids'] ?? [], 200);
    if (!$ids) jsonOut(false, '请选择要发布的知识点');
    $in = implode(',', array_fill(0, count($ids), '?'));
    $before = dbFetchOne($db, "SELECT COUNT(*) AS c FROM knowledge_points WHERE id IN ($in) AND status='draft'", $ids);
    dbQuery($db,
        "UPDATE knowledge_points SET status='published', published_at=COALESCE(published_at, CURRENT_TIMESTAMP), updated_at=CURRENT_TIMESTAMP
         WHERE id IN ($in) AND status='draft'",
        $ids);
    $count = (int)($before['c'] ?? 0);
    try { log_admin_action('knowledge_batch_publish', 0); } catch (Throwable $ignored) {}
    jsonOut(true, "已发布 {$count} 个知识点", ['published' => $count]);
}

function adminKnowledgeActionBatchLink($db): void {
    requireContentPermission('knowledge_manage');
    $knowledgeIds = knowledgeBatchIntIds($_POST['knowledge_ids'] ?? [], 30);
    $questionIds = knowledgeBatchIntIds($_POST['question_ids'] ?? [], 100);
    if (!$knowledgeIds || !$questionIds) jsonOut(false, '请选择知识点和题目');
    if (!_findTableSchema($db, 'questions')) jsonOut(false, '题库暂不可用');

    $kpIn = implode(',', array_fill(0, count($knowledgeIds), '?'));
    $kps = dbFetchAll($db, "SELECT id, subject FROM knowledge_points WHERE id IN ($kpIn)", $knowledgeIds);
    if (count($kps) !== count($knowledgeIds)) jsonOut(false, '部分知识点不存在');
    $qIn = implode(',', array_fill(0, count($questionIds), '?'));
    $questions = dbFetchAll($db, "SELECT id, subject FROM questions WHERE id IN ($qIn)", $questionIds);
    if (count($questions) !== count($questionIds)) jsonOut(false, '部分题目不存在');

    $questionSubjects = [];
    foreach ($questions as $question) {
        $questionSubjects[(int)$question['id']] = knowledgeSubjectValue($question['subject'] ?? '', false);
    }

    $linked = 0;
    try {
        $db->exec('BEGIN IMMEDIATE');
        foreach ($kps as $kp) {
            $kpId = (int)$kp['id'];
            $kpSubject = knowledgeSubjectValue($kp['subject'] ?? '', false);
            $sort = (int)(dbFetchOne($db, "SELECT COALESCE(MAX(sort_order),0) AS m FROM knowledge_question_links WHERE knowledge_point_id=?", [$kpId])['m'] ?? 0);
            foreach ($questionIds as $questionId) {
                if (($questionSubjects[$questionId] ?? '') !== $kpSubject) {
                    throw new RuntimeException('知识点「' . $kp['id'] . '」与题目 ' . $questionId . ' 学科不一致');
                }
                $exists = dbFetchOne($db,
                    "SELECT id FROM knowledge_question_links WHERE knowledge_point_id=? AND question_id=?",
                    [$kpId, $questionId]);
                if ($exists) continue;
                $sort++;
                dbQuery($db,
                    "INSERT INTO knowledge_question_links(knowledge_point_id, question_id, sort_order, created_at)
                     VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
                    [$kpId, $questionId, $sort]);
                $linked++;
            }
        }
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        jsonOut(false, $e->getMessage() ?: '批量关联失败');
    }

    try { log_admin_action('knowledge_batch_link', 0); } catch (Throwable $ignored) {}
    jsonOut(true, "已新增 {$linked} 条题目关联", ['linked' => $linked]);
}

function adminKnowledgeActionCoverage($db): void {
    requireContentPermission('knowledge_manage');
    $rows = dbFetchAll($db,
        "SELECT subject, education_level, status, COUNT(*) AS count,
                SUM((SELECT COUNT(*) FROM knowledge_question_links l WHERE l.knowledge_point_id=kp.id)) AS question_count
         FROM knowledge_points kp
         GROUP BY subject, education_level, status
         ORDER BY subject, education_level, status");
    $items = [];
    foreach ($rows as $row) {
        $items[] = [
            'subject' => (string)$row['subject'],
            'education_level' => (string)$row['education_level'],
            'level_label' => knowledgeLevelLabel((string)$row['education_level']),
            'status' => (string)$row['status'],
            'count' => (int)$row['count'],
            'question_count' => (int)($row['question_count'] ?? 0),
        ];
    }
    jsonOut(true, '', ['items' => $items]);
}

function knowledgeBatchParseRows(string $payload): array {
    $payload = preg_replace('/^\xEF\xBB\xBF/', '', trim($payload)) ?? '';
    if ($payload === '') return [];
    $first = $payload[0];
    if ($first === '[' || $first === '{') {
        $decoded = json_decode($payload, true);
        if (!is_array($decoded)) throw new InvalidArgumentException('JSON 格式不正确');
        if (isset($decoded['items']) && is_array($decoded['items'])) $decoded = $decoded['items'];
        if (!array_is_list($decoded)) $decoded = [$decoded];
        return array_values(array_filter($decoded, 'is_array'));
    }
    $lines = preg_split('/\r\n|\r|\n/', $payload) ?: [];
    $header = null;
    $rows = [];
    foreach ($lines as $line) {
        if (trim($line) === '') continue;
        $cells = str_getcsv($line);
        if ($header === null) {
            $header = array_map(fn($v) => strtolower(trim((string)$v)), $cells);
            continue;
        }
        $row = [];
        foreach ($header as $i => $key) {
            $row[$key] = $cells[$i] ?? '';
        }
        $rows[] = $row;
    }
    return $rows;
}

function knowledgeBatchNormalizeRow(array $raw): array {
    $text = fn($key, $max, $label, $required = false) => knowledgeBatchTextValue($raw[$key] ?? '', $max, $label, $required);
    $subjectRaw = trim((string)($raw['subject'] ?? ''));
    $subjectAlias = ['math' => '数学', 'mathematics' => '数学', 'chemistry' => '化学', 'physics' => '物理', 'biology' => '生物'];
    $subject = $subjectAlias[strtolower($subjectRaw)] ?? $subjectRaw;
    if (!isset(knowledgeSubjectOptions()[$subject])) throw new InvalidArgumentException('学科无效');
    $levelRaw = strtolower(trim((string)($raw['education_level'] ?? '')));
    $level = ['初中' => 'junior', '高中' => 'senior'][$levelRaw] ?? $levelRaw;
    if (!in_array($level, ['junior', 'senior'], true)) throw new InvalidArgumentException('学段无效');
    $grade = strtolower(trim((string)($raw['grade'] ?? '')));
    if ($grade !== '') {
        $options = knowledgeGradeOptions();
        if (!isset($options[$grade])) throw new InvalidArgumentException('年级无效');
        if ($options[$grade]['level'] !== $level) throw new InvalidArgumentException('年级与学段不匹配');
    }
    $contentRaw = (string)($raw['content_html'] ?? $raw['content'] ?? '');
    if (mb_strlen($contentRaw, 'UTF-8') > 200000) throw new InvalidArgumentException('详细讲解内容过长');
    $contentHtml = sanitizeHtmlContent($contentRaw);
    if (mb_strlen($contentHtml, 'UTF-8') > 100000) throw new InvalidArgumentException('详细讲解内容过长');
    $list = function ($key) use ($raw) {
        $value = $raw[$key] ?? '';
        if (is_array($value)) return $value;
        $text = trim((string)$value);
        if ($text === '') return [];
        $decoded = json_decode($text, true);
        if (is_array($decoded)) return $decoded;
        return preg_split('/[|\r\n]+/', $text) ?: [];
    };
    return [
        'subject' => $subject,
        'education_level' => $level,
        'grade' => $grade,
        'textbook_version' => $text('textbook_version', 60, '教材版本'),
        'chapter' => $text('chapter', 80, '章节'),
        'title' => $text('title', 120, '知识点标题', true),
        'summary' => $text('summary', 500, '摘要'),
        'content_html' => $contentHtml,
        'key_points' => knowledgeListField($list('key_points'), '考点'),
        'difficulties' => knowledgeListField($list('difficulties'), '难点'),
        'common_mistakes' => knowledgeListField($list('common_mistakes'), '易错点'),
        'sort_order' => (int)($raw['sort_order'] ?? 0),
    ];
}

function knowledgeBatchTextValue($raw, int $max, string $label, bool $required = false): string {
    $value = trim(strip_tags((string)$raw));
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
    if ($value === '' && $required) throw new InvalidArgumentException($label . '不能为空');
    if (mb_strlen($value, 'UTF-8') > $max) throw new InvalidArgumentException($label . '过长');
    return $value;
}

function knowledgeBatchIntIds($raw, int $limit): array {
    if (is_string($raw)) {
        $decoded = json_decode($raw, true);
        $raw = is_array($decoded) ? $decoded : preg_split('/[\s,，]+/', $raw);
    }
    if (!is_array($raw)) return [];
    $ids = [];
    foreach ($raw as $value) {
        $id = (int)$value;
        if ($id > 0) $ids[$id] = $id;
    }
    return array_slice(array_values($ids), 0, $limit);
}

function adminKnowledgeActionSave($db): void {
    requireContentPermission('knowledge_manage');
    $uid = (int)getUid();
    $id = (int)($_POST['id'] ?? 0);

    $subject = knowledgeSubjectValue($_POST['subject'] ?? '', true);
    $levelRaw = trim((string)($_POST['education_level'] ?? ''));
    if ($levelRaw === '') jsonOut(false, '请选择学段');
    $level = validateEducationLevel($levelRaw, '');
    $grade = knowledgeGradeValue($_POST['grade'] ?? '', $level);
    $textbook = knowledgePlainText($_POST['textbook_version'] ?? '', 60, '教材版本');
    $chapter = knowledgePlainText($_POST['chapter'] ?? '', 80, '章节');
    $title = knowledgePlainText($_POST['title'] ?? '', 120, '知识点标题', true);
    $summary = knowledgePlainText($_POST['summary'] ?? '', 500, '摘要');
    $contentRaw = (string)($_POST['content_html'] ?? '');
    if (mb_strlen($contentRaw, 'UTF-8') > 200000) jsonOut(false, '详细讲解内容过长');
    $contentHtml = sanitizeHtmlContent($contentRaw);
    if (mb_strlen($contentHtml, 'UTF-8') > 100000) jsonOut(false, '详细讲解内容过长');
    $keyPoints = knowledgeListField($_POST['key_points'] ?? '', '考点');
    $difficulties = knowledgeListField($_POST['difficulties'] ?? '', '难点');
    $commonMistakes = knowledgeListField($_POST['common_mistakes'] ?? '', '易错点');
    $sortOrder = (int)($_POST['sort_order'] ?? 0);
    if ($sortOrder < -99999) $sortOrder = -99999;
    if ($sortOrder > 99999) $sortOrder = 99999;
    $status = strtolower(trim((string)($_POST['status'] ?? 'draft')));
    if (!in_array($status, ['draft', 'published'], true)) jsonOut(false, '状态无效');

    $materials = knowledgeNormalizeMaterials($_POST['materials'] ?? []);
    $questionIds = knowledgeNormalizeQuestionIds($_POST['question_ids'] ?? []);

    // 关联题目必须真实存在，且与知识点同学科（不复制题目数据）
    if ($questionIds) {
        if (!_findTableSchema($db, 'questions')) jsonOut(false, '题库暂不可用，无法关联题目');
        $in = implode(',', array_fill(0, count($questionIds), '?'));
        $qRows = dbFetchAll($db, "SELECT id, subject FROM questions WHERE id IN ($in)", $questionIds);
        if (count($qRows) !== count($questionIds)) jsonOut(false, '部分关联题目不存在');
        foreach ($qRows as $qRow) {
            $qSubject = knowledgeSubjectValue($qRow['subject'] ?? '', false);
            if ($qSubject !== $subject) jsonOut(false, '只能关联与知识点同学科的题目');
        }
    }

    if ($id > 0) {
        $existing = dbFetchOne($db, "SELECT id FROM knowledge_points WHERE id=?", [$id]);
        if (!$existing) jsonOut(false, '知识点不存在');
    }

    try {
        $db->exec('BEGIN IMMEDIATE');
        if ($id > 0) {
            dbQuery($db,
                "UPDATE knowledge_points SET
                    subject=?, education_level=?, grade=?, textbook_version=?, chapter=?,
                    title=?, summary=?, content_html=?, key_points=?, difficulties=?, common_mistakes=?,
                    sort_order=?, status=?, updated_by=?, updated_at=CURRENT_TIMESTAMP
                 WHERE id=?",
                [$subject, $level, $grade, $textbook, $chapter, $title, $summary, $contentHtml,
                 $keyPoints, $difficulties, $commonMistakes, $sortOrder, $status, $uid, $id]);
            if ($status === 'published') {
                dbQuery($db,
                    "UPDATE knowledge_points SET published_at=COALESCE(published_at, CURRENT_TIMESTAMP) WHERE id=?",
                    [$id]);
            }
        } else {
            $publishedAt = $status === 'published' ? gmdate('Y-m-d H:i:s') : null;
            dbQuery($db,
                "INSERT INTO knowledge_points
                    (subject, education_level, grade, textbook_version, chapter, title, summary,
                     content_html, key_points, difficulties, common_mistakes, sort_order, status,
                     created_by, updated_by, published_at, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                [$subject, $level, $grade, $textbook, $chapter, $title, $summary, $contentHtml,
                 $keyPoints, $difficulties, $commonMistakes, $sortOrder, $status, $uid, $uid, $publishedAt]);
            $id = (int)$db->lastInsertRowID();
        }

        // 学习资料：整体替换，保证编辑结果与前端一致
        dbQuery($db, "DELETE FROM knowledge_materials WHERE knowledge_point_id=?", [$id]);
        foreach ($materials as $index => $material) {
            dbQuery($db,
                "INSERT INTO knowledge_materials(knowledge_point_id, material_type, title, content, media_url, sort_order, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                [$id, $material['material_type'], $material['title'], $material['content'],
                 $material['media_url'], $material['sort_order'] ?? ($index + 1)]);
        }

        // 题目关联：整体替换，不复制题目
        dbQuery($db, "DELETE FROM knowledge_question_links WHERE knowledge_point_id=?", [$id]);
        foreach ($questionIds as $index => $questionId) {
            dbQuery($db,
                "INSERT INTO knowledge_question_links(knowledge_point_id, question_id, sort_order, created_at)
                 VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
                [$id, $questionId, $index + 1]);
        }

        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        error_log('knowledge save failed: ' . $e->getMessage());
        jsonOut(false, '保存失败，请稍后重试');
    }

    try { log_admin_action('knowledge_save', $id); } catch (Throwable $ignored) {}
    jsonOut(true, $status === 'published' ? '已保存并发布' : '草稿已保存', [
        'id' => $id,
        'status' => $status,
    ]);
}

function adminKnowledgeActionPublish($db): void {
    requireContentPermission('knowledge_manage');
    $uid = (int)getUid();
    $id = (int)($_POST['id'] ?? 0);
    if ($id <= 0) jsonOut(false, '知识点ID无效');
    $status = strtolower(trim((string)($_POST['status'] ?? 'published')));
    if (!in_array($status, ['draft', 'published'], true)) jsonOut(false, '状态无效');
    $existing = dbFetchOne($db, "SELECT id FROM knowledge_points WHERE id=?", [$id]);
    if (!$existing) jsonOut(false, '知识点不存在');

    if ($status === 'published') {
        dbQuery($db,
            "UPDATE knowledge_points SET status='published', published_at=COALESCE(published_at, CURRENT_TIMESTAMP),
                updated_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            [$uid, $id]);
    } else {
        dbQuery($db,
            "UPDATE knowledge_points SET status='draft', updated_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            [$uid, $id]);
    }

    try { log_admin_action('knowledge_publish_' . $status, $id); } catch (Throwable $ignored) {}
    jsonOut(true, $status === 'published' ? '已发布' : '已转为草稿', ['id' => $id, 'status' => $status]);
}

function adminKnowledgeActionExplanationList($db): void {
    requireContentPermission('knowledge_manage');
    $status = strtolower(trim((string)($_POST['status'] ?? $_GET['status'] ?? 'pending')));
    if (!in_array($status, ['pending', 'approved', 'rejected', 'all'], true)) jsonOut(false, '状态无效');
    $knowledgeId = (int)($_POST['knowledge_id'] ?? $_GET['knowledge_id'] ?? 0);
    $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
    $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 10)));

    $where = [];
    $params = [];
    if ($status !== 'all') { $where[] = 'e.status=?'; $params[] = $status; }
    if ($knowledgeId > 0) { $where[] = 'e.knowledge_point_id=?'; $params[] = $knowledgeId; }
    $whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

    $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM knowledge_explanations e $whereSql", $params);
    $total = (int)($totalRow['c'] ?? 0);
    $offset = ($page - 1) * $pageSize;

    $rows = dbFetchAll($db,
        "SELECT e.id, e.knowledge_point_id, e.user_id, e.media_type, e.media_url, e.content,
                e.status, e.review_note, e.reviewed_by, e.reviewed_at, e.created_at,
                kp.title AS knowledge_title, kp.subject,
                COALESCE(NULLIF(u.nickname, ''), u.username, '未知用户') AS author_name
         FROM knowledge_explanations e
         LEFT JOIN knowledge_points kp ON kp.id=e.knowledge_point_id
         LEFT JOIN users u ON u.id=e.user_id
         $whereSql
         ORDER BY CASE e.status WHEN 'pending' THEN 0 ELSE 1 END, e.created_at ASC, e.id ASC
         LIMIT ? OFFSET ?",
        array_merge($params, [$pageSize, $offset]));

    $items = [];
    foreach ($rows as $row) {
        $row['id'] = (int)$row['id'];
        $row['knowledge_point_id'] = (int)$row['knowledge_point_id'];
        $row['user_id'] = (int)$row['user_id'];
        $items[] = $row;
    }

    knowledgePaginatedOut($items, $total, $page, $pageSize);
}

function adminKnowledgeActionExplanationReview($db): void {
    requireContentPermission('knowledge_manage');
    $uid = (int)getUid();
    $id = (int)($_POST['id'] ?? 0);
    if ($id <= 0) jsonOut(false, '讲解ID无效');
    $decision = strtolower(trim((string)($_POST['decision'] ?? '')));
    if (!in_array($decision, ['approve', 'reject'], true)) jsonOut(false, '审核操作无效');
    $note = knowledgePlainText($_POST['review_note'] ?? '', 500, '审核备注');

    $row = dbFetchOne($db,
        "SELECT e.id, e.user_id, e.status, kp.title AS knowledge_title
         FROM knowledge_explanations e
         LEFT JOIN knowledge_points kp ON kp.id=e.knowledge_point_id
         WHERE e.id=?", [$id]);
    if (!$row) jsonOut(false, '讲解不存在');

    $status = $decision === 'approve' ? 'approved' : 'rejected';
    if ($decision === 'reject' && $note === '') $note = '讲解内容未通过审核，请补充更清晰、完整的讲解后重新提交。';

    dbQuery($db,
        "UPDATE knowledge_explanations SET status=?, review_note=?, reviewed_by=?, reviewed_at=CURRENT_TIMESTAMP,
            updated_at=CURRENT_TIMESTAMP WHERE id=?",
        [$status, $note, $uid, $id]);

    $title = (string)($row['knowledge_title'] ?? '知识点');
    if ($status === 'approved') {
        $body = sprintf('你提交的《%s》真人讲解已通过审核，现已公开展示。', $title);
    } else {
        $body = sprintf('你提交的《%s》真人讲解被退回：%s', $title, $note);
    }
    try {
        notifyUser((int)$row['user_id'], 'knowledge_explanation', '真人讲解审核结果', $body, $id, 'user');
    } catch (Throwable $e) {
        error_log('knowledge explanation review notify failed: ' . $e->getMessage());
    }

    try { log_admin_action('knowledge_explanation_' . $decision, $id); } catch (Throwable $ignored) {}
    jsonOut(true, $status === 'approved' ? '已通过审核' : '已退回', [
        'id' => $id,
        'status' => $status,
    ]);
}

// ===================== 保存辅助 =====================

function knowledgeNormalizeMaterials($raw): array {
    $items = knowledgeDecodeArray($raw);
    if (count($items) > 30) jsonOut(false, '每个知识点最多维护 30 条学习资料');
    $types = knowledgeMaterialTypes();
    $out = [];
    foreach ($items as $index => $item) {
        if (!is_array($item)) continue;
        $type = strtolower(trim((string)($item['material_type'] ?? 'text')));
        if (!isset($types[$type])) jsonOut(false, '第 ' . ($index + 1) . ' 条资料类型无效');

        $title = knowledgePlainText($item['title'] ?? '', 120, '资料标题');
        if ($title === '') $title = $types[$type] . ' ' . ($index + 1);

        $contentRaw = (string)($item['content'] ?? '');
        if (mb_strlen($contentRaw, 'UTF-8') > 40000) jsonOut(false, '资料内容过长');
        $content = sanitizeHtmlContent($contentRaw);
        if (mb_strlen($content, 'UTF-8') > 20000) jsonOut(false, '资料内容不能超过 20000 个字符');

        // 文字资料不使用媒体链接；其他类型才校验 URL（避免切换类型后残留的无效链接阻塞保存）
        $url = '';
        if ($type !== 'text') {
            $url = knowledgeMediaUrl($item['media_url'] ?? '', false);
        }
        if ($type === 'text') {
            if ($content === '') jsonOut(false, '第 ' . ($index + 1) . ' 条文字资料内容不能为空');
            $url = '';
        } elseif ($type === 'reading') {
            if ($content === '' && $url === '') {
                jsonOut(false, '第 ' . ($index + 1) . ' 条补充阅读需要填写内容或链接');
            }
        } else {
            if ($url === '') jsonOut(false, '第 ' . ($index + 1) . ' 条' . $types[$type] . '需要填写媒体链接');
        }

        $sort = (int)($item['sort_order'] ?? ($index + 1));
        if ($sort < -99999) $sort = -99999;
        if ($sort > 99999) $sort = 99999;

        $out[] = [
            'material_type' => $type,
            'title' => $title,
            'content' => $content,
            'media_url' => $url,
            'sort_order' => $sort,
        ];
    }
    return $out;
}

function knowledgeNormalizeQuestionIds($raw): array {
    $items = knowledgeDecodeArray($raw);
    $ids = [];
    foreach ($items as $item) {
        if (!is_scalar($item)) continue;
        $id = (int)$item;
        if ($id > 0) $ids[$id] = $id;
    }
    if (count($ids) > 100) jsonOut(false, '每个知识点最多关联 100 道题目');
    return array_values($ids);
}

// ===================== 知识点 MP4 上传与鉴权播放 =====================

function knowledgeMediaStorageDir(): string {
    return studyscape_root() . '/data/StudyScape/knowledge_media';
}

function knowledgeMediaUrlForToken(string $token): string {
    return '/api.php?action=knowledge_media&token=' . $token;
}

function knowledgeMediaAbort(int $status, string $message = ''): void {
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    echo $message;
    exit;
}

/**
 * 管理员上传知识点视频（purpose=material）或学生上传真人讲解视频（purpose=explanation）。
 * 只接受 MP4，单文件最大 50MB，文件存放在 data/StudyScape/knowledge_media。
 */
function knowledgeMediaFormats(): array {
    return [
        'mp4'  => ['mime' => 'video/mp4', 'kind' => 'video'],
        'm4v'  => ['mime' => 'video/x-m4v', 'kind' => 'video'],
        'mov'  => ['mime' => 'video/quicktime', 'kind' => 'video'],
        'webm' => ['mime' => 'video/webm', 'kind' => 'video'],
        'ogv'  => ['mime' => 'video/ogg', 'kind' => 'video'],
        'mkv'  => ['mime' => 'video/x-matroska', 'kind' => 'video'],
        'avi'  => ['mime' => 'video/x-msvideo', 'kind' => 'video'],
        'flv'  => ['mime' => 'video/x-flv', 'kind' => 'video'],
        'wmv'  => ['mime' => 'video/x-ms-wmv', 'kind' => 'video'],
        'mp3'  => ['mime' => 'audio/mpeg', 'kind' => 'audio'],
        'm4a'  => ['mime' => 'audio/mp4', 'kind' => 'audio'],
        'aac'  => ['mime' => 'audio/aac', 'kind' => 'audio'],
        'wav'  => ['mime' => 'audio/wav', 'kind' => 'audio'],
        'ogg'  => ['mime' => 'audio/ogg', 'kind' => 'audio'],
        'flac' => ['mime' => 'audio/flac', 'kind' => 'audio'],
        'opus' => ['mime' => 'audio/opus', 'kind' => 'audio'],
        'wma'  => ['mime' => 'audio/x-ms-wma', 'kind' => 'audio'],
    ];
}

function knowledgeMediaStoredNameRegex(): string {
    $exts = implode('|', array_keys(knowledgeMediaFormats()));
    return '/^(?:[a-f0-9]{32}\.(' . $exts . ')|[a-f0-9]{32}\/index\.m3u8)$/';
}

function knowledgeMediaIsHls(array $row): bool {
    return str_ends_with((string)$row['stored_name'], '/index.m3u8')
        || str_contains((string)($row['mime_type'] ?? ''), 'mpegurl');
}

function knowledgeMediaVisible($db, array $row, int $uid): bool {
    if (isAdmin() || (int)$row['uploaded_by'] === $uid) return true;
    if ((string)$row['purpose'] === 'course') return courseMediaVisible($db, $row, $uid);
    $mediaUrl = knowledgeMediaUrlForToken((string)$row['access_token']);
    if ((string)$row['purpose'] === 'material') {
        return (bool)dbFetchOne($db,
            "SELECT 1 FROM knowledge_materials m
             JOIN knowledge_points kp ON kp.id=m.knowledge_point_id
             WHERE m.media_url=? AND kp.status='published' LIMIT 1",
            [$mediaUrl]);
    }
    return (bool)dbFetchOne($db,
        "SELECT 1 FROM knowledge_explanations e
         JOIN knowledge_points kp ON kp.id=e.knowledge_point_id
         WHERE e.media_url=? AND e.status='approved' AND kp.status='published' LIMIT 1",
        [$mediaUrl]);
}

function knowledgeMediaTicketSecret(): string {
    $env = trim((string)getenv('MEDIA_TICKET_SECRET'));
    if (strlen($env) >= 32) return $env;
    $dir = studyscape_root() . '/data/StudyScape';
    $path = $dir . '/media_ticket_secret';
    if (is_file($path)) {
        $secret = trim((string)@file_get_contents($path));
        if (strlen($secret) >= 32) return $secret;
    }
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    $secret = bin2hex(random_bytes(32));
    // Windows 下 is_writable() 并不可靠（ACL 可写也可能返回 false），以实际写入结果为准
    if (@file_put_contents($path, $secret, LOCK_EX) === false) {
        $existing = is_file($path) ? trim((string)@file_get_contents($path)) : '';
        if (strlen($existing) >= 32) return $existing;
        knowledgeMediaAbort(500, '媒体凭证密钥保存失败');
    }
    @chmod($path, 0600);
    // 并发首次创建时以落盘内容为准，避免两个进程各用不同密钥导致票据互不认
    $stored = trim((string)@file_get_contents($path));
    return strlen($stored) >= 32 ? $stored : $secret;
}

function knowledgeMediaTicketSign(string $token, int $uid, int $exp): string {
    return hash_hmac('sha256', 'media|' . $token . '|' . $uid . '|' . $exp, knowledgeMediaTicketSecret());
}

function knowledgeActionMediaTicket($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $token = trim((string)($_POST['token'] ?? ''));
    if (!preg_match('/^[a-f0-9]{32}$/', $token)) jsonOut(false, '视频不存在');
    if (!siteRateAllowed('knowledge_media_ticket_' . $uid, 120, 60)) jsonOut(false, '请求过于频繁，请稍后再试');
    $row = dbFetchOne($db,
        "SELECT access_token, stored_name, mime_type, purpose, uploaded_by FROM knowledge_media_files WHERE access_token=?",
        [$token]);
    if (!$row) jsonOut(false, '视频不存在');
    if (!preg_match(knowledgeMediaStoredNameRegex(), (string)$row['stored_name'])) jsonOut(false, '视频不存在');
    if (!knowledgeMediaVisible($db, $row, $uid)) jsonOut(false, '无权访问');
    $exp = time() + 1800;
    $sig = knowledgeMediaTicketSign($token, $uid, $exp);
    $isHls = knowledgeMediaIsHls($row);
    $url = knowledgeMediaUrlForToken($token) . '&exp=' . $exp . '&sig=' . $sig;
    if ($isHls) $url .= '&format=hls';
    jsonOut(true, '', [
        'url' => $url,
        'expires_in' => 1800,
        'media_kind' => strpos((string)$row['mime_type'], 'audio/') === 0 ? 'audio' : 'video',
        'media_format' => $isHls ? 'hls' : 'file',
        'mime_type' => (string)$row['mime_type'],
    ]);
}

function knowledgeActionTranscodeStatus($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $jobId = (int)($_POST['job_id'] ?? $_GET['job_id'] ?? 0);
    if ($jobId <= 0) jsonOut(false, '任务参数无效');
    $job = dbFetchOne($db,
        "SELECT id, user_id, status, kind, output_url, error, created_at, finished_at
         FROM knowledge_transcode_jobs WHERE id=?",
        [$jobId]);
    if (!$job || ((int)$job['user_id'] !== $uid && !isAdmin())) jsonOut(false, '任务不存在');
    jsonOut(true, '', [
        'job_id' => (int)$job['id'],
        'status' => (string)$job['status'],
        'kind' => (string)$job['kind'],
        'url' => (string)($job['output_url'] ?? ''),
        'error' => (string)($job['error'] ?? ''),
        'finished_at' => $job['finished_at'],
    ]);
}

function knowledgeMediaHlsDir(string $token): string {
    return studyscape_root() . '/data/StudyScape/knowledge_hls/' . $token;
}

function knowledgeMediaServeHls(array $row, string $token, int $exp, string $sig): void {
    $dir = knowledgeMediaHlsDir($token);
    $part = strtolower(trim((string)($_GET['part'] ?? '')));
    if ($part === 'key') {
        $path = $dir . '/key.bin';
        if (!is_file($path)) knowledgeMediaAbort(404, '密钥不存在');
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: private, no-store');
        readfile($path);
        exit;
    }
    if ($part === 'seg') {
        $name = basename((string)($_GET['name'] ?? ''));
        if (!preg_match('/^seg_[0-9]+\.ts$/', $name)) knowledgeMediaAbort(404, '分片不存在');
        $path = $dir . '/' . $name;
        if (!is_file($path)) knowledgeMediaAbort(404, '分片不存在');
        header('Content-Type: video/mp2t');
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: private, no-store');
        readfile($path);
        exit;
    }

    $playlistPath = $dir . '/index.m3u8';
    if (!is_file($playlistPath)) knowledgeMediaAbort(404, '播放列表不存在');
    $base = knowledgeMediaUrlForToken($token) . '&exp=' . $exp . '&sig=' . $sig . '&format=hls';
    $lines = preg_split('/\r\n|\r|\n/', (string)file_get_contents($playlistPath)) ?: [];
    $out = [];
    foreach ($lines as $line) {
        $trim = trim($line);
        if ($trim === '') {
            $out[] = $line;
            continue;
        }
        if (str_starts_with($trim, '#EXT-X-KEY')) {
            $out[] = preg_replace('/URI="[^"]*"/', 'URI="' . $base . '&part=key"', $line);
        } elseif (!str_starts_with($trim, '#') && str_ends_with($trim, '.ts')) {
            $out[] = $base . '&part=seg&name=' . rawurlencode(basename($trim));
        } else {
            $out[] = $line;
        }
    }
    header('Content-Type: application/vnd.apple.mpegurl');
    header('Cache-Control: private, no-store');
    echo implode("\n", $out);
    exit;
}

function knowledgeActionUploadMedia($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $purpose = strtolower(trim((string)($_POST['purpose'] ?? 'material')));
    if (!in_array($purpose, ['material', 'explanation', 'course'], true)) jsonOut(false, '上传用途无效');
    if ($purpose === 'material' || $purpose === 'course') {
        requireContentPermission('knowledge_manage');
    }

    if (empty($_FILES['file'])) jsonOut(false, '请选择视频或音频文件');
    $file = $_FILES['file'];
    if (!is_uploaded_file((string)($file['tmp_name'] ?? '')) || (int)($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonOut(false, '文件上传失败，错误码：' . ($file['error'] ?? 'unknown'));
    }
    $maxSize = 50 * 1024 * 1024;
    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > $maxSize) jsonOut(false, '文件大小必须在 50MB 以内');

    $originalName = str_replace('\\', '/', (string)($file['name'] ?? ''));
    $originalName = basename($originalName);
    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    $formats = knowledgeMediaFormats();
    if (!isset($formats[$ext])) {
        jsonOut(false, '仅支持 MP4/WebM/MOV/M4V/MKV/AVI/FLV/WMV/OGV/MP3/M4A/AAC/WAV/OGG/FLAC/OPUS/WMA 等格式');
    }
    $format = $formats[$ext];
    $originalName = trim(strip_tags($originalName));
    $originalName = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $originalName) ?? '';
    if (mb_strlen($originalName, 'UTF-8') > 200) $originalName = mb_substr($originalName, 0, 200, 'UTF-8');
    if ($originalName === '') $originalName = '媒体.' . $ext;

    // MP4/M4V/MOV 基本结构校验：前 4KB 内应包含 ftyp box。
    if (in_array($ext, ['mp4', 'm4v', 'mov'], true)) {
        $head = '';
        $fh = @fopen((string)$file['tmp_name'], 'rb');
        if ($fh) {
            $head = (string)fread($fh, 4096);
            fclose($fh);
        }
        if ($head === '' || strpos($head, 'ftyp') === false) jsonOut(false, '文件不是有效的 MP4/MOV 视频');
    }

    if (function_exists('finfo_open')) {
        $finfo = @finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo) {
            $detected = (string)@finfo_file($finfo, (string)$file['tmp_name']);
            @finfo_close($finfo);
            $allowedMimes = [
                $format['mime'], 'application/mp4', 'audio/mp3', 'audio/x-m4a',
                'audio/x-wav', 'application/ogg', 'audio/x-flac', 'audio/x-ms-wma',
                'video/quicktime', 'video/x-matroska', 'application/x-matroska',
                'video/x-msvideo', 'video/x-flv', 'video/x-ms-wmv',
                'application/octet-stream', 'binary/octet-stream',
            ];
            if ($detected !== '' && !in_array($detected, $allowedMimes, true)) {
                $detectedKind = strtok($detected, '/');
                if ($detectedKind !== $format['kind'] && $detectedKind !== 'application') {
                    jsonOut(false, '文件内容与扩展名不匹配');
                }
            }
        }
    }

    $rateKey = 'knowledge_media_' . $purpose . '_' . $uid;
    $limit = in_array($purpose, ['material', 'course'], true) ? 20 : 6;
    if (!siteRateAllowed($rateKey, $limit, 3600)) jsonOut(false, '上传过于频繁，请稍后再试');

    $dir = knowledgeMediaStorageDir();
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    if (!is_dir($dir) || !is_writable($dir)) jsonOut(false, '媒体存储目录不可写');

    $token = bin2hex(random_bytes(16));
    $storedName = $token . '.' . $ext;
    $target = $dir . DIRECTORY_SEPARATOR . $storedName;
    if (!@move_uploaded_file((string)$file['tmp_name'], $target)) jsonOut(false, '保存媒体文件失败');

    try {
        dbQuery($db,
            "INSERT INTO knowledge_media_files(access_token, stored_name, original_name, mime_type, file_size, purpose, uploaded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)",
            [$token, $storedName, $originalName, $format['mime'], $size, $purpose, $uid]);
        $mediaId = (int)$db->lastInsertRowID();
    } catch (Throwable $e) {
        @unlink($target);
        error_log('knowledge media insert failed: ' . $e->getMessage());
        jsonOut(false, '保存媒体记录失败');
    }

    try {
        dbQuery($db,
            "INSERT INTO knowledge_transcode_jobs
                (user_id, source_media_id, source_token, kind, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            [$uid, $mediaId, $token, $format['kind']]);
        $jobId = (int)$db->lastInsertRowID();
    } catch (Throwable $e) {
        try { dbQuery($db, "DELETE FROM knowledge_media_files WHERE id=?", [$mediaId]); } catch (Throwable $ignored) {}
        @unlink($target);
        error_log('knowledge transcode job insert failed: ' . $e->getMessage());
        jsonOut(false, '创建转码任务失败');
    }

    jsonOut(true, '媒体已上传，正在转码', [
        'job_id' => $jobId,
        'status' => 'processing',
        'token' => $token,
        'filename' => $originalName,
        'size' => $size,
        'mime_type' => $format['mime'],
        'media_kind' => $format['kind'],
        'extension' => $ext,
    ]);
}

/**
 * 鉴权播放已上传的 MP4，支持 Range 以便拖动进度条。
 */
function knowledgeActionMediaStream($db): void {
    if (!isLoggedIn()) knowledgeMediaAbort(401, '请先登录');
    $token = trim((string)($_GET['token'] ?? ''));
    if (!preg_match('/^[a-f0-9]{32}$/', $token)) knowledgeMediaAbort(404, '视频不存在');
    $row = dbFetchOne($db,
        "SELECT access_token, stored_name, mime_type, purpose, uploaded_by FROM knowledge_media_files WHERE access_token=?",
        [$token]);
    if (!$row) knowledgeMediaAbort(404, '视频不存在');
    if (!preg_match(knowledgeMediaStoredNameRegex(), (string)$row['stored_name'])) knowledgeMediaAbort(404, '视频不存在');

    $uid = (int)getUid();
    $exp = (int)($_GET['exp'] ?? 0);
    $sig = trim((string)($_GET['sig'] ?? ''));
    if ($exp <= time() || $sig === '' || !hash_equals(knowledgeMediaTicketSign($token, $uid, $exp), $sig)) {
        knowledgeMediaAbort(403, '播放凭证无效或已过期');
    }
    if (!knowledgeMediaVisible($db, $row, $uid)) knowledgeMediaAbort(403, '无权访问');
    if (knowledgeMediaIsHls($row)) {
        knowledgeMediaServeHls($row, $token, $exp, $sig);
    }

    $path = knowledgeMediaStorageDir() . DIRECTORY_SEPARATOR . $row['stored_name'];
    if (!is_file($path)) knowledgeMediaAbort(404, '视频文件不存在');

    session_write_close();
    @set_time_limit(0);
    $size = filesize($path);
    if ($size === false || $size <= 0) knowledgeMediaAbort(404, '视频文件为空');

    $start = 0;
    $end = $size - 1;
    $status = 200;
    $range = trim((string)($_SERVER['HTTP_RANGE'] ?? ''));
    if ($range !== '' && preg_match('/^bytes=(\d*)-(\d*)$/', $range, $m)) {
        if ($m[1] === '' && $m[2] === '') knowledgeMediaAbort(416, 'Range 无效');
        if ($m[1] === '') {
            $suffix = (int)$m[2];
            $start = max(0, $size - $suffix);
        } else {
            $start = (int)$m[1];
            if ($m[2] !== '') $end = (int)$m[2];
        }
        if ($start > $end || $start >= $size) {
            header('Content-Range: bytes */' . $size);
            knowledgeMediaAbort(416, 'Range 超出范围');
        }
        $end = min($end, $size - 1);
        $status = 206;
    }

    $httpStatus = $status;
    $ext = strtolower((string)pathinfo((string)$row['stored_name'], PATHINFO_EXTENSION));
    $formats = knowledgeMediaFormats();
    $mime = trim((string)($row['mime_type'] ?? ''));
    if ($mime === '') $mime = $formats[$ext]['mime'] ?? 'application/octet-stream';
    http_response_code($httpStatus);
    header('Content-Type: ' . $mime);
    header('Accept-Ranges: bytes');
    header('Content-Length: ' . ($end - $start + 1));
    header('Content-Disposition: inline; filename="media.' . $ext . '"');
    header('Cache-Control: private, max-age=0, must-revalidate');
    if ($httpStatus === 206) {
        header('Content-Range: bytes ' . $start . '-' . $end . '/' . $size);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') exit;

    $fh = fopen($path, 'rb');
    if (!$fh) knowledgeMediaAbort(500, '视频读取失败');
    fseek($fh, $start);
    $remaining = $end - $start + 1;
    while ($remaining > 0 && !feof($fh)) {
        $chunk = fread($fh, min(65536, $remaining));
        if ($chunk === false || $chunk === '') break;
        echo $chunk;
        $remaining -= strlen($chunk);
    }
    fclose($fh);
    exit;
}

// ===================== 域分派入口（由 20_action_router.php 调用） =====================

function knowledgeActionHandles(string $action): bool {
    return str_starts_with($action, 'knowledge_')
        || str_starts_with($action, 'wrong_book_')
        || str_starts_with($action, 'admin_knowledge_');
}

function knowledgeAction($db, string $action): void {
    switch ($action) {
            case 'knowledge_filter_options': knowledgeActionFilterOptions($db); break;
            case 'knowledge_list':           knowledgeActionList($db); break;
            case 'knowledge_detail':         knowledgeActionDetail($db); break;
            case 'knowledge_submit_answer':  knowledgeActionSubmitAnswer($db); break;
            case 'knowledge_wrong_questions': knowledgeActionWrongQuestions($db); break;
            case 'wrong_book_add':      wrongBookAdd($db); break;
            case 'wrong_book_add_all':  wrongBookAddAll($db); break;
            case 'wrong_book_list':     wrongBookList($db); break;
            case 'wrong_book_remove':   wrongBookRemove($db); break;
            case 'knowledge_explanation_list':   knowledgeActionExplanationList($db); break;
            case 'knowledge_explanation_submit': knowledgeActionExplanationSubmit($db); break;
            case 'knowledge_my_explanations':    knowledgeActionMyExplanations($db); break;
            case 'knowledge_upload_media':       knowledgeActionUploadMedia($db); break;
            case 'knowledge_media':              knowledgeActionMediaStream($db); break;
            case 'knowledge_media_ticket':       knowledgeActionMediaTicket($db); break;
            case 'knowledge_transcode_status':   knowledgeActionTranscodeStatus($db); break;
            case 'knowledge_learning_overview':  knowledgeActionLearningOverview($db); break;
            case 'knowledge_review_list':        knowledgeActionReviewList($db); break;
            case 'knowledge_mark_studied':       knowledgeActionMarkStudied($db); break;
            case 'knowledge_review_complete':    knowledgeActionReviewComplete($db); break;
            case 'knowledge_bookmark_toggle':    knowledgeActionBookmarkToggle($db); break;
            case 'knowledge_bookmark_list':      knowledgeActionBookmarkList($db); break;
            case 'knowledge_note_list':          knowledgeActionNoteList($db); break;
            case 'knowledge_note_save':          knowledgeActionNoteSave($db); break;
            case 'knowledge_note_delete':        knowledgeActionNoteDelete($db); break;
            case 'knowledge_export_notes':       knowledgeActionExportNotes($db); break;
            case 'knowledge_export_point':       knowledgeActionExportPoint($db); break;

            // ==================== 知识点学习（内容管理员） ====================
            case 'admin_knowledge_list':   adminKnowledgeActionList($db); break;
            case 'admin_knowledge_get':    adminKnowledgeActionGet($db); break;
            case 'admin_knowledge_save':   adminKnowledgeActionSave($db); break;
            case 'admin_knowledge_publish': adminKnowledgeActionPublish($db); break;
            case 'admin_knowledge_explanation_list':   adminKnowledgeActionExplanationList($db); break;
            case 'admin_knowledge_explanation_review': adminKnowledgeActionExplanationReview($db); break;
            case 'admin_knowledge_batch_import':   adminKnowledgeActionBatchImport($db); break;
            case 'admin_knowledge_batch_publish':  adminKnowledgeActionBatchPublish($db); break;
            case 'admin_knowledge_batch_link':     adminKnowledgeActionBatchLink($db); break;
            case 'admin_knowledge_coverage':       adminKnowledgeActionCoverage($db); break;
        default:
            jsonOut(false, '未知操作');
    }
}
