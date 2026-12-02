# Decisões vigentes e próximos passos

Este registro orienta a evolução do EvidentGraph. O [README](../README.md) é a entrada e a [arquitetura](arquitetura.md) explica a implementação com suas fontes. Use a Issue para discutir a proposta, suas evidências, alternativas e o critério de decisão. Quando a equipe confirmar uma mudança relevante de direção, atualize a decisão vigente com o motivo e a consequência e vincule a discussão ou o pull request associado. O histórico do Git preserva as versões anteriores.

## Decisões vigentes

| Decisão | Motivo e efeito |
| --- | --- |
| Revisão de mudanças de API como primeira jornada | A remoção de um campo permite delimitar contratos, consumidores e expectativas. O revisor local dá uma saída reproduzível. O grafo e a lista ajudam a investigar relações e consultar a evidência. |
| Proposição de produto e pesquisa com escopos próprios | A CLI entrega uma análise documental com teste opcional. A L6 e a L7 avaliam como apresentar indícios, inferências e testes. A descoberta de consumidores reais, a combinação de evidências e os ganhos operacionais continuam questões de pesquisa. |
| Evidência com proveniência e escopo | Preserve configuração, contrato, autorização, observação e teste com suas próprias referências. Uma nova fonte pode mudar a conclusão quando o escopo permite. Dados insuficientes ficam explícitos. |
| Demonstrações e laboratório com papéis próprios | Stripe usa contratos públicos e leitores simulados. Grupo Aurora é um catálogo fictício para triagem e exploração. O laboratório registra HTTP real e autorização local sob cenários fictícios. A L7 abre resultados de referência em um viewer local. |
| GitHub como referência do trabalho | A `main` reúne o código, a documentação, os testes e os arquivos publicados. Use Issues e pull requests para decidir, revisar e registrar mudanças. [Instruções e autorizações](../AGENTS.md) |
| Projeto em equipe da Residência em TIC do SiDi | O trabalho na residência começou na Disciplina de Projetos. As atividades, entregas e avaliações da equipe seguem documentadas no contexto do SiDi. Uma hipótese levantada nesse trabalho entra na direção do produto quando há justificativa ou evidência. [Contexto do SiDi](sidi/README.md) |

## Próximas decisões

- **Testar o relatório com uma integração autorizada.** Selecione uma mudança real de API, confirme os limites de acesso e compare as duas versões e a expectativa de negócio. Use a experiência para decidir se vale incluir o relatório na revisão de um pull request.
- **Retestar a jornada Stripe com outra pessoa.** Observe se a pessoa identifica a mudança de associação, distingue contrato de simulação e reconhece quando pedir uma verificação adicional, sem ser conduzida pela interface. Anote a tarefa, o que foi observado e as dúvidas.
- **Avaliar a hipótese de pesquisa em condições comparáveis.** Defina casos, oráculos e baselines antes da medição. Compare a combinação de fontes com o melhor método de uma fonte usando a mesma informação disponível. Registre acertos, erros e abstenções. Um custo alto de integração, baixa cobertura ou falta de melhoria relevante pode indicar a necessidade de rever o recorte.
- **Decidir se novas fontes valem o custo.** A trilha temporal, a identidade efetiva e a extração documental com IA permanecem candidatas. Priorize conforme a utilidade demonstrada e a capacidade de rastrear e testar os resultados.

A execução de uma tarefa depende do escopo autorizado, das fontes disponíveis e dos critérios de aceite. Consulte a [skill de validação](../.agents/skills/validar-entrega-evidentgraph/SKILL.md) ao preparar uma entrega.
