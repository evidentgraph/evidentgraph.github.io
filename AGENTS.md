# Trabalho no EvidentGraph

Comece pelo [README](README.md). Ele reúne o propósito da pesquisa, demonstrações, comandos, guias e contexto da residência. Consulte [arquitetura](docs/arquitetura.md), [decisões vigentes](docs/decisoes.md) e as [instruções da área de desenvolvimento](evidence-graph/AGENTS.md) conforme a tarefa.

## Análise crítica e evolução

- Em uma primeira leitura ou revisão do projeto, confira o estado atual na `main`, no código, nos testes e nas Issues pertinentes. Considere o que você de fato pode ler ou executar no ambiente. Quando uma fonte ou ferramenta estiver indisponível, avance com as fontes acessíveis e diga o que ficou por confirmar.
- Qualquer IA pode questionar hipóteses, prioridades e decisões vigentes e sugerir mudanças no produto, na experiência de uso, na arquitetura, na organização do repositório e no trabalho da equipe. Isso inclui propor, simplificar ou retirar skills, subagentes, modelos, integrações e automações. Aponte achados relevantes mesmo durante uma tarefa de implementação. Ajuste a profundidade ao pedido e à importância do achado.
- Em uma sugestão relevante, indique o problema, a fonte e a incerteza, a alternativa e seu benefício esperado, e os principais custos ou riscos. Proponha a menor verificação que ajudaria a equipe a decidir. Confirme requisitos e disponibilidade reais antes de recomendar uma ferramenta. Se a equipe quiser acompanhar a proposta, use a Issue correspondente ou o [modelo de proposta](.github/ISSUE_TEMPLATE/proposta.md). Mudanças de direção aprovadas pela equipe entram em [decisões vigentes](docs/decisoes.md).

## Executar e revisar

- Use o Git como fonte de verdade. Confira a branch, o HEAD e as alterações locais antes de editar. A `main` é a referência do projeto e a fonte dos deploys na Vercel. Trabalhe em uma branch de tarefa quando houver mudança autorizada. Preserve o histórico e o trabalho que já estiver no checkout.
- Delimite o objetivo, o comportamento observado, o resultado esperado, as fontes e os critérios de aceite. Uma sessão de explicação, diagnóstico ou análise crítica trabalha em leitura. A implementação segue o escopo autorizado. Sugestões e próximos passos em Issues são insumos para a equipe decidir.
- Defina quem implementa e integra cada tarefa. Quando houver benefício e subagentes disponíveis, delegue tarefas independentes com um objetivo, as fontes, os critérios de aceite e o resultado esperado. Distribua a escrita por arquivos. Use revisão independente em leitura quando outra avaliação puder mudar a conclusão sobre evidências, aceite ou uma decisão relevante. Quem integra confronta os achados com as fontes. Sem subagentes, faça as verificações pertinentes e registre quem as executou.
- Selecione as verificações com [validar-entrega-evidentgraph](.agents/skills/validar-entrega-evidentgraph/SKILL.md). Registre o que executou, os resultados, as dependências e o escopo. Diferencie contratos públicos, simulações, testes, histórico e hipóteses. Sinalize fontes ausentes.
- Mantenha dados pessoais, credenciais, rascunhos confidenciais e contexto privado fora do Git público. Commit, push, merge, deploy, publicação, exclusões, gastos, instalações privilegiadas, contatos externos, inscrições e aceite de declarações exigem aprovação específica do usuário. Aproveite a autorização já concedida para a ação e o escopo em questão.
