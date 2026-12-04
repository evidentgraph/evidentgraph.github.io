import unittest
from urllib.parse import parse_qs, urlsplit

from build_demo_scenarios import catalog_bytes
from serve import load_demo_scenarios


class PublishedDemoScenariosTest(unittest.TestCase):
    def test_generated_catalog_matches_the_published_records(self):
        published, cases = load_demo_scenarios()
        self.assertEqual(published, catalog_bytes())
        self.assertEqual(sum(case["scope"] == "stripe" for case in cases.values()), 9)
        self.assertEqual({key for key, case in cases.items() if case["scope"] == "aurora"}, {
            "aurora-CHG-001", "aurora-CHG-002", "aurora-CHG-003",
        })

    def test_citations_restore_the_exact_case_on_the_public_site(self):
        _, cases = load_demo_scenarios()
        for case_id, case in cases.items():
            scope = case["scope"]
            with self.subTest(case=case_id):
                for fact in case["facts"]:
                    href = urlsplit(fact["href"])
                    destination = "stripe" if scope == "orders" else scope
                    self.assertEqual((href.scheme, href.netloc, href.path), ("", "", "/" + destination + "/"))
                    params = parse_qs(href.query)
                    self.assertEqual(params["eg_view"], ["analysis"])
                    if scope == "stripe":
                        self.assertEqual(params["eg_example"], [case_id.removeprefix("stripe-")])
                        self.assertIn(href.fragment, {"contractComparison", "consumerDemo"})
                    elif scope == "orders":
                        self.assertEqual(params["eg_api"], ["orders"])
                        self.assertEqual(params["eg_version"], [case_id.removeprefix("orders-")])
                    else:
                        self.assertEqual(params["eg_change"], [case_id.removeprefix("aurora-")])
                        if fact["id"].startswith("consumer-"):
                            self.assertEqual(params["eg_detail"], [fact["id"].removeprefix("consumer-")])

    def test_contract_and_simulation_claims_stay_distinct(self):
        _, cases = load_demo_scenarios()
        stripe = {fact["id"]: fact for fact in cases["stripe-subscription-id"]["facts"]}
        self.assertIn("deixou de declarar “subscription”", stripe["contract-after"]["detail"])
        self.assertEqual(stripe["contract-after"]["context"]["source"], ["contract"])
        self.assertIn("“Sem assinatura”", stripe["after-legacy"]["detail"])
        self.assertEqual(stripe["after-legacy"]["context"]["source"], ["test"])
        self.assertEqual(stripe["real-impact-unknown"]["context"]["coverage"], "unknown")
        self.assertIn("Não inclui registros de uma integração em produção", stripe["real-impact-unknown"]["detail"])
        aurora = {fact["id"]: fact for fact in cases["aurora-CHG-001"]["facts"]}
        self.assertIn("(INCOMPATIBILITY)", aurora["consumer-svc-comercial-pedidos"]["detail"])
        self.assertIn("(OBSERVED)", aurora["consumer-svc-comercial-pedidos"]["detail"])
        self.assertIn("(UNKNOWN)", aurora["consumer-job-financeiro-conciliacao"]["detail"])
        self.assertEqual(aurora["coverage"]["context"]["coverage"], "partial")
