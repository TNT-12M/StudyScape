<?php
/**
 * 知识点模块源码加载器
 *
 * 部署环境优先加载启动时解密的 secure 源码；
 * 本地开发没有 runtime/secure 时，才回退到仓库中的明文模块。
 */

$secureModule = dirname(__DIR__, 3) . '/runtime/secure/knowledge_actions.php';
if (is_file($secureModule)) {
    require_once $secureModule;
    return;
}

// 本地开发：没有启动解密流程时，使用仓库中的明文模块。
$plainModule = __DIR__ . '/../modules/22_knowledge_actions.php';
if (is_file($plainModule)) {
    require_once $plainModule;
    return;
}

http_response_code(503);
header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'success' => false,
    'message' => '知识点模块源码尚未解密，请使用 3 分钟密钥启动服务',
], JSON_UNESCAPED_UNICODE);
exit;
