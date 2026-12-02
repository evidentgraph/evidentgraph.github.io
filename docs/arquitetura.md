# Arquitetura e evidências

O EvidentGraph investiga se a correlação de configuração e catálogos, código e contratos, autorização, lineage e telemetria melhora a identificação de dependências, caminhos de acesso e impactos de mudanças. O recorte de produto é revisar uma mudança de API e explicar a conclusão com referências que outra pessoa consiga conferir. O grafo e a lista mostram o contexto da mudança, enquanto o relatório orienta a decisão e a próxima verificação.

## Fontes e perguntas

| Fonte | Pergunta que ajuda a responder |
| --- | --- |
| Configuração e catálogo | Que entidades e relações foram declaradas? |
| Código e contratos | O contrato mudou? Que uso aparece no código que foi analisado? |
| Autorização | Que ações a identidade pode executar nas condições da política avaliada? |
| Lineage | De que origem ou transformação deriva um dado? |
| Runtime | Que interação de fato foi observada naquele ambiente, execução e janela? |

**CAN IT?** examina o acesso possível. **DID IT?** examina a execução observada. **WHAT BREAKS?** apresenta o impacto potencial e a evidência que permite, ou impede, confirmar uma consequência. Uma relação pode ter fontes incompletas, contraditórias ou de janelas diferentes. Permissão, execução e impacto precisam conservar seu escopo e sua origem.

## Como o sistema funciona de ponta a ponta

1. **Selecionar a mudança e suas fontes.** O [revisor local](../evidence-graph/contract-case/README.md) recebe dois OpenAPI 3 em JSON e seleciona método, rota, status e caminho do campo de resposta. Confere sua presença no contrato anterior e a remoção no posterior. Se houver evidência de teste, valida o formato, os hashes dos contratos e o escopo da mudança. O relatório registra o resultado informado para aquela integração. Pode devolver Markdown para revisão humana ou JSON para processamento.
2. **Gerar e publicar demonstrações.** O adaptador prepara os arquivos do [caso Stripe](../evidence-graph/caso-stripe/README.md) a partir de versões públicas fixadas, extrações documentais e resultados gerados por leitores próprios. O [modelo sintético](../evidence-graph/demo-data/README.md) gera inventário, relações e cenários do Grupo Aurora. O [build da interface](../evidence-graph/demo-ui/README.md) prepara os dados consumidos pela página. O [build para a Vercel](../scripts/build_vercel.py) copia os recursos públicos versionados para a hospedagem. O navegador filtra, navega entre grafo e lista, consulta as fontes e exporta o recorte, com notas locais.
3. **Coletar evidências sob controle.** O [laboratório L1–L5](../evidence-graph/lab-runtime/README.md) sobe versões de uma API FastAPI/Uvicorn em loopback, usa SQLite descartável e faz chamadas reais com HTTPX. Spans instrumentados manualmente via OpenTelemetry documentam a execução. As capturas guardam contratos, observações, horários e manifesto com hashes. A autorização considera uma política de laboratório, com acesso permitido, negado ou indeterminado. Fixtures e dados de negócio são fictícios.
4. **Testar hipóteses e revelar a referência depois.** A [L6-A](../evidence-graph/evaluation/PROTOCOL.md) compara heurísticas em um piloto e mantém o resultado de referência separado da entrada do preditor. A [L6-B](../evidence-graph/evaluation/refinement/PROTOCOL.md) acrescenta análise AST de um subconjunto de Python sob hipóteses explícitas de contrato, entrada e cobertura. Também mede separadamente a conclusão com ou sem exceção e o atendimento de uma regra de negócio, definido pelo avaliador.
5. **Revisar a conclusão.** O [builder da L7](../evidence-graph/review-ui/README.md) verifica a integridade da execução L6-B, recalcula a previsão com os dados anteriores e carrega separadamente os resultados posteriores. A interface reutiliza grafo e lista, preserva três fontes distintas (Aurora Revisão, Aurora Validação e Grupo Aurora) e exporta o recorte. **Mostrar testes registrados** revela os resultados existentes. O viewer lê os dados incluídos no HTML e as anotações locais não alteram as evidências.

A arquitetura vigente usa saídas versionadas e módulos de escopos diferentes. Coleta empresarial generalizada, resolução de identidades entre sistemas, IAM de produção, persistência central de grafo e reconciliação generativa são possibilidades de pesquisa. Os módulos atuais usam contratos e capturas controladas para avaliar partes dessa arquitetura.

## Governança integrada ao Grupo Aurora

Na aplicação pública, a seção **Casos** da barra lateral abre Stripe, Grupo Aurora e Governança de IA. A investigação de governança reutiliza o grafo do Aurora. Quatro cenários ligam os mesmos ativos do grafo a registros sintéticos sobre leitura, indisponibilidade, troca de modelo e revogação de leitura. Uma execução bem-sucedida em homologação tem seu próprio escopo. Uma negativa registrada após a revogação descreve a consulta testada em produção, enquanto o envio ao modelo exige registro de outra etapa.

O gerador calcula os resultados a partir de políticas e registros explícitos nos [insumos](../evidence-graph/governance/scenario_inputs.json). O [resultado versionado](../evidence-graph/governance/scenarios.json) é a fonte compartilhada pela interface, pelo servidor local e pela API hospedada. Os registros são material preparado para demonstrar o método. Um `UNKNOWN` continua visível quando falta evento ou teste no recorte. Para regenerar, rode `python -B evidence-graph/governance/scenario_core.py` na raiz.

O [servidor local](../evidence-graph/governance/serve.py) serve as mesmas páginas e disponibiliza a consulta assistida quando há um provedor configurado. Recebe uma pergunta e o identificador de um cenário. Cada consulta é independente e o contexto enviado ao provedor contém a pergunta atual e o cenário ativo. Os fatos registram o atributo coberto, a entidade, o tipo de fonte e a cobertura. A instrução pede evidência que sustente o atributo e a etapa perguntados. Uma lacuna só sustenta uma resposta sobre a mesma lacuna. Gemini e OpenAI recebem um esquema JSON de seleção. O servidor confere cada identificador e compõe a resposta com o texto das fontes. A resposta identifica a revisão da seleção para a avaliação. A relevância é medida no protocolo de testes.

Na configuração de publicação, a Vercel hospeda as páginas e a [API de governança](../api/governance.py) no mesmo endereço. A consulta pública funciona sem senha quando o provedor e o armazenamento de cotas estão configurados. A API exige uma reserva persistente de cota antes de enviar a pergunta ao provedor. A revisão manual continua acessível quando o assistente está desativado, quando a reserva não pode ser confirmada ou quando a cota se esgota. As credenciais dos provedores ficam no servidor.

A memória do projeto fica nos registros versionados de [decisões e backlog](decisoes.md), nos cenários e nos protocolos. O assistente usa contexto da investigação atual. A eventual continuidade entre perguntas será avaliada com revisores que precisem fazer perguntas de acompanhamento. O modelo de permissões para dados corporativos e a ingestão de fontes externas são evoluções a validar.

## O que cada registro sustenta

| Registro | Conclusão dentro do escopo |
| --- | --- |
| Contrato publicado e versionado | O campo aparece ou deixa de aparecer naquela operação, status e versão. |
| Relação declarada ou derivada de lineage | Uma dependência foi declarada ou uma derivação está registrada, com a fonte indicada. |
| Permissão avaliada | A política e o contexto examinados permitem, negam ou deixam indeterminado o acesso. |
| Evento de runtime | O uso foi observado na janela e no ambiente registrados. Ausência de evento pode refletir falta de cobertura. |
| Indício e inferência | O indício identifica uso potencial ou observado. A inferência depende das hipóteses, do código reconhecido e dos dados disponíveis. |
| Teste registrado | A integração informada teve o resultado registrado para a expectativa, revisão e entradas testadas. Uma conclusão sem exceção pode conviver com falha de negócio. |
| `UNKNOWN`, `NOT_VERIFIED` ou inconclusivo | A fonte não sustenta confirmação no escopo. O próximo passo é buscar evidência, como um teste de integração. |

Na Stripe, o contrato Acacia declara `subscription` no objeto retornado por `GET /v1/invoices/{invoice}`, e a versão Basil remove o campo desse objeto. A orientação da Stripe manda examinar `parent` e seu tipo antes de ler `parent.subscription_details.subscription`. Os leitores próprios mostram perda silenciosa de associação e preservação nas entradas cobertas. A execução de consumidores reais permanece sem verificação. [Orientação da Stripe](https://docs.stripe.com/changelog/basil/2025-03-31/adds-new-parent-field-to-invoicing-objects) · [Fontes e resultados publicados](../evidence-graph/caso-stripe/README.md)

Na L7, **Consulta condicional** (`c10`) permanece inconclusiva no preditor, embora o teste posterior tenha registrado uma exceção. **Pedido identificado** (`n01`) e **Consulta anônima** (`n02`) completam sem exceção com o mesmo fallback. A expectativa explícita é violada em `n01` e atendida em `n02`. A ligação `USES_RESPONSE` documenta consumo de resposta na fixture. [Exemplos da L7](../evidence-graph/review-ui/README.md)

Em 02/12/2026, o revisor também analisou a retirada de `merge_commit_sha` entre as versões `2022-11-28` e `2026-03-10` da API REST do GitHub. Conferimos os dois contratos oficiais e duas respostas HTTP 200 do mesmo pull request público, com as versões selecionadas confirmadas no cabeçalho. Um leitor local que exige essa chave como SHA hexadecimal passou na versão anterior e falhou na nova. A regressão se refere ao leitor e ao caso testado. [Notas oficiais do GitHub](https://docs.github.com/en/rest/about-the-rest-api/breaking-changes?apiVersion=2026-03-10#version-2026-03-10) · [Contratos oficiais na revisão analisada](https://github.com/github/rest-api-description/tree/2ffaf02fb335954c9f580adf4b92df39505123e3/descriptions/api.github.com) · [Pull request consultado](https://github.com/PyGithub/PyGithub/pull/3637)

## Evidência de pesquisa e limites

Nos 12 casos conhecidos da L6-B, a heurística de referência acertou 7 previsões de exceção, produziu 2 falsos positivos e deixou 3 inconclusivos. Com o código do consumidor e hipóteses adicionais, o candidato acertou 11 e deixou 1 inconclusivo. Somente o código produziu as mesmas previsões de exceção. Nos oito casos novos da mesma autoria, houve três acertos e cinco inconclusivos. O avaliador identificou três falhas de negócio sem exceção. Esses resultados permitem discutir cobertura e fontes necessárias. A hipótese de ganho ao combinar fontes sob condições comparáveis segue aberta. [Resultados da L6-B](../evidence-graph/evaluation/refinement/README.md)

A validação histórica da L7 registrou 249 testes Python e 36 casos HTTP distintos, além de três repetições de uma condição de inicialização. As suítes verificaram, entre outros pontos, preservação das fontes, exportação, navegação e isolamento de notas. Os números valem para os casos e o ambiente daqueles runs. Avaliação independente de tarefas, reteste com usuários e medição de valor operacional seguem pendentes. [Avaliação](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/39336262728) · [Laboratório](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/39336262737) · [Revisão L7](https://github.com/evidentgraph/evidentgraph.github.io/actions/runs/39336262753)

Veja [as decisões vigentes](decisoes.md) para a direção do produto e [a validação por área](../.agents/skills/validar-entrega-evidentgraph/SKILL.md) para os comandos de reprodução.
