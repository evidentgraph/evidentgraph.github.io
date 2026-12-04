"""Prepare the API review models from the preserved contracts and local execution records."""

from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path

from build_case import field_at, make_bundle


HERE = Path(__file__).resolve().parent
SITE = HERE.parent / "caso-stripe"
ORDERS = HERE / "examples" / "orders"
SOURCE_PATH = "/evidence-graph/contract-case/examples/orders/"
OUTPUT = SITE / "review-data.js"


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

    versions = []
    for i, source in enumerate(facts["sources"]):
        runs = [r for r in records if r["case_id"] == "subscription-id" and r["api_version"] == source["version"]]
        execution = dict(origin="Simulação", scenario=runs[0]["label"], expectation=outcome(runs[0]["expected"]),
                         runs=[dict(name=names[r["implementation"]], actual=outcome(r["actual"]),
                                    matches=r["matches_expectation"]) for r in runs])
        date, codename = source["version"].split(".", 1)
        label = "/".join(reversed(date.split("-"))) + " · " + codename.capitalize()
        versions.append(release(source, label, facts["replacement_field"] if i else facts["field"],
                                "Assinatura da fatura", execution))
    versions[-1]["changeNote"] = facts["migration_note"]
    return dict(id="stripe", name="Faturas · Stripe", operation="Consulta de fatura", contractOrigin="Público",
                impact=dict(status="Desconhecido", detail="Falta verificar quais integrações usam o campo e se preservam a associação ao atualizar a versão."),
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
                 migration_note="A versão 2.0 remove customer_id e declara buyer_id. A associação ao cliente foi conferida no importador sintético.")
    facts.update(previous=field_at(specs[0], scope, scope["field"]), current=field_at(specs[1], scope, scope["field"]),
                 replacement=field_at(specs[1], scope, facts["replacement_field"]))
    assert facts["previous"]["present"] and not facts["current"]["present"] and facts["replacement"]["present"]
    versions = []
    for source, field, name in zip(sources, [scope["field"], facts["replacement_field"]],
                                   ["Identificador do cliente", "Identificador do comprador"], strict=True):
        runs = []
        for record in records:
            matches = record[source["id"]]["outcome"] == "passed"
            runs.append(dict(name="Revisão " + record["revision"], matches=matches,
                             actual="Conforme o esperado" if matches else "Diverge da expectativa"))
        execution = dict(origin="Simulação", scenario=records[0]["integration"],
                         expectation=records[0]["expectation"], runs=runs)
        versions.append(release(source, source["version"], field, name, execution))
    versions[-1]["changeNote"] = facts["migration_note"]
    review = dict(id="orders", name="Pedidos · Exemplo sintético", operation="Consulta de pedido",
                  contractOrigin="Sintético", versions=versions, impact=dict(status="Desconhecido",
                  detail="Os contratos e o importador são sintéticos. Falta verificar como uma integração em produção se comporta."))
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
