<?php
/**
 * /api.php action 白名单校验 / 生成工具
 *
 * 用法（在项目根目录执行）：
 *   php tools/action-registry-check.php           # 校验 public/php/core/23_action_registry.php 与源码是否一致
 *   php tools/action-registry-check.php --write   # 按源码重新生成 actions 列表（保留 long_running）
 *
 * 扫描来源：
 *   1. public/php 下所有 PHP 文件中 switch ($action) 的顶层 case 标签
 *   2. *ActionHandles() 中 in_array($action, [...]) 的字符串列表（含 static $list = [...]）
 *   3. public/php/core/*.php 中 $action === 'xxx' 的内联动作（record_visit / qr_image / ...）
 *
 * 退出码：0 一致；1 不一致（CI / pre-commit 可接入）。
 */

$root = dirname(__DIR__);
$registryPath = $root . '/public/php/core/23_action_registry.php';
$phpRoot = $root . '/public/php';
$write = in_array('--write', $argv ?? [], true);

/** 读取源码（去空白/注释后的 token 流） */
function arcTokens(string $file): array {
    $toks = token_get_all((string)file_get_contents($file));
    $out = [];
    foreach ($toks as $t) {
        if (is_array($t)) {
            if (in_array($t[0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)) continue;
            $out[] = [$t[0], $t[1]];
        } else {
            $out[] = [0, $t];
        }
    }
    return $out;
}

/** 从一段 token 中提取 switch ($action) 的顶层 case 字符串 */
function arcSwitchCases(array $tokens): array {
    $cases = [];
    $n = count($tokens);
    for ($i = 0; $i < $n; $i++) {
        if ($tokens[$i][0] !== T_SWITCH) continue;
        $j = $i + 1;
        $expr = '';
        while ($j < $n && $tokens[$j][1] !== '{') { $expr .= $tokens[$j][1]; $j++; }
        if (!str_contains($expr, '$action')) continue;
        $depth = 0;
        for ($m = $j; $m < $n; $m++) {
            $v = $tokens[$m][1];
            if ($v === '{') { $depth++; continue; }
            if ($v === '}') { $depth--; if ($depth === 0) break; continue; }
            if ($depth === 1 && $tokens[$m][0] === T_CASE) {
                $p = $m + 1;
                if ($p < $n && $tokens[$p][0] === T_CONSTANT_ENCAPSED_STRING) {
                    $cases[] = substr($tokens[$p][1], 1, -1);
                }
            }
        }
    }
    return $cases;
}

/** 从函数体中提取 ActionHandles 接受的 action（in_array 列表 / static $list / $action === '...'） */
function arcHandlesLiterals(array $body): array {
    $out = [];
    $n = count($body);
    for ($i = 0; $i < $n; $i++) {
        // in_array($action, [ ... ])
        if ($body[$i][0] === T_STRING && $body[$i][1] === 'in_array') {
            $depth = 0;
            $hasAction = false;
            $lits = [];
            for ($j = $i + 1; $j < $n; $j++) {
                $v = $body[$j][1];
                if ($v === '(') $depth++;
                elseif ($v === ')') { $depth--; if ($depth === 0) break; }
                if ($v === '$action') $hasAction = true;
                if ($body[$j][0] === T_CONSTANT_ENCAPSED_STRING) {
                    $lits[] = substr($body[$j][1], 1, -1);
                }
            }
            if ($hasAction) {
                foreach ($lits as $lit) $out[] = $lit;
            }
        }
        // static $list = [ 'a', 'b' ];
        if ($body[$i][0] === T_STATIC && $i + 2 < $n && $body[$i + 1][1] === '$list' && $body[$i + 2][1] === '=') {
            $j = $i + 3;
            if ($j < $n && $body[$j][1] === '[') {
                $depth = 0;
                for (; $j < $n; $j++) {
                    $v = $body[$j][1];
                    if ($v === '[') $depth++;
                    elseif ($v === ']') { $depth--; if ($depth === 0) break; }
                    if ($body[$j][0] === T_CONSTANT_ENCAPSED_STRING) {
                        $out[] = substr($body[$j][1], 1, -1);
                    }
                }
            }
        }
    }
    return $out;
}

// ---------- 收集源码中的 action ----------
$found = [];
$files = [];
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($phpRoot));
foreach ($it as $f) {
    if ($f->isFile() && str_ends_with($f->getFilename(), '.php')) $files[] = $f->getPathname();
}
sort($files);

foreach ($files as $file) {
    $tokens = arcTokens($file);
    $n = count($tokens);

    foreach (arcSwitchCases($tokens) as $a) $found[$a] = true;

    // 定位所有 *ActionHandles 函数并解析函数体
    for ($i = 0; $i < $n; $i++) {
        if ($tokens[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1;
        if ($j >= $n || $tokens[$j][0] !== T_STRING) continue;
        $name = $tokens[$j][1];
        if (!str_ends_with($name, 'ActionHandles')) continue;
        $k = $j + 1;
        while ($k < $n && $tokens[$k][1] !== '{') $k++;
        if ($k >= $n) continue;
        $depth = 0;
        $body = [];
        for ($m = $k; $m < $n; $m++) {
            $body[] = $tokens[$m];
            if ($tokens[$m][1] === '{') $depth++;
            elseif ($tokens[$m][1] === '}') { $depth--; if ($depth === 0) break; }
        }
        foreach (arcHandlesLiterals($body) as $a) $found[$a] = true;
    }
}

// 内联动作：core/*.php 中 $action === 'xxx'
foreach (glob($phpRoot . '/core/*.php') as $file) {
    $tokens = arcTokens($file);
    $n = count($tokens);
    for ($i = 0; $i + 2 < $n; $i++) {
        if ($tokens[$i][1] === '$action' && $tokens[$i + 1][0] === T_IS_IDENTICAL
            && $tokens[$i + 2][0] === T_CONSTANT_ENCAPSED_STRING) {
            $lit = substr($tokens[$i + 2][1], 1, -1);
            if ($lit !== '' && preg_match('/^[a-z][a-z0-9_]{1,63}$/', $lit)) $found[$lit] = true;
        }
    }
}

$foundKeys = array_keys($found);
sort($foundKeys);

// ---------- 与注册表比对 ----------
$registry = require $registryPath;
$current = array_keys($registry['actions'] ?? []);
sort($current);

$missing = array_values(array_diff($foundKeys, $current)); // 源码有、白名单没有
$stale = array_values(array_diff($current, $foundKeys));   // 白名单有、源码没有

echo "源码 action: " . count($foundKeys) . "，白名单: " . count($current) . "\n";
if (!$missing && !$stale) {
    echo "OK: 白名单与源码一致\n";
    exit(0);
}

if ($missing) echo "白名单缺失（会被 404 拦截，必须补上）:\n  - " . implode("\n  - ", $missing) . "\n";
if ($stale) echo "白名单多余（源码已无此 action，建议删除）:\n  - " . implode("\n  - ", $stale) . "\n";

if (!$write) {
    echo "\n运行 php tools/action-registry-check.php --write 可自动重写 actions 列表\n";
    exit(1);
}

// ---------- --write：重写注册表（保留 long_running，过滤已不存在的 action） ----------
$longRunning = array_values(array_intersect(array_keys($registry['long_running'] ?? []), $foundKeys));
sort($longRunning);

$out = "<?php\n";
$out .= "/**\n";
$out .= " * /api.php 合法 action 白名单（唯一事实来源）\n";
$out .= " *\n";
$out .= " * 本文件由 tools/action-registry-check.php --write 生成，请勿手工编辑；\n";
$out .= " * 新增/删除 action 后运行该脚本并提交。供 core/00_action_gate.php 在会话/数据库/扫描之前校验。\n";
$out .= " * long_running：允许超过普通接口默认 CPU 上限（API_MAX_EXECUTION_TIME）的长任务 action。\n";
$out .= " */\n\n";
$out .= "return [\n    'actions' => [\n";
foreach ($foundKeys as $a) $out .= "        '" . $a . "' => true,\n";
$out .= "    ],\n\n    'long_running' => [\n";
foreach ($longRunning as $a) $out .= "        '" . $a . "' => true,\n";
$out .= "    ],\n];\n";

if (@file_put_contents($registryPath, $out) === false) {
    fwrite(STDERR, "写入失败: $registryPath\n");
    exit(1);
}
echo "已重写 $registryPath（actions " . count($foundKeys) . "，long_running " . count($longRunning) . "）\n";
exit(0);
