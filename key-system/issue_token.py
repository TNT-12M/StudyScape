#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Issue a StudyScape source-decryption token from the command line.

This is intentionally owner-only: the Ed25519 private key and AES module key
live in ./keys/. It is useful for testing and emergency issuance when the web
UI is unavailable.
"""
from __future__ import annotations

import argparse
import sys
import time

from server import (
    KEY_USERNAME,
    PUBLIC_KEY_PATH,
    TOKEN_SCOPE,
    ensure_dirs,
    init_db,
    issue_token,
    load_or_create_keys,
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Issue a StudyScape source-decryption token")
    parser.add_argument("--username", default=KEY_USERNAME, help="issuer username (default: mc)")
    parser.add_argument("--scope", default=TOKEN_SCOPE, help="token scope (default: source-decrypt)")
    parser.add_argument("--ttl", type=int, default=180, help="token TTL in seconds (default: 180)")
    parser.add_argument("--backdate", type=int, default=0, help="backdate iat for testing (default: 0)")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.ttl < 1:
        print("ttl must be positive", file=sys.stderr)
        return 2
    ensure_dirs()
    init_db()
    load_or_create_keys()
    token, payload = issue_token(
        args.username,
        "cli",
        scope=args.scope,
        ttl=args.ttl,
        backdate=max(0, args.backdate),
    )
    public_b64 = PUBLIC_KEY_PATH.read_text(encoding="ascii").strip()
    print("TOKEN=" + token)
    print("JTI=" + payload["jti"])
    print("IAT=" + str(payload["iat"]))
    print("EXP=" + str(payload["exp"]))
    print("REMAINING=" + str(max(0, payload["exp"] - int(time.time()))) + "s")
    print("PUBLIC_KEY_B64=" + public_b64)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
