/* ============================================================
 * 学补 v1.2 集成层（enhance.js）
 * 在不破坏既有「模型 / 概念热身 / 知识串联」接口与 DOM 契约的前提下，追加：
 *   P0-01 概念驱动题库（20 概念 × 4 题，按概念去重的掌握口径、错因映射与解析）
 *   P1-03 首屏渐进（pdf-range 已在 pdfbook.js 接入）+ SW 离线缓存（保存整本入口）
 *   P1-04 进度 v3（conceptAttempts/conceptMastery/reviews/history/reading/tombstones）
 *         + 导出/导入 JSON + 阅读位置自动恢复 + 对账指标（概念/页面/章节三口径）
 *   P1-05 文字阅读版 DOM、模型文字说明与键盘旋转、弹窗 inert + 焦点圈定、跳转链接
 *   P2-06 专业学习路径（7 微单元）、错题本、间隔复习（1/3/7/14 天 Leitner）
 *   P0-02 模型问题反馈入口（本地保存 + 可导出）
 * ============================================================ */
(function (root) {
  var X = root.Xuebu;
  if (!X || !X.App) return;
  var App = X.App, D = X.DATA;
  var CB = X.ConceptBank, PS = X.ProgressStore, SP = X.StudyPlan, SN = X.SearchNorm, Off = X.Offline;
  var STORE_V3 = 'xuebu-3dbook-progress-v3';
  var STORE_REPORTS = 'xuebu-model-reports-v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function readJSON(k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { App.state.storageWarned = true; return false; } }

  // ---------- 全局 v3 存储（本标签页内唯一真源；App.state.attempts/correct 保持同步）----------
  var store = null;
  var cqFeedback = {};        // 核心题作答反馈（qid → {given, correct, at}），仅当前会话展示用
  var cqVariant = {};         // 概念当前展示的变式索引（换一道）
  var planTab = 'path';       // 学习弹窗当前页签
  var planRole = 'self';
  var conceptFilter = '';
  var conceptOnlyTodo = false;
  var suppressBridgeEmit = 0;

  function nowMs() { return Date.now(); }

  function initStoreFromDisk() {
    var v3raw = readJSON(STORE_V3);
    var base = PS.normalize(v3raw || {});
    if (App.state.correct && Object.keys(App.state.correct).length) {
      var cur = { correct: App.state.correct, attempts: App.state.attempts, revision: App.state.revision || 0, updatedAt: App.state.updatedAt || 0 };
      base = PS.merge(cur, base);
      base.revision = Math.max(base.revision, App.state.revision || 0);
    }
    store = base;
    syncStoreToState();
  }

  function syncStoreToState() {
    if (!store) return;
    App.state.correct = store.correct;
    App.state.attempts = store.attempts;
    App.state.conceptAttempts = store.conceptAttempts;
    App.state.conceptMastery = store.conceptMastery;
    App.state.reviews = store.reviews;
    App.state.history = store.history;
    App.state.reading = store.reading;
    App.state.tombstones = store.tombstones;
    App.state.revision = store.revision;
    App.state.updatedAt = store.updatedAt;
  }

  function persistStore(skipBridge) {
    if (!store) return null;
    store = PS.normalize(store);
    store.revision = (store.revision || 0) + 1;
    store.updatedAt = nowMs();
    var ok = writeJSON(STORE_V3, store);
    syncStoreToState();
    // 同时把 v2 格式写回旧键，保证直接读旧 key 的工具/第三方也能拿到最新 correct
    try {
      localStorage.setItem('xuebu-3dbook-progress-v2', JSON.stringify({
        schemaVersion: 2, revision: store.revision, updatedAt: store.updatedAt,
        correct: store.correct, attempts: store.attempts
      }));
    } catch (e) { }
    if (!skipBridge && X.Bridge && X.Bridge.emitProgress) {
      suppressBridgeEmit++;
      try { X.Bridge.emitProgress(); } finally { setTimeout(function () { suppressBridgeEmit = Math.max(0, suppressBridgeEmit - 1); }, 0); }
    }
    return store;
  }

  // 包装 App.saveProgress：旧代码（含测试直接写 App.state.correct/attempts 后调 saveProgress）仍能落库且合并回 v3
  var origSaveProgress = App.saveProgress.bind(App);
  App.saveProgress = function () {
    var r = origSaveProgress();
    if (!store) initStoreFromDisk();
    // 从 App.state 读回热身改动（本端最新）
    if (App.state.attempts) {
      for (var k in App.state.attempts) {
        if (!Object.prototype.hasOwnProperty.call(App.state.attempts, k)) continue;
        var a = App.state.attempts[k];
        if (!store.attempts[k] || (a.lastAt || 0) >= (store.attempts[k].lastAt || 0)) {
          store.attempts[k] = { count: a.count || 0, lastCorrect: !!a.lastCorrect, lastAt: a.lastAt || 0, firstCorrectAt: a.firstCorrectAt || 0, lastCorrectAt: a.lastCorrectAt || 0, lastGiven: a.lastGiven };
        }
      }
    }
    // 以 attempts.lastCorrect 为事实基准；同时兼容外部脚本直接给 state.correct[k]=true（verify_embed 用法）的写法
    var nextCorrect = {};
    for (var k2 in store.attempts) if (store.attempts[k2] && store.attempts[k2].lastCorrect) nextCorrect[k2] = true;
    var directCorrect = App.state.correct || {};
    for (var k3 in directCorrect) {
      if (!Object.prototype.hasOwnProperty.call(directCorrect, k3) || !directCorrect[k3] || nextCorrect[k3]) continue;
      if (store.attempts[k3] && store.attempts[k3].lastCorrect === false) continue; // 明确答错过，不被旧布尔覆盖
      nextCorrect[k3] = true;
      store.attempts[k3] = { count: 1, lastCorrect: true, lastAt: nowMs(), firstCorrectAt: nowMs(), lastCorrectAt: nowMs() };
    }
    store.correct = nextCorrect;
    persistStore(true);
    if (X.Bridge && X.Bridge.emitProgress && suppressBridgeEmit === 0) X.Bridge.emitProgress();
    return r;
  };

  // 外部（宿主）下发进度：v1 correct 覆盖/合并 或 v2/v3 progress 对象合并
  App.applyExternalProgress = function (opts) {
    opts = opts || {};
    if (!store) initStoreFromDisk();
    if (suppressBridgeEmit === 0) { /* keep flag explicit */ }
    var incoming = store;
    if (opts.progress && typeof opts.progress === 'object') {
      incoming = opts.progress;
    } else if (opts.correct && typeof opts.correct === 'object') {
      var map = {};
      for (var k in opts.correct) { if (Object.prototype.hasOwnProperty.call(opts.correct, k) && opts.correct[k]) map[k] = true; }
      if (opts.merge) {
        var merged = PS.clone(store); for (var k2 in map) merged.correct[k2] = true;
        incoming = merged;
      } else {
        var next = PS.clone(store);
        next.correct = {}; next.attempts = {}; next.quizFeedback = {};
        incoming = next;
        for (var mk in map) { incoming.correct[mk] = true; incoming.attempts[mk] = { count: 1, lastCorrect: true, lastAt: nowMs(), firstCorrectAt: nowMs(), lastCorrectAt: nowMs() }; }
      }
    } else if (opts.reset) {
      var z = PS.normalize({});
      z.tombstones.resetAt = nowMs(); z.updatedAt = nowMs();
      incoming = z;
    }
    var mergedOut = PS.merge(store, incoming);
    store = mergedOut;
    App.state.quizFeedback = {};
    cqFeedback = {};
    persistStore(true);
    if (App.updateMasteryUI) App.updateMasteryUI();
    if (App.renderActiveTab) App.renderActiveTab();
    if (X.Bridge && X.Bridge.emitProgress) X.Bridge.emitProgress();
    return store;
  };

  // ---------- 重置护栏与撤销（沿用原确认弹窗 + toast 撤销，补充概念记录与墓碑一致性）----------
  function hookResetConfirm() {
    var origConfirmDialog = App.confirmDialog;
    App.confirmDialog = function (title, text, okLabel, onOk) {
      var isReset = /重置学习进度/.test(String(title || ''));
      if (isReset) {
        var nC = store ? Object.keys(store.correct).length : 0;
        var nA = store ? Object.keys(store.attempts).length : 0;
        var nCM = store ? Object.keys(store.conceptMastery).length : 0;
        text = '将清除 ' + nC + ' 条热身答对记录与 ' + nA + ' 条作答尝试' + (nCM ? '，以及 ' + nCM + ' 条核心概念掌握记录' : '') + '，并广播给已接入的宿主。重置前会自动保存快照（可撤销），并向其它设备同步重置标记防止旧进度「复活」。';
        var self = this;
        return origConfirmDialog.call(this, title, text, okLabel, function () {
          onOk(); // 原逻辑：保存 undoSnapshot 并清空热身
          if (store) {
            var prevResetAt = (store.tombstones && store.tombstones.resetAt) || 0;
            if (self.state.undoSnapshot) self.state.undoSnapshot.prevResetAt = prevResetAt;
            var snap = self.state.undoSnapshot || {};
            snap.conceptAttempts = PS.clone(store.conceptAttempts);
            snap.conceptMastery = PS.clone(store.conceptMastery);
            snap.reviews = PS.clone(store.reviews);
            snap.history = (store.history || []).slice();
            self.state.undoSnapshot = snap;
            writeJSON('xuebu-3dbook-undo-v3', snap);
            var z = PS.normalize({});
            z.tombstones.resetAt = nowMs(); z.updatedAt = z.tombstones.resetAt;
            store = z;
            persistStore(false);
          }
        });
      }
      return origConfirmDialog.apply(this, arguments);
    };
    // 完整接管撤销（不依赖会先删掉 undo key 的原实现，也不让墓碑过滤掉刚恢复的 lastAt）：
    App.undoReset = function () {
      var snap = this.state.undoSnapshot || readJSON('xuebu-3dbook-undo-v3');
      if (!snap || !snap.correct) { try { snap = readJSON('xuebu-3dbook-progress-v2-undo'); } catch (e) { } }
      if (!snap || !snap.correct) { this.showToast('没有可撤销的重置。'); return; }
      if (!store) initStoreFromDisk();
      var restored = PS.normalize(snap); // 在清墓碑状态下归一化，避免被墓碑误杀
      restored.tombstones = { resetAt: snap.prevResetAt || 0 };
      restored.revision = (store.revision || 0) + 1;
      restored.updatedAt = nowMs();
      // 先临时把墓碑置 0 做一次清洗，再写回 prevResetAt
      var clean = PS.normalize(Object.assign({}, restored, { tombstones: { resetAt: 0 } }));
      clean.tombstones = { resetAt: snap.prevResetAt || 0 };
      store = clean;
      this.state.undoSnapshot = null;
      this.state.quizFeedback = {};
      try { localStorage.removeItem('xuebu-3dbook-undo-v3'); localStorage.removeItem('xuebu-3dbook-progress-v2-undo'); } catch (e) { }
      persistStore(false);
      this.updateMasteryUI(); this.renderActiveTab();
      this.showToast('已撤销重置，恢复 ' + Object.keys(this.state.correct).length + ' 条热身答对记录。');
    };
  }

  // ---------- 概念掌握与练习逻辑 ----------
  function conceptMasteredCount() {
    if (!store || !CB) return 0;
    var n = 0;
    CB.CONCEPTS.forEach(function (c) { var m = store.conceptMastery[c.id]; if (m && m.mastered) n++; });
    return n;
  }

  App.conceptStats = function () {
    if (!store || !CB) return { concept: { mastered: 0, total: 0 }, page: { mastered: 0, total: 0 }, chapter: { fullMastered: 0, avgPct: 0, total: 0 } };
    var conceptMastered = conceptMasteredCount(), conceptTotal = CB.CONCEPTS.length;
    // 页面口径：本页有高置信核心概念命中时，按这些概念中已掌握比例（对账：页面全覆盖 = 页面涉及概念全部已掌握）
    var pageFull = 0, pageTotal = 0;
    var pageStatsCache = D._conceptPageStats;
    if (!pageStatsCache) {
      pageStatsCache = D.pages.map(function (p) { return { page: p.idx, concepts: CB.conceptsForPage(p, 2) }; });
      D._conceptPageStats = pageStatsCache;
    }
    pageStatsCache.forEach(function (row) {
      if (!row.concepts.length) return;
      pageTotal++;
      var all = true;
      for (var i = 0; i < row.concepts.length; i++) { var m = store.conceptMastery[row.concepts[i]]; if (!(m && m.mastered)) { all = false; break; } }
      if (all) pageFull++;
    });
    // 章节口径：56 章中「章内关联概念全部已掌握」的章节数；以及平均掌握度
    var chMap = {};
    D.pages.forEach(function (p, i) {
      var row = pageStatsCache[i]; if (!row || !row.concepts.length) return;
      var key = p.chapter || ('ch' + p.ch);
      (chMap[key] = chMap[key] || {}) && row.concepts.forEach(function (c) { chMap[key][c] = true; });
    });
    var chTotal = 0, chFull = 0, sumPct = 0;
    for (var ck in chMap) {
      if (!Object.prototype.hasOwnProperty.call(chMap, ck)) continue;
      chTotal++;
      var ids = Object.keys(chMap[ck]), cm = 0;
      ids.forEach(function (cid) { var m = store.conceptMastery[cid]; if (m && m.mastered) cm++; });
      sumPct += (ids.length ? cm / ids.length : 0);
      if (ids.length && cm === ids.length) chFull++;
    }
    return {
      concept: { mastered: conceptMastered, total: conceptTotal },
      page: { mastered: pageFull, total: pageTotal },
      chapter: { fullMastered: chFull, avgPct: chTotal ? Math.round(sumPct / chTotal * 100) : 0, total: chTotal }
    };
  };

  App.conceptMasteredCount = conceptMasteredCount;

  function conceptVariantIndex(cid, pageIdx) {
    var list = CB.questionsForConcept(cid);
    var base = (pageIdx * 7 + (cqVariant[cid] || 0)) % Math.max(1, list.length);
    return base;
  }

  function pickAnswerLink(q, given) {
    // 优先错因跳转（错题关联模型）；否则回退概念锚点页
    var t = CB.wrongLinkTarget(q, given);
    if (t && t.kind === 'model') {
      if (D.models[t.id]) return { kind: 'model', id: t.id, label: '关联模型：' + (D.models[t.id].cn || D.models[t.id].name) };
      var found = null;
      for (var k in D.models) { if (D.models[k].localRef === t.id) { found = D.models[k]; break; } }
      if (found) return { kind: 'model', id: found.id, label: '关联模型：' + (found.cn || found.name) };
    }
    var pageIdx = CB.anchorOf(q.conceptId, D.pages);
    if (pageIdx >= 0) return { kind: 'page', page: pageIdx, label: '回到教材：P' + (pageIdx + 1) + ' ' + String(D.pages[pageIdx].title || '').slice(0, 22) };
    return null;
  }

  App.answerConcept = function (qid, given, opts) {
    opts = opts || {};
    var q = CB.questionById(qid); if (!q) return null;
    var correct = CB.checkAnswer(q, given);
    var at = nowMs();
    // 1) 题目维度尝试记录（细粒度、保留每一次计数）
    var ca = store.conceptAttempts[q.id] || { count: 0, lastCorrect: false, lastAt: 0, firstCorrectAt: 0, lastCorrectAt: 0 };
    ca.count += 1; ca.lastGiven = String(given); ca.lastCorrect = !!correct; ca.lastAt = at;
    if (correct) { if (!ca.firstCorrectAt) ca.firstCorrectAt = at; ca.lastCorrectAt = at; }
    store.conceptAttempts[q.id] = ca;

    // 2) 概念维度掌握（核心：按概念去重，间隔/迁移口径）
    var cid = q.conceptId;
    var prev = store.conceptMastery[cid];
    var m = prev ? PS.clone(prev) : { correct: false, attempts: 0, firstCorrectAt: 0, lastCorrectAt: 0, lastAt: 0, lastCorrect: false, transferPassed: false, mastered: false, masteredAt: 0 };
    var priorCount = m.attempts || 0;
    m.attempts = priorCount + 1;
    m.lastCorrect = !!correct; m.correct = !!correct; m.lastAt = at;
    if (correct) {
      if (!m.firstCorrectAt) m.firstCorrectAt = at;
      m.lastCorrectAt = at;
      if (q.level === 'apply' && priorCount >= 1) m.transferPassed = true;
    }
    m = PS.recalcMastery(m);
    store.conceptMastery[cid] = m;

    // 3) 间隔复习调度（答错入错题本 box 0，立即到期；答对升盒 1/3/7/14 天）
    if (SP && SP.reviewAfterAnswer) store.reviews[cid] = SP.reviewAfterAnswer(store.reviews[cid], !!correct, at);

    // 4) 作答历史（导出/同步用）
    store.history = [{ cid: cid, qid: q.id, correct: !!correct, at: at, level: q.level, mode: opts.mode || 'quiz' }].concat(store.history || []).slice(0, PS.HISTORY_MAX);

    cqFeedback[q.id] = { given: given, correct: correct, at: at };
    persistStore(true);
    updateConceptMini();
    if (App.state.activeTab === 'quiz') App.renderQuizTab(true);
    if ($('planModal') && !$('planModal').classList.contains('hidden')) renderPlanModal();
    if (opts.toast !== false) {
      if (correct) App.showToast(m.mastered ? ('✓ 回答正确 ·「' + CB.getConcept(cid).label + '」已达成掌握口径') : ('✓ 回答正确 · 再隔日答对或在「应用」层新情境答对后计为「已掌握」'), 3800);
      else App.showToast('✗ 回答错误 · 已收入错题本（解析与常见误解已展开）', 3600);
    }
    return { correct: correct, mastered: m.mastered, mastery: m };
  };

  function updateConceptMini() {
    var el = $('conceptMini'); if (!el || !CB) return;
    el.textContent = '核心概念 ' + conceptMasteredCount() + '/' + CB.CONCEPTS.length + ' 已掌握';
  }

  function levelLabel(l) { return l === 'remember' ? '回忆' : (l === 'understand' ? '理解' : '应用'); }

  function renderConceptCardHtml(q, qi) {
    var fb = cqFeedback[q.id];
    var m = store.conceptMastery[q.conceptId];
    var masteredBadge = (m && m.mastered && !(fb && !fb.correct)) ? '<span class="cq-mast">✓ 已掌握</span>' : '<span class="cq-mast cq-todo">' + (m && m.attempts ? '待掌握（间隔/迁移）' : '未作答') + '</span>';
    var cname = CB.getConcept(q.conceptId) ? CB.getConcept(q.conceptId).label : q.conceptId;
    var html = '<div class="cq-card' + (fb ? (fb.correct ? ' cq-correct' : ' cq-wrong') : '') + '" data-cqid="' + q.id + '">';
    html += '<div class="cq-meta"><span class="cq-tag">' + (q.type === 'single' ? '单选' : q.type === 'judge' ? '判断' : '填空') + '</span><span class="cq-tag cq-' + q.level + '">' + levelLabel(q.level) + ' · 难度' + q.difficulty + '</span>' + masteredBadge + '</div>';
    html += '<div class="cq-stem">' + esc(q.stem) + '</div>';
    if (q.type === 'single') {
      html += '<div class="cq-opts">';
      q.options.forEach(function (opt, oi) {
        var cls = 'cq-opt';
        if (fb) { cls += ' disabled'; if (oi === q.answer) cls += ' cq-right'; else if (Number(fb.given) === oi) cls += ' cq-bad'; }
        html += '<button type="button" class="' + cls + '" data-cq-opt="' + oi + '" ' + (fb ? 'disabled' : '') + '><span class="cq-letter">' + 'ABCD'[oi] + '</span><span>' + esc(opt) + '</span></button>';
      });
      html += '</div>';
    } else if (q.type === 'judge') {
      html += '<div class="cq-opts" style="flex-direction:row">';
      [['true', '✓ 正确'], ['false', '✗ 错误']].forEach(function (pair) {
        var val = pair[0] === 'true', cls = 'cq-opt';
        if (fb) { if (val === q.answer) cls += ' cq-right'; else if ((fb.given === 'true') === val) cls += ' cq-bad'; }
        html += '<button type="button" style="flex:1" class="' + cls + '" data-cq-opt="' + pair[0] + '" ' + (fb ? 'disabled' : '') + '>' + pair[1] + '</button>';
      });
      html += '</div>';
    } else {
      html += '<div class="cq-fill-row"><input class="cq-fill-in" type="text" placeholder="输入答案后按回车或提交" value="' + (fb ? esc(fb.given) : '') + '" ' + (fb ? 'disabled' : '') + ' aria-label="核心题填空答案"><button type="button" class="cq-fill-btn" data-cq-submit="1" ' + (fb ? 'disabled' : '') + '>提交</button></div>';
    }
    if (fb) {
      html += '<div class="cq-fb ' + (fb.correct ? 'cq-ok' : 'cq-err') + '" role="status">';
      html += '<div class="cq-fb-title">' + (fb.correct ? '✓ 回答正确' : '✗ 回答错误') + '</div>';
      if (!fb.correct) html += '<div><b>正确答案：</b>' + esc(CB.answerText(q)) + '</div>';
      html += '<div><b>解析：</b>' + esc(q.explanation) + '</div>';
      if (!fb.correct && q.misconception) html += '<div class="cq-fb-mis"><b>常见误解：</b>' + esc(q.misconception) + '</div>';
      var tgt = !fb.correct ? pickAnswerLink(q, fb.given) : pickAnswerLink(q, fb.given);
      html += '<div class="cq-fb-btns"><button type="button" class="cq-mini-btn" data-cq-retry="' + q.id + '">' + (fb.correct ? '再练一次' : '重新作答本题') + '</button>';
      if (tgt) html += '<button type="button" class="cq-mini-btn cq-jump" data-cq-jump="' + esc(tgt.kind === 'model' ? ('model:' + tgt.id) : ('page:' + tgt.page)) + '">' + esc(tgt.label) + ' →</button>';
      html += '</div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderConceptSection(pageIndex, page) {
    var cidList = CB.conceptsForPage(page, 2);
    var html = '<div class="cq-box" id="conceptBox">';
    html += '<div class="cq-head"><span class="cq-title">核心概念精练 · 概念口径</span><span class="cq-badge">' + CB.REVIEW_STATUS + ' · 试点</span></div>';
    if (!cidList.length) {
      html += '<p class="cq-hint">本页为概述/过渡页，未匹配到高置信核心概念（不强行错配题面）。你可以从下方推荐概念开始，或打开「学习路径」按微单元系统练习。</p>';
      html += '<div class="cq-concepts"><button type="button" class="cq-chip" data-open-plan-concept="hybridization">杂化与几何</button><button type="button" class="cq-chip" data-open-plan-concept="resonance">共振与共轭</button><button type="button" class="cq-chip" data-open-plan-concept="sn1-sn2">SN1 / SN2</button><button type="button" class="cq-chip" data-open-plan-concept="carbonyl-addition">羰基加成</button></div>';
      html += '<div class="cq-summary"><span>概念掌握口径：20 个核心概念（同一概念变式不重复计数）</span><button type="button" class="cq-mini-btn" data-open-plan="concept">全部 20 个概念 →</button></div></div>';
      return html;
    }
    html += '<div class="cq-concepts">';
    cidList.forEach(function (cid) {
      var m = store.conceptMastery[cid];
      html += '<button type="button" class="cq-chip' + (m && m.mastered ? ' mastered' : '') + '" data-open-plan-concept="' + cid + '" title="在题库浏览器中查看该概念全部 4 道题">' + esc(CB.getConcept(cid).label) + '</button>';
    });
    html += '</div>';
    html += '<p class="cq-hint">题目绑定稳定概念 ID（不按页复制）：答对一次后，<b>间隔 ≥24h 再答对</b>或<b>在「应用」层新情境答对</b>才标记「已掌握」。当前题源为 AI 起草 + 规则一致性复核（provisional，待教师确认）。</p>';
    cidList.forEach(function (cid) {
      var qs = CB.questionsForConcept(cid);
      var idx = conceptVariantIndex(cid, pageIndex);
      var q = qs[idx];
      html += '<div class="cq-variant-bar" style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#4d7066;margin:4px 0 5px"><span>' + esc(CB.getConcept(cid).label) + ' · 变式 ' + (idx + 1) + '/' + qs.length + '</span><button type="button" class="cq-mini-btn" data-cq-next-variant="' + cid + '">换一道变式 ↻</button></div>';
      html += renderConceptCardHtml(q, idx);
    });
    html += '<div class="cq-summary"><span>已掌握核心概念 <b>' + conceptMasteredCount() + '</b> / ' + CB.CONCEPTS.length + '</span><button type="button" class="cq-mini-btn" data-open-plan="concept">题库浏览 / 专项练习 →</button></div>';
    html += '</div>';
    return html;
  }

  // 包装 renderQuizTab：保留原有全部 DOM 与 q-card 结构（验收契约），追加核心概念精练块
  var origRenderQuizTab = App.renderQuizTab;
  App.renderQuizTab = function (keepScroll) {
    origRenderQuizTab.apply(this, arguments);
    var el = $('tab-quiz'); if (!el || !CB) return;
    var tmp = document.createElement('div'); tmp.innerHTML = renderConceptSection(this.state.activePage, D.pages[this.state.activePage]);
    el.appendChild(tmp.firstChild);
    var origUpdateQuizBadge = App.updateQuizBadge;
    // 小角标补充概念掌握数（仍保留热身 m/n，避免破坏既有断言读取方式）
  };

  // 概念模型相关页面：若本页引用了某概念，则允许从模型面板打开该概念练习
  App.jumpToConcept = function (cid, opts) {
    opts = opts || {};
    if (!CB.getConcept(cid)) return;
    openPlanModal('concept', cid);
  };

  // 包装 updateMasteryUI 同步右上角概念小标
  var origUpdateMasteryUI = App.updateMasteryUI;
  App.updateMasteryUI = function () {
    origUpdateMasteryUI.apply(this, arguments);
    updateConceptMini();
  };

  // ---------- 模型文字说明（P1-05 等价信息） ----------
  App.modelTextDescription = function (m) {
    if (!m) return '';
    var prov = X.Provenance ? X.Provenance.of(m) : { label: '教学模型', hint: '' };
    var out = [];
    out.push('<p><b>' + esc(m.cn || '') + '（' + esc(m.name || '') + '）</b> · 类型：' + (m.type === 'molecule' ? '3D 分子模型' : '3D 实验/谱图模型') + ' · 分子式/组成：' + esc(m.formula || '—') + '</p>');
    out.push('<p><b>来源与精度：</b>' + esc(prov.label) + '。' + esc(prov.hint || '') + '</p>');
    if (m.type === 'molecule' && m.graph && m.graph.a) {
      var a = m.graph.a, b = m.graph.b || [];
      var elems = {};
      a.forEach(function (at) { var el = at[0]; elems[el] = (elems[el] || 0) + 1; });
      var elStr = Object.keys(elems).map(function (k) { return k + '×' + elems[k]; }).join('、');
      var orderName = function (o) { o = Number(o); return (o === 1.5 || o === 1.6) ? '芳香键' : o === 2 ? '双键' : o === 3 ? '三键' : '单键'; };
      out.push('<p><b>空间组成：</b>显式原子 ' + a.length + ' 个（' + esc(elStr) + '），化学键 ' + b.length + ' 条。</p>');
      var bondsText = b.slice(0, 12).map(function (bd) { var i1 = bd[0], i2 = bd[1]; var e1 = a[i1] ? a[i1][0] : '?', e2 = a[i2] ? a[i2][0] : '?'; return e1 + (i1 + 1) + '—' + e2 + (i2 + 1) + '（' + orderName(bd[2] || 1) + '）'; });
      out.push('<p><b>连接关系（前 12 条）：</b>' + esc(bondsText.join('、')) + (b.length > 12 ? ' 等' : '') + '。</p>');
      out.push('<p><b>几何区间：</b>' + esc(m.metrics && m.metrics.length >= 3 ? (m.metrics[1].value + ' 键长；' + m.metrics[2].value + ' 键角') : '见上方关键数据') + '。</p>');
      out.push('<p><b>观察要点（文字分步）：</b>① 先确定中心原子与配位原子（价层电子对数决定电子几何）；② 沿最长键或对称轴转动模型观察成键方向（四面体约 109.5°、平面三角 120°、直线 180°）；③ 观察是否存在孤对电子挤压、双键/芳香环平面、手性中心四个不同基团。</p>');
    } else {
      var comps = m.components || [];
      out.push('<p><b>组件构成：</b>' + comps.length + ' 个可交互部件：' + esc(comps.map(function (c) { return c.name + '（' + (c.role || '') + '）'; }).join('、') || '见组件列表') + '。</p>');
      if (m.equation) out.push('<p><b>核心方程式：</b>' + esc(m.equation) + '</p>');
      out.push('<p><b>动态过程文字流程：</b>① 准备阶段：确认各容器/电极/旋塞就位，回路（或加热、滴定通路）初始断开；② 启动：点击「开始演示」后，驱动因素（电势差 / 酒精灯加热 / 滴定液位差）建立；③ 过程：微观粒子（电子/气泡/液滴）沿预设路径运动并伴随读数或颜色变化；④ 终点/终止：达到平衡或设定的终点判据，关闭开关（或旋塞、酒精灯）停止演示。</p>');
    }
    out.push('<p><b>键盘等价操作：</b>在模型上或检视台内按 ←/→ 左右旋转、↑/↓ 上下翻转、+/- 缩放、空格启停演示、R 复位；每个部件也可在下方「组件 / 谱峰」列表用按钮直接选中查看原理。</p>');
    return out.join('');
  };

  function wrapRenderModelTab() {
    var orig = App.renderModelTab;
    App.renderModelTab = function (keepScroll) {
      orig.apply(this, arguments);
      var el = $('tab-model'); if (!el) return;
      var id = this.state.selectedId, m = id ? D.models[id] : null;
      if (!m) return;
      var det = document.createElement('details');
      det.className = 'model-text-desc';
      det.innerHTML = '<summary>文字版模型说明（无障碍等价信息 / 结构关系 / 键盘操作）</summary><div class="mtd-body">' + App.modelTextDescription(m) + '</div>';
      // 放到原理卡片附近
      var pc = el.querySelector('.principle-card');
      if (pc && pc.parentNode) pc.parentNode.insertBefore(det, pc.nextSibling);
      else el.appendChild(det);
      // 来源问题反馈按钮
      if (!el.querySelector('.prov-report-link')) {
        var pr = document.createElement('button');
        pr.type = 'button'; pr.className = 'prov-report-link'; pr.setAttribute('data-report-model', id);
        pr.textContent = '报告此模型问题';
        var ph = el.querySelector('.prov-box, .prov-detail');
        if (ph && ph.parentNode) ph.parentNode.insertBefore(pr, ph.nextSibling);
        else el.insertBefore(pr, el.firstChild && el.firstChild.nextSibling ? el.firstChild.nextSibling : null);
      }
    };
  }

  // ---------- 弹窗 DOM 注入 + 焦点圈定 + inert ----------
  function ensureModals() {
    if ($('planModal')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div id="planModal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="planTitle">' +
        '<div class="plan-card">' +
          '<div class="modal-head"><div><span class="eyebrow">LEARNING PATH &amp; MASTERY</span><h2 id="planTitle">学习路径 · 概念题库 · 错题与进度</h2></div><button id="planClose" class="icon-close" type="button" aria-label="关闭学习弹窗">✕</button></div>' +
          '<div class="plan-tabs" role="tablist" aria-label="学习管理分区">' +
            '<button type="button" class="plan-tab active" role="tab" data-plan-tab="path">学习路径</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="concept">核心题库</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="wrong">错题本</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="review">间隔复习</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="data">进度与数据</button>' +
          '</div>' +
          '<div id="planBody" class="plan-body"></div>' +
        '</div>' +
      '</div>' +
      '<div id="textReadModal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="trTitle">' +
        '<div class="tr-card">' +
          '<div class="modal-head" style="padding:14px 22px 10px;border-bottom:1px solid #eee6d6"><div><span class="eyebrow">SEMANTIC TEXT VIEW</span><h2 id="trTitle" style="margin:2px 0 0;font-size:18px">文字阅读版</h2></div>' +
            '<div style="display:flex;gap:6px;align-items:center"><button id="trPrev" class="cq-mini-btn" type="button">← 上页</button><button id="trNext" class="cq-mini-btn" type="button">下页 →</button><button id="trClose" class="icon-close" type="button" aria-label="关闭文字阅读版">✕</button></div></div>' +
          '<div id="trBody" class="tr-body"></div>' +
        '</div>' +
      '</div>' +
      '<input type="file" id="progressFileInput" accept="application/json,.json" style="position:absolute;left:-9999px;width:1px;height:1px" aria-label="选择进度 JSON 文件">';
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

    $('planClose').addEventListener('click', function () { closeModalA11y($('planModal')); });
    $('planModal').addEventListener('click', function (e) { if (e.target === $('planModal')) closeModalA11y($('planModal')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-plan-tab]'), function (b) {
      b.addEventListener('click', function () { planTab = b.getAttribute('data-plan-tab'); renderPlanModal(); });
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var all = Array.prototype.slice.call(document.querySelectorAll('[data-plan-tab]'));
        var i = all.indexOf(b); var ni = (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
        e.preventDefault(); e.stopPropagation(); all[ni].click(); all[ni].focus();
      });
    });
    $('planBody').addEventListener('click', onPlanClick);
    $('planBody').addEventListener('change', function (e) {
      if (e.target && e.target.id === 'conceptFilterSelect') { conceptFilter = e.target.value || ''; renderPlanModal(); }
      if (e.target && e.target.id === 'onlyTodoChk') { conceptOnlyTodo = !!e.target.checked; renderPlanModal(); }
    });
    $('planBody').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.classList.contains('cq-fill-in')) {
        e.preventDefault(); var c = e.target.closest('[data-cqid]'); submitConceptFill(c);
      }
    });
    $('trClose').addEventListener('click', function () { closeModalA11y($('textReadModal')); });
    $('textReadModal').addEventListener('click', function (e) { if (e.target === $('textReadModal')) closeModalA11y($('textReadModal')); });
    $('trPrev').addEventListener('click', function () { App.goToPage(Math.max(0, App.state.activePage - 1), { openTab: App.state.activeTab, quiet: true }); renderTextReadModal(); });
    $('trNext').addEventListener('click', function () { App.goToPage(Math.min(D.pages.length - 1, App.state.activePage + 1), { openTab: App.state.activeTab, quiet: true }); renderTextReadModal(); });
    $('progressFileInput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var mode = e.target._mode || App._pendingImportMode || 'merge';
      App._pendingImportMode = null; e.target._mode = null;
      var reader = new FileReader();
      reader.onload = function () {
        try { importProgressText(String(reader.result || ''), mode); }
        catch (err) { App.showToast('导入失败：' + (err && err.message || err), 5000); }
        e.target.value = '';
      };
      reader.onerror = function () { App.showToast('读取文件失败', 4000); };
      reader.readAsText(f);
    });
    // 顶部「学习」按钮
    var bp = $('btnPlan'); if (bp) bp.addEventListener('click', function () { openPlanModal(planTab); });
    // 面板底部：文字阅读版 + 概念掌握
    var foot = document.querySelector('.panel-foot');
    if (foot && !$('btnTextRead')) {
      foot.innerHTML = '<span class="foot-dot"></span><span id="footInfo">离线可用 · v1.2</span>　<button id="btnTextRead" type="button" style="border:0;background:none;color:#126c5d;text-decoration:underline;cursor:pointer;font:inherit;font-weight:600;padding:0 2px">文字阅读版</button>';
      $('btnTextRead').addEventListener('click', function () { openTextReadModal(); });
    }
    if (X.Provenance) { /* ok */ }
  }

  function focusablesIn(rootEl) {
    if (!rootEl) return [];
    return Array.prototype.filter.call(rootEl.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'), function (el) {
      return !el.closest('.hidden') && el.offsetParent !== null;
    });
  }

  var activeModals = [];
  function setBackgroundInert(on) {
    var app = $('app');
    if (app) { try { app.inert = !!on; } catch (e) { } if (on) app.setAttribute('aria-hidden', 'true'); else app.removeAttribute('aria-hidden'); }
  }
  function openModalA11y(el) {
    if (!el) return;
    var already = !el.classList.contains('hidden');
    if (!already) { activeModals = activeModals.filter(function (m) { return m !== el; }); activeModals.push(el); }
    el._returnFocus = document.activeElement;
    el.classList.remove('hidden');
    setBackgroundInert(true);
    setTimeout(function () { var f = focusablesIn(el); if (f.length) { try { (el.querySelector('.icon-close') || f[0]).focus(); } catch (e) { } } }, 30);
  }
  function closeModalA11y(el) {
    if (!el) return;
    el.classList.add('hidden');
    activeModals = activeModals.filter(function (m) { return m !== el; });
    var top = activeModals[activeModals.length - 1];
    setBackgroundInert(!!top);
    if (!top) {
      try { if (el._returnFocus && el._returnFocus.focus) el._returnFocus.focus(); } catch (e) { }
      App.hideHoverTip && App.hideHoverTip();
    }
  }

  // 捕获阶段统一拦截弹窗期间的 Tab 圈定、方向键防背景翻页、Esc 关闭、检视台键盘操作
  function bindA11yKeys() {
    window.addEventListener('keydown', function (e) {
      var top = activeModals[activeModals.length - 1];
      if (!top) {
        // 非弹窗且焦点在 document.body / canvas 上时：t 键打开文字阅读版；非输入态不干扰其它快捷键
        var tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && (e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (App.egg && App.egg.openState) return;
          e.preventDefault(); openTextReadModal();
        }
        return;
      }
      if (e.key === 'Tab') {
        var f = focusablesIn(top); if (!f.length) { e.preventDefault(); return; }
        var cur = document.activeElement, i = f.indexOf(cur);
        var ni;
        if (e.shiftKey) ni = (i <= 0) ? f.length - 1 : i - 1;
        else ni = (i < 0 || i === f.length - 1) ? 0 : i + 1;
        e.preventDefault(); e.stopPropagation(); f[ni].focus();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (top === $('inspectModal')) App.closeInspector();
        else if (top === $('tocModal')) App.closeModal($('tocModal'));
        else if (top === $('confirmModal')) App.closeConfirm();
        else closeModalA11y(top);
        return;
      }
      // 检视台：方向键旋转、+/- 缩放、空格演示、r 复位
      if (top === $('inspectModal')) {
        var ins = App.inspect;
        if (!ins) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault(); e.stopPropagation();
          ins.userRotated = true;
          if (e.key === 'ArrowLeft') ins.rot.y -= 0.16;
          if (e.key === 'ArrowRight') ins.rot.y += 0.16;
          if (e.key === 'ArrowUp') ins.rot.x = Math.max(-1.25, ins.rot.x - 0.14);
          if (e.key === 'ArrowDown') ins.rot.x = Math.min(1.25, ins.rot.x + 0.14);
          announceInspectState(ins);
          return;
        }
        if (e.key === '+' || e.key === '=') { e.preventDefault(); e.stopPropagation(); ins.zoom = Math.max(0.55, Math.min(2.2, ins.zoom * 0.92)); announceInspectState(ins); return; }
        if (e.key === '-' || e.key === '_') { e.preventDefault(); e.stopPropagation(); ins.zoom = Math.max(0.55, Math.min(2.2, ins.zoom * 1.08)); announceInspectState(ins); return; }
        if (e.key === 'r' || e.key === 'R') { e.preventDefault(); e.stopPropagation(); App.resetInspect(); return; }
        if (e.key === ' ' && ins.api && ins.api.toggle) { e.preventDefault(); e.stopPropagation(); ins.api.toggle(); App.updateInspectDemo(); return; }
        return;
      }
      // 其它弹窗：方向键/空格/PageDown 不翻动背后的书
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'PageUp' || e.key === 'PageDown' || e.key === '0') {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') e.stopPropagation(); return; }
        e.stopPropagation();
      }
    }, true);
  }

  function announceInspectState(ins) {
    var deg = function (r) { return Math.round(((r * 180 / Math.PI) % 360 + 360) % 360); };
    var tip = $('inspectTip');
    if (tip && ins) {
      var desc = '<span>当前朝向：绕纵轴 ' + deg(ins.rot.y) + '° · 俯仰 ' + Math.round(ins.rot.x * 180 / Math.PI) + '°</span><span>缩放 ' + Math.round(100 / ins.zoom) + '%</span><span>键盘：方向键旋转 · +/− 缩放 · R 复位</span>';
      tip.innerHTML = desc;
    }
  }

  // 让原生 openModal/closeModal/openInspector/closeInspector 也走 inert + 焦点圈定
  function hookNativeModals() {
    var oOpenModal = App.openModal, oCloseModal = App.closeModal;
    App.openModal = function (el) {
      var r = oOpenModal.apply(this, arguments);
      if (el && !el.classList.contains('hidden')) {
        activeModals = activeModals.filter(function (m) { return m !== el; }); activeModals.push(el);
        el._returnFocus = this._modalReturn || el._returnFocus;
        setBackgroundInert(true);
      }
      return r;
    };
    App.closeModal = function (el) {
      var r = oCloseModal.apply(this, arguments);
      activeModals = activeModals.filter(function (m) { return m !== el; });
      setBackgroundInert(activeModals.length > 0);
      return r;
    };
    var oOpenInspector = App.openInspector, oCloseInspector = App.closeInspector;
    App.openInspector = function (id) {
      var r = oOpenInspector.apply(this, arguments);
      var m = $('inspectModal');
      if (m && !m.classList.contains('hidden')) {
        activeModals = activeModals.filter(function (x) { return x !== m; }); activeModals.push(m);
        m._returnFocus = this._inspectReturn || m._returnFocus;
        setBackgroundInert(true);
        // 检视台添加「当前模型文字说明」与键盘提示
        if ($('inspectInfo') && !$('inspectInfo').querySelector('.model-text-desc')) {
          var model = D.models[id];
          if (model) {
            var det = document.createElement('details'); det.className = 'model-text-desc'; det.open = true;
            det.innerHTML = '<summary>当前模型文字说明（含空间组成 / 连接关系 / 键盘操作）</summary><div class="mtd-body">' + App.modelTextDescription(model) + '</div>';
            $('inspectInfo').insertBefore(det, $('inspectInfo').firstChild);
          }
        }
      }
      return r;
    };
    App.closeInspector = function () {
      var r = oCloseInspector.apply(this, arguments);
      activeModals = activeModals.filter(function (m) { return m !== $('inspectModal'); });
      setBackgroundInert(activeModals.length > 0);
      return r;
    };
    var oCloseConfirm = App.closeConfirm;
    App.closeConfirm = function () {
      var r = oCloseConfirm.apply(this, arguments);
      activeModals = activeModals.filter(function (m) { return m !== $('confirmModal'); });
      setBackgroundInert(activeModals.length > 0);
      return r;
    };
    // confirmDialog 由 app.js 调用并直接 modal.classList.remove('hidden')，所以在 confirmDialog 外再包一层同步 inert
    var origCD2 = App.confirmDialog;
    App.confirmDialog = function (title, text, okLabel, onOk) {
      var r = origCD2.call(this, title, text, okLabel, function () {
        activeModals = activeModals.filter(function (m) { return m !== $('confirmModal'); });
        setBackgroundInert(activeModals.length > 0);
        return onOk && onOk();
      });
      var cm = $('confirmModal');
      if (cm && !cm.classList.contains('hidden')) {
        activeModals = activeModals.filter(function (m) { return m !== cm; }); activeModals.push(cm);
        cm._returnFocus = document.activeElement;
        setBackgroundInert(true);
      }
      return r;
    };
  }

  // ---------- 文字阅读版（语义 DOM） ----------
  function openTextReadModal() {
    ensureModals();
    renderTextReadModal();
    openModalA11y($('textReadModal'));
  }
  function renderTextReadModal() {
    var idx = App.state.activePage || 0, page = D.pages[idx]; if (!page) return;
    $('trTitle').textContent = '文字阅读版 · PDF 第 ' + (idx + 1) + ' 页';
    var raw = String(page.txt || '').replace(/&#(\d+);/g, function (_, n) { try { return String.fromCharCode(+n); } catch (e) { return ''; } });
    var lines = raw.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var html = '<div class="tr-meta">章节：<b>' + esc(page.chapter || '') + '</b> · 小节：' + esc(page.section || '') + ' · PDF 第 ' + (idx + 1) + ' / ' + D.pages.length + ' 页　<button type="button" class="cq-mini-btn" data-tr-quiz="1">前往本页习题</button></div>';
    html += '<h3 style="margin:4px 0 12px;font-size:19px;color:#0e5f57">' + esc(page.title || page.section || '第 ' + (idx + 1) + ' 页') + '</h3>';
    if (!lines.length) html += '<p>（本页文字层为空，请以原书图版或原图对照查看。）</p>';
    lines.forEach(function (l) {
      var isHead = l.length <= 38 && !/[。，；：,]$/.test(l);
      html += '<p class="tr-line' + (isHead ? ' tr-head' : '') + '">' + esc(l) + '</p>';
    });
    // 本页插图文字替代说明
    var figs = page.figs || [];
    if (figs.length) {
      html += '<h4 style="margin:14px 0 6px;color:#0e5f57">本页插图（图表替代文本）</h4><ul>';
      figs.slice(0, 10).forEach(function (f, fi) {
        html += '<li style="margin-bottom:4px">插图 ' + (fi + 1) + '：结构式 ' + esc(f.f || 'M') + '，约含 ' + (f.n || (f.a && f.a.length ? '' : '')) + ' 处矢量键线 <button type="button" class="cq-mini-btn" data-tr-model="' + esc('lf_' + idx + '_' + fi) + '">在 3D 模型中打开</button></li>';
      });
      html += '</ul>';
    }
    $('trBody').innerHTML = html;
    $('trBody').scrollTop = 0;
    $('trBody').onclick = function (e) {
      var m = e.target.closest('[data-tr-model]');
      if (m) { var mid = m.getAttribute('data-tr-model'); closeModalA11y($('textReadModal')); App.showFigure(idx, parseInt(mid.split('_').pop(), 10)); return; }
      if (e.target.closest('[data-tr-quiz]')) { closeModalA11y($('textReadModal')); App.setActivePage(idx, { openTab: 'quiz' }); App.setTab('quiz'); }
    };
  }

  // ---------- 学习路径 / 题库浏览 / 错题本 / 复习 / 进度数据 弹窗 ----------
  function openPlanModal(tab, focusConcept) {
    ensureModals();
    planTab = tab || 'path';
    if (focusConcept) { conceptFilter = focusConcept; }
    openModalA11y($('planModal'));
    renderPlanModal();
  }
  App.openPlanModal = openPlanModal;
  App.openTextReadModal = openTextReadModal;

  function renderPlanModal() {
    var modal = $('planModal'); if (!modal || modal.classList.contains('hidden')) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-plan-tab]'), function (b) {
      var on = b.getAttribute('data-plan-tab') === planTab;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var body = $('planBody');
    if (planTab === 'path') body.innerHTML = renderPathHtml();
    else if (planTab === 'concept') body.innerHTML = renderConceptLibHtml();
    else if (planTab === 'wrong') body.innerHTML = renderWrongHtml();
    else if (planTab === 'review') body.innerHTML = renderReviewHtml();
    else body.innerHTML = renderDataHtml();
  }

  function renderPathHtml() {
    var P = (SP && SP.PATHS && SP.PATHS[0]) || null; if (!P) return '<div class="plan-empty">学习路径模块未加载</div>';
    var prog = SP.pathProgress(store, P);
    var role = (P.roles || []).filter(function (r) { return r.id === planRole; })[0] || P.roles[0];
    var html = '<div class="plan-intro"><b>' + esc(P.title) + '</b><br>' + esc(P.summary) + '<div class="plan-bar"><i style="width:' + prog.pct + '%"></i></div><div style="font-size:12px;color:#23685a">核心概念掌握进度：<b>' + prog.mastered + ' / ' + prog.total + '</b>（' + prog.pct + '%）· 角色：' + esc(role.label) + '</div></div>';
    html += '<div class="role-row"><span>使用场景：</span>' + (P.roles || []).map(function (r) { return '<button type="button" class="role-btn' + (r.id === role.id ? ' active' : '') + '" data-plan-role="' + r.id + '">' + esc(r.label) + '</button>'; }).join('') + '<span style="font-size:11.5px;color:#6a7f76">' + esc(role.tip) + '</span></div>';
    var unitObjs = P.units.map(function (u) { var pr = SP.pathProgress(store, { units: [u] }); return { u: u, pr: pr }; });
    unitObjs.forEach(function (row, i) {
      var u = row.u, pr = row.pr;
      html += '<div class="unit-card' + (pr.pct === 100 ? ' plan-done' : '') + '" id="unit_' + u.id + '">';
      html += '<div class="unit-top"><span class="unit-title">单元 ' + (i + 1) + ' · ' + esc(u.title) + '</span><span class="unit-time">约 ' + u.minutes + ' 分钟 · 已掌握 ' + pr.mastered + '/' + pr.total + (pr.pct === 100 ? ' ✓' : '') + '</span></div>';
      html += '<div class="unit-goal"><b>学习目标：</b>' + esc(u.goal) + '</div>';
      html += '<div class="unit-task"><b>3D 探究任务：</b>' + esc(u.task) + (u.prereq && u.prereq.length ? '<br><b>先修：</b>' + u.prereq.map(function (pid) { var pu = P.units.filter(function (x) { return x.id === pid; })[0]; return pu ? pu.title : pid; }).join('、') : '<br><b>先修：</b>无（起点单元）') + '</div>';
      html += '<div class="unit-actions">';
      var anchorPg = CB.anchorOf(u.concepts[0], D.pages);
      if (anchorPg >= 0) html += '<button type="button" class="cq-mini-btn" data-goto-page="' + anchorPg + '">阅读教材 P' + (anchorPg + 1) + ' →</button>';
      if (u.anchorModel && D.models[u.anchorModel]) html += '<button type="button" class="cq-mini-btn" data-goto-model="' + u.anchorModel + '">打开 3D 模型 →</button>';
      u.concepts.forEach(function (cid) {
        var c = CB.getConcept(cid); if (!c) return;
        var m = store.conceptMastery[cid];
        html += '<button type="button" class="cq-chip' + (m && m.mastered ? ' mastered' : '') + '" data-cq-practice="' + cid + '">' + (m && m.mastered ? '✓ ' : '') + esc(c.label) + '</button>';
      });
      html += '<button type="button" class="cq-mini-btn cq-jump" data-unit-quiz="' + u.id + '">开始本单元精练 →</button></div></div>';
    });
    return html;
  }

  function renderConceptLibHtml() {
    var list = CB.CONCEPTS.filter(function (c) {
      if (conceptFilter) {
        var kw = SN ? SN.compact(conceptFilter) : conceptFilter.toLowerCase();
        var cc = SN ? SN.compact(c.id + c.label) : (c.id + c.label).toLowerCase();
        if (cc.indexOf(kw) < 0 && c.id !== conceptFilter) return false;
      }
      if (conceptOnlyTodo) { var m = store.conceptMastery[c.id]; if (m && m.mastered) return false; }
      return true;
    });
    var html = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">';
    html += '<select id="conceptFilterSelect" aria-label="按概念筛选" style="height:34px;border-radius:8px;border:1px solid #cfe3da;padding:0 8px;font-size:12px;max-width:100%">';
    html += '<option value="">全部 20 个核心概念（' + conceptMasteredCount() + '/20 已掌握）</option>';
    CB.CONCEPTS.forEach(function (c) { html += '<option value="' + c.id + '"' + (conceptFilter === c.id ? ' selected' : '') + '>' + esc(c.label) + '（' + (store.conceptMastery[c.id] && store.conceptMastery[c.id].mastered ? '已掌握' : '未掌握') + '）</option>'; });
    html += '</select>';
    html += '<label style="font-size:12px;color:#3f5b52"><input type="checkbox" id="onlyTodoChk" ' + (conceptOnlyTodo ? 'checked' : '') + '> 只看未掌握</label>';
    html += '<button type="button" class="cq-mini-btn" data-clear-concept-filter="1">清除筛选</button></div>';
    html += '<p class="cq-hint" style="margin-bottom:10px">掌握口径（区别于概念热身）：同一概念有 4 道变式，重复答对同一题面不会虚增分母。判定「已掌握」需：<b>最近一次作答正确</b> 且（在「应用」层新情境答对 <b>或</b> 距首次答对间隔 ≥24 小时再次答对）。</p>';
    if (!list.length) return html + '<div class="plan-empty">没有符合条件的概念。</div>';
    list.forEach(function (c) {
      html += '<div style="margin-bottom:12px"><div style="font-weight:700;font-size:13px;color:#0f5f57;margin-bottom:6px">' + esc(c.label) + '　<span style="font-size:11px;font-weight:400;color:#6d847b">' + (store.conceptMastery[c.id] && store.conceptMastery[c.id].mastered ? '✓ 已掌握' : '未掌握') + '</span></div>';
      CB.questionsForConcept(c.id).forEach(function (q, i) { html += '<div style="font-size:10px;color:#6b8178;margin:-4px 0 4px">#' + (i + 1) + ' · ' + levelLabel(q.level) + ' · 难度 ' + q.difficulty + '</div>' + renderConceptCardHtml(q, i); });
      html += '</div>';
    });
    return html;
  }

  function renderWrongHtml() {
    var list = SP.wrongBook(store);
    var html = '<div class="plan-intro">答错的核心概念会自动进入「错题本」（Leitner 盒 0），答对后按 <b>1 → 3 → 7 → 14 天</b>间隔安排复习；再次答错则退回盒 0 并累计错误次数。当前错题概念 <b>' + list.length + '</b> 个。</div>';
    if (!list.length) return html + '<div class="plan-empty">🎉 错题本是空的！去「学习路径」或「核心题库」做几道核心概念题，答错的会自动汇总到这里。<br><br><button type="button" class="cq-mini-btn" data-open-plan="concept">去练核心概念题 →</button></div>';
    list.forEach(function (w) {
      var c = CB.getConcept(w.cid); if (!c) return;
      html += '<div class="wb-row"><div class="wb-main"><b>' + esc(c.label) + '</b><span>累计答错 ' + (w.lapses || 0) + ' 次 · 可立即重练</span></div><div class="imp-actions"><button type="button" class="cq-mini-btn cq-jump" data-cq-practice="' + c.id + '">立即重练 →</button></div></div>';
    });
    return html;
  }

  function renderReviewHtml() {
    var now = nowMs();
    var due = SP.dueAll(store, now), up = SP.upcoming(store, now, 14);
    var html = '<div class="plan-intro">间隔复习排程（简化 Leitner）：答对一次升一级盒子，到期时间为 <b>1 / 3 / 7 / 14 天</b>。到期复习可在列表里直接作答，也可一次做全部到期概念（间隔巩固模式）。</div>';
    html += '<div class="section-label" style="font-weight:700;margin:8px 0;color:#0e5f57">今日到期复习（' + due.length + '）</div>';
    if (!due.length) html += '<div class="plan-empty">今天没有到期的间隔复习项目。刚答错的概念在「错题本」中，刚答对的概念会在 1–14 天后到期。</div>';
    due.forEach(function (cid) {
      var c = CB.getConcept(cid), r = store.reviews[cid]; if (!c || !r) return;
      html += '<div class="rv-row"><div class="wb-main"><b>' + esc(c.label) + '</b><span>当前盒子 L' + r.box + ' · 应复习时间 ' + new Date(r.dueAt).toLocaleString() + '</span></div><button type="button" class="cq-mini-btn" data-cq-practice="' + cid + '">去复习 →</button></div>';
    });
    html += '<div class="section-label" style="font-weight:700;margin:14px 0 8px;color:#0e5f57">未来 14 天复习预告（' + up.length + '）</div>';
    up.forEach(function (u) {
      var c = CB.getConcept(u.cid); if (!c) return;
      html += '<div class="rv-row"><div class="wb-main"><b>' + esc(c.label) + '</b><span>盒子 L' + u.box + ' · ' + new Date(u.dueAt).toLocaleDateString() + ' 到期</span></div><button type="button" class="cq-mini-btn" data-cq-practice="' + u.cid + '">提前练习</button></div>';
    });
    return html;
  }

  function renderDataHtml() {
    var stats = App.conceptStats();
    var snap = store;
    var reps = readJSON(STORE_REPORTS) || [];
    var html = '<div class="imp-stats">' +
      '<div class="imp-stat"><b>' + stats.concept.mastered + ' / ' + stats.concept.total + '</b><span>概念口径：已掌握不同概念</span></div>' +
      '<div class="imp-stat"><b>' + stats.page.mastered + ' / ' + stats.page.total + '</b><span>页面口径：页内概念全掌握的页数</span></div>' +
      '<div class="imp-stat"><b>' + stats.chapter.fullMastered + ' / ' + stats.chapter.total + '</b><span>章节口径：章内概念全掌握的章数（均分 ' + stats.chapter.avgPct + '%）</span></div>' +
      '<div class="imp-stat"><b>' + Object.keys(snap.correct).length + ' / 3681</b><span>热身答对（旧模板题，仅参考）</span></div>' +
      '</div>';
    html += '<div class="imp-card"><h4>v3 进度详情（schemaVersion 3 · revision ' + snap.revision + '）</h4><p>题目尝试记录（热身）：' + Object.keys(snap.attempts).length + ' 题　·　核心题作答：' + Object.keys(snap.conceptAttempts).length + ' 题　·　概念记录：' + Object.keys(snap.conceptMastery).length + ' 条　·　历史事件：' + (snap.history || []).length + ' 条　·　重置墓碑：' + (snap.tombstones.resetAt ? new Date(snap.tombstones.resetAt).toLocaleString() : '无') + '<br>合并规则：按 itemId / conceptId 合并、同项取最新尝试时间（lastAt）而不丢较新记录；重置写入时间墓碑，旧设备晚同步也不会让已重置数据复活。可在独立标签页之间导入导出测试合并。</p>' +
      '<div class="imp-actions"><button type="button" class="cq-mini-btn" data-exp="download">下载进度 JSON 备份</button><button type="button" class="cq-mini-btn" data-exp="merge">合并导入 JSON</button><button type="button" class="cq-mini-btn" data-exp="overwrite">覆盖式导入 JSON</button><button type="button" class="cq-mini-btn" data-exp="copy">复制进度文本到剪贴板</button></div>' +
      '<textarea id="impText" placeholder="也可以直接粘贴进度 JSON（来自 exportText），点击右侧按钮执行合并或覆盖：" style="width:100%;height:78px;margin-top:8px;border-radius:8px;border:1px solid #d8e6df;padding:8px;font-size:11px;font-family:monospace"></textarea>' +
      '<div class="imp-actions" style="margin-top:6px"><button type="button" class="cq-mini-btn" data-exp="paste-merge">合并输入框内容</button><button type="button" class="cq-mini-btn" data-exp="paste-overwrite">覆盖输入框内容（已确认前会先备份）</button></div></div>';
    // 在线缓存 / 离线保存
    var unitStats = D.pdfUnitsLoader ? D.pdfUnitsLoader.getStats() : null;
    html += '<div class="imp-card"><h4>在线版渐进加载与离线缓存（P1-03）</h4><p id="offlineStatus">加载模式：<b>' + esc(D.pdfLoadMode || 'inline') + '</b> · 解析线程：<b>' + esc(D.pdfParseMode || 'main') + '</b> · 渲染档位：<b>' + esc((D.renderProfile && D.renderProfile.level) || 'high') + '</b>（超采样 ' + (X.PageRenderer ? X.PageRenderer.RES : 2) + '×，页图缓存上限 ' + (D.renderProfile ? D.renderProfile.rawMax : 6) + ' 张）。<br>' +
      (unitStats ? ('按章预切单元：共 ' + unitStats.units + ' 块（合计 ' + (unitStats.totalBytes / 1048576).toFixed(2) + ' MB）；已按需拉取 <b>' + unitStats.loadedUnits + ' 块 / ' + unitStats.mbDownloaded + ' MB</b>（占全书 ' + unitStats.pctOfBook + '%，重试 ' + unitStats.retries + ' 次）。未读取的章节不会占用网络与内存。') : (D.pdfLoader ? ('当前已向服务器请求字节：约 ' + (D.pdfLoader.getStats().netBytes / 1048576).toFixed(2) + ' MB（全书 ' + (D.pdfLoader.total / 1048576).toFixed(2) + ' MB）') : '离线单文件已内嵌全部 PDF，无需联网下载分片。')) + '</p>' +
      '<div class="imp-actions">' + ((root.__PDF_PARTS__ || root.__PDF_UNITS__) ? '<button type="button" class="cq-mini-btn cq-jump" data-offline="save">保存整本到本机缓存（在线可用）</button><button type="button" class="cq-mini-btn" data-offline="clear">清除本机离线缓存</button>' : '') + '</div></div>';
    // 模型问题报告
    html += '<div class="imp-card"><h4>模型问题反馈记录（' + reps.length + ' 条）</h4><p>在任意模型面板点击「报告此模型问题」即可记录模型 ID、页码、问题类型与说明。低置信骨架只在你主动点「展开」后才悬浮到书页上，默认保持原书插图。</p><div class="imp-actions"><button type="button" class="cq-mini-btn" data-rep="export">导出模型问题 JSON</button><button type="button" class="cq-mini-btn" data-rep="clear">清空反馈记录</button></div></div>';
    return html;
  }

  // ---------- 弹窗交互 ----------
  function submitConceptFill(card) {
    if (!card) return;
    var qid = card.getAttribute('data-cqid'), inp = card.querySelector('.cq-fill-in');
    if (qid && inp) App.answerConcept(qid, inp.value);
  }

  function startConceptPractice(cid) {
    if (!cid || !CB.getConcept(cid)) return;
    planTab = 'concept'; conceptFilter = cid; conceptOnlyTodo = false;
    openPlanModal('concept');
  }

  function startUnitPractice(uid) {
    var P = SP.PATHS[0];
    var u = P.units.filter(function (x) { return x.id === uid; })[0]; if (!u) return;
    // 跳转到单元内第一道题
    planTab = 'concept'; conceptFilter = u.concepts[0]; conceptOnlyTodo = false;
    renderPlanModal();
    setTimeout(function () { var first = $('planBody') && $('planBody').querySelector('[data-cqid]'); if (first) { try { first.scrollIntoView({ block: 'start' }); } catch (e) { } } }, 50);
  }

  function onPlanClick(e) {
    var role = e.target.closest('[data-plan-role]');
    if (role) { planRole = role.getAttribute('data-plan-role'); renderPlanModal(); return; }
    var gp = e.target.closest('[data-goto-page]');
    if (gp) { var p = +gp.getAttribute('data-goto-page'); closeModalA11y($('planModal')); App.goToPage(p, { toast: '已定位到学习单元教材页' }); return; }
    var gm = e.target.closest('[data-goto-model]');
    if (gm) { var mid = gm.getAttribute('data-goto-model'); closeModalA11y($('planModal')); App.jumpToModel(mid, { openTab: 'model' }); return; }
    var uq = e.target.closest('[data-unit-quiz]');
    if (uq) { startUnitPractice(uq.getAttribute('data-unit-quiz')); return; }
    var cp = e.target.closest('[data-cq-practice]');
    if (cp) { startConceptPractice(cp.getAttribute('data-cq-practice')); return; }
    if (e.target.closest('[data-clear-concept-filter]')) { conceptFilter = ''; conceptOnlyTodo = false; renderPlanModal(); return; }

    var retry = e.target.closest('[data-cq-retry]');
    if (retry) { delete cqFeedback[retry.getAttribute('data-cq-retry')]; renderActiveContexts(); return; }
    var nextV = e.target.closest('[data-cq-next-variant]');
    if (nextV) { var cid = nextV.getAttribute('data-cq-next-variant'); cqVariant[cid] = (cqVariant[cid] || 0) + 1; renderActiveContexts(); return; }
    var jmp = e.target.closest('[data-cq-jump]');
    if (jmp) {
      var jv = jmp.getAttribute('data-cq-jump');
      if ($('planModal') && !$('planModal').classList.contains('hidden')) closeModalA11y($('planModal'));
      if (jv.indexOf('model:') === 0) App.jumpToModel(jv.slice(6), { openTab: 'model' });
      else if (jv.indexOf('page:') === 0) App.goToPage(+jv.slice(5), { toast: '已回到教材对应小节', openTab: 'model' });
      return;
    }
    var sub = e.target.closest('[data-cq-submit]');
    if (sub) { submitConceptFill(sub.closest('[data-cqid]')); return; }
    var opt = e.target.closest('[data-cq-opt]');
    if (opt && !opt.disabled && !opt.classList.contains('disabled')) {
      var card = opt.closest('[data-cqid]'); if (!card) return;
      App.answerConcept(card.getAttribute('data-cqid'), opt.getAttribute('data-cq-opt'));
      return;
    }
    var op = e.target.closest('[data-open-plan]');
    if (op) { openPlanModal(op.getAttribute('data-open-plan') || 'concept'); return; }
    var opc = e.target.closest('[data-open-plan-concept]');
    if (opc) { conceptFilter = opc.getAttribute('data-open-plan-concept'); openPlanModal('concept'); return; }

    // 数据页按钮
    var exp = e.target.closest('[data-exp]');
    if (exp) { handleDataAction(exp.getAttribute('data-exp')); return; }
    var off = e.target.closest('[data-offline]');
    if (off) { handleOfflineAction(off.getAttribute('data-offline')); return; }
    var rp = e.target.closest('[data-rep]');
    if (rp) { handleReportAction(rp.getAttribute('data-rep')); return; }
  }

  function renderActiveContexts() {
    if (App.state.activeTab === 'quiz') App.renderQuizTab(true);
    if ($('planModal') && !$('planModal').classList.contains('hidden')) renderPlanModal();
  }

  function downloadText(name, text) {
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
      return true;
    } catch (e) { return false; }
  }

  App.exportProgress = function () { if (!store) initStoreFromDisk(); return PS.exportText(store); };
  App.importProgressText = function (text, mode) { return importProgressText(text, mode); };

  function importProgressText(text, mode) {
    if (!store) initStoreFromDisk();
    var incoming = PS.parseImported(text);
    var prevBackup = PS.clone(store);
    store = mode === 'overwrite' ? incoming : PS.merge(store, incoming);
    App.state.quizFeedback = {}; cqFeedback = {};
    persistStore(true);
    App.updateMasteryUI(); renderActiveContexts();
    App.showToast('进度导入成功（' + (mode === 'overwrite' ? '覆盖式' : '按条目合并') + '）：当前已掌握概念 ' + conceptMasteredCount() + '/20', 4500);
    return { ok: true, backup: prevBackup };
  }

  function handleDataAction(act) {
    var text = PS.exportText(store);
    if (act === 'download') { downloadText('xuebu-progress-' + new Date().toISOString().slice(0, 10) + '.json', text); App.showToast('已生成进度 JSON 下载文件。'); }
    else if (act === 'copy') {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) root.navigator.clipboard.writeText(text).then(function () { App.showToast('进度 JSON 已复制到剪贴板。'); }, function () { App.showToast('剪贴板不可用，请使用「下载备份」。'); });
      else App.showToast('当前环境不支持自动复制，请下载 JSON。');
    } else if (act === 'merge' || act === 'overwrite') {
      if ($('progressFileInput')) { $('progressFileInput')._mode = act; $('progressFileInput').click(); App._pendingImportMode = act; }
      return;
    } else if (act === 'paste-merge' || act === 'paste-overwrite') {
      var val = $('impText') ? $('impText').value : '';
      try { importProgressText(val, act === 'paste-overwrite' ? 'overwrite' : 'merge'); }
      catch (e) { App.showToast('导入失败：' + (e && e.message || e), 5000); }
    }
  }

  function handleOfflineAction(act) {
    if (!Off || !root.caches) { App.showToast('当前环境不支持 Cache Storage 离线缓存'); return; }
    if (act === 'clear') {
      Off.clearSaved().then(function () { App.showToast('已清除本机离线缓存（不影响浏览器 HTTP 缓存）。'); });
      return;
    }
    App.showToast('正在后台下载并缓存整本（约 26.6 MB），请保持页面打开…', 5000);
    var lastMsg = 0;
    Off.saveAll(function (done, total) {
      var now = Date.now();
      if (now - lastMsg > 1800 && done < total) { lastMsg = now; try { App.showToast('正在缓存整本离线… ' + done + ' / ' + total + ' 项资源', 2000); } catch (e) { } }
    }).then(function (res) {
      App.showToast('✓ 已把整本 PDF 与页面缓存到本机（' + (res.done || res.total || 0) + ' 项资源），再次打开将命中本地缓存。', 6000);
      renderPlanModal();
    }, function (err) { App.showToast('离线缓存失败：' + (err && err.message || err), 5000); });
  }

  function handleReportAction(act) {
    if (act === 'export') { downloadText('xuebu-model-reports.json', JSON.stringify(readJSON(STORE_REPORTS) || [], null, 2)); App.showToast('模型反馈 JSON 已导出。'); }
    else if (act === 'clear') { writeJSON(STORE_REPORTS, []); App.showToast('已清空模型反馈记录。'); renderPlanModal(); }
  }

  function reportModelProblem(id) {
    var m = D.models[id]; if (!m) return;
    var kind = window.prompt('问题类型（拓扑错误 / 键级错误 / 元素或氢数不对 / 空间构象不合理 / 其他），直接回车默认「其他」：', '其他');
    if (kind === null) return;
    var note = window.prompt('补充说明（可选）：', '');
    if (note === null) note = '';
    var arr = readJSON(STORE_REPORTS) || [];
    arr.push({ modelId: id, page: m.page != null ? m.page : App.state.activePage, rect: m.rect || null, local: !!m.local, kind: kind || '其他', note: String(note).slice(0, 500), at: new Date().toISOString(), build: (D.build && D.build.version) || '' });
    if (arr.length > 200) arr = arr.slice(-200);
    writeJSON(STORE_REPORTS, arr);
    App.showToast('已记录模型反馈（本机保存 ' + arr.length + ' 条，可在「学习 → 进度与数据」中导出）。', 4200);
  }

  // ---------- 阅读位置自动保存与恢复 ----------
  var lastPageSaved = -1, lastPageSaveAt = 0;
  function trackReading() {
    setInterval(function () {
      if (!App.stage || App.stage.turn || App.state.jumping) return;
      var idx = App.state.activePage;
      if (idx == null || idx < 0) return;
      if (idx !== lastPageSaved && nowMs() - lastPageSaveAt > 2500) {
        lastPageSaved = idx; lastPageSaveAt = nowMs();
        if (!store) initStoreFromDisk();
        store.reading = { page: idx, updatedAt: nowMs() };
        writeJSON(STORE_V3, store);
      }
    }, 1000);
  }

  function restoreReadingOnce() {
    if (!store || !store.reading || store.reading.page < 0 || store.reading.page >= D.pages.length) return;
    // URL 显式指定 page 时不覆盖
    try { if (new URLSearchParams(location.search).get('page')) return; } catch (e) { }
    var pg = store.reading.page;
    if (pg !== App.state.activePage) {
      setTimeout(function () { App.goToPage(pg, { openTab: 'model', quiet: true }); App.showToast('已恢复上次阅读位置：PDF 第 ' + (pg + 1) + ' 页', 3200); }, 350);
    }
  }

  // ---------- 题库质量自检（暴露给质量门禁） ----------
  App.conceptBankReport = function () {
    return {
      concepts: CB.CONCEPTS.length, questions: CB.QUESTIONS.length, version: CB.VERSION, reviewStatus: CB.REVIEW_STATUS,
      errors: CB.validate(),
      levelDist: CB.QUESTIONS.reduce(function (o, q) { o[q.level] = (o[q.level] || 0) + 1; return o; }, { remember: 0, understand: 0, apply: 0 })
    };
  };

  // ---------- 挂接到 init 前后 ----------
  var origInit = App.init;
  App.init = function () {
    if (!CB) return origInit.apply(this, arguments);
    var r = origInit.apply(this, arguments);
    if (!this.stage) return r;
    try {
      if (D.bootTiming) { D.bootTiming.appInitAt = Math.round(performance.now()); D.bootTiming.totalBootMs = D.bootTiming.appInitAt; }
      if (X.PDFRender) {
        X.PDFRender.maxConcurrentRenders = 2;
        var s0 = D.startSpread || 15, others = [2 * s0 - 1, 2 * s0 + 1].filter(function (pi) { return pi >= 0 && pi < D.pages.length; });
        setTimeout(function () { X.PDFRender.prefetch(others); }, 60);
      }
    } catch (e) { }
    initStoreFromDisk();
    App.updateMasteryUI();
    App.renderActiveTab();
    ensureModals();
    hookResetConfirm();
    wrapRenderModelTab();
    hookNativeModals();
    bindA11yKeys();
    trackReading();
    // 目录弹窗按钮补「核心题库/错题本」与「文字阅读版」直达入口
    var tocFoot = document.querySelector('.toc-foot');
    if (tocFoot && !$('btnTocConcept')) {
      var b = document.createElement('button'); b.id = 'btnTocConcept'; b.type = 'button'; b.className = 'text-btn'; b.style.marginRight = '8px';
      b.textContent = '核心题库 / 错题本';
      b.addEventListener('click', function () { closeModalA11y($('tocModal')); openPlanModal('concept'); });
      tocFoot.insertBefore(b, tocFoot.firstChild);
    }
    updateConceptMini();
    // 阅读恢复放在初始化后短暂延时（避开首屏自动模型选中动画）
    restoreReadingOnce();
    // 暴露 v3 存储（测试/诊断用）
    App.getProgressStore = function () { return store; };
    App._replaceProgressStore = function (obj) { store = PS.normalize(obj); persistStore(true); App.updateMasteryUI(); renderActiveContexts(); return store; };
    return r;
  };

  // 让 `renderQuizTab` 中核心题卡片上的按钮响应事件（事件委托直接挂到 #tab-quiz）
  document.addEventListener('click', function (e) {
    if (!CB) return;
    var rm = e.target.closest('[data-report-model]');
    if (rm) { reportModelProblem(rm.getAttribute('data-report-model')); return; }
    var host = e.target.closest('#tab-quiz .cq-box');
    if (!host) return;
    onPlanClick(e);
  });
  document.addEventListener('keydown', function (e) {
    if (!CB || e.key !== 'Enter') return;
    if (e.target && e.target.classList && e.target.classList.contains('cq-fill-in') && e.target.closest('#tab-quiz')) {
      e.preventDefault(); e.stopPropagation();
      submitConceptFill(e.target.closest('[data-cqid]'));
    }
  });

  // planBody 之外的弹窗内按键（planModal 已有 input keydown 处理）
})(window);
