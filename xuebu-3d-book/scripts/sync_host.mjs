#!/usr/bin/env node
/**
 * 仅同步 3D 立体书前端源码（CSS / DOM / app bundle）到学境内置产物目录
 * vue-naive-admin/public/apps/organic-book，不重新打包原书 PDF 分片。
 * 用于迭代蛋仔实验室等纯前端内容，避免依赖原书 PDF 或 30MB 分片重建。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const host = path.resolve(root, '../vue-naive-admin/public/apps/organic-book');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');

const appFiles = [
  'src/data.js', 'src/extra-models.js', 'src/provenance.js', 'src/quiz-quality.js',
  'src/pageRenderer.js', 'src/chem-molecules.js', 'src/chem-apparatus.js',
  'src/chem-apparatus-extra.js', 'src/chem.js', 'src/book.js', 'src/egg.js',
  'src/search-normalize.js', 'src/concept-bank.js', 'src/study-plan.js',
  'src/progress-merge.js', 'src/bridge-protocol.js', 'src/pdf-range.js',
  'src/pdf-units.js', 'src/app.js', 'src/pdfbook.js', 'src/offline.js',
  'src/enhance.js', 'src/bridge.js'
];
const appSrc = safe(appFiles.map((f) => '\n/* ===== ' + f + ' ===== */\n' + read(f)).join('\n'));
const hash8 = sha256(appSrc).slice(0, 8);
const appName = 'assets/app.' + hash8 + '.js';
const assetsDir = path.join(host, 'assets');
const htmlPath = path.join(host, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

// 1) 样式（与 build.mjs buildHtml 的在线版拼接顺序保持一致）
const css = safe(read('src/style.css').replace('/*__PDF_UI_CSS__*/', ''));
const newStyle = '<style>' + css + '\n' + safe(read('src/pdf-ui.css')) + '\n/* ===== v1.2 增强 UI ===== */\n' + safe(read('src/v12-ui.css')) + '</style>';
if (!/<style>[\s\S]*?<\/style>/.test(html)) throw new Error('未在宿主 index.html 找到 <style> 段');
html = html.replace(/<style>[\s\S]*?<\/style>/, () => newStyle);

// 2) 蛋仔实验室 DOM（含实验目录）
const tpl = read('src/template.html');
const mTpl = tpl.match(/<!-- 蛋仔实验室 -->\n[\s\S]*?(?=<div id="toast")/);
if (!mTpl) throw new Error('未在 template.html 找到蛋仔实验室 DOM 段');
if (!/<!-- 蛋仔实验室 -->\n[\s\S]*?(?=<div id="toast")/.test(html)) throw new Error('未在宿主 index.html 找到蛋仔实验室 DOM 段');
html = html.replace(/<!-- 蛋仔实验室 -->\n[\s\S]*?(?=<div id="toast")/, () => mTpl[0]);

// 3) app bundle（内容哈希命名，清理旧同名 bundle）
const oldApps = fs.readdirSync(assetsDir).filter((f) => /^app\.[0-9a-f]{8}\.js$/.test(f) && f !== 'app.' + hash8 + '.js');
html = html.replace(/assets\/app\.[0-9a-f]{8}\.js/g, appName);
fs.writeFileSync(path.join(assetsDir, 'app.' + hash8 + '.js'), appSrc, 'utf8');
oldApps.forEach((f) => fs.rmSync(path.join(assetsDir, f), { force: true }));
fs.writeFileSync(htmlPath, html, 'utf8');

// 4) version.json
const verPath = path.join(host, 'version.json');
const ver = JSON.parse(fs.readFileSync(verPath, 'utf8'));
ver.builtAt = new Date().toISOString();
ver.html = { bytes: Buffer.byteLength(html, 'utf8'), sha256: sha256(html) };
ver.app = { file: appName, bytes: Buffer.byteLength(appSrc, 'utf8'), sha256: hash8 + sha256(appSrc).slice(8) };
fs.writeFileSync(verPath, JSON.stringify(ver, null, 2) + '\n', 'utf8');

console.log('[sync_host] ' + appName + ' (' + (Buffer.byteLength(appSrc, 'utf8') / 1024).toFixed(1) + ' KB)');
console.log('[sync_host] index.html ' + (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1) + ' KB, removed ' + oldApps.join(', '));
