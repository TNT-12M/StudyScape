#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""StudyScape source-decryption key server.

A small, dependency-light (stdlib + cryptography) HTTP service that:
  * lets the owner log in as `mc`;
  * signs a 3-minute Ed25519 token carrying the AES material and SHA-256 of
    the encrypted knowledge-module source;
  * stores only a password hash, sessions and issuance audit metadata.

The Ed25519 private key and the module AES key stay on this machine. The
StudyScape application verifies tokens locally and decrypts the encrypted
module at startup.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import html
import json
import logging
import os
import secrets
import sqlite3
import sys
import threading
import time
import uuid
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
KEYS_DIR = BASE_DIR / "keys"
LOG_DIR = BASE_DIR / "logs"
RUN_DIR = BASE_DIR / "run"
DB_PATH = DATA_DIR / "key.db"
PRIVATE_KEY_PATH = KEYS_DIR / "private.pem"
PUBLIC_KEY_PATH = KEYS_DIR / "public_raw.b64"

HOST = os.environ.get("KEY_SERVER_HOST", "0.0.0.0")
PORT = int(os.environ.get("KEY_SERVER_PORT", "8093"))
TOKEN_TTL = 180
SESSION_TTL = 8 * 3600
PBKDF2_ITERATIONS = 260_000
MAX_FORM_BYTES = 1024 * 1024
KEY_USERNAME = "mc"
TOKEN_SCOPE = "source-decrypt"
TOKEN_ISSUER = "studyscape-key-server"
TOKEN_SUBJECT = "studyscape"
MODULE_KEY_PATH = KEYS_DIR / "module_aes.key"
MODULE_SHA_PATH = KEYS_DIR / "module_sha256.txt"
COPYRIGHT = "© 2026 侯世博（houshibo0101）· StudyScape 源码解密授权系统"

# First-run setup is limited to the owner's workstation / the server itself.
SETUP_ALLOWED_IPS = {
    "127.0.0.1",
    "::1",
    "192.168.9.107",
    "192.168.9.126",
}

logger = logging.getLogger("studyscape-key")

_LOGIN_LOCK = threading.Lock()
_LOGIN_FAILURES: dict[str, list[float]] = {}
LOGIN_WINDOW = 300
LOGIN_MAX_FAILURES = 8

_PRIVATE_KEY: Ed25519PrivateKey | None = None
_PUBLIC_KEY_B64 = ""


# ---------------------------------------------------------------------------
# Storage / crypto helpers
# ---------------------------------------------------------------------------

def ensure_dirs() -> None:
    for directory in (DATA_DIR, KEYS_DIR, LOG_DIR, RUN_DIR):
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        try:
            os.chmod(directory, 0o700)
        except OSError:
            pass


def db_connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=5000")
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db() -> None:
    with db_connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                username TEXT PRIMARY KEY,
                salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                iterations INTEGER NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                sid TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                csrf TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS issued (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                jti TEXT NOT NULL,
                username TEXT NOT NULL,
                scope TEXT NOT NULL,
                issued_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL,
                client_ip TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS used_tokens (
                jti TEXT PRIMARY KEY,
                used_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
            CREATE INDEX IF NOT EXISTS idx_issued_time ON issued(issued_at);
            """
        )


def load_or_create_keys() -> None:
    global _PRIVATE_KEY, _PUBLIC_KEY_B64
    if _PRIVATE_KEY is not None:
        return
    if PRIVATE_KEY_PATH.is_file():
        raw = PRIVATE_KEY_PATH.read_bytes()
        _PRIVATE_KEY = serialization.load_pem_private_key(raw, password=None)
    else:
        _PRIVATE_KEY = Ed25519PrivateKey.generate()
        pem = _PRIVATE_KEY.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
        fd = os.open(PRIVATE_KEY_PATH, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as handle:
            handle.write(pem)
        try:
            os.chmod(PRIVATE_KEY_PATH, 0o600)
        except OSError:
            pass
    public_raw = _PRIVATE_KEY.public_key().public_bytes(
        encoding=serialization.Encoding.Raw,
        format=serialization.PublicFormat.Raw,
    )
    _PUBLIC_KEY_B64 = base64.b64encode(public_raw).decode("ascii")
    try:
        PUBLIC_KEY_PATH.write_text(_PUBLIC_KEY_B64 + "\n", encoding="ascii")
        os.chmod(PUBLIC_KEY_PATH, 0o600)
    except OSError:
        pass


def b64u(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64u_decode(value: str) -> bytes:
    value = value.replace("-", "+").replace("_", "/")
    value += "=" * (-len(value) % 4)
    return base64.b64decode(value, validate=True)


def verify_source_token(token: str) -> dict:
    """Verify a source-decrypt token and return its payload."""
    load_or_create_keys()
    assert _PRIVATE_KEY is not None
    parts = token.strip().split(".")
    if len(parts) != 2:
        raise ValueError("invalid token format")
    payload_seg, signature_seg = parts
    try:
        signature = b64u_decode(signature_seg)
        _PRIVATE_KEY.public_key().verify(signature, payload_seg.encode("ascii"))
        payload = json.loads(b64u_decode(payload_seg).decode("utf-8"))
    except Exception as error:
        raise ValueError("signature verification failed") from error
    now = int(time.time())
    if payload.get("v") != 1 or payload.get("iss") != TOKEN_ISSUER or payload.get("sub") != TOKEN_SUBJECT:
        raise ValueError("invalid token claims")
    if payload.get("scope") != TOKEN_SCOPE:
        raise ValueError("invalid token scope")
    issued_at = int(payload.get("iat", 0))
    expires_at = int(payload.get("exp", 0))
    if expires_at <= now:
        raise ValueError("token expired")
    if issued_at > now + 60:
        raise ValueError("token issued in the future")
    if expires_at - issued_at != TOKEN_TTL:
        raise ValueError("token ttl is not 180 seconds")
    if len(str(payload.get("jti", ""))) < 16:
        raise ValueError("invalid token id")
    return payload


def hash_password(password: str, salt: bytes, iterations: int = PBKDF2_ITERATIONS) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations).hex()


def verify_password(password: str, salt_hex: str, expected_hex: str, iterations: int) -> bool:
    try:
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(expected_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iterations))
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def user_exists() -> bool:
    with db_connect() as conn:
        row = conn.execute("SELECT 1 FROM users WHERE username=?", (KEY_USERNAME,)).fetchone()
        return row is not None


def issue_token(
    username: str,
    client_ip: str = "",
    *,
    scope: str = TOKEN_SCOPE,
    ttl: int = TOKEN_TTL,
    backdate: int = 0,
) -> tuple[str, dict]:
    """Create a signed 3-minute source-decryption token.

    The payload carries the 32-byte module AES key and the SHA-256 of the
    encrypted module blob. The token is signed with the Ed25519 private key;
    the StudyScape decryptor verifies it offline.
    """
    load_or_create_keys()
    assert _PRIVATE_KEY is not None
    if not MODULE_KEY_PATH.is_file() or not MODULE_SHA_PATH.is_file():
        raise RuntimeError("module key/hash not prepared")
    module_key = MODULE_KEY_PATH.read_bytes()
    if len(module_key) != 32:
        raise RuntimeError("module key must be 32 bytes")
    module_sha = MODULE_SHA_PATH.read_text(encoding="ascii").strip().lower()
    if len(module_sha) != 64 or any(ch not in "0123456789abcdef" for ch in module_sha):
        raise RuntimeError("module sha256 file is invalid")

    now = int(time.time())
    issued_at = now - max(0, int(backdate))
    expires_at = issued_at + max(1, int(ttl))
    payload = {
        "v": 1,
        "iss": TOKEN_ISSUER,
        "sub": TOKEN_SUBJECT,
        "scope": scope,
        "username": username,
        "iat": issued_at,
        "exp": expires_at,
        "jti": uuid.uuid4().hex,
        "sha": module_sha,
    }
    payload_json = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    payload_seg = b64u(payload_json.encode("utf-8"))
    signature = _PRIVATE_KEY.sign(payload_seg.encode("ascii"))
    token = payload_seg + "." + b64u(signature)
    with db_connect() as conn:
        conn.execute(
            "INSERT INTO issued(jti, username, scope, issued_at, expires_at, client_ip) VALUES(?,?,?,?,?,?)",
            (payload["jti"], username, scope, issued_at, expires_at, client_ip[:64]),
        )
    return token, payload


# ---------------------------------------------------------------------------
# Session helpers
# ---------------------------------------------------------------------------

def create_session(username: str) -> tuple[str, str]:
    sid = secrets.token_urlsafe(32)
    csrf = secrets.token_urlsafe(24)
    now = int(time.time())
    with db_connect() as conn:
        conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
        conn.execute(
            "INSERT INTO sessions(sid, username, csrf, created_at, expires_at) VALUES(?,?,?,?,?)",
            (sid, username, csrf, now, now + SESSION_TTL),
        )
    return sid, csrf


def get_session(sid: str | None) -> sqlite3.Row | None:
    if not sid:
        return None
    now = int(time.time())
    with db_connect() as conn:
        row = conn.execute(
            "SELECT sid, username, csrf, created_at, expires_at FROM sessions WHERE sid=? AND expires_at > ?",
            (sid, now),
        ).fetchone()
    return row


def delete_session(sid: str | None) -> None:
    if not sid:
        return
    with db_connect() as conn:
        conn.execute("DELETE FROM sessions WHERE sid=?", (sid,))


def get_user(username: str = KEY_USERNAME) -> sqlite3.Row | None:
    with db_connect() as conn:
        return conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()


# ---------------------------------------------------------------------------
# Login throttling
# ---------------------------------------------------------------------------

def login_blocked(ip: str) -> bool:
    now = time.time()
    with _LOGIN_LOCK:
        items = [t for t in _LOGIN_FAILURES.get(ip, []) if now - t < LOGIN_WINDOW]
        _LOGIN_FAILURES[ip] = items
        return len(items) >= LOGIN_MAX_FAILURES


def record_login_failure(ip: str) -> None:
    now = time.time()
    with _LOGIN_LOCK:
        items = [t for t in _LOGIN_FAILURES.get(ip, []) if now - t < LOGIN_WINDOW]
        items.append(now)
        _LOGIN_FAILURES[ip] = items


def clear_login_failures(ip: str) -> None:
    with _LOGIN_LOCK:
        _LOGIN_FAILURES.pop(ip, None)


# ---------------------------------------------------------------------------
# HTML
# ---------------------------------------------------------------------------

PAGE_CSS = """
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:radial-gradient(circle at 15% 10%,#1e3a5f 0,#0b1220 45%,#070b12 100%);color:#e8eef8;font:15px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.wrap{max-width:760px;margin:0 auto;padding:48px 20px 72px}
.brand{display:flex;align-items:center;gap:10px;margin-bottom:26px;color:#9fb4d1;font-size:13px;letter-spacing:.08em}
.brand b{color:#fff;font-size:16px;letter-spacing:0}
.card{background:rgba(15,26,43,.92);border:1px solid rgba(120,160,220,.22);border-radius:16px;padding:30px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
h1{margin:0 0 8px;font-size:25px;letter-spacing:.01em}
h2{margin:26px 0 10px;font-size:16px;color:#c8d8ef}
p{margin:8px 0;color:#aab9ce}
label{display:block;margin:16px 0 6px;color:#cbd8ea;font-size:13px}
input,textarea{width:100%;border:1px solid #324760;background:#0b1524;color:#eef4ff;border-radius:9px;padding:11px 13px;font:14px/1.5 inherit;outline:none}
input:focus,textarea:focus{border-color:#4f8cff;box-shadow:0 0 0 3px rgba(79,140,255,.18)}
button{border:0;border-radius:9px;padding:11px 18px;background:linear-gradient(135deg,#3d7dff,#2f62d8);color:#fff;font:600 14px/1 inherit;cursor:pointer;margin-top:18px}
button:hover{filter:brightness(1.08)}
button.secondary{background:#22324a}
button.danger{background:#3a2230;color:#ffb3c1}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.token-box{margin-top:18px;padding:14px;border:1px dashed #3b5878;border-radius:10px;background:#08111f}
textarea.token{height:132px;font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;resize:vertical}
.muted{color:#7f93ad;font-size:12.5px}
.ok{color:#69e0a0}.warn{color:#ffca75}.err{color:#ff8e9e}
.tag{display:inline-block;padding:3px 9px;border-radius:999px;background:rgba(79,140,255,.15);color:#9cc2ff;font-size:12px;margin-left:8px}
.footer{margin-top:22px;color:#5f728a;font-size:12px;text-align:center}
.steps{margin:10px 0 0;padding-left:20px;color:#aab9ce;font-size:13.5px}
.steps li{margin:5px 0}
.notice{margin-top:16px;padding:11px 13px;border-radius:9px;background:rgba(255,202,117,.09);border:1px solid rgba(255,202,117,.28);color:#ffd79a;font-size:13px}
.count{font:700 20px/1 ui-monospace,Consolas,monospace;color:#9cc2ff}
"""


def layout(title: str, body: str, *, session: sqlite3.Row | None = None) -> str:
    return f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)} · StudyScape 授权</title>
<style>{PAGE_CSS}</style></head>
<body><div class="wrap">
<div class="brand"><b>StudyScape</b><span>源码解密 · 3 分钟密钥</span></div>
<div class="card">{body}</div>
<div class="footer">{COPYRIGHT}<br>3-minute signed license · Ed25519</div>
</div></body></html>"""


def render_setup(error: str = "") -> str:
    err = f'<p class="err">{html.escape(error)}</p>' if error else ""
    body = f"""
<h1>首次初始化</h1>
<p>创建授权系统用户 <b class="ok">mc</b> 的密码。初始化成功后，此页面会关闭。</p>
{err}
<form method="post" action="/setup">
  <label>登录用户</label>
  <input value="mc" disabled>
  <label>设置密码（至少 8 位）</label>
  <input type="password" name="password" minlength="8" maxlength="128" autocomplete="new-password" required>
  <label>确认密码</label>
  <input type="password" name="password2" minlength="8" maxlength="128" autocomplete="new-password" required>
  <button type="submit">创建用户 mc</button>
</form>
<p class="muted">出于安全考虑，初始化只允许从 192.168.9.107 或本机访问。密码只保存为 PBKDF2 哈希。</p>
"""
    return layout("首次初始化", body)


def render_login(error: str = "") -> str:
    err = f'<p class="err">{html.escape(error)}</p>' if error else ""
    body = f"""
<h1>登录授权系统</h1>
<p>使用用户 <b class="ok">mc</b> 登录后生成 3 分钟源码解密密钥。</p>
{err}
<form method="post" action="/login">
  <label>用户</label>
  <input value="mc" disabled>
  <label>密码</label>
  <input type="password" name="password" autocomplete="current-password" required autofocus>
  <button type="submit">登录</button>
</form>
"""
    return layout("登录", body)


def render_generator(session: sqlite3.Row, token: str = "", payload: dict | None = None, error: str = "") -> str:
    err = f'<p class="err">{html.escape(error)}</p>' if error else ""
    result = ""
    if token and payload:
        exp = int(payload["exp"])
        result = f"""
<div class="token-box">
  <div class="row" style="justify-content:space-between">
    <span class="muted">3 分钟源码解密密钥（粘贴到 .126 启动终端）</span>
    <span class="tag">Ed25519 签名</span>
  </div>
  <textarea class="token" id="token" readonly>{html.escape(token)}</textarea>
  <div class="row" style="justify-content:space-between;margin-top:10px">
    <span class="muted">剩余有效期 <span class="count" id="countdown">--:--</span></span>
    <button class="secondary" type="button" onclick="copyToken(this)">复制密钥</button>
  </div>
  <p class="warn" id="expired" style="display:none">密钥已过期，请重新生成。</p>
</div>
<script>
(function() {{
  const exp = {exp} * 1000;
  const el = document.getElementById('countdown');
  const expired = document.getElementById('expired');
  function tick() {{
    const left = Math.max(0, Math.floor((exp - Date.now()) / 1000));
    const m = String(Math.floor(left / 60)).padStart(2, '0');
    const s = String(left % 60).padStart(2, '0');
    el.textContent = m + ':' + s;
    if (left <= 0) {{ expired.style.display = 'block'; el.style.color = '#ff8e9e'; }}
  }}
  tick();
  setInterval(tick, 1000);
}})();
function copyToken(btn) {{
  const t = document.getElementById('token');
  t.select(); t.setSelectionRange(0, 99999);
  const done = () => {{ const old = btn.textContent; btn.textContent = '已复制'; setTimeout(() => btn.textContent = old, 1200); }};
  if (navigator.clipboard) {{
    navigator.clipboard.writeText(t.value).then(done).catch(() => {{ document.execCommand('copy'); done(); }});
  }} else {{
    document.execCommand('copy'); done();
  }}
}}
</script>
"""
    body = f"""
<div class="row" style="justify-content:space-between">
  <div><h1>生成 3 分钟源码解密密钥</h1><p>当前用户：<b class="ok">{html.escape(session['username'])}</b></p></div>
  {""}
</div>
{err}
<form method="post" action="/generate">
  <input type="hidden" name="csrf" value="{html.escape(session['csrf'])}">
  <button type="submit">生成新的 3 分钟密钥</button>
</form>
{result}
<h2>使用方法</h2>
<ol class="steps">
  <li>SSH 登录 <b>192.168.9.126</b>（用户 mc），进入 <code>~/studyscape-app</code>。</li>
  <li>运行 <code>./start_app.sh</code>；终端会要求输入 3 分钟源码解密密钥。</li>
  <li>粘贴上方密钥，3 分钟内完成知识点模块源码解密并启动 PHP 服务。</li>
  <li>服务启动后持续运行；重启应用需要重新生成密钥。</li>
</ol>
<div class="notice">密钥只携带 Ed25519 签名、密文 SHA-256 和一次性授权，不包含长期 AES 密钥。应用启动时会向本机密钥服务单次换取解密材料。私钥和模块 AES 密钥不会离开本机。</div>
<form method="post" action="/logout" style="margin-top:18px">
  <input type="hidden" name="csrf" value="{html.escape(session['csrf'])}">
  <button class="danger" type="submit">退出登录</button>
</form>
"""
    return layout("生成密钥", body, session=session)


# ---------------------------------------------------------------------------
# HTTP handler
# ---------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    server_version = "StudyScapeKey/1.0"
    sys_version = ""

    # -- low level ---------------------------------------------------------
    def log_message(self, fmt: str, *args) -> None:
        logger.info("%s - %s", self.client_ip(), fmt % args)

    def client_ip(self) -> str:
        ip = self.client_address[0]
        if ip.startswith("::ffff:"):
            ip = ip[7:]
        return ip

    def send_html(self, body: str, status: int = 200, extra: list[tuple[str, str]] | None = None) -> None:
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
        )
        for key, value in (extra or []):
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(data)

    def send_json(self, obj: dict, status: int = 200) -> None:
        data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def redirect(self, location: str, extra: list[tuple[str, str]] | None = None) -> None:
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Cache-Control", "no-store")
        for key, value in (extra or []):
            self.send_header(key, value)
        self.end_headers()

    def read_form(self) -> dict[str, str]:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_FORM_BYTES:
            return {}
        raw = self.rfile.read(length)
        try:
            parsed = parse_qs(raw.decode("utf-8"), keep_blank_values=True)
        except UnicodeDecodeError:
            return {}
        return {k: v[0] for k, v in parsed.items() if v}

    def cookie_session(self) -> sqlite3.Row | None:
        raw = self.headers.get("Cookie", "")
        try:
            jar = cookies.SimpleCookie(raw)
        except cookies.CookieError:
            return None
        morsel = jar.get("sskey_session")
        if not morsel:
            return None
        session = get_session(morsel.value)
        if session is None:
            # clean a stale cookie
            pass
        return session

    def session_cookie(self, sid: str | None) -> str:
        if sid is None:
            return "sskey_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
        return f"sskey_session={sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL}"

    # -- routing -----------------------------------------------------------
    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/health":
            self.send_json({
                "ok": True,
                "service": "studyscape-key-system",
                "setup_required": not user_exists(),
                "module_ready": MODULE_KEY_PATH.is_file() and MODULE_SHA_PATH.is_file(),
                "public_key_b64": _PUBLIC_KEY_B64,
                "time": int(time.time()),
                "token_ttl": TOKEN_TTL,
            })
            return
        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        if path == "/login":
            if self.cookie_session() is not None:
                self.redirect("/")
            else:
                self.send_html(render_login())
            return
        if path == "/setup":
            if user_exists():
                self.redirect("/")
            elif not self.setup_allowed():
                self.send_html(layout("禁止初始化", '<h1>禁止初始化</h1><p class="err">首次初始化只允许从 192.168.9.107 或本机访问。</p>'), 403)
            else:
                self.send_html(render_setup())
            return
        if path == "/":
            session = self.cookie_session()
            if session is not None:
                self.send_html(render_generator(session))
                return
            if not user_exists():
                if self.setup_allowed():
                    self.send_html(render_setup())
                else:
                    self.send_html(layout("等待初始化", '<h1>等待初始化</h1><p>请在 192.168.9.107 上打开本页面完成 mc 密码设置。</p>'), 403)
                return
            self.send_html(render_login())
            return
        if path == "/logout":
            self.redirect("/")
            return
        self.send_html(layout("404", '<h1>页面不存在</h1><p>请返回 <a href="/">首页</a>。</p>'), 404)

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        form = self.read_form()
        if path == "/setup":
            self.handle_setup(form)
            return
        if path == "/login":
            self.handle_login(form)
            return
        if path == "/logout":
            self.handle_logout(form)
            return
        if path == "/generate":
            self.handle_generate(form)
            return
        if path == "/decrypt-key":
            self.handle_decrypt_key(form)
            return
        self.send_html(layout("404", '<h1>页面不存在</h1>'), 404)

    # -- actions -----------------------------------------------------------
    def setup_allowed(self) -> bool:
        return self.client_ip() in SETUP_ALLOWED_IPS

    def handle_setup(self, form: dict[str, str]) -> None:
        if user_exists():
            self.send_html(layout("已完成初始化", '<h1>已完成初始化</h1><p>用户 mc 已存在，请直接登录。</p>'), 403)
            return
        if not self.setup_allowed():
            self.send_html(layout("禁止初始化", '<h1>禁止初始化</h1><p class="err">首次初始化只允许从 192.168.9.107 或本机访问。</p>'), 403)
            return
        password = form.get("password", "")
        password2 = form.get("password2", "")
        if len(password) < 8 or len(password) > 128:
            self.send_html(render_setup("密码长度需为 8-128 位。"), 400)
            return
        if password != password2:
            self.send_html(render_setup("两次输入的密码不一致。"), 400)
            return
        salt = os.urandom(16)
        password_hash = hash_password(password, salt)
        try:
            with db_connect() as conn:
                conn.execute(
                    "INSERT INTO users(username, salt, password_hash, iterations, created_at) VALUES(?,?,?,?,?)",
                    (KEY_USERNAME, salt.hex(), password_hash, PBKDF2_ITERATIONS, int(time.time())),
                )
        except sqlite3.IntegrityError:
            self.send_html(render_setup("用户 mc 已存在，请直接登录。"), 409)
            return
        sid, _ = create_session(KEY_USERNAME)
        logger.info("setup completed for %s from %s", KEY_USERNAME, self.client_ip())
        self.redirect("/", [("Set-Cookie", self.session_cookie(sid))])

    def handle_login(self, form: dict[str, str]) -> None:
        ip = self.client_ip()
        if login_blocked(ip):
            self.send_html(render_login("登录尝试过多，请 5 分钟后再试。"), 429)
            return
        user = get_user(KEY_USERNAME)
        if user is None:
            self.redirect("/")
            return
        password = form.get("password", "")
        if not verify_password(password, user["salt"], user["password_hash"], int(user["iterations"])):
            record_login_failure(ip)
            self.send_html(render_login("密码错误。"), 401)
            return
        clear_login_failures(ip)
        sid, _ = create_session(KEY_USERNAME)
        logger.info("login ok for %s from %s", KEY_USERNAME, ip)
        self.redirect("/", [("Set-Cookie", self.session_cookie(sid))])

    def handle_logout(self, form: dict[str, str]) -> None:
        session = self.cookie_session()
        if session is not None and hmac.compare_digest(form.get("csrf", ""), session["csrf"]):
            delete_session(session["sid"])
        self.redirect("/", [("Set-Cookie", self.session_cookie(None))])

    def handle_generate(self, form: dict[str, str]) -> None:
        session = self.cookie_session()
        if session is None:
            self.redirect("/")
            return
        if not hmac.compare_digest(form.get("csrf", ""), session["csrf"]):
            self.send_html(render_generator(session, error="CSRF 校验失败，请刷新页面重试。"), 403)
            return
        try:
            token, payload = issue_token(KEY_USERNAME, self.client_ip())
        except RuntimeError as error:
            self.send_html(render_generator(session, error=str(error)), 503)
            return
        logger.info("issued token jti=%s exp=%s from %s", payload["jti"], payload["exp"], self.client_ip())
        self.send_html(render_generator(session, token, payload))

    def handle_decrypt_key(self, form: dict[str, str]) -> None:
        # Only the local StudyScape app may redeem a source-decrypt token.
        if self.client_ip() not in ("127.0.0.1", "::1"):
            self.send_json({"ok": False, "error": "localhost only"}, 403)
            return
        token = form.get("token", "").strip()
        try:
            payload = verify_source_token(token)
        except (ValueError, TypeError) as error:
            self.send_json({"ok": False, "error": str(error)}, 401)
            return
        if not MODULE_KEY_PATH.is_file() or not MODULE_SHA_PATH.is_file():
            self.send_json({"ok": False, "error": "module not prepared"}, 503)
            return
        module_key = MODULE_KEY_PATH.read_bytes()
        module_sha = MODULE_SHA_PATH.read_text(encoding="ascii").strip().lower()
        if len(module_key) != 32 or str(payload.get("sha", "")).lower() != module_sha:
            self.send_json({"ok": False, "error": "module hash mismatch"}, 409)
            return
        jti = str(payload["jti"])
        now = int(time.time())
        try:
            with db_connect() as conn:
                conn.execute("INSERT INTO used_tokens(jti, used_at) VALUES(?,?)", (jti, now))
        except sqlite3.IntegrityError:
            self.send_json({"ok": False, "error": "token already used"}, 409)
            return
        logger.info("source key redeemed jti=%s from %s", jti, self.client_ip())
        self.send_json({
            "ok": True,
            "dk": base64.b64encode(module_key).decode("ascii"),
            "sha": module_sha,
        })


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------

def main() -> None:
    ensure_dirs()
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        handlers=[logging.StreamHandler(sys.stdout)],
    )
    init_db()
    load_or_create_keys()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    logger.info("StudyScape key server listening on %s:%s (setup_required=%s)", HOST, PORT, not user_exists())
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
