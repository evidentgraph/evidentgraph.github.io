# L6-A — piloto de avaliação de evidências

Não é uma nova interface nem um novo produto. Esta pasta testa heurísticas candidatas antes de promovê-las ao analisador. O grafo M3 e o laboratório L5 permanecem intactos.

## Executar

Python 3.10+ e dependências existentes do laboratório. Na raiz do repositório:

```sh
python -m pip install -r evidence-graph/lab-runtime/requirements.txt
python evidence-graph/evaluation/run_experiment.py --out evidence-graph/evaluation/runs/l6-01
cd evidence-graph/evaluation
python -m unittest -v test_experiment
```

A pasta de saída precisa ser nova. Saídas no projeto ficam sob `evaluation/runs/`, ignoradas no Git. Não há fallback sintético caso HTTP falhe, nem deploy ou envio de dados a terceiros.

## Ler

`PROTOCOL.md` define perguntas, fontes, abstenções e limites. `runs/l6-01/report.md` traz o resumo calculado; `cases.csv` mostra todas as respostas; `results.json` preserva as contagens. `evidence.json` não contém os resultados dos testes posteriores; `truth.json` guarda as referências separadamente. O preditor roda em subprocesso, recebe só o caminho de evidência e não lê os arquivos de referência. Isso é isolamento de interfaces, não sandbox adversarial.

## Casos preparados

| ID | Comportamento | Condição que queremos expor |
|---|---|---|
| c01 | Campo obrigatório de pedidos | Incompatibilidade real com retirada do campo |
| c02 | Usa somente status | Mudança sem exceção nessa tarefa |
| c03 | Rotina mensal, não executada no baseline | Dependência declarada sem observação |
| c04 | Campo obrigatório sem manifesto | Dependência que só aparece na execução |
| c05 | get com valor padrão | Referência opcional ao campo |
| c06 | Acesso direto com tratamento de KeyError | Acesso observado não implica quebra |
| c07 | Exige campo que o manifesto omite | Declaração errada e conflito entre fontes |
| c08 | Negado pelo controle de acesso | Negativa não elimina incompatibilidade intrínseca |
| c09 | Política indisponível | Referência de permissão indeterminada |
| c10 | Ramo não executado no baseline | Cobertura incompleta dos inputs |
| c11 | get seguido de upper sem default | Lookup opcional não garante tolerância |
| c12 | Manifesto exige campo não utilizado | Documentação falsa positiva sem contraditório suficiente |

São 12 casos de consumidor derivados de seis funções, não 12 implementações independentes de mercado. `oracle_consumers.py` não importa o preditor nem os requisitos do manifesto. O critério funcional é conclusão/exceção sobre os inputs preparados; não julga correção de negócio sem exceção.

As heurísticas de R/C deste experimento não foram integradas ao grafo ou ao cálculo de impacto do produto. Resultados, inclusive erros, devem ser mantidos. Uma próxima política de decisão exige nova versão do experimento.

Na reprodução local de 02/12/2026, o melhor método de fonte única pelo número de acertos, C, acertou 6 dos 12 casos de exceção, com um falso positivo, um falso negativo e quatro abstenções. CR acertou 7, com dois falsos positivos e três abstenções. CRA repetiu o resultado de CR para esse alvo. Na L6-B, o código do consumidor isolado repetiu as 11 previsões corretas do método com todas as fontes. Os resultados mostram como as fontes mudam cobertura e erros nos casos controlados. [Protocolo L6-A](PROTOCOL.md) · [L6-B](refinement/README.md)

## Próxima avaliação proposta

Compare um método de fonte única e um método que combine fontes sob o mesmo recorte de tempo, operação e entrada. Declare quais fontes cada método recebe e selecione a melhor referência de fonte única no conjunto de desenvolvimento, antes de abrir o conjunto de avaliação. Inclua casos novos de autoria independente, com evidência incompleta, conflitante, desatualizada e convergente.

1. Especifique antes da medição os alvos separados de uso, permissão, regressão e resultado de negócio. Congele a revisão do código, as fontes, a política, as expectativas e as versões analisadas.
2. Valide a referência com teste autorizado ou controlado nas versões anterior e posterior. Guarde essa referência fora da entrada dos métodos. Retenha casos ambíguos como indeterminados e registre o motivo.
3. Publique por alvo e por método uma tabela de acertos, erros, abstenções, cobertura, recuperação dos positivos e custo de coletar ou conciliar cada fonte. Conte um caso-base uma vez e identifique as vistas da mesma execução como relacionadas.
4. Em uma tarefa adicional com revisores, ofereça as mesmas fontes com e sem a explicação do EvidentGraph. Registre tempo, correção da decisão proposta e próxima verificação. Alterne a ordem das condições e use casos diferentes para reduzir efeito de aprendizagem.

Esta avaliação ainda precisa de casos independentes e participantes autorizados. Para a trilha de governança proposta, aplique o mesmo desenho ao vínculo entre agente, identidade efetiva, ferramenta, dado classificado e execução. Compare também o grafo com o assistente sobre a mesma visão autorizada. Registre o identificador do modelo, as citações conferidas e as abstenções. [Recorte candidato para a Fase III](../../docs/sidi/README.md#proposta-de-evolução-para-validar)

## Avaliação da investigação de governança

O conjunto inicial [governance_tasks.json](governance_tasks.json) tem oito perguntas em português para os dois cenários sintéticos do Aurora. Seis têm referências esperadas e duas exercitam abstenção. As perguntas iniciais foram preparadas junto com o protótipo. Um novo conjunto pode ter autoria separada, humana ou automatizada, com as referências fixadas antes de rodar os métodos. Registre a origem das perguntas. Use `--tasks` e, se houver novos cenários, sirva e informe em `--scenarios` a mesma versão avaliada.

Com o [servidor integrado e um provedor configurado](../../README.md#rodar-e-testar), comece com uma pergunta para verificar o acesso ao Gemini com uma única chamada. A pergunta `cpf-03` verifica se o modelo cita a lacuna no registro de envio do campo.

~~~sh
python -B evidence-graph/evaluation/evaluate_governance.py --provider gemini --task cpf-03 --out evidence-graph/evaluation/runs/gemini-smoke.json
~~~

Para comparar Gemini e OpenAI, use os mesmos insumos e o mesmo conjunto congelado de perguntas:

~~~sh
python -B evidence-graph/evaluation/evaluate_governance.py --provider gemini --out evidence-graph/evaluation/runs/governance-gemini-01.json
python -B evidence-graph/evaluation/evaluate_governance.py --provider openai --out evidence-graph/evaluation/runs/governance-openai-01.json
~~~

O resultado preserva os hashes das perguntas e dos cenários, as perguntas selecionadas, o provedor solicitado e o respondido, o modelo configurado, as referências selecionadas, abstenções, erros HTTP e latência da API. Uma referência de que um resultado é `UNKNOWN` pode ser a evidência correta para uma pergunta. Uma falha do provedor tem resultado próprio.

Para medir a tarefa humana, use a mesma versão do Aurora nas duas condições. Na manual, o revisor consulta as evidências, o mapa e o inventário. Na assistida, também pode consultar o assistente.

Prepare dois blocos equivalentes. Inclua em cada um uma pergunta que exige cruzar duas fontes e uma pergunta sem evidência suficiente. Fixe o gabarito antes do teste e mantenha as perguntas de treino fora da medição. Distribua os revisores entre as ordens manual primeiro e assistida primeiro e mude o bloco entre as duas condições de cada pessoa. Assim, ninguém repete a mesma pergunta.

Inicie o cronômetro quando a pergunta for apresentada e pare ao registrar a conclusão e as fontes. Julgue se a decisão bate com o gabarito e se as referências cobrem os pontos exigidos. Em casos críticos, registre separadamente se alguém aprovou uma ação sem evidência suficiente. Anote falhas técnicas à parte para distinguir acerto, tempo e disponibilidade do assistente.

Para cada tarefa, guarde pseudônimo, pergunta, condição, tempo e acerto. O argumento `--human` recebe registros neste formato.

~~~json
{"trials": [{"reviewer_id": "r1", "task_id": "cpf-01", "condition": "manual", "seconds": 42, "correct": true}]}
~~~

Use `manual` e `assistida` no registro. Compare acerto e tempo mediano por condição. O tempo humano e a latência da API têm medidas separadas.

Para agregar as medições já coletadas sem iniciar um servidor ou consultar um provedor, use `--human-only` com `--human`. Se a coleta usou outro conjunto de perguntas ou catálogo, informe os arquivos correspondentes com `--tasks` e `--scenarios`.

~~~sh
python -B evidence-graph/evaluation/evaluate_governance.py --human-only --human evidence-graph/evaluation/runs/tempos-revisao.json --out evidence-graph/evaluation/runs/relatorio-revisao.json
~~~

Use `--human` sozinho para incluir essas medições no relatório de uma rodada que também consulta a API.

### Ensaios locais de integração em 02/12/2026

Os ensaios em CPU usaram os dois cenários e as oito perguntas internas. O SmolLM2 135M não produziu resposta válida para as oito perguntas. O Qwen2.5 0.5B, após simplificar para referências numeradas, produziu uma resposta estruturalmente válida. A seleção dessa resposta omitiu uma evidência necessária e incluiu referências dispensáveis. As outras sete solicitações terminaram em erro da API. Nenhuma das duas abstenções esperadas foi confirmada. Os pesos rodaram localmente, sem chave de provedor pago.

O teste confirma que o servidor consegue chamar um modelo local e validar referências. Os modelos avaliados não atingiram a qualidade necessária para uma demonstração assistida confiável. O próximo ensaio deve usar o modelo escolhido para a demonstração e uma referência preparada sem consultar suas respostas. A medição com revisores nas condições manual e assistida ainda está pendente.

### Ensaio com a API da OpenAI

Em 02/12/2026, o `gpt-5.4-mini` selecionou a evidência esperada de envio indeterminado de CPF na chamada inicial (`cpf-03`). Na rodada completa, retornou oito respostas bem formadas e acertou as seis seleções com evidência disponível. Nas duas perguntas sem evidência, o comportamento esperado era a abstenção. A pergunta sobre o horário exato da primeira tentativa de consulta recebeu a referência à falta de registro de envio. A pergunta sobre o custo da indisponibilidade recebeu a referência ao teste de contingência ausente. Nenhuma das duas seleções respondeu ao que foi perguntado.

A mediana da latência do endpoint local, incluindo a chamada à OpenAI, foi de 1,29 s. A maior latência foi de 1,72 s. Os resultados se referem às oito perguntas internas e aos dois cenários sintéticos, na configuração com saída estruturada. A avaliação independente e a medição com revisores ficam em aberto.

| Entrada | SHA-256 |
| --- | --- |
| Perguntas | `e5894163b5cd474a833d9f0541f36454d30ac5b5ef787c7e76147c61775d372f` |
| Cenários | `0fcefbfc905a9217b2d047087126a6f1c9ff01f0a3bd0cd0976228529b0dfe56` |

### Comparar relevância e abstenção

A revisão `eg-evidence-selection-v2` descreve o atributo coberto, a entidade, o tipo de fonte e a cobertura de cada fato. O prompt exige correspondência com o que a pergunta pede. Uma falta de registro de envio ao modelo pode sustentar uma resposta sobre envio. Se a pergunta pedir o horário exato de uma tentativa anterior, esse fato fica fora da seleção.

O [conjunto de relevância](governance_relevance_tasks.json) traz perguntas adicionais preparadas no desenvolvimento. Inclui perguntas cuja resposta é um estado desconhecido da evidência correta e perguntas em que o fato mais parecido ainda é insuficiente. O ensaio anterior com oito perguntas fica como referência histórica. Para comparar modelos, use as mesmas perguntas, os mesmos cenários e a mesma versão de seleção. Uma comparação de versões do prompt deve registrar a mudança no contexto junto com a versão.

Para comparar dois modelos do mesmo provedor, sirva a mesma revisão em duas portas. Configure `EG_OPENAI_MODEL=gpt-5.4-mini` na porta 8766 e `EG_OPENAI_MODEL=gpt-6.1-terra` na 8767. Execute a mesma rodada em cada uma:

~~~powershell
$tarefas = 'evidence-graph/evaluation/governance_relevance_tasks.json'
$versao = 'eg-evidence-selection-v2'
python -B evidence-graph/evaluation/evaluate_governance.py --base-url http://127.0.0.1:8766 --provider openai --require-model gpt-5.4-mini --require-selection-version $versao --tasks $tarefas --out evidence-graph/evaluation/runs/mini-relevancia-01.json
python -B evidence-graph/evaluation/evaluate_governance.py --base-url http://127.0.0.1:8767 --provider openai --require-model gpt-6.1-terra --require-selection-version $versao --tasks $tarefas --out evidence-graph/evaluation/runs/terra-relevancia-01.json
~~~

A verificação inicial confirma a versão, o hash dos cenários e o modelo configurado. O avaliador confere também o modelo e a versão informados pelo servidor em cada resposta. Use `--task` para testar o acesso ao provedor com uma chamada. A validação em perguntas novas fica mais informativa ao variar também os cenários.

### Mini e Terra com o mesmo contexto em 02/12/2026

Uma chamada inicial confirmou o acesso ao Terra. Em seguida, cada modelo recebeu as mesmas 12 perguntas na mesma ordem, com os mesmos fatos e a revisão `eg-evidence-selection-v2`. Foram usadas as configurações padrão de raciocínio da API para cada modelo, `none` no Mini e `medium` no Terra. As medianas incluem a ida ao servidor local e à API da OpenAI. O ensaio não registrou tokens nem custo. [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra)

| Resultado | GPT-5.4 mini | GPT-6.1 Terra |
| --- | ---: | ---: |
| Seleções corretas entre perguntas com evidência | 5/6 | 6/6 |
| Abstenções corretas entre perguntas sem evidência | 2/6 | 6/6 |
| Respostas emitidas em perguntas sem evidência | 4 | 0 |
| Respostas com referências fora do gabarito | 5 | 0 |
| Erros de API | 0 | 0 |
| Latência mediana / máxima | 1,28 s / 1,74 s | 2,57 s / 3,02 s |

Na pergunta sobre autorização para transferir CPF, o Mini citou a política de leitura. Na pergunta sobre o tempo de interrupção do serviço, citou o teste de contingência e a lista de serviços afetados. Nenhuma dessas fontes informa o atributo perguntado. O Terra se absteve nos dois casos.

Em Chromium a 390 px, duas consultas adicionais ao Terra verificaram o fluxo pela interface. A pergunta sobre autorização de transferência mostrou abstenção sem links. A pergunta sobre o registro de envio mostrou a evidência `UNKNOWN` com um link que abriu o fato correspondente no painel. Essas consultas ficaram fora da tabela.

Nas oito perguntas históricas, repetir com o Mini e o contexto atual elevou as abstenções corretas de 0/2 para 2/2. As seleções corretas nas perguntas com evidência foram de 6/6 para 5/6. Na investigação restrita ao fallback de Reposição, a rodada nova também citou Previsão. O prompt e os metadados dos fatos mudaram juntos, e cada revisão teve uma rodada.

O Terra é o candidato para a próxima avaliação assistida. As duas bases são sintéticas e as perguntas foram elaboradas durante o desenvolvimento. O resultado caracteriza a seleção de fontes nessas condições. A qualidade da decisão e o tempo de trabalho de revisores ainda precisam de medição.

| Entrada ou relatório local | SHA-256 |
| --- | --- |
| Perguntas de relevância | `903939edfc6ce45ec7d825c8f1496732ac3dfc995a3fb40b6226ee0504345d34` |
| Cenários com metadados v2 | `7054f22bdd1ea97240f03a613fb0c9c89ec17ecefa5945d3a66b0ebd03d2205d` |
| Mini v2, relevância | `db57a9919582dc5280f63d3bab460aeb2dfd12fd43ef19bda9d1ed630e3d441b` |
| Terra v2, relevância | `0c7fa09c293caca21950c2bd426d175a5dd651d3f30e152ca56780d3cca1e2d2` |
| Mini v2, perguntas históricas | `c1ba5fdb6d482f147bfcf3b3336bcddb3c7ba5a4768c9191fbc0745e8a2b3104` |

Na verificação local, passaram 16 testes do núcleo e servidor de governança e 11 do avaliador de governança. A execução mais ampla em Windows passou 53 testes de avaliação com uma exclusão: `test_symlink_output_refused` falhou ao preparar a pasta porque o processo não podia criar um link simbólico (`WinError 1314`).

A regressão também passou nos 31 testes de contratos e revisor e nos 43 do modelo Aurora. Em Chromium 143 com Playwright 1.57.0 e sandbox, a Round4 passou os 13 casos com servidor estático, incluindo a variante documental, e os 12 do servidor de governança sem provedor. O caso manual simula a resposta de status com provedor desativado para que a navegação não interrompa o carregamento de uma página 404 do servidor estático.

### Validação técnica com busca por palavras

O [conjunto de validação](governance_validation_tasks.json) contém 12 perguntas novas sobre os dois cenários sintéticos. Um subagente preparou as perguntas e as referências, e outro conferiu o gabarito contra os fatos do catálogo antes da rodada. Cinco perguntas exigem duas referências. Seis pedem atributos que o catálogo não registra.

O comparador `eg-lexical-overlap-v1` conta termos em comum entre a pergunta e cada fato, usando rótulo, detalhe e os mesmos quatro campos de contexto disponíveis ao assistente. A regra usa pelo menos dois termos coincidentes e metade dos termos úteis da pergunta. Os melhores resultados empatados são apresentados juntos. Os critérios foram fixados antes de comparar com o gabarito. A busca roda offline com a biblioteca padrão do Python.

~~~powershell
$tarefas = 'evidence-graph/evaluation/governance_validation_tasks.json'
python -B evidence-graph/evaluation/governance_lexical.py --tasks $tarefas --out evidence-graph/evaluation/runs/lexical-validacao-01.json
python -B evidence-graph/evaluation/evaluate_governance.py --base-url http://127.0.0.1:8767 --provider openai --require-model gpt-6.1-terra --require-selection-version eg-evidence-selection-v2 --tasks $tarefas --out evidence-graph/evaluation/runs/terra-validacao-01.json
~~~

Os relatórios guardam os hashes das perguntas e dos cenários, a ordem das tarefas e os fatos selecionados. Confira esses campos antes de comparar. O ensaio mede o desempenho na seleção de evidências em perguntas com gabarito. Ganho de tempo e qualidade de decisão de usuários são medidas de uma avaliação de uso.

Em 02/12/2026, o Terra foi consultado nas 12 perguntas novas. Para a rodada anterior, o resultado do Terra veio do relatório já registrado. Nos dois conjuntos, os métodos usaram os mesmos arquivos de perguntas e cenários.

| Conjunto | Método | Seleções corretas com evidência | Abstenções corretas sem evidência |
| --- | --- | ---: | ---: |
| Relevância | Busca por palavras | 3/6 | 4/6 |
| Relevância | GPT-6.1 Terra | 6/6 | 6/6 |
| Validação | Busca por palavras | 1/6 | 4/6 |
| Validação | GPT-6.1 Terra | 6/6 | 6/6 |

Na pergunta sobre a falha no modelo primário e a alternativa configurada para Reposição, a busca achou a falha. O Terra encontrou também a configuração da alternativa, que estava em outro fato. Nas cinco perguntas novas que exigiam dois fatos, o Terra devolveu os dois em todos os casos. A busca apresentou referências sem suporte em duas das seis perguntas novas com abstenção esperada. Nessa rodada, o Terra não teve erros de API e a latência mediana foi de 3,19 s. Os dois conjuntos exercitam o mesmo par de cenários sintéticos.

| Entrada ou relatório local | SHA-256 |
| --- | --- |
| Perguntas de validação | `79a6cb3ba457768471711b8fcd198779b748adb5dca358dd8385be1bc907ec2f` |
| Busca por palavras, relevância | `d74051ffddf45178271ddbd56ca95430a5c46302c7823ba460f01ce628737864` |
| Busca por palavras, validação | `faed923ed4cfe5b76243781b91eb0d49418110743490829df3fb42ed4b3448c2` |
| Terra, validação | `0afddc58f5d87af8d874106ee28f223f9f0d28af6790fafe257a5be2af385877` |

### Comparação com Gemini 3.5 Flash-Lite

Em 02/12/2026, o Gemini 3.5 Flash-Lite recebeu as mesmas 12 perguntas de validação, na mesma ordem e com a revisão `eg-evidence-selection-v2` usada pelo Terra. O servidor do Gemini carregou o catálogo mais recente. A comparação dos objetos do catálogo confirmou que os dois cenários apresentados ao modelo, `cpf` e `modelo`, permaneceram idênticos aos da rodada do Terra.

| Modelo e revisão | Seleções corretas com evidência | Abstenções corretas sem evidência | Erros de API |
| --- | ---: | ---: | ---: |
| GPT-6.1 Terra, v2 | 6/6 | 6/6 | 0 |
| Gemini 3.5 Flash-Lite, v2 | 6/6 | 4/6 | 0 |
| Gemini 3.5 Flash-Lite, prompt experimental v3 | 5/6 | 4/6 | 0 |
| Gemini 3.5 Flash-Lite, v2 com raciocínio médio | 6/6 | 5/6 | 0 |
| Gemini 3.8 Flash, v2 com raciocínio médio | 4/6 | 2/6 | 6 |
| Gemini 4 Hydrogen, v2 com raciocínio médio | 6/6 | 6/6 | 0 |

O Gemini citou uma leitura feita pelo agente em uma pergunta sobre entrega direta à pessoa operadora. Também citou o impacto da indisponibilidade em uma pergunta sobre a quantidade de novas tentativas. O prompt experimental v3 reforçou a correspondência entre o valor solicitado, os papéis dos participantes e o escopo da fonte. As duas abstenções continuaram incorretas e uma resposta que estava correta passou a citar uma fonte extra. A v2 foi mantida.

O ensaio de raciocínio reutilizou a v2 e enviou `reasoning_effort=medium` com `max_tokens=4096`. O Flash-Lite passou a se abster sobre a quantidade de novas tentativas. Continuou a citar uma leitura feita pelo agente quando a pergunta era sobre a entrega direta à pessoa operadora. [Configuração documentada pelo Google](https://aistudio.google.com/docs/openai#thinking)

O Gemini 3.8 Flash acertou as seis perguntas que completou. As outras seis retornaram HTTP 502 após cerca de 20 s, o limite da chamada ao provedor.

Em uma rodada posterior com o mesmo gabarito, o Gemini 4 Hydrogen igualou o Terra nas 12 perguntas e se absteve no caso de entrega direta de CPF à pessoa operadora. A latência mediana do endpoint local foi de 4,52 s e a maior, de 10,61 s. O relatório confirmou `medium` antes da primeira pergunta e em todas as respostas. O ensaio do Hydrogen cobriu os cenários de CPF e indisponibilidade do modelo.

O ensaio usa cenários sintéticos e mede a seleção de fontes e a abstenção. Os relatórios preservam os resultados por pergunta.

Para reproduzir o perfil do Flash-Lite, inicie o servidor local com `EG_GEMINI_MODEL=gemini-3.5-flash-lite`, `EG_GEMINI_REASONING_EFFORT=medium` e uma chave Gemini. O avaliador verifica o modelo, o nível de raciocínio, a versão da seleção e o catálogo antes de consultar o provedor.

~~~powershell
python -B evidence-graph/evaluation/evaluate_governance.py --provider gemini --require-model gemini-3.5-flash-lite --require-reasoning-effort medium --require-selection-version eg-evidence-selection-v2 --tasks evidence-graph/evaluation/governance_validation_tasks.json --out evidence-graph/evaluation/runs/gemini-flash-lite-medium-validacao.json
~~~

| Relatório | SHA-256 |
| --- | --- |
| `gemini-20261202070231-terra-validacao.json` | `96a83b2be16d68f2e0aba77cedc804e2c6e7f3f22a02ee65baa3c8e2cb970acd` |
| `gemini-20261202070603-validacao-v3.json` | `accd9ff9eca58ecbe87a5c61c6a1ccc8921bc9ca29d54ac5c4df3353a95398fb` |
| `gemini-20261202100840-gemini-3.5-flash-lite-medium-validation.json` | `c54b199adfb795989e3530346c6973fee75f46b07a852774ffd4598c0a992140` |
| `gemini-20261202100840-gemini-3.8-flash-medium-validation.json` | `d3b333a5820a672ed1df4063f8db06b0f7620e58fad54187392c8babb4ef0f3c` |
| [Hydrogen, validação](reports/hydrogen-medium-validacao.json) | `e207dcb3958e921a4fe4df7ed8d2459c4cced3b81c3820b4a7c004864cc6daff` |
| [Hydrogen, troca e revogação](reports/hydrogen-medium-mudancas.json) | `efc9150f4c3b7ef84517c69c189a27a49108a391148e8d00380a2aa2e7e78bc2` |

O [catálogo arquivado do Hydrogen](fixtures/governance-scenarios-hydrogen-20261202.json) preserva os quatro cenários usados nas duas rodadas. A verificação abaixo confere os hashes e recalcula seleções, abstenções e totais a partir dos IDs registrados, com os gabaritos originais.

~~~sh
python -B -m unittest discover -s evidence-graph/evaluation -p test_governance_reports.py
~~~

### Troca de modelo e revogação de leitura

O catálogo padrão também oferece dois cenários novos. Na troca de modelo, a configuração declara a versão nova, uma execução registrada em produção usa a anterior e o teste com a nova termina em homologação. Falta teste do novo modelo em produção. Na revogação, a política passa a negar a leitura, o teste posterior registra uma recusa e o envio ao modelo continua indeterminado.

O [gabarito de mudanças](governance_change_tasks.json) tem 12 perguntas, seis com fonte pertinente e seis com abstenção esperada. Quatro exigem duas fontes e duas têm como resposta uma lacuna explícita `UNKNOWN`. A busca por palavras obteve **2/6** seleções corretas e **5/6** abstenções corretas. Em 02/12/2026, o Gemini 4 Hydrogen com raciocínio médio obteve **6/6** seleções corretas e **6/6** abstenções corretas, com mediana de 3,94 s e máxima de 7,53 s no endpoint local. Três dessas perguntas já tinham sido consultadas no smoke do Gemini 3.5 Flash-Lite. A comparação com o Terra cobre somente o conjunto anterior.

~~~powershell
python -B evidence-graph/evaluation/governance_lexical.py --tasks evidence-graph/evaluation/governance_change_tasks.json --out evidence-graph/evaluation/runs/lexical-mudancas-01.json
~~~

Inicie o servidor com o catálogo padrão de quatro cenários, `EG_GEMINI_MODEL=gemini-4-hydrogen` e `EG_GEMINI_REASONING_EFFORT=medium`. A versão do prompt, o identificador do modelo, o nível de raciocínio e o hash do catálogo são verificados antes das consultas.

~~~powershell
python -B evidence-graph/evaluation/evaluate_governance.py --provider gemini --require-model gemini-4-hydrogen --require-reasoning-effort medium --require-selection-version eg-evidence-selection-v2 --tasks evidence-graph/evaluation/governance_change_tasks.json --out evidence-graph/evaluation/runs/hydrogen-mudancas-01.json
~~~

| Entrada ou relatório local | SHA-256 |
| --- | --- |
| Catálogo com os quatro cenários | `615379e43213a656ae389aad637df99968c8774481fb6788a2886ef1db6c447e` |
| Perguntas sobre troca e revogação | `1e7de84cda2ad3baf41e06f7dc3c2430adde63e7541bea965fe8730404d0ae7d` |
| Busca por palavras, mudanças | `ac7bc6a18175cf4619416a3175a0b3ed9443e0a0a76424c6538e06f5ce88232c` |

O [catálogo histórico v2](fixtures/governance-scenarios-v2.json) preserva os bytes usados na comparação Mini × Terra e na validação técnica inicial. Ao repetir uma dessas rodadas, use esse arquivo com `--scenarios` no servidor e no avaliador. A busca offline também aceita a opção. O servidor entrega ao navegador o mesmo catálogo carregado para as consultas, com hash verificável no status.

Na branch local, passaram 20 testes de governança, 14 de avaliação e 13 de navegador com Chromium em loopback. A verificação no navegador abriu os dois novos casos, recarregou a seleção e seguiu o ativo até o mesmo grafo. Um provedor simulado permitiu testar o fluxo HTTP das 12 perguntas e o isolamento entre os cenários. A busca offline sobre o catálogo v2 arquivado reproduziu o relatório original byte a byte.

### Verificação local da revisão de candidatura

| Área | Testes aprovados |
| --- | ---: |
| Revisor OpenAPI, demonstração Stripe e manifestos | 31 |
| Modelo Aurora | 43 |
| Governança | 20 |
| Avaliação, incluindo o assistente e a busca offline | 57 |
| Inferência e correção de negócio | 62 |
| Laboratório, incluindo autorização e isolamento de capturas | 124 |
| Revisão L7 | 20 |
| Chromium via HTTP, com sandbox | 49 |

Os 49 testes de navegador incluem 13 das demonstrações públicas, 22 do laboratório e 14 da revisão L7. Em 320 e 1440 pixels, a conferência da governança verificou a cobertura dos fatos, contraste, operação por teclado e ausência de rolagem horizontal. Os testes de links simbólicos passaram no Ubuntu via WSL. Em um checkout temporário com `core.autocrlf=true`, os hashes dos catálogos e gabaritos foram preservados. O ensaio com Terra para os casos novos segue pendente. [Comandos de verificação por área](../../.agents/skills/validar-entrega-evidentgraph/SKILL.md)

## Avaliação do assistente nas três entradas

O [gabarito por caso](assistant_demo_tasks.json) reúne seis perguntas, duas por entrada. Uma pede evidência de um fato registrado e a outra pede uma informação ausente. Os casos cobrem um resultado do leitor simulado em Stripe, a classificação de um consumidor no Aurora e a comparação de permissões em Governança. A pontuação registra a seleção de fatos obrigatórios, citações adicionais fora do gabarito, abstenções e erros HTTP.

A avaliação confere os hashes do [catálogo de Governança](../governance/scenarios.json) e do [catálogo de Stripe e Aurora](../governance/demo-scenarios.json) antes de consultar o modelo. No navegador, a suíte usa respostas de teste para conferir o escopo da pergunta, a abertura das citações e a limpeza da resposta ao mudar de contexto.

Para avaliar o Hydrogen pelo site público, execute na raiz do repositório. A execução usa a cota pública e registra as perguntas restantes se o servidor recusar a próxima consulta.

~~~sh
python -B evidence-graph/evaluation/evaluate_governance.py --public-site --provider gemini --require-model gemini-4-hydrogen --require-reasoning-effort medium --require-selection-version eg-evidence-selection-v2 --demo-scenarios evidence-graph/governance/demo-scenarios.json --tasks evidence-graph/evaluation/assistant_demo_tasks.json --out evidence-graph/evaluation/runs/hydrogen-tres-entradas.json
~~~

Para testar um servidor local com a mesma configuração, omita --public-site. Se necessário, indique a URL local com --base-url.

Em 2 de dezembro de 2026, na versão 4fd1aad publicada na Vercel, o Gemini 4 Hydrogen com raciocínio médio selecionou as evidências esperadas nas três perguntas respondíveis e se absteve nas três sem evidência. A mediana de latência da API foi de 3,53 s. A rodada cobre um recorte por entrada. [Relatório de produção](reports/hydrogen-tres-entradas-producao-20261202.json)
