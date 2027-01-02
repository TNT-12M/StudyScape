<?php
// API 分派入口：公共辅助函数见 core/21_router_helpers.php

if ($action) {
    try {
        // 只读接口先释放 PHP 会话文件锁，避免进入学境时并发读接口互相排队
        releaseSessionLockForReadOnlyAction((string)$action);
        // root 管理题库 API 密钥
        if (questionApiActionHandles((string)$action)) {
            questionApiAdminAction($db, (string)$action);
            exit;
        }
        // AI 答疑接口必须在 platform 分发之前注册，不进入下面的巨型 switch
        if (aiActionHandles((string)$action)) {
            aiAction($db, (string)$action);
            exit;
        }
        // 平台运营接口（platform_* / admin_platform_*）在统一分发器里处理，不进入下面的巨型 switch
        if (platformActionHandles((string)$action)) {
            platformAction($db, (string)$action);
            exit;
        }
        if (courseActionHandles((string)$action)) {
            courseAction($db, (string)$action);
            exit;
        }
        if (communityActionHandles((string)$action)) {
            communityAction($db, (string)$action);
            exit;
        }
        if (gameActionHandles((string)$action)) {
            gameAction($db, (string)$action);
            exit;
        }
        // 蛋仔实验室操作录像：上传 / 普通 HTTP 下载（微信内不能直接下载 blob）
        if (labRecordingActionHandles((string)$action)) {
            labRecordingAction($db, (string)$action);
            exit;
        }
        // 学科工具书（book_*）：立体书进度云同步
        if (bookActionHandles((string)$action)) {
            bookAction($db, (string)$action);
            exit;
        }
        // 今日学习台（study_*）只读聚合，独立分发器处理
        if (studyActionHandles((string)$action)) {
            studyAction($db, (string)$action);
            exit;
        }
        if (knowledgeActionHandles((string)$action)) {
            knowledgeAction($db, (string)$action);
            exit;
        }
        if (authActionHandles((string)$action)) {
            authAction($db, (string)$action);
            exit;
        }
        if (memberActionHandles((string)$action)) {
            memberAction($db, (string)$action);
            exit;
        }
        if (userActionHandles((string)$action)) {
            userAction($db, (string)$action);
            exit;
        }
        if (siteActionHandles((string)$action)) {
            siteAction($db, (string)$action);
            exit;
        }
        if (ocrActionHandles((string)$action)) {
            ocrAction($db, (string)$action);
            exit;
        }
        if (adminUserActionHandles((string)$action)) {
            adminUserAction($db, (string)$action);
            exit;
        }
        if (questionActionHandles((string)$action)) {
            questionAction($db, (string)$action);
            exit;
        }
        if (practiceActionHandles((string)$action)) {
            practiceAction($db, (string)$action);
            exit;
        }
        if (freePaperActionHandles((string)$action)) {
            freePaperAction($db, (string)$action);
            exit;
        }
        if (materialActionHandles((string)$action)) {
            materialAction($db, (string)$action);
            exit;
        }
        jsonOut(false, '未知操作');
    } catch (Throwable $e) {
        // 详细信息只进日志；普通用户看到通用提示，管理员保留可排查的摘要
        error_log('action ' . (string)($action ?? '') . ' failed: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
        $detail = isAdmin() ? '：' . $e->getMessage() : '';
        jsonOut(false, '服务器异常，请稍后重试' . $detail);
    }
    exit;
}
