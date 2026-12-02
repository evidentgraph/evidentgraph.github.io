from contextlib import contextmanager
from getpass import GetPassWarning
from hashlib import sha256
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from socket import socket
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch
import warnings

from serve import (
    ABSTENTION, AISettings, ASK_PATH, DEMO_SCENARIOS_PATH, GovernanceServer, SCENARIOS_PATH, STATUS_PATH,
    configured_providers, read_terminal_keys,
)


@contextmanager
def listening(server):
    with server:
        worker = Thread(target=server.serve_forever, args=(0.02,), daemon=True)
        worker.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            worker.join()


def request(port, method, path, body=None, headers=None):
    connection = HTTPConnection("127.0.0.1", port, timeout=3)
    try:
        connection.request(method, path, body=body, headers=headers or {})
        response = connection.getresponse()
        return response.status, dict(response.getheaders()), response.read()
    finally:
        connection.close()


def ask(port, question="O CPF chegou ao modelo?", case="cpf", headers=None, provider=None):
    payload = {"case_id": case, "question": question}
    if provider is not None:
        payload["provider"] = provider
    body = json.dumps(payload)
    request_headers = {"Origin": f"http://127.0.0.1:{port}", "Content-Type": "application/json"}
    return request(port, "POST", ASK_PATH, body, {**request_headers, **(headers or {})})


class ProviderStub(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.calls.append((self.path, self.headers.get("Authorization"), body))
        if self.server.behavior == "redirect":
            self.send_response(307)
            self.send_header("Location", "/redirect-target")
        elif self.server.behavior == "error":
            self.send_response(429)
        else:
            self.send_response(200)
        self.end_headers()
        if self.server.behavior == "answer":
            self.wfile.write(json.dumps({"choices": [{"message": {"content": self.server.content}}]}).encode())
        else:
            self.wfile.write(b"provider-only details")


class GovernanceServerTests(unittest.TestCase):
    def test_pages_and_synthetic_fixture_are_available_but_repository_files_are_private(self):
        with listening(GovernanceServer(0)) as port:
            for path, content_type in (
                ("/", "text/html; charset=utf-8"),
                ("/evidence-graph/", "text/html; charset=utf-8"),
                ("/evidence-graph/preview-m2/", "text/html; charset=utf-8"),
                ("/evidence-graph/caso-stripe/", "text/html; charset=utf-8"),
                ("/evidence-graph/caso-stripe/demo/replay_consumer.py", "text/plain; charset=utf-8"),
                ("/evidence-graph/brand/brand.css?v=10", "text/css; charset=utf-8"),
                (SCENARIOS_PATH, "application/json"),
            ):
                with self.subTest(path=path):
                    status, headers, body = request(port, "GET", path)
                    self.assertEqual(status, 200)
                    self.assertEqual(headers["Content-Type"], content_type)
                    self.assertGreater(len(body), 0)
            status, headers, _ = request(port, "GET", "/evidence-graph/preview-m2?eg_view=governance")
            self.assertEqual(status, 308)
            self.assertEqual(headers["Location"], "/evidence-graph/preview-m2/?eg_view=governance")
            for path in ("/.git/config", "/.env", "/evidence-graph/governance/serve.py", "/docs/decisoes.md"):
                with self.subTest(path=path):
                    self.assertEqual(request(port, "GET", path)[0], 404)

    def test_offline_status_and_unknown_scenario(self):
        expected_digest = sha256(Path(__file__).with_name("scenarios.json").read_bytes()).hexdigest()
        with listening(GovernanceServer(0)) as port:
            status, headers, body = request(port, "GET", STATUS_PATH)
            self.assertEqual(status, 200)
            self.assertEqual(headers["Cache-Control"], "no-store")
            self.assertEqual(json.loads(body), {
                "available": False,
                "providers": [],
                "selection_version": "eg-evidence-selection-v2",
                "scenarios_sha256": expected_digest,
                "demo_scenarios_sha256": sha256(Path(__file__).with_name("demo-scenarios.json").read_bytes()).hexdigest(),
            })
            status, _, body = ask(port)
            self.assertEqual(status, 503)
            self.assertEqual(json.loads(body), {"error": "assistant_unavailable"})
            self.assertEqual(ask(port, case="stripe-subscription-id")[0], 503)
            self.assertEqual(ask(port, case="aurora-CHG-001")[0], 503)
            status, _, body = ask(port, case="missing")
            self.assertEqual(status, 404)
            self.assertEqual(json.loads(body), {"error": "unknown_case"})

    def test_browser_and_assistant_use_the_catalog_loaded_at_startup(self):
        with TemporaryDirectory() as directory:
            active = Path(directory) / "catalog.json"
            fixture = json.loads(Path(__file__).with_name("scenarios.json").read_bytes())
            fixture["cases"] = fixture["cases"][:1]
            original = json.dumps(fixture).encode()
            active.write_bytes(original)
            with listening(GovernanceServer(0, scenarios_file=active)) as port:
                active.write_text('{"schema_version":"evidentgraph-governance-1","cases":[]}', encoding="utf-8")
                status, headers, body = request(port, "GET", SCENARIOS_PATH)
                self.assertEqual(status, 200)
                self.assertEqual(body, original)
                self.assertEqual(headers["Cache-Control"], "no-store")
                self.assertEqual(request(port, "HEAD", SCENARIOS_PATH)[2], b"")
                assistant_status = json.loads(request(port, "GET", STATUS_PATH)[2])
                self.assertEqual(assistant_status["scenarios_sha256"], sha256(original).hexdigest())
                status, headers, body = request(port, "GET", DEMO_SCENARIOS_PATH)
                self.assertEqual((status, headers["Cache-Control"]), (200, "no-store"))
                self.assertEqual(assistant_status["demo_scenarios_sha256"], sha256(body).hexdigest())
                self.assertEqual(request(port, "HEAD", DEMO_SCENARIOS_PATH)[2], b"")
                self.assertEqual(ask(port, case="cpf")[0], 503)
                self.assertEqual(ask(port, case="modelo")[0], 404)

    def test_filters_methods_origins_hosts_and_payloads_before_any_provider_call(self):
        with listening(GovernanceServer(0)) as port:
            self.assertEqual(request(port, "OPTIONS", ASK_PATH)[0], 405)
            self.assertEqual(request(port, "GET", ASK_PATH)[0], 405)
            self.assertEqual(request(port, "GET", STATUS_PATH, headers={"Host": "untrusted.test"})[0], 403)
            self.assertEqual(request(port, "POST", ASK_PATH, "{}")[0], 403)
            status, headers, _ = ask(port, headers={"Origin": "http://untrusted.test"})
            self.assertEqual(status, 403)
            self.assertNotIn("Access-Control-Allow-Origin", headers)
            self.assertEqual(ask(port, headers={"Content-Type": "text/plain"})[0], 415)
            self.assertEqual(ask(port, question=" ")[0], 400)
            self.assertEqual(ask(port, question="a" * 501)[0], 400)
            self.assertEqual(ask(port, question="a" * 5000)[0], 413)
            self.assertEqual(ask(port, provider="unrecognized")[0], 400)
            self.assertEqual(ask(port, provider=[])[0], 400)

    def test_provider_sees_only_question_and_selected_scenario_and_cites_in_order(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), ProviderStub) as provider:
            provider.calls = []
            provider.behavior = "answer"
            provider.content = '```json\n{"evidence_ids":[6,"2"]}\n```'
            with listening(provider) as provider_port:
                settings = self.provider_settings(provider_port, key="mock-key")
                with listening(GovernanceServer(0, settings)) as port:
                    status, _, body = request(port, "GET", STATUS_PATH)
                    self.assertEqual(status, 200)
                    configured = json.loads(body)
                    self.assertTrue(configured["available"])
                    self.assertEqual(configured["model"], "local-test")
                    self.assertEqual(configured["default_provider"], "custom")
                    status, _, body = ask(port)
                    self.assertEqual(status, 200)
                    answer = json.loads(body)
                    self.assertEqual(answer["model"], "local-test")
                    self.assertEqual(answer["provider"], "custom")
                    self.assertEqual(answer["selection_version"], "eg-evidence-selection-v2")
                    self.assertEqual(answer["evidence_ids"], ["send", "policy-effective"])
                    lines = answer["message"].splitlines()
                    self.assertIn("UNKNOWN", lines[0])
                    self.assertIn("identity-comercial-agent", lines[1])
                    self.assertNotIn("mock-key", answer["message"])
        [(path, auth, payload)] = provider.calls
        self.assertEqual(path, "/v1/chat/completions")
        self.assertEqual(auth, "Bearer mock-key")
        self.assertNotIn("response_format", payload)
        self.assertNotIn("max_completion_tokens", payload)
        context = json.loads(payload["messages"][1]["content"])
        self.assertEqual(set(context), {"scenario", "question", "facts"})
        self.assertEqual(context["question"], "O CPF chegou ao modelo?")
        self.assertEqual([fact["id"] for fact in context["facts"]], [1, 2, 3, 4, 5, 6])

    def test_sends_only_supported_fact_context_and_no_prompt_history(self):
        fact_context = {
            "attribute": "ocorrência do recebimento",
            "subjects": ["report-b"],
            "source": ["observation"],
            "coverage": "recorded",
        }
        case = {
            "title": "Relatório sintético",
            "history": "private scenario history",
            "facts": [
                {
                    "id": "received", "label": "Recebimento", "detail": "O sistema recebeu o relatório.",
                    "context": {**fact_context, "history": "private fact history"},
                },
                {"id": "queued", "label": "Agendamento", "detail": "A publicação foi agendada."},
            ],
        }
        with ThreadingHTTPServer(("127.0.0.1", 0), ProviderStub) as provider:
            provider.calls = []
            provider.behavior = "answer"
            provider.content = '{"evidence_ids":[1]}'
            with listening(provider) as provider_port:
                server = GovernanceServer(0, self.provider_settings(provider_port))
                server.cases["fixture"] = case
                with listening(server) as port:
                    first = ask(port, case="fixture", question="Primeira pergunta")
                    self.assertEqual(first[0], 200)
                    status, _, body = ask(port, case="fixture", question="O sistema recebeu o relatório?")
                    self.assertEqual(status, 200)
                    answer = json.loads(body)
                    self.assertEqual(answer["evidence_ids"], ["received"])
                    self.assertEqual(answer["message"], "Recebimento — O sistema recebeu o relatório.")

        messages = provider.calls[-1][2]["messages"]
        self.assertEqual([entry["role"] for entry in messages], ["system", "user"])
        self.assertIn("exact event, attribute, and entity", messages[0]["content"])
        self.assertIn("UNKNOWN at another stage is irrelevant", messages[0]["content"])
        self.assertNotIn("Primeira pergunta", messages[1]["content"])
        self.assertEqual(json.loads(messages[1]["content"]), {
            "scenario": "Relatório sintético",
            "question": "O sistema recebeu o relatório?",
            "facts": [
                {"id": 1, "label": "Recebimento", "detail": "O sistema recebeu o relatório.", "context": fact_context},
                {"id": 2, "label": "Agendamento", "detail": "A publicação foi agendada."},
            ],
        })

    def test_abstention_and_invalid_ids_are_distinguished(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), ProviderStub) as provider:
            provider.behavior = "answer"
            provider.calls = []
            with listening(provider) as provider_port:
                with listening(GovernanceServer(0, self.provider_settings(provider_port))) as port:
                    provider.content = '{"evidence_ids":[]}'
                    status, _, body = ask(port)
                    self.assertEqual(status, 200)
                    answer = json.loads(body)
                    self.assertEqual(answer["message"], ABSTENTION)
                    self.assertEqual(answer["evidence_ids"], [])
                    self.assertEqual(answer["selection_version"], "eg-evidence-selection-v2")
                    for content in (
                        '{"evidence_ids":["not-in-the-fixture"]}',
                        '{"evidence_ids":[7]}',
                        '{"evidence_ids":[true]}',
                        '{"evidence_ids":[6,"6"]}',
                        '{"evidence_ids":[6],"message":"invented content"}',
                        '{"evidence_ids":[6],"evidence_ids":[]}',
                        "Not JSON",
                    ):
                        with self.subTest(content=content):
                            provider.content = content
                            status, _, body = ask(port)
                            self.assertEqual(status, 502)
                            self.assertEqual(json.loads(body), {"error": "invalid_provider_response"})

    def test_provider_http_errors_and_redirects_are_not_forwarded(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), ProviderStub) as provider:
            provider.calls = []
            with listening(provider) as provider_port:
                with listening(GovernanceServer(0, self.provider_settings(provider_port))) as port:
                    for behavior, expected_status, code in (
                        ("redirect", 502, "provider_error"),
                        ("error", 429, "provider_rate_limited"),
                    ):
                        with self.subTest(behavior=behavior):
                            provider.behavior = behavior
                            status, _, body = ask(port)
                            self.assertEqual(status, expected_status)
                            self.assertEqual(json.loads(body), {"error": code})
        self.assertEqual([call[0] for call in provider.calls], ["/v1/chat/completions"] * 2)

    def test_connection_failure_is_not_reported_as_rate_limiting(self):
        with socket() as endpoint:
            endpoint.bind(("127.0.0.1", 0))
            settings = self.provider_settings(endpoint.getsockname()[1])
            with listening(GovernanceServer(0, settings)) as port:
                status, _, body = ask(port)
                self.assertEqual(status, 502)
                self.assertEqual(json.loads(body), {"error": "provider_error"})

    def test_provider_configuration_requires_https_and_a_key_outside_loopback(self):
        self.assertIsNone(AISettings.from_environment({}))
        settings = AISettings.from_environment({
            "EG_AI_BASE_URL": "https://ai.example.test/v1/",
            "EG_AI_MODEL": "example",
            "EG_AI_API_KEY": "mock-key",
        })
        self.assertEqual(settings.endpoint, "https://ai.example.test/v1/chat/completions")
        self.assertNotIn("mock-key", repr(settings))
        for url in (
            "http://ai.example.test/v1", "https://ai.example.test/v1", "http://127.0.0.1.example.test/v1",
            "http://a:b@127.0.0.1/v1", "http://127.0.0.1/v1?secret=value",
        ):
            with self.subTest(url=url), self.assertRaises(ValueError):
                AISettings.from_environment({"EG_AI_BASE_URL": url, "EG_AI_MODEL": "local-test"})

    def test_provider_presets_and_model_overrides_are_independent(self):
        providers, invalid = configured_providers({
            "GEMINI_API_KEY": "gemini-mock",
            "OPENAI_API_KEY": "openai-mock",
            "EG_OPENAI_MODEL": "override-model",
            "EG_AI_BASE_URL": "http://example.test/v1",
            "EG_AI_MODEL": "invalid-custom",
            "EG_AI_API_KEY": "custom-mock",
        })
        self.assertEqual(invalid, ["custom"])
        self.assertEqual(providers["gemini"], AISettings(
            "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-3.8-flash", "gemini-mock",
        ))
        self.assertEqual(providers["openai"], AISettings(
            "https://api.openai.com/v1/chat/completions", "override-model", "openai-mock",
        ))

    def test_unsupported_gemini_reasoning_keeps_openai_available(self):
        providers, invalid = configured_providers({
            "GEMINI_API_KEY": "gemini-mock", "OPENAI_API_KEY": "openai-mock",
            "EG_GEMINI_REASONING_EFFORT": "invalid",
        })
        self.assertEqual(invalid, ["gemini"])
        self.assertEqual(set(providers), {"openai"})

    def test_provider_selection_isolates_requests_and_credentials_without_fallback(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), ProviderStub) as provider:
            provider.calls = []
            provider.behavior = "answer"
            provider.content = '{"evidence_ids":[6]}'
            with listening(provider) as provider_port:
                base = f"http://127.0.0.1:{provider_port}"
                presets = {
                    "openai": AISettings(f"{base}/openai/chat/completions", "openai-mock", "openai-key"),
                    "gemini": AISettings(f"{base}/gemini/chat/completions", "gemini-mock", "gemini-key"),
                }
                with listening(GovernanceServer(0, providers=presets)) as port:
                    _, _, body = request(port, "GET", STATUS_PATH)
                    self.assertNotIn(b"gemini-key", body)
                    self.assertNotIn(b"openai-key", body)
                    status = json.loads(body)
                    self.assertEqual(status["default_provider"], "gemini")
                    self.assertEqual(status["model"], "gemini-mock")
                    self.assertEqual(status["providers"], [
                        {"id": "gemini", "label": "Gemini", "model": "gemini-mock"},
                        {"id": "openai", "label": "OpenAI", "model": "openai-mock"},
                    ])
                    self.assertEqual(json.loads(ask(port)[2])["provider"], "gemini")
                    self.assertEqual(json.loads(ask(port, provider="openai")[2])["provider"], "openai")
                    self.assertEqual(json.loads(ask(port, provider="custom")[2]), {"error": "provider_unavailable"})
                    provider.behavior = "error"
                    status, _, body = ask(port, provider="openai")
                    self.assertEqual(status, 429)
                    self.assertEqual(json.loads(body), {"error": "provider_rate_limited"})
        self.assertEqual([(path, auth) for path, auth, _ in provider.calls], [
            ("/gemini/chat/completions", "Bearer gemini-key"),
            ("/openai/chat/completions", "Bearer openai-key"),
            ("/openai/chat/completions", "Bearer openai-key"),
        ])
        self.assertNotIn("max_completion_tokens", provider.calls[0][2])
        self.assertEqual(provider.calls[1][2]["max_completion_tokens"], 768)
        for _, _, payload in provider.calls:
            response_format = payload["response_format"]
            self.assertEqual(response_format["type"], "json_schema")
            properties = response_format["json_schema"]["schema"]["properties"]
            self.assertEqual(properties["evidence_ids"]["items"], {"type": "integer"})

    def test_explicit_default_is_respected_and_unavailable_default_does_not_fall_back(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), ProviderStub) as provider:
            provider.calls = []
            provider.behavior = "answer"
            provider.content = '{"evidence_ids":[]}'
            with listening(provider) as provider_port:
                presets = {
                    "openai": self.provider_settings(provider_port, key="openai-key"),
                    "gemini": self.provider_settings(provider_port, key="gemini-key"),
                }
                with listening(GovernanceServer(0, providers=presets, default_provider="openai")) as port:
                    self.assertEqual(json.loads(ask(port)[2])["provider"], "openai")
                with listening(GovernanceServer(0, providers=presets, default_provider="custom")) as port:
                    _, _, body = request(port, "GET", STATUS_PATH)
                    status = json.loads(body)
                    self.assertTrue(status["available"])
                    self.assertNotIn("default_provider", status)
                    self.assertNotIn("model", status)
                    self.assertEqual(ask(port)[0], 503)
        self.assertEqual([auth for _, auth, _ in provider.calls], ["Bearer openai-key"])

    def test_prompted_keys_replace_values_only_in_process_settings(self):
        env = {"GEMINI_API_KEY": "existing-key"}
        with patch("serve.sys.stdin.isatty", return_value=True):
            with patch("serve.getpass", side_effect=["first-key", "second-key", "openai-key"]):
                settings = read_terminal_keys(env, ["gemini", "gemini", "openai"])
            self.assertEqual(env, {"GEMINI_API_KEY": "existing-key"})
            self.assertEqual(settings, {"GEMINI_API_KEY": "second-key", "OPENAI_API_KEY": "openai-key"})
            with patch("serve.getpass", side_effect=lambda prompt: warnings.warn("echo", GetPassWarning)):
                with self.assertRaises(GetPassWarning):
                    read_terminal_keys(env, ["gemini"])
        with patch("serve.sys.stdin.isatty", return_value=False), patch("serve.getpass") as prompt:
            with self.assertRaises(GetPassWarning):
                read_terminal_keys(env, ["gemini"])
            prompt.assert_not_called()

    @staticmethod
    def provider_settings(port, key=""):
        return AISettings.from_environment({
            "EG_AI_BASE_URL": f"http://127.0.0.1:{port}/v1",
            "EG_AI_MODEL": "local-test", "EG_AI_API_KEY": key,
        })


if __name__ == "__main__":
    unittest.main()
