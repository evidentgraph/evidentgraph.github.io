"""Usa palavras em comum como referência offline para a seleção de evidências.

A busca normaliza acentos e pontuação, remove palavras funcionais fixas e
conta termos distintos em comum entre pergunta e fonte. Seleciona todos os
fatos empatados na maior cobertura, na ordem do catálogo. Para responder, o
melhor resultado precisa compartilhar pelo menos dois termos e cobrir ao
menos metade dos termos úteis da pergunta. Os critérios não usam gabaritos.
"""

import argparse
import json
import re
import unicodedata
from pathlib import Path

from evaluate_governance import CASES_FILE, HERE, read_json, score_selection, validate_tasks


METHOD = "eg-lexical-overlap-v1"
# Campos enviados ao modelo na revisão eg-evidence-selection-v2.
CONTEXT_FIELDS = ("attribute", "subjects", "source", "coverage")
STOP_WORDS = frozenset("""
a ao aos as com como da das de do dos e ela elas ele eles em essa essas
esse esses esta estas este estes foi foram ha isso isto ja lhe lhes mais mas
me mesmo minha muito na nas no nos num numa o os ou para pela pelas pelo pelos
por porque qual quais quando que quem se sem seu seus sua suas te tem ter
um uma voce voces
""".split())


def terms(text):
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    plain = "".join(letter for letter in decomposed if not unicodedata.combining(letter))
    return set(re.findall(r"[a-z0-9]+", plain)) - STOP_WORDS


def index_cases(scenarios):
    cases = {}
    for case in scenarios["cases"]:
        entries = []
        for fact in case["facts"]:
            context = fact.get("context")
            if not isinstance(context, dict):
                context = {}
            values = [context[field] for field in CONTEXT_FIELDS if field in context]
            text = " ".join((fact["label"], fact["detail"], json.dumps(values, ensure_ascii=False)))
            entries.append((fact["id"], terms(text)))
        cases[case["id"]] = entries
    return cases


def select(question, facts):
    query = terms(question)
    minimum_overlap = max(2, (len(query) + 1) // 2)
    matches = [(fact_id, len(query & fact_terms)) for fact_id, fact_terms in facts]
    best = max((count for _, count in matches), default=0)
    if best < minimum_overlap:
        return []
    return [fact_id for fact_id, count in matches if count == best]


def evaluate(tasks, scenarios):
    cases = index_cases(scenarios)
    rows = []
    for task in tasks:
        selected = select(task["question"], cases[task["case_id"]])
        rows.append({
            "task_id": task["id"],
            "case_id": task["case_id"],
            "expected_abstention": task["expected_abstention"],
            **score_selection(task, selected),
        })
    answerable = [row for row in rows if not row["expected_abstention"]]
    unanswerable = [row for row in rows if row["expected_abstention"]]
    summary = {
        "tasks": len(rows),
        "answerable_tasks": len(answerable),
        "answered_answerable": sum(not row["abstained"] for row in answerable),
        "selection_correct": sum(row["selection_correct"] for row in answerable),
        "abstention_tasks": len(unanswerable),
        "correct_abstentions": sum(row["abstained"] for row in unanswerable),
        "answers_on_abstention_tasks": sum(not row["abstained"] for row in unanswerable),
        "responses_with_unexpected_evidence": sum(bool(row["unexpected_evidence_ids"]) for row in rows),
    }
    return {"summary": summary, "results": rows}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tasks", type=Path, default=HERE / "governance_relevance_tasks.json")
    parser.add_argument("--scenarios", type=Path, default=CASES_FILE)
    parser.add_argument("--out", type=Path, required=True, help="Caminho novo para o relatório JSON")
    args = parser.parse_args(argv)

    try:
        bundle, tasks_hash = read_json(args.tasks)
        scenarios, scenarios_hash = read_json(args.scenarios)
        tasks = validate_tasks(bundle, scenarios)
        report = {
            "schema_version": "evidentgraph-governance-lexical-1",
            "method": METHOD,
            "tasks_sha256": tasks_hash,
            "scenarios_sha256": scenarios_hash,
            "task_scope": bundle.get("scope"),
            "selected_task_ids": [task["id"] for task in tasks],
            "lexical": evaluate(tasks, scenarios),
        }
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("x", encoding="utf-8", newline="\n") as output:
            json.dump(report, output, ensure_ascii=False, indent=2)
            output.write("\n")
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.error(str(error))
    print(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
