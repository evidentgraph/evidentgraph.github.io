---
name: validar-entrega-evidentgraph
description: Seleciona e executa verificações do EvidentGraph ao implementar ou revisar uma entrega, com comandos por área e registro do aceite, dos resultados e do escopo testado.
---

# Validar entrega do EvidentGraph

Leia as [instruções do projeto](../../../AGENTS.md). Confira a tarefa, o comportamento esperado, as fontes e o `git status --short --branch`. Se uma revisão independente for útil, dê ao subagente de QA os critérios de aceite e os arquivos da tarefa para leitura. A pessoa ou o agente responsável pela implementação avalia os achados e confirma as correções.

## Escolher as verificações

Use as linhas ligadas ao comportamento alterado. Os diretórios partem da raiz do checkout. Use Python 3.12 ou posterior. Para documentação, confira conteúdo, links, exemplos de comando e coerência com código e fontes.

| Área | Diretório | Comando ou referência |
| --- | --- | --- |
| Contratos, leitor simulado e revisor | `evidence-graph/contract-case` | `python -B -X utf8=0 -m unittest -v test_case test_consumer_demo test_review_change` |
| Modelo Aurora | `evidence-graph/demo-data` | `python -B -m unittest -v test_model` |
| Interface pública | `evidence-graph/demo-ui` | Consulte os [testes de interface](../../../evidence-graph/demo-ui/README.md) e a [verificação do caso público](../../../evidence-graph/contract-case/README.md#verificação). |
| Captura, autorização e regressões | `evidence-graph/lab-runtime` | `python -B -m unittest -v test_lab test_adapter test_capture_history test_auth` |
| Governança integrada | Raiz | `python -B -m unittest discover -s evidence-graph/governance` e `python -B -m unittest discover -s evidence-graph/evaluation -p test_evaluate_governance.py` |
| Experimento de evidências | `evidence-graph/evaluation` | `python -B -m unittest -v test_experiment` |
| Inferência e referência semântica | `evidence-graph/evaluation/refinement` | `python -B -m unittest -v test_refinement` |
| Revisão L7 | `evidence-graph/review-ui` | `python -B -m unittest -v test_review` |

As suítes do laboratório, da avaliação e da L7 usam os [requisitos do laboratório](../../../evidence-graph/lab-runtime/requirements.txt). Instale-os em um ambiente virtual ao preparar uma execução. Para mudanças nas páginas públicas, sirva a raiz com `python -B -m http.server 8765 --bind 127.0.0.1`, ou use outra porta livre. Confira por HTTP a rota e os estados relevantes e encerre o servidor ao terminar. As suítes Node do caso público informam as URLs e o diretório de saída esperado.

O [workflow das demonstrações públicas](../../../.github/workflows/evidentgraph-public-demos.yml) verifica os manifestos de Stripe e da marca no Linux e no Windows, onde o checkout usa `core.autocrlf=true`. Ele testa o modelo Aurora e roda `demo-ui/test_review_round4.cjs` via HTTP em loopback, com Playwright 1.57.0 e o sandbox do Chromium ativo. Ele cobre as páginas de Aurora e Stripe com consumidor simulado e retém os resultados e capturas por sete dias.

Para validar o navegador do laboratório ou da L7, use o Playwright e o Chromium correspondentes em uma plataforma suportada, com sandbox ativo. Na raiz rode `python -B evidence-graph/lab-runtime/check_browser_environment.py`. Depois rode `python -B -m unittest -v test_browser_http test_auth_browser` no laboratório ou `python -B -m unittest -v test_review_http` na L7. Os workflows de [runtime](../../../.github/workflows/evidentgraph-runtime-lab.yml) e [revisão](../../../.github/workflows/evidentgraph-review.yml) registram o ambiente e os artefatos de teste. Se faltar uma dependência, registre o bloqueio e faça as verificações disponíveis para a tarefa.

## Registrar a entrega

- Registre a revisão ou o estado local testado, os comandos com os diretórios e o ambiente relevante, e o resultado de cada verificação. Indique falhas, saltos e limitações. Quando consultar CI, confira o SHA executado. Use resultados históricos como referência datada.
- Vincule os resultados aos critérios de aceite. Identifique quais evidências vêm de inspeção, simulação, execução local, teste no navegador ou validação com usuários. Use referências verificáveis e mantenha conteúdo privado fora do Git público.
- Confira novamente `git status --short --branch` e o diff. Preserve alterações alheias à tarefa. Aplique as autorizações das instruções do projeto para cada ação posterior.
