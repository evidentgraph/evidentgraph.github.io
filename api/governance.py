"""Vercel function for the evidence assistant in the public demonstrations."""

from hashlib import sha256
import os
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit


GOVERNANCE_ROOT = Path(__file__).resolve().parents[1] / "evidence-graph" / "governance"
sys.path.insert(0, str(GOVERNANCE_ROOT))

from serve import (  # noqa: E402
    ASK_PATH, STATUS_PATH, GEMINI_REASONING_EFFORT_ENV, GovernanceAPIHandler, PROVIDER_PRESETS,
    active_provider, assistant_status, configured_providers, is_loopback,
    load_demo_scenarios, load_scenarios, merge_scenarios,
)
from web_budget import BudgetUnavailable, configuration_from_env, reserve_request  # noqa: E402


SCENARIO_BYTES, GOVERNANCE_CASES = load_scenarios(GOVERNANCE_ROOT / "scenarios.json")
DEMO_SCENARIO_BYTES, DEMO_CASES = load_demo_scenarios()
CASES = merge_scenarios(GOVERNANCE_CASES, DEMO_CASES)
SCENARIOS_SHA256 = sha256(SCENARIO_BYTES).hexdigest()
DEMO_SCENARIOS_SHA256 = sha256(DEMO_SCENARIO_BYTES).hexdigest()
AUTHORITY_PATTERN = re.compile(r"(?P<host>[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[::1\])(?::(?P<port>[0-9]{1,5}))?")
PRESET_KEYS = {name for _, key, model, _ in PROVIDER_PRESETS.values() for name in (key, model)} | {GEMINI_REASONING_EFFORT_ENV}
ROUTES = {STATUS_PATH: "status", ASK_PATH: "ask"}


def web_configuration(environment):
    if environment.get("EG_WEB_ASSISTANT") != "enabled":
        return {}, None, None
    budget = configuration_from_env(environment)
    if budget is None:
        return {}, None, None
    providers, _ = configured_providers({name: environment.get(name, "") for name in PRESET_KEYS})
    preference = environment.get("EG_AI_PROVIDER", "").strip().lower()
    return providers, active_provider(providers, preference), budget


def visitor_ip(headers, environment):
    if environment.get("VERCEL") != "1" or environment.get("VERCEL_ENV") not in {"production", "preview"}:
        return None
    values = headers.get_all("X-Vercel-Forwarded-For", [])
    return values[0] if len(values) == 1 else None


def operation_for(path):
    try:
        url = urlsplit(path)
    except ValueError:
        return None
    if url.scheme or url.netloc or url.fragment:
        return None
    operation = ROUTES.get(url.path)
    if operation and url.query in ("", f"operation={operation}"):
        return operation
    if url.path == "/api/governance" and url.query in ("operation=status", "operation=ask"):
        return url.query.removeprefix("operation=")
    return None


class handler(GovernanceAPIHandler):
    def reserve(self, budget):
        try:
            if reserve_request(budget, visitor_ip(self.headers, os.environ)):
                return True
        except BudgetUnavailable:
            self.reject(503, "budget_unavailable")
        else:
            self.reject(429, "usage_limit_reached")
        return False

    def trusted_origin(self, *, required=False):
        hosts = self.headers.get_all("Host", [])
        if len(hosts) != 1:
            return False
        authority = hosts[0].lower()
        host = AUTHORITY_PATTERN.fullmatch(authority)
        if not host or (host["port"] is not None and not 1 <= int(host["port"]) <= 65535):
            return False
        origins = self.headers.get_all("Origin", [])
        if not origins:
            return not required
        expected = {f"https://{authority}"}
        if os.environ.get("VERCEL_ENV") not in {"production", "preview"} and is_loopback(host["host"].strip("[]")):
            expected.add(f"http://{authority}")
        return len(origins) == 1 and origins[0] in expected

    def route(self):
        if not self.trusted_origin():
            self.reject(403, "forbidden_origin")
            return
        operation = operation_for(self.path)
        expected_method = {"status": "GET", "ask": "POST"}.get(operation)
        if expected_method is None:
            self.reject(404, "not_found")
        elif self.command != expected_method:
            self.reject(405, "method_not_allowed", allow=expected_method)
        elif operation == "ask" and not self.trusted_origin(required=True):
            self.reject(403, "forbidden_origin")
        else:
            providers, default_provider, budget = web_configuration(os.environ)
            if operation == "status":
                status = assistant_status(providers, default_provider, SCENARIOS_SHA256, DEMO_SCENARIOS_SHA256)
                self.send_json(200, status)
            elif not providers:
                self.reject(503, "assistant_unavailable")
            else:
                self.ask(CASES, providers, default_provider, reserve=lambda: self.reserve(budget))

    do_GET = do_HEAD = do_POST = do_OPTIONS = do_PUT = do_PATCH = do_DELETE = route
