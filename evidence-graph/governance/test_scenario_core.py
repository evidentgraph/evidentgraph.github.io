import json
import runpy
import unittest
from hashlib import sha256

from scenario_core import HERE, build_scenarios, cpf_case, model_case, model_change_case, render, revocation_case


def details(case):
    return {fact["id"]: fact["detail"] for fact in case["facts"]}


def contexts(case):
    return {fact["id"]: fact["context"] for fact in case["facts"]}


class ScenarioTests(unittest.TestCase):
    def setUp(self):
        self.source = (HERE / "scenario_inputs.json").read_text(encoding="utf-8")
        self.inputs = json.loads(self.source)

    def test_public_output_is_reproducible_and_uses_aurora_assets(self):
        output = (HERE / "scenarios.json").read_text(encoding="utf-8")
        self.assertEqual(output, render(self.inputs))
        bundle = runpy.run_path(str(HERE.parent / "demo-data" / "model.py"))["make_dataset"]()
        known_ids = {asset["id"] for asset in bundle["assets"]}
        result = build_scenarios(self.inputs)
        self.assertEqual(result["schema_version"], "evidentgraph-governance-1")
        self.assertEqual([case["id"] for case in result["cases"]], ["cpf", "modelo", "troca-modelo", "revogacao"])
        for case in result["cases"]:
            self.assertEqual(set(case), {"id", "title", "question", "summary", "asset_ids", "facts"})
            self.assertTrue(set(case["asset_ids"]) <= known_ids)
            self.assertEqual(len(case["facts"]), len(details(case)))
            for fact in case["facts"]:
                self.assertEqual(set(fact), {"id", "label", "detail", "context"})
                self.assertEqual(set(fact["context"]), {"attribute", "subjects", "source", "coverage"})
        self.assertNotRegex(self.source + output, r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b")

    def test_historical_catalog_matches_report_hash_and_old_inputs(self):
        archive = HERE.parent / "evaluation" / "fixtures" / "governance-scenarios-v2.json"
        historical = archive.read_bytes()
        self.assertEqual(sha256(historical).hexdigest(), "7054f22bdd1ea97240f03a613fb0c9c89ec17ecefa5945d3a66b0ebd03d2205d")
        old_inputs = {key: self.inputs[key] for key in ("cpf", "modelo")}
        self.assertEqual(render(old_inputs).encode("utf-8"), historical)
        self.assertEqual(build_scenarios(self.inputs)["cases"][:2], json.loads(historical)["cases"])

    def test_cpf_policy_and_each_observation_are_distinct(self):
        source = self.inputs["cpf"]
        case = cpf_case(source)
        result = details(case)
        context = contexts(case)
        self.assertIn("negada", result["policy-initiator"])
        self.assertIn("permitida", result["policy-effective"])
        self.assertIn("diferentes", result["permission-gap"])
        self.assertIn("tentou", result["attempt"])
        self.assertIn("retornou", result["read"])
        self.assertIn("UNKNOWN", result["send"])
        self.assertEqual(context["policy-initiator"]["subjects"], [source["initiator"], source["field"]])
        self.assertEqual(context["policy-initiator"]["source"], ["policy"])
        self.assertEqual(context["policy-initiator"]["coverage"], "recorded")
        self.assertEqual(context["policy-effective"]["subjects"], [source["effective_identity"], source["field"]])
        self.assertEqual(context["permission-gap"]["coverage"], "recorded")
        self.assertEqual(context["attempt"]["subjects"], [source["agent"], source["service"], source["field"]])
        self.assertEqual(context["read"]["source"], ["observation"])
        self.assertIn("Ocorrência do retorno", context["read"]["attribute"])
        self.assertIn("Ocorrência do envio", context["send"]["attribute"])
        self.assertEqual(context["send"]["subjects"], [source["agent"], source["model"], source["field"]])
        self.assertEqual(context["send"]["source"], [])
        self.assertEqual(context["send"]["coverage"], "unknown")

        source["read_policy"].pop(source["initiator"])
        source["observations"] = {"attempt": True, "send": False}
        case = cpf_case(source)
        result = details(case)
        context = contexts(case)
        self.assertIn("UNKNOWN", result["permission-gap"])
        self.assertIn("UNKNOWN", result["read"])
        self.assertIn("não foi enviado", result["send"])
        self.assertEqual(context["policy-initiator"]["coverage"], "unknown")
        self.assertEqual(context["permission-gap"]["coverage"], "partial")
        self.assertEqual(context["read"]["coverage"], "unknown")
        self.assertEqual(context["read"]["source"], [])
        self.assertEqual(context["send"]["coverage"], "recorded")
        self.assertEqual(context["send"]["source"], ["observation"])

    def test_model_impact_and_fallback_use_separate_records(self):
        source = self.inputs["modelo"]
        case = model_case(source)
        result = details(case)
        context = contexts(case)
        self.assertIn("indisponível", result["availability"])
        self.assertIn("svc-dados-previsao", result["affected-services"])
        self.assertIn("svc-operacoes-reposicao", result["affected-services"])
        self.assertNotIn("svc-dados-indicadores", result["affected-services"])
        self.assertIn("completou a tarefa", result["fallback-svc-dados-previsao"])
        self.assertIn("UNKNOWN", result["fallback-svc-operacoes-reposicao"])
        self.assertEqual(context["availability"]["subjects"], [source["primary"]])
        self.assertEqual(context["availability"]["coverage"], "recorded")
        self.assertEqual(context["affected-services"]["subjects"], [
            source["primary"], "svc-dados-previsao", "svc-operacoes-reposicao",
        ])
        self.assertEqual(context["affected-services"]["source"], ["configuration", "observation"])
        self.assertIn("Ocorrência de falha", context["affected-services"]["attribute"])
        self.assertEqual(context["fallback-svc-dados-previsao"]["source"], ["configuration", "test"])
        self.assertEqual(context["fallback-svc-dados-previsao"]["coverage"], "recorded")
        incomplete = context["fallback-svc-operacoes-reposicao"]
        self.assertEqual(incomplete["subjects"], ["svc-operacoes-reposicao", "model-dados"])
        self.assertIn("conclusão da tarefa", incomplete["attribute"])
        self.assertEqual(incomplete["source"], ["configuration"])
        self.assertEqual(incomplete["coverage"], "partial")

        source.pop("availability")
        source["services"]["svc-operacoes-reposicao"].pop("primary_failure")
        source["services"]["svc-dados-previsao"]["fallback_completed"] = False
        case = model_case(source)
        result = details(case)
        context = contexts(case)
        self.assertIn("UNKNOWN", result["availability"])
        self.assertIn("UNKNOWN para svc-operacoes-reposicao", result["affected-services"])
        self.assertIn("falhou", result["fallback-svc-dados-previsao"])
        self.assertEqual(context["availability"]["coverage"], "unknown")
        self.assertEqual(context["affected-services"]["coverage"], "partial")
        self.assertEqual(context["fallback-svc-dados-previsao"]["coverage"], "recorded")
        self.assertEqual(context["fallback-svc-dados-previsao"]["source"], ["configuration", "test"])

        source["services"]["svc-dados-previsao"].pop("primary_failure")
        context = contexts(model_case(source))
        self.assertEqual(context["affected-services"]["coverage"], "unknown")
        self.assertEqual(context["affected-services"]["source"], ["configuration"])

    def test_model_change_keeps_configuration_runtime_and_environment_tests_distinct(self):
        source = self.inputs["troca_modelo"]
        case = model_change_case(source)
        result, context = details(case), contexts(case)
        self.assertIn(source["planned_model"], result["planned-model"])
        self.assertIn(source["previous_model"], result["runtime-production"])
        self.assertIn(source["planned_model"], result["runtime-staging"])
        self.assertIn("concluiu a tarefa", result["acceptance-staging"])
        self.assertIn("UNKNOWN", result["acceptance-production"])
        self.assertEqual(context["planned-model"]["source"], ["configuration"])
        self.assertEqual(context["runtime-production"]["source"], ["observation"])
        self.assertIn("produção", context["runtime-production"]["subjects"])
        self.assertIn("homologação", context["runtime-staging"]["subjects"])
        self.assertEqual(context["acceptance-staging"]["source"], ["test"])
        self.assertEqual(context["acceptance-production"]["source"], [])
        self.assertEqual(context["acceptance-production"]["coverage"], "unknown")

        source["acceptance"]["produção"] = {"model": source["previous_model"], "completed": True}
        self.assertIn("UNKNOWN", details(model_change_case(source))["acceptance-production"])
        source["acceptance"]["produção"] = {"model": source["planned_model"], "completed": False}
        case = model_change_case(source)
        self.assertIn("falhou", details(case)["acceptance-production"])
        self.assertEqual(contexts(case)["acceptance-production"]["coverage"], "recorded")

    def test_revocation_keeps_policy_read_and_model_send_distinct(self):
        source = self.inputs["revogacao"]
        case = revocation_case(source)
        result, context = details(case), contexts(case)
        self.assertIn("permitida", result["read-policy-before"])
        self.assertIn("negada", result["read-policy-after"])
        self.assertIn("retornou", result["read-before"])
        self.assertIn("negou", result["read-after"])
        self.assertIn("UNKNOWN", result["send-after"])
        self.assertEqual(context["read-policy-after"]["source"], ["policy"])
        self.assertEqual(context["read-before"]["source"], ["observation"])
        self.assertEqual(context["read-after"]["source"], ["test"])
        self.assertEqual(context["read-before"]["subjects"], context["read-after"]["subjects"])
        self.assertIn(source["environment"], context["read-after"]["subjects"])
        self.assertEqual(context["send-after"]["coverage"], "unknown")

        source["reads"].pop("after")
        source["send_after"] = False
        case = revocation_case(source)
        self.assertIn("negada", details(case)["read-policy-after"])
        self.assertIn("UNKNOWN", details(case)["read-after"])
        self.assertIn("não foi enviado", details(case)["send-after"])
        self.assertEqual(contexts(case)["read-after"]["coverage"], "unknown")
        self.assertEqual(contexts(case)["send-after"]["coverage"], "recorded")


if __name__ == "__main__":
    unittest.main()
