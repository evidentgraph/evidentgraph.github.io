import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from threading import Thread
from unittest.mock import patch

from evaluate_governance import (
    APIStatusError, CASES_FILE, ENDPOINT, HERE, PUBLIC_ORIGIN, STATUS_ENDPOINT, aggregate_human, local_url, main, read_json,
    run_api, score_selection, validate_tasks,
)


class GovernanceEvaluationTests(unittest.TestCase):
    def setUp(self):
        self.bundle, self.tasks_hash = read_json(HERE / "governance_tasks.json")
        self.scenarios, self.scenarios_hash = read_json(CASES_FILE)
        self.tasks = validate_tasks(self.bundle, self.scenarios)

    def test_required_allowed_and_expected_abstention(self):
        allowed_extra = score_selection(self.tasks[0], ["policy-initiator", "policy-effective", "permission-gap"])
        self.assertTrue(allowed_extra["selection_correct"])
        incomplete = score_selection(self.tasks[0], ["policy-initiator", "read"])
        self.assertEqual(incomplete["missing_required_ids"], ["policy-effective"])
        self.assertEqual(incomplete["unexpected_evidence_ids"], ["read"])
        self.assertFalse(incomplete["selection_correct"])
        self.assertFalse(score_selection(self.tasks[0], [])["selection_correct"])
        self.assertTrue(score_selection(self.tasks[3], [])["selection_correct"])
        self.assertFalse(score_selection(self.tasks[3], ["attempt"])["selection_correct"])

    def test_references_cannot_name_facts_from_another_case(self):
        self.tasks[0]["allowed_ids"].append("availability")
        with self.assertRaisesRegex(ValueError, "pertencer ao cenário"):
            validate_tasks(self.bundle, self.scenarios)

    def test_relevance_cases_separate_exact_unknown_from_neighboring_facts(self):
        bundle, _ = read_json(HERE / "governance_relevance_tasks.json")
        tasks = validate_tasks(bundle, self.scenarios)
        self.assertEqual(len(self.tasks), 8)
        self.assertEqual(len(tasks), 12)
        self.assertEqual(sum(task["expected_abstention"] for task in tasks), 6)
        self.assertTrue({task["id"] for task in self.tasks}.isdisjoint(task["id"] for task in tasks))
        self.assertTrue({task["question"] for task in self.tasks}.isdisjoint(task["question"] for task in tasks))

        unknown_ids = {
            fact["id"] for case in self.scenarios["cases"] for fact in case["facts"]
            if "UNKNOWN" in fact["detail"]
        }
        self.assertEqual({fact_id for task in tasks for fact_id in task["required_ids"]} & unknown_ids, {
            "send", "fallback-svc-operacoes-reposicao",
        })
        neighboring_only = {"relevancia-cpf-03": ["read"], "relevancia-modelo-04": ["fallback-svc-dados-previsao"]}

        def mock_api(url, task, timeout, provider):
            return {
                "model": "double-de-teste",
                "provider": provider,
                "selection_version": "eg-evidence-selection-v2",
                "evidence_ids": neighboring_only.get(task["id"], task["required_ids"]),
            }

        with patch("evaluate_governance.call_api", side_effect=mock_api):
            report = run_api(tasks, local_url("http://127.0.0.1:8765"), timeout=1, provider="gemini")
        errors = [row for row in report["results"] if not row["selection_correct"]]
        self.assertEqual(set(neighboring_only), {row["task_id"] for row in errors})
        self.assertEqual(errors[0]["missing_required_ids"], ["send"])
        self.assertFalse(errors[1]["abstained"])
        self.assertEqual(report["summary"]["coverage_answerable"], 1)
        self.assertEqual(report["summary"]["selection_correct"], 5)
        self.assertEqual(report["summary"]["correct_abstentions"], 5)
        self.assertEqual(report["summary"]["answers_on_abstention_tasks"], 1)
        self.assertEqual(report["summary"]["responses_with_unexpected_evidence"], 2)
        self.assertEqual(report["summary"]["selection_versions"], ["eg-evidence-selection-v2"])

    def test_public_evaluation_checks_both_catalogs_and_stops_at_quota(self):
        demo_catalog = HERE.parent / "governance" / "demo-scenarios.json"
        _, demo_hash = read_json(demo_catalog)
        tasks_file = HERE / "assistant_demo_tasks.json"
        args = ["--public-site", "--demo-scenarios", str(demo_catalog), "--tasks", str(tasks_file)]
        status = {"scenarios_sha256": self.scenarios_hash, "demo_scenarios_sha256": demo_hash}
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "report.json"
            missing_hash = {"scenarios_sha256": self.scenarios_hash}
            with patch("evaluate_governance.request_json", return_value=missing_hash) as request:
                with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as failure:
                    main(args + ["--out", str(output)])
                self.assertEqual(failure.exception.code, 2)
                request.assert_called_once()
                self.assertFalse(output.exists())
            with patch("evaluate_governance.request_json", side_effect=[status, APIStatusError(429)]) as request:
                with redirect_stdout(io.StringIO()):
                    self.assertEqual(main(args + ["--out", str(output)]), 1)
                self.assertEqual([item.args[1] for item in request.call_args_list], ["GET", "POST"])
            report, _ = read_json(output)
        self.assertEqual(report["server"], PUBLIC_ORIGIN)
        self.assertEqual(report["preflight"]["demo_scenarios_sha256"], demo_hash)
        self.assertEqual(report["scenarios_sha256"], self.scenarios_hash)
        self.assertEqual(report["api"]["summary"]["valid_responses"], 0)
        self.assertEqual(report["api"]["stopped_on_http"], 429)
        self.assertEqual(report["api"]["not_attempted_task_ids"], report["selected_task_ids"][1:])
        self.assertEqual(len(report["selected_task_ids"]), 6)

    def test_transport_errors_remain_visible_in_denominators(self):
        with patch("evaluate_governance.call_api", side_effect=[
            {"model": "double-de-teste", "evidence_ids": ["policy-initiator", "policy-effective"]},
            ConnectionError("servidor indisponível"),
            {"model": "double-de-teste", "evidence_ids": []},
            {"model": "double-de-teste", "evidence_ids": []},
        ]):
            report = run_api(self.tasks[:4], local_url("http://127.0.0.1:8765"), timeout=1)
        summary = report["summary"]
        self.assertEqual(summary["errors"], 1)
        self.assertEqual(summary["coverage_answerable"], 1 / 3)
        self.assertEqual(summary["selection_accuracy_answered"], 1)
        self.assertEqual(summary["selection_success_over_answerable"], 1 / 3)
        self.assertEqual(summary["abstention_success_rate"], 1)
        self.assertEqual(summary["abstentions"], 2)

    def test_an_explicit_provider_must_match_even_for_abstention(self):
        with patch("evaluate_governance.call_api", side_effect=[
            {"model": "modelo-de-teste", "provider": "openai", "evidence_ids": ["send"]},
            {"model": "modelo-de-teste", "evidence_ids": []},
        ]):
            report = run_api(self.tasks[2:4], local_url("http://127.0.0.1:8765"), timeout=1, provider="gemini")
        wrong, missing = report["results"]
        self.assertEqual(wrong["requested_provider"], "gemini")
        self.assertEqual(wrong["responded_provider"], "openai")
        self.assertIsNone(missing["responded_provider"])
        self.assertIn("error", wrong)
        self.assertIn("error", missing)
        self.assertEqual(report["summary"]["errors"], 2)
        self.assertEqual(report["summary"]["valid_responses"], 0)
        self.assertEqual(report["summary"]["abstentions"], 0)

    def test_preflight_rejects_old_version_or_different_catalog_before_post(self):
        version = "eg-evidence-selection-v2"
        statuses = (
            {"available": True},
            {"available": True, "selection_version": version, "scenarios_sha256": "0" * 64},
        )
        for status in statuses:
            with self.subTest(status=status), tempfile.TemporaryDirectory() as folder:
                out = Path(folder) / "report.json"
                with patch("evaluate_governance.request_json", return_value=status) as request:
                    with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as failure:
                        main(["--require-selection-version", version, "--task", "cpf-01", "--out", str(out)])
                    self.assertEqual(failure.exception.code, 2)
                    request.assert_called_once_with(local_url("http://127.0.0.1:8765"), "GET", STATUS_ENDPOINT, 60)
                self.assertFalse(out.exists())

    def test_response_version_mismatch_does_not_count_as_abstention(self):
        with patch("evaluate_governance.call_api", return_value={"model": "double-de-teste", "evidence_ids": []}):
            report = run_api(
                self.tasks[3:4], local_url("http://127.0.0.1:8765"), timeout=1,
                required_version="eg-evidence-selection-v2",
            )
        self.assertEqual(report["summary"]["errors"], 1)
        self.assertEqual(report["summary"]["abstentions"], 0)

    def test_model_mismatch_fails_preflight_and_cannot_count_as_abstention(self):
        status = {
            "scenarios_sha256": self.scenarios_hash,
            "default_provider": "gemini",
            "providers": [{"id": "gemini", "model": "first"}, {"id": "openai", "model": "second"}],
        }
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "report.json"
            with patch("evaluate_governance.request_json", return_value=status) as request:
                with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as failure:
                    main(["--provider", "openai", "--require-model", "first", "--out", str(out)])
                self.assertEqual(failure.exception.code, 2)
                request.assert_called_once_with(local_url("http://127.0.0.1:8765"), "GET", STATUS_ENDPOINT, 60)
            self.assertFalse(out.exists())
        with patch("evaluate_governance.call_api", return_value={"model": "first", "evidence_ids": []}):
            report = run_api(
                self.tasks[3:4], local_url("http://127.0.0.1:8765"), timeout=1, required_model="second",
            )
        self.assertEqual(report["summary"]["errors"], 1)
        self.assertEqual(report["summary"]["abstentions"], 0)

    def test_reasoning_effort_mismatch_fails_preflight_and_cannot_count_as_abstention(self):
        provider = {"id": "gemini", "model": "double-de-teste"}
        status = {
            "scenarios_sha256": self.scenarios_hash,
            "default_provider": "gemini",
            "providers": [provider],
        }
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "report.json"
            with patch("evaluate_governance.request_json", return_value=status) as request:
                with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as failure:
                    main(["--require-reasoning-effort", "medium", "--out", str(out)])
                self.assertEqual(failure.exception.code, 2)
                request.assert_called_once_with(local_url("http://127.0.0.1:8765"), "GET", STATUS_ENDPOINT, 60)
            self.assertFalse(out.exists())
        with patch("evaluate_governance.call_api", return_value={
            "model": "double-de-teste", "evidence_ids": [], "reasoning_effort": "low",
        }):
            report = run_api(
                self.tasks[3:4], local_url("http://127.0.0.1:8765"), timeout=1,
                required_reasoning_effort="medium",
            )
        self.assertEqual(report["results"][0]["reasoning_effort"], "low")
        self.assertEqual(report["summary"]["errors"], 1)
        self.assertEqual(report["summary"]["abstentions"], 0)

    def test_cli_uses_local_origin_and_separates_human_measurement(self):
        expected = {(task["case_id"], task["question"]): task["required_ids"] for task in self.tasks}
        requests = []
        status_requests = []
        version = "eg-evidence-selection-v2"
        scenarios_hash = self.scenarios_hash

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                status_requests.append((self.path, self.headers["Origin"], len(requests)))
                self.send_json({
                    "selection_version": version, "scenarios_sha256": scenarios_hash,
                    "providers": [{"id": "gemini", "model": "double-de-teste", "reasoning_effort": "medium"}],
                })

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                requests.append((self.path, self.headers["Origin"], self.headers["Content-Type"], body))
                reply = {
                    "model": "double-de-teste",
                    "evidence_ids": expected[(body["case_id"], body["question"])],
                    "message": "Resposta exclusiva deste teste HTTP local.",
                }
                if "provider" in body:
                    reply["provider"] = body["provider"]
                    reply["selection_version"] = version
                    reply["reasoning_effort"] = "medium"
                self.send_json(reply)

            def send_json(self, reply):
                payload = json.dumps(reply).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, format, *args):
                pass

        trials = {"trials": [
            {"reviewer_id": "r1", "task_id": "cpf-01", "condition": "manual", "seconds": 40, "correct": True},
            {"reviewer_id": "r1", "task_id": "cpf-02", "condition": "assistida", "seconds": 30, "correct": False},
        ]}
        with HTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as folder:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            base_url = f"http://127.0.0.1:{server.server_port}"
            try:
                human_path = Path(folder) / "human.json"
                human_path.write_text(json.dumps(trials), encoding="utf-8")
                out = Path(folder) / "report.json"
                smoke_out = Path(folder) / "smoke.json"
                with redirect_stdout(io.StringIO()):
                    self.assertEqual(main(["--base-url", base_url, "--human", str(human_path), "--out", str(out)]), 0)
                    self.assertEqual(main([
                        "--base-url", base_url, "--provider", "gemini", "--task", "cpf-01",
                        "--require-selection-version", version, "--require-model", "double-de-teste",
                        "--require-reasoning-effort", "medium",
                        "--human", str(human_path), "--out", str(smoke_out),
                    ]), 0)
                report, _ = read_json(out)
                smoke, _ = read_json(smoke_out)
            finally:
                server.shutdown()
                worker.join(timeout=5)
        self.assertEqual(len(requests), 9)
        self.assertEqual(status_requests, [(STATUS_ENDPOINT, base_url, 8)])
        for path, origin, content_type, body in requests[:8]:
            self.assertEqual((path, origin, content_type), (ENDPOINT, base_url, "application/json"))
            self.assertEqual(set(body), {"case_id", "question"})
        path, origin, content_type, body = requests[-1]
        self.assertEqual((path, origin, content_type), (ENDPOINT, base_url, "application/json"))
        self.assertEqual(body, {
            "case_id": "cpf", "question": self.tasks[0]["question"], "provider": "gemini",
        })
        self.assertEqual(report["tasks_sha256"], self.tasks_hash)
        self.assertEqual(report["scenarios_sha256"], self.scenarios_hash)
        self.assertEqual(report["selected_task_ids"], [task["id"] for task in self.tasks])
        self.assertNotIn("preflight", report)
        self.assertIsNone(report["api"]["results"][0]["requested_provider"])
        self.assertIsNone(report["api"]["results"][0]["responded_provider"])
        self.assertNotIn("selection_version", report["api"]["results"][0])
        self.assertNotIn("reasoning_effort", report["api"]["results"][0])
        self.assertNotIn("selection_versions", report["api"]["summary"])
        self.assertEqual(report["api"]["summary"]["coverage_answerable"], 1)
        self.assertEqual(report["api"]["summary"]["correct_abstentions"], 2)
        self.assertIsNotNone(report["api"]["summary"]["api_latency_ms"])
        self.assertEqual(report["human"]["summary"]["manual"]["median_seconds"], 40)
        self.assertEqual(report["human"]["summary"]["assistida"]["accuracy"], 0)
        self.assertEqual(smoke["selected_task_ids"], ["cpf-01"])
        self.assertEqual(smoke["tasks_sha256"], self.tasks_hash)
        self.assertEqual(smoke["api"]["summary"]["tasks"], 1)
        self.assertEqual(smoke["api"]["results"][0]["requested_provider"], "gemini")
        self.assertEqual(smoke["api"]["results"][0]["responded_provider"], "gemini")
        self.assertEqual(smoke["preflight"], {
            "selection_version": version, "scenarios_sha256": scenarios_hash,
            "provider": "gemini", "configured_model": "double-de-teste", "configured_reasoning_effort": "medium",
        })
        self.assertEqual(smoke["api"]["results"][0]["selection_version"], version)
        self.assertEqual(smoke["api"]["results"][0]["reasoning_effort"], "medium")
        self.assertEqual(smoke["api"]["summary"]["selection_versions"], [version])
        self.assertEqual(smoke["human"]["summary"]["manual"]["trials"], 1)
        self.assertEqual(smoke["human"]["summary"]["assistida"]["trials"], 0)

    def test_unknown_task_does_not_call_api(self):
        with tempfile.TemporaryDirectory() as folder, patch("evaluate_governance.call_api") as api:
            with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as failure:
                main(["--task", "missing", "--out", str(Path(folder) / "report.json")])
            self.assertEqual(failure.exception.code, 2)
            api.assert_not_called()

    def test_human_only_preserves_metadata_and_aggregates_without_http(self):
        trials = {"trials": [
            {"reviewer_id": "r1", "task_id": "cpf-01", "condition": "manual", "seconds": 35, "correct": True},
            {"reviewer_id": "r2", "task_id": "cpf-01", "condition": "manual", "seconds": 45, "correct": False},
            {"reviewer_id": "r1", "task_id": "cpf-02", "condition": "assistida", "seconds": 30, "correct": True},
        ]}
        with tempfile.TemporaryDirectory() as folder, patch("evaluate_governance.request_json") as request:
            human_path = Path(folder) / "trials.json"
            human_path.write_text(json.dumps(trials), encoding="utf-8")
            out = Path(folder) / "human-report.json"
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main(["--human-only", "--human", str(human_path), "--out", str(out)]), 0)
            report, _ = read_json(out)
            _, trials_hash = read_json(human_path)
            request.assert_not_called()
        self.assertEqual(report, {
            "schema_version": "evidentgraph-governance-evaluation-1",
            "tasks_sha256": self.tasks_hash,
            "scenarios_sha256": self.scenarios_hash,
            "task_scope": self.bundle["scope"],
            "selected_task_ids": [task["id"] for task in self.tasks],
            "human": {
                "source_sha256": trials_hash,
                "summary": {
                    "manual": {"trials": 2, "reviewers": 2, "correct": 1, "accuracy": 0.5, "median_seconds": 40},
                    "assistida": {"trials": 1, "reviewers": 1, "correct": 1, "accuracy": 1, "median_seconds": 30},
                },
            },
        })

    def test_human_only_rejects_missing_trials_incompatible_flags_and_invalid_trials(self):
        with tempfile.TemporaryDirectory() as folder, patch("evaluate_governance.request_json") as request:
            human_path = Path(folder) / "invalid-trials.json"
            human_path.write_text('{"trials": []}', encoding="utf-8")
            out = Path(folder) / "report.json"
            flags = ["--human", str(human_path)]
            for extra, message in (
                ([], "--human-only exige --human"),
                ([*flags, "--require-model", "model-test"], "--human-only não aceita"),
                (flags, "O arquivo humano precisa incluir o array trials"),
            ):
                with self.subTest(extra=extra):
                    stderr = io.StringIO()
                    with redirect_stderr(stderr), self.assertRaises(SystemExit) as failure:
                        main(["--human-only", "--out", str(out), *extra])
                    self.assertEqual(failure.exception.code, 2)
                    self.assertIn(message, stderr.getvalue())
                    self.assertFalse(out.exists())
            request.assert_not_called()

    def test_human_rows_require_distinct_trials_and_boolean_correctness(self):
        trial = {"reviewer_id": "r1", "task_id": "cpf-01", "condition": "manual", "seconds": 40, "correct": True}
        with self.assertRaisesRegex(ValueError, "repete"):
            aggregate_human({"trials": [trial, trial]}, self.tasks)
        with self.assertRaisesRegex(ValueError, "inválido"):
            aggregate_human({"trials": [dict(trial, correct=1)]}, self.tasks)


if __name__ == "__main__":
    unittest.main()
