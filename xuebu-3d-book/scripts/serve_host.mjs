#!/usr/bin/env node
/** 学境内置立体书静态服务（支持 HTTP Range 206，供 verify_book / verify_render 等验收使用） */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../vue-naive-admin/public');
const PORT = Number(process.env.PORT || 8177);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.bin': 'application/octet-stream' };
function streamFile(res, file, opts) {
  // 客户端中止（Chrome 切页丢弃 Range 请求很常见）会产生 ECONNRESET/EPIPE，必须吞掉，否则整个验收服务器直接崩掉
  res.on('error', () => res.destroy());
  const s = fs.createReadStream(file, opts);
  s.on('error', () => res.destroy());
  s.pipe(res);
}
http.createServer((req, res) => {
  req.on('error', () => res.destroy());
  const clean = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(PUBLIC, clean === '/' ? 'apps/organic-book/index.html' : clean);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  const size = fs.statSync(file).size, type = MIME[path.extname(file)] || 'application/octet-stream', range = req.headers.range;
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    if (m) {
      const start = Number(m[1]), end = m[2] ? Math.min(Number(m[2]), size - 1) : Math.min(start + 262143, size - 1);
      if (start < size && end >= start) {
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
        streamFile(res, file, { start, end }); return;
      }
    }
  }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size });
  streamFile(res, file);
}).on('clientError', (err, socket) => socket.destroy()).listen(PORT, '127.0.0.1', () => console.log(`serving ${PUBLIC} at http://127.0.0.1:${PORT}/apps/organic-book/index.html`));
