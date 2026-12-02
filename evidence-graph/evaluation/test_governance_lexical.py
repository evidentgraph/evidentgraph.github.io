import unittest

from governance_lexical import evaluate, index_cases, select, terms


class GovernanceLexicalTests(unittest.TestCase):
    def test_normalizes_accents_and_hyphens(self):
        self.assertEqual(terms("Qual a política de reposição SVC-Dados?"), {"politica", "reposicao", "svc", "dados"})

    def test_ties_keep_catalog_order_and_weak_matches_abstain(self):
        facts = [("z", {"politica", "retencao"}), ("a", {"retencao", "politica", "dias"})]
        self.assertEqual(select("política de retenção?", facts), ["z", "a"])
        self.assertEqual(select("retenção?", facts), [])
        self.assertEqual(select("política retenção contrato prazo criptografia?", facts), [])
        self.assertEqual(select("política retenção contrato prazo?", facts), ["z", "a"])

    def test_uses_only_the_current_case_and_visible_fact_fields(self):
        scenarios = {"cases": [
            {"id": "retention", "facts": [{
                "id": "exportacao-auditoria",
                "label": "Política",
                "detail": "Vigente no ambiente fictício.",
                "context": {"attribute": "Retenção de chaves", "private": "criptografia externa"},
            }]},
            {"id": "export", "facts": [{
                "id": "another",
                "label": "Exportação de auditoria",
                "detail": "Disponível no ambiente fictício.",
            }]},
        ]}
        indexed = index_cases(scenarios)
        self.assertEqual(select("retenção de chaves?", indexed["retention"]), ["exportacao-auditoria"])
        self.assertEqual(select("exportação de auditoria?", indexed["retention"]), [])
        self.assertEqual(select("criptografia externa?", indexed["retention"]), [])
        task = {
            "id": "task-1",
            "case_id": "retention",
            "question": "retenção de chaves?",
            "required_ids": [],
            "allowed_ids": [],
            "expected_abstention": True,
        }
        report = evaluate([task], scenarios)
        self.assertEqual(report["results"][0]["evidence_ids"], ["exportacao-auditoria"])
        self.assertEqual(report["summary"]["answers_on_abstention_tasks"], 1)
        self.assertEqual(report["summary"]["responses_with_unexpected_evidence"], 1)


if __name__ == "__main__":
    unittest.main()
