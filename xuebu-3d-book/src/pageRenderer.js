/* ============================================================
 * 教材页面渲染器（Canvas 2D → 3D 页纹理）
 * 保持“标题—导语—正文—图区—随堂检测—页脚”的教材版式。
 * 同时输出可点击热区：关键词 rect / 随堂检测 rect。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var CW = 960, CH = 1344;
  var INK = '#24352f', MUTED = '#6d7c72', ACCENT = '#0e756b', AMBER = '#c47832';
  var SANS = '"Microsoft YaHei","PingFang SC","Noto Sans SC","Hiragino Sans GB",sans-serif';
  var SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun",serif';

  function rr(ctx, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makePaper(pageIndex) {
    var c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    var g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#fbf6e9'); bg.addColorStop(0.5, '#f8f1e0'); bg.addColorStop(1, '#f1e7d2');
    g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
    // 纸张纤维与细小斑点
    var rnd = mulberry32(9187 + pageIndex * 7919);
    for (var i = 0; i < 1150; i++) {
      var x = rnd() * CW, y = rnd() * CH, a = rnd();
      g.fillStyle = a > 0.5 ? 'rgba(120,96,60,' + (0.018 + rnd() * 0.035) + ')' : 'rgba(255,255,255,' + (0.05 + rnd() * 0.08) + ')';
      g.beginPath(); g.arc(x, y, 0.5 + rnd() * 1.5, 0, 6.283); g.fill();
    }
    g.lineWidth = 0.7;
    for (var j = 0; j < 80; j++) {
      var sx = rnd() * CW, sy = rnd() * CH, len = 10 + rnd() * 34;
      g.strokeStyle = 'rgba(130,105,70,' + (0.025 + rnd() * 0.03) + ')';
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + len, sy + (rnd() - 0.5) * 5); g.stroke();
    }
    // 书脊侧（内缝）阴影
    var inner = g.createLinearGradient(pageIndex % 2 === 0 ? CW - 95 : 0, 0, pageIndex % 2 === 0 ? CW : 95, 0);
    if (pageIndex % 2 === 0) {
      inner.addColorStop(0, 'rgba(70,48,22,0)'); inner.addColorStop(0.72, 'rgba(70,48,22,0.055)'); inner.addColorStop(1, 'rgba(50,32,12,0.22)');
    } else {
      inner.addColorStop(0, 'rgba(50,32,12,0.22)'); inner.addColorStop(0.28, 'rgba(70,48,22,0.055)'); inner.addColorStop(1, 'rgba(70,48,22,0)');
    }
    g.fillStyle = inner; g.fillRect(0, 0, CW, CH);
    // 页边微黄
    var edge = g.createLinearGradient(0, 0, 0, CH);
    edge.addColorStop(0, 'rgba(160,120,60,0.07)'); edge.addColorStop(0.08, 'rgba(160,120,60,0)');
    edge.addColorStop(0.92, 'rgba(150,110,55,0)'); edge.addColorStop(1, 'rgba(150,110,55,0.10)');
    g.fillStyle = edge; g.fillRect(0, 0, CW, CH);
    return c;
  }

  var PUNCT = /^[，。；：、！？）》”’】…—,.;:!?)]$/;
  function tokenize(text) {
    var raw = text.match(/[A-Za-z0-9₀-₉⁺⁻²³·—=+−/%.]+|[\u4e00-\u9fff]|[^\s]/g) || [];
    // 让标点尽量跟随前一个词，避免出现在行首
    var withOffsets = [], pos = 0;
    var reTok = /[A-Za-z0-9₀-₉⁺⁻²³·—=+−/%.]+|[\u4e00-\u9fff]|[^\s]|\s+/g, m;
    while ((m = reTok.exec(text))) withOffsets.push({ text: m[0], start: m.index, end: m.index + m[0].length, space: /^\s+$/.test(m[0]) });
    var merged = [];
    for (var i = 0; i < withOffsets.length; i++) {
      var t = withOffsets[i];
      if (!t.space && PUNCT.test(t.text) && merged.length && !merged[merged.length - 1].space) {
        var p = merged[merged.length - 1];
        p.text += t.text; p.end = t.end; p.closePunct = true;
      } else merged.push({ text: t.text, start: t.start, end: t.end, space: t.space, closePunct: false });
    }
    return merged;
  }

  function findMatches(text, keywords) {
    var out = [];
    (keywords || []).forEach(function (k) {
      var from = 0, at;
      while ((at = text.indexOf(k.term, from)) !== -1) {
        out.push({ start: at, end: at + k.term.length, target: k.target, term: k.term });
        from = at + Math.max(1, k.term.length);
      }
    });
    out.sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start); });
    var chosen = [], lastEnd = -1;
    out.forEach(function (m) { if (m.start >= lastEnd) { chosen.push(m); lastEnd = m.end; } });
    return chosen;
  }

  // 将一段文字排成行；返回 [{tokens:[{text,x,w,hit,...}]}]
  function layoutText(ctx, text, font, maxWidth, keywords) {
    ctx.font = font;
    var tokens = tokenize(text);
    var matches = findMatches(text, keywords);
    function matchAt(tok) {
      for (var i = 0; i < matches.length; i++) if (matches[i].start <= tok.start && tok.start < matches[i].end) return matches[i];
      return null;
    }
    var lines = [], line = [], x = 0, pendingSpace = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      var w = ctx.measureText(t.text).width;
      if (t.space) { if (line.length) pendingSpace = Math.max(pendingSpace, w); continue; }
      var add = line.length ? pendingSpace : 0;
      if (line.length && x + add + w > maxWidth) {
        lines.push(line); line = []; x = 0; pendingSpace = 0; add = 0;
      }
      var hit = t.closePunct ? null : matchAt(t);
      line.push({ text: t.text, x: x + add, w: w, hit: hit });
      x += add + w; pendingSpace = 0;
    }
    if (line.length) lines.push(line);
    return lines;
  }

  function drawLines(ctx, lines, x0, startY, lineHeight, fontSize, color, activeId, hits, draw) {
    ctx.font = ctx._font;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    for (var li = 0; li < lines.length; li++) {
      var baseline = startY + li * lineHeight;
      var line = lines[li];
      for (var ti = 0; ti < line.length; ti++) {
        var t = line[ti];
        var x = x0 + t.x;
        var active = t.hit && t.hit.target === activeId;
        if (draw && t.hit) {
          if (active) {
            ctx.fillStyle = 'rgba(255,190,70,0.50)';
            rr(ctx, x - 2, baseline - fontSize * 0.9, t.w + 4, fontSize * 1.17, 5); ctx.fill();
          }
          ctx.save();
          ctx.strokeStyle = active ? '#b85c12' : 'rgba(14,117,107,0.55)';
          ctx.lineWidth = active ? 2.6 : 1.6;
          if (!active) ctx.setLineDash([2, 5]);
          ctx.beginPath(); ctx.moveTo(x, baseline + fontSize * 0.2); ctx.lineTo(x + t.w, baseline + fontSize * 0.2); ctx.stroke();
          ctx.restore();
        }
        if (draw) {
          ctx.fillStyle = t.hit ? (active ? '#8a3b08' : '#0b665e') : color;
          ctx.fillText(t.text, x, baseline);
        }
        if (t.hit && draw) {
          hits.push({ x: x - 3, y: baseline - fontSize * 0.95, w: t.w + 6, h: fontSize * 1.25, target: t.hit.target, term: t.hit.term });
        }
      }
    }
    return startY + lines.length * lineHeight;
  }

  function drawFigureBox(ctx, page, model) {
    var x = 84, y = 900, w = 792, h = 212;
    ctx.save();
    var g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#f3ead8'); g.addColorStop(1, '#ebdfc7');
    rr(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(160,132,86,0.62)'; ctx.lineWidth = 2; ctx.setLineDash([9, 8]); ctx.stroke();
    ctx.setLineDash([]);
    // 角落水印：分子或装置线稿
    ctx.save(); ctx.globalAlpha = 0.22; ctx.strokeStyle = ACCENT; ctx.lineWidth = 2.2;
    var cx = x + w - 118, cy = y + h / 2 + 2;
    ctx.beginPath(); ctx.arc(cx, cy, 61, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, 86, 28, -0.55, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, 86, 28, 0.55, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 6.283); ctx.fillStyle = ACCENT; ctx.fill();
    ctx.restore();
    // 标签
    ctx.font = '600 19px ' + SANS;
    var label = model ? '3D 交互模型' : '知识网络';
    var lw = ctx.measureText(label).width + 30;
    rr(ctx, x + 24, y + 20, lw, 34, 17); ctx.fillStyle = 'rgba(14,117,107,0.11)'; ctx.fill();
    ctx.fillStyle = ACCENT; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 39, y + 38);
    ctx.textBaseline = 'alphabetic';
    if (model) {
      ctx.fillStyle = INK; ctx.font = '700 30px ' + SANS;
      ctx.fillText(model.name + '　' + model.cn, x + 26, y + 98);
      ctx.font = '400 19px ' + SERIF; ctx.fillStyle = MUTED;
      var cap = page.caption || '';
      wrapPlain(ctx, cap, x + 26, y + 132, 500, 25, 2);
      ctx.font = '600 18px ' + SANS; ctx.fillStyle = ACCENT;
      ctx.fillText('轻点悬浮模型 · 拖拽旋转 · 滚轮缩放', x + 26, y + 188);
    } else {
      ctx.fillStyle = INK; ctx.font = '700 30px ' + SANS;
      ctx.fillText('结构 → 反应 → 实验', x + 26, y + 98);
      ctx.font = '400 19px ' + SERIF; ctx.fillStyle = MUTED;
      ctx.fillText('打开右侧「知识串联」，点击任意节点即可跳转到对应章节。', x + 26, y + 132);
      ctx.font = '600 18px ' + SANS; ctx.fillStyle = ACCENT;
      ctx.fillText('9 个模型 · 6 个核心概念 · 19 条关联', x + 26, y + 188);
    }
    ctx.restore();
  }

  function wrapPlain(ctx, text, x, y, maxW, lineH, maxLines) {
    var line = '', lines = [];
    for (var i = 0; i < text.length; i++) {
      var test = line + text[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = text[i]; } else line = test;
    }
    if (line) lines.push(line);
    for (var j = 0; j < Math.min(lines.length, maxLines); j++) {
      var out = lines[j];
      if (j === maxLines - 1 && lines.length > maxLines) out = out.slice(0, -1) + '…';
      ctx.fillText(out, x, y + j * lineH);
    }
  }

  function drawQuizBadge(ctx) {
    var x = 84, y = 1166, w = 792, h = 118;
    ctx.save();
    var g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#0e5f57'); g.addColorStop(0.62, '#117469'); g.addColorStop(1, '#16857a');
    rr(ctx, x, y, w, h, 22); ctx.fillStyle = g; ctx.fill();
    // 装饰圆
    ctx.save(); rr(ctx, x, y, w, h, 22); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + w - 34, y + 16, 84, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w - 34, y + 16, 108, 0, 6.283); ctx.stroke();
    ctx.restore();
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff'; ctx.font = '700 30px ' + SANS; ctx.fillText('随堂检测', x + 30, y + 50);
    ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.font = '500 20px ' + SANS;
    ctx.fillText('单选 · 判断 · 填空　即时反馈与错题关联', x + 30, y + 88);
    // 右侧按钮
    rr(ctx, x + w - 204, y + 34, 174, 50, 25); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 21px ' + SANS; ctx.textAlign = 'center';
    ctx.fillText('开始作答  →', x + w - 117, y + 67);
    ctx.textAlign = 'left';
    ctx.restore();
    return { x: x, y: y, w: w, h: h };
  }

  function drawFooter(ctx, page, pageIndex) {
    var left = pageIndex % 2 === 0;
    ctx.save();
    ctx.strokeStyle = 'rgba(60,78,68,0.22)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(84, 1306); ctx.lineTo(CW - 84, 1306); ctx.stroke();
    ctx.font = '500 18px ' + SANS; ctx.fillStyle = MUTED; ctx.textAlign = 'center';
    ctx.fillText('学补 · 化工材料专业 3D 立体书', CW / 2, 1334);
    ctx.font = '700 21px ' + SANS; ctx.fillStyle = ACCENT;
    ctx.textAlign = left ? 'left' : 'right';
    ctx.fillText('—  ' + String(page.no).padStart(2, '0') + '  —', left ? 84 : CW - 84, 1334);
    ctx.restore();
  }

  function render(ctx, page, pageIndex, activeId) {
    if (!ctx.canvas._paperBg) ctx.canvas._paperBg = makePaper(pageIndex);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    ctx.drawImage(ctx.canvas._paperBg, 0, 0);
    var model = page.modelId ? X.DATA.models[page.modelId] : null;
    var hits = [];
    var kw = page.keywords || [];

    // 页眉
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = '700 21px ' + SANS; ctx.fillStyle = ACCENT;
    ctx.fillText(page.chapter + '　/　' + page.chapterTitle, 84, 82);
    ctx.textAlign = 'right'; ctx.font = '500 17px ' + SANS; ctx.fillStyle = MUTED;
    ctx.fillText('3D 立体书 · ' + X.DATA.meta.edition, CW - 84, 82);
    ctx.strokeStyle = 'rgba(32,56,48,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(84, 104); ctx.lineTo(CW - 84, 104); ctx.stroke();

    // 节标签
    ctx.textAlign = 'left'; ctx.font = '700 21px ' + SANS;
    var chipText = page.section;
    var chipW = Math.min(330, ctx.measureText(chipText).width + 40);
    rr(ctx, 84, 126, chipW, 40, 20); ctx.fillStyle = ACCENT; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(chipText, 104, 147);
    ctx.textBaseline = 'alphabetic';
    // 标题
    var titleSize = page.title.length > 10 ? 62 : 68;
    ctx.font = '700 ' + titleSize + 'px ' + SERIF; ctx.fillStyle = '#172c26';
    ctx.fillText(page.title, 82, 250);
    ctx.font = '600 20px ' + SANS; ctx.fillStyle = 'rgba(56,85,78,0.72)';
    ctx.fillText(page.subtitle, 84, 294);
    // 分隔线
    ctx.strokeStyle = '#d2c4a8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(162, 322); ctx.lineTo(CW - 84, 322); ctx.stroke();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(84, 322); ctx.lineTo(146, 322); ctx.stroke(); ctx.lineCap = 'butt';

    // 导语
    var leadFont = '600 30px ' + SERIF;
    var leadLine = 48;
    var leadLines = layoutText(ctx, page.lead, leadFont, 792, kw);
    ctx._font = leadFont;
    var yNext = drawLines(ctx, leadLines, 84, 374, leadLine, 30, '#203c35', activeId, hits, true);

    // 正文：自动挑选能放入图区上方的字号
    var choices = [29.2, 28.5, 27.8, 27.1, 26.4, 25.7];
    var chosen = null;
    for (var ci = 0; ci < choices.length; ci++) {
      var fs = choices[ci], lh = Math.round(fs * 1.66 * 10) / 10;
      var fnt = '400 ' + fs + 'px ' + SERIF;
      var firstBody = yNext + 16;
      var lastEnd = firstBody, paras = [];
      for (var pi = 0; pi < page.paragraphs.length; pi++) {
        var lines = layoutText(ctx, page.paragraphs[pi].text, fnt, 792, kw);
        paras.push(lines);
        lastEnd = lastEnd + lines.length * lh + (pi < page.paragraphs.length - 1 ? 15 : 0);
      }
      // 减去末尾多加的段间距（估算即可）
      chosen = { fs: fs, lh: lh, font: fnt, first: firstBody, paras: paras, end: lastEnd };
      if (lastEnd <= 880) break;
    }
    ctx._font = chosen.font;
    var by = chosen.first;
    for (var pj = 0; pj < chosen.paras.length; pj++) {
      by = drawLines(ctx, chosen.paras[pj], 84, by, chosen.lh, chosen.fs, INK, activeId, hits, true);
      if (pj < chosen.paras.length - 1) by += 15;
    }
    ctx._textEnd = by;

    drawFigureBox(ctx, page, model);
    var quizRect = drawQuizBadge(ctx);
    drawFooter(ctx, page, pageIndex);

    // 右下角翻页折角提示
    if (pageIndex % 2 === 1) {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#b7a683';
      ctx.beginPath(); ctx.moveTo(CW - 30, 1290); ctx.lineTo(CW - 5, 1290); ctx.lineTo(CW - 5, 1266); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    return {
      hits: hits,
      quizRect: quizRect,
      anchor: { u: 0.5, v: 1 - 1034 / CH },
      textEnd: by
    };
  }

  X.PageRenderer = { CW: CW, CH: CH, render: render };
})(window);
