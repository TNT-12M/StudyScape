#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""StudyScape media transcode worker.

Processes knowledge_transcode_jobs:
  video -> AES-128 encrypted HLS (index.m3u8 + key.bin + TS segments)
  audio -> MP3

Run by cron every minute (lock protected). Requires ./bin/ffmpeg.
"""
from __future__ import annotations

import fcntl
import os
import secrets
import shutil
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = APP_ROOT / "exam.db"
MEDIA_DIR = APP_ROOT / "data" / "StudyScape" / "knowledge_media"
HLS_DIR = APP_ROOT / "data" / "StudyScape" / "knowledge_hls"
FFMPEG = APP_ROOT / "bin" / "ffmpeg"
FONT = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
LOCK_PATH = APP_ROOT / "run" / "transcode.lock"
LOG_PATH = APP_ROOT / "logs" / "transcode.log"


def log(message: str) -> None:
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {message}"
    print(line, flush=True)
    try:
        LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        with LOG_PATH.open("a", encoding="utf-8") as handle:
            handle.write(line + "\n")
    except Exception:
        pass


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=30000")
    return conn


def run_ffmpeg(args: list[str]) -> None:
    if not FFMPEG.is_file():
        raise RuntimeError("bin/ffmpeg 不存在")
    result = subprocess.run(
        [str(FFMPEG), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=1800,
    )
    if result.returncode != 0:
        output = result.stdout.decode("utf-8", errors="ignore").strip().splitlines()
        raise RuntimeError("\n".join(output[-8:])[-1000:] or "ffmpeg 转码失败")


def transcode_video(conn: sqlite3.Connection, job: sqlite3.Row, source: Path) -> None:
    output_token = secrets.token_hex(16)
    output_dir = HLS_DIR / output_token
    output_dir.mkdir(parents=True, exist_ok=False)
    os.chmod(output_dir, 0o700)

    key_path = output_dir / "key.bin"
    key = secrets.token_bytes(16)
    key_path.write_bytes(key)
    os.chmod(key_path, 0o600)
    iv = secrets.token_hex(16)
    key_info = output_dir / "key.info"
    key_info.write_text(f"key.bin\n{key_path}\n{iv}\n", encoding="utf-8")
    os.chmod(key_info, 0o600)

    filters = ["scale='min(1280,iw)':-2"]

    args = [
        "-y", "-i", str(source),
        "-map", "0:v:0", "-map", "0:a:0?",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-c:a", "aac", "-b:a", "128k",
        "-vf", ",".join(filters),
        "-hls_time", "6",
        "-hls_playlist_type", "vod",
        "-hls_key_info_file", str(key_info),
        "-hls_segment_filename", str(output_dir / "seg_%05d.ts"),
        str(output_dir / "index.m3u8"),
    ]
    run_ffmpeg(args)

    playlist = output_dir / "index.m3u8"
    if not playlist.is_file():
        raise RuntimeError("HLS 播放列表没有生成")
    os.chmod(playlist, 0o600)
    for segment in output_dir.glob("seg_*.ts"):
        os.chmod(segment, 0o600)

    cur = conn.execute(
        """INSERT INTO knowledge_media_files
           (access_token, stored_name, original_name, mime_type, file_size, purpose, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (
            output_token,
            f"{output_token}/index.m3u8",
            source.name,
            "application/vnd.apple.mpegurl",
            playlist.stat().st_size,
            job["purpose"],
            job["uploaded_by"],
        ),
    )
    output_media_id = cur.lastrowid
    output_url = f"/api.php?action=knowledge_media&token={output_token}&format=hls"
    conn.execute(
        """UPDATE knowledge_transcode_jobs
           SET status='done', output_token=?, output_url=?, finished_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP
           WHERE id=?""",
        (output_token, output_url, job["id"]),
    )
    conn.commit()
    log(f"job {job['id']} video done token={output_token} media={output_media_id}")


def transcode_audio(conn: sqlite3.Connection, job: sqlite3.Row, source: Path) -> None:
    output_token = secrets.token_hex(16)
    output_path = MEDIA_DIR / f"{output_token}.mp3"
    run_ffmpeg([
        "-y", "-i", str(source),
        "-vn", "-c:a", "libmp3lame", "-b:a", "192k",
        str(output_path),
    ])
    os.chmod(output_path, 0o600)

    cur = conn.execute(
        """INSERT INTO knowledge_media_files
           (access_token, stored_name, original_name, mime_type, file_size, purpose, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (
            output_token,
            f"{output_token}.mp3",
            source.name,
            "audio/mpeg",
            output_path.stat().st_size,
            job["purpose"],
            job["uploaded_by"],
        ),
    )
    output_media_id = cur.lastrowid
    output_url = f"/api.php?action=knowledge_media&token={output_token}"
    conn.execute(
        """UPDATE knowledge_transcode_jobs
           SET status='done', output_token=?, output_url=?, finished_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP
           WHERE id=?""",
        (output_token, output_url, job["id"]),
    )
    conn.commit()
    log(f"job {job['id']} audio done token={output_token} media={output_media_id}")


def process_job(conn: sqlite3.Connection, job: sqlite3.Row) -> None:
    source = conn.execute(
        "SELECT * FROM knowledge_media_files WHERE id=?",
        (job["source_media_id"],),
    ).fetchone()
    if not source:
        conn.execute(
            "UPDATE knowledge_transcode_jobs SET status='failed', error='源媒体不存在', updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (job["id"],),
        )
        conn.commit()
        return

    source_path = MEDIA_DIR / source["stored_name"]
    if not source_path.is_file():
        conn.execute(
            "UPDATE knowledge_transcode_jobs SET status='failed', error='源文件不存在', updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (job["id"],),
        )
        conn.commit()
        return

    try:
        if job["kind"] == "audio":
            transcode_audio(conn, job, source_path)
        else:
            transcode_video(conn, job, source_path)

        conn.execute("DELETE FROM knowledge_media_files WHERE id=?", (source["id"],))
        conn.commit()
        try:
            source_path.unlink(missing_ok=True)
        except Exception as error:
            log(f"source unlink failed: {error}")
    except Exception as error:
        conn.rollback()
        message = str(error)[-1000:] or "转码失败"
        conn.execute(
            "UPDATE knowledge_transcode_jobs SET status='failed', error=?, finished_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (message, job["id"]),
        )
        conn.commit()
        log(f"job {job['id']} failed: {message}")


def main() -> int:
    APP_ROOT.joinpath("run").mkdir(parents=True, exist_ok=True)
    lock = LOCK_PATH.open("w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        log("another worker is running; skip")
        return 0

    conn = connect()
    # A crashed worker should not block the queue forever.
    conn.execute("UPDATE knowledge_transcode_jobs SET status='pending' WHERE status='processing'")
    conn.commit()

    while True:
        job = conn.execute(
            """SELECT j.*, m.purpose, m.uploaded_by
               FROM knowledge_transcode_jobs j
               JOIN knowledge_media_files m ON m.id=j.source_media_id
               WHERE j.status='pending' ORDER BY j.id LIMIT 1"""
        ).fetchone()
        if not job:
            break
        conn.execute(
            "UPDATE knowledge_transcode_jobs SET status='processing', started_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (job["id"],),
        )
        conn.commit()
        log(f"job {job['id']} processing kind={job['kind']}")
        process_job(conn, job)

    conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
