#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Encrypt the StudyScape knowledge-module PHP source.

Blob format: b"SSKM1" + nonce(12) + AES-256-GCM ciphertext/tag
The 32-byte AES key and the SHA-256 of the encrypted blob are stored in the
key server's keys/ directory (0600) and are only delivered inside a
3-minute signed token.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import secrets
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

BASE = Path(__file__).resolve().parent
MAGIC = b"SSKM1"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="plaintext PHP module")
    parser.add_argument("--output", required=True, help="encrypted blob path")
    parser.add_argument("--key-file", default=str(BASE / "keys" / "module_aes.key"))
    parser.add_argument("--hash-file", default=str(BASE / "keys" / "module_sha256.txt"))
    args = parser.parse_args()

    src = Path(args.input)
    dst = Path(args.output)
    key_path = Path(args.key_file)
    hash_path = Path(args.hash_file)
    plaintext = src.read_bytes()

    key_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if key_path.is_file():
        key = key_path.read_bytes()
        if len(key) != 32:
            raise SystemExit("existing module key is not 32 bytes")
    else:
        key = secrets.token_bytes(32)
        fd = os.open(key_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as handle:
            handle.write(key)
        os.chmod(key_path, 0o600)

    nonce = secrets.token_bytes(12)
    ciphertext = AESGCM(key).encrypt(nonce, plaintext, MAGIC)
    blob = MAGIC + nonce + ciphertext
    dst.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    dst.write_bytes(blob)
    os.chmod(dst, 0o600)
    sha = hashlib.sha256(blob).hexdigest()
    hash_path.write_text(sha + "\n", encoding="ascii")
    os.chmod(hash_path, 0o600)

    print(f"encrypted {src} -> {dst}")
    print(f"plaintext_bytes={len(plaintext)} blob_bytes={len(blob)}")
    print(f"sha256={sha}")
    print("module key and hash stored in the key server keys/ directory")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
