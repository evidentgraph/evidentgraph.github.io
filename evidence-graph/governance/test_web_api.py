from hashlib import sha256
from http.server import ThreadingHTTPServer
import json
import os
import unittest
from unittest.mock import patch

from api import governance as web
from serve import SELECTION_VERSION
from test_serve import listening, request


ORIGIN = "https://demo.example.test"
HOST = "demo.example.test"
QUESTION = {"case_id": "cpf", "question": " O CPF chegou ao modelo? "}
OPENAI_ENV = {
    "EG_WEB_ASSISTANT": "enabled",
    "BLOB_READ_WRITE_TOKEN": "vercel_blob_rw_teststore_blobsecretmarker",
    "BLOB_STORE_ID": "store_teststore",
    "OPENAI_API_KEY": "openai-test-secret-marker",
    "EG_OPENAI_MODEL": "gpt-5.4-mini-test",
    "VERCEL": "1",
    "VERCEL_ENV": "production",
}


def post(port, *, path="/api/governance?operation=ask", payload=QUESTION, headers=None):
    defaults = {"Host": HOST, "Origin": ORIGIN, "Content-Type": "application/json", "X-Vercel-Forwarded-For": "192.0.2.8"}
    return request(port, "POST", path, json.dumps(payload), {**defaults, **(headers or {})})


class GovernanceWebTests(unittest.TestCase):
    def test_status_on_the_immutable_catalog_requires_opt_in_budget_and_a_provider(self):
        disabled = (
            {"EG_WEB_ASSISTANT": "off"},
            {"BLOB_READ_WRITE_TOKEN": ""},
            {"EG_CHAT_DAILY_LIMIT": "-1"},
            {"OPENAI_API_KEY": "", "EG_AI_BASE_URL": "http://127.0.0.1:8080", "EG_AI_MODEL": "simulated"},
        )
        with listening(ThreadingHTTPServer(("127.0.0.1", 0), web.handler)) as port:
            for settings in disabled:
                with self.subTest(settings=tuple(settings)), patch.dict(os.environ, {**OPENAI_ENV, **settings}, clear=True):
                    status, headers, body = request(port, "GET", "/api/governance/status", headers={"Host": HOST})
                    self.assertEqual(status, 200)
                    self.assertEqual(headers["Cache-Control"], "no-store")
                    self.assertEqual(json.loads(body), {
                        "available": False,
                        "providers": [],
                        "selection_version": SELECTION_VERSION,
                        "scenarios_sha256": sha256((web.GOVERNANCE_ROOT / "scenarios.json").read_bytes()).hexdigest(),
                        "demo_scenarios_sha256": sha256((web.GOVERNANCE_ROOT / "demo-scenarios.json").read_bytes()).hexdigest(),
                    })
                    self.assertEqual(post(port)[0], 503)

    def test_paths_and_mismatched_origins_are_rejected_before_provider_access(self):
        with (patch.dict(os.environ, OPENAI_ENV, clear=True), patch("serve.ask_provider") as mocked,
              patch("api.governance.reserve_request") as reserve):
            with listening(ThreadingHTTPServer(("127.0.0.1", 0), web.handler)) as port:
                for path in ("/api/governance", "/api/governance?operation=ask&operation=status", "/api/governance/status?operation=ask"):
                    with self.subTest(path=path):
                        self.assertEqual(request(port, "GET", path, headers={"Host": HOST})[0], 404)
                self.assertEqual(request(port, "GET", "/api/governance/ask", headers={"Host": HOST})[0], 405)
                self.assertEqual(request(port, "POST", "/api/governance/status", headers={"Host": HOST})[0], 405)
                for headers in (
                    {"Origin": ""},
                    {"Origin": f"http://{HOST}"},
                    {"Origin": f"{ORIGIN}/"},
                    {"Origin": "https://other.example.test", "X-Forwarded-Host": "other.example.test"},
                    {"Host": f"{HOST}/path"},
                ):
                    with self.subTest(headers=headers):
                        self.assertEqual(post(port, headers=headers)[0], 403)
                self.assertEqual(post(port, payload={**QUESTION, "provider": "custom"})[0], 503)
                self.assertEqual(post(port, payload={**QUESTION, "model": "unapproved"})[0], 400)
                self.assertEqual(post(port, payload={**QUESTION, "case_id": "missing"})[0], 404)
                self.assertEqual(post(port, payload={**QUESTION, "question": "x" * 4200})[0], 413)
            mocked.assert_not_called()
            reserve.assert_not_called()

    def test_limit_or_storage_failure_stops_before_the_model(self):
        with (patch.dict(os.environ, OPENAI_ENV, clear=True), patch("serve.ask_provider") as mocked,
              patch("api.governance.reserve_request") as reserve):
            with listening(ThreadingHTTPServer(("127.0.0.1", 0), web.handler)) as port:
                reserve.return_value = False
                status, _, body = post(port)
                self.assertEqual((status, json.loads(body)), (429, {"error": "usage_limit_reached"}))
                reserve.side_effect = web.BudgetUnavailable()
                status, _, body = post(port)
                self.assertEqual((status, json.loads(body)), (503, {"error": "budget_unavailable"}))
            self.assertEqual(reserve.call_args.args[1], "192.0.2.8")
            mocked.assert_not_called()

    def test_web_forwards_only_validated_catalog_and_uses_separate_provider_credentials(self):
        environment = {**OPENAI_ENV, "GEMINI_API_KEY": "gemini-test-secret-marker", "EG_AI_PROVIDER": "gemini"}
        with (patch.dict(os.environ, environment, clear=True), patch("serve.build_opener") as opener,
              patch("api.governance.reserve_request", return_value=True) as reserve):
            response = opener.return_value.open.return_value.__enter__.return_value
            response.read.return_value = b'{"choices":[{"message":{"content":"{\\"evidence_ids\\":[1]}"}}]}'
            with listening(ThreadingHTTPServer(("127.0.0.1", 0), web.handler)) as port:
                result, headers, body = request(port, "GET", "/api/governance?operation=status", headers={"Host": HOST})
                self.assertEqual(result, 200)
                status = json.loads(body)
                self.assertTrue(status["available"])
                self.assertNotIn("access_required", status)
                self.assertEqual(status["default_provider"], "gemini")
                self.assertEqual({provider["id"] for provider in status["providers"]}, {"openai", "gemini"})
                self.assertNotIn(b"blobsecretmarker", body)
                self.assertNotIn(b"secret-marker", body)
                for provider, host, token_field, limit in (
                    ("gemini", "generativelanguage.googleapis.com", "max_tokens", 1024),
                    ("openai", "api.openai.com", "max_completion_tokens", 768),
                ):
                    with self.subTest(provider=provider):
                        selected = QUESTION if provider == "gemini" else {**QUESTION, "provider": provider}
                        result, headers, body = post(port, payload=selected, path="/api/governance/ask?operation=ask")
                        self.assertEqual(result, 200)
                        self.assertEqual(headers["Cache-Control"], "no-store")
                        self.assertEqual(json.loads(body)["provider"], provider)
                        self.assertEqual(json.loads(body)["evidence_ids"], [web.CASES["cpf"]["facts"][0]["id"]])
                        upstream = opener.return_value.open.call_args.args[0]
                        self.assertEqual(upstream.host, host)
                        self.assertEqual(upstream.get_header("Authorization"), f"Bearer {provider}-test-secret-marker")
                        self.assertIsNone(upstream.get_header("X-Vercel-Forwarded-For"))
                        self.assertNotIn(b"192.0.2.8", upstream.data)
                        data = json.loads(upstream.data)
                        self.assertEqual(data[token_field], limit)
                        self.assertNotIn("reasoning_effort", data)
                        self.assertEqual(data["response_format"]["type"], "json_schema")
                        context = json.loads(data["messages"][1]["content"])
                        self.assertEqual(context["scenario"], web.CASES["cpf"]["title"])
                        self.assertEqual(context["question"], QUESTION["question"].strip())
                        self.assertEqual(opener.return_value.open.call_args.kwargs["timeout"], 20)

                with patch.dict(os.environ, {"EG_GEMINI_REASONING_EFFORT": "medium"}):
                    result, _, body = request(port, "GET", "/api/governance/status", headers={"Host": HOST})
                    self.assertEqual(result, 200)
                    configured = {item["id"]: item for item in json.loads(body)["providers"]}
                    self.assertEqual(configured["gemini"]["reasoning_effort"], "medium")
                    self.assertNotIn("reasoning_effort", configured["openai"])

                    result, _, body = post(port)
                    self.assertEqual(result, 200)
                    self.assertEqual(json.loads(body)["reasoning_effort"], "medium")
                    upstream = json.loads(opener.return_value.open.call_args.args[0].data)
                    self.assertEqual(upstream["reasoning_effort"], "medium")
                    self.assertEqual(upstream["max_tokens"], 4096)
                    self.assertEqual(opener.return_value.open.call_args.kwargs["timeout"], 30)
            self.assertEqual(opener.return_value.open.call_count, 3)
            self.assertEqual(reserve.call_count, 3)

    def test_web_uses_the_selected_demo_context_and_reserves_the_shared_budget(self):
        with (patch.dict(os.environ, OPENAI_ENV, clear=True), patch("serve.build_opener") as opener,
              patch("api.governance.reserve_request") as reserve):
            response = opener.return_value.open.return_value.__enter__.return_value
            response.read.return_value = json.dumps({
                "choices": [{"message": {"content": json.dumps({"evidence_ids": [1]})}}],
            }).encode()
            stripe = {"case_id": "stripe-subscription-id", "question": "O que mudou no contrato?"}
            with listening(ThreadingHTTPServer(("127.0.0.1", 0), web.handler)) as port:
                reserve.return_value = False
                self.assertEqual(post(port, payload=stripe)[0], 429)
                opener.assert_not_called()
                reserve.return_value = True
                for payload in (stripe, {"case_id": "aurora-CHG-001", "question": "Qual é a mudança?"}):
                    with self.subTest(case=payload["case_id"]):
                        status, _, body = post(port, payload=payload)
                        self.assertEqual(status, 200)
                        case = web.CASES[payload["case_id"]]
                        self.assertEqual(json.loads(body)["evidence_ids"], [case["facts"][0]["id"]])
                        upstream = json.loads(opener.return_value.open.call_args.args[0].data)
                        context = json.loads(upstream["messages"][1]["content"])
                        self.assertEqual(context["scenario"], case["title"])
                        self.assertEqual([fact["detail"] for fact in context["facts"]],
                                         [fact["detail"] for fact in case["facts"]])
                        self.assertTrue(all("href" not in fact for fact in context["facts"]))
            self.assertEqual(reserve.call_count, 3)

    def test_plain_http_is_allowed_only_for_loopback_development(self):
        with (patch.dict(os.environ, {**OPENAI_ENV, "VERCEL_ENV": "development"}, clear=True),
              patch("api.governance.reserve_request", return_value=False) as reserve):
            with listening(ThreadingHTTPServer(("127.0.0.1", 0), web.handler)) as port:
                host = f"localhost:{port}"
                headers = {"Host": host, "Origin": f"http://{host}"}
                self.assertEqual(post(port, headers=headers)[0], 429)
                self.assertIsNone(reserve.call_args.args[1])
                with patch.dict(os.environ, {"VERCEL_ENV": "preview"}):
                    self.assertEqual(post(port, headers=headers)[0], 403)
