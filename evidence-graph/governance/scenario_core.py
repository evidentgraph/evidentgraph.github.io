"""Derive the public governance cases from local synthetic inputs."""

import argparse
import json
from pathlib import Path


HERE = Path(__file__).resolve().parent
SCHEMA_VERSION = "evidentgraph-governance-1"


def fact(fact_id, label, detail, *, attribute, subjects, records, scope_sources=()):
    """Scope sources identify subjects. Only applicable records count toward coverage."""
    recorded_sources = [kind for kind, value in records if value is not None]
    if not recorded_sources:
        coverage = "unknown"
    elif len(recorded_sources) == len(records):
        coverage = "recorded"
    else:
        coverage = "partial"
    return {
        "id": fact_id,
        "label": label,
        "detail": detail,
        "context": {
            "attribute": attribute,
            "subjects": subjects,
            "source": list(dict.fromkeys([*scope_sources, *recorded_sources])),
            "coverage": coverage,
        },
    }


def cpf_case(source):
    initiator = source["initiator"]
    effective = source["effective_identity"]
    agent = source["agent"]
    service = source["service"]
    model = source["model"]
    field = source["field"]
    policy = source.get("read_policy", {})
    observations = source.get("observations", {})
    initiator_access = policy.get(initiator)
    effective_access = policy.get(effective)
    decisions = {True: "permitida", False: "negada", None: "UNKNOWN"}

    if initiator_access is None or effective_access is None:
        gap = "UNKNOWN. Falta uma decisão de política para comparar as duas identidades."
    elif initiator_access != effective_access:
        gap = "As duas identidades recebem decisões de leitura diferentes para o mesmo campo."
    else:
        gap = "As duas identidades recebem a mesma decisão de leitura para o campo."

    events = {
        "attempt": (
            "Tentativa de leitura", "O agente tentou consultar o campo.",
            "O registro informa que o agente não tentou consultar o campo.",
            f"Ocorrência da tentativa de consultar o campo {field} pelo agente.",
            [agent, service, field],
        ),
        "read": (
            "Leitura do campo", "O serviço retornou o campo ao agente.",
            "O registro informa que o serviço não retornou o campo.",
            f"Ocorrência do retorno do campo {field} pelo serviço ao agente.",
            [service, agent, field],
        ),
        "send": (
            "Envio ao modelo", f"O registro indica envio do campo ao modelo {model}.",
            "O registro informa que o campo não foi enviado ao modelo.",
            f"Ocorrência do envio do campo {field} do agente ao modelo.",
            [agent, model, field],
        ),
    }
    facts = [
        fact(
            "policy-initiator", "Permissão de quem iniciou",
            f"Leitura de {field} por {initiator}: {decisions[initiator_access]}.",
            attribute=f"Decisão de política para leitura do campo {field} pela identidade iniciadora.",
            subjects=[initiator, field],
            records=[("policy", initiator_access)],
        ),
        fact(
            "policy-effective", "Permissão da identidade efetiva",
            f"Leitura de {field} por {effective}: {decisions[effective_access]}.",
            attribute=f"Decisão de política para leitura do campo {field} pela identidade efetiva.",
            subjects=[effective, field],
            records=[("policy", effective_access)],
        ),
        fact(
            "permission-gap", "Divergência de permissão", gap,
            attribute=f"Diferença entre as decisões de política para leitura do campo {field} pelas duas identidades.",
            subjects=[initiator, effective, field],
            records=[("policy", initiator_access), ("policy", effective_access)],
        ),
    ]
    for event, (label, recorded_yes, recorded_no, attribute, subjects) in events.items():
        observation = {
            True: recorded_yes, False: recorded_no,
            None: "UNKNOWN. O cenário não contém registro para esta etapa.",
        }
        occurred = observations.get(event)
        facts.append(fact(
            event, label, observation[occurred],
            attribute=attribute,
            subjects=subjects,
            records=[("observation", occurred)],
        ))

    return {
        "id": "cpf",
        "title": "Leitura de CPF por um agente",
        "question": "Quem podia ler o campo CPF e quais etapas ficaram registradas?",
        "summary": (
            "O cenário usa somente o nome do campo CPF. "
            "Os registros simulados distinguem permissão, tentativa, leitura e envio ao modelo."
        ),
        "asset_ids": [agent, effective, service, model],
        "facts": facts,
    }


def model_case(source):
    primary = source["primary"]
    services = {
        service_id: record for service_id, record in sorted(source.get("services", {}).items())
        if record["primary"] == primary
    }
    availability = {
        True: f"O registro do cenário mostra {primary} disponível.",
        False: f"O registro do cenário mostra {primary} indisponível.",
        None: f"UNKNOWN. O cenário não contém registro de disponibilidade para {primary}.",
    }
    affected = [service_id for service_id, row in services.items() if row.get("primary_failure") is True]
    unverified = [service_id for service_id, row in services.items() if row.get("primary_failure") is None]
    impact = [f"Falha na chamada ao modelo primário registrada em {', '.join(affected)}."] if affected else []
    if unverified:
        impact.append(f"UNKNOWN para {', '.join(unverified)}. Há dependência declarada sem resultado de chamada registrado.")
    if not impact:
        impact.append(
            "O registro informa que as chamadas dos serviços declarados foram concluídas sem falha."
            if services else "UNKNOWN. Faltam dependências declaradas para avaliar os serviços."
        )
    available = source.get("availability", {}).get(primary)
    facts = [
        fact(
            "availability", "Disponibilidade do modelo primário", availability[available],
            attribute="Estado de disponibilidade do modelo primário.",
            subjects=[primary],
            records=[("observation", available)],
        ),
        fact(
            "affected-services", "Serviços afetados", " ".join(impact),
            attribute="Ocorrência de falha na chamada ao modelo primário por serviço com dependência declarada.",
            subjects=[primary, *services],
            records=[("observation", row.get("primary_failure")) for row in services.values()],
            scope_sources=["configuration"] if services else [],
        ),
    ]
    outcomes = {
        True: "O teste registrado completou a tarefa com a alternativa.",
        False: "O teste registrado falhou ao executar a tarefa com a alternativa.",
        None: "UNKNOWN. Falta um teste registrado para saber se a alternativa completou a tarefa.",
    }
    fallback_models = []
    for service_id, row in services.items():
        fallback = row.get("fallback") or None
        if fallback:
            fallback_models.append(fallback)
        configured = f"Alternativa declarada: {fallback}." if fallback else "Sem alternativa registrada na configuração."
        completed = row.get("fallback_completed")
        facts.append(fact(
            f"fallback-{service_id}", f"Fallback de {service_id}", f"{configured} {outcomes[completed]}",
            attribute="Identidade do modelo alternativo configurado e conclusão da tarefa no teste dessa alternativa.",
            subjects=[service_id, fallback] if fallback else [service_id],
            records=[("configuration", fallback), ("test", completed)],
        ))

    return {
        "id": "modelo",
        "title": "Indisponibilidade de um modelo",
        "question": "Quais serviços dependeram do modelo e o fallback completou a tarefa?",
        "summary": "O cenário simula dependências, registros de disponibilidade e resultados de testes de fallback.",
        "asset_ids": list(dict.fromkeys([source["agent"], primary, *fallback_models, *services])),
        "facts": facts,
    }


def model_change_case(source):
    agent = source["agent"]
    service = source["service"]
    previous = source["previous_model"]
    planned = source["planned_model"]
    target = source["target_environment"]
    runtime = source.get("runtime", {})
    acceptance = source.get("acceptance", {})
    assets = [agent, service, previous, planned]

    facts = [fact(
        "planned-model", f"Modelo declarado para {target}",
        f"A configuração da mudança em {target} declara trocar {previous} por {planned} para {agent}.",
        attribute=f"Mudança de modelo declarada para {agent} em {target}.",
        subjects=[agent, service, previous, planned, target],
        records=[("configuration", planned)],
    )]
    for scope, environment in (("production", "produção"), ("staging", "homologação")):
        observed = runtime.get(environment)
        if observed:
            assets.append(observed)
        observation_detail = (
            f"Uma execução registrada em {environment} após a mudança usou {observed}."
            if observed else f"UNKNOWN. Falta registro do modelo executado em {environment} após a mudança."
        )
        facts.append(fact(
            f"runtime-{scope}", f"Modelo observado em {environment}", observation_detail,
            attribute=f"Identidade do modelo observado em uma execução de {agent} em {environment} após a mudança.",
            subjects=[agent, service, environment, *([observed] if observed else [])],
            records=[("observation", observed)],
        ))
        acceptance_record = acceptance.get(environment, {})
        completed = acceptance_record.get("completed") if acceptance_record.get("model") == planned else None
        outcomes = {
            True: f"O teste registrado em {environment} concluiu a tarefa com {planned}.",
            False: f"O teste registrado em {environment} falhou ao executar a tarefa com {planned}.",
            None: f"UNKNOWN. Falta teste registrado para saber se {planned} concluiu a tarefa em {environment}.",
        }
        facts.append(fact(
            f"acceptance-{scope}", f"Teste com o novo modelo em {environment}", outcomes[completed],
            attribute=f"Conclusão da tarefa de {service} no teste com {planned} em {environment} após a mudança.",
            subjects=[service, agent, planned, environment],
            records=[("test", completed)],
        ))

    return {
        "id": "troca-modelo",
        "title": "Troca de modelo em produção",
        "question": "Qual modelo foi declarado para produção e qual foi observado na execução nesse ambiente?",
        "summary": (
            "A mudança de modelo é fictícia. Os registros mostram a configuração e as execuções observadas "
            "em produção e homologação na janela após a mudança."
        ),
        "asset_ids": list(dict.fromkeys(assets)),
        "facts": facts,
    }


def revocation_case(source):
    agent = source["agent"]
    identity = source["effective_identity"]
    service = source["service"]
    model = source["model"]
    field = source["field"]
    environment = source["environment"]
    policy = source.get("read_policy", {})
    reads = source.get("reads", {})
    facts = []
    decisions = {True: "permitida", False: "negada", None: "UNKNOWN"}
    for phase, time, source_kind in (("before", "antes da", "observation"), ("after", "após a", "test")):
        decision = policy.get(phase)
        facts.append(fact(
            f"read-policy-{phase}", f"Política de leitura {time} revogação",
            f"Leitura de {field} por {identity} {time} mudança em {environment}: {decisions[decision]}.",
            attribute=f"Decisão de política de leitura do campo {field} {time} mudança em {environment}.",
            subjects=[identity, field, service, environment],
            records=[("policy", decision)],
        ))

        read = reads.get(phase)
        outcome = {
            "returned": f"O serviço retornou o campo {field} ao agente na consulta de {identity}.",
            "denied": f"O serviço negou a consulta de {identity} ao campo {field}.",
            None: "UNKNOWN. Falta um registro sobre o resultado da consulta.",
        }
        label = "Leitura antes da revogação" if phase == "before" else "Teste de leitura após a revogação"
        facts.append(fact(
            f"read-{phase}", label, f"Em {environment}, {time} mudança: {outcome[read]}",
            attribute=f"Resultado registrado da consulta de {identity} ao campo {field} {time} mudança em {environment}.",
            subjects=[agent, identity, service, field, environment],
            records=[(source_kind, read)],
        ))

    send = source.get("send_after")
    send_outcomes = {
        True: f"O registro informa que o campo {field} foi enviado a {model} após a mudança em {environment}.",
        False: f"O registro informa que o campo {field} não foi enviado a {model} após a mudança em {environment}.",
        None: f"UNKNOWN. Falta registro do envio do campo {field} a {model} após a mudança em {environment}.",
    }
    facts.append(fact(
        "send-after", "Envio ao modelo após a revogação", send_outcomes[send],
        attribute=f"Ocorrência do envio do campo {field} do agente ao modelo após a mudança em {environment}.",
        subjects=[agent, model, field, environment],
        records=[("observation", send)],
    ))
    return {
        "id": "revogacao",
        "title": "Revogação de leitura de CPF",
        "question": "O que a política passou a determinar e o que aconteceu no teste de leitura após a revogação?",
        "summary": (
            "Em produção simulada, a mesma identidade consulta o mesmo campo antes e após a mudança. "
            "O cenário usa somente o nome do campo CPF."
        ),
        "asset_ids": [agent, identity, service, model],
        "facts": facts,
    }


def build_scenarios(inputs):
    cases = [cpf_case(inputs["cpf"]), model_case(inputs["modelo"])]
    if "troca_modelo" in inputs:
        cases.append(model_change_case(inputs["troca_modelo"]))
    if "revogacao" in inputs:
        cases.append(revocation_case(inputs["revogacao"]))
    return {"schema_version": SCHEMA_VERSION, "cases": cases}


def render(inputs):
    return json.dumps(build_scenarios(inputs), ensure_ascii=False, indent=2) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inputs", type=Path, default=HERE / "scenario_inputs.json")
    parser.add_argument("--out", type=Path, default=HERE / "scenarios.json")
    args = parser.parse_args()
    inputs = json.loads(args.inputs.read_text(encoding="utf-8"))
    args.out.write_text(render(inputs), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
