import unittest

from evaluate_governance import (
    HERE, aggregate_api, read_json, score_selection, valid_ids, validate_tasks,
)


class GovernanceReportTests(unittest.TestCase):
    def test_published_hydrogen_reports_match_their_fixtures(self):
        scenarios, scenarios_hash = read_json(HERE / "fixtures/governance-scenarios-hydrogen-20261202.json")
        model = "gemini-4-hydrogen"
        effort = "medium"
        version = "eg-evidence-selection-v2"
        for report_name, task_file in (
            ("hydrogen-medium-validacao.json", "governance_validation_tasks.json"),
            ("hydrogen-medium-mudancas.json", "governance_change_tasks.json"),
        ):
            with self.subTest(report=report_name):
                report, _ = read_json(HERE / "reports" / report_name)
                bundle, tasks_hash = read_json(HERE / task_file)
                tasks = validate_tasks(bundle, scenarios)
                task_ids = [task["id"] for task in tasks]

                self.assertEqual(report["tasks_sha256"], tasks_hash)
                self.assertEqual(report["scenarios_sha256"], scenarios_hash)
                self.assertEqual(report["task_scope"], bundle["scope"])
                self.assertEqual(report["selected_task_ids"], task_ids)
                self.assertEqual(report["preflight"], {
                    "scenarios_sha256": scenarios_hash,
                    "selection_version": version,
                    "provider": "gemini",
                    "configured_model": model,
                    "configured_reasoning_effort": effort,
                })

                rows = report["api"]["results"]
                self.assertEqual([row["task_id"] for row in rows], task_ids)
                for task, row in zip(tasks, rows):
                    with self.subTest(task_id=task["id"]):
                        self.assertEqual(row["case_id"], task["case_id"])
                        self.assertIs(row["expected_abstention"], task["expected_abstention"])
                        self.assertEqual(row["requested_provider"], "gemini")
                        self.assertEqual(row["responded_provider"], "gemini")
                        self.assertEqual(row["model"], model)
                        self.assertEqual(row["reasoning_effort"], effort)
                        self.assertEqual(row["selection_version"], version)
                        self.assertTrue(valid_ids(row["evidence_ids"]))
                        scored = score_selection(task, row["evidence_ids"])
                        self.assertEqual({key: row[key] for key in scored}, scored)

                summary = aggregate_api(rows)
                self.assertEqual(report["api"]["summary"], summary)
                self.assertEqual(summary["errors"], 0)
                self.assertEqual((summary["selection_correct"], summary["answerable_tasks"]), (6, 6))
                self.assertEqual((summary["correct_abstentions"], summary["abstention_tasks"]), (6, 6))


if __name__ == "__main__":
    unittest.main()
