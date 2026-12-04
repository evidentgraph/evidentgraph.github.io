"""Build the assistant's Stripe and Aurora catalog from the published demo records."""

import base64
from collections import defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import urlencode


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STRIPE_CONTRACT = "evidence-graph/caso-stripe/case-bundle.json"
STRIPE_RUNS = "evidence-graph/caso-stripe/demo/result.json"
AURORA_DATA = "evidence-graph/preview-m2/data.js"
SCHEMA = "evidentgraph-demo-assistant-1"
IMPACT_LABELS = {
    "INCOMPATIBILITY": "Incompatibilidade de contrato",
    "POSSIBLE": "Impacto possível",
    "INCONCLUSIVE": "Inconclusivo",
    "NO_INCOMPATIBILITY": "Nenhuma incompatibilidade identificada no contrato avaliado",
}
ACTIVITY_LABELS = {
    "OBSERVED": "Caminho observado",
    "NOT_OBSERVED": "Não observado no período",
    "UNKNOWN": "Cobertura insuficiente",
}
FAMILY_LABELS = {
    "config": "configuration",
    "code": "contract",
    "lineage": "lineage",
    "runtime": "observation",
    "authorization": "policy",
}


def route(destination, fragment="", **params):
    query = urlencode(params)
    return destination + ("?" + query if query else "") + ("#" + fragment if fragment else "")


def fact(id_, label, detail, href, attribute, subjects, sources, coverage="recorded"):
    return {
        "id": id_,
        "label": label,
        "detail": detail,
        "href": href,
        "context": {"attribute": attribute, "subjects": subjects, "source": sources, "coverage": coverage},
    }


def stripe_outcome(outcome):
    status = outcome["status"]
    if status == "LINKED":
        return f'assinatura associada ({outcome["subscription_id"]})'
    return {"NO_SUBSCRIPTION": "sem assinatura", "REVIEW": "revisão necessária"}[status]


def stripe_scenarios(bundle, simulation):
    contract = bundle["provenance"]["facts"]
    if (
        not contract["previous"]["present"] or contract["current"]["present"]
        or not contract["replacement"]["present"] or not simulation["synthetic"]
        or simulation["external_api_called"]
    ):
        raise ValueError("Os registros do caso Stripe mudaram. Revise as afirmações do catálogo.")

    versions = {record["id"]: record["version"] for record in contract["sources"]}
    api = f'{contract["method"]} {contract["endpoint"]}'
    field = ".".join(contract["field"])
    replacement = ".".join(contract["replacement_field"])
    runs_by_example = defaultdict(list)
    for run in simulation["runs"]:
        runs_by_example[run["case_id"]].append(run)

    for example, runs in runs_by_example.items():
        stripe_view = {"eg_view": "analysis", "eg_change": "CASE-001", "eg_example": example}
        before_href = route("/stripe/", "contractComparison", **stripe_view, eg_version=versions["before"])
        contract_href = route("/stripe/", "contractComparison", **stripe_view, eg_version=versions["after"])
        runs_href = route("/stripe/", "consumerDemo", **stripe_view)
        facts = [
            fact("contract-before", "Contrato anterior", (
                f'O contrato público de {api} na versão {versions["before"]} declarava {field} como campo '
                f'{"obrigatório" if contract["previous"]["required"] else "opcional"} da resposta JSON '
                f'{contract["response_status"]}.'
            ), before_href, "Presença e obrigatoriedade do campo no contrato anterior", [api, field], ["contract"]),
            fact("contract-after", "Contrato posterior", (
                f'O contrato público de {api} na versão {versions["after"]} deixou de declarar {field} no mesmo '
                f'objeto da resposta JSON {contract["response_status"]}. A referência aparece em {replacement}.'
            ), contract_href, "Caminho do campo no contrato posterior", [api, field, replacement], ["contract"]),
            fact("migration-documentation", "Orientação do changelog da Stripe", (
                contract["migration_note"]
            ), contract_href, "Condição para acessar a referência no caminho documentado", [api, replacement], ["documentation"]),
            fact("real-impact-unknown", "Cobertura de integrações reais", (
                f'A cobertura de consumidores reais está marcada como {simulation["real_consumer_coverage"]} e '
                f'o funcionamento em integrações reais como {simulation["real_consumer_runtime"]}. '
                'As execuções usam leitores locais e recortes sintéticos das respostas.'
            ), runs_href, "Cobertura e teste de consumidores reais", [api, "integrações reais"], [], "unknown"),
        ]
        for run in runs:
            stage, implementation = run["stage"], run["implementation"]
            reader = {"legacy": "Leitor antigo", "migrated": "Leitor adaptado"}[implementation]
            stage_name = {"before": "contrato anterior", "after": "contrato novo"}[stage]
            observed = (
                "a execução registrou uma exceção"
                if run["exception"] else
                f'obteve {stripe_outcome(run["actual"])} e terminou sem exceção'
            )
            comparison = "conferiu" if run["matches_expectation"] else "divergiu"
            facts.append(fact(
                f"{stage}-{implementation}", f"{reader} com o {stage_name}",
                f'No exemplo sintético “{run["label"]}”, o {reader.lower()} com a versão {run["api_version"]} '
                f'{observed}. O resultado {comparison} com a expectativa '
                f'de {stripe_outcome(run["expected"])}.',
                runs_href, "Resultado do leitor e comparação com a expectativa do exemplo",
                [run["label"], reader, run["api_version"]], ["test"],
            ))

        label = runs[0]["label"]
        yield {
            "id": f"stripe-{example}",
            "scope": "stripe",
            "title": f"Caso Stripe · {label}",
            "question": f"Qual foi o resultado do leitor antigo com o contrato Basil no exemplo {label}?",
            "summary": "Contratos públicos preservados e execuções locais do leitor sobre o exemplo selecionado.",
            "facts": facts,
        }


def consumer_detail(review, consumer, change, evidence_by_id, team_by_id):
    name = consumer["name"]
    target = change["target"]
    field = change["field"]
    evidence = [evidence_by_id[evidence_id] for evidence_id in consumer["evidence_ids"]]
    contract_requires_field = field and any(
        source["claim"] == "consumer_fields"
        and source["subject"] == consumer["consumer"]
        and source["target"] == target
        and field in source["details"].get("required_fields", ())
        for source in evidence
    )
    impact, activity = consumer["impact"], consumer["activity"]
    detail = [
        f'Em {change["id"]}, a revisão sintética registrou para {name} '
        f'“{IMPACT_LABELS[impact]}” ({impact}) e “{ACTIVITY_LABELS[activity]}” ({activity}).'
    ]
    if impact == "INCOMPATIBILITY" and contract_requires_field:
        detail.append(f"O contrato de consumo avaliado exige o campo {field} que a mudança propõe remover.")
    if impact == "NO_INCOMPATIBILITY":
        detail.append("A conclusão está restrita ao contrato avaliado.")
    detail.extend(consumer["limitations"])
    detail.append(f'Equipe responsável: {team_by_id[consumer["owner"]]}.')
    detail.append(f'Próxima verificação registrada: {consumer["next_step"]}.')
    sources = sorted({FAMILY_LABELS[source["family"]] for source in evidence})
    href = route(
        "/aurora/", **review, eg_detailKind="consumer", eg_detail=consumer["consumer"]
    )
    return fact(
        f'consumer-{consumer["consumer"]}', name, " ".join(detail), href,
        "Classificação de impacto, atividade, limitações, equipe e próxima verificação do consumidor",
        [change["id"], consumer["consumer"], name, target], sources,
        "partial" if consumer["limitations"] else "recorded",
    )


def aurora_scenarios(dataset):
    if not dataset["synthetic"] or not all(result["synthetic"] for result in dataset["results"]):
        raise ValueError("O catálogo Aurora deve usar somente o demonstrador sintético.")
    assets = {asset["id"]: asset["name"] for asset in dataset["assets"]}
    evidence = {row["id"]: row for row in dataset["evidence"]}
    teams = {team["id"]: team["name"] for team in dataset["teams"]}
    for result in dataset["results"]:
        change = result["change"]
        review = {"eg_view": "analysis", "eg_change": change["id"], "eg_open": change["id"]}
        target = assets[change["target"]]
        operation = {
            "remove_field": f'remover o campo {change["field"]} de {target}',
            "retire": f"desativar {target}",
        }[change["operation"]]
        change_id = change["id"]
        href = route("/aurora/", **review)
        consumers = result["consumers"]
        facts = [
            fact("change", "Mudança em revisão", (
                f'Em {change_id}, a proposta simulada é {operation}. '
                f'A revisão usa as versões {change["before_version"]} e {change["after_version"]} no ambiente de demonstração.'
            ), href, "Operação proposta, versões analisadas e recurso alterado", [change_id, target], ["configuration"]),
            fact("coverage", "Limites da revisão", (
                f'O recorte sintético de {change_id} lista {len(consumers)} '
                f'{"consumidor" if len(consumers) == 1 else "consumidores"} e considera a janela '
                f'de {change["window_start"]} a {change["window_end"]}. {result["scope_note"]}'
            ), href, "Consumidores conhecidos no recorte e janela de observação", [change_id, target], ["configuration"], "partial"),
        ]
        facts.extend(consumer_detail(review, consumer, change, evidence, teams) for consumer in consumers)
        question = "Quais classificações de impacto e de atividade a revisão registrou para os consumidores deste recorte?"
        yield {
            "id": f"aurora-{change_id}",
            "scope": "aurora",
            "title": f"Grupo Aurora · {change_id} · {target}",
            "question": question,
            "summary": "Resultados sintéticos e evidências da mudança selecionada no Grupo Aurora.",
            "facts": facts,
        }


def orders_scenarios(bundle):
    case = bundle["provenance"]
    contract = case["facts"]
    api = f'{contract["method"]} {contract["endpoint"]}'
    for version in case["review"]["versions"]:
        tag = version["tag"]
        href = route("/stripe/", "contractComparison", eg_api="orders", eg_view="analysis", eg_version=tag)
        record = version["execution"]
        facts = [fact("field", "Campo documentado", f'O contrato sintético {tag} declara {version["field"]} na resposta de {api}.',
                      href, "Campo da resposta nesta versão", [api, version["field"], tag], ["contract"])]
        for index, run in enumerate(record["runs"]):
            facts.append(fact(f"run-{index}", run["name"],
                              f'Na simulação de {record["scenario"]} com {tag}, {run["name"]} teve o resultado “{run["actual"]}”. A expectativa era “{record["expectation"]}”.',
                              href, "Resultado registrado da execução sintética", [record["scenario"], run["name"], tag], ["test"]))
        facts.append(fact("real-impact", "Impacto em produção", case["review"]["impact"]["detail"], href,
                          "Cobertura da execução em produção", [api, "integrações reais"], [], "unknown"))
        yield {"id": "orders-" + tag, "scope": "orders", "title": f"Pedidos · versão {tag}",
               "question": f"Qual foi o resultado de cada revisão do importador na versão {tag}?",
               "summary": "Contratos e execuções sintéticos de um importador de pedidos.", "facts": facts}


def build_catalog(root=ROOT):
    inputs = {
        path: (root / path).read_bytes()
        for path in (STRIPE_CONTRACT, STRIPE_RUNS, AURORA_DATA)
    }
    packed_data = re.search(rb'window\.EG_PACKED = "([A-Za-z0-9+/=]+)";', inputs[AURORA_DATA])
    if not packed_data:
        raise ValueError("Não foi possível localizar o catálogo publicado do Grupo Aurora.")
    aurora = json.loads(gzip.decompress(base64.b64decode(packed_data.group(1), validate=True)))
    workspace_path = "evidence-graph/caso-stripe/review-data.js"
    inputs[workspace_path] = (root / workspace_path).read_bytes()
    workspace_json = inputs[workspace_path].split(b"window.EGReviewData = ", 1)[1].rstrip().removesuffix(b";")
    return {
        "schema_version": SCHEMA,
        "sources": [{"file": path, "sha256": sha256(content).hexdigest()} for path, content in inputs.items()],
        "cases": [
            *stripe_scenarios(json.loads(inputs[STRIPE_CONTRACT]), json.loads(inputs[STRIPE_RUNS])),
            *aurora_scenarios(aurora),
            *orders_scenarios(json.loads(workspace_json)["orders"]),
        ],
    }


def catalog_bytes():
    return (json.dumps(build_catalog(), ensure_ascii=False, indent=2) + "\n").encode("utf-8")


if __name__ == "__main__":
    (HERE / "demo-scenarios.json").write_bytes(catalog_bytes())
