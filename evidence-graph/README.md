# Módulos do EvidentGraph

Comece pelo [README da raiz](../README.md) para entender o projeto e executar o exemplo inicial. A [arquitetura](../docs/arquitetura.md) descreve quando cada demonstração ou experimento sustenta uma conclusão.

| Pasta | Responsabilidade |
| --- | --- |
| [`caso-stripe/`](caso-stripe/README.md) | Página Stripe, fontes preservadas, leitores simulados e resultados publicados. |
| [`preview-m2/`](preview-m2/README.md) | Interface do Grupo Aurora, grafo, lista, inventário, triagem de mudanças e assistente de governança. |
| [`contract-case/`](contract-case/README.md) | Geração documental do caso público, exemplo de consumidor e revisor de contratos locais. |
| [`demo-data/`](demo-data/README.md) e [`demo-ui/`](demo-ui/README.md) | Gerador de dados sintéticos, resultados esperados, build e testes da interface. |
| [`lab-runtime/`](lab-runtime/README.md) | Coleta e autorização em laboratório local, capturas e adaptadores. |
| [`evaluation/`](evaluation/README.md) e [`review-ui/`](review-ui/README.md) | Experimentos L6-A/B e interface gerada da L7 para revisar os níveis de evidência. |
| [`brand/`](brand/manifest.json) | Identidade Fenda usada nas duas experiências, com fontes e licenças. |

A [página inicial do EvidentGraph](https://evidentgraph.vercel.app/) dá acesso ao [caso Stripe](https://evidentgraph.vercel.app/stripe/), ao [Grupo Aurora](https://evidentgraph.vercel.app/aurora/) e à [governança de IA](https://evidentgraph.vercel.app/governanca/). Os módulos de geração e teste ficam ao lado do conteúdo estático. Para alterar código ou documentação desta pasta, consulte as [instruções da área](AGENTS.md).
