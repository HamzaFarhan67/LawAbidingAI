#!/usr/bin/env python3
"""Inspect an OpenRouter API key: spend/budget limits and the models it can use.

Uses only the Python standard library, so it runs without installing anything:

    python scripts/openrouter_usage.py
    python scripts/openrouter_usage.py --json
    python scripts/openrouter_usage.py --search claude --limit 50
    python scripts/openrouter_usage.py --models-only

The key is read from OPENROUTER_API_KEY in the repository `.env` (or the
process environment, or `--key`). Never commit the key.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

API_BASE = "https://openrouter.ai/api/v1"
REPO_ROOT = Path(__file__).resolve().parent.parent


def parse_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[len("export ") :]
        key, _, value = line.partition("=")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        values[key.strip()] = value
    return values


def resolve_api_key(args: argparse.Namespace) -> str:
    if args.key:
        return args.key.strip()
    env_file = Path(args.env_file).resolve() if args.env_file else REPO_ROOT / ".env"
    dotenv = parse_dotenv(env_file)
    for name in ("OPENROUTER_API_KEY", "LLM_API_KEY"):
        value = os.environ.get(name) or dotenv.get(name, "")
        if value:
            return value.strip()
    raise SystemExit(
        f"No OpenRouter API key found. Add OPENROUTER_API_KEY to {env_file} "
        "or pass --key, then re-run."
    )


def api_get(path: str, api_key: str) -> Any:
    request = urllib.request.Request(
        f"{API_BASE}{path}",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace").strip()
        if exc.code == 401:
            raise SystemExit("OpenRouter rejected the key (401 Unauthorized).") from exc
        raise SystemExit(f"OpenRouter request to {path} failed ({exc.code}): {detail}") from exc
    except urllib.error.URLError as exc:
        raise SystemExit(f"Could not reach OpenRouter: {exc.reason}") from exc


def money(value: Any) -> str:
    if value is None:
        return "unlimited"
    try:
        return f"${float(value):,.4f}"
    except (TypeError, ValueError):
        return str(value)


def fetch_models(api_key: str) -> tuple[list[dict[str, Any]], str]:
    try:
        payload = api_get("/models/user?output_modalities=all", api_key)
        source = "/models/user (filtered to this key)"
    except SystemExit:
        payload = api_get("/models?output_modalities=all", api_key)
        source = "/models (public catalog; /models/user unavailable)"
    data = payload.get("data", payload) if isinstance(payload, dict) else payload
    models = [model for model in data if isinstance(model, dict)]
    models.sort(key=lambda model: str(model.get("id", "")).lower())
    return models, source


def fetch_credits(api_key: str, key_data: dict[str, Any]) -> dict[str, Any] | None:
    if not (key_data.get("is_management_key") or key_data.get("is_provisioning_key")):
        return None
    try:
        payload = api_get("/credits", api_key)
    except SystemExit:
        return None
    return payload.get("data", payload) if isinstance(payload, dict) else None


def print_budget(key_data: dict[str, Any]) -> None:
    label = key_data.get("label", "unknown")
    print(f"OpenRouter key: {label}")
    print(f"Free tier: {'yes' if key_data.get('is_free_tier') else 'no'}")
    if key_data.get("limit") is not None:
        reset = key_data.get("limit_reset") or "never"
        print(
            f"Key limit: {money(key_data.get('limit'))} "
            f"(resets {reset}), remaining {money(key_data.get('limit_remaining'))}"
        )
    else:
        print("Key limit: none (spends against account balance)")

    budgets = key_data.get("budgets") or []
    if budgets:
        print("Budgets:")
        for budget in budgets:
            print(
                f"  - {budget.get('scope')}: limit {money(budget.get('limit_usd'))}, "
                f"spent {money(budget.get('spend_usd'))}, "
                f"remaining {money(budget.get('remaining_usd'))}"
                + (
                    f" (resets {budget.get('resets_at')})"
                    if budget.get("resets_at")
                    else " (never resets)"
                )
            )
    effective = key_data.get("effective_budget")
    if effective:
        print(
            f"Effective budget: {effective.get('scope')} -> "
            f"{money(effective.get('remaining_usd'))} remaining"
            + (f" (resets {effective.get('resets_at')})" if effective.get("resets_at") else "")
        )

    print(
        "Usage: "
        f"all time {money(key_data.get('usage'))} | "
        f"today {money(key_data.get('usage_daily'))} | "
        f"week {money(key_data.get('usage_weekly'))} | "
        f"month {money(key_data.get('usage_monthly'))}"
    )
    free_requests = key_data.get("free_model_daily_requests")
    if free_requests:
        print(
            "Free-model requests today: "
            f"{free_requests.get('used')} / {free_requests.get('limit')} "
            f"({free_requests.get('remaining')} left)"
        )


def print_models(models: list[dict[str, Any]], source: str, limit: int | None) -> None:
    shown = models if limit is None or limit <= 0 else models[:limit]
    print(f"\nAllowed models: {len(models)} (source: {source})")
    for model in shown:
        pricing = model.get("pricing") or {}
        prompt = pricing.get("prompt")
        price = "free" if str(prompt) == "0" else f"${prompt}/tok" if prompt is not None else "?"
        print(f"  {model.get('id', '?')} — {model.get('name', '')} [{price}]")
    if len(shown) < len(models):
        print(f"  ... {len(models) - len(shown)} more (use --limit 0 to show all)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--key", help="API key (defaults to OPENROUTER_API_KEY from .env)")
    parser.add_argument("--env-file", help="Path to a .env file (default: repository root .env)")
    parser.add_argument("--json", action="store_true", help="Print raw JSON instead of a summary")
    parser.add_argument("--models-only", action="store_true", help="Only list the allowed models")
    parser.add_argument("--search", help="Only show models whose id/name contains this text")
    parser.add_argument(
        "--limit", type=int, default=0, help="Max models to display (0 = all, default 0)"
    )
    args = parser.parse_args()

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    api_key = resolve_api_key(args)

    key_payload = api_get("/key", api_key)
    key_data = key_payload.get("data", key_payload) if isinstance(key_payload, dict) else {}
    #models, source = fetch_models(api_key)
    credits = fetch_credits(api_key, key_data)

    if args.search:
        needle = args.search.lower()
        models = [
            model
            for model in models
            if needle in str(model.get("id", "")).lower()
            or needle in str(model.get("name", "")).lower()
        ]

    if args.json:
        json.dump(
            {"key": key_data, "credits": credits, "models": models, "models_source": source},
            sys.stdout,
            indent=2,
        )
        print()
        return

    if not args.models_only:
        print_budget(key_data)
        if credits:
            print(
                "Account credits: "
                f"{money(credits.get('total_credits'))} purchased, "
                f"{money(credits.get('total_usage'))} used"
            )

    #print_models(models, source, args.limit)


if __name__ == "__main__":
    main()
