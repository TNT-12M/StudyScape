/* ============================================================
 * 学补 · 3D 立体书 —— 应用控制器
 * 负责：面板、随堂检测、知识图谱、模型检视、蛋仔入口、目录与进度
 * ============================================================ */
(function (root) {
  var X = root.Xuebu, D = X.DATA;
  var STORE_KEY = 'xuebu-3dbook-progress-v2';
  var STORE_KEY_V1 = 'xuebu-3dbook-progress-v1';
  var STORE_KEY_UNDO = 'xuebu-3dbook-progress-v2-undo';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad2(n) { return String(n).padStart(2, '0'); }

  var App = {
    state: {
      spread: 0, activePage: 0, activeTab: 'model', selectedId: null,
      selectedComponent: null, selectedAtom: null, graphFocus: null,
      quizFeedback: {}, correct: {}, attempts: {}, revision: 0, updatedAt: 0,
      undoSnapshot: null, storageWarned: false, jumping: false, pointer: { x: 0, y: 0 }
    },
    stage: null, egg: null, inspect: null, inspectRAF: 0, hoverInfo: null,
    init: function () {
      this.loadProgress();
      var appSelf = this;
      try {
        this.stage = new X.BookStage($('sceneCanvas'), $('stage'), {
          onModelPress: this.onModelPress.bind(this),
          onModelClick: this.onModelClick.bind(this),
          onKeywordClick: this.onKeywordClick.bind(this),
          onQuizClick: this.onQuizClick.bind(this),
          onPageClick: this.onPageClick.bind(this),
          onSpreadChange: this.onSpreadChange.bind(this),
          onSwipePage: function (dir) { if (dir === 'next') appSelf.goNext(); else appSelf.goPrev(); },
          onHover: this.onHover.bind(this)
        });
      } catch (err) {
        console.error(err);
        $('loading').classList.add('hidden');
        $('webglError').classList.remove('hidden');
        $('webglErrorMsg').textContent = String(err && err.message || err);
        window.__xuebuError = String(err && err.message || err);
        return;
      }
      this.buildNav();
      this.bindUI();
      this.applyLayout();
      this.setActivePage((D.startSpread || 0) * 2, { openTab: 'model' });
      if (this.updateNav) this.updateNav();
      this.updateMasteryUI();
      var self = this;
      requestAnimationFrame(function () { requestAnimationFrame(function () { $('loading').classList.add('done'); setTimeout(function () { $('loading').style.display = 'none'; }, 600); }); });
      // 实时刷新装置演示状态（滴定终点会自动停）——降到 500ms，避免 280ms 常驻轮询在渲染忙时叠加主线程压力
      setInterval(function () { self.refreshDemoStatus(); }, 500);
      window.__xuebu = this;
      if (root.__XUEBU_BUILD__) D.build = root.__XUEBU_BUILD__;
      if (this.state.storageWarned) this.showToast('浏览器本地存储不可用：本次学习记录仅保存在内存中。', 5000);
      if (X.Bridge && X.Bridge.mount) X.Bridge.mount(this);
    },

    // ---------- 进度存储 ----------
    loadProgress: function () {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        var obj = raw ? JSON.parse(raw) : null;
        if (!obj) {
          var old = localStorage.getItem(STORE_KEY_V1);
          if (old) {
            var o = JSON.parse(old);
            if (o && o.correct) {
              obj = { schemaVersion: 2, revision: 1, updatedAt: Date.now(), correct: o.correct, attempts: {} };
              for (var mk in o.correct) if (o.correct[mk]) obj.attempts[mk] = { count: 1, lastCorrect: true, migratedV1: true };
              try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (e3) { }
            }
          }
        }
        if (obj) {
          this.state.correct = (obj.correct && typeof obj.correct === 'object') ? obj.correct : {};
          this.state.attempts = (obj.attempts && typeof obj.attempts === 'object') ? obj.attempts : {};
          this.state.revision = obj.revision || 0;
          this.state.updatedAt = obj.updatedAt || 0;
        }
        var undo = localStorage.getItem(STORE_KEY_UNDO);
        if (undo) { var u = JSON.parse(undo); if (u && u.correct) this.state.undoSnapshot = u; }
      } catch (e) { this.state.storageWarned = true; }
    },
    saveProgress: function () {
      var snap = {
        schemaVersion: 2, revision: (this.state.revision = (this.state.revision || 0) + 1), updatedAt: Date.now(),
        correct: this.state.correct, attempts: this.state.attempts
      };
      this.state.updatedAt = snap.updatedAt;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(snap)); }
      catch (e) {
        if (!this.state.storageWarned) { this.state.storageWarned = true; try { this.showToast('本地存储不可用或已满：进度仅保留在本次内存中。', 5000); } catch (e2) { } }
      }
      if (X.Bridge && X.Bridge.emitProgress) X.Bridge.emitProgress();
      return snap;
    },
    totalQuestions: function () {
      var n = 0; for (var k in D.quizzes) n += D.quizzes[k].length; return n;
    },
    masteredCount: function () {
      var n = 0; for (var k in D.quizzes) D.quizzes[k].forEach(function (q) { if (App.state.correct[q.id]) n++; }); return n;
    },
    pageMastered: function (pageIndex) {
      var page = D.pages[pageIndex], n = 0;
      (D.quizzes[page.id] || []).forEach(function (q) { if (App.state.correct[q.id]) n++; });
      return n;
    },
    updateMasteryUI: function () {
      var total = this.totalQuestions(), m = this.masteredCount();
      $('masteryText').textContent = '热身答对 ' + m + ' / ' + total;
      $('masteryBarFill').style.width = (total ? Math.round(m / total * 100) : 0) + '%';
      var self = this;
      Array.prototype.forEach.call(document.querySelectorAll('[data-spread-progress]'), function (el) {
        var s = +el.getAttribute('data-spread-progress'), done = 0, all = 0;
        D.spreads[s].pages.forEach(function (p) { done += self.pageMastered(p); all += D.quizzes[D.pages[p].id].length; });
        el.textContent = done + '/' + all;
        el.classList.toggle('complete', done === all);
      });
      this.updateQuizBadge();
    },
    updateQuizBadge: function () {
      var page = D.pages[this.state.activePage];
      var m = this.pageMastered(this.state.activePage), all = (D.quizzes[page.id] || []).length;
      if ($('quizBadge')) $('quizBadge').textContent = m + '/' + all;
    },

    // ---------- 目录 / 章节导航 ----------
    buildNav: function () {
      var rail = $('railList'), html = '';
      D.spreads.forEach(function (sp, i) {
        html += '<button class="rail-item" data-spread="' + i + '"><span class="rail-no">' + pad2(i + 1) + '</span><span class="rail-text"><small>' + esc(sp.chapter) + '</small><b>' + esc(sp.title) + '</b></span><span class="rail-progress" data-spread-progress="' + i + '">0/6</span></button>';
      });
      rail.innerHTML = html;
      var toc = $('tocList'); toc.innerHTML = '';
      D.chapters.forEach(function (ch) {
        var block = document.createElement('div'); block.className = 'toc-chapter';
        var h = '<div class="toc-chapter-title">' + esc(ch.title) + '</div>';
        ch.spreads.forEach(function (si) {
          var sp = D.spreads[si];
          h += '<button class="toc-row" data-spread="' + si + '"><span class="toc-num">' + pad2(si + 1) + '</span><span class="toc-info"><b>' + esc(sp.title) + '</b><small>第 ' + D.pages[sp.pages[0]].no + '–' + D.pages[sp.pages[1]].no + ' 页 · ' + esc(sp.chapter) + '</small></span><span class="toc-progress" data-spread-progress="' + si + '">0/6</span></button>';
        });
        block.innerHTML = h; toc.appendChild(block);
      });
      var self = this;
      Array.prototype.forEach.call(document.querySelectorAll('#railList [data-spread]'), function (el) {
        el.addEventListener('click', function () { self.goToSpread(+el.getAttribute('data-spread')); });
      });
      toc.addEventListener('click', function (e) {
        var row = e.target.closest('[data-spread]'); if (!row) return;
        self.closeModal($('tocModal')); self.goToSpread(+row.getAttribute('data-spread'));
      });
    },
    updateNav: function () {
      var s = this.state.spread;
      Array.prototype.forEach.call(document.querySelectorAll('#railList [data-spread]'), function (el) {
        el.classList.toggle('active', +el.getAttribute('data-spread') === s);
      });
      var sp = D.spreads[s], pages = sp.pages.map(function (p) { return D.pages[p]; });
      $('pageCounter').textContent = pad2(pages[0].no) + '–' + pad2(pages[1].no) + ' / ' + pad2(D.pages[D.pages.length - 1].no);
      $('spreadTitle').textContent = sp.chapter + ' · ' + sp.title;
      $('topChapter').textContent = sp.chapter + ' / ' + sp.title;
      $('btnPrev').disabled = s <= 0;
      $('btnNext').disabled = s >= D.spreads.length - 1;
    },
    goToSpread: function (target) {
      if (target === this.stage.spread && !this.stage.turn) { this.setActivePage(target * 2, { openTab: 'model' }); return; }
      if (this.state.jumping) return;
      this.state.jumping = true;
      this.showToast('正在翻到「' + D.spreads[target].title + '」…');
      var self = this;
      this.stage.goToSpread(target, true, function () {
        self.state.jumping = false;
        self.state.activeTab = 'model'; self.updateTabUI();
        self.setActivePage(target * 2, { openTab: 'model' });
      });
    },
    goNext: function () {
      if (this.stage.turn) return;
      if (this.stage.spread >= this.stage.spreadCount - 1) { this.showToast('已经是最后一页了'); return; }
      this.stage.goNext(false);
    },
    goPrev: function () {
      if (this.stage.turn) return;
      if (this.stage.spread <= 0) { this.showToast('已经是第一页了'); return; }
      this.stage.goPrev(false);
    },

    // ---------- 页面 / 模型选择 ----------
    onSpreadChange: function (spread, dir) {
      this.state.spread = spread;
      this.updateNav();
      var pageIndex = dir === 'next' ? spread * 2 : spread * 2 + 1;
      if (pageIndex >= D.pages.length) pageIndex = D.pages.length - 1;
      this.setActivePage(pageIndex, { keepTab: true });
      this.hideHoverTip();
    },
    updatePageHeader: function (page) {
      $('panelPageNo').textContent = 'P.' + pad2(page.no);
      $('panelChapter').textContent = page.chapter + ' · ' + page.section;
      $('panelTitle').textContent = page.title;
    },
    setActivePage: function (pageIndex, opts) {
      opts = opts || {};
      if (pageIndex < 0 || pageIndex >= D.pages.length) return;
      this.state.activePage = pageIndex;
      var page = D.pages[pageIndex];
      this.updatePageHeader(page);
      var modelId = page.modelId || null;
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.applyModelSelection(modelId, { skipHeader: true });
    },
    applyModelSelection: function (id, opts) {
      opts = opts || {};
      this.state.selectedId = id;
      this.state.selectedComponent = null;
      this.state.selectedAtom = null;
      this.stage.setHighlight(null);
      if (id) {
        var model = D.models[id]; if (!model) return;
        this.state.activePage = model.page;
        this.stage.selectModel(id);
      } else {
        this.stage.selectModel(null);
      }
      var page = D.pages[this.state.activePage];
      if (!opts.skipHeader) { this.updatePageHeader(page); }
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.updateTabUI();
      this.updateQuizBadge();
      this.renderActiveTab();
    },
    selectModelById: function (id, opts) {
      if (!id || !D.models[id]) return;
      this.applyModelSelection(id, opts);
    },
    onModelPress: function (id) {
      if (this.state.selectedId !== id) {
        this.applyModelSelection(id, { openTab: 'model' });
        this.state.activeTab = 'model'; this.updateTabUI();
      }
    },
    onModelClick: function (id, hit) {
      if (this.state.selectedId !== id) this.applyModelSelection(id, { openTab: 'model' });
      if (hit && hit.isSwitch) {
        if (hit.componentId) this.selectComponent(id, hit.componentId);
        this.toggleModelDemo(id);
        return;
      }
      if (hit && hit.componentId) { this.selectComponent(id, hit.componentId); return; }
      if (hit && hit.atom) { this.selectAtom(id, hit.atom.index); return; }
      this.renderModelTab();
    },
    onKeywordClick: function (target, pageIndex, term) {
      this.showToast('知识串联：' + term + ' → ' + (D.models[target] ? D.models[target].cn : target));
      this.jumpToModel(target, { openTab: 'model' });
    },
    onQuizClick: function (pageIndex) {
      this.setActivePage(pageIndex, { openTab: 'quiz' });
    },
    onPageClick: function (pageIndex) {
      this.setActivePage(pageIndex, { keepTab: true });
    },
    jumpToModel: function (id, opts) {
      opts = opts || {};
      var model = D.models[id]; if (!model) return;
      var self = this;
      var targetSpread = Math.floor(model.page / 2);
      var finish = function () {
        self.state.activeTab = opts.openTab || 'model';
        self.state.activePage = model.page;
        self.applyModelSelection(id, { openTab: self.state.activeTab });
        if (self.state.activeTab === 'model') self.$panelBody().scrollTop = 0;
        if (opts.toast !== false) self.showToast('已定位到：' + model.cn + ' · ' + (model.type === 'molecule' ? '分子模型' : '实验装置'));
      };
      if (this.stage.spread === targetSpread && !this.stage.turn) { finish(); return; }
      this.showToast('正在前往「' + model.cn + '」…');
      this.stage.goToSpread(targetSpread, true, finish);
    },
    selectComponent: function (id, cid) {
      this.state.selectedComponent = cid; this.state.selectedAtom = null;
      this.stage.setHighlight(id, cid, null);
      if (this.state.activeTab === 'model') this.renderModelTab(true);
    },
    selectAtom: function (id, index) {
      var inst = this.stage.modelInstances[id];
      var mesh = inst && inst.built && inst.built.built && inst.built.built.atoms ? inst.built.built.atoms[index] : null;
      var atom = mesh ? mesh.userData.atom : null;
      if (!atom) return;
      this.state.selectedAtom = { index: index, symbol: atom.symbol, name: atom.name };
      this.state.selectedComponent = null;
      this.stage.setHighlight(id, null, index);
      if (this.state.activeTab === 'model') this.renderModelTab(true);
      this.showToast('已高亮：' + atom.symbol + '（' + atom.name + '原子）');
    },
    toggleModelDemo: function (id) {
      var inst = this.stage.modelInstances[id]; if (!inst || !inst.api) return;
      var on = inst.api.toggle();
      if (this.state.activeTab === 'model') this.renderModelTab(true);
      this.refreshDemoStatus();
      if (on) {
        if (id === 'galvanic') this.showToast('开关闭合：电子从 Zn 经导线流向 Cu，电流表指针偏转，铜片表面产生 H₂。');
        else if (id === 'distillation') this.showToast('酒精灯点燃：低沸点组分先汽化，蒸气在冷凝管中液化并流入接收瓶。');
        else if (id === 'titration') this.showToast('旋塞打开：NaOH 标准溶液逐滴加入，接近终点时溶液由无色变为浅红色。');
      } else {
        if (id === 'galvanic') this.showToast('开关断开：外电路不闭合，电子停止定向移动。');
        else if (id === 'distillation') this.showToast('酒精灯熄灭：加热停止，馏分不再增加。');
        else if (id === 'titration') this.showToast('旋塞关闭：滴定暂停，可观察锥形瓶中溶液颜色。');
      }
    },
    refreshDemoStatus: function () {
      var id = this.state.selectedId; if (!id) return;
      var inst = this.stage.modelInstances[id]; if (!inst || !inst.api) return;
      var api = inst.api, on = api.isOn();
      var label = $('modelDemoLabel'), stateEl = $('modelDemoState'), read = $('modelDemoReading');
      if (!label) return;
      if (id === 'galvanic') {
        label.textContent = on ? '断开开关 · 停止演示' : '闭合开关 · 开始演示';
        stateEl.textContent = on ? '回路闭合 · 电流表偏转 · 铜片产生 H₂↑' : '回路断开 · 电子不流动';
        read.textContent = '';
      } else if (id === 'distillation') {
        label.textContent = on ? '熄灭酒精灯 · 停止加热' : '点燃酒精灯 · 开始蒸馏';
        stateEl.textContent = on ? '加热中 · 蒸气冷凝成馏分' : '未加热 · 装置处于待机状态';
        read.textContent = '馏出液收集进度 ' + Math.round((api.getProgress ? api.getProgress() : 0) * 100) + '%';
      } else if (id === 'titration') {
        var p = api.getProgress ? api.getProgress() : 0;
        label.textContent = on ? '关闭旋塞 · 暂停滴定' : (p >= 0.999 ? '重新装液 · 再次滴定' : '打开旋塞 · 开始滴定');
        stateEl.textContent = on ? '滴定中 · 逐滴加入并振荡锥形瓶' : (p >= 0.999 ? '已达到滴定终点 · 浅红色半分钟不褪色' : '旋塞关闭 · 可开始滴加');
        read.textContent = '已滴加 ' + api.getReading() + ' / 20.00 mL';
      }
      var btn = $('modelDemoBtn'); if (btn) btn.classList.toggle('on', on);
    },

    // ---------- 标签页 ----------
    updateTabUI: function () {
      var tab = this.state.activeTab;
      var ptabs = document.querySelectorAll('.ptab');
      Array.prototype.forEach.call(ptabs, function (b) {
        var on = b.getAttribute('data-tab') === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.setAttribute('tabindex', on ? '0' : '-1');
      });
      Array.prototype.forEach.call(document.querySelectorAll('.tab-pane'), function (p) { p.classList.toggle('active', p.id === 'tab-' + tab); });
    },
    setTab: function (tab) {
      this.state.activeTab = tab; this.updateTabUI(); this.renderActiveTab();
      this.$panelBody().scrollTop = 0;
    },
    renderActiveTab: function () {
      if (this.state.activeTab === 'model') this.renderModelTab();
      else if (this.state.activeTab === 'quiz') this.renderQuizTab();
      else this.renderGraphTab();
    },
    $panelBody: function () { return document.querySelector('.panel-body'); },

    // ---------- 模型标签页 ----------
    renderModelTab: function (keepScroll) {
      var el = $('tab-model'), body = this.$panelBody(), st = body ? body.scrollTop : 0;
      var id = this.state.selectedId;
      if (!id) {
        el.innerHTML = '<div class="empty-card"><div class="empty-ic">🧭</div><h3>综合探究页</h3><p>这一页把分子构型、有机合成与实验探究串成了一张知识网络。打开「知识串联」查看 9 个模型、6 个核心概念之间的关联。</p><button class="btn-primary" data-action="open-graph">打开知识串联 →</button><div class="empty-tip">也可以点击左页或右页上的带下划线关键词，直接跳转到对应模型。</div></div>';
        if (keepScroll && body) body.scrollTop = st;
        return;
      }
      var m = D.models[id];
      var typeLabel = m.type === 'molecule' ? '3D 分子模型' : '3D 实验装置';
      var html = '';
      html += '<div class="model-hero"><span class="type-chip ' + m.type + '">' + typeLabel + '</span><span class="model-dot" style="background:' + m.color + '"></span></div>';
      html += '<div class="model-name-row"><h3>' + esc(m.name) + '</h3><span class="model-cn">' + esc(m.cn) + '</span></div>';
      if (X.Provenance) html += X.Provenance.blockHtml(m);
      html += '<p class="model-tagline">' + esc(m.tagline) + '</p>';
      html += '<p class="model-summary">' + esc(m.summary) + '</p>';
      if (m.equation) html += '<div class="equation-box">' + esc(m.equation) + '</div>';
      if (m.type === 'apparatus') {
        html += '<div class="demo-card"><div class="demo-row"><button class="demo-btn" id="modelDemoBtn" data-action="toggle-demo"><span class="demo-dot"></span><span id="modelDemoLabel">开始演示</span></button><span class="demo-state" id="modelDemoState"></span></div><div class="demo-reading" id="modelDemoReading"></div><div class="demo-hint">点击模型上的开关也可触发动态演示：' + (id === 'galvanic' ? '红色开关' : (id === 'distillation' ? '酒精灯' : '蓝色旋塞')) + '。</div></div>';
      }
      html += '<div class="section-label"><span>关键数据</span><i></i></div>';
      var tidyD = X.Provenance ? X.Provenance.tidyNote : function (s) { return s || ''; };
      var fmtL = X.Provenance ? function (v) { return X.Provenance.fmtLength(m, v); } : function (v) { return v.toFixed(3) + ' Å'; };
      var fmtA = X.Provenance ? function (v) { return X.Provenance.fmtAngle(m, v); } : function (v) { return v.toFixed(1) + '°'; };
      html += '<div class="metrics">' + m.metrics.map(function (x) { return '<div class="metric"><div class="metric-value">' + esc(x.value) + '</div><div class="metric-label">' + esc(x.label) + '</div><div class="metric-note">' + esc(tidyD(x.note || '')) + '</div></div>'; }).join('') + '</div>';
      if (m.type === 'molecule') {
        if (this.state.selectedAtom) {
          var ag = this.atomGeometryInfo(m, this.state.selectedAtom.index);
          html += '<div class="atom-picked"><span>已选原子</span><b>' + esc(this.state.selectedAtom.name) + ' ' + esc(this.state.selectedAtom.symbol) + ' <i>' + esc(this.state.selectedAtom.symbol) + (this.state.selectedAtom.index + 1) + '</i></b><small>' + esc(X.Provenance ? X.Provenance.of(m).hint : '数值由三维坐标计算') + '；点击模型上其他原子可切换</small>';
          if (ag) {
            html += '<div class="atom-measures">';
            if (ag.bonds.length) {
              html += '<div class="am-row"><em>键长</em><div>' + ag.bonds.slice(0, 6).map(function (b) {
                return '<span class="am-chip">' + esc(ag.atomLabel) + '—' + esc(b.label) + ' <strong>' + esc(fmtL(b.len)) + '</strong></span>';
              }).join('') + '</div></div>';
            }
            if (ag.angles.length) {
              html += '<div class="am-row"><em>键角</em><div>' + ag.angles.slice(0, 6).map(function (x) {
                return '<span class="am-chip">∠' + esc(x.a) + '—' + esc(ag.atomLabel) + '—' + esc(x.b) + ' <strong>' + esc(fmtA(x.deg)) + '</strong></span>';
              }).join('') + '</div></div>';
            }
            html += '</div>';
          }
          html += '</div>';
        }
        html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视模型</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
        html += '<p class="micro-hint">在书页上：拖拽模型旋转 · 滚轮放大缩小 · 点击原子可高亮；点击「放大检视模型」进入独立观察台，查看键长与键角数据。</p>';
      } else {
        var comps = m.components || [];
        var sel = null; comps.forEach(function (c) { if (c.id === this.state.selectedComponent) sel = c; }, this);
        html += '<div class="section-label"><span>装置组件 · 点击查看原理</span><i></i></div>';
        html += '<div class="comp-chips">' + comps.map(function (c) { return '<button class="comp-chip ' + (sel && sel.id === c.id ? 'active' : '') + '" data-comp="' + c.id + '">' + esc(c.name) + '</button>'; }).join('') + '</div>';
        if (sel) html += '<div class="component-detail"><div class="comp-role">' + esc(sel.role) + '</div><h4>' + esc(sel.name) + '</h4><p>' + esc(sel.desc) + '</p></div>';
        else html += '<div class="component-empty">点选上方组件，或直接点击书页模型上的部件，查看它在实验中的作用。</div>';
        html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视装置</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
        html += '<p class="micro-hint">在书页上：拖拽模型旋转 · 滚轮放大缩小 · 点击组件查看原理；演示时电子、气泡、馏分与颜色变化会实时发生。</p>';
      }
      html += '<div class="section-label"><span>原理要点</span><i></i></div>';
      html += '<div class="principle-card">' + esc(m.principle) + '</div>';
      var rel = this.relatedOf(id);
      if (rel.length) {
        html += '<div class="section-label"><span>知识串联</span><i></i></div><div class="related-row">';
        rel.slice(0, 6).forEach(function (r) {
          var label = D.models[r.id] ? D.models[r.id].cn : (D.graph.nodes.filter(function (n) { return n.id === r.id; })[0] || {}).label;
          html += '<button class="related-chip" data-related="' + r.id + '" title="' + esc(r.rel) + '">' + esc(label) + '<small>' + esc(r.rel) + '</small></button>';
        });
        html += '</div>';
      }
      el.innerHTML = html;
      if (keepScroll && body) body.scrollTop = st;
      this.refreshDemoStatus();
    },
    atomGeometryInfo: function (m, idx) {
      var g = m && m.graph; if (!g || !g.a || !g.a[idx] || !g.b) return null;
      var p = g.a[idx], els = (X.ChemMolecules && X.ChemMolecules.ELEMENTS) || {};
      function label(i) { var s = g.a[i][0]; return s + (i + 1) + (els[s] ? '·' + els[s].name : ''); }
      var nbs = [], bonds = [], angles = [];
      g.b.forEach(function (b) {
        if (b[0] === idx || b[1] === idx) {
          var j = b[0] === idx ? b[1] : b[0]; if (!g.a[j]) return;
          var q = g.a[j];
          var d = Math.sqrt(Math.pow(q[1] - p[1], 2) + Math.pow(q[2] - p[2], 2) + Math.pow(q[3] - p[3], 2));
          nbs.push(j); bonds.push({ j: j, label: label(j), len: d, order: b[2] || 1 });
        }
      });
      for (var i = 0; i < nbs.length; i++) for (var k = i + 1; k < nbs.length; k++) {
        var a = g.a[nbs[i]], c = g.a[nbs[k]];
        var v1 = [a[1] - p[1], a[2] - p[2], a[3] - p[3]], v2 = [c[1] - p[1], c[2] - p[2], c[3] - p[3]];
        var n1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2]), n2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2]);
        if (!n1 || !n2) continue;
        var cs = Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (n1 * n2)));
        angles.push({ a: label(nbs[i]), b: label(nbs[k]), deg: Math.acos(cs) * 180 / Math.PI });
      }
      angles.sort(function (x, y) { return y.deg - x.deg; });
      return { atomLabel: label(idx), bonds: bonds, angles: angles };
    },
    relatedOf: function (id) {
      var out = [], edges = D.graph.edges, seen = {};
      edges.forEach(function (e) {
        var other = null;
        if (e[0] === id) other = e[1]; else if (e[1] === id) other = e[0];
        if (other && !seen[other]) { seen[other] = true; out.push({ id: other, rel: e[2] }); }
      });
      return out;
    },

    // ---------- 随堂检测 ----------
    normalizeFill: function (s) {
      return String(s == null ? '' : s).trim().toLowerCase()
        .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
        .replace(/\s+/g, '').replace(/[。．.]+$/g, '');
    },
    answerQuestion: function (q, given) {
      var fb = this.state.quizFeedback[q.id];
      if (fb) return;
      var correct = false;
      if (q.type === 'single') { correct = Number(given) === q.answer; }
      else if (q.type === 'judge') { correct = (given === 'true') === q.answer; }
      else if (q.type === 'fill') {
        var n = this.normalizeFill(given); if (!n) { this.showToast('先写下答案再提交。'); return; }
        correct = q.answers.some(function (a) { return App.normalizeFill(a) === n; });
      }
      var at = Date.now();
      var rec = this.state.attempts[q.id];
      if (!rec) rec = this.state.attempts[q.id] = { count: 0, lastCorrect: null, lastAt: 0, firstCorrectAt: 0, lastCorrectAt: 0 };
      rec.count += 1; rec.lastGiven = given; rec.lastCorrect = !!correct; rec.lastAt = at;
      if (correct) { if (!rec.firstCorrectAt) rec.firstCorrectAt = at; rec.lastCorrectAt = at; this.state.correct[q.id] = true; }
      else { delete this.state.correct[q.id]; }
      this.state.quizFeedback[q.id] = { given: given, correct: correct, attempts: rec.count, at: at };
      this.saveProgress();
      this.updateMasteryUI();
      this.updateQuizBadge();
      this.renderQuizTab(true);
      if (correct) this.showToast('回答正确（概念热身）。');
      else this.showToast('再想一想～ 解析与关联知识点已给出。');
    },
    retryQuestion: function (qid) { delete this.state.quizFeedback[qid]; this.renderQuizTab(true); },
    resetPageQuiz: function () {
      var page = D.pages[this.state.activePage], self = this;
      (D.quizzes[page.id] || []).forEach(function (q) { delete self.state.quizFeedback[q.id]; delete self.state.correct[q.id]; delete self.state.attempts[q.id]; });
      this.saveProgress(); this.updateMasteryUI(); this.updateQuizBadge(); this.renderQuizTab(true);
      this.showToast('本页概念热身记录已重置。');
    },
    renderQuizTab: function (keepScroll) {
      var el = $('tab-quiz'), body = this.$panelBody(), st = body ? body.scrollTop : 0;
      var pageIndex = this.state.activePage, page = D.pages[pageIndex];
      var sp = Math.floor(pageIndex / 2), leftIdx = sp * 2, rightIdx = sp * 2 + 1;
      var html = '<div class="quiz-page-tabs">';
      [leftIdx, rightIdx].forEach(function (idx) {
        var p = D.pages[idx]; if (!p) return;
        html += '<button class="quiz-page-tab ' + (idx === pageIndex ? 'active' : '') + '" data-quiz-page="' + idx + '"><small>P.' + pad2(p.no) + '</small><span>' + esc(p.title) + '</span></button>';
      });
      html += '</div>';
      var qs = D.quizzes[page.id] || [], done = this.pageMastered(pageIndex);
      html += '<div class="quiz-legacy-note"><b>旧版模板题 · 概念热身</b>　仅作即时自测，<u>不计入正式能力评价</u>。选项按题号稳定轮转，判断题正误已配平；人工审核题库上线后替换。</div>';
      if (!qs.length) {
        html += '<div class="quiz-empty"><div class="empty-ic">📕</div><h3>本页不设随堂检测</h3><p>这是封面 / 目录 / 索引 / 版权等非教学页。请从目录或搜索跳转到正文页面，那里有概念热身与解析。</p></div>';
        el.innerHTML = html;
        if (keepScroll && body) body.scrollTop = st;
        return;
      }
      html += '<div class="quiz-progress-row"><span>本页概念热身</span><b>' + done + ' / ' + qs.length + ' 答对</b><div class="quiz-progress"><i style="width:' + (qs.length ? done / qs.length * 100 : 0) + '%"></i></div></div>';
      var self = this;
      qs.forEach(function (q, qi) {
        var fb = self.state.quizFeedback[q.id];
        var typeLabel = q.type === 'single' ? '单选题' : (q.type === 'judge' ? '判断题' : '填空题');
        var cls = 'q-card q-' + q.type + (fb ? (fb.correct ? ' is-correct' : ' is-wrong') : '');
        html += '<article class="' + cls + '" data-qid="' + q.id + '">';
        html += '<div class="q-head"><span class="q-type">' + typeLabel + '</span><span class="q-no">Q' + (qi + 1) + '</span>' + (self.state.correct[q.id] ? '<span class="q-mastered">✓ 已答对</span>' : '') + '</div>';
        html += '<div class="q-stem">' + esc(q.stem) + '</div>';
        if (q.type === 'single') {
          html += '<div class="q-options">';
          q.options.forEach(function (opt, oi) {
            var ocls = 'q-opt';
            if (fb) {
              ocls += ' locked';
              if (oi === q.answer) ocls += ' correct';
              if (Number(fb.given) === oi && oi !== q.answer) ocls += ' wrong';
            }
            html += '<button class="' + ocls + '" data-opt="' + oi + '"><span class="opt-letter">' + 'ABCD'[oi] + '</span><span>' + esc(opt) + '</span></button>';
          });
          html += '</div>';
        } else if (q.type === 'judge') {
          html += '<div class="q-judge">';
          [['true', '✓ 正确'], ['false', '✗ 错误']].forEach(function (pair) {
            var isAns = (pair[0] === 'true') === q.answer;
            var ocls = 'q-opt q-judge-btn';
            if (fb) { ocls += ' locked'; if (isAns) ocls += ' correct'; if (fb.given === pair[0] && !isAns) ocls += ' wrong'; }
            html += '<button class="' + ocls + '" data-opt="' + pair[0] + '">' + pair[1] + '</button>';
          });
          html += '</div>';
        } else {
          var val = fb ? (fb.given || '') : '';
          html += '<div class="q-fill"><input class="fill-input" type="text" placeholder="在这里输入答案…" value="' + esc(val) + '" ' + (fb ? 'disabled' : '') + ' aria-label="填空答案"><button class="fill-submit" data-action="submit-fill" ' + (fb ? 'disabled' : '') + '>提交答案</button></div>';
        }
        if (fb) {
          var linkId = q.link || page.modelId;
          if (q.type === 'single') { linkId = (q.wrongLinks && q.wrongLinks[Number(fb.given)]) || q.link || page.modelId; }
          var linkModel = D.models[linkId];
          html += '<div class="q-feedback ' + (fb.correct ? 'ok' : 'bad') + '">';
          html += '<div class="fb-title">' + (fb.correct ? '✓ 回答正确！' : '✗ 回答错误') + '</div>';
          if (!fb.correct) {
            var ansText = q.type === 'single' ? ('ABCD'[q.answer] + '. ' + q.options[q.answer]) : (q.type === 'judge' ? (q.answer ? '正确' : '错误') : q.answers[0]);
            html += '<div class="fb-answer">正确答案：' + esc(ansText) + '</div>';
          }
          html += '<div class="fb-explain">' + esc(q.explanation) + '</div>';
          if (!fb.correct && linkModel) {
            html += '<button class="fb-link" data-jump="' + linkId + '">关联知识点：' + esc(linkModel.cn) + ' · ' + esc(linkModel.name) + ' →</button>';
          }
          html += '<div class="fb-actions"><button class="fb-retry" data-action="retry-question">' + (fb.correct ? '再练习一次' : '再试一次') + '</button></div>';
          html += '</div>';
        }
        html += '</article>';
      });
      html += '<div class="quiz-foot"><span>旧版模板题仅作概念热身；错误选项会关联对应知识点模型，点击即可跳转。</span><button class="quiz-reset-page" data-action="reset-page-quiz">重置本页热身记录</button></div>';
      el.innerHTML = html;
      if (keepScroll && body) body.scrollTop = st;
    },

    // ---------- 知识图谱 ----------
    renderGraphTab: function () {
      var el = $('tab-graph'), g = D.graph;
      var models = g.nodes.filter(function (n) { return n.kind === 'model'; });
      var concepts = g.nodes.filter(function (n) { return n.kind === 'concept'; });
      var pos = {}, W = 360, H = 270, cx = 180, cy = 140;
      models.forEach(function (n, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / models.length;
        pos[n.id] = { x: cx + 138 * Math.cos(a), y: cy + 112 * Math.sin(a) };
      });
      concepts.forEach(function (n, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / concepts.length;
        pos[n.id] = { x: cx + 72 * Math.cos(a), y: cy + 57 * Math.sin(a) };
      });
      var focus = this.state.graphFocus, selected = this.state.selectedId;
      var active = focus || selected;
      function connected(e) { return active && (e[0] === active || e[1] === active); }
      var svg = '<svg class="kg-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="知识点串联导航图">';
      svg += '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="18" fill="#fbf8f0" stroke="#e3d9c6"/>';
      g.edges.forEach(function (e) {
        var a = pos[e[0]], b = pos[e[1]]; if (!a || !b) return;
        var on = connected(e);
        svg += '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="' + (on ? '#d58a2e' : '#9fb8ae') + '" stroke-width="' + (on ? 2.6 : 1.1) + '" stroke-opacity="' + (active ? (on ? 0.95 : 0.25) : 0.5) + '"/>';
      });
      g.nodes.forEach(function (n) {
        var p = pos[n.id]; if (!p) return;
        var isModel = n.kind === 'model', isSel = n.id === selected, isFocus = n.id === focus;
        var r = isModel ? 20 : 24;
        var fill = isModel ? (isSel ? '#0b5f56' : '#178477') : (isFocus ? '#ffcf7a' : '#f7e4c1');
        var stroke = isModel ? '#0b4d46' : '#c89545';
        var txt = isModel ? '#ffffff' : '#5b3e15';
        var font = n.label.length >= 4 ? 8.5 : (n.label.length >= 3 ? 9.5 : 11.5);
        svg += '<g class="kg-node' + (isSel ? ' selected' : '') + '" data-node="' + n.id + '" style="cursor:pointer">';
        if (isSel || isFocus) svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (r + 4.5) + '" fill="none" stroke="#f0a93a" stroke-width="2" opacity="0.85"/>';
        svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4"/>';
        svg += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + 0.5).toFixed(1) + '" text-anchor="middle" dominant-baseline="central" font-size="' + font + '" font-weight="700" fill="' + txt + '" font-family="Microsoft YaHei,PingFang SC,sans-serif" style="pointer-events:none">' + esc(n.label) + '</text></g>';
      });
      svg += '</svg>';
      var html = '<div class="graph-head"><span class="type-chip">知识图谱</span><span class="graph-count">9 模型 · 6 概念 · 19 关联</span></div>';
      html += '<p class="graph-intro">点击模型节点可直接翻页并定位到对应模型；点击金色概念节点可查看它连接的所有知识点。</p>';
      html += '<div class="graph-legend"><span><i class="lg model"></i>可交互模型</span><span><i class="lg concept"></i>核心概念</span><span class="lg-tip">亮线 = 当前关联</span></div>';
      html += svg;
      // 关联列表
      var listTitle = '', listItems = [];
      if (focus) {
        var fn = g.nodes.filter(function (n) { return n.id === focus; })[0];
        if (fn) {
          listTitle = '概念 · ' + fn.label;
          var rels = this.relatedOf(focus);
          listItems = rels.map(function (r) { var m = D.models[r.id] || g.nodes.filter(function (n) { return n.id === r.id; })[0]; return { id: r.id, label: m ? (m.cn || m.label) : r.id, sub: r.rel, kind: m && m.type ? 'model' : 'concept' }; });
          html += '<div class="graph-focus-card"><div class="gf-title">' + esc(fn.label) + '</div><p>' + esc(fn.desc) + '</p></div>';
        }
      } else if (selected) {
        var sm = D.models[selected]; listTitle = '与「' + sm.cn + '」相关';
        var rs = this.relatedOf(selected);
        listItems = rs.map(function (r) { var m = D.models[r.id] || g.nodes.filter(function (n) { return n.id === r.id; })[0]; return { id: r.id, label: m ? (m.cn || m.label) : r.id, sub: r.rel, kind: m && m.type ? 'model' : 'concept' }; });
      } else {
        listTitle = '从核心概念出发';
        listItems = concepts.map(function (c) { return { id: c.id, label: c.label, sub: c.desc, kind: 'concept' }; });
      }
      html += '<div class="section-label"><span>' + esc(listTitle) + '</span><i></i></div><div class="graph-list">';
      listItems.forEach(function (it) {
        html += '<button class="graph-item" data-node="' + it.id + '"><span class="gi-kind ' + it.kind + '">' + (it.kind === 'model' ? '模型' : '概念') + '</span><span class="gi-label">' + esc(it.label) + '</span><small>' + esc(it.sub) + ' →</small></button>';
      });
      html += '</div>';
      if (this.state.graphFocus) html += '<button class="graph-clear" data-graph-clear="1">返回当前模型的关联</button>';
      el.innerHTML = html;
    },
    onGraphClick: function (e) {
      var clear = e.target.closest('[data-graph-clear]');
      if (clear) { this.state.graphFocus = null; this.renderGraphTab(); return; }
      var nodeEl = e.target.closest('[data-node]'); if (!nodeEl) return;
      var id = nodeEl.getAttribute('data-node');
      var node = D.graph.nodes.filter(function (n) { return n.id === id; })[0]; if (!node) return;
      if (node.kind === 'model') { this.state.graphFocus = null; this.jumpToModel(id, { openTab: 'model' }); }
      else { this.state.graphFocus = (this.state.graphFocus === id ? null : id); this.renderGraphTab(); }
    },

    // ---------- 事件绑定 ----------
    bindUI: function () {
      var self = this, stage = this.stage;
      $('btnZoom').addEventListener('click', function () { stage.zoomIn(); });
      $('btnTop').addEventListener('click', function () { stage.topView(); });
      $('btnReset').addEventListener('click', function () { stage.resetView(); });
      $('btnPrev').addEventListener('click', function () { self.goPrev(); });
      $('btnNext').addEventListener('click', function () { self.goNext(); });
      Array.prototype.forEach.call(document.querySelectorAll('.ptab'), function (b) {
        b.addEventListener('click', function () { self.setTab(b.getAttribute('data-tab')); });
      });
      $('tab-model').addEventListener('click', function (e) {
        var a = e.target.closest('[data-action]');
        if (a) {
          var act = a.getAttribute('data-action');
          if (act === 'inspect' && self.state.selectedId) { self.openInspector(self.state.selectedId); return; }
          if (act === 'reset-model' && self.state.selectedId) { stage.resetModelTransform(self.state.selectedId); self.showToast('模型姿态与缩放已复位。'); return; }
          if (act === 'toggle-demo' && self.state.selectedId) { self.toggleModelDemo(self.state.selectedId); return; }
          if (act === 'open-graph') { self.setTab('graph'); return; }
        }
        var comp = e.target.closest('[data-comp]');
        if (comp && self.state.selectedId) { self.selectComponent(self.state.selectedId, comp.getAttribute('data-comp')); return; }
        var rel = e.target.closest('[data-related]');
        if (rel) {
          var rid = rel.getAttribute('data-related'), node = D.graph.nodes.filter(function (n) { return n.id === rid; })[0];
          if (node && node.kind === 'model') self.jumpToModel(rid, { openTab: 'model' });
          else { self.state.graphFocus = rid; self.setTab('graph'); }
        }
      });
      $('tab-quiz').addEventListener('click', function (e) {
        var pt = e.target.closest('[data-quiz-page]');
        if (pt) { self.setActivePage(+pt.getAttribute('data-quiz-page'), { openTab: 'quiz' }); return; }
        var jump = e.target.closest('[data-jump]');
        if (jump) { self.jumpToModel(jump.getAttribute('data-jump'), { openTab: 'model' }); return; }
        var actEl = e.target.closest('[data-action]');
        if (actEl) {
          var act = actEl.getAttribute('data-action');
          if (act === 'retry-question') { var card = actEl.closest('[data-qid]'); if (card) self.retryQuestion(card.getAttribute('data-qid')); return; }
          if (act === 'reset-page-quiz') { self.resetPageQuiz(); return; }
          if (act === 'submit-fill') {
            var c = actEl.closest('[data-qid]'); if (!c) return;
            var qid = c.getAttribute('data-qid'), inp = c.querySelector('.fill-input');
            var q = self.findQuestion(qid); if (q && inp) self.answerQuestion(q, inp.value);
            return;
          }
        }
        var opt = e.target.closest('[data-opt]');
        if (opt && !opt.classList.contains('locked')) {
          var card2 = opt.closest('[data-qid]'); if (!card2) return;
          var q2 = self.findQuestion(card2.getAttribute('data-qid')); if (q2) self.answerQuestion(q2, opt.getAttribute('data-opt'));
        }
      });
      $('tab-quiz').addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var inp = e.target.closest('.fill-input'); if (!inp) return;
        e.preventDefault();
        var c = inp.closest('[data-qid]'); if (!c) return;
        var q = self.findQuestion(c.getAttribute('data-qid')); if (q) self.answerQuestion(q, inp.value);
      });
      $('tab-graph').addEventListener('click', this.onGraphClick.bind(this));
      // 顶部
      $('btnEgg').addEventListener('click', function () { self.openEgg(); });
      $('btnToc').addEventListener('click', function () { self.openModal($('tocModal')); });
      $('tocClose').addEventListener('click', function () { self.closeModal($('tocModal')); });
      $('tocModal').addEventListener('click', function (e) { if (e.target === $('tocModal')) self.closeModal($('tocModal')); });
      $('btnResetProgress').addEventListener('click', function () { self.resetAllProgress(); });
      // 重置确认弹窗 + 撤销
      $('confirmOk').addEventListener('click', function () {
        var cb = self._confirmCb; var modal = $('confirmModal');
        if (modal) modal.classList.add('hidden'); self._confirmCb = null;
        if (cb) try { cb(); } catch (e) { console.error(e); }
      });
      $('confirmCancel').addEventListener('click', function () { self.closeConfirm(); });
      $('confirmModal').addEventListener('click', function (e) { if (e.target === $('confirmModal')) self.closeConfirm(); });
      $('toast').addEventListener('click', function (e) {
        if (e.target.closest('[data-action="undo-reset"]')) { self.undoReset(); }
      });
      // 标签页键盘方向键（roving tabindex）
      Array.prototype.forEach.call(document.querySelectorAll('.ptab'), function (b) {
        b.addEventListener('keydown', function (e) {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
          var tabs = Array.prototype.slice.call(document.querySelectorAll('.ptab'));
          var i = tabs.indexOf(b); if (i < 0) return;
          e.preventDefault(); e.stopPropagation();
          var ni = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          tabs[ni].focus(); self.setTab(tabs[ni].getAttribute('data-tab'));
        });
      });
      // 舞台提示
      $('stage').addEventListener('pointermove', function (e) { self.state.pointer.x = e.clientX; self.state.pointer.y = e.clientY; if (self.state.hoverInfo) self.positionHoverTip(); });
      $('stage').addEventListener('pointerleave', function () { self.hideHoverTip(); });
      // 侧栏知识图谱按钮
      $('railGraph').addEventListener('click', function () { self.state.graphFocus = null; self.setTab('graph'); });
      // 检视弹窗
      $('inspectClose').addEventListener('click', function () { self.closeInspector(); });
      $('inspectModal').addEventListener('click', function (e) { if (e.target === $('inspectModal')) self.closeInspector(); });
      $('inspectInfo').addEventListener('click', function (e) {
        var a = e.target.closest('[data-action]'); if (!a) return;
        var act = a.getAttribute('data-action');
        if (act === 'inspect-reset') self.resetInspect();
        else if (act === 'inspect-toggle' && self.inspect && self.inspect.api) { self.inspect.api.toggle(); self.updateInspectDemo(); }
      });
      // 全局键盘
      window.addEventListener('keydown', function (e) {
        if (self.egg && self.egg.openState) return;
        var tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;
        if (!$('confirmModal').classList.contains('hidden')) {
          if (e.key === 'Escape') self.closeConfirm();
          return;
        }
        if (!$('inspectModal').classList.contains('hidden')) {
          if (e.key === 'Escape') self.closeInspector();
          return;
        }
        if (!$('tocModal').classList.contains('hidden')) { if (e.key === 'Escape') self.closeModal($('tocModal')); return; }
        var keysModal = $('keysModal');
        if (keysModal && !keysModal.classList.contains('hidden')) { if (e.key === 'Escape' || e.key === '?') self.toggleKeysHelp(); return; }
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); self.goNext(); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); self.goPrev(); }
        else if (e.key === '+' || e.key === '=') { stage.zoomIn(); }
        else if (e.key === '-' || e.key === '_') { if (stage.zoomOut) stage.zoomOut(); else stage.zoomIn(); }
        else if (e.key === '0') { stage.resetView(); }
        else if (e.key === 'p' || e.key === 'P') { if (self._pdfToggleOnePage) self._pdfToggleOnePage(); }
        else if (e.key === '[') { e.preventDefault(); if (self.chapterJump) self.chapterJump(-1); }
        else if (e.key === ']') { e.preventDefault(); if (self.chapterJump) self.chapterJump(1); }
        else if (e.key === 'Home') { e.preventDefault(); if (self.jumpEdge) self.jumpEdge(0); }
        else if (e.key === 'End') { e.preventDefault(); if (self.jumpEdge) self.jumpEdge(1); }
        else if (e.key === '?' || (e.key === '/' && e.shiftKey)) { e.preventDefault(); self.toggleKeysHelp(); }
      });
      window.addEventListener('resize', function () { self.applyLayout(); requestAnimationFrame(function () { stage.resize(); }); });
    },
    findQuestion: function (qid) {
      for (var pk in D.quizzes) { var arr = D.quizzes[pk]; for (var i = 0; i < arr.length; i++) if (arr[i].id === qid) return arr[i]; }
      return null;
    },
    resetAllProgress: function () {
      var self = this;
      var nCorrect = Object.keys(this.state.correct).length, nAttempts = Object.keys(this.state.attempts).length;
      if (!nCorrect && !nAttempts) { this.showToast('当前没有可重置的学习记录。'); return; }
      this.confirmDialog('重置学习进度？', '将清除 ' + nCorrect + ' 条热身答对记录与 ' + nAttempts + ' 条作答尝试，并广播给已接入的宿主。重置前会自动保存快照，可在 12 秒内撤销。', '确认重置', function () {
        self.state.undoSnapshot = {
          at: Date.now(), correct: JSON.parse(JSON.stringify(self.state.correct)), attempts: JSON.parse(JSON.stringify(self.state.attempts))
        };
        try { localStorage.setItem(STORE_KEY_UNDO, JSON.stringify(self.state.undoSnapshot)); } catch (e) { }
        self.state.correct = {}; self.state.attempts = {}; self.state.quizFeedback = {};
        self.saveProgress(); self.updateMasteryUI(); self.renderActiveTab();
        self.showUndoToast('学习进度已重置（清除 ' + nCorrect + ' 条答对记录），可撤销', 12000);
      });
    },
    undoReset: function () {
      var snap = this.state.undoSnapshot;
      if (!snap || !snap.correct) { try { snap = JSON.parse(localStorage.getItem(STORE_KEY_UNDO) || 'null'); } catch (e) { snap = null; } }
      if (!snap || !snap.correct) { this.showToast('没有可撤销的重置。'); return; }
      this.state.correct = snap.correct || {}; this.state.attempts = snap.attempts || {}; this.state.quizFeedback = {};
      this.state.undoSnapshot = null;
      try { localStorage.removeItem(STORE_KEY_UNDO); } catch (e) { }
      this.saveProgress(); this.updateMasteryUI(); this.renderActiveTab();
      this.showToast('已撤销重置，恢复 ' + Object.keys(this.state.correct).length + ' 条热身答对记录。');
    },
    showUndoToast: function (msg, ms) {
      var t = $('toast'); if (!t) return;
      t.innerHTML = esc(msg) + ' <button class="toast-undo" data-action="undo-reset">撤销</button>';
      t.classList.remove('hidden'); t.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.classList.add('hidden'); }, 260); }, ms || 8000);
    },
    confirmDialog: function (title, text, okLabel, onOk) {
      var modal = $('confirmModal');
      if (!modal) { if (root.confirm && root.confirm(text)) onOk(); return; }
      $('confirmTitle').textContent = title || '请确认';
      $('confirmText').textContent = text || '';
      $('confirmOk').textContent = okLabel || '确认';
      this._confirmCb = onOk;
      this._confirmReturn = document.activeElement;
      modal.classList.remove('hidden');
      try { $('confirmCancel').focus(); } catch (e) { }
    },
    closeConfirm: function () {
      var modal = $('confirmModal'); if (!modal) return;
      modal.classList.add('hidden'); this._confirmCb = null;
      try { if (this._confirmReturn && this._confirmReturn.focus) this._confirmReturn.focus(); } catch (e) { }
    },
    applyLayout: function () {
      var w = window.innerWidth;
      var px = 0;
      if (w <= 820) px = 0;
      else if (w >= 1220) {
        var panelW = w >= 1320 ? 364 : 342;
        px = (panelW + 18 - (18 + 208)) / 2;
      } else if (w >= 1100) px = (342 + 18) / 2;
      else px = (326 + 14) / 2;
      this.stage.setViewShiftPx(px);
    },

    // ---------- 悬停提示 ----------
    onHover: function (info) {
      this.state.hoverInfo = info || null;
      var tip = $('hoverTip');
      if (!info) { tip.classList.remove('show'); return; }
      var text = '';
      if (info.type === 'model') {
        var m = D.models[info.modelId];
        if (info.componentId) {
          var comp = (m.components || []).filter(function (c) { return c.id === info.componentId; })[0];
          text = comp ? (comp.name + ' · ' + comp.role + ' · 点击查看原理') : m.cn + ' · 点击选择';
        } else if (info.atom) text = info.atom.name + '原子 ' + info.atom.symbol + ' · 点击高亮并查看键长/键角';
        else if (info.bondLen) {
          var bm = D.models[info.modelId] || D.models[this.state.selectedId];
          text = '共价键 · 键长 ' + (X.Provenance ? X.Provenance.fmtLength(bm, Number(info.bondLen)) : (Number(info.bondLen).toFixed(3) + ' Å')) + ' · 点击原子可查看相连的键长/键角';
        }
        else text = m.cn + ' ' + (m.type === 'molecule' ? '· 拖拽旋转 / 滚轮缩放 / 点击选择' : '· 点击选择 / 拖拽旋转');
      } else if (info.type === 'keyword') {
        var km = D.models[info.target]; text = '知识串联：' + info.term + ' → ' + (km ? km.cn + ' ' + km.name : info.target);
      } else if (info.type === 'quiz') text = '打开本页概念热身 · 即时反馈解析';
      else if (info.type === 'corner') text = '按住并拖拽页角翻页';
      tip.textContent = text;
      tip.classList.add('show');
      this.positionHoverTip();
    },
    positionHoverTip: function () {
      var tip = $('hoverTip'), p = this.state.pointer;
      var x = Math.min(window.innerWidth - tip.offsetWidth - 14, p.x + 18), y = Math.min(window.innerHeight - tip.offsetHeight - 14, p.y + 20);
      tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
    },
    hideHoverTip: function () { var tip = $('hoverTip'); if (tip) tip.classList.remove('show'); this.state.hoverInfo = null; },

    // ---------- 弹窗 / Toast ----------
    openModal: function (el) {
      this._modalReturn = document.activeElement;
      el.classList.remove('hidden');
      var f = el.querySelector('button, [href], input, select, textarea'); if (f) { try { f.focus(); } catch (e) { } }
    },
    closeModal: function (el) {
      el.classList.add('hidden');
      try { if (this._modalReturn && this._modalReturn.focus) this._modalReturn.focus(); } catch (e) { }
    },
    // 键盘快捷键帮助（? 呼出；全书模式额外显示跳章/首末页等条目）
    toggleKeysHelp: function () {
      var modal = $('keysModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'keysModal'; modal.className = 'modal hidden';
        modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', '键盘快捷键帮助');
        modal.innerHTML = '<div class="keys-card"><div class="modal-head"><div><span class="eyebrow">SHORTCUTS</span><h2>键盘快捷键</h2></div><button class="icon-close" data-keys-close aria-label="关闭快捷键帮助">✕</button></div><div class="keys-grid" id="keysGrid"></div><div class="keys-note" id="keysNote"></div></div>';
        document.body.appendChild(modal);
        modal.addEventListener('click', function (e) { if (e.target === modal || e.target.closest('[data-keys-close]')) self_closeKeys(); });
        function self_closeKeys() { App.closeModal($('keysModal')); }
      }
      if (!modal.classList.contains('hidden')) { this.closeModal(modal); return; }
      var pdf = !!(D && D.isPDFBook);
      var rows = [
        ['← / →', '上一页 / 下一页'],
        ['PageUp / PageDown', '翻页（同方向键）'],
        ['+ / −', '放大 / 缩小视角'],
        ['0', '复位视角'],
        ['拖右下页角', '手动翻页'],
        ['T', '文字阅读版（无障碍）'],
        ['?', '打开本帮助']
      ];
      if (pdf) {
        rows.push(['[ / ]', '上一章 / 下一章起始页']);
        rows.push(['Home / End', '全书第一页 / 最后一页']);
        rows.push(['P', '单页近读开关']);
      }
      $('keysGrid').innerHTML = rows.map(function (r) {
        return '<div class="keys-row"><span class="keys-keys">' + r[0].split(' / ').map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join('') + '</span><span class="keys-desc">' + esc(r[1]) + '</span></div>';
      }).join('');
      $('keysNote').textContent = pdf ? '提示：点击顶部阅读进度条或底部页码条可快速跳页；左栏章节列表直达任意章节。' : '提示：全书模式下还支持 [ ] 跳章、Home / End 首末页与顶部阅读进度条快速定位。';
      this.openModal(modal);
    },
    showToast: function (msg, ms) {
      var t = $('toast'); if (!t) return;
      t.textContent = msg; t.classList.remove('hidden'); t.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.classList.add('hidden'); }, 260); }, ms || 3200);
    },

    // ---------- 模型检视台 ----------
    openInspector: function (id) {
      var self = this, model = D.models[id]; if (!model) return;
      $('inspectTitle').textContent = model.cn + ' · ' + model.name;
      $('inspectEyebrow').textContent = model.type === 'molecule' ? '3D 分子检视台' : '3D 实验装置检视台';
      var subD = function (s) { return String(s || '').replace(/\d+/g, function (d) { return d.replace(/./g, function (c) { return '₀₁₂₃₄₅₆₇₈₉'[+c]; }); }); };
      var tidy = X.Provenance ? X.Provenance.tidyNote : function (s) { return s || ''; };
      var metrics = model.metrics.map(function (x) { return '<div class="metric"><div class="metric-value">' + esc(x.label === '分子式' ? subD(x.value) : x.value) + '</div><div class="metric-label">' + esc(x.label) + '</div><div class="metric-note">' + esc(tidy(x.note || '')) + '</div></div>'; }).join('');
      var info = '<div class="inspect-tagline">' + esc(model.tagline) + '</div><div class="metrics inspect-metrics">' + metrics + '</div>';
      if (X.Provenance) info += X.Provenance.blockHtml(model);
      if (model.equation) info += '<div class="equation-box">' + esc(model.equation) + '</div>';
      info += '<div class="principle-card">' + esc(model.principle) + '</div>';
      var html = info;
      if (model.type === 'apparatus') {
        html += '<div class="demo-card"><div class="demo-row"><button class="demo-btn" id="inspectDemoBtn" data-action="inspect-toggle"><span class="demo-dot"></span><span id="inspectDemoLabel">开始演示</span></button><span class="demo-state" id="inspectDemoState"></span></div><div class="demo-reading" id="inspectDemoReading"></div></div>';
      }
      html += '<div class="inspect-buttons"><button class="btn-ghost" data-action="inspect-reset">复位视角与旋转</button></div>';
      $('inspectInfo').innerHTML = html;
      this.initInspector();
      this.ensureInspectHud();
      var tipEl = $('inspectTip');
      if (tipEl) tipEl.innerHTML = model.type === 'molecule'
        ? '<span>拖拽旋转</span><span>滚轮缩放</span><span>点击原子测键长 / 键角</span>'
        : '<span>拖拽旋转</span><span>滚轮缩放</span><span>点击右侧按钮触发动态演示</span>';
      this._inspectReturn = document.activeElement;
      $('inspectModal').classList.remove('hidden');
      try { $('inspectClose').focus(); } catch (e) { }
      var ins = this.inspect;
      if (ins.object) { ins.scene.remove(ins.object.root); X.Chem.disposeObject(ins.object.root); ins.object = null; ins.api = null; }
      var built = X.Chem.build(model, 'inspect');
      ins.object = built; ins.api = built.api || null; ins.model = model;
      ins.picks = [];
      ins.pivot = built.pivot; ins.orient = built.orient;
      ins.rot = { x: 0, y: model.type === 'apparatus' ? -0.28 : 0 };
      built.pivot.rotation.set(ins.rot.x, ins.rot.y, 0);
      // 自适应相机距离
      var maxDim = Math.max(built.size.x, built.size.y, built.size.z) || 2;
      var fov = 36, half = fov * Math.PI / 360;
      ins.baseDist = (maxDim * 0.5) / Math.tan(half) * 1.12 + 0.2;
      ins.zoom = 1; ins.time = 0; ins.userRotated = false; ins.dragging = false;
      built.pivot.position.set(0, 0, 0);
      ins.scene.add(built.root);
      ins.root = built.root;
      this.updateInspectHud(ins);
      $('inspectModal').classList.remove('hidden');
      this.updateInspectDemo();
      requestAnimationFrame(function () { self.resizeInspector(); ins.lastT = performance.now(); ins.open = true; self.inspectLoop(); });
    },
    initInspector: function () {
      if (this.inspect) return;
      var canvas = $('inspectCanvas');
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x000000, 0);
      var scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xfff8ee, 0x5c5c50, 0.55));
      var key = new THREE.DirectionalLight(0xfff6ea, 0.80); key.position.set(-3.5, 5, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
      var fill = new THREE.DirectionalLight(0xdceaff, 0.16); fill.position.set(4, 2, 3); scene.add(fill);
      var camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
      var ins = this.inspect = { renderer: renderer, scene: scene, camera: camera, canvas: canvas, open: false, zoom: 1, baseDist: 5, rot: { x: 0, y: 0 }, dragging: false, lastX: 0, lastY: 0, time: 0, object: null, api: null };
      var self = this;
      canvas.addEventListener('pointerdown', function (e) {
        ins.dragging = true; ins.lastX = e.clientX; ins.lastY = e.clientY; ins.moved = false; ins.userRotated = true;
        ins.downX = e.clientX; ins.downY = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!ins.dragging) return;
        var dx = e.clientX - ins.lastX, dy = e.clientY - ins.lastY; ins.lastX = e.clientX; ins.lastY = e.clientY;
        if (Math.abs(dx) + Math.abs(dy) > 1) ins.moved = true;
        ins.rot.y += dx * 0.012; ins.rot.x = Math.max(-1.25, Math.min(1.25, ins.rot.x + dy * 0.01));
      });
      canvas.addEventListener('pointerup', function (e) {
        var wasDrag = ins.moved, dragging = ins.dragging; ins.dragging = false;
        if (dragging && !wasDrag) self.pickInspectAtom(e.clientX, e.clientY);
      });
      canvas.addEventListener('pointercancel', function () { ins.dragging = false; });
      canvas.addEventListener('wheel', function (e) { e.preventDefault(); ins.zoom = Math.max(0.55, Math.min(2.2, ins.zoom * (e.deltaY > 0 ? 1.08 : 0.925))); }, { passive: false });
      window.addEventListener('resize', function () { if (ins.open) self.resizeInspector(); });
      this._inspectAnim = this.inspectLoop.bind(this);
    },
    ensureInspectHud: function () {
      var wrap = document.querySelector('.inspect-canvas-wrap'); if (!wrap) return null;
      var hud = document.getElementById('inspectMeasure');
      if (!hud) {
        hud = document.createElement('div'); hud.id = 'inspectMeasure'; hud.className = 'inspect-measure'; hud.setAttribute('aria-live', 'polite');
        wrap.appendChild(hud);
        var self = this;
        hud.addEventListener('click', function (e) {
          var b = e.target.closest('[data-action="inspect-clear"]');
          if (b && self.inspect) self.clearInspectPicks(self.inspect);
        });
      }
      return hud;
    },
    clearInspectPicks: function (ins) {
      if (!ins) return;
      (ins.picks || []).forEach(function (mesh) {
        var sh = mesh.userData.__pickShell;
        if (sh) { mesh.remove(sh); if (sh.geometry) sh.geometry.dispose(); if (sh.material) sh.material.dispose(); delete mesh.userData.__pickShell; }
      });
      ins.picks = [];
      this.updateInspectHud(ins);
    },
    addPickShell: function (mesh) {
      if (mesh.userData.__pickShell) return;
      var pr = (mesh.geometry && mesh.geometry.parameters && mesh.geometry.parameters.radius) || 0.12;
      // 背面外壳做描边光环：只露出一圈金色轮廓，不遮挡原子本身的 CPK 配色
      var sh = new THREE.Mesh(new THREE.SphereGeometry(pr * 1.24, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.BackSide }));
      sh.renderOrder = 30; sh.userData.isPickMarker = true;
      mesh.add(sh); mesh.userData.__pickShell = sh;
    },
    pickInspectAtom: function (clientX, clientY) {
      var ins = this.inspect; if (!ins || !ins.object || !ins.object.built || !ins.object.built.atoms) return;
      var r = ins.canvas.getBoundingClientRect();
      var n = { x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 };
      if (!ins.raycaster) ins.raycaster = new THREE.Raycaster();
      ins.raycaster.setFromCamera(n, ins.camera);
      var hits = ins.raycaster.intersectObjects(ins.object.built.atoms, false);
      if (!hits.length) return;
      this.toggleInspectPick(ins, hits[0].object);
    },
    toggleInspectPick: function (ins, mesh) {
      if (!mesh || !mesh.userData || !mesh.userData.atom || !ins) return;
      if (!ins.picks) ins.picks = [];
      var at = ins.picks.indexOf(mesh);
      if (at >= 0) {
        var sh = mesh.userData.__pickShell;
        if (sh) { mesh.remove(sh); if (sh.geometry) sh.geometry.dispose(); if (sh.material) sh.material.dispose(); delete mesh.userData.__pickShell; }
        ins.picks.splice(at, 1);
      } else {
        if (ins.picks.length >= 3) {
          // 超过 3 个时自动清空重选，保证第 2 个原子始终是键角顶点
          var old = ins.picks.slice(); ins.picks = [];
          old.forEach(function (m) { var s = m.userData.__pickShell; if (s) { m.remove(s); if (s.geometry) s.geometry.dispose(); if (s.material) s.material.dispose(); delete m.userData.__pickShell; } });
        }
        ins.picks.push(mesh); this.addPickShell(mesh);
      }
      ins.userRotated = true;
      this.updateInspectHud(ins);
    },
    updateInspectHud: function (ins) {
      var hud = document.getElementById('inspectMeasure'); if (!hud) return;
      if (!ins || !ins.model || ins.model.type !== 'molecule') { hud.style.display = 'none'; return; }
      hud.style.display = '';
      var picks = ins.picks || [];
      function nm(mesh) { var a = mesh.userData.atom; return a.symbol + (a.index + 1) + ' ' + a.name; }
      function dist(a, b) { var p = a.userData.atom.pos, q = b.userData.atom.pos; return Math.sqrt(Math.pow(p[0] - q[0], 2) + Math.pow(p[1] - q[1], 2) + Math.pow(p[2] - q[2], 2)); }
      function bondOrder(i, j) {
        var g = ins.model.graph; if (!g || !g.b) return 0;
        for (var k = 0; k < g.b.length; k++) { var b = g.b[k]; if ((b[0] === i && b[1] === j) || (b[1] === i && b[0] === j)) return Number(b[2]) || 1; }
        return 0;
      }
      function orderName(o) { return o === 1.5 || o === 1.6 ? '芳香键' : o === 2 ? '双键' : o === 3 ? '三键' : o ? '单键' : '未直接成键'; }
      var fLen0 = X.Provenance ? function (v) { return X.Provenance.fmtLength(ins.model, v); } : function (v) { return v.toFixed(3) + ' Å'; };
      var fAng0 = X.Provenance ? function (v) { return X.Provenance.fmtAngle(ins.model, v); } : function (v) { return v.toFixed(1) + '°'; };
      var html = '<div class="im-title"><span>原子测量</span><button class="im-clear" data-action="inspect-clear"' + (picks.length ? '' : ' disabled') + '>清除测量</button></div>';
      if (!picks.length) {
        html += '<p>点击模型上的原子：选 <b>2</b> 个测键长，选 <b>3</b> 个测键角（第 2 个为顶点）</p>';
      } else if (picks.length === 1) {
        html += '<p>已选 ① <b>' + esc(nm(picks[0])) + '</b>　再选 1 个原子测键长</p>';
      } else if (picks.length === 2) {
        var o = bondOrder(picks[0].userData.atom.index, picks[1].userData.atom.index);
        html += '<p>① ' + esc(nm(picks[0])) + '　② ' + esc(nm(picks[1])) + '</p>';
        html += '<p class="im-result">距离 = <strong>' + esc(fLen0(dist(picks[0], picks[1]))) + '</strong>' + (o ? ' · ' + orderName(o) : '') + '</p>';
        html += '<p class="im-prov">' + esc(X.Provenance ? X.Provenance.of(ins.model).hint : '') + '</p>';
        html += '<p class="im-hint">再选 1 个原子测键角</p>';
      } else {
        var a = picks[0].userData.atom.pos, v = picks[1].userData.atom.pos, c = picks[2].userData.atom.pos;
        var u = [a[0] - v[0], a[1] - v[1], a[2] - v[2]], w = [c[0] - v[0], c[1] - v[1], c[2] - v[2]];
        var nu = Math.sqrt(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]), nw = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
        var cs = Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (nu * nw || 1)));
        var deg = Math.acos(cs) * 180 / Math.PI;
        html += '<p>∠ ' + esc(nm(picks[0])) + ' — <b>' + esc(nm(picks[1])) + '</b> — ' + esc(nm(picks[2])) + '</p>';
        html += '<p class="im-result">键角 = <strong>' + esc(fAng0(deg)) + '</strong></p>';
        html += '<p class="im-hint">键长 ' + esc(fLen0(dist(picks[0], picks[1]))) + ' · ' + esc(fLen0(dist(picks[1], picks[2]))) + '</p>';
        html += '<p class="im-prov">' + esc(X.Provenance ? X.Provenance.of(ins.model).hint : '') + '</p>';
      }
      hud.innerHTML = html;
    },
    resizeInspector: function () {
      var ins = this.inspect; if (!ins) return;
      var w = ins.canvas.parentElement.clientWidth, h = ins.canvas.parentElement.clientHeight;
      if (!w || !h) return;
      ins.renderer.setSize(w, h, false); ins.camera.aspect = w / h; ins.camera.updateProjectionMatrix();
    },
    resetInspect: function () {
      var ins = this.inspect; if (!ins) return;
      ins.rot = { x: 0, y: ins.model.type === 'apparatus' ? -0.28 : 0 }; ins.zoom = 1; ins.userRotated = false;
      this.clearInspectPicks(ins);
    },
    updateInspectDemo: function () {
      var ins = this.inspect; if (!ins || !ins.model) return;
      var id = ins.model.id, api = ins.api, label = $('inspectDemoLabel');
      if (!api || !label) return;
      var on = api.isOn ? api.isOn() : false;
      if (id === 'galvanic') { label.textContent = on ? '断开开关 · 停止演示' : '闭合开关 · 开始演示'; $('inspectDemoState').textContent = on ? '回路闭合 · 电流表偏转' : '回路断开'; $('inspectDemoReading').textContent = ''; }
      else if (id === 'distillation') { label.textContent = on ? '熄灭酒精灯 · 停止加热' : '点燃酒精灯 · 开始蒸馏'; $('inspectDemoState').textContent = on ? '加热中 · 蒸气冷凝' : '未加热'; $('inspectDemoReading').textContent = '馏出液收集进度 ' + Math.round((api.getProgress ? api.getProgress() : 0) * 100) + '%'; }
      else if (id === 'titration') { var p = api.getProgress ? api.getProgress() : 0; label.textContent = on ? '关闭旋塞 · 暂停滴定' : (p >= 0.999 ? '重新装液 · 再次滴定' : '打开旋塞 · 开始滴定'); $('inspectDemoState').textContent = on ? '滴定中' : (p >= 0.999 ? '已达到终点' : '旋塞关闭'); $('inspectDemoReading').textContent = '已滴加 ' + api.getReading() + ' / 20.00 mL'; }
      var btn = $('inspectDemoBtn'); if (btn) btn.classList.toggle('on', on);
    },
    inspectLoop: function () {
      var ins = this.inspect; if (!ins || !ins.open) return;
      var now = performance.now(); var dt = Math.min(0.05, Math.max(0.001, (now - (ins.lastT || now)) / 1000)); ins.lastT = now; ins.time += dt;
      var reduce = false; try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
      if (ins.object) {
        if (!ins.dragging) {
          if (ins.model.type === 'molecule' && !ins.userRotated && !reduce) ins.rot.y += dt * 0.28;
          else if (ins.model.type === 'apparatus' && !reduce) ins.rot.y += dt * 0.1;
          ins.rot.x += (0 - ins.rot.x) * Math.min(1, dt * 1.2) * (ins.dragging ? 0 : 0.25);
        }
        ins.pivot.rotation.set(ins.rot.x, ins.rot.y, 0);
        if (ins.api && ins.api.update) ins.api.update(dt, ins.time);
      }
      var dist = ins.baseDist * ins.zoom;
      ins.camera.position.set(0, 0.35, dist);
      ins.camera.lookAt(0, 0.0, 0);
      ins.renderer.render(ins.scene, ins.camera);
      if (this.inspect && Math.floor(ins.time * 4) !== ins._lastTick) { ins._lastTick = Math.floor(ins.time * 4); this.updateInspectDemo(); }
      this.inspectRAF = requestAnimationFrame(this._inspectAnim);
    },
    closeInspector: function () {
      var ins = this.inspect; if (!ins) return;
      ins.open = false; cancelAnimationFrame(this.inspectRAF);
      $('inspectModal').classList.add('hidden');
      if (ins.object) { ins.scene.remove(ins.object.root); X.Chem.disposeObject(ins.object.root); ins.object = null; ins.api = null; }
      try { if (this._inspectReturn && this._inspectReturn.focus) this._inspectReturn.focus(); } catch (e) { }
    },

    // ---------- 蛋仔模式 ----------
    openEgg: function () {
      if (!this.egg) {
        this.egg = new X.EggLab($('eggModal'));
        var self = this;
        this.egg.onClose = function () { self.stage.setPaused(false); self.stage.resize(); self.stage.lastT = performance.now(); };
      }
      this.hideHoverTip();
      this.stage.setPaused(true);
      this.egg.open();
    }
  };

  function startApp() { if (!App._started) { App._started = true; App.init(); } }
  function scheduleStart() { setTimeout(startApp, 0); }
  function bootWatch() {
    if (X.BootReady) X.BootReady.then(scheduleStart, scheduleStart);
    else setTimeout(function () { if (X.BootReady) X.BootReady.then(scheduleStart, scheduleStart); else scheduleStart(); }, 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootWatch); else bootWatch();
  window.Xuebu.App = App;
})(window);
