<?php

function questionApiPermissionDefinitions(): array {
    return [
        ['code' => 'question.read', 'label' => '读取题目', 'description' => '查询、搜索和查看题目', 'danger' => false],
        ['code' => 'question.create', 'label' => '创建题目', 'description' => '批量上传并创建题目', 'danger' => false],
        ['code' => 'question.update', 'label' => '更新题目', 'description' => '批量修改题目属性', 'danger' => false],
        ['code' => 'question.delete', 'label' => '删除题目', 'description' => '批量永久删除题目及关联数据', 'danger' => true],
    ];
}

function questionApiParsePermissions($value, bool $allowEmpty): array {
    if (!is_string($value)) jsonOut(false, 'permissions 必须是 JSON 数组');
    $permissions = json_decode($value, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($permissions)) jsonOut(false, 'permissions 必须是 JSON 数组');
    $allowed = array_column(questionApiPermissionDefinitions(), 'code');
    $normalized = [];
    foreach ($permissions as $permission) {
        if (!is_string($permission) || !in_array($permission, $allowed, true)) jsonOut(false, '包含无效的权限');
        $normalized[$permission] = true;
    }
    $normalized = array_keys($normalized);
    if (!$allowEmpty && !$normalized) jsonOut(false, '请至少选择一项权限');
    return $normalized;
}

function questionApiReplacePermissions(SQLite3 $db, int $apiKeyId, array $permissions, int $updatedBy): void {
    dbQuery($db, 'DELETE FROM main.api_key_permissions WHERE api_key_id=?', [$apiKeyId]);
    foreach ($permissions as $permission) {
        dbQuery($db, 'INSERT INTO main.api_key_permissions(api_key_id, permission_code, updated_by, updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP)', [$apiKeyId, $permission, $updatedBy]);
    }
}

function questionApiActionHandles(string $action): bool {
    return in_array($action, ['api_key_list', 'api_key_create', 'api_key_toggle', 'api_key_permissions_update', 'question_api_delete_logs'], true);
}

function questionApiAdminAction(SQLite3 $db, string $action): void {
    $rootId = requireRoot();

    if ($action === 'api_key_list') {
        $rows = dbFetchAll($db, 'SELECT id, name, key_prefix, status, usage_count, created_by, created_at, last_used_at, last_used_ip FROM main.api_keys ORDER BY id DESC');
        $permissionRows = dbFetchAll($db, 'SELECT api_key_id, permission_code FROM main.api_key_permissions ORDER BY permission_code');
        $permissionsByKey = [];
        foreach ($permissionRows as $permissionRow) $permissionsByKey[(int)$permissionRow['api_key_id']][] = $permissionRow['permission_code'];
        foreach ($rows as &$row) {
            $row['id'] = (int)$row['id'];
            $row['usage_count'] = (int)$row['usage_count'];
            $row['created_by'] = $row['created_by'] === null ? null : (int)$row['created_by'];
            $row['permissions'] = $permissionsByKey[$row['id']] ?? [];
        }
        unset($row);
        $baseUrl = rtrim((string)env('APP_URL', ''), '/');
        jsonOut(true, '', [
            'list' => $rows,
            'permission_definitions' => questionApiPermissionDefinitions(),
            'service' => [
                'api_url' => $baseUrl !== '' ? $baseUrl . '/question-api.php' : '',
                'docs_url' => $baseUrl !== '' ? $baseUrl . '/question-api.php' : '',
                'docs_download_url' => $baseUrl !== '' ? $baseUrl . '/question-api.php?download=1' : '',
            ],
        ]);
    }

    // 后台查看题库 API 删除审计日志（只读，GET/POST 均可；root 权限已在入口校验）
    if ($action === 'question_api_delete_logs') {
        $statusFilter = trim((string)($_POST['status'] ?? $_GET['status'] ?? ''));
        $allowed = ['started', 'completed', 'failed'];
        if ($statusFilter !== '' && !in_array($statusFilter, $allowed, true)) {
            jsonOut(false, 'status 参数无效');
        }
        $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
        $pageSize = (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20);
        $pageSize = max(1, min(100, $pageSize));

        $where = '';
        $params = [];
        if ($statusFilter !== '') { $where = ' WHERE status=?'; $params[] = $statusFilter; }
        $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM main.question_api_delete_logs' . $where, $params)['c'] ?? 0);
        $offset = ($page - 1) * $pageSize;
        $rows = dbFetchAll(
            $db,
            'SELECT id, api_key_id, api_key_name, api_key_prefix, client_ip, requested_ids, requested_count, deleted_ids, deleted_count, not_found_ids, not_found_count, status, error_message, created_at, completed_at FROM main.question_api_delete_logs' . $where . ' ORDER BY id DESC LIMIT ? OFFSET ?',
            array_merge($params, [$pageSize, $offset])
        );
        foreach ($rows as &$row) {
            $row['id'] = (int)$row['id'];
            $row['api_key_id'] = (int)$row['api_key_id'];
            $row['requested_count'] = (int)$row['requested_count'];
            $row['deleted_count'] = (int)$row['deleted_count'];
            $row['not_found_count'] = (int)$row['not_found_count'];
            foreach (['requested_ids', 'deleted_ids', 'not_found_ids'] as $field) {
                $decoded = json_decode((string)($row[$field] ?? '[]'), true);
                $row[$field] = is_array($decoded) ? array_map('intval', $decoded) : [];
            }
        }
        unset($row);
        jsonOut(true, '', [
            'list' => $rows,
            'pagination' => [
                'page' => $page,
                'page_size' => $pageSize,
                'total' => $total,
                'total_pages' => (int)ceil($total / $pageSize),
            ],
        ]);
    }

    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') jsonOut(false, '请使用 POST');

    if ($action === 'api_key_create') {
        $name = trim(strip_tags((string)($_POST['name'] ?? '')));
        if ($name === '') jsonOut(false, '密钥名称不能为空');
        if (mb_strlen($name, 'UTF-8') > 100) jsonOut(false, '密钥名称不能超过 100 个字符');
        $permissions = questionApiParsePermissions($_POST['permissions'] ?? null, false);
        $plainKey = 'ssq_' . bin2hex(random_bytes(24));
        $keyHash = hash('sha256', $plainKey);
        $keyPrefix = substr($plainKey, 0, 12);
        $db->exec('BEGIN IMMEDIATE');
        try {
            dbQuery($db, 'INSERT INTO main.api_keys(name, key_hash, key_prefix, created_by) VALUES(?,?,?,?)', [$name, $keyHash, $keyPrefix, $rootId]);
            $id = (int)$db->lastInsertRowID();
            questionApiReplacePermissions($db, $id, $permissions, $rootId);
            $db->exec('COMMIT');
        } catch (Throwable $e) {
            try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
            throw $e;
        }
        jsonOut(true, 'API 密钥已创建，明文仅显示本次，请立即保存', [
            'id' => $id,
            'name' => $name,
            'key' => $plainKey,
            'key_prefix' => $keyPrefix,
            'status' => 'active',
            'permissions' => $permissions,
        ]);
    }

    $id = (int)($_POST['id'] ?? 0);
    if ($id <= 0) jsonOut(false, '参数错误');
    if ($action === 'api_key_permissions_update') {
        $permissions = questionApiParsePermissions($_POST['permissions'] ?? null, true);
        if (!dbFetchOne($db, 'SELECT id FROM main.api_keys WHERE id=?', [$id])) jsonOut(false, 'API 密钥不存在');
        $db->exec('BEGIN IMMEDIATE');
        try {
            questionApiReplacePermissions($db, $id, $permissions, $rootId);
            $db->exec('COMMIT');
        } catch (Throwable $e) {
            try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
            throw $e;
        }
        jsonOut(true, 'API 密钥权限已更新');
    }

    $status = trim((string)($_POST['status'] ?? ''));
    if (!in_array($status, ['active', 'disabled'], true)) jsonOut(false, '参数错误');
    dbQuery($db, 'UPDATE main.api_keys SET status=? WHERE id=?', [$status, $id]);
    if ($db->changes() === 0) jsonOut(false, 'API 密钥不存在或状态未变化');
    jsonOut(true, $status === 'active' ? 'API 密钥已启用' : 'API 密钥已停用');
}

function questionApiClientIp(): string {
    $forwarded = trim((string)($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''));
    if ($forwarded !== '') return substr(trim(explode(',', $forwarded)[0]), 0, 64);
    return substr(trim((string)($_SERVER['REMOTE_ADDR'] ?? '')), 0, 64);
}

function questionApiAuthenticate(SQLite3 $db): ?array {
    $header = trim((string)($_SERVER['HTTP_AUTHORIZATION'] ?? ''));
    if ($header === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        $header = trim((string)($headers['Authorization'] ?? $headers['authorization'] ?? ''));
    }
    if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $match)) return null;

    $token = $match[1];
    $hash = hash('sha256', $token);
    if (str_starts_with($token, 'ssq_')) {
        dbQuery($db, "UPDATE main.api_keys
            SET usage_count=usage_count+1, last_used_at=CURRENT_TIMESTAMP, last_used_ip=?
            WHERE key_hash=? AND status='active'", [questionApiClientIp(), $hash]);
        if ($db->changes() !== 1) return null;
        $apiKey = dbFetchOne($db, "SELECT id, name, key_prefix FROM main.api_keys WHERE key_hash=? AND status='active'", [$hash]);
        if (!$apiKey) return null;
        $permissionRows = dbFetchAll($db, 'SELECT permission_code FROM main.api_key_permissions WHERE api_key_id=? ORDER BY permission_code', [(int)$apiKey['id']]);
        return [
            'auth_type' => 'api_key',
            'id' => (int)$apiKey['id'],
            'name' => (string)$apiKey['name'],
            'key_prefix' => (string)$apiKey['key_prefix'],
            'api_key' => $apiKey,
            'user' => null,
            'permissions' => array_column($permissionRows, 'permission_code'),
        ];
    }

    $row = dbFetchOne($db, "SELECT t.id AS token_id, u.id AS user_id, u.username, u.role, u.is_initial_root, u.is_admin
        FROM main.api_login_tokens t
        JOIN main.users u ON u.id=t.user_id
        WHERE t.token_hash=? AND t.revoked_at IS NULL AND t.expires_at>CURRENT_TIMESTAMP AND u.is_active=1", [$hash]);
    if (!$row) return null;
    dbQuery($db, 'UPDATE main.api_login_tokens SET last_used_at=CURRENT_TIMESTAMP WHERE id=?', [(int)$row['token_id']]);
    $role = (string)($row['role'] ?? '') !== '' ? (string)$row['role'] : ((int)$row['is_admin'] ? 'root' : 'user');
    $permissions = array_values(array_filter(
        contentPermissions($role),
        static fn(string $permission): bool => str_starts_with($permission, 'question.')
    ));
    $user = [
        'id' => (int)$row['user_id'],
        'username' => (string)$row['username'],
        'role' => $role,
        'is_admin' => in_array($role, ['root', 'content_admin'], true),
        'is_initial_root' => (bool)$row['is_initial_root'],
    ];
    return [
        'auth_type' => 'user_token',
        'id' => 0,
        'name' => (string)$row['username'],
        'key_prefix' => 'user_token',
        'api_key' => null,
        'user' => $user,
        'permissions' => $permissions,
    ];
}

function questionApiHasPermission(array $apiKey, string $permission): bool {
    return in_array($permission, $apiKey['permissions'] ?? [], true);
}

function questionApiRequirePermission(array $apiKey, string $permission): void {
    if (!questionApiHasPermission($apiKey, $permission)) {
        questionApiResponse(403, false, '当前登录 Token 或 API Key 没有所需权限');
    }
}

function questionApiGetQuestions(SQLite3 $db, array $query): array {
    $id = (int)($query['id'] ?? 0);
    $page = max(1, (int)($query['page'] ?? 1));
    $pageSize = min(1000, max(1, (int)($query['page_size'] ?? 100)));
    $where = [];
    $params = [];

    if ($id > 0) {
        $where[] = 'id=?';
        $params[] = $id;
    } else {
        $keyword = trim((string)($query['keyword'] ?? ''));
        if ($keyword !== '') {
            $where[] = '(content LIKE ? OR correct_answer LIKE ? OR explanation LIKE ?)';
            $pattern = '%' . $keyword . '%';
            array_push($params, $pattern, $pattern, $pattern);
        }
        foreach (['subject', 'education_level', 'question_type', 'category', 'quality'] as $field) {
            $value = trim((string)($query[$field] ?? ''));
            if ($value !== '') {
                $where[] = $field . '=?';
                $params[] = $value;
            }
        }
        $difficulty = filter_var($query['difficulty'] ?? null, FILTER_VALIDATE_INT);
        if ($difficulty !== false && $difficulty >= 1 && $difficulty <= 5) {
            $where[] = 'difficulty=?';
            $params[] = $difficulty;
        }
    }

    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    $fields = 'id, subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, quality, quality_flags, quality_scanned_at, remark, frequency, textbook_version, textbook_unit, textbook_chapter, created_at, updated_at, is_html';
    if ($id > 0) {
        $question = dbFetchOne($db, "SELECT {$fields} FROM qdb.questions{$whereSql} LIMIT 1", $params);
        if (!$question) return ['question' => null];
        questionApiDecodeQuestion($db, $question);
        return ['question' => $question];
    }

    $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS total FROM qdb.questions{$whereSql}", $params);
    $offset = ($page - 1) * $pageSize;
    $questions = dbFetchAll($db, "SELECT {$fields} FROM qdb.questions{$whereSql} ORDER BY id ASC LIMIT {$pageSize} OFFSET {$offset}", $params);
    foreach ($questions as &$question) questionApiDecodeQuestion($db, $question);
    unset($question);
    $total = (int)($totalRow['total'] ?? 0);
    return [
        'questions' => $questions,
        'pagination' => [
            'page' => $page,
            'page_size' => $pageSize,
            'total' => $total,
            'total_pages' => $total === 0 ? 0 : (int)ceil($total / $pageSize),
        ],
    ];
}

function questionApiDecodeQuestion(SQLite3 $db, array &$question): void {
    foreach (['id', 'difficulty', 'frequency', 'is_html'] as $field) {
        if (array_key_exists($field, $question) && $question[$field] !== null) $question[$field] = (int)$question[$field];
    }
    if (array_key_exists('points', $question) && $question['points'] !== null) $question['points'] = (float)$question['points'];
    if (isset($question['options']) && is_string($question['options']) && $question['options'] !== '') {
        $decoded = json_decode($question['options'], true);
        if (json_last_error() === JSON_ERROR_NONE) $question['options'] = $decoded;
    }
    if (isset($question['quality_flags']) && is_string($question['quality_flags']) && $question['quality_flags'] !== '') {
        $decoded = json_decode($question['quality_flags'], true);
        $question['quality_flags'] = json_last_error() === JSON_ERROR_NONE && is_array($decoded) ? $decoded : [];
    } elseif (array_key_exists('quality_flags', $question)) {
        $question['quality_flags'] = [];
    }
    $tagRows = dbFetchAll($db, 'SELECT t.name FROM main.question_tags qt JOIN main.tags t ON t.id=qt.tag_id WHERE qt.question_id=? ORDER BY t.name', [(int)$question['id']]);
    $question['tags'] = array_column($tagRows, 'name');
}

function questionApiBatchInsert(SQLite3 $db, array $questions): array {
    $inserted = 0;
    $skipped = 0;
    $errors = [];
    $seen = [];
    $db->exec('BEGIN IMMEDIATE');
    try {
        $duplicateStmt = $db->prepare('SELECT id FROM qdb.questions WHERE subject=? AND education_level=? AND length(content)=length(?) AND content=? LIMIT 1');
        $insertStmt = $db->prepare('INSERT INTO qdb.questions
            (subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, is_html)
            VALUES(?,?,?,?,?,?,?,?,?,?,?)');

        foreach ($questions as $index => $question) {
            if (!is_array($question)) {
                $errors[] = ['index' => $index, 'message' => '题目必须是对象'];
                continue;
            }
            $missing = [];
            foreach (['subject', 'question_type', 'content', 'correct_answer'] as $field) {
                if (!array_key_exists($field, $question) || (is_string($question[$field]) && trim($question[$field]) === '') || $question[$field] === null) $missing[] = $field;
            }
            if ($missing) {
                $errors[] = ['index' => $index, 'message' => '缺少必填字段：' . implode(', ', $missing)];
                continue;
            }
            if (isset($question['options']) && !is_array($question['options'])) {
                $errors[] = ['index' => $index, 'message' => 'options 必须是数组'];
                continue;
            }

            $subject = trim(strip_tags((string)$question['subject']));
            $questionType = trim(strip_tags((string)$question['question_type']));
            $content = sanitizeHtmlContent((string)$question['content']);
            $educationLevel = strtolower(trim((string)($question['education_level'] ?? 'junior')));
            $category = trim(strip_tags((string)($question['category'] ?? $questionType)));
            $difficulty = isset($question['difficulty']) ? filter_var($question['difficulty'], FILTER_VALIDATE_INT) : 1;
            $points = isset($question['points']) && is_numeric($question['points']) ? (float)$question['points'] : 1.0;
            if ($subject === '' || $questionType === '' || $content === '') {
                $errors[] = ['index' => $index, 'message' => '必填字段不能为空'];
                continue;
            }
            if (!in_array($educationLevel, ['junior', 'senior'], true)) {
                $errors[] = ['index' => $index, 'message' => 'education_level 只能是 junior 或 senior'];
                continue;
            }
            if ($difficulty === false || $difficulty < 1 || $difficulty > 5) {
                $errors[] = ['index' => $index, 'message' => 'difficulty 必须是 1-5 的整数'];
                continue;
            }
            if ($points < 0) {
                $errors[] = ['index' => $index, 'message' => 'points 不能小于 0'];
                continue;
            }

            $dedupKey = hash('sha256', $subject . "\0" . $educationLevel . "\0" . $content);
            if (isset($seen[$dedupKey])) {
                $skipped++;
                continue;
            }
            $seen[$dedupKey] = true;
            foreach ([$subject, $educationLevel, $content, $content] as $position => $value) $duplicateStmt->bindValue($position + 1, $value, SQLITE3_TEXT);
            $duplicateResult = $duplicateStmt->execute();
            $duplicate = $duplicateResult && $duplicateResult->fetchArray(SQLITE3_NUM);
            if ($duplicateResult) $duplicateResult->finalize();
            $duplicateStmt->reset();
            $duplicateStmt->clear();
            if ($duplicate) {
                $skipped++;
                continue;
            }

            $answer = is_string($question['correct_answer']) ? $question['correct_answer'] : json_encode($question['correct_answer'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $options = isset($question['options']) ? json_encode($question['options'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;
            $explanation = sanitizeHtmlContent((string)($question['explanation'] ?? ''));
            $values = [$subject, $questionType, $category, $educationLevel, $content, $options, $answer, $explanation, $difficulty, $points, preg_match('/<[^>]+>/', $content) ? 1 : 0];
            foreach ($values as $position => $value) {
                $type = is_int($value) ? SQLITE3_INTEGER : (is_float($value) ? SQLITE3_FLOAT : ($value === null ? SQLITE3_NULL : SQLITE3_TEXT));
                $insertStmt->bindValue($position + 1, $value, $type);
            }
            $result = $insertStmt->execute();
            if ($result) $result->finalize();
            $insertStmt->reset();
            $insertStmt->clear();
            $inserted++;
        }
        $duplicateStmt->close();
        $insertStmt->close();
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        throw $e;
    }
    if ($inserted > 0) publicOverviewCacheInvalidate();
    return ['inserted' => $inserted, 'skipped' => $skipped, 'errors' => $errors];
}

function questionApiBatchUpdate(SQLite3 $db, array $updates): array {
    $updated = 0;
    $notFound = 0;
    $errors = [];
    $allowed = ['subject', 'question_type', 'category', 'education_level', 'difficulty', 'points', 'quality', 'quality_flags', 'remark', 'frequency', 'textbook_version', 'textbook_unit', 'textbook_chapter', 'tags'];
    $stringLimits = [
        'subject' => 100,
        'question_type' => 50,
        'category' => 50,
        'remark' => 1000,
        'textbook_version' => 60,
        'textbook_unit' => 60,
        'textbook_chapter' => 60,
    ];

    $db->exec('BEGIN IMMEDIATE');
    try {
        $findStmt = $db->prepare('SELECT subject FROM qdb.questions WHERE id=?');
        $deleteTagsStmt = $db->prepare('DELETE FROM main.question_tags WHERE question_id=?');
        $insertTagStmt = $db->prepare("INSERT OR IGNORE INTO main.tags(name, subject, kind) VALUES(?,?,'knowledge')");
        $findTagStmt = $db->prepare("SELECT id FROM main.tags WHERE name=? AND subject=? AND kind='knowledge'");
        $mapTagStmt = $db->prepare('INSERT OR IGNORE INTO main.question_tags(question_id, tag_id) VALUES(?,?)');

        foreach ($updates as $index => $item) {
            if (!is_array($item)) {
                $errors[] = ['index' => $index, 'message' => '更新项必须是对象'];
                continue;
            }
            $id = filter_var($item['id'] ?? null, FILTER_VALIDATE_INT);
            if ($id === false || $id <= 0) {
                $errors[] = ['index' => $index, 'message' => 'id 必须是正整数'];
                continue;
            }
            $provided = array_values(array_intersect($allowed, array_keys($item)));
            if (!$provided) {
                $errors[] = ['index' => $index, 'id' => $id, 'message' => '至少提供一个可更新字段'];
                continue;
            }

            $values = [];
            $error = '';
            foreach ($provided as $field) {
                $value = $item[$field];
                if (isset($stringLimits[$field])) {
                    if (!is_string($value)) {
                        $error = $field . ' 必须是字符串';
                        break;
                    }
                    $value = trim(strip_tags($value));
                    if (in_array($field, ['subject', 'question_type', 'category'], true) && $value === '') {
                        $error = $field . ' 不能为空';
                        break;
                    }
                    if (mb_strlen($value, 'UTF-8') > $stringLimits[$field]) {
                        $error = $field . ' 不能超过 ' . $stringLimits[$field] . ' 个字符';
                        break;
                    }
                } elseif ($field === 'education_level') {
                    if (!is_string($value) || !in_array(strtolower(trim($value)), ['junior', 'senior'], true)) {
                        $error = 'education_level 只能是 junior 或 senior';
                        break;
                    }
                    $value = strtolower(trim($value));
                } elseif ($field === 'quality') {
                    if (!is_string($value) || !in_array(strtolower(trim($value)), ['good', 'poor', 'trash'], true)) {
                        $error = 'quality 只能是 good、poor 或 trash';
                        break;
                    }
                    $value = strtolower(trim($value));
                } elseif ($field === 'quality_flags') {
                    if (!is_array($value)) {
                        $error = 'quality_flags 必须是字符串数组';
                        break;
                    }
                    $flags = [];
                    foreach ($value as $flag) {
                        if (!is_string($flag)) {
                            $error = 'quality_flags 必须是字符串数组';
                            break 2;
                        }
                        $flag = trim(strip_tags($flag));
                        if ($flag === '') continue;
                        if (mb_strlen($flag, 'UTF-8') > 60) {
                            $error = '质量标签不能超过 60 个字符';
                            break 2;
                        }
                        $flags[$flag] = true;
                    }
                    if (count($flags) > 30) {
                        $error = 'quality_flags 最多包含 30 个标签';
                        break;
                    }
                    $value = json_encode(array_keys($flags), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                } elseif ($field === 'difficulty') {
                    $value = filter_var($value, FILTER_VALIDATE_INT);
                    if ($value === false || $value < 1 || $value > 5) {
                        $error = 'difficulty 必须是 1-5 的整数';
                        break;
                    }
                } elseif ($field === 'frequency') {
                    $value = filter_var($value, FILTER_VALIDATE_INT);
                    if ($value === false || $value < 0) {
                        $error = 'frequency 必须是大于等于 0 的整数';
                        break;
                    }
                } elseif ($field === 'points') {
                    if (!is_int($value) && !is_float($value) && !(is_string($value) && is_numeric($value))) {
                        $error = 'points 必须是大于等于 0 的数值';
                        break;
                    }
                    $value = (float)$value;
                    if (!is_finite($value) || $value < 0) {
                        $error = 'points 必须是大于等于 0 的数值';
                        break;
                    }
                } elseif ($field === 'tags') {
                    if (!is_array($value)) {
                        $error = 'tags 必须是字符串数组';
                        break;
                    }
                    $tags = [];
                    foreach ($value as $tag) {
                        if (!is_string($tag)) {
                            $error = 'tags 必须是字符串数组';
                            break 2;
                        }
                        $tag = trim(strip_tags($tag));
                        if ($tag === '') continue;
                        if (mb_strlen($tag, 'UTF-8') > 30) {
                            $error = '标签不能超过 30 个字符';
                            break 2;
                        }
                        $tags[$tag] = true;
                    }
                    if (count($tags) > 30) {
                        $error = 'tags 最多包含 30 个标签';
                        break;
                    }
                    $value = array_keys($tags);
                }
                $values[$field] = $value;
            }
            if ($error !== '') {
                $errors[] = ['index' => $index, 'id' => $id, 'message' => $error];
                continue;
            }

            $findStmt->bindValue(1, $id, SQLITE3_INTEGER);
            $result = $findStmt->execute();
            $current = $result ? $result->fetchArray(SQLITE3_ASSOC) : false;
            if ($result) $result->finalize();
            $findStmt->reset();
            $findStmt->clear();
            if (!$current) {
                $notFound++;
                continue;
            }

            $set = [];
            $params = [];
            foreach ($values as $field => $value) {
                if ($field === 'tags') continue;
                $set[] = $field . '=?';
                $params[] = $value;
            }
            if (array_key_exists('quality', $values) || array_key_exists('quality_flags', $values)) {
                $set[] = 'quality_scanned_at=CURRENT_TIMESTAMP';
            }
            $set[] = 'updated_at=CURRENT_TIMESTAMP';
            $params[] = $id;
            dbQuery($db, 'UPDATE qdb.questions SET ' . implode(', ', $set) . ' WHERE id=?', $params);

            if (array_key_exists('tags', $values)) {
                $deleteTagsStmt->bindValue(1, $id, SQLITE3_INTEGER);
                $deleteResult = $deleteTagsStmt->execute();
                if ($deleteResult) $deleteResult->finalize();
                $deleteTagsStmt->reset();
                $deleteTagsStmt->clear();
                $tagSubject = (string)($values['subject'] ?? $current['subject']);
                foreach ($values['tags'] as $tagName) {
                    foreach ([$tagName, $tagSubject] as $position => $tagValue) $insertTagStmt->bindValue($position + 1, $tagValue, SQLITE3_TEXT);
                    $tagResult = $insertTagStmt->execute();
                    if ($tagResult) $tagResult->finalize();
                    $insertTagStmt->reset();
                    $insertTagStmt->clear();

                    foreach ([$tagName, $tagSubject] as $position => $tagValue) $findTagStmt->bindValue($position + 1, $tagValue, SQLITE3_TEXT);
                    $tagResult = $findTagStmt->execute();
                    $tagRow = $tagResult ? $tagResult->fetchArray(SQLITE3_ASSOC) : false;
                    if ($tagResult) $tagResult->finalize();
                    $findTagStmt->reset();
                    $findTagStmt->clear();
                    if ($tagRow) {
                        $mapTagStmt->bindValue(1, $id, SQLITE3_INTEGER);
                        $mapTagStmt->bindValue(2, (int)$tagRow['id'], SQLITE3_INTEGER);
                        $mapResult = $mapTagStmt->execute();
                        if ($mapResult) $mapResult->finalize();
                        $mapTagStmt->reset();
                        $mapTagStmt->clear();
                    }
                }
            }
            $updated++;
        }

        foreach ([$findStmt, $deleteTagsStmt, $insertTagStmt, $findTagStmt, $mapTagStmt] as $stmt) $stmt->close();
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        throw $e;
    }
    if ($updated > 0) publicOverviewCacheInvalidate();
    return ['updated' => $updated, 'not_found' => $notFound, 'errors' => $errors];
}

function questionApiTableExists(SQLite3 $db, string $schema, string $table): bool {
    $row = dbFetchOne($db, "SELECT 1 FROM {$schema}.sqlite_master WHERE type='table' AND name=? LIMIT 1", [$table]);
    return (bool)$row;
}

function questionApiLogRejectedDelete(SQLite3 $db, array $apiKey, $requestedIds, string $message): int {
    $ids = is_array($requestedIds) ? $requestedIds : [];
    $encoded = json_encode($ids, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) $encoded = '[]';
    dbQuery($db, "INSERT INTO main.question_api_delete_logs
        (api_key_id,api_key_name,api_key_prefix,client_ip,requested_ids,requested_count,status,error_message,completed_at)
        VALUES(?,?,?,?,?,?,'failed',?,CURRENT_TIMESTAMP)", [
        (int)$apiKey['id'],
        (string)$apiKey['name'],
        (string)$apiKey['key_prefix'],
        questionApiClientIp(),
        $encoded,
        count($ids),
        mb_substr($message, 0, 1000, 'UTF-8'),
    ]);
    return (int)$db->lastInsertRowID();
}

function questionApiBatchDelete(SQLite3 $db, array $ids, array $apiKey): array {
    if (count($ids) > 100) throw new InvalidArgumentException('单次最多删除 100 道题目');

    $normalizedIds = [];
    foreach ($ids as $id) {
        $id = filter_var($id, FILTER_VALIDATE_INT);
        if ($id === false || $id <= 0) throw new InvalidArgumentException('question_ids 必须是正整数数组');
        $normalizedIds[$id] = true;
    }
    $normalizedIds = array_keys($normalizedIds);
    if (!$normalizedIds) throw new InvalidArgumentException('question_ids 不能为空');

    $jsonFlags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;
    dbQuery($db, "INSERT INTO main.question_api_delete_logs
        (api_key_id,api_key_name,api_key_prefix,client_ip,requested_ids,requested_count,status)
        VALUES(?,?,?,?,?,?,'started')", [
        (int)$apiKey['id'],
        (string)$apiKey['name'],
        (string)$apiKey['key_prefix'],
        questionApiClientIp(),
        json_encode($normalizedIds, $jsonFlags),
        count($normalizedIds),
    ]);
    $logId = (int)$db->lastInsertRowID();

    try {
        $placeholders = implode(',', array_fill(0, count($normalizedIds), '?'));
        $rows = dbFetchAll($db, "SELECT id FROM qdb.questions WHERE id IN ({$placeholders})", $normalizedIds);
        $foundIds = array_map(static fn(array $row): int => (int)$row['id'], $rows);
        $foundMap = array_fill_keys($foundIds, true);
        $notFoundIds = array_values(array_filter($normalizedIds, static fn(int $id): bool => !isset($foundMap[$id])));

        $db->exec('BEGIN IMMEDIATE');
        if ($foundIds) {
            $foundPlaceholders = implode(',', array_fill(0, count($foundIds), '?'));
            if (questionApiTableExists($db, 'main', 'ai_conversations') && questionApiTableExists($db, 'main', 'ai_messages')) {
                dbQuery($db, "DELETE FROM main.ai_messages WHERE conversation_id IN (
                    SELECT id FROM main.ai_conversations WHERE question_id IN ({$foundPlaceholders})
                )", $foundIds);
            }
            $relatedTables = [
                ['qdb', 'paper_questions'],
                ['main', 'exam_answers'],
                ['main', 'question_tags'],
                ['main', 'knowledge_question_links'],
                ['main', 'knowledge_answers'],
                ['main', 'wrong_book'],
                ['main', 'lesson_question_links'],
                ['main', 'ai_conversations'],
            ];
            foreach ($relatedTables as [$schema, $table]) {
                if (questionApiTableExists($db, $schema, $table)) {
                    dbQuery($db, "DELETE FROM {$schema}.{$table} WHERE question_id IN ({$foundPlaceholders})", $foundIds);
                }
            }
            if (questionApiTableExists($db, 'main', 'exam_attempts') && questionApiTableExists($db, 'main', 'exam_answers')) {
                dbQuery($db, 'DELETE FROM main.exam_attempts WHERE id NOT IN (SELECT DISTINCT attempt_id FROM main.exam_answers)', []);
            }
            dbQuery($db, "DELETE FROM qdb.questions WHERE id IN ({$foundPlaceholders})", $foundIds);
        }
        $db->exec('COMMIT');

        dbQuery($db, "UPDATE main.question_api_delete_logs
            SET deleted_ids=?,deleted_count=?,not_found_ids=?,not_found_count=?,status='completed',completed_at=CURRENT_TIMESTAMP
            WHERE id=?", [
            json_encode($foundIds, $jsonFlags),
            count($foundIds),
            json_encode($notFoundIds, $jsonFlags),
            count($notFoundIds),
            $logId,
        ]);
        if ($foundIds) publicOverviewCacheInvalidate();
        return [
            'request_log_id' => $logId,
            'deleted' => count($foundIds),
            'deleted_ids' => $foundIds,
            'not_found' => count($notFoundIds),
            'not_found_ids' => $notFoundIds,
        ];
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        try {
            dbQuery($db, "UPDATE main.question_api_delete_logs
                SET status='failed',error_message=?,completed_at=CURRENT_TIMESTAMP WHERE id=?", [
                mb_substr($e->getMessage(), 0, 1000, 'UTF-8'),
                $logId,
            ]);
        } catch (Throwable $ignored) {}
        throw $e;
    }
}
