#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verify a 3-minute source-decrypt token and decrypt the knowledge module.

Run on 192.168.9.126 as user mc (inside ~/studyscape-app):
    python3 unlock_source.py "<TOKEN>" \
        --blob secure/knowledge_actions.enc \
        --output runtime/secure/knowledge_actions.php \
        --public-key public_key.b64
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

MAGIC = b"SSKM1"
SCOPE = "source-decrypt"
ISSUER = "studyscape-key-server"
SUBJECT = "studyscape"


def b64u_decode(value: str) -> bytes:
    value = value.replace("-", "+").replace("_", "/")
    value += "=" * (-len(value) % 4)
    return base64.b64decode(value, validate=True)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("token")
    parser.add_argument("--blob", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--public-key", required=True)
    parser.add_argument("--ttl", type=int, default=180)
    parser.add_argument("--key-server", default=os.environ.get("SOURCE_KEY_SERVER", "http://127.0.0.1:8093"))
    args = parser.parse_args()

    public_raw = base64.b64decode(Path(args.public_key).read_text(encoding="ascii").strip(), validate=True)
    if len(public_raw) != 32:
        raise SystemExit("invalid public key length")
    public_key = Ed25519PublicKey.from_public_bytes(public_raw)

    parts = args.token.strip().split(".")
    if len(parts) != 2:
        raise SystemExit("invalid token format")
    payload_seg, signature_seg = parts
    try:
        signature = b64u_decode(signature_seg)
        public_key.verify(signature, payload_seg.encode("ascii"))
        payload = json.loads(b64u_decode(payload_seg).decode("utf-8"))
    except Exception as error:
        raise SystemExit(f"signature verification failed: {error}")

    now = int(time.time())
    if payload.get("v") != 1 or payload.get("iss") != ISSUER or payload.get("sub") != SUBJECT:
        raise SystemExit("invalid token claims")
    if payload.get("scope") != SCOPE:
        raise SystemExit("invalid token scope")
    issued_at = int(payload.get("iat", 0))
    expires_at = int(payload.get("exp", 0))
    if expires_at <= now:
        raise SystemExit("token expired")
    if issued_at > now + 60:
        raise SystemExit("token issued in the future")
    if expires_at - issued_at != args.ttl:
        raise SystemExit("token ttl is not 180 seconds")
    jti = str(payload.get("jti", ""))
    if len(jti) < 16:
        raise SystemExit("invalid token id")
    token_sha = str(payload.get("sha", "")).lower()
    if len(token_sha) != 64:
        raise SystemExit("invalid token integrity data")

    # Redeem the token for the AES key from the local key server. The token is
    # single-use and localhost-only; the static AES key is never in the token.
    try:
        request = urllib.request.Request(
            args.key_server.rstrip("/") + "/decrypt-key",
            data=urllib.parse.urlencode({"token": args.token}).encode("ascii"),
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=10) as response:
            redeemed = json.loads(response.read().decode("utf-8"))
    except Exception as error:
        raise SystemExit(f"key server redemption failed: {error}")
    if not redeemed.get("ok"):
        raise SystemExit("key server rejected token: " + str(redeemed.get("error", "unknown")))
    module_sha = str(redeemed.get("sha", "")).lower()
    if module_sha != token_sha:
        raise SystemExit("key server returned a different module hash")
    try:
        module_key = base64.b64decode(redeemed["dk"], validate=True)
    except Exception:
        raise SystemExit("key server returned invalid key material")
    if len(module_key) != 32:
        raise SystemExit("invalid decryption key length")

    blob = Path(args.blob).read_bytes()
    actual_sha = hashlib.sha256(blob).hexdigest()
    if actual_sha != module_sha:
        raise SystemExit("encrypted module SHA-256 mismatch")
    if len(blob) < len(MAGIC) + 12 + 16 or not blob.startswith(MAGIC):
        raise SystemExit("invalid encrypted module format")
    nonce = blob[len(MAGIC):len(MAGIC) + 12]
    ciphertext = blob[len(MAGIC) + 12:]
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        plaintext = AESGCM(module_key).decrypt(nonce, ciphertext, MAGIC)
    except Exception as error:
        raise SystemExit(f"decryption failed: {error}")

    output = Path(args.output)
    output.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    output.write_bytes(plaintext)
    os.chmod(output, 0o600)
    remaining = expires_at - now
    print(f"source decrypted to {output} (token expires in {remaining}s)")
    print(f"sha256={actual_sha}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
