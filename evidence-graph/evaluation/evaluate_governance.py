"""Avalia a seleção de evidências pela API e agrega medições de revisores."""

import argparse
import hashlib
import http.client
import json
import math
from pathlib import Path
from statistics import median
from time import perf_counter
from urllib.parse import urlsplit

from metrics import divide


HERE = Path(__file__).resolve().parent
CASES_FILE = HERE.parent / "governance" / "scenarios.json"
PUBLIC_ORIGIN = "https://evidentgraph.vercel.app"
ENDPOINT = "/api/governance/ask"
STATUS_ENDPOINT = "/api/governance/status"
CONDITIONS = ("manual", "assistida")
PROVIDERS = ("gemini", "openai", "custom")


def read_json(path):
    data = path.read_bytes()
    return json.loads(data.decode("utf-8")), hashlib.sha256(data).hexdigest()


def valid_ids(value):
    return (
        isinstance(value, list)
        and all(isinstance(item, str) and item for item in value)
        and len(value) == len(set(value))
    )


def validate_tasks(bundle, scenarios):
    if not isinstance(bundle, dict) or bundle.get("schema_version") != "evidentgraph-governance-tasks-1":
        raise ValueError("Versão do arquivo de perguntas desconhecida")
    case_facts = {case["id"]: {fact["id"] for fact in case["facts"]} for case in scenarios["cases"]}
    tasks = bundle.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise ValueError("O arquivo precisa incluir perguntas")
    seen = set()
    for row in tasks:
        if not isinstance(row, dict):
            raise ValueError("Pergunta inválida")
        task_id, case_id, question = (row.get(key) for key in ("id", "case_id", "question"))
        if not all(isinstance(value, str) and value.strip() for value in (task_id, case_id, question)):
            raise ValueError("Cada pergunta precisa de id, case_id e question")
        if task_id in seen or case_id not in case_facts:
            raise ValueError(f"{task_id}: id repetido ou cenário desconhecido")
        seen.add(task_id)
        required, allowed = row.get("required_ids"), row.get("allowed_ids")
        abstention = row.get("expected_abstention")
        if not valid_ids(required) or not valid_ids(allowed) or type(abstention) is not bool:
            raise ValueError(f"{task_id}: referência de IDs ou abstenção inválida")
        if not set(required) <= set(allowed) <= case_facts[case_id]:
            raise ValueError(f"{task_id}: os IDs permitidos devem pertencer ao cenário e conter todos os obrigatórios")
        if (abstention and allowed) or (not abstention and not required):
            raise ValueError(f"{task_id}: use listas vazias apenas quando a abstenção for esperada")
    return tasks


def local_url(value):
    url = urlsplit(value)
    if (
        url.scheme != "http" or url.hostname not in {"127.0.0.1", "localhost"}
        or url.username is not None or url.path not in {"", "/"} or url.query or url.fragment
    ):
        raise ValueError("Use a URL base HTTP de um servidor local, sem caminho ou credenciais")
    if url.port == 0:
        raise ValueError("Porta inválida")
    return url


class APIStatusError(ValueError):
    def __init__(self, status):
        super().__init__(f"HTTP {status}")
        self.status = status


def request_json(url, method, path, timeout, body=None):
    authority = f"{url.hostname}:{url.port}" if url.port else url.hostname
    headers = {"Host": authority, "Origin": f"{url.scheme}://{authority}"}
    if body is not None:
        body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if url.geturl() == PUBLIC_ORIGIN:
        connection = http.client.HTTPSConnection(url.hostname, timeout=timeout)
    else:
        local_url(url.geturl())
        connection = http.client.HTTPConnection("127.0.0.1", url.port, timeout=timeout)
    try:
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        if response.status != 200:
            raise APIStatusError(response.status)
        return json.loads(response.read().decode("utf-8"))
    finally:
        connection.close()


def check_api(
    url, timeout, selection_version, scenarios_sha256, *, provider=None, model=None, reasoning_effort=None,
    demo_scenarios_sha256=None,
):
    try:
        status = request_json(url, "GET", STATUS_ENDPOINT, timeout)
    except (OSError, http.client.HTTPException, ValueError) as error:
        raise ValueError(f"Falha ao consultar a versão do servidor: {error}") from error
    if not isinstance(status, dict):
        raise ValueError("O servidor não confirmou o estado da avaliação")
    if selection_version is not None and status.get("selection_version") != selection_version:
        raise ValueError(
            f"O servidor não confirmou selection_version={selection_version}. Reinicie o servidor atualizado."
        )
    if status.get("scenarios_sha256") != scenarios_sha256:
        raise ValueError("O SHA-256 dos cenários carregados pelo servidor difere do catálogo de referência.")
    verified = {"scenarios_sha256": scenarios_sha256}
    if demo_scenarios_sha256 is not None:
        if status.get("demo_scenarios_sha256") != demo_scenarios_sha256:
            raise ValueError("O SHA-256 do catálogo Stripe e Aurora difere do catálogo de referência.")
        verified["demo_scenarios_sha256"] = demo_scenarios_sha256
    if selection_version is not None:
        verified["selection_version"] = selection_version
    verified_provider = provider if provider is not None else status.get("default_provider")
    providers = status.get("providers")
    configured = {}
    if verified_provider in PROVIDERS and isinstance(providers, list):
        configured = next((
            item for item in providers
            if isinstance(item, dict) and item.get("id") == verified_provider
            and (model is None or item.get("model") == model)
        ), {})
    if model is not None:
        if not configured:
            raise ValueError(f"O servidor não confirmou o modelo configurado {model}.")
        verified.update(provider=verified_provider, configured_model=model)
    configured_effort = configured.get("reasoning_effort")
    if reasoning_effort is not None and configured_effort != reasoning_effort:
        raise ValueError(f"O servidor não confirmou o nível de raciocínio {reasoning_effort}.")
    if isinstance(configured_effort, str) and configured_effort.strip():
        verified.update(provider=verified_provider, configured_reasoning_effort=configured_effort)
    return verified


def call_api(url, task, timeout, provider=None):
    request = {"case_id": task["case_id"], "question": task["question"]}
    if provider is not None:
        request["provider"] = provider
    payload = request_json(url, "POST", ENDPOINT, timeout, body=request)
    if (
        not isinstance(payload, dict) or not valid_ids(payload.get("evidence_ids"))
        or not isinstance(payload.get("model"), str) or not payload["model"].strip()
        or not isinstance(payload.get("message"), str) or not payload["message"].strip()
        or ("provider" in payload and (not isinstance(payload["provider"], str) or not payload["provider"]))
        or ("selection_version" in payload and (
            not isinstance(payload["selection_version"], str) or not payload["selection_version"].strip()
        ))
        or ("reasoning_effort" in payload and (
            not isinstance(payload["reasoning_effort"], str) or not payload["reasoning_effort"].strip()
        ))
    ):
        raise ValueError("Resposta da API fora do contrato")
    return payload


def score_selection(task, evidence_ids):
    selected = set(evidence_ids)
    missing = sorted(set(task["required_ids"]) - selected)
    unexpected = sorted(selected - set(task["allowed_ids"]))
    return {
        "evidence_ids": evidence_ids,
        "abstained": not evidence_ids,
        "selection_correct": not missing and not unexpected,
        "missing_required_ids": missing,
        "unexpected_evidence_ids": unexpected,
    }


def aggregate_api(rows):
    valid = [row for row in rows if "error" not in row]
    answerable = [row for row in rows if not row["expected_abstention"]]
    answered = [row for row in valid if not row["expected_abstention"] and not row["abstained"]]
    selection_correct = sum(row["selection_correct"] for row in answered)
    expected_abstentions = len(rows) - len(answerable)
    correct_abstentions = sum(row["expected_abstention"] and row["abstained"] for row in valid)
    elapsed = [row["api_elapsed_ms"] for row in valid]
    summary = {
        "tasks": len(rows),
        "valid_responses": len(valid),
        "errors": len(rows) - len(valid),
        "answerable_tasks": len(answerable),
        "answered_answerable": len(answered),
        "coverage_answerable": divide(len(answered), len(answerable)),
        "selection_correct": selection_correct,
        "selection_accuracy_answered": divide(selection_correct, len(answered)),
        "selection_success_over_answerable": divide(selection_correct, len(answerable)),
        "abstention_tasks": expected_abstentions,
        "abstentions": sum(row["abstained"] for row in valid),
        "correct_abstentions": correct_abstentions,
        "abstention_success_rate": divide(correct_abstentions, expected_abstentions),
        "answers_on_abstention_tasks": sum(row["expected_abstention"] and not row["abstained"] for row in valid),
        "responses_with_unexpected_evidence": sum(bool(row["unexpected_evidence_ids"]) for row in valid),
        "api_latency_ms": {"median": median(elapsed), "max": max(elapsed)} if elapsed else None,
        "models": sorted({row["model"] for row in valid}),
    }
    versions = {row["selection_version"] for row in valid if "selection_version" in row}
    if versions:
        summary["selection_versions"] = sorted(versions)
    return summary


def run_api(
    tasks, url, timeout, provider=None, required_version=None, *,
    required_model=None, required_reasoning_effort=None, stop_on_admission_failure=False,
):
    rows = []
    stop_status = None
    for task in tasks:
        row = {
            "task_id": task["id"], "case_id": task["case_id"], "expected_abstention": task["expected_abstention"],
            "requested_provider": provider, "responded_provider": None,
        }
        start = perf_counter()
        try:
            payload = call_api(url, task, timeout, provider)
        except (OSError, http.client.HTTPException, ValueError) as error:
            payload = None
            row["error"] = str(error)
            if stop_on_admission_failure and isinstance(error, APIStatusError) and error.status in (429, 503):
                stop_status = error.status
        row["api_elapsed_ms"] = round((perf_counter() - start) * 1_000, 3)
        if payload is not None:
            row["model"] = payload["model"]
            row["responded_provider"] = payload.get("provider")
            if "selection_version" in payload:
                row["selection_version"] = payload["selection_version"]
            if "reasoning_effort" in payload:
                row["reasoning_effort"] = payload["reasoning_effort"]
            if provider is not None and row["responded_provider"] != provider:
                row["error"] = "A API respondeu sem confirmar o provedor solicitado"
            elif required_version is not None and row.get("selection_version") != required_version:
                row["error"] = "A resposta não confirmou a versão de seleção exigida"
            elif required_model is not None and row["model"] != required_model:
                row["error"] = "A resposta não confirmou o modelo configurado exigido"
            elif required_reasoning_effort is not None and row.get("reasoning_effort") != required_reasoning_effort:
                row["error"] = "A resposta não confirmou o nível de raciocínio exigido"
            else:
                row.update(score_selection(task, payload["evidence_ids"]))
        rows.append(row)
        if stop_status is not None:
            break
    result = {"summary": aggregate_api(rows), "results": rows}
    if stop_status is not None:
        result["stopped_on_http"] = stop_status
        result["not_attempted_task_ids"] = [task["id"] for task in tasks[len(rows):]]
    return result


def aggregate_human(bundle, tasks, selected_ids=None):
    rows = bundle.get("trials") if isinstance(bundle, dict) else None
    if not isinstance(rows, list) or not rows:
        raise ValueError("O arquivo humano precisa incluir o array trials")
    seen = set()
    task_ids = {task["id"] for task in tasks}
    selected_ids = task_ids if selected_ids is None else set(selected_ids)
    by_condition = {condition: [] for condition in CONDITIONS}
    for index, row in enumerate(rows, 1):
        if not isinstance(row, dict):
            raise ValueError(f"Ensaio humano {index} inválido")
        reviewer, task, condition, seconds, correct = (
            row.get(key) for key in ("reviewer_id", "task_id", "condition", "seconds", "correct")
        )
        if (
            not all(isinstance(value, str) and value.strip() for value in (reviewer, task, condition))
            or task not in task_ids or condition not in CONDITIONS
            or type(seconds) not in (int, float) or seconds <= 0 or not math.isfinite(seconds)
            or type(correct) is not bool
        ):
            raise ValueError(f"Ensaio humano {index} inválido")
        key = (reviewer, task, condition)
        if key in seen:
            raise ValueError(f"Ensaio humano {index} repete o mesmo revisor, pergunta e condição")
        seen.add(key)
        if task in selected_ids:
            by_condition[condition].append(row)

    summary = {}
    for condition, trials in by_condition.items():
        correct = sum(row["correct"] for row in trials)
        summary[condition] = {
            "trials": len(trials),
            "reviewers": len({row["reviewer_id"] for row in trials}),
            "correct": correct,
            "accuracy": divide(correct, len(trials)),
            "median_seconds": median(row["seconds"] for row in trials) if trials else None,
        }
    return summary


def main(argv=None):
    parser = argparse.ArgumentParser(
        description=__doc__,
        epilog=(
            'O arquivo --human usa {"trials": [{"reviewer_id": "r1", "task_id": "cpf-01", '
            '"condition": "manual", "seconds": 42, "correct": true}]}. Use pseudônimos e '
            'referência de acerto definida antes da revisão. Condições: manual e assistida. '
            'As métricas de tempo de revisão e de latência HTTP têm denominadores próprios.'
        ),
    )
    target = parser.add_mutually_exclusive_group()
    target.add_argument("--base-url", help="URL base do servidor local (padrão http://127.0.0.1:8765)")
    target.add_argument("--public-site", action="store_true", help="Usa a cota normal do EvidentGraph na Vercel")
    parser.add_argument("--tasks", type=Path, default=HERE / "governance_tasks.json", help="Perguntas e referências congeladas em JSON")
    parser.add_argument("--task", metavar="ID", help="Executa apenas a pergunta indicada")
    parser.add_argument("--provider", choices=PROVIDERS, help="Provedor a solicitar e verificar na resposta")
    parser.add_argument(
        "--require-selection-version", metavar="ID",
        help="Confirma a versão de seleção e o hash dos cenários no servidor antes de enviar perguntas",
    )
    parser.add_argument(
        "--require-model", metavar="ID",
        help="Confirma o modelo configurado no servidor antes de enviar perguntas e em cada resposta",
    )
    parser.add_argument(
        "--require-reasoning-effort", metavar="NÍVEL",
        help="Confirma o nível de raciocínio no servidor antes de enviar perguntas e em cada resposta",
    )
    parser.add_argument("--scenarios", type=Path, default=CASES_FILE, help="Catálogo local de referência, igual ao usado pelo servidor")
    parser.add_argument("--demo-scenarios", type=Path, help="Catálogo complementar do assistente no Stripe e no Aurora")
    parser.add_argument("--human", type=Path, help="Tempos e acertos humanos opcionais, em JSON")
    parser.add_argument("--human-only", action="store_true", help="Agrega as medições de --human sem consultar a API")
    parser.add_argument("--timeout", type=float, default=60, help="Limite de espera por pergunta, em segundos")
    parser.add_argument("--out", required=True, type=Path, help="Caminho novo para o relatório JSON")
    args = parser.parse_args(argv)

    try:
        if args.out.exists():
            raise ValueError("O caminho de saída já existe")
        if args.human_only:
            if args.public_site:
                raise ValueError("--human-only não consulta o site público")
            if args.human is None:
                raise ValueError("--human-only exige --human")
            if any(value is not None for value in (
                args.provider, args.require_selection_version, args.require_model, args.require_reasoning_effort,
            )):
                raise ValueError("--human-only não aceita --provider nem opções --require-*")
        else:
            if args.timeout <= 0 or not math.isfinite(args.timeout):
                raise ValueError("O limite de espera precisa ser positivo e finito")
            url = urlsplit(PUBLIC_ORIGIN) if args.public_site else local_url(args.base_url or "http://127.0.0.1:8765")
        task_bundle, tasks_hash = read_json(args.tasks)
        scenarios, case_hash = read_json(args.scenarios)
        demo_hash = None
        if args.demo_scenarios is not None:
            demo_scenarios, demo_hash = read_json(args.demo_scenarios)
            if demo_scenarios.get("schema_version") != "evidentgraph-demo-assistant-1":
                raise ValueError("Versão desconhecida do catálogo Stripe e Aurora")
            cases = scenarios["cases"] + demo_scenarios["cases"]
            if len(cases) != len({case["id"] for case in cases}):
                raise ValueError("Os catálogos precisam de IDs de cenário distintos")
            scenarios = {"cases": cases}
        tasks = validate_tasks(task_bundle, scenarios)
        selected_tasks = tasks if args.task is None else [task for task in tasks if task["id"] == args.task]
        if not selected_tasks:
            raise ValueError(f"Pergunta não encontrada: {args.task}")
        selected_task_ids = [task["id"] for task in selected_tasks]
        report = {
            "schema_version": "evidentgraph-governance-evaluation-1",
            "tasks_sha256": tasks_hash,
            "scenarios_sha256": case_hash,
            "task_scope": task_bundle.get("scope"),
            "selected_task_ids": selected_task_ids,
        }
        if args.public_site:
            report["server"] = PUBLIC_ORIGIN
        if demo_hash is not None:
            report["demo_scenarios_sha256"] = demo_hash
        if args.human:
            trials, trials_hash = read_json(args.human)
            report["human"] = {"source_sha256": trials_hash, "summary": aggregate_human(trials, tasks, selected_task_ids)}

        if not args.human_only:
            if args.require_selection_version is not None and not args.require_selection_version.strip():
                raise ValueError("Informe uma versão de seleção válida")
            if args.require_model is not None and not args.require_model.strip():
                raise ValueError("Informe o identificador do modelo")
            if args.require_reasoning_effort is not None and not args.require_reasoning_effort.strip():
                raise ValueError("Informe o nível de raciocínio")
            if args.require_selection_version or args.require_model or args.require_reasoning_effort or demo_hash or args.public_site:
                report["preflight"] = check_api(
                    url, args.timeout, args.require_selection_version, case_hash, provider=args.provider, model=args.require_model,
                    reasoning_effort=args.require_reasoning_effort, demo_scenarios_sha256=demo_hash,
                )
            report["api"] = run_api(
                selected_tasks, url, args.timeout, args.provider, args.require_selection_version, required_model=args.require_model,
                required_reasoning_effort=args.require_reasoning_effort, stop_on_admission_failure=args.public_site,
            )
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("x", encoding="utf-8", newline="\n") as output:
            json.dump(report, output, ensure_ascii=False, indent=2)
            output.write("\n")
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.error(str(error))
    print(args.out)
    return int(not args.human_only and report["api"]["summary"]["errors"] > 0)


if __name__ == "__main__":
    raise SystemExit(main())
