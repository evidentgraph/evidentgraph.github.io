# EvidentGraph

O [README da raiz](../README.md) descreve o projeto, as demonstrações e os comandos para abrir o site e testar o adaptador.

## Experiências públicas

| Experiência | Conteúdo |
| --- | --- |
| [Caso Stripe](caso-stripe/README.md) | Contratos públicos, campo removido e resultado dos leitores simulados. |
| [Grupo Aurora](preview-m2/README.md) | Catálogo fictício, grafo e lista de conexões, inventário e análise de mudanças. |
| [Identidade Fenda](brand/manifest.json) | Arquivos, fontes e licenças da identidade visual usada nos dois exemplos. |

O [site público](https://evidentgraph.github.io/) abre no caso Stripe. Para testar as duas experiências e os ativos compartilhados localmente, sirva a raiz do checkout com `python3 -m http.server 8765 --bind 127.0.0.1` e abra [a entrada local](http://127.0.0.1:8765/evidence-graph/).

## Desenvolvimento e pesquisa

A `main` hospeda o site e inclui o adaptador de contratos com seus testes. A [branch de continuidade](https://github.com/evidentgraph/evidentgraph.github.io/tree/codex/continuidade-20261109) contém também o laboratório L1–L7 e seus testes.

- [Core](core/README.md) e [índice técnico](core/docs/00_START_HERE.md) para arquitetura, semântica de evidências, estado e histórico.
- [Disciplina e equipe](core/academic/project-discipline/README.md) para o trabalho acadêmico que utiliza o Core.
- [CTE-IA](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/opportunities/cte-ia-2026/README.md) e [Campus Mobile](opportunities/claro-campus-mobile-2026/README.md) têm escopos próprios. As regras e os prazos dessas oportunidades dependem das fontes vigentes.
