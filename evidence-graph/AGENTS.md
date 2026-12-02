# EvidentGraph · desenvolvimento e evidências

Siga as [instruções da raiz](../AGENTS.md). O [README](../README.md) apresenta o projeto e o [roadmap](core/docs/07_MVP_ROADMAP.md) registra o estado e a direção atuais. Leia apenas as referências pertinentes ao comportamento e ao aceite da tarefa.

## Fontes por área

- Contratos e revisor local. Consulte o [adaptador de contratos](core/contract-case/README.md) e os testes em `core/contract-case/`.
- Laboratório e interface. Consulte o [laboratório](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/lab-runtime/README.md), a [revisão L7](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/review-ui/README.md) ou a [visão de produto](core/docs/12_PRODUCT_UX_VISION.md) conforme a área afetada. A [L7 já foi integrada à branch de continuidade](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/docs/30_L7_EVIDENCE_REVIEW.md). Use seu histórico como referência e concentre a implementação no incremento autorizado.
- Pesquisa, equipe e oportunidades. Consulte o [contexto canônico](core/docs/01_CANONICAL_CONTEXT.md), o [registro de pesquisa](core/docs/09_RESEARCH_LOG.md), as [atividades da equipe](core/academic/project-discipline/README.md) ou o edital pertinente em `opportunities/`. Registre participação e compromissos quando houver fonte.
- Quando a tarefa depender de material privado, consulte `git config --local --get evidentgraph.privateContext`, se configurado. Em uma nova máquina, o material restaurado ou a pasta privada `EvidentGraph` no Drive pode fornecer a memória e os backups. Confira data e origem antes de usar. Mantenha caminhos privados, credenciais, contatos, documentos e capturas sensíveis fora dos arquivos versionados.

## Revisão e evidências

- Preserve as distinções entre contrato publicado, declaração, indício de uso, inferência e teste de execução. Identifique versão, ambiente e origem da evidência quando forem pertinentes. Preserve `UNKNOWN` e `NOT_VERIFIED` para cobertura ou resultados sem confirmação. Testes internos caracterizam as condições verificadas. Extração ou reconciliação com IA permanece uma hipótese de pesquisa.
- Preserve o vínculo entre grafo de dependências e análise operacional. Mantenha Stripe, Aurora e os conjuntos de laboratório identificados na apresentação e nos relatórios.
- Use a [skill de validação](../.agents/skills/validar-entrega-evidentgraph/SKILL.md) para conferir o aceite, a revisão independente quando útil e o registro de evidências. Na entrega, informe comandos, resultados, limitações e o que ficou pendente. Prefira Markdown quando o usuário não pedir outro formato.
