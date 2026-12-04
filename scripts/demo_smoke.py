"""Non-destructive demo smoke test for a running LawAbidingAI deployment.

Checks the public surface a reviewer touches: health, sign-in, case access,
witnesses, testimonies and the presentation-filtered timeline.

Usage (from the repository root):

    uv run --project backend python scripts/demo_smoke.py
    python scripts/demo_smoke.py --base-url http://127.0.0.1:8000/api \
        --email operator@example.com --password operator123 \
        --case-title "Shop Forecourt"

Exit code 0 means every check passed. The script never writes data.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request

DEFAULT_BASE_URL = "http://127.0.0.1:8000/api"
DEFAULT_EMAIL = "operator@example.com"
DEFAULT_PASSWORD = "operator123"
TIMEOUT_SECONDS = 30


class SmokeError(RuntimeError):
    """Raised when a check cannot be completed."""


def api(
    base_url: str,
    path: str,
    *,
    token: str | None = None,
    method: str = "GET",
    body: dict | None = None,
) -> tuple[int, object]:
    url = f"{base_url.rstrip('/')}{path}"
    headers = {"Accept": "application/json"}
    data = None
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            payload = response.read()
            status = response.status
    except urllib.error.HTTPError as error:
        payload = error.read()
        status = error.code
    except urllib.error.URLError as error:
        raise SmokeError(
            f"Cannot reach {url}. Is the backend running? ({error.reason})"
        ) from error
    try:
        return status, json.loads(payload) if payload else None
    except json.JSONDecodeError as error:
        raise SmokeError(f"{url} returned a non-JSON response.") from error


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SmokeError(message)


def check(label: str, function) -> None:
    try:
        detail = function()
    except SmokeError as error:
        print(f"[FAIL] {label}: {error}")
        raise SystemExit(1) from error
    print(f"[PASS] {label}" + (f" - {detail}" if detail else ""))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--email", default=DEFAULT_EMAIL)
    parser.add_argument("--password", default=DEFAULT_PASSWORD)
    parser.add_argument("--case-title", default=None)
    args = parser.parse_args()

    base_url = args.base_url.rstrip("/")
    state: dict[str, object] = {}

    def health() -> str:
        status, payload = api(base_url, "/health")
        require(status == 200, f"expected 200, got {status}")
        require(isinstance(payload, dict), "unexpected health payload")
        require(payload.get("status") == "ok", "health is not ok")
        require(payload.get("database") == "ok", "database check is not ok")
        return f"{payload.get('service')} {payload.get('version')}"

    def sign_in() -> str:
        status, payload = api(
            base_url,
            "/auth/login",
            method="POST",
            body={"email": args.email, "password": args.password},
        )
        require(status == 200, f"expected 200, got {status}")
        require(isinstance(payload, dict), "unexpected login payload")
        token = payload.get("access_token")
        require(isinstance(token, str) and bool(token), "no access token returned")
        state["token"] = token
        state["user"] = payload.get("user")
        return args.email

    def cases() -> str:
        token = str(state["token"])
        status, payload = api(base_url, "/cases", token=token)
        require(status == 200, f"expected 200, got {status}")
        require(isinstance(payload, list) and payload, "no cases visible; run the demo seed")
        if args.case_title:
            match = next(
                (
                    item
                    for item in payload
                    if args.case_title.lower() in str(item.get("title", "")).lower()
                ),
                None,
            )
            require(match is not None, f"no case matching {args.case_title!r}")
            selected = match
        else:
            selected = payload[0]
        state["case"] = selected
        return f"{selected.get('title')} ({selected.get('testimony_count')} testimonies)"

    def case_surface() -> str:
        token = str(state["token"])
        case_id = str(state["case"]["id"])  # type: ignore[index]
        status, witnesses = api(base_url, f"/cases/{case_id}/witnesses", token=token)
        require(status == 200, f"witnesses returned {status}")
        require(isinstance(witnesses, list), "unexpected witness payload")
        status, testimonies = api(base_url, f"/cases/{case_id}/testimonies", token=token)
        require(status == 200, f"testimonies returned {status}")
        require(isinstance(testimonies, list), "unexpected testimony payload")
        state["testimony_count"] = len(testimonies)
        return f"{len(witnesses)} witnesses, {len(testimonies)} testimonies"

    def presentation_timeline() -> str:
        token = str(state["token"])
        case_id = str(state["case"]["id"])  # type: ignore[index]
        query = urllib.parse.urlencode(
            {"view": "combined", "include_proposed": "false", "presentation": "true"}
        )
        status, payload = api(
            base_url,
            f"/cases/{case_id}/timeline?{query}",
            token=token,
        )
        require(status == 200, f"expected 200, got {status}")
        require(isinstance(payload, dict), "unexpected timeline payload")
        require(payload.get("presentation") is True, "timeline did not report presentation mode")
        groups = payload.get("groups")
        require(isinstance(groups, list), "timeline groups missing")
        media = [
            asset
            for group in groups
            if isinstance(group, dict)
            for asset in group.get("media", [])
        ]
        for asset in media:
            require(
                asset.get("presentation_approved") is True,
                "an unapproved clip leaked into presentation mode",
            )
        version = payload.get("version")
        version_label = f"V{version['number']}" if isinstance(version, dict) else "not approved"
        return f"{len(groups)} approved events, {len(media)} cleared clips, {version_label}"

    print(f"LawAbidingAI demo smoke test -> {base_url}\n")
    check("Health", health)
    check("Sign in", sign_in)
    check("Case access", cases)
    check("Case surface", case_surface)
    check("Presentation timeline", presentation_timeline)

    user = state.get("user")
    role = user.get("role") if isinstance(user, dict) else None
    print(f"\nAll checks passed for {args.email} ({role or 'unknown role'}).")
    if state.get("testimony_count") == 0:
        print("Note: the selected case has no testimonies yet; continue with the demo path.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SmokeError as error:
        print(f"[FAIL] {error}")
        raise SystemExit(1) from error
