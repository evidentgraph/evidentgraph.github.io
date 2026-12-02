# Revisão de remoção de um campo de API

## Relatório local de mudança e teste

`review_change.py` recebe dois contratos OpenAPI 3 em JSON, uma operação e um caminho
de campo. Confere a remoção na declaração da resposta JSON escolhida e produz Markdown
ou JSON. Um resultado de teste opcional acrescenta a evidência sobre uma integração.
O comando usa Python 3.12 ou posterior e a biblioteca padrão.

A partir deste diretório, rode o exemplo sintético de pedidos para gerar os resultados
dos leitores antigo e adaptado. Cada execução compara a mesma expectativa de negócio nas
duas versões do contrato.

```sh
python -B examples/orders/run_test.py legacy > teste-legado.json
python -B examples/orders/run_test.py adapted > teste-adaptado.json
python -B review_change.py --before examples/orders/before.json --after examples/orders/after.json --method GET --endpoint "/orders/{id}" --field customer_id --evidence teste-legado.json
python -B review_change.py --before examples/orders/before.json --after examples/orders/after.json --method GET --endpoint "/orders/{id}" --field customer_id --evidence teste-adaptado.json --format json
python -B review_change.py --before examples/orders/before.json --after examples/orders/after.json --method GET --endpoint "/orders/{id}" --field customer_id
```

O primeiro relatório mostra **regressão confirmada no cenário testado**. O segundo
registra **sem regressão observada no cenário testado**. O terceiro registra **evidência
insuficiente**, mesmo com a remoção documentada. Os dois arquivos de teste do exemplo
são gerados localmente. Use destinos fora do Git para resultados de trabalho.

- `--field` recebe um segmento. Para `parent.details.id`, passe
  `--field parent --field details --field id`. `--status` escolhe a resposta e tem valor
  padrão `200`. A mídia deve ser `application/json`.
- `--evidence` aceita um JSON `eg-consumer-test/v1`, no formato emitido pelo exemplo.
  Identifique o cenário em `id`, a integração em `integration`, sua revisão em
  `revision` e o comportamento esperado em `expectation`. O objeto `scope` contém
  `method` em maiúsculas, `endpoint`, `response_status` como texto e `field` como lista de
  segmentos. `before` e `after` guardam `contract_sha256` dos arquivos OpenAPI exatos e
  `outcome` com `passed`, `failed` ou `not_run`.
- Um teste de outro escopo, hashes divergentes ou uma execução anterior inconclusiva
  deixa a integração sem evidência suficiente. O relatório preserva a fonte do resultado
  fornecido. A autoria, a execução e a cobertura do teste dependem da fonte.
- `run_url` na raiz de `eg-consumer-test/v1` é uma referência opcional à execução
  que produziu o arquivo. Informe uma URL HTTPS estável, sem credenciais,
  parâmetros ou fragmento. O revisor preserva a referência no JSON e no Markdown.
  Aponte para a execução após confirmar o acesso adequado ao link e ao relatório.

- A saída vai para o terminal. Use `--format json` para consumo por ferramentas
  e redirecione para um arquivo se quiser guardá-la. Erros de entrada ou seleção
  fora do recorte retornam código 2. Uma análise concluída retorna 0 para qualquer
  um dos três resultados do consumidor.

O revisor consulta arquivos locais e preserva os originais. O relatório contém apenas
o recorte da operação, hashes, nomes de arquivos e os dados selecionados da evidência.
Revise esses dados antes de compartilhar material de uma integração privada.

## Piloto em uma integração autorizada

1. Escolha uma rota, um campo e uma expectativa de negócio. Registre as duas versões do contrato, a revisão do consumidor e o ambiente usado no teste.
2. Execute a mesma verificação nas duas versões. Anexe o JSON ao resultado da execução e inclua a URL estável em `run_url`.
3. Gere o relatório e inclua-o como informação na revisão do pull request. Compare a conclusão, o tempo e a próxima verificação pedida com o fluxo habitual de revisão de contrato e testes.

Use um canal ao qual os revisores possam ter acesso. Se faltar execução ou cobertura, registre qual verificação resolveria a dúvida no escopo. [Critérios do piloto](https://github.com/evidentgraph/evidentgraph.github.io/issues/9)

## Gerador da visualização para contratos públicos

Este adaptador recebe dois contratos OpenAPI 3 JSON e uma descrição delimitada
do caso. Confere a presença do campo selecionado antes e sua ausência no mesmo
objeto depois; apresenta as fontes no grafo, lista, detalhes e exportação M3.
Consumidores continuam desconhecidos. Não executa a API, código de consumidores,
oasdiff ou uma previsão geral de impacto.

Essa descrição vale para o modo documental padrão. A opção explícita
`--with-consumer-demo` acrescenta a execução local do exemplo próprio descrito
abaixo; consumidores **reais** continuam desconhecidos.

O caso público preparado usa a [mudança de faturamento da Stripe em
2025-03-31.basil](https://docs.stripe.com/changelog/basil/2025-03-31/adds-new-parent-field-to-invoicing-objects).
As cópias dos dois contratos completos e a licença estão versionadas no
[caso Stripe](../caso-stripe/README.md). O material público real não é um piloto
com clientes. Um estudo anterior executou oasdiff separadamente;
seu resultado não é reexecutado nem apresentado como resultado deste adaptador.

## Preparar a entrada

Criar um JSON externo ao repositório no formato abaixo. Valores entre sinais de
menor/maior são instruções de preenchimento, não fontes ou hashes existentes.
Os caminhos de arquivos são relativos ao JSON de entrada; também se aceitam
caminhos absolutos locais. As URLs são referências, nunca baixadas pelo builder.

```json
{
  "schema_version": "eg-contract-case/v1",
  "material_kind": "public_contracts",
  "title": "Revisão de um campo da resposta",
  "captured_at": "<data ISO 8601 com fuso da preservação>",
  "endpoint": "/v1/invoices/{invoice}",
  "method": "GET",
  "response_status": "200",
  "field": ["subscription"],
  "replacement_field": ["parent", "subscription_details", "subscription"],
  "documentation_url": "<URL HTTPS da orientação original>",
  "migration_note": "<orientação documental, com condições e limites>",
  "before": {"file": "before.json", "sha256": "<SHA-256>", "url": "<URL HTTPS fixada>"},
  "after": {"file": "after.json", "sha256": "<SHA-256>", "url": "<URL HTTPS fixada>"},
  "license": {"file": "LICENSE", "sha256": "<SHA-256>", "url": "<URL HTTPS da licença>"}
}
```

`replacement_field` pode ser omitido. Quando informado, sua presença também é
conferida no contrato posterior. Isso não infere equivalência entre campos:
a indicação e a orientação vêm do autor do caso e da documentação citada.
`license` preserva o aviso de licença fornecido; no caso Stripe, a licença MIT
dos contratos acompanha a visualização.

## Gerar e abrir

Python 3.12 ou posterior; sem dependências novas:

```sh
python3 evidence-graph/contract-case/build_case.py --case /caminho/case.json --out /caminho/nova-pasta
python3 -m http.server 8766 --bind 127.0.0.1 --directory /caminho/nova-pasta
```

Abra a porta local no navegador. No artefato gerado, o seletor alterna entre o caso e o Grupo
Aurora. Na [demonstração pública](https://evidentgraph.vercel.app/stripe/), a seção **Casos** da barra lateral oferece
as mesmas entradas nas três páginas, e a marca EvidentGraph leva à página inicial.
O builder recusa sobrescrever uma pasta existente. As cópias dos contratos,
o manifesto e `case-bundle.json` ficam na saída; nenhuma entrada ou arquivo de
`preview-m2/` é reescrito. Publicação requer uma decisão específica do proponente.

As saídas geradas incluem uma cópia de `brand/` com as fontes e licenças. O
caso publicado preserva o resultado já registrado.

## Interpretação

O mapa representa duas respostas versionadas e seus campos documentados. Cada
vínculo `CONTAINS` pertence ao respectivo contrato; não há ligação operacional
inventada entre versões. A lista mostra o mesmo recorte. Detalhes e evidências
têm links próprios, com a mesma origem da visualização. Fontes completas podem
ser baixadas localmente e conferidas pelo hash do manifesto.

Não há consumidores, equipes de integração ou telemetria neste conjunto.
`UNKNOWN` e `NOT_VERIFIED` continuam explícitos. Ausência do campo na declaração
do objeto não demonstra, sozinha, sua ausência em toda resposta de execução;
também não identifica os consumidores afetados. É necessário conhecer a versão
adotada pela integração, seu uso do campo e um teste pertinente.

## Limites da entrada

- Dois arquivos JSON de até 10 MiB cada, OpenAPI 3, resposta `application/json`.
- Caminho de propriedades explícitas de um objeto. Referências internas e
  `anyOf` com uma única alternativa são percorridos; composições ambíguas,
  condicionais, listas, chaves estruturais junto a essas referências, ciclos
  e pais ausentes exigem revisão manual.
- Referências externas, JSON inválido/duplicado, hashes divergentes e um campo
  não removido são recusados. Nenhum endereço externo é resolvido.
- O hash verifica integridade da cópia, não autentica sua autoria. A classificação
  como material público é declarada na entrada e precisa ser sustentada pelas fontes.
- Esta entrada delimitada não é importador corporativo, coletor, interface de
  upload ou motor completo de comparação OpenAPI. O contrato M1 e a L7 não mudam.

## Verificação

```sh
cd evidence-graph/contract-case
python3 -m unittest -v test_case
```

Os testes usam contratos mínimos fictícios para verificar recusas, hashes,
preservação da saída, separação das versões e ausência de consumidores inventados.
Também conferem os arquivos do caso Stripe e da marca pelos manifestos publicados.
Os percursos reais de navegador estão em `../demo-ui/test_review_round3.cjs`;
fornecer `EG_PLAYWRIGHT_MODULE`, `EG_PREVIEW_URL`, `EG_CASE_URL` e uma pasta nova
externa em `EG_BROWSER_OUTPUT`. Aponte `EG_PREVIEW_URL` para `/evidence-graph/preview-m2/`
no servidor local para verificar a normalização dos links antigos. Para o caso
com leitor simulado publicado, use
`EG_DOCUMENTARY_CHECKS=0` para reservar os testes exclusivos da variante documental
à saída local correspondente. A alternância entre as páginas é verificada nos dois modos.
Os testes usam sandbox habilitado e não instalam navegador.

## Consumidor simulado da Stripe

O incremento [34](https://github.com/evidentgraph/evidentgraph.github.io/blob/87ad7daee2eeededabfd7fe37d0615b499f967f6/evidence-graph/core/docs/34_SIMULATED_CONSUMER.md) demonstra uma tarefa pequena:
associar a fatura à assinatura indicada, preservando a diferença entre ausência
explícita e informação insuficiente. Código, recortes e expectativas são próprios,
preparados para demonstração; nenhum deles foi extraído de um cliente da Stripe.

```sh
python3 evidence-graph/contract-case/build_case.py --case /caminho/case.json --out /caminho/nova-demo --with-consumer-demo
python3 -m http.server 8767 --bind 127.0.0.1 --directory /caminho/nova-demo
```

O sinalizador executa somente `legacy_invoice` e `migrated_invoice` deste módulo,
em recortes fixos de `consumer_demo_cases.json`. Não carrega código da entrada,
não usa SDK, rede, conta, credencial, banco ou pagamento. Antes da execução,
confere hashes, o par Acacia/Basil e os tipos/condições dos campos selecionados
nos contratos preservados. Outros pares são recusados. Isso **não** valida
recortes como respostas completas do fornecedor.

`demo/result.json` registra cada entrada, expectativa, saída, exceção, versão e
data de execução. Código e recortes executados acompanham a saída e são fixados
por SHA-256. Para reproduzir, usar o projeto com esta revisão e o comando acima;
o arquivo de código baixado isoladamente não é um aplicativo. A execução nova
tem outro horário e hash; não sobrescrever a anterior.

O espaço combinado inclui seis ativos e quatro relações. Quatro ativos e duas
relações `CONTAINS` continuam documentais; os outros dois ativos são leitores
simulados. `DEMO_READS`, limitado a essa visualização gerada, declara qual campo
o código de cada leitor usa. Não representa uma chamada coletada, nem acrescenta
um consumidor real à análise M1. `results[].consumers` e cobertura real continuam
vazios/UNKNOWN. A lista, detalhes, links e exportação conservam essa distinção.

O navegador mostra resultados já executados; escolher outro cenário não roda
Python ou chama a Stripe. Os 23 registros correspondem a nove cenários preparados
(cinco com antes/depois e quatro de robustez somente depois), em até três
combinações de código/contrato. Não são 23 consumidores nem testes independentes.
As divergências do leitor antigo são o fenômeno demonstrado, não falhas da suíte.

```sh
cd evidence-graph/contract-case
python3 -m unittest -v test_case test_consumer_demo test_review_change
```

As suítes verificam o adaptador, a integridade dos ativos publicados, os leitores
simulados e o revisor. Cobrem mudanças de entrada, resultados de teste divergentes,
ausência de evidência e o vínculo entre os hashes dos contratos e o resultado.
O teste de navegador usa
`../demo-ui/test_consumer_demo.cjs` com `EG_PLAYWRIGHT_MODULE`, `EG_CASE_URL`
e uma nova pasta externa em `EG_BROWSER_OUTPUT`.

## Compartilhar o exemplo e retomar a comparação

Os links incluem `eg_example` com o identificador do cenário selecionado. Abrir
em outra aba, recarregar e usar Voltar/Avançar conserva essa seleção, inclusive
quando o link abre um detalhe ou uma evidência. Identificadores desconhecidos
mostram aviso e usam o exemplo padrão; Aurora e o modo documental não carregam
uma seleção de exemplo. Notas e verificações locais não entram no endereço.

O resumo da revisão reúne a mudança no contrato, o resultado do leitor quando
disponível, o impacto real desconhecido e a próxima verificação. Os botões
**Comparar contratos** e **Ver resultados simulados** levam a seções próprias.
O mapa e o inventário oferecem retorno ao resumo. Ao sair dos detalhes, os
botões retornam à comparação correspondente ao registro aberto. A seleção e
a navegação não executam novamente os leitores.

`../demo-ui/test_review_round4.cjs` verifica esses comportamentos, a análise em
320/390 pixels, nomes acessíveis, foco por teclado e identificação local de dados
fictícios. Requer `EG_PREVIEW_URL`, `EG_CASE_URL`, `EG_PLAYWRIGHT_MODULE` e uma nova
pasta em `EG_BROWSER_OUTPUT`; `EG_DOCUMENTARY_URL` opcional acrescenta a variante
sem consumidor. Não instala navegador nem publica arquivos. O [registro da rodada 36](https://github.com/evidentgraph/evidentgraph.github.io/blob/87ad7daee2eeededabfd7fe37d0615b499f967f6/evidence-graph/core/docs/36_M3_CONSOLIDATED_UX_FIXES.md) descreve
os resultados observados e os limites da avaliação.
