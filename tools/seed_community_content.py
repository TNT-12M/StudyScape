#!/usr/bin/env python3
"""幂等导入学境问答社区种子内容包（posts + 楼中楼评论 + 点赞）。

用法：
    python tools/seed_community_content.py --db runtime/fresh/exam.db
    python tools/seed_community_content.py --db public/exam.db --dry-run
    python tools/seed_community_content.py --db public/exam.db --status pending

设计要点：
- 只操作社区相关表与脚本自建的 community_seed_items 幂等标记表，不修改应用迁移或表结构。
- 作者按 username 复用现有用户；不存在时创建「锁定」账号（随机不可猜口令，无法登录），
  已存在用户仅在 nickname/bio 为空时补齐，不覆盖既有资料。
- 点赞数按实际写入 community_likes 的行数回填，保证计数与明细一致；点赞用户从种子作者中轮转。
- 重复执行跳过已导入的 seed_key；若目标行被人工删除，则清理旧标记并重新导入。
"""

from __future__ import annotations

import argparse
import json
import secrets
import sqlite3
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONTENT = ROOT / 'data' / 'seed' / 'community-content.json'
BOARDS = {'qa', 'share', 'materials', 'chat'}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description='导入学境问答社区种子内容包')
    parser.add_argument('--db', required=True, help='SQLite 数据库路径（exam.db）')
    parser.add_argument('--content', default=str(DEFAULT_CONTENT), help='内容包 JSON 路径')
    parser.add_argument('--status', default='approved', choices=['approved', 'pending'],
                        help='导入状态：approved 直接公开（默认），pending 进入待审队列')
    parser.add_argument('--dry-run', action='store_true', help='只预览变更，结束时回滚事务')
    return parser.parse_args()


def die(message: str) -> None:
    print(f'[ERROR] {message}', file=sys.stderr)
    raise SystemExit(1)


def check_schema(conn: sqlite3.Connection) -> None:
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    required = {'users', 'community_posts', 'community_comments', 'community_likes'}
    missing = required - tables
    if missing:
        die(f'数据库缺少社区表 {sorted(missing)}，请先通过 api.php 完成全部迁移再导入')


def init_seed_markers(conn: sqlite3.Connection) -> None:
    conn.execute("""CREATE TABLE IF NOT EXISTS community_seed_items (
        seed_key TEXT PRIMARY KEY,
        target_type TEXT NOT NULL,
        target_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )""")


def marker_active(conn: sqlite3.Connection, seed_key: str, target_type: str, exists_sql: str) -> int | None:
    """返回已导入且仍存在的目标 id；目标被删时清理旧标记以便重导。"""
    row = conn.execute('SELECT target_id FROM community_seed_items WHERE seed_key=? AND target_type=?',
                       (seed_key, target_type)).fetchone()
    if not row:
        return None
    target_id = int(row[0])
    if conn.execute(exists_sql, (target_id,)).fetchone():
        return target_id
    conn.execute('DELETE FROM community_seed_items WHERE seed_key=? AND target_type=?', (seed_key, target_type))
    return None


def resolve_authors(conn: sqlite3.Connection, authors: list[dict]) -> tuple[dict[str, int], int]:
    """返回 {author_key: user_id} 以及新建作者数。"""
    author_ids: dict[str, int] = {}
    created = 0
    for item in authors:
        key = item['key']
        username = item['username']
        existing = conn.execute('SELECT id, nickname, bio FROM users WHERE username=?', (username,)).fetchone()
        if existing:
            uid = int(existing[0])
            updates = {}
            if not (existing[1] or '').strip() and item.get('nickname'):
                updates['nickname'] = item['nickname']
            if not (existing[2] or '').strip() and item.get('bio'):
                updates['bio'] = item['bio']
            if updates:
                cols = ', '.join(f'{k}=?' for k in updates)
                conn.execute(f'UPDATE users SET {cols} WHERE id=?', (*updates.values(), uid))
        else:
            # 不可登录的锁定口令：既不是合法 password_hash，也不是 enc:v1: 密文
            locked = '!seed-locked-' + secrets.token_hex(20)
            cur = conn.execute(
                """INSERT INTO users(username, email, password, role, is_admin, is_approved, is_active, nickname, bio)
                   VALUES(?, ?, ?, 'user', 0, 1, 1, ?, ?)""",
                (username, item['email'], locked, item.get('nickname', ''), item.get('bio', '')),
            )
            uid = int(cur.lastrowid)
            created += 1
        author_ids[key] = uid
    return author_ids, created


def add_likes(conn: sqlite3.Connection, target_type: str, target_id: int,
              requested: int, voter_ids: list[int]) -> int:
    """按实际写入的点赞明细数返回点赞数（每个用户同一目标只能点一次）。"""
    want = max(0, min(int(requested or 0), len(voter_ids)))
    inserted = 0
    for uid in voter_ids:
        if inserted >= want:
            break
        cur = conn.execute(
            'INSERT OR IGNORE INTO community_likes(user_id, target_type, target_id) VALUES(?, ?, ?)',
            (uid, target_type, target_id),
        )
        inserted += cur.rowcount
    return inserted


def validate_content(pack: dict) -> None:
    author_keys = {a['key'] for a in pack.get('authors', [])}
    if not author_keys:
        die('内容包缺少 authors')
    seen_keys: set[str] = set()
    for post in pack.get('posts', []):
        key = post['seed_key']
        if key in seen_keys:
            die(f'重复的 seed_key: {key}')
        seen_keys.add(key)
        if post['board'] not in BOARDS:
            die(f'{key}: 非法板块 {post["board"]}')
        if post['author'] not in author_keys:
            die(f'{key}: 未知作者 {post["author"]}')
        for comment in post.get('comments', []):
            if comment['seed_key'] in seen_keys:
                die(f'重复的 seed_key: {comment["seed_key"]}')
            seen_keys.add(comment['seed_key'])
            if comment['author'] not in author_keys:
                die(f'{comment["seed_key"]}: 未知作者 {comment["author"]}')
            for reply in comment.get('replies', []):
                if reply['seed_key'] in seen_keys:
                    die(f'重复的 seed_key: {reply["seed_key"]}')
                seen_keys.add(reply['seed_key'])
                if reply['author'] not in author_keys:
                    die(f'{reply["seed_key"]}: 未知作者 {reply["author"]}')
                if reply.get('reply_to') and reply['reply_to'] not in author_keys:
                    die(f'{reply["seed_key"]}: 未知被回复作者 {reply["reply_to"]}')
    for follow in pack.get('follows', []):
        if follow['seed_key'] in seen_keys or follow['follower'] not in author_keys or follow['following'] not in author_keys:
            die(f'非法或重复关注记录: {follow.get("seed_key")}')
        seen_keys.add(follow['seed_key'])
    for thread in pack.get('pm_threads', []):
        pair = thread['between']
        if len(pair) != 2 or pair[0] not in author_keys or pair[1] not in author_keys or pair[0] == pair[1]:
            die(f'非法私信双方: {thread.get("seed_key")}')
        for msg in thread['messages']:
            if msg['seed_key'] in seen_keys or msg['sender'] not in author_keys:
                die(f'非法或重复私信: {msg.get("seed_key")}')
            seen_keys.add(msg['seed_key'])


def main() -> None:
    args = parse_args()
    db_path = Path(args.db).expanduser().resolve()
    if not db_path.is_file():
        die(f'数据库不存在：{db_path}')
    content_path = Path(args.content).expanduser().resolve()
    if not content_path.is_file():
        die(f'内容包不存在：{content_path}')
    pack = json.loads(content_path.read_text(encoding='utf-8'))
    validate_content(pack)

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        check_schema(conn)
        init_seed_markers(conn)
        reviewer = conn.execute(
            "SELECT id FROM users WHERE is_initial_root=1 OR is_admin=1 ORDER BY id LIMIT 1"
        ).fetchone()
        reviewer_id = int(reviewer['id']) if reviewer else None
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

        author_ids, authors_created = resolve_authors(conn, pack['authors'])
        voter_ids = list(author_ids.values())
        stats = Counter()
        boards = Counter()

        comment_exists = 'SELECT 1 FROM community_comments WHERE id=?'
        for post in pack['posts']:
            post_key = post['seed_key']
            existing_post_id = marker_active(conn, post_key, 'post', 'SELECT 1 FROM community_posts WHERE id=?')
            post_new = existing_post_id is None
            created_at = post.get('created_at') or now
            last_activity = created_at
            comment_count = 0

            if post_new:
                tags = json.dumps(post.get('tags', []), ensure_ascii=False)
                cur = conn.execute(
                    """INSERT INTO community_posts(
                           user_id, board, title, content, tags, status, review_note, reviewer_id, reviewed_at,
                           is_pinned, is_featured, view_count, like_count, comment_count, last_activity_at, created_at, updated_at
                       ) VALUES(?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)""",
                    (
                        author_ids[post['author']], post['board'], post['title'], post['content'], tags,
                        args.status, reviewer_id if args.status == 'approved' else None,
                        created_at if args.status == 'approved' else None,
                        int(post.get('is_pinned', 0)), int(post.get('is_featured', 0)),
                        int(post.get('view_count', 0)), created_at, created_at, created_at,
                    ),
                )
                post_id = int(cur.lastrowid)
                conn.execute(
                    'INSERT INTO community_seed_items(seed_key, target_type, target_id) VALUES(?, ?, ?)',
                    (post_key, 'post', post_id),
                )
                post_likes = add_likes(conn, 'post', post_id, post.get('like_count', 0), voter_ids)
                stats['posts'] += 1
                stats['post_likes'] += post_likes
                boards[post['board']] += 1
            else:
                post_id = existing_post_id
                stats['skipped_posts'] += 1

            for comment in post.get('comments', []):
                c_key = comment['seed_key']
                existing_cid = marker_active(conn, c_key, 'comment', comment_exists)
                if existing_cid is None:
                    c_created = comment.get('created_at') or now
                    c_cur = conn.execute(
                        """INSERT INTO community_comments(
                               post_id, user_id, parent_id, content, status, review_note, reviewer_id, reviewed_at,
                               like_count, created_at, updated_at
                           ) VALUES(?, ?, 0, ?, ?, '', ?, ?, 0, ?, ?)""",
                        (
                            post_id, author_ids[comment['author']], comment['content'], args.status,
                            reviewer_id if args.status == 'approved' else None,
                            c_created if args.status == 'approved' else None, c_created, c_created,
                        ),
                    )
                    comment_id = int(c_cur.lastrowid)
                    conn.execute(
                        'INSERT INTO community_seed_items(seed_key, target_type, target_id) VALUES(?, ?, ?)',
                        (c_key, 'comment', comment_id),
                    )
                    c_likes = add_likes(conn, 'comment', comment_id, comment.get('like_count', 0), voter_ids)
                    stats['comments'] += 1
                    stats['comment_likes'] += c_likes
                else:
                    comment_id = existing_cid
                    stats['skipped_comments'] += 1
                comment_count += 1

                for reply in comment.get('replies', []):
                    r_key = reply['seed_key']
                    existing_rid = marker_active(conn, r_key, 'comment', comment_exists)
                    if existing_rid is not None:
                        stats['skipped_comments'] += 1
                        continue
                    r_created = reply.get('created_at') or now
                    prefix = ''
                    if reply.get('reply_to') and reply['reply_to'] in author_ids:
                        target_name = next(
                            (a.get('nickname') or a['username'] for a in pack['authors']
                             if a['key'] == reply['reply_to']),
                            '',
                        )
                        prefix = f'回复 @{target_name}：'
                    r_cur = conn.execute(
                        """INSERT INTO community_comments(
                               post_id, user_id, parent_id, content, status, review_note, reviewer_id, reviewed_at,
                               like_count, created_at, updated_at
                           ) VALUES(?, ?, ?, ?, ?, '', ?, ?, 0, ?, ?)""",
                        (
                            post_id, author_ids[reply['author']], comment_id, prefix + reply['content'],
                            args.status, reviewer_id if args.status == 'approved' else None,
                            r_created if args.status == 'approved' else None, r_created, r_created,
                        ),
                    )
                    reply_id = int(r_cur.lastrowid)
                    conn.execute(
                        'INSERT INTO community_seed_items(seed_key, target_type, target_id) VALUES(?, ?, ?)',
                        (r_key, 'comment', reply_id),
                    )
                    r_likes = add_likes(conn, 'comment', reply_id, reply.get('like_count', 0), voter_ids)
                    stats['comments'] += 1
                    stats['comment_likes'] += r_likes
                    comment_count += 1
                    last_activity = max(last_activity, r_created)

            if post_new:
                conn.execute(
                    'UPDATE community_posts SET comment_count=?, like_count=?, last_activity_at=? WHERE id=?',
                    (comment_count, post_likes, last_activity, post_id),
                )

        for follow in pack.get('follows', []):
            f_key = follow['seed_key']
            if marker_active(conn, f_key, 'follow', 'SELECT 1 FROM community_follows WHERE follower_id=?'):
                stats['skipped_follows'] += 1
                continue
            follower = author_ids[follow['follower']]
            following = author_ids[follow['following']]
            cur = conn.execute(
                'INSERT OR IGNORE INTO community_follows(follower_id, following_id) VALUES(?, ?)',
                (follower, following),
            )
            conn.execute(
                'INSERT INTO community_seed_items(seed_key, target_type, target_id) VALUES(?, ?, ?)',
                (f_key, 'follow', follower),
            )
            stats['follows'] += cur.rowcount

        for thread in pack.get('pm_threads', []):
            low, high = sorted(author_ids[k] for k in thread['between'])
            conn.execute(
                'INSERT OR IGNORE INTO community_pm_threads(user_low, user_high) VALUES(?, ?)',
                (low, high),
            )
            t_row = conn.execute(
                'SELECT id FROM community_pm_threads WHERE user_low=? AND user_high=?', (low, high)
            ).fetchone()
            thread_id = int(t_row['id'])
            last_id = 0
            last_at = ''
            for msg in thread['messages']:
                m_key = msg['seed_key']
                if marker_active(conn, m_key, 'pm_message', 'SELECT 1 FROM community_pm_messages WHERE id=?'):
                    stats['skipped_messages'] += 1
                    continue
                m_created = msg.get('created_at') or now
                sender = author_ids[msg['sender']]
                recipient = high if sender == low else low
                cur = conn.execute(
                    """INSERT INTO community_pm_messages(
                           thread_id, sender_id, recipient_id, content, is_read, read_at, created_at
                       ) VALUES(?, ?, ?, ?, 1, ?, ?)""",
                    (thread_id, sender, recipient, msg['content'], m_created, m_created),
                )
                msg_id = int(cur.lastrowid)
                conn.execute(
                    'INSERT INTO community_seed_items(seed_key, target_type, target_id) VALUES(?, ?, ?)',
                    (m_key, 'pm_message', msg_id),
                )
                last_id, last_at = msg_id, m_created
                stats['messages'] += 1
            if last_id:
                conn.execute(
                    'UPDATE community_pm_threads SET last_message_id=MAX(last_message_id, ?), last_message_at=MAX(last_message_at, ?) WHERE id=?',
                    (last_id, last_at, thread_id),
                )

        if args.dry_run:
            conn.rollback()
            print('[DRY-RUN] 已回滚，数据库未变更')
        else:
            conn.commit()
            print('[OK] 导入已提交')

        board_detail = '，'.join(f'{k}={v}' for k, v in sorted(boards.items())) or '无新增'
        print(f"作者：新建 {authors_created} / 共 {len(author_ids)}")
        print(f"帖子：新增 {stats['posts']}，跳过 {stats['skipped_posts']}（{board_detail}）")
        print(f"回复：新增 {stats['comments']}，跳过 {stats['skipped_comments']}")
        print(f"点赞：帖子 {stats['post_likes']} + 回复 {stats['comment_likes']}")
        print(f"关注：新增 {stats['follows']}，跳过 {stats['skipped_follows']}")
        print(f"私信：新增 {stats['messages']}，跳过 {stats['skipped_messages']}")
        print(f"状态：{args.status}")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == '__main__':
    main()
