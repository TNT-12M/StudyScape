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
    if (preg_match('#^/api\.php\?action=knowledge_media&token=[a-f0-9]{32}$#', $value)) {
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

    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
    ]);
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

    jsonOut(true, '', [
        'knowledge' => $knowledge,
        'materials' => $materials,
        'questions' => $questions,
        'progress' => [
            'question_count' => count($questions),
            'answered_count' => $answered,
            'correct_count' => $correct,
        ],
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

    jsonOut(true, '已提交', [
        'question_id' => $questionId,
        'student_answer' => $answer,
        'is_correct' => $isCorrect,
        'auto_grade_status' => $gradeStatus,
        'auto_score' => $autoScore === null ? null : (float)$autoScore,
        'correct_answer' => $question['correct_answer'] ?? '',
        'explanation' => $question['explanation'] ?? '',
        'submitted_at' => $now,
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

    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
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

    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
    ]);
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

    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
    ]);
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

    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
    ]);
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

    jsonOut(true, '', [
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'page_size' => $pageSize,
        'total_pages' => $pageSize > 0 ? (int)ceil($total / $pageSize) : 0,
    ]);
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
function knowledgeActionUploadMedia($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    $purpose = strtolower(trim((string)($_POST['purpose'] ?? 'material')));
    if (!in_array($purpose, ['material', 'explanation'], true)) jsonOut(false, '上传用途无效');
    if ($purpose === 'material') {
        requireContentPermission('knowledge_manage');
    }

    if (empty($_FILES['file'])) jsonOut(false, '请选择 MP4 视频文件');
    $file = $_FILES['file'];
    if (!is_uploaded_file((string)($file['tmp_name'] ?? '')) || (int)($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonOut(false, '文件上传失败，错误码：' . ($file['error'] ?? 'unknown'));
    }
    $maxSize = 50 * 1024 * 1024;
    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > $maxSize) jsonOut(false, 'MP4 文件大小必须在 50MB 以内');

    $originalName = str_replace('\\', '/', (string)($file['name'] ?? ''));
    $originalName = basename($originalName);
    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    if ($ext !== 'mp4') jsonOut(false, '仅支持 .mp4 视频文件');
    $originalName = trim(strip_tags($originalName));
    $originalName = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $originalName) ?? '';
    if (mb_strlen($originalName, 'UTF-8') > 200) $originalName = mb_substr($originalName, 0, 200, 'UTF-8');
    if ($originalName === '') $originalName = '视频.mp4';

    // MP4 基本结构校验：前 4KB 内应包含 ftyp box（兼容 free/wide 等前置 box）
    $head = '';
    $fh = @fopen((string)$file['tmp_name'], 'rb');
    if ($fh) {
        $head = (string)fread($fh, 4096);
        fclose($fh);
    }
    if ($head === '' || strpos($head, 'ftyp') === false) jsonOut(false, '文件不是有效的 MP4 视频');

    if (function_exists('finfo_open')) {
        $finfo = @finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo) {
            $detected = (string)@finfo_file($finfo, (string)$file['tmp_name']);
            @finfo_close($finfo);
            if ($detected !== '' && !in_array($detected, ['video/mp4', 'application/mp4', 'video/x-m4v', 'application/octet-stream', 'binary/octet-stream'], true)) {
                jsonOut(false, '文件内容不是 MP4 视频');
            }
        }
    }

    $rateKey = 'knowledge_media_' . $purpose . '_' . $uid;
    $limit = $purpose === 'material' ? 20 : 6;
    if (!siteRateAllowed($rateKey, $limit, 3600)) jsonOut(false, '上传过于频繁，请稍后再试');

    $dir = knowledgeMediaStorageDir();
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    if (!is_dir($dir) || !is_writable($dir)) jsonOut(false, '媒体存储目录不可写');

    $token = bin2hex(random_bytes(16));
    $storedName = $token . '.mp4';
    $target = $dir . DIRECTORY_SEPARATOR . $storedName;
    if (!@move_uploaded_file((string)$file['tmp_name'], $target)) jsonOut(false, '保存 MP4 文件失败');

    try {
        dbQuery($db,
            "INSERT INTO knowledge_media_files(access_token, stored_name, original_name, mime_type, file_size, purpose, uploaded_by)
             VALUES (?, ?, ?, 'video/mp4', ?, ?, ?)",
            [$token, $storedName, $originalName, $size, $purpose, $uid]);
    } catch (Throwable $e) {
        @unlink($target);
        error_log('knowledge media insert failed: ' . $e->getMessage());
        jsonOut(false, '保存视频记录失败');
    }

    jsonOut(true, 'MP4 上传成功', [
        'url' => knowledgeMediaUrlForToken($token),
        'token' => $token,
        'filename' => $originalName,
        'size' => $size,
        'mime_type' => 'video/mp4',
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
    if (!preg_match('/^[a-f0-9]{32}\.mp4$/', (string)$row['stored_name'])) knowledgeMediaAbort(404, '视频不存在');

    $path = knowledgeMediaStorageDir() . DIRECTORY_SEPARATOR . $row['stored_name'];
    if (!is_file($path)) knowledgeMediaAbort(404, '视频文件不存在');

    // 权限：上传者/管理员可预览；其他登录用户只能看已发布资料或已审核讲解引用的视频。
    $uid = (int)getUid();
    if (!isAdmin() && (int)$row['uploaded_by'] !== $uid) {
        $mediaUrl = knowledgeMediaUrlForToken($token);
        if ((string)$row['purpose'] === 'material') {
            $visible = dbFetchOne($db,
                "SELECT 1 FROM knowledge_materials m
                 JOIN knowledge_points kp ON kp.id=m.knowledge_point_id
                 WHERE m.media_url=? AND kp.status='published' LIMIT 1",
                [$mediaUrl]);
        } else {
            $visible = dbFetchOne($db,
                "SELECT 1 FROM knowledge_explanations e
                 JOIN knowledge_points kp ON kp.id=e.knowledge_point_id
                 WHERE e.media_url=? AND e.status='approved' AND kp.status='published' LIMIT 1",
                [$mediaUrl]);
        }
        if (!$visible) knowledgeMediaAbort(403, '无权访问');
    }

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

    http_response_code($status);
    header('Content-Type: video/mp4');
    header('Accept-Ranges: bytes');
    header('Content-Length: ' . ($end - $start + 1));
    header('Content-Disposition: inline; filename="video.mp4"');
    header('Cache-Control: private, max-age=0, must-revalidate');
    if ($status === 206) {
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
