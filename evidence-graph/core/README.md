# EvidentGraph — Core

O Core reúne o modelo de evidências, a revisão de mudanças, as demonstrações e o laboratório. O [README da raiz](../../README.md) é a entrada pública. O [índice técnico](docs/00_START_HERE.md) liga o estado atual aos registros datados e aos testes.

## Problema e recorte

Quem precisa revisar a remoção de um campo de API quer saber quais consumidores podem depender dele, o que sustenta essa relação e quais verificações ainda faltam. O público inicial é uma hipótese de pesquisa. Equipes de software e plataforma revisam mudanças, responsáveis por consumidores verificam suas integrações e responsáveis pelas fontes podem autorizar o acesso necessário. Segmento, comprador, adoção, tempo poupado e disposição a pagar continuam em avaliação.

A hipótese de pesquisa é que correlacionar configuração e metadados, código e contratos, autorização, lineage e runtime melhora a análise de dependências, alcance e impacto. O modelo organiza as evidências em três perguntas.

- **CAN IT?** Uma aplicação ou identidade pode alcançar determinado recurso sob condições conhecidas?
- **DID IT?** O caminho foi observado em determinada execução e janela?
- **WHAT BREAKS?** O que pode ser afetado por uma mudança e que conclusão a evidência sustenta?

A interface pública prioriza a terceira pergunta. A [visão de produto e UX](docs/12_PRODUCT_UX_VISION.md) registra a sequência de delimitar a mudança, examinar consequências e responsáveis, registrar verificações e exportar o recorte. O grafo e a lista mantêm o contexto dessa revisão.

## O que está implementado

| Parte | Implementação e escopo |
| --- | --- |
| [Caso Stripe](../caso-stripe/README.md) | Compara versões públicas de `GET /v1/invoices/{invoice}`. O campo opcional `subscription` aparece no contrato Acacia e deixa de constar no mesmo objeto em Basil. A orientação pública indica conferir `parent` e seu tipo antes de ler `parent.subscription_details.subscription`. Um leitor próprio pode terminar sem erro e perder a associação. O leitor adaptado preserva a associação nas entradas cobertas e pede revisão dos casos insuficientes. A página apresenta os resultados gravados de nove cenários, com 23 registros de execução. |
| [Grupo Aurora](../preview-m2/README.md) | Catálogo sintético de 240 ativos e 512 relações. Os três cenários cobrem remoção de campo de API, mudança na saída de previsão de demanda e desativação proposta de uma API legada. Grafo/lista, inventário, análise, notas locais e exportação compõem a jornada. |
| [Adaptador de contratos][adaptador] | Scripts Python validam dois contratos OpenAPI versionados e o campo selecionado. Preparam um caso demonstrável ou emitem revisão local em Markdown/JSON com `review_change.py`. A descoberta de consumidores reais permanece em aberto. |
| [Laboratório L1–L5][laboratorio] | Python/FastAPI, HTTPX/Uvicorn, SQLite e OpenTelemetry manual em ambiente local. Capturas de execuções, comparação histórica e autorização por política local delimitada. |
| [Experimentos L6][l6] e [revisão L7][l7] | Avaliação de fontes e análise limitada de código Python por AST. A interface de revisão distingue indícios, inferências sob hipóteses e resultados de testes registrados. |

O site em GitHub Pages é HTML, CSS e JavaScript estáticos com identidade Fenda. Scripts Python preparam dados, casos, evidências e resultados versionados. O navegador faz navegação, filtros, inspeção de fontes e exportação. O laboratório executável fica separado dos dados sintéticos das demonstrações. Os testes têm requisitos por área, entre Python, Node/DOM e Playwright. As opções da [arquitetura conceitual](docs/05_ARCHITECTURE.md) orientam hipóteses futuras. A extração ou reconciliação documental com IA ainda precisa ser comparada a alternativas determinísticas.

## Como ler uma evidência

| Registro | Interpretação |
| --- | --- |
| Relação declarada | Identifica uma declaração e sua fonte, que pode ter lacunas. |
| Observação | Registra um evento dentro do ambiente e da janela consultados. |
| Política local | Avalia sujeito, ação e recurso na política e na janela de laboratório. |
| Indício ou inferência | Indica o que merece revisão, condicionado à evidência e às hipóteses registradas. |
| Teste registrado | Mostra o resultado da execução nas condições e entradas preparadas. |
| `UNKNOWN` ou inconclusivo | A evidência disponível é insuficiente para concluir no recorte. |

No caso Stripe, o contrato prova a presença ou ausência do campo naquele esquema e versão. Os resultados efetivamente executados são de leitores próprios com entradas simuladas. A L6-B acertou 11 previsões de exceção e se absteve em uma nos 12 casos antigos com código do consumidor. Usar apenas esse código deu o mesmo resultado. Nos oito casos novos, houve três acertos e cinco conclusões insuficientes. Três execuções violaram a expectativa de negócio sem exceção, observação do avaliador. Os exemplos foram preparados pelo próprio autor. A avaliação independente, a compreensão por usuários e a validação comercial seguem pendentes. [Resultados da L6-B][l6b]

## Ler, desenvolver e avaliar

| Assunto | Fonte |
| --- | --- |
| Escopo canônico e arquitetura | [Contexto canônico](docs/01_CANONICAL_CONTEXT.md) · [Arquitetura](docs/05_ARCHITECTURE.md) |
| Prioridades e critérios | [Visão de produto e UX](docs/12_PRODUCT_UX_VISION.md) · [Roadmap](docs/07_MVP_ROADMAP.md) |
| Evidência, pesquisa e decisões | [Contrato M1](docs/13_DATA_CONTRACT.md) · [Registro de pesquisa](docs/09_RESEARCH_LOG.md) · [Decisões](docs/08_DECISION_LOG.md) |
| Geradores e testes | [Modelo Aurora](demo-data/README.md) · [Interface](demo-ui/README.md) · [Adaptador][adaptador] · [Laboratório][laboratorio] |
| Trabalhos acadêmicos e oportunidades | [Disciplina](academic/project-discipline/README.md) · [CTE-IA][cte] · [Campus Mobile](../opportunities/claro-campus-mobile-2026/README.md) |

Use a [branch de continuidade][continuidade] para o desenvolvimento integral. Os checkpoints posteriores preservam o que foi entregue e verificado em cada marco. A equipe e as entregas da disciplina registram um contexto acadêmico, com participação em oportunidades e compromissos de piloto sujeitos a confirmação própria.

[continuidade]: https://github.com/evidentgraph/evidentgraph.github.io/tree/codex/continuidade-20261109
[adaptador]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/contract-case/README.md
[laboratorio]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/lab-runtime/README.md
[l6]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/docs/28_L6_EVIDENCE_EXPERIMENT.md
[l6b]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/docs/29_L6B_INFERENCE_AND_SEMANTICS.md
[l7]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/docs/30_L7_EVIDENCE_REVIEW.md
[cte]: https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/opportunities/cte-ia-2026/README.md
