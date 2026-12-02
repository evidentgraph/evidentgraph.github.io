# EvidentGraph · desenvolvimento e evidências

Siga as [instruções da raiz](../AGENTS.md). O [README da raiz](../README.md) define a entrada pública. A [arquitetura](../docs/arquitetura.md) descreve os módulos e seus limites, e as [decisões](../docs/decisoes.md) registram o foco e a direção do projeto.

## Fontes por área

- [Adaptador de contratos](contract-case/README.md) para o revisor local e o gerador do caso Stripe, com os testes na mesma pasta.
- [Laboratório](lab-runtime/README.md), [avaliação](evaluation/README.md) e [revisão L7](review-ui/README.md) para execuções locais, evidências e interface de revisão. A L7 é uma entrega existente. Use seus registros para reproduzir a avaliação autorizada.
- [Dados Aurora](demo-data/README.md), [interface](demo-ui/README.md) e [documentação do SiDi](../docs/sidi/README.md) para os cenários sintéticos, o uso das demonstrações e as entregas acadêmicas.

## Revisão e evidências

- Preserve a distinção entre contrato publicado, declaração, observação, permissão, indício, inferência e teste. Identifique fonte, versão, janela e ambiente quando forem pertinentes. Preserve `UNKNOWN` e `NOT_VERIFIED` para cobertura ou resultados sem confirmação. Testes internos caracterizam as condições verificadas.
- Preserve o vínculo entre grafo e análise operacional. Mantenha Stripe, Grupo Aurora e conjuntos experimentais identificados na interface e nos relatórios. Registre corretamente se a execução usou entradas simuladas ou integração autorizada.
- Use a [skill de validação](../.agents/skills/validar-entrega-evidentgraph/SKILL.md) para conferir o aceite e registrar comandos, resultados, limitações, revisão independente quando útil e pendências.
- Quando uma tarefa autorizada depender de material privado, confirme origem e data antes de usar. Mantenha conteúdo, caminhos pessoais, capturas sensíveis e credenciais fora dos arquivos versionados.
