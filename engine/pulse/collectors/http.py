from __future__ import annotations

import json
import os
import ssl
import urllib.error
import urllib.request

UA = "PulseCollector/1.0 (+startup research; contact via repository owner)"


def _ctx() -> ssl.SSLContext:
    ca = os.environ.get("PULSE_CA_BUNDLE") or os.environ.get("SSL_CERT_FILE") or os.environ.get("REQUESTS_CA_BUNDLE")
    return ssl.create_default_context(cafile=ca) if ca else ssl.create_default_context()


def get(url: str, headers: dict | None = None, timeout: int = 20) -> tuple[int, dict, bytes]:
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=_ctx()) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), e.read() if e.fp else b""


def get_json(url: str, headers: dict | None = None):
    status, _, body = get(url, headers)
    if status != 200:
        raise RuntimeError(f"{url} -> HTTP {status}")
    return json.loads(body)
