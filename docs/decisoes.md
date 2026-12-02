# Decisões vigentes e próximos passos

Este registro orienta a evolução do EvidentGraph. O [README](../README.md) é a entrada e a [arquitetura](arquitetura.md) explica a implementação com suas fontes. Use a Issue para discutir a proposta, suas evidências, alternativas e o critério de decisão. Quando a equipe confirmar uma mudança relevante de direção, atualize a decisão vigente com o motivo e a consequência e vincule a discussão ou o pull request associado. O histórico do Git preserva as versões anteriores.

## Decisões vigentes

| Decisão | Motivo e efeito |
| --- | --- |
| Um EvidentGraph para a equipe e o SiDi | A candidatura aponta para a mesma revisão do repositório que contém a revisão de APIs, o grafo de dependências e a governança de agentes. O assistente usa o mesmo produto com um provedor configurado no servidor. |
| Revisão de mudanças de API como primeira jornada | A remoção de um campo permite delimitar contratos, consumidores e expectativas. O revisor local dá uma saída reproduzível. O grafo e a lista ajudam a investigar relações e consultar a evidência. |
| Proposição de produto e pesquisa com escopos próprios | A CLI entrega uma análise documental com teste opcional. A L6 e a L7 avaliam como apresentar indícios, inferências e testes. A descoberta de consumidores reais, a combinação de evidências e os ganhos operacionais continuam questões de pesquisa. |
| Evidência com proveniência e escopo | Preserve configuração, contrato, autorização, observação e teste com suas próprias referências. Uma nova fonte pode mudar a conclusão quando o escopo permite. Dados insuficientes ficam explícitos. |
| Demonstrações e laboratório com papéis próprios | Stripe usa contratos públicos e leitores simulados. Grupo Aurora é um catálogo fictício para triagem e exploração. O laboratório registra HTTP real e autorização local sob cenários fictícios. A L7 abre resultados de referência em um viewer local. |
| Consulta independente por pergunta | O assistente recebe a pergunta atual e os fatos do cenário selecionado. A equipe preserva a memória do trabalho em decisões versionadas, instruções e Issues. Compare versões da seleção usando perguntas e fontes registradas. |
| Hospedagem do site e da API na Vercel | A migração reúne o grafo, a revisão manual e a API no mesmo endereço. A consulta pública usa uma cota registrada em armazenamento persistente antes de chamar o provedor. |
| Gemini 4 Hydrogen com raciocínio médio na demonstração | Selecionado após 24 acertos em 24 perguntas com gabarito nos quatro cenários sintéticos. Mantenha o Terra como referência da primeira rodada. [Resultados](../evidence-graph/evaluation/README.md#comparação-com-gemini-35-flash-lite) |
| GitHub como referência do trabalho | A `main` reúne o código, a documentação, os testes e os arquivos publicados. Use Issues e pull requests para decidir, revisar e registrar mudanças. [Instruções e autorizações](../AGENTS.md) |
| Projeto em equipe da Residência em TIC do SiDi | O trabalho na residência começou na Disciplina de Projetos. As atividades, entregas e avaliações da equipe seguem documentadas no contexto do SiDi. Uma hipótese levantada nesse trabalho entra na direção do produto quando há justificativa ou evidência. [Contexto do SiDi](sidi/README.md) |

## Próximas decisões

- **Testar o relatório com uma integração autorizada.** Selecione uma mudança real de API, confirme os limites de acesso e compare as duas versões e a expectativa de negócio. Use a experiência para decidir se vale incluir o relatório na revisão de um pull request.
- **Retestar a jornada Stripe com outra pessoa.** Observe se a pessoa identifica a mudança de associação, distingue contrato de simulação e reconhece quando pedir uma verificação adicional, sem ser conduzida pela interface. Anote a tarefa, o que foi observado e as dúvidas.
- **Avaliar a hipótese de pesquisa em condições comparáveis.** Defina casos, oráculos e baselines antes da medição. Compare a combinação de fontes com o melhor método de uma fonte usando a mesma informação disponível. Registre acertos, erros e abstenções. Um custo alto de integração, baixa cobertura ou falta de melhoria relevante pode indicar a necessidade de rever o recorte.
- **Avaliar a revisão de mudanças de agentes.** Os cenários iniciais do Aurora reúnem identidade efetiva, acesso a dados e disponibilidade de modelo. Compare o grafo e uma investigação assistida com as mesmas fontes, usando cenários fictícios antes de um piloto autorizado. [Análise para a Fase III](sidi/README.md#proposta-de-evolução-para-validar).
- **Decidir se novas fontes valem o custo.** A trilha temporal, a identidade efetiva e a extração documental com IA permanecem candidatas. Priorize conforme a utilidade demonstrada e a capacidade de rastrear e testar os resultados.

## Backlog da investigação assistida

| Ordem | Trabalho | Condição para avançar |
| --- | --- | --- |
| 1 | Comparar o GPT-6.1 Terra com o GPT-5.4 mini na mesma revisão de prompt e fatos. | Rodada interna concluída em 02/12. O Terra selecionou 6/6 e se absteve em 6/6, com latência mediana de 2,57 s. O Mini obteve 5/6 e 2/6, com mediana de 1,28 s. [Resultados](../evidence-graph/evaluation/README.md#mini-e-terra-com-o-mesmo-contexto-em-02122026) |
| 2 | Comparar o Terra com uma busca por palavras em novas perguntas com gabarito fixado. | Rodada técnica concluída em 02/12 com autoria e conferência por subagentes. Em 12 perguntas, o Terra obteve 6/6 seleções e 6/6 abstenções. A busca obteve 1/6 e 4/6. [Resultados](../evidence-graph/evaluation/README.md#validação-técnica-com-busca-por-palavras) |
| 3 | Exercitar troca de modelo e revogação de leitura. | Rodada técnica do Hydrogen concluída em 02/12 com 6/6 seleções e 6/6 abstenções. [Novos cenários](../evidence-graph/evaluation/README.md#troca-de-modelo-e-revogação-de-leitura) |
| 4 | Comparar investigação manual e assistida com revisores. | Medir tempo e qualidade da decisão. Considerar continuidade entre perguntas se os revisores demonstrarem essa necessidade. [Acordo de responsabilidades](https://github.com/evidentgraph/evidentgraph.github.io/issues/8) |
| 5 | Validar o relatório num pull request de uma integração autorizada. | Vincular teste, decisão e lacuna de evidência à revisão real. [Piloto](https://github.com/evidentgraph/evidentgraph.github.io/issues/9) |

A execução de uma tarefa depende do escopo autorizado, das fontes disponíveis e dos critérios de aceite. Consulte a [skill de validação](../.agents/skills/validar-entrega-evidentgraph/SKILL.md) ao preparar uma entrega.
