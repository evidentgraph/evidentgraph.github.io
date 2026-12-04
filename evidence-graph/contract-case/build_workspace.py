"""Prepare the API review models from the preserved contracts and local execution records."""

from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
from runpy import run_path

from build_case import field_at, make_bundle


HERE = Path(__file__).resolve().parent
SITE = HERE.parent / "caso-stripe"
ORDERS = HERE / "examples" / "orders"
SOURCE_PATH = "/evidence-graph/contract-case/examples/orders/"
OUTPUT = SITE / "review-data.js"


def execution_summary(examples, default_id):
    counts = defaultdict(lambda: {"total": 0, "diverged": 0})
    for example in examples:
        for run in example["runs"]:
            counts[run["name"]]["total"] += 1
            counts[run["name"]]["diverged"] += int(not run["matches"])
    default = next(example for example in examples if example["id"] == default_id)
    return dict(default, origin="Simulação", byImplementation=[
        dict(name=name, **count) for name, count in counts.items()
    ], otherExamples=[example for example in examples if example is not default])


def release(source, label, field, field_name, execution):
    tag = source["version"]
    return dict(id=tag, label=label, tag=tag, field=".".join(field), fieldName=field_name,
                source=source["url"], execution=execution)


def stripe_review():
    bundle = json.loads((SITE / "case-bundle.json").read_bytes())
    facts = bundle["provenance"]["facts"]
    records = json.loads((SITE / "demo/result.json").read_bytes())["runs"]
    names = {"legacy": "Leitor antigo", "migrated": "Leitor adaptado"}

    def outcome(row):
        if row["subscription_id"]:
            return "Assinatura associada · " + row["subscription_id"]
        return {"NO_SUBSCRIPTION": "Sem assinatura", "REVIEW": "Pedir revisão"}[row["status"]]

    def scenario(case_id, runs):
        described = []
        effects = []
        for row in runs:
            name = names[row["implementation"]]
            expected, actual = row["expected"], row["actual"]
            if row["exception"]:
                result = "Exceção " + row["exception"]["type"]
                effect = f'lançou a exceção “{row["exception"]["type"]}”'
            else:
                result = outcome(actual)
                if expected["subscription_id"] and expected["subscription_id"] == actual["subscription_id"]:
                    effect = "preservou a associação com a assinatura"
                elif expected["subscription_id"] and actual["status"] == "NO_SUBSCRIPTION":
                    effect = "perdeu a associação com a assinatura"
                else:
                    effect = f'devolveu “{result}”'
            effects.append(f'O {name.lower()} {effect}.')
            described.append(dict(name=name, actual=result, matches=row["matches_expectation"]))
        return dict(id=case_id, scenario=runs[0]["label"], finding=" ".join(effects),
                    expectation=outcome(runs[0]["expected"]), runs=described)

    versions = []
    for i, source in enumerate(facts["sources"]):
        by_scenario = defaultdict(list)
        for row in records:
            if row["api_version"] == source["version"]:
                by_scenario[row["case_id"]].append(row)
        examples = [scenario(case_id, rows) for case_id, rows in by_scenario.items()]
        execution = execution_summary(examples, "subscription-id")
        date, codename = source["version"].split(".", 1)
        label = "/".join(reversed(date.split("-"))) + " · " + codename.capitalize()
        versions.append(release(source, label, facts["replacement_field"] if i else facts["field"],
                                "Assinatura da fatura", execution))
    versions[-1]["changeNote"] = re.sub(
        r"\b(parent\.subscription_details\.subscription|parent\.type|parent|subscription_details)\b",
        r"“\1”", facts["migration_note"],
    )
    return dict(id="stripe", name="Faturas · Stripe", operation="Consulta de fatura", contractOrigin="Público",
                impact=dict(status="Sem execução registrada", detail="As fontes deste caso cobrem contratos públicos e execuções com faturas fictícias. Para verificar uma integração em produção, identifique quem usa o campo e confira a associação em uma execução autorizada."),
                versions=versions)


def orders_bundle():
    run = run_path(str(ORDERS / "run_test.py"))["run"]
    records = [run("legacy"), run("adapted")]
    scope = records[0]["scope"]
    sources, specs = [], []
    for stage in ("before", "after"):
        filename = stage + ".json"
        raw = (ORDERS / filename).read_bytes()
        spec = json.loads(raw)
        digest = sha256(raw).hexdigest()
        assert all(record[stage]["contract_sha256"] == digest for record in records)
        sources.append(dict(id=stage, file=SOURCE_PATH + filename, url=SOURCE_PATH + filename,
                            sha256=digest, version=spec["info"]["version"]))
        specs.append(spec)
    facts = dict(scope, title="Associação do pedido ao cliente", captured_at=None, sources=sources,
                 replacement_field=["buyer_id"], consumer_coverage="UNKNOWN", consumer_runtime_result="NOT_VERIFIED",
                 documentation_url=SOURCE_PATH + "after.json",
                 migration_note="A versão 2.0 remove “customer_id” e declara “buyer_id”. A associação ao cliente foi conferida no importador sintético.")
    facts.update(previous=field_at(specs[0], scope, scope["field"]), current=field_at(specs[1], scope, scope["field"]),
                 replacement=field_at(specs[1], scope, facts["replacement_field"]))
    assert facts["previous"]["present"] and not facts["current"]["present"] and facts["replacement"]["present"]
    versions = []
    for source, field, name in zip(sources, [scope["field"], facts["replacement_field"]],
                                   ["Identificador do cliente", "Identificador do comprador"], strict=True):
        runs = []
        effects = []
        for record in records:
            matches = record[source["id"]]["outcome"] == "passed"
            name = f'Revisão “{record["revision"]}”'
            effect = "preservou" if matches else "perdeu"
            effects.append(f'A revisão “{record["revision"]}” {effect} a associação com o cliente.')
            runs.append(dict(name=name, matches=matches,
                             actual="Conforme o esperado" if matches else "Diverge da expectativa"))
        example = dict(id=records[0]["id"], scenario=records[0]["integration"], finding=" ".join(effects),
                       expectation=records[0]["expectation"], runs=runs)
        execution = execution_summary([example], example["id"])
        versions.append(release(source, source["version"], field, name, execution))
    versions[-1]["changeNote"] = facts["migration_note"]
    review = dict(id="orders", name="Pedidos · Exemplo sintético", operation="Consulta de pedido",
                  contractOrigin="Sintético", versions=versions, impact=dict(status="Sem execução registrada",
                  detail="Os registros são do importador sintético. Para verificar uma integração em produção, confira a associação ao cliente em uma execução autorizada."))
    bundle = make_bundle(facts)
    bundle["synthetic"] = True
    bundle["results"][0]["change"]["id"] = "ORD-001"
    bundle["provenance"].update(kind="synthetic_contract_case", api_id="orders", review=review)
    return bundle


def workspace_bytes():
    models = {"stripe": stripe_review(), "orders": orders_bundle()}
    return ("// Generated from preserved fixtures by contract-case/build_workspace.py.\n"
            + "window.EGReviewData = " + json.dumps(models, ensure_ascii=False, indent=2) + ";\n").encode("utf-8")


if __name__ == "__main__":
    OUTPUT.write_bytes(workspace_bytes())
