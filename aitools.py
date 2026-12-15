#!/usr/bin/env python3
"""ai-tools: Firecrawl, Perplexity, Higgsfield, Blotato, Playwright를 한 명령으로 다루는 CLI.

API 키는 이 파일에 넣지 않는다.
- 클라우드 세션: 환경의 네트워크 시크릿에 저장된 키를 프록시가 요청 헤더에 자동으로 넣어 준다.
- 그 밖의 곳: 환경 변수(FIRECRAWL_API_KEY, PERPLEXITY_API_KEY, HF_KEY, BLOTATO_API_KEY)를 쓴다.
"""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
# 프록시가 진짜 키로 바꿔 넣는 자리표시 값. 키가 저장되지 않았으면 401이 난다.
PLACEHOLDER = "proxy-injected"


def _out(data):
    print(json.dumps(data, ensure_ascii=False, indent=2))


def _call(method, url, headers, **kw):
    r = requests.request(method, url, headers=headers, timeout=kw.pop("timeout", 120), **kw)
    try:
        body = r.json()
    except ValueError:
        body = {"raw": r.text[:2000]}
    if r.status_code >= 400:
        sys.stderr.write(f"[HTTP {r.status_code}] {url}\n")
        if r.status_code in (401, 403):
            sys.stderr.write("인증 실패: 이 서비스의 API 키가 저장되어 있는지 확인하세요 (README 참고).\n")
        _out(body)
        sys.exit(1)
    return body


def _json_arg(s):
    if s is None:
        return {}
    if s.startswith("@"):
        return json.loads(Path(s[1:]).read_text())
    return json.loads(s)


# ---------------- Firecrawl ----------------
FC = "https://api.firecrawl.dev/v2"


def fc_headers():
    h = {"Content-Type": "application/json"}
    key = os.environ.get("FIRECRAWL_API_KEY")
    if key:
        h["Authorization"] = f"Bearer {key}"
    # 키가 없으면 헤더 없이 보낸다: 키 없이도 scrape/search가 낮은 한도로 동작하고,
    # 프록시에 키가 저장돼 있으면 프록시가 넣어 준다.
    return h


def firecrawl(a):
    if a.action == "scrape":
        body = {"url": a.target, "formats": a.formats.split(","), "onlyMainContent": True}
        res = _call("POST", f"{FC}/scrape", fc_headers(), json=body)
        if a.raw:
            return _out(res)
        d = res.get("data", {})
        print(d.get("markdown") or json.dumps(d, ensure_ascii=False, indent=2))
    elif a.action == "search":
        body = {"query": a.target, "limit": a.limit}
        if a.scrape:
            body["scrapeOptions"] = {"formats": ["markdown"]}
        _out(_call("POST", f"{FC}/search", fc_headers(), json=body))
    elif a.action == "crawl":
        job = _call("POST", f"{FC}/crawl", fc_headers(),
                    json={"url": a.target, "limit": a.limit,
                          "scrapeOptions": {"formats": ["markdown"]}})
        jid = job.get("id")
        sys.stderr.write(f"crawl job {jid} 시작, 완료까지 대기...\n")
        while True:
            st = _call("GET", f"{FC}/crawl/{jid}", fc_headers())
            if st.get("status") in ("completed", "failed", "cancelled"):
                return _out(st)
            time.sleep(5)
    elif a.action == "map":
        _out(_call("POST", f"{FC}/map", fc_headers(), json={"url": a.target, "limit": a.limit}))


# ---------------- Perplexity ----------------
PPLX = "https://api.perplexity.ai"


def pplx_headers():
    key = os.environ.get("PERPLEXITY_API_KEY", PLACEHOLDER)
    return {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}


def perplexity(a):
    if a.action == "search":
        body = {"query": a.text, "max_results": a.limit}
        if a.recency:
            body["search_recency_filter"] = a.recency
        _out(_call("POST", f"{PPLX}/search", pplx_headers(), json=body))
    elif a.action == "ask":
        body = {"input": a.text}
        if a.model:
            body["model"] = a.model
            body["tools"] = [{"type": "web_search"}]
        else:
            body["effort"] = a.effort
        if a.instructions:
            body["instructions"] = a.instructions
        res = _call("POST", f"{PPLX}/v1/agent", pplx_headers(), json=body, timeout=600)
        if a.raw:
            return _out(res)
        texts, cites = [], []
        for item in res.get("output", []):
            for c in item.get("content", []) or []:
                if c.get("type") == "output_text":
                    texts.append(c.get("text", ""))
                    for ann in c.get("annotations", []) or []:
                        if ann.get("url"):
                            cites.append(ann["url"])
        print("\n".join(texts) or json.dumps(res, ensure_ascii=False, indent=2))
        if cites:
            print("\n출처:")
            for i, u in enumerate(dict.fromkeys(cites), 1):
                print(f"[{i}] {u}")


# ---------------- Higgsfield ----------------
HF = "https://api.higgsfield.ai"


def hf_headers():
    key = os.environ.get("HF_KEY") or PLACEHOLDER  # "키ID:시크릿"
    return {"Authorization": f"Key {key}", "Content-Type": "application/json"}


def hf_wait(status_url, interval=5):
    while True:
        st = _call("GET", status_url, hf_headers())
        s = st.get("status")
        sys.stderr.write(f"  status: {s}\n")
        if s in ("completed", "failed", "nsfw", "canceled"):
            return st
        time.sleep(interval)


def higgsfield(a):
    if a.action == "generate":
        args = _json_arg(a.args)
        if a.prompt:
            args.setdefault("prompt", a.prompt)
        h = hf_headers()
        h["Idempotency-Key"] = os.urandom(8).hex()
        res = _call("POST", f"{HF}/{a.model.strip('/')}", h, json=args)
        if a.no_wait:
            return _out(res)
        sys.stderr.write(f"request {res.get('request_id')} 제출됨, 완료까지 대기...\n")
        _out(hf_wait(res["status_url"]))
    elif a.action == "status":
        _out(_call("GET", f"{HF}/requests/{a.model}/status", hf_headers()))
    elif a.action == "wait":
        _out(hf_wait(f"{HF}/requests/{a.model}/status"))
    elif a.action == "cancel":
        _out(_call("POST", f"{HF}/requests/{a.model}/cancel", hf_headers()))


# ---------------- Blotato ----------------
BL = "https://backend.blotato.com/v2"


def bl_headers():
    key = os.environ.get("BLOTATO_API_KEY", PLACEHOLDER)
    return {"blotato-api-key": key, "Content-Type": "application/json"}


def blotato(a):
    if a.action == "me":
        _out(_call("GET", f"{BL}/users/me", bl_headers()))
    elif a.action == "accounts":
        _out(_call("GET", f"{BL}/users/me/accounts", bl_headers()))
    elif a.action == "subaccounts":
        _out(_call("GET", f"{BL}/users/me/accounts/{a.account}/subaccounts", bl_headers()))
    elif a.action == "media":
        _out(_call("POST", f"{BL}/media", bl_headers(), json={"url": a.url}))
    elif a.action == "post":
        target = {"targetType": a.platform}
        target.update(_json_arg(a.target))
        body = {"post": {"accountId": a.account,
                         "content": {"text": a.text, "mediaUrls": a.media or [],
                                     "platform": a.platform},
                         "target": target}}
        if a.at:
            body["scheduledTime"] = a.at
        elif a.next_slot:
            body["useNextFreeSlot"] = True
        if a.dry_run:
            return _out(body)
        _out(_call("POST", f"{BL}/posts", bl_headers(), json=body))
    elif a.action == "status":
        _out(_call("GET", f"{BL}/posts/{a.account}", bl_headers()))
    elif a.action == "raw":
        _out(_call(a.method, f"{BL}/{a.path.lstrip('/')}", bl_headers(),
                   json=_json_arg(a.body) if a.body else None))


# ---------------- Playwright ----------------
def browser(a):
    cmd = ["node", str(HERE / "browser.js"), a.action, a.url, a.out or ""]
    if a.full:
        cmd.append("--full")
    sys.exit(subprocess.call(cmd))


# ---------------- 연결 점검 ----------------
def check(_):
    rows = []

    def probe(name, fn, ok_codes=()):
        try:
            r = fn()
            ok = r.status_code < 400 or r.status_code in ok_codes
            rows.append((name, "OK" if ok else f"실패 (HTTP {r.status_code})"))
        except Exception as e:  # noqa: BLE001
            rows.append((name, f"실패 ({type(e).__name__})"))

    probe("Firecrawl", lambda: requests.post(f"{FC}/scrape", headers=fc_headers(), timeout=60,
                                             json={"url": "https://example.com", "formats": ["markdown"]}))
    probe("Perplexity", lambda: requests.post(f"{PPLX}/search", headers=pplx_headers(), timeout=60,
                                              json={"query": "test", "max_results": 1}))
    probe("Higgsfield", lambda: requests.get(
        f"{HF}/requests/00000000-0000-0000-0000-000000000000/status", headers=hf_headers(), timeout=60),
        # 없는 요청 ID로 조회: 인증이 통과하면 404, 키가 없으면 401. 크레딧을 쓰지 않는다.
        ok_codes=(404,))
    probe("Blotato", lambda: requests.get(f"{BL}/users/me/accounts", headers=bl_headers(), timeout=60))
    try:
        subprocess.run(["node", str(HERE / "browser.js"), "check"], check=True,
                       capture_output=True, timeout=60)
        rows.append(("Playwright", "OK"))
    except Exception as e:  # noqa: BLE001
        rows.append(("Playwright", f"실패 ({type(e).__name__})"))
    for n, s in rows:
        print(f"{n:<11} {s}")


def main():
    p = argparse.ArgumentParser(prog="aitools", description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="tool", required=True)

    sub.add_parser("check", help="모든 서비스 연결 점검").set_defaults(fn=check)

    f = sub.add_parser("firecrawl", help="웹 수집: scrape|search|crawl|map")
    f.add_argument("action", choices=["scrape", "search", "crawl", "map"])
    f.add_argument("target", help="URL 또는 검색어")
    f.add_argument("--formats", default="markdown")
    f.add_argument("--limit", type=int, default=5)
    f.add_argument("--scrape", action="store_true", help="search 결과 본문까지 수집")
    f.add_argument("--raw", action="store_true")
    f.set_defaults(fn=firecrawl)

    q = sub.add_parser("perplexity", help="조사: search(검색 결과) | ask(출처 달린 답변)")
    q.add_argument("action", choices=["search", "ask"])
    q.add_argument("text")
    q.add_argument("--limit", type=int, default=5)
    q.add_argument("--recency", choices=["hour", "day", "week", "month", "year"])
    q.add_argument("--effort", default="low",
                   choices=["fast", "low", "medium", "high", "xhigh", "ultra"])
    q.add_argument("--model", help="예: openai/gpt-6.2-sol (지정 시 effort 대신 사용)")
    q.add_argument("--instructions", help="시스템 지시문")
    q.add_argument("--raw", action="store_true")
    q.set_defaults(fn=perplexity)

    h = sub.add_parser("higgsfield", help="영상/이미지 생성: generate|status|wait|cancel")
    h.add_argument("action", choices=["generate", "status", "wait", "cancel"])
    h.add_argument("model", help="generate: 모델 경로(예: higgsfield-ai/soul/v2/standard), 그 외: request_id")
    h.add_argument("--prompt")
    h.add_argument("--args", help="JSON 문자열 또는 @파일.json")
    h.add_argument("--no-wait", action="store_true")
    h.set_defaults(fn=higgsfield)

    b = sub.add_parser("blotato", help="SNS 게시: me|accounts|subaccounts|media|post|status|raw")
    b.add_argument("action", choices=["me", "accounts", "subaccounts", "media", "post", "status", "raw"])
    b.add_argument("--account", help="accountId (status에서는 postSubmissionId)")
    b.add_argument("--platform", help="twitter, instagram, tiktok, youtube, linkedin, threads ...")
    b.add_argument("--text", default="")
    b.add_argument("--media", nargs="*", help="공개 접근 가능한 이미지/영상 URL")
    b.add_argument("--target", help="플랫폼별 추가 필드 JSON (예: TikTok privacyLevel)")
    b.add_argument("--at", help="예약 시각 ISO8601 (예: 2026-12-20T09:00:00+09:00)")
    b.add_argument("--next-slot", action="store_true", help="다음 빈 예약 슬롯에 게시")
    b.add_argument("--dry-run", action="store_true", help="보내지 않고 요청 본문만 출력")
    b.add_argument("--url", help="media: 업로드할 URL")
    b.add_argument("--method", default="GET")
    b.add_argument("--path", help="raw: /v2 뒤 경로")
    b.add_argument("--body", help="raw: JSON 본문")
    b.set_defaults(fn=blotato)

    w = sub.add_parser("browser", help="Playwright: screenshot|pdf|text|html")
    w.add_argument("action", choices=["screenshot", "pdf", "text", "html"])
    w.add_argument("url")
    w.add_argument("--out", help="저장 경로")
    w.add_argument("--full", action="store_true", help="전체 페이지 스크린샷")
    w.set_defaults(fn=browser)

    a = p.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
