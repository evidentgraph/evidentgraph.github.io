---
name: validar-entrega-evidentgraph
description: Seleciona e executa verificações do EvidentGraph ao implementar ou revisar uma entrega, com comandos por área e registro do aceite, dos resultados e do escopo testado.
---

# Validar entrega do EvidentGraph

Leia as [instruções do projeto](../../../AGENTS.md) e confira a tarefa, o comportamento esperado e o `git status --short --branch`. Se uma revisão independente for útil, dê ao subagente de QA os critérios de aceite e os arquivos relevantes para leitura. O responsável pela implementação avalia os achados e confirma as correções.

## Escolher as verificações

Escolha as linhas ligadas ao comportamento alterado. Os diretórios abaixo partem da raiz do checkout. Use o Python 3.12 ou posterior disponível para o projeto. Em uma tarefa de documentação, confira conteúdo, referências e consistência entre os arquivos afetados. As suítes de laboratório, avaliação e revisão L7 ficam na [branch de continuidade](https://github.com/evidentgraph/evidentgraph.github.io/tree/codex/continuidade-20261109).

| Área | Diretório | Comando ou referência |
| --- | --- | --- |
| Adaptador, consumidor simulado e revisor local | `evidence-graph/core/contract-case` | `python -B -X utf8=0 -m unittest -v test_case test_consumer_demo test_review_change` |
| Captura, autorização e regressões do laboratório | `evidence-graph/core/lab-runtime` | `python -B -m unittest -v test_lab test_adapter test_capture_history test_auth` |
| Experimento de evidências | `evidence-graph/core/evaluation` | `python -B -m unittest -v test_experiment` |
| Inferência delimitada e referência semântica | `evidence-graph/core/evaluation/refinement` | `python -B -m unittest -v test_refinement` |
| Revisão L7 | `evidence-graph/core/review-ui` | `python -B -m unittest -v test_review` |

Para mudanças de interface, confira por HTTP local o caminho que a pessoa usa e os estados relevantes. Sirva a raiz com `python -B -m http.server 8765 --bind 127.0.0.1` ou use outra porta livre e encerre o servidor ao concluir. A [documentação do caso Stripe](../../../evidence-graph/core/contract-case/README.md#verificação) referencia as suítes Node em `core/demo-ui/`, incluindo `test_consumer_demo.cjs`, `test_review_round3.cjs` e `test_review_round4.cjs`. Use as URLs e o diretório de saída externo indicados para a suíte selecionada.

Para validar o navegador do laboratório ou da L7, confira a capacidade com `python -B evidence-graph/core/lab-runtime/check_browser_environment.py` a partir da raiz. Em ambiente com Playwright e Chromium compatíveis e sandbox ativo, use `python -B -m unittest -v test_browser_http test_auth_browser` no laboratório ou `python -B -m unittest -v test_review_http` na revisão. Consulte os workflows de [runtime](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/.github/workflows/evidentgraph-runtime-lab.yml) e [revisão](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/.github/workflows/evidentgraph-review.yml) para os requisitos e os artefatos. Se faltar uma dependência, registre o bloqueio e conclua as verificações disponíveis que cobrem a tarefa.

## Registrar a entrega

- Registre a revisão ou o estado local testado, os comandos com os diretórios e o ambiente relevante, e o resultado de cada verificação. Indique falhas, saltos e limitações. Quando consultar CI, confira o SHA executado. Trate registros anteriores como histórico.
- Vincule os resultados aos critérios de aceite. Diferencie inspeção, simulação, execução local, teste no navegador e validação com usuários. Quando for útil, inclua caminhos ou links de evidências, mantendo material privado fora do Git público.
- Confira novamente `git status --short --branch` e o diff. Preserve alterações alheias à tarefa. Aplique as autorizações definidas nas instruções do projeto para qualquer ação posterior.
