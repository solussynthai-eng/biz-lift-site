#!/usr/bin/env python3
"""Plain-English weekly security check for Biz Lift.

Runs from GitHub Actions every Monday. It only makes safe read checks and a few
failed login attempts with a random email. It never needs a password or secret.
It exits 1 if a check fails, so GitHub sends a failure notice.
"""
from __future__ import annotations

import json
import os
import secrets
import sys
import time
import urllib.error
import urllib.request

SITE = "https://bizliftaisolutions.ie"
APP = SITE + "/app/"
API = "https://api.bizliftaisolutions.ie"
ORIGIN = "https://bizliftaisolutions.ie"
UA = "BizLiftSecurityCheck/1.0"
results: list[tuple[bool, str]] = []


def add(ok: bool, text: str) -> None:
    results.append((bool(ok), text))


def req(url: str, method: str = "GET", body: dict | None = None, headers: dict | None = None, timeout: int = 25, follow: bool = True):
    h = {"User-Agent": UA, "Accept": "application/json,text/html;q=0.9,*/*;q=0.8"}
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        h["Content-Type"] = "application/json"
    if headers:
        h.update(headers)
    r = urllib.request.Request(url, data=data, headers=h, method=method)
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect())
    try:
        with opener.open(r, timeout=timeout) as resp:
            raw = resp.read(200000).decode("utf-8", "replace")
            return resp.status, raw, {k.lower(): v for k, v in resp.headers.items()}
    except urllib.error.HTTPError as e:
        raw = e.read(200000).decode("utf-8", "replace")
        return e.code, raw, {k.lower(): v for k, v in e.headers.items()}
    except Exception as e:
        return 0, str(e), {}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def has_header(headers: dict, name: str, needle: str = "") -> bool:
    val = headers.get(name.lower(), "")
    return bool(val) and (needle.lower() in val.lower() if needle else True)


def no_leak(text: str) -> bool:
    low = text.lower()
    bad = ["traceback", "sqlite", "syntax error", "stack trace", "cfut_", "admin_token", "stripe_secret", "password_hash", "password_salt"]
    return not any(b in low for b in bad)


def main() -> int:
    # 1. HTTP must redirect to HTTPS.
    st, _, hd = req("http://bizliftaisolutions.ie/app/index.html", follow=False)
    loc = hd.get("location", "")
    add(st in (301, 302, 307, 308) and loc.startswith("https://"), "The public site sends http links to safe https.")

    # 2. Public pages load, and have a content security policy and no-referrer meta.
    for page in ("index.html", "offers.html", "signin.html", "signup.html", "account.html", "your-data.html"):
        st, body, _ = req(APP + page)
        ok = st == 200 and "content-security-policy" in body.lower() and 'name="referrer"' in body.lower()
        add(ok, f"The page {page} loads and carries the browser safety rules.")

    # 3. Old public tool files must be gone.
    st, _, _ = req(APP + "tools/website-agent/index.html")
    add(st == 404, "Old public tool files are not on the website.")

    # 4. Tool pages need a signed-in customer.
    st, body, hd = req(API + "/tools/website-agent/index.html")
    add(st == 401 and "sign in" in body.lower() and no_leak(body), "A tool page blocks a visitor who is not signed in.")
    add(has_header(hd, "content-security-policy", "frame-ancestors") and has_header(hd, "x-frame-options"),
        "Tool pages block other sites from framing them.")

    # 5. API security headers.
    st, body, hd = req(API + "/api/health")
    add(st == 200, "The account service health check answers.")
    add(has_header(hd, "strict-transport-security", "max-age="), "The account service sends the HTTPS-only header (HSTS).")
    add(has_header(hd, "x-content-type-options", "nosniff"), "The account service stops browser type sniffing.")
    add(has_header(hd, "x-frame-options", "deny") and has_header(hd, "content-security-policy", "frame-ancestors"),
        "The account service blocks framing.")
    add(has_header(hd, "referrer-policy", "no-referrer"), "The account service sends no referrer details.")
    add(has_header(hd, "permissions-policy", "camera=()"), "The account service switches off camera and microphone use.")
    add(no_leak(body), "The health response has no hidden system details.")

    # 6. Private routes need sign in.
    st, body, _ = req(API + "/api/me")
    add(st == 401 and no_leak(body), "The account details route needs sign in.")
    st, body, _ = req(API + "/api/work")
    add(st == 401 and no_leak(body), "The saved work route needs sign in.")
    st, body, _ = req(API + "/api/work/note", method="PUT", body={"value": {"text": "probe"}}, headers={"Origin": ORIGIN})
    add(st == 401 and no_leak(body), "Saving work without sign in is refused.")

    # 7. Old and wrong owner paths are not open.
    st, body, _ = req(API + "/api/admin/buyers")
    add(st == 404 and no_leak(body), "The old owner path is closed.")
    st, body, _ = req(API + "/api/owner/wrongpath" + "0" * 20 + "/buyers")
    add(st == 404 and no_leak(body), "A guessed owner path is closed.")
    st, body, _ = req(API + "/api/owner/" + "0" * 24 + "/customers")
    add(st == 404 and no_leak(body), "A guessed owner customers path is closed.")

    # 8. Cross-site origin is not allowed and is refused on sign in.
    st, body, hd = req(API + "/api/me", headers={"Origin": "https://evil.example"})
    add("access-control-allow-origin" not in hd, "Another website cannot read account answers.")
    st, body, _ = req(API + "/api/auth/signin", method="POST",
                      body={"email": "probe@example.com", "password": "WrongPass123"},
                      headers={"Origin": "https://evil.example"})
    add(st == 403 and no_leak(body), "Sign in from another website is refused.")
    st, body, _ = req(API + "/api/auth/signin", method="POST",
                      body={"email": "probe@example.com", "password": "WrongPass123"})
    add(st == 403 and no_leak(body), "Sign in without a same-site browser origin is refused.")

    # 9. Unlisted email cannot set a password.
    rand = secrets.token_hex(6)
    st, body, _ = req(API + "/api/auth/claim", method="POST",
                      body={"email": f"security-check-{rand}@example.com", "name": "Check", "password": "StrongPass123"},
                      headers={"Origin": ORIGIN})
    add(st in (403, 429) and no_leak(body), "An email that did not pay cannot set a password.")

    # 10. Brute force lockout: six bad tries for one random email must give 429.
    email = f"lock-" + rand + "@example.com"
    got429 = False
    for i in range(6):
        st, body, _ = req(API + "/api/auth/signin", method="POST",
                          body={"email": email, "password": "WrongPass123"},
                          headers={"Origin": ORIGIN})
        if st == 429:
            got429 = True
            break
    add(got429, "Repeated bad sign-in tries are locked out.")

    # 11. Payment confirm has no leak and does not act without the Stripe key.
    st, body, _ = req(API + "/api/checkout/confirm", method="POST", body={"session_id": "cs_test_probe"},
                      headers={"Origin": ORIGIN})
    add(st in (400, 402, 422, 502, 503) and no_leak(body), "Payment confirm does not leak details and is not switched on without the Stripe key.")

    # Report in plain English.
    failed = [t for ok, t in results if not ok]
    lines = []
    lines.append("Biz Lift weekly security check")
    lines.append("Date: " + time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()))
    lines.append("")
    lines.append(f"Checks passed: {len(results) - len(failed)} of {len(results)}")
    lines.append("")
    for ok, text in results:
        lines.append(("PASS - " if ok else "FAIL - ") + text)
    lines.append("")
    if failed:
        lines.append("What this means: at least one safety check failed. Ask Buffy or Gerard to look at the failed line and fix it.")
    else:
        lines.append("What this means: all the main safety checks passed this week. No action is needed.")
    report = "\n".join(lines)
    print(report)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write("## Biz Lift weekly security check\n\n```\n" + report + "\n```\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
