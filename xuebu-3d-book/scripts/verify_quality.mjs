#!/usr/bin/env node
/**
 * 学补 · 数据层质量门禁（零浏览器依赖）
 * 覆盖路线图 P0：
 *  01 测评可信度：非教学页不发题、单选答案分布、判断正误配平、wrongLinks 同步重映射
 *  02 模型来源：全部精编模型都能归类到明确来源（力场优化 / 教学示意）
 * 用法：node scripts/verify_quality.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }

const meta = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, 'build/meta.json.gz'))).toString('utf8'));
const pages = meta.pages;

// ---- 加载 src/quiz-quality.js ----
const qctx = { window: {} }; vm.createContext(qctx); vm.runInContext(read('src/quiz-quality.js'), qctx);
const Q = qctx.window.Xuebu.QuizQuality;

const ansDist = [0, 0, 0, 0]; let total = 0, judgeT = 0, judgeF = 0, teaching = 0, nonTeaching = 0, badLegacy = 0, badId = 0, remapBad = 0, flipBad = 0;
const ids = new Set(); let dupId = 0;
for (const mp of pages) {
  const qs = Q.normalizePage(mp);
  if (Q.isTeachingPage(mp)) teaching++; else nonTeaching++;
  if (!Q.isTeachingPage(mp) && qs.length !== 0) badLegacy++;
  if (Q.isTeachingPage(mp) && qs.length !== (mp.q || []).length) badId++;
  (mp.q || []).forEach((orig, i) => {
    const q = qs[i]; if (!q) return;
    if (!q.legacy || q.version !== 'legacy-warmup-2027.01') badLegacy++;
    if (ids.has(q.id)) dupId++; ids.add(q.id);
    if (orig.type === 'single') {
      ansDist[q.answer]++;
      // 校验：新选项 i 的 wrongLinks 必须等于原选项 (i+k)%n 的 wrongLinks
      const k = q.optionRotation || 0;
      for (let j = 0; j < orig.options.length; j++) {
        const nw = (q.wrongLinks || {})[String(j)];
        const ow = (orig.wrongLinks || {})[String((j + k) % orig.options.length)];
        if (nw !== ow) { remapBad++; break; }
        if (q.options[j] !== orig.options[(j + k) % orig.options.length]) { remapBad++; break; }
      }
    }
    if (orig.type === 'judge') {
      if (q.answer) judgeT++; else judgeF++;
      if (!q.answer) {
        if (q.stem === orig.stem || q.explanation === orig.explanation) flipBad++;
      }
    }
  });
  total += qs.length;
}

check('非教学页不再发题（71 页：封面/目录/索引等）', nonTeaching === 71 && badLegacy === 0, `nonTeaching=${nonTeaching}, bad=${badLegacy}`);
check('教学内容保留三题（单选/判断/填空各 1）共 3681 道概念热身', teaching === 1227 && total === 3681 && badId === 0, `teaching=${teaching}, total=${total}`);
check('题号唯一、全部标记为 legacy-warmup', dupId === 0 && ids.size === total, `unique=${ids.size}, dup=${dupId}`);
check('单选正确项四档均衡（不再恒为 A）', Math.max(...ansDist) - Math.min(...ansDist) <= 20 && ansDist.every(x => x > 250), JSON.stringify(ansDist));
check('判断题正误配平（原题恒为正确）', Math.abs(judgeT - judgeF) <= 40 && judgeF > 550, `true=${judgeT}, false=${judgeF}`);
check('单选选项轮转时 wrongLinks 与原选项语义一致', remapBad === 0, `remapBad=${remapBad}`);
check('被改为「错误」的判断题为独立反例题（题干与解析均已改写）', flipBad === 0, `flipBad=${flipBad}`);

// ---- 模型来源分类覆盖 ----
const mctx = { window: {} }; mctx.window.window = mctx.window; vm.createContext(mctx);
for (const f of ['src/data.js', 'src/extra-models.js', 'src/provenance.js']) vm.runInContext(read(f), mctx, { filename: f });
const D = mctx.window.Xuebu.DATA, P = mctx.window.Xuebu.Provenance;
const kinds = {}; let noProv = 0;
for (const m of Object.values(D.models)) { const p = P.of(m); if (!p) noProv++; kinds[p.id] = (kinds[p.id] || 0) + 1; }
check('59 个精编模型全部有来源分类（力场优化 / 教学示意）', Object.keys(D.models).length === 59 && noProv === 0 && kinds.forcefield === 46 && kinds.spectrum === 3 && kinds.orbital === 1 && kinds.schematic === 9, JSON.stringify(kinds));
const fakeFf = { id: 'methane', type: 'molecule', src: 'rdkit' };
const fakeVec = { id: 'lf_1_0', type: 'molecule', src: 'vector-inferred' };
check('推断骨架不显示三位小数：键长一位小数、键角取整、带 ≈', P.fmtLength(fakeVec, 1.44) === '≈1.4 Å' && P.fmtAngle(fakeVec, 109.47) === '≈109°');
check('力场优化构象用近似符号并注明方法/非实验测定', P.fmtLength(fakeFf, 1.0929) === '≈1.093 Å' && /力场优化/.test(P.blockHtml(fakeFf)) && /非实验/.test(P.blockHtml(fakeFf)));

// ---- v1.2 追加门禁：概念驱动题库与按章预切 PDF 单元 ----
const cctx = { window: {} }; vm.createContext(cctx); vm.runInContext(read('src/concept-bank.js'), cctx);
const CB = cctx.window.Xuebu.ConceptBank;
const cbErrs = CB.validate();
check('概念驱动题库结构校验 0 错误（20 概念 × 4 题 = 80 题，全部带解析/常见误解/审核状态）', cbErrs.length === 0 && CB.CONCEPTS.length === 20 && CB.QUESTIONS.length === 80, JSON.stringify(cbErrs.slice(0, 3)));
const sd = [0, 0, 0, 0]; let cjt = 0, cjf = 0; const levels = {};
for (const q of CB.QUESTIONS) { if (q.type === 'single') sd[q.answer]++; if (q.type === 'judge') { q.answer ? cjt++ : cjf++; } levels[q.level] = (levels[q.level] || 0) + 1; }
check('核心题库无位置/正误猜测规律（单选 A/B/C/D 各 10，判断正误 10/10）且认知分层齐全', Math.max(...sd) - Math.min(...sd) <= 2 && Math.abs(cjt - cjf) <= 2 && levels.remember > 0 && levels.understand > 0 && levels.apply >= 10, JSON.stringify({ single: sd, judge: [cjt, cjf], levels }));
const wrongLinkBad = CB.QUESTIONS.filter(q => q.type === 'single' && q.wrongLinks && q.wrongLinks[String(q.answer)] !== undefined).length;
check('核心题库错因映射（wrongLinks）不指向正确项，全部指向合法 model/concept', wrongLinkBad === 0, `bad=${wrongLinkBad}`);
check('核心题库诚实标注审核状态（provisional 待教师人工确认，不虚标 humanReviewed）', CB.QUESTIONS.every(q => q.reviewStatus === 'provisional' && q.humanReviewed === false), CB.REVIEW_STATUS);

const unitsIdxPath = path.join(root, 'build', 'pdf-units', 'index.json');
if (fs.existsSync(unitsIdxPath)) {
  const um = JSON.parse(fs.readFileSync(unitsIdxPath, 'utf8'));
  let contiguous = true, coverOk = true, cur = 0;
  for (const u of um.units) { if (u.start !== cur || u.end <= u.start) contiguous = false; cur = u.end; if (!fs.existsSync(path.join(root, 'build', 'pdf-units', u.file))) coverOk = false; }
  if (cur !== um.totalPages) coverOk = false;
  const sizes = um.units.map(u => u.bytes);
  check('预切 PDF 单元完整无缝覆盖全书 1298 页，单块尺寸在合理区间（1–40 页）', contiguous && coverOk && um.units.every(u => (u.end - u.start) >= 1 && (u.end - u.start) <= 40), `units=${um.units.length}, avgMB=${(um.bytesTotal / um.units.length / 1048576).toFixed(2)}, minMB=${(Math.min(...sizes) / 1048576).toFixed(2)}, maxMB=${(Math.max(...sizes) / 1048576).toFixed(2)}`);
}

console.log(`\nRESULT passed=${rows.filter(r => r.ok).length} failed=${failed}`);
fs.writeFileSync(path.join(root, 'shots', 'verify-quality-last.json'), JSON.stringify({ time: new Date().toISOString(), passed: rows.filter(r => r.ok).length, failed, rows }, null, 2));
process.exit(failed ? 1 : 0);
