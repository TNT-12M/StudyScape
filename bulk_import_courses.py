#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""StudyScape 远程 HLS 课程批量导入工具。

流程：
  1. 读取课程清单（JSON 或 CSV）
  2. 用服务器上的 ffmpeg 直连远程 M3U8，拉取/转码为本地 AES-128 加密 HLS
  3. 写入知识媒体表、知识点、学习资料，并记录课程导入映射
  4. 导入后的视频通过 StudyScape 的签名播放凭证和 HLS 分片接口播放

运行环境：Python 3.8+、服务器自带 bin/ffmpeg（Linux x86_64）。
不需要浏览器、不需要先把远程视频下载成 MP4 再上传。
"""
from __future__ import annotations

import argparse
import csv
import getpass
import hashlib
import json
import logging
import os
import re
import secrets
import shutil
import sqlite3
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

APP_ROOT = Path(__file__).resolve().parent
DEFAULT_DB = APP_ROOT / "exam.db"
DEFAULT_FFMPEG = APP_ROOT / "bin" / "ffmpeg"
DEFAULT_HLS_ROOT = APP_ROOT / "data" / "StudyScape" / "knowledge_hls"
DEFAULT_LOG = APP_ROOT / "logs" / "bulk_import_courses.log"
DEFAULT_API_URL = "http://127.0.0.1/api.php"

SUBJECT_ALIASES = {
    "math": "数学", "mathematics": "数学", "数学": "数学",
    "chemistry": "化学", "化学": "化学",
    "physics": "物理", "物理": "物理",
    "biology": "生物", "生物": "生物",
}
LEVEL_ALIASES = {
    "junior": "junior", "初中": "junior",
    "senior": "senior", "高中": "senior",
}
GRADE_LEVEL = {
    "grade7": "junior", "grade8": "junior", "grade9": "junior",
    "high1": "senior", "high2": "senior", "high3": "senior",
}
GRADE_ALIASES = {
    "七年级": "grade7", "八年级": "grade8", "九年级": "grade9",
    "高一": "high1", "高二": "high2", "高三": "high3",
    "初一": "grade7", "初二": "grade8", "初三": "grade9",
}
DEFAULT_UA = "Mozilla/5.0 (compatible; StudyScapeCourseImporter/1.0)"

log = logging.getLogger("bulk_import_courses")


def effects_enabled(args) -> bool:
    return not args.no_effects and sys.stdout.isatty()


def effect_line(text: str, args, color: str = "36", delay: float = 0.18) -> None:
    if effects_enabled(args):
        print(f"\033[{color}m{text}\033[0m", flush=True)
        time.sleep(delay)
    else:
        print(text, flush=True)


def show_startup(args) -> None:
    if effects_enabled(args):
        print("\033[1;36m")
        print("  学境   /  StudyScape")
        print("  ███████╗████████╗██╗   ██╗██████╗ ██╗   ██╗")
        print("  ██╔════╝╚══██╔══╝██║   ██║██╔══██╗╚██╗ ██╔╝")
        print("  ███████╗   ██║   ██║   ██║██║  ██║ ╚████╔╝ ")
        print("  ╚════██║   ██║   ██║   ██║██║  ██║  ╚██╔╝  ")
        print("  ███████║   ██║   ╚██████╔╝██████╔╝   ██║   ")
        print("  ╚══════╝   ╚═╝    ╚═════╝ ╚═════╝    ╚═╝   ")
        print("\033[0m", end="")
    else:
        print("学境 / StudyScape 课程批量导入", flush=True)
    effect_line("[启动扫描] 正在检查导入环境…", args)
    effect_line("[本地密钥] 加密 HLS 密钥将在导入时安全生成", args)
    effect_line("[服务端 token] 正式导入前将验证 API 登录", args)


def api_login(args) -> tuple[str, dict]:
    username = clean_text(args.username, 200)
    if not username:
        if not sys.stdin.isatty():
            raise RuntimeError("非交互环境必须提供 --username")
        username = clean_text(input("API 用户名："), 200)
    password = args.password
    if not password:
        if not sys.stdin.isatty():
            raise RuntimeError("非交互环境必须提供 --password")
        password = getpass.getpass("API 密码：")
    if not password:
        raise RuntimeError("密码不能为空")

    effect_line("[服务端 token] 正在验证账号与权限…", args, "33")
    body = urlencode({"action": "api_login", "username": username, "password": password}).encode("utf-8")
    request = Request(args.api_url, data=body, headers={"Content-Type": "application/x-www-form-urlencoded"}, method="POST")
    try:
        with urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        try:
            detail = json.loads(error.read().decode("utf-8")).get("message", "")
        except Exception:
            detail = ""
        raise RuntimeError(detail or f"API 请求失败（HTTP {error.code}）") from error
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise RuntimeError(f"API 登录失败：{error}") from error

    if not isinstance(payload, dict) or not payload.get("success"):
        raise RuntimeError(clean_text(payload.get("message") if isinstance(payload, dict) else "", 300) or "用户名或密码错误")
    data = payload.get("data")
    if not isinstance(data, dict) or not data.get("token") or not isinstance(data.get("session"), dict):
        raise RuntimeError("API 登录响应缺少 token/session")
    session = data["session"]
    returned_username = clean_text(session.get("username"), 200)
    if returned_username != username:
        raise RuntimeError("API 返回用户名与请求用户名不一致")
    permissions = session.get("permissions")
    if not isinstance(permissions, list) or "knowledge_manage" not in permissions:
        raise RuntimeError("账号缺少 knowledge_manage 权限")

    role = clean_text(session.get("role"), 40)
    if role == "root":
        effect_line("════════ ROOT 授权通过 ════════", args, "1;35", 0.28)
        effect_line(f"最高优先级登录 {username}，欢迎你", args, "1;32", 0.28)
    elif role == "content_admin":
        effect_line(f"内容管理员 {username}，欢迎你", args, "1;32")
    return username, data


class ImportErrorWithCleanup(RuntimeError):
    """带临时输出目录的导入错误，调用方在失败时清理。"""

    def __init__(self, message: str, cleanup_dir: Path | None = None):
        super().__init__(message)
        self.cleanup_dir = cleanup_dir


def configure_logging(log_file: Path) -> None:
    log_file.parent.mkdir(parents=True, exist_ok=True)
    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")
    log.setLevel(logging.INFO)
    log.handlers.clear()
    stream = logging.StreamHandler(sys.stdout)
    stream.setFormatter(formatter)
    log.addHandler(stream)
    file_handler = logging.FileHandler(log_file, encoding="utf-8")
    file_handler.setFormatter(formatter)
    log.addHandler(file_handler)


def clean_text(value, max_len: int = 0, default: str = "") -> str:
    if value is None:
        return default
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", str(value)).strip()
    if max_len and len(text) > max_len:
        text = text[:max_len]
    return text


def split_values(value, max_items: int = 50, max_len: int = 300) -> list[str]:
    if value is None:
        return []
    if isinstance(value, (list, tuple)):
        values = list(value)
    else:
        text = clean_text(value)
        if not text:
            return []
        try:
            decoded = json.loads(text)
            values = decoded if isinstance(decoded, list) else [text]
        except Exception:
            values = re.split(r"[|\r\n;；]+", text)
    result: list[str] = []
    seen: set[str] = set()
    for item in values:
        if not isinstance(item, (str, int, float)):
            continue
        text = clean_text(item, max_len)
        if not text or text in seen:
            continue
        result.append(text)
        seen.add(text)
        if len(result) >= max_items:
            break
    return result


def normalize_versions(value) -> list[str]:
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return []
        try:
            decoded = json.loads(text)
            if isinstance(decoded, list):
                value = decoded
        except Exception:
            pass
    if isinstance(value, (list, tuple)):
        values = value
    else:
        values = re.split(r"[,，、|;；\r\n]+", clean_text(value)) if value else []
    result: list[str] = []
    seen: set[str] = set()
    for item in values:
        if not isinstance(item, (str, int, float)):
            continue
        text = clean_text(item, 60).strip("\"' ")
        if not text or text in seen:
            continue
        result.append(text)
        seen.add(text)
        if len(result) >= 12:
            break
    return result


def display_url(value: str) -> str:
    try:
        parsed = urlparse(value)
        host = parsed.hostname or ""
        port = f":{parsed.port}" if parsed.port else ""
        return f"{parsed.scheme}://{host}{port}{parsed.path}"
    except Exception:
        return "<invalid-url>"


def auto_external_id(course: dict) -> str:
    parts = [
        str(course.get("subject", "")).strip(),
        str(course.get("education_level", "")).strip(),
        str(course.get("grade", "")).strip(),
        str(course.get("course_title") or course.get("title") or "").strip(),
        str(course.get("chapter", "")).strip(),
    ]
    digest = hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:24]
    return "auto:" + digest


def load_manifest(path: Path) -> list[dict]:
    if not path.is_file():
        raise ValueError(f"清单文件不存在：{path}")
    suffix = path.suffix.lower()
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as handle:
            rows = [dict(row) for row in csv.DictReader(handle)]
        rows = [row for row in rows if any(clean_text(v) for v in row.values())]
        return rows
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except Exception as error:
        raise ValueError(f"JSON 清单解析失败：{error}") from error
    if isinstance(data, dict):
        data = data.get("courses", data.get("items", []))
    if not isinstance(data, list):
        raise ValueError("JSON 顶层必须是数组，或包含 courses / items 数组")
    return [item for item in data if isinstance(item, dict)]


def expand_items(courses: list[dict]) -> list[dict]:
    """展开 lessons，并为每个将导入的课程/课时生成稳定 external_id。"""
    items: list[dict] = []
    for course_index, course in enumerate(courses):
        if not isinstance(course, dict):
            raise ValueError(f"第 {course_index + 1} 项不是对象")
        course_title = clean_text(course.get("course_title") or course.get("title"), 160)
        lessons = course.get("lessons")
        if isinstance(lessons, list) and lessons:
            course_external = clean_text(course.get("external_id") or course.get("course_id"), 200)
            if not course_external:
                course_external = auto_external_id({**course, "course_title": course_title})
            base_sort = to_int(course.get("sort_order"), course_index + 1)
            for lesson_index, lesson in enumerate(lessons):
                if not isinstance(lesson, dict):
                    raise ValueError(f"课程 {course_title or course_index + 1} 的第 {lesson_index + 1} 个 lesson 不是对象")
                merged = dict(course)
                merged.pop("lessons", None)
                merged.update(lesson)
                merged.pop("lessons", None)
                lesson_external = clean_text(lesson.get("external_id"), 200)
                merged["external_id"] = lesson_external or f"{course_external}::lesson::{lesson_index + 1}"
                merged["course_external_id"] = course_external
                merged["course_title"] = course_title
                merged["title"] = clean_text(lesson.get("title"), 120) or f"{course_title} · 第{lesson_index + 1}课"
                merged["sort_order"] = lesson.get("sort_order", base_sort + lesson_index)
                if not merged.get("m3u8_url") and course.get("m3u8_url"):
                    merged["m3u8_url"] = course.get("m3u8_url")
                merged["_row_index"] = len(items) + 1
                items.append(merged)
        else:
            item = dict(course)
            item["course_title"] = course_title or clean_text(course.get("title"), 160)
            item["title"] = clean_text(course.get("title") or course_title, 120)
            external = clean_text(course.get("external_id") or course.get("course_id"), 200)
            if not external:
                external = auto_external_id({**course, "course_title": course_title})
            item["external_id"] = external
            item["course_external_id"] = external
            item["sort_order"] = course.get("sort_order", course_index + 1)
            item["_row_index"] = len(items) + 1
            items.append(item)

    seen: set[str] = set()
    for item in items:
        external = clean_text(item.get("external_id"), 200)
        if not external:
            item["external_id"] = f"auto:{hashlib.sha1((str(item.get('title')) + '|' + str(item.get('m3u8_url'))).encode('utf-8')).hexdigest()[:24]}"
        if item["external_id"] in seen:
            raise ValueError(f"external_id 重复：{item['external_id']}")
        seen.add(item["external_id"])
    return items


def to_int(value, default: int = 0) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def normalize_headers(item: dict, args) -> dict[str, str]:
    headers: dict[str, str] = {}
    raw = item.get("headers")
    if isinstance(raw, dict):
        for key, value in raw.items():
            key_text = clean_text(key, 80)
            value_text = clean_text(value, 4000)
            if key_text and value_text:
                headers[key_text] = value_text
    aliases = {
        "referer": "Referer",
        "cookie": "Cookie",
        "user_agent": "User-Agent",
        "user-agent": "User-Agent",
        "authorization": "Authorization",
        "origin": "Origin",
    }
    for source, target in aliases.items():
        value = clean_text(item.get(source), 4000)
        if value:
            headers[target] = value
    # 去掉请求头里的换行，避免注入非法请求头
    for key in list(headers):
        headers[key] = headers[key].replace("\r", " ").replace("\n", " ").strip()
        if not headers[key]:
            del headers[key]
    # CLI 参数只作为默认值，清单里的请求头优先
    for key, value in {
        "Referer": args.referer,
        "Cookie": args.cookie,
        "Authorization": args.authorization,
        "User-Agent": args.user_agent,
    }.items():
        if value and key not in headers:
            headers[key] = value
    if "User-Agent" not in headers:
        headers["User-Agent"] = DEFAULT_UA
    return headers


def normalize_item(item: dict, args, admin_id: int) -> dict:
    title = clean_text(item.get("title") or item.get("course_title"), 120)
    if not title:
        raise ValueError("缺少 title")
    subject_raw = clean_text(item.get("subject"), 40)
    subject = SUBJECT_ALIASES.get(subject_raw.lower(), SUBJECT_ALIASES.get(subject_raw))
    if not subject:
        raise ValueError(f"不支持的学科：{subject_raw or '空'}（仅支持数学/化学/物理/生物）")

    grade_raw = clean_text(item.get("grade"), 40)
    grade = GRADE_ALIASES.get(grade_raw, grade_raw)
    if grade and grade not in GRADE_LEVEL:
        raise ValueError(f"不支持的年级：{grade_raw}")
    level_raw = clean_text(item.get("education_level"), 40)
    level = LEVEL_ALIASES.get(level_raw.lower(), LEVEL_ALIASES.get(level_raw))
    if not level and grade:
        level = GRADE_LEVEL[grade]
    if not level:
        level = "junior"
    if grade and GRADE_LEVEL[grade] != level:
        raise ValueError(f"年级 {grade} 与学段 {level} 不匹配")

    versions = normalize_versions(item.get("textbook_versions") or item.get("textbook_version"))
    title = title[:120]
    url = clean_text(item.get("m3u8_url") or item.get("url"), 2000)
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("m3u8_url 必须是有效的 http/https 地址")

    status = clean_text(item.get("status"), 20).lower() or args.status
    if status not in ("published", "draft"):
        raise ValueError(f"status 只能是 published 或 draft：{status}")
    if args.draft:
        status = "draft"

    content_html = clean_text(item.get("content_html") or item.get("content"), 100000)
    summary = clean_text(item.get("summary"), 500)
    chapter = clean_text(item.get("chapter"), 80)
    video_title = clean_text(item.get("video_title"), 120) or f"{title} 视频"
    sort_order = to_int(item.get("sort_order", item.get("_row_index")), item.get("_row_index", 1))
    sort_order = max(-99999, min(99999, sort_order))
    return {
        "external_id": clean_text(item.get("external_id"), 200),
        "course_external_id": clean_text(item.get("course_external_id"), 200),
        "course_title": clean_text(item.get("course_title") or title, 160),
        "title": title,
        "subject": subject,
        "education_level": level,
        "grade": grade,
        "chapter": chapter,
        "textbook_versions": versions,
        "textbook_version": versions[0] if versions else "",
        "textbook_versions_json": json.dumps(versions, ensure_ascii=False) if versions else "",
        "summary": summary,
        "content_html": content_html,
        "key_points": split_values(item.get("key_points"), 50, 300),
        "difficulties": split_values(item.get("difficulties"), 50, 300),
        "common_mistakes": split_values(item.get("common_mistakes"), 50, 300),
        "m3u8_url": url,
        "video_title": video_title,
        "video_content": clean_text(item.get("video_content"), 3000),
        "headers": normalize_headers(item, args),
        "status": status,
        "sort_order": sort_order,
        "admin_id": admin_id,
    }


def open_db(path: Path) -> sqlite3.Connection:
    if not path.is_file():
        raise RuntimeError(f"数据库不存在：{path}")
    conn = sqlite3.connect(str(path), timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=30000")
    return conn


def ensure_schema(conn: sqlite3.Connection) -> None:
    required = {"knowledge_points", "knowledge_materials", "knowledge_media_files", "users"}
    existing = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    missing = required - existing
    if missing:
        raise RuntimeError("数据库缺少表：" + ", ".join(sorted(missing)))
    columns = {row[1] for row in conn.execute("PRAGMA table_info(knowledge_points)")}
    if "textbook_versions" not in columns:
        raise RuntimeError("数据库缺少 textbook_versions 字段，请先运行新版应用完成 v37 迁移")
    conn.execute("""CREATE TABLE IF NOT EXISTS knowledge_course_imports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        external_id TEXT NOT NULL UNIQUE,
        course_external_id TEXT NOT NULL DEFAULT '',
        course_title TEXT NOT NULL DEFAULT '',
        knowledge_point_id INTEGER NOT NULL,
        media_token TEXT NOT NULL DEFAULT '',
        source_url TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )""")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_knowledge_course_imports_kp ON knowledge_course_imports(knowledge_point_id)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_knowledge_course_imports_course ON knowledge_course_imports(course_external_id)")
    conn.commit()


def resolve_admin(conn: sqlite3.Connection, username: str) -> int:
    row = conn.execute(
        "SELECT id FROM users WHERE username=? AND (username='lian' OR role IN ('root','content_admin'))",
        (username,),
    ).fetchone()
    if not row:
        raise RuntimeError(f"找不到 root/content_admin 账号：{username}")
    return int(row["id"])


def normalize_item_for_plan(item: dict, args, admin_id: int = 0) -> dict:
    normalized = normalize_item(item, args, admin_id)
    return normalized


def ffmpeg_available(path: Path) -> bool:
    return path.is_file() and os.access(path, os.X_OK)


def build_ffmpeg_command(ffmpeg: Path, item: dict, hls_dir: Path, key_info: Path, args) -> list[str]:
    cmd = [
        str(ffmpeg),
        "-y", "-hide_banner", "-loglevel", "error", "-nostdin",
    ]
    headers = dict(item["headers"])
    user_agent = headers.pop("User-Agent", "") if "User-Agent" in headers else ""
    if user_agent:
        cmd += ["-user_agent", user_agent]
    if headers:
        header_text = "".join(f"{key}: {value}\r\n" for key, value in headers.items())
        cmd += ["-headers", header_text]
    cmd += ["-i", item["m3u8_url"]]
    cmd += [
        "-map", "0:v:0", "-map", "0:a:0?",
        "-c:v", "libx264", "-preset", args.preset, "-crf", str(args.crf),
        "-pix_fmt", "yuv420p",
        "-vf", f"scale='min({args.max_width},iw)':-2",
        "-c:a", "aac", "-b:a", "128k",
        "-max_muxing_queue_size", "2048",
        "-hls_time", str(args.hls_time),
        "-hls_playlist_type", "vod",
        "-hls_key_info_file", str(key_info),
        "-hls_segment_filename", str(hls_dir / "seg_%05d.ts"),
        str(hls_dir / "index.m3u8"),
    ]
    return cmd


def transcode_remote_hls(item: dict, args, ffmpeg: Path, hls_root: Path) -> dict:
    token = secrets.token_hex(16)
    hls_dir = hls_root / token
    hls_dir.mkdir(parents=True, exist_ok=False)
    os.chmod(hls_dir, 0o700)
    key_path = hls_dir / "key.bin"
    key_path.write_bytes(secrets.token_bytes(16))
    os.chmod(key_path, 0o600)
    iv = secrets.token_hex(16)
    key_info = hls_dir / "key.info"
    key_info.write_text(f"key.bin\n{key_path.resolve()}\n{iv}\n", encoding="utf-8")
    os.chmod(key_info, 0o600)

    last_error = ""
    for attempt in range(1, max(1, args.retries) + 1):
        # 重试前清掉上一轮可能留下的播放列表和分片，保留同一把 key。
        for stale in hls_dir.glob("seg_*.ts"):
            stale.unlink(missing_ok=True)
        (hls_dir / "index.m3u8").unlink(missing_ok=True)
        command = build_ffmpeg_command(ffmpeg, item, hls_dir, key_info, args)
        log.info("拉流转码 %s（第 %s/%s 次）%s", item["title"], attempt, args.retries, display_url(item["m3u8_url"]))
        try:
            completed = subprocess.run(
                command,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                timeout=args.ffmpeg_timeout,
                check=False,
            )
            output = completed.stdout.decode("utf-8", errors="ignore").strip()
            playlist = hls_dir / "index.m3u8"
            if completed.returncode == 0 and playlist.is_file() and any(hls_dir.glob("seg_*.ts")):
                for file in hls_dir.glob("seg_*.ts"):
                    os.chmod(file, 0o600)
                os.chmod(playlist, 0o600)
                return {
                    "token": token,
                    "dir": hls_dir,
                    "playlist": playlist,
                    "media_url": f"/api.php?action=knowledge_media&token={token}&format=hls",
                    "key_info": key_info,
                }
            last_error = output[-2000:] or f"ffmpeg 退出码 {completed.returncode}"
        except subprocess.TimeoutExpired:
            last_error = f"ffmpeg 超时（{args.ffmpeg_timeout} 秒）"
        except Exception as error:
            last_error = str(error)
        log.warning("第 %s 次转码失败：%s", attempt, last_error.splitlines()[-1] if last_error else "未知错误")
        if attempt < args.retries:
            time.sleep(2)

    shutil.rmtree(hls_dir, ignore_errors=True)
    raise ImportErrorWithCleanup("远程 HLS 拉流转码失败：" + (last_error or "未知错误"), None)


def media_row_exists(conn: sqlite3.Connection, token: str) -> bool:
    if not token:
        return False
    row = conn.execute("SELECT 1 FROM knowledge_media_files WHERE access_token=?", (token,)).fetchone()
    return bool(row)


def insert_knowledge_point(conn: sqlite3.Connection, item: dict, admin_id: int) -> int:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    published_at = now if item["status"] == "published" else None
    cursor = conn.execute(
        """INSERT INTO knowledge_points
           (subject, education_level, grade, textbook_version, textbook_versions, chapter,
            title, summary, content_html, key_points, difficulties, common_mistakes,
            sort_order, status, created_by, updated_by, published_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
        (
            item["subject"], item["education_level"], item["grade"], item["textbook_version"],
            item["textbook_versions_json"], item["chapter"], item["title"], item["summary"],
            item["content_html"], json.dumps(item["key_points"], ensure_ascii=False),
            json.dumps(item["difficulties"], ensure_ascii=False),
            json.dumps(item["common_mistakes"], ensure_ascii=False),
            item["sort_order"], item["status"], admin_id, admin_id, published_at,
        ),
    )
    return int(cursor.lastrowid)


def update_knowledge_point(conn: sqlite3.Connection, knowledge_point_id: int, item: dict, admin_id: int) -> None:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    conn.execute(
        """UPDATE knowledge_points SET
           subject=?, education_level=?, grade=?, textbook_version=?, textbook_versions=?, chapter=?,
           title=?, summary=?, content_html=?, key_points=?, difficulties=?, common_mistakes=?,
           sort_order=?, status=?, updated_by=?,
           published_at=CASE WHEN ?='published' THEN COALESCE(published_at, ?) ELSE published_at END,
           updated_at=CURRENT_TIMESTAMP
           WHERE id=?""",
        (
            item["subject"], item["education_level"], item["grade"], item["textbook_version"],
            item["textbook_versions_json"], item["chapter"], item["title"], item["summary"],
            item["content_html"], json.dumps(item["key_points"], ensure_ascii=False),
            json.dumps(item["difficulties"], ensure_ascii=False),
            json.dumps(item["common_mistakes"], ensure_ascii=False),
            item["sort_order"], item["status"], admin_id, item["status"], now, knowledge_point_id,
        ),
    )


def remove_old_video_materials(conn: sqlite3.Connection, knowledge_point_id: int) -> None:
    conn.execute(
        "DELETE FROM knowledge_materials WHERE knowledge_point_id=? AND material_type='video'",
        (knowledge_point_id,),
    )


def insert_video_material(conn: sqlite3.Connection, knowledge_point_id: int, item: dict, media_url: str) -> None:
    conn.execute(
        """INSERT INTO knowledge_materials
           (knowledge_point_id, material_type, title, content, media_url, sort_order, created_at, updated_at)
           VALUES (?, 'video', ?, ?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
        (knowledge_point_id, item["video_title"], item["video_content"], media_url),
    )


def insert_media_row(conn: sqlite3.Connection, token: str, item: dict, admin_id: int, playlist: Path | None) -> None:
    size = playlist.stat().st_size if playlist and playlist.is_file() else 0
    conn.execute(
        """INSERT INTO knowledge_media_files
           (access_token, stored_name, original_name, mime_type, file_size, purpose, uploaded_by)
           VALUES (?, ?, ?, 'application/vnd.apple.mpegurl', ?, 'material', ?)""",
        (token, f"{token}/index.m3u8", item["video_title"], size, admin_id),
    )


def upsert_mapping(conn: sqlite3.Connection, item: dict, knowledge_point_id: int, token: str) -> None:
    conn.execute(
        """INSERT INTO knowledge_course_imports
           (external_id, course_external_id, course_title, knowledge_point_id, media_token, source_url, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT(external_id) DO UPDATE SET
             course_external_id=excluded.course_external_id,
             course_title=excluded.course_title,
             knowledge_point_id=excluded.knowledge_point_id,
             media_token=excluded.media_token,
             source_url=excluded.source_url,
             updated_at=CURRENT_TIMESTAMP""",
        (
            item["external_id"], item["course_external_id"], item["course_title"],
            knowledge_point_id, token, item["m3u8_url"],
        ),
    )


def cleanup_old_media(conn: sqlite3.Connection, old_token: str, hls_root: Path) -> None:
    if not old_token:
        return
    old_url = f"/api.php?action=knowledge_media&token={old_token}&format=hls"
    still_used = conn.execute("SELECT 1 FROM knowledge_materials WHERE media_url=? LIMIT 1", (old_url,)).fetchone()
    if still_used:
        return
    conn.execute("DELETE FROM knowledge_media_files WHERE access_token=?", (old_token,))
    conn.commit()
    shutil.rmtree(hls_root / old_token, ignore_errors=True)


def process_item(conn: sqlite3.Connection, item: dict, args, ffmpeg: Path, hls_root: Path) -> str:
    """返回 imported / updated / skipped；失败抛出异常。"""
    existing = conn.execute(
        "SELECT * FROM knowledge_course_imports WHERE external_id=?", (item["external_id"],)
    ).fetchone()
    if existing and not args.update:
        log.info("跳过已导入：%s（%s）", item["title"], item["external_id"])
        return "skipped"

    old_token = ""
    knowledge_point_id = 0
    if existing:
        knowledge_point_id = int(existing["knowledge_point_id"])
        old_token = clean_text(existing["media_token"], 200)
        kp = conn.execute("SELECT id FROM knowledge_points WHERE id=?", (knowledge_point_id,)).fetchone()
        if not kp:
            knowledge_point_id = 0

    same_source = bool(
        existing
        and knowledge_point_id
        and old_token
        and clean_text(existing["source_url"], 2000) == item["m3u8_url"]
        and media_row_exists(conn, old_token)
        and (hls_root / old_token / "index.m3u8").is_file()
    )

    new_token = ""
    new_media_url = ""
    cleanup_dir: Path | None = None
    if same_source:
        new_token = old_token
        new_media_url = f"/api.php?action=knowledge_media&token={new_token}&format=hls"
        log.info("源地址未变，复用已加密 HLS：%s", item["title"])
    else:
        result = transcode_remote_hls(item, args, ffmpeg, hls_root)
        new_token = result["token"]
        new_media_url = result["media_url"]
        cleanup_dir = result["dir"]

    try:
        if knowledge_point_id:
            update_knowledge_point(conn, knowledge_point_id, item, item["admin_id"])
            remove_old_video_materials(conn, knowledge_point_id)
            action = "updated"
        else:
            knowledge_point_id = insert_knowledge_point(conn, item, item["admin_id"])
            action = "imported"
        if not same_source:
            insert_media_row(conn, new_token, item, item["admin_id"], hls_root / new_token / "index.m3u8")
        insert_video_material(conn, knowledge_point_id, item, new_media_url)
        upsert_mapping(conn, item, knowledge_point_id, new_token)
        conn.commit()
    except Exception:
        conn.rollback()
        if cleanup_dir is not None:
            shutil.rmtree(cleanup_dir, ignore_errors=True)
        raise

    if old_token and old_token != new_token:
        cleanup_old_media(conn, old_token, hls_root)

    log.info("%s：%s → knowledge_point_id=%s media_token=%s", action, item["title"], knowledge_point_id, new_token)
    return action


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="StudyScape 远程 M3U8 课程批量导入（拉流转 AES-128 HLS 并入库）")
    parser.add_argument("manifest", type=Path, help="课程清单 JSON 或 CSV")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB, help="StudyScape exam.db 路径")
    parser.add_argument("--ffmpeg", type=Path, default=DEFAULT_FFMPEG, help="ffmpeg 可执行文件路径")
    parser.add_argument("--hls-dir", type=Path, default=DEFAULT_HLS_ROOT, help="本地 HLS 输出根目录")
    parser.add_argument("--log-file", type=Path, default=DEFAULT_LOG, help="日志文件")
    parser.add_argument("--api-url", default=DEFAULT_API_URL, help="API 地址（默认 http://127.0.0.1/api.php）")
    parser.add_argument("--username", default="", help="API 登录用户名；未提供时交互输入")
    parser.add_argument("--password", default="", help="API 登录密码；仅供自动化，未提供时安全提示输入")
    parser.add_argument("--no-effects", action="store_true", help="禁用彩色启动效果和延时")
    parser.add_argument("--status", choices=["published", "draft"], default="published", help="默认发布状态（清单可覆盖）")
    parser.add_argument("--draft", action="store_true", help="全部强制导入为草稿")
    parser.add_argument("--update", action="store_true", help="更新已存在的 external_id；源地址未变会复用 HLS")
    parser.add_argument("--dry-run", action="store_true", help="只校验清单并打印导入计划，不拉流、不写库")
    parser.add_argument("--stop-on-error", action="store_true", help="遇到失败立即停止")
    parser.add_argument("--preset", default="veryfast", help="ffmpeg libx264 preset")
    parser.add_argument("--crf", type=int, default=23, help="ffmpeg libx264 CRF")
    parser.add_argument("--max-width", type=int, default=1280, help="输出视频最大宽度")
    parser.add_argument("--hls-time", type=int, default=6, help="HLS 分片时长（秒）")
    parser.add_argument("--ffmpeg-timeout", type=int, default=3600, help="单个课程 ffmpeg 超时（秒）")
    parser.add_argument("--retries", type=int, default=2, help="远程拉流转码重试次数")
    parser.add_argument("--user-agent", default="", help="默认 User-Agent；清单 headers 可覆盖")
    parser.add_argument("--referer", default="", help="默认 Referer；清单 headers 可覆盖")
    parser.add_argument("--cookie", default="", help="默认 Cookie；清单 headers 可覆盖")
    parser.add_argument("--authorization", default="", help="默认 Authorization；清单 headers 可覆盖")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    show_startup(args)
    configure_logging(args.log_file)
    args.hls_dir = args.hls_dir.resolve()
    args.db = args.db.resolve()
    args.ffmpeg = args.ffmpeg.resolve()

    try:
        courses = load_manifest(args.manifest)
        raw_items = expand_items(courses)
    except Exception as error:
        log.error("清单错误：%s", error)
        return 2
    if not raw_items:
        log.error("清单为空")
        return 2

    admin_id = 0
    if not args.dry_run:
        try:
            login_username, _login_data = api_login(args)
            conn = open_db(args.db)
            ensure_schema(conn)
            admin_id = resolve_admin(conn, login_username)
        except Exception as error:
            log.error("登录或数据库检查失败：%s", error)
            return 2
    else:
        conn = None

    items: list[dict] = []
    for raw in raw_items:
        try:
            normalized = normalize_item(raw, args, admin_id)
        except Exception as error:
            log.error("第 %s 项校验失败：%s", raw.get("_row_index", "?"), error)
            return 2
        items.append(normalized)

    if args.dry_run:
        for item in items:
            log.info("DRY external_id=%s | %s | %s/%s/%s | versions=%s | url=%s", item["external_id"],
                     item["title"], item["subject"], item["education_level"], item["grade"] or "-",
                     "、".join(item["textbook_versions"]) or "-", display_url(item["m3u8_url"]))
        log.info("DRY-RUN 完成：共 %s 个知识点/课时；未拉流、未写库。ffmpeg=%s（%s）",
                 len(items), args.ffmpeg, "可用" if ffmpeg_available(args.ffmpeg) else "未找到/不可执行")
        return 0

    if not ffmpeg_available(args.ffmpeg):
        log.error("找不到可执行的 ffmpeg：%s。Linux 部署包应自带 bin/ffmpeg；请检查文件权限。", args.ffmpeg)
        conn.close()
        return 2

    counts = {"imported": 0, "updated": 0, "skipped": 0, "failed": 0}
    for item in items:
        try:
            action = process_item(conn, item, args, args.ffmpeg, args.hls_dir)
            counts[action] += 1
        except Exception as error:
            conn.rollback()
            counts["failed"] += 1
            log.error("导入失败：%s（%s）：%s", item["title"], item["external_id"], error)
            if args.stop_on_error:
                break
    conn.close()
    log.info("完成：imported=%s updated=%s skipped=%s failed=%s", counts["imported"], counts["updated"], counts["skipped"], counts["failed"])
    return 1 if counts["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
