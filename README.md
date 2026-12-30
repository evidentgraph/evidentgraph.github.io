# EvidentGraph

EvidentGraph é um protótipo de pesquisa aplicada para **investigar o impacto de mudanças em APIs, dados, sistemas e agentes com evidência rastreável**. Uma equipe de software ou plataforma pode usar o protótipo para investigar o que mudou, quais integrações podem ser afetadas e o que falta verificar antes de aprovar a mudança.

O EvidentGraph é um **projeto em equipe da Residência em TIC do SiDi**. O trabalho na residência começou na Disciplina de Projetos e segue voltado a investigar um problema de engenharia, testar hipóteses técnicas e avaliar a compreensão da solução por outras pessoas. A tese técnica reúne configuração e catálogos, código e contratos, autorização, lineage e registros de execução para responder **o que pode acessar**, **o que foi observado** e **o que uma mudança pode afetar**. [Contexto da residência e entregas](docs/sidi/README.md)

## Experimentar

Acesse a [página inicial do EvidentGraph](https://evidentgraph.vercel.app/) para escolher uma demonstração.

Quem está chegando à equipe pode começar pelo [guia dos três casos](docs/casos.md). Ele mostra como refazer cada investigação e conferir até onde as evidências permitem chegar.

| Experiência | O que você pode verificar |
| --- | --- |
| [Caso Stripe](https://evidentgraph.vercel.app/stripe/) | Contratos públicos Acacia e Basil registram a remoção de `subscription` do mesmo objeto em `GET /v1/invoices/{invoice}`. Leitores próprios, com entradas simuladas, mostram formas de perder ou preservar a associação. São nove cenários e 23 registros de execução. O seletor de API também abre Pedidos, um exemplo com contratos sintéticos e registros do próprio importador. Consumidores reais permanecem `UNKNOWN` e sua execução, `NOT_VERIFIED`. |
| [Grupo Aurora](https://evidentgraph.vercel.app/aurora/) | Em um catálogo fictício com 240 ativos e 512 relações, percorra o grafo e a lista de conexões, investigue mudanças, inspecione evidências e exporte recortes. Notas e verificações manuais ficam no navegador. |
| [Governança de IA no Grupo Aurora](https://evidentgraph.vercel.app/governanca/) | Investigue acesso e revogação de leitura, indisponibilidade de um modelo e divergências entre uma troca configurada e a execução observada. |
| [Revisor local para APIs](evidence-graph/contract-case/README.md) | Compare dois contratos OpenAPI 3 em JSON para verificar a remoção de um campo de resposta. Um registro opcional de teste de integração permite informar o resultado no cenário coberto. O comando devolve Markdown ou JSON. |
| [Laboratório L1–L5](evidence-graph/lab-runtime/README.md), [avaliação L6](evidence-graph/evaluation/README.md) e [revisão L7](evidence-graph/review-ui/README.md) | Experimentos locais com dados fictícios, HTTP real, SQLite e OpenTelemetry. A revisão L7 deixa visíveis o indício de uso, a inferência delimitada e o resultado do teste registrado. O viewer L7 é gerado e executado localmente. |

Em cada uma das três entradas, o menu **Casos** permite trocar de experiência e o logotipo volta à inicial. O **Assistente de IA** consulta as evidências do exemplo Stripe, da mudança Aurora ou do cenário de Governança que você selecionou. [Perguntas e gabaritos](evidence-graph/evaluation/assistant_demo_tasks.json)

A remoção de um campo, a execução de um leitor e a quebra de uma expectativa de negócio são evidências diferentes. Os testes caracterizam cenários preparados. A hipótese de que a combinação de fontes produz revisões mais úteis ainda precisa de avaliação independente, assim como o valor para equipes reais. O projeto mantém configuração, código e resultados verificáveis no Git. [Arquitetura, semântica e limites da avaliação](docs/arquitetura.md)

## Rodar e testar

Use Git e Python 3.12 ou posterior. No Windows, substitua `python3` por `python`, `py -3` ou pelo caminho do executável disponível. O servidor local abre as mesmas páginas e os mesmos cenários versionados usados na Vercel.

~~~sh
git clone --branch main https://github.com/evidentgraph/evidentgraph.github.io.git EvidentGraph
cd EvidentGraph
python3 -B evidence-graph/governance/serve.py --port 8765
~~~

Abra o [caso Stripe](http://127.0.0.1:8765/stripe/), o [Grupo Aurora](http://127.0.0.1:8765/aurora/) ou a [governança de IA](http://127.0.0.1:8765/governanca/). A revisão manual usa as mesmas evidências em ambos os ambientes. Use **Copiar link desta vista** para compartilhar a seleção atual.

Para testar o Gemini, inicie o mesmo servidor em um terminal interativo e informe a chave quando pedida. O campo fica oculto e vale para aquela execução.

~~~sh
python -B evidence-graph/governance/serve.py --ask-key gemini
~~~

Para habilitar Gemini e OpenAI ao mesmo tempo, execute:

~~~sh
python -B evidence-graph/governance/serve.py --ask-key gemini --ask-key openai
~~~

Abra o **Assistente de IA** em um dos casos e escolha o provedor, se houver mais de um disponível. A seleção muda na próxima pergunta. Para trocar uma chave, reinicie o servidor com as opções dos provedores que deseja usar. O servidor também aceita credenciais fornecidas pelo ambiente.

| Provedor | Chave no ambiente | Variável para trocar o modelo | Modelo inicial |
| --- | --- | --- | --- |
| Gemini | `GEMINI_API_KEY` | `EG_GEMINI_MODEL` | `gemini-3.8-flash` |
| OpenAI | `OPENAI_API_KEY` | `EG_OPENAI_MODEL` | `gpt-5.4-mini` |
| Compatível ou local | `EG_AI_API_KEY` em HTTPS remoto | `EG_AI_MODEL` | Informe um modelo e `EG_AI_BASE_URL`, por exemplo `http://127.0.0.1:11434/v1`. |

No Gemini, `EG_GEMINI_REASONING_EFFORT=medium` ativa o nível avaliado com o Hydrogen e o Flash-Lite. O teto é de 4.096 tokens de saída, incluindo raciocínio. Com a variável vazia, é usado o nível padrão do modelo com teto de 1.024 tokens. [Comparação com Gemini](evidence-graph/evaluation/README.md#comparação-com-gemini-35-flash-lite) · [Configuração documentada pelo Google](https://aistudio.google.com/docs/openai#thinking)

Para comparar o GPT-6.1 Terra com o GPT-5.4 mini, escolha o modelo ao iniciar o servidor. No PowerShell:

~~~powershell
$env:EG_OPENAI_MODEL = 'gpt-6.1-terra'
python -B evidence-graph/governance/serve.py --ask-key openai
~~~

Compare as configurações com as mesmas perguntas e evidências. O acesso ao modelo depende do projeto da OpenAI. [Catálogo da API da OpenAI](https://developers.openai.com/api/docs/models) · [Protocolo de comparação](evidence-graph/evaluation/README.md#comparar-relevância-e-abstenção)

Use `EG_AI_PROVIDER` com `gemini`, `openai` ou `custom` para escolher a opção inicial. Uma falha do provedor escolhido fica visível e a próxima escolha continua com o usuário. A chave fica no servidor. Ao perguntar, o provedor escolhido recebe a pergunta e os fatos do recorte. No Stripe, eles vêm dos contratos públicos e das simulações locais. No Aurora e na Governança, os fatos são sintéticos. Use apenas dados fictícios nas perguntas. [Gemini API](https://ai.google.dev/gemini-api/docs/openai) · [OpenAI API](https://developers.openai.com/api/reference/resources/chat) · [Como avaliar as respostas](evidence-graph/evaluation/README.md#avaliação-da-investigação-de-governança)

Encerre o servidor com Ctrl+C. A partir da raiz, execute o exemplo sintético do revisor para ver como o relatório trata a análise de contrato sem evidência de teste.

~~~sh
python3 -B evidence-graph/contract-case/review_change.py --before evidence-graph/contract-case/examples/orders/before.json --after evidence-graph/contract-case/examples/orders/after.json --method GET --endpoint "/orders/{id}" --field customer_id
~~~

Rode os testes do adaptador e do consumidor simulado em `evidence-graph/contract-case/`. As três suítes usam somente a biblioteca padrão.

~~~sh
cd evidence-graph/contract-case
python3 -B -m unittest -v test_case test_consumer_demo test_review_change
~~~

Para executar o laboratório, gerar a L7 ou testar a interface, siga os requisitos e comandos na [skill de validação](.agents/skills/validar-entrega-evidentgraph/SKILL.md), no [laboratório](evidence-graph/lab-runtime/README.md) e na [revisão L7](evidence-graph/review-ui/README.md).

## Publicar o assistente na Vercel

O [site do EvidentGraph](https://evidentgraph.vercel.app/) e a API de IA usam a mesma publicação Vercel. Em cada caso, selecione o exemplo, a mudança ou o cenário, faça uma pergunta e abra as fontes citadas na resposta. As chaves dos provedores ficam na função do servidor.

A configuração inicial está no [.env.example](.env.example). A consulta pública usa uma reserva persistente no Vercel Blob privado antes de chamar o provedor. Por padrão são 6 consultas por rede por dia, 40 consultas por dia para todo o site e 200 por mês. Os totais valem para todos os modelos configurados e as janelas usam UTC. Cada chamada tem limite de saída. O controle conta reservas de consultas e o custo em dinheiro depende do modelo escolhido.

A revisão manual continua utilizável com a IA desativada ou com a cota esgotada. Cadastre as variáveis no projeto da Vercel. Em um projeto novo, crie e conecte um Vercel Blob privado em Production para receber `BLOB_READ_WRITE_TOKEN` e informe `BLOB_STORE_ID` quando necessário. Em desenvolvimento, use um armazenamento separado para os testes de cota. [Vercel Blob](https://vercel.com/docs/vercel-blob) · [Referência do Copiloto de Entregas](https://github.com/ASCCJR/copiloto-de-entregas/blob/main/lib/budget.ts)

Este exemplo configura OpenAI em um projeto Vercel já vinculado, com Blob privado em Production. Execute na raiz do clone atualizado em um PowerShell autenticado na Vercel. O comando `env add` solicita a chave interativamente.

~~~powershell
npx.cmd --yes vercel@68.2.0 env add OPENAI_API_KEY --environment production --sensitive
if ($LASTEXITCODE -ne 0) { throw 'Falha ao cadastrar a chave da OpenAI.' }
npx.cmd --yes vercel@68.2.0 env add EG_OPENAI_MODEL --environment production --value gpt-5.4-mini-2026-03-17 --force --yes
if ($LASTEXITCODE -ne 0) { throw 'Falha ao configurar o modelo.' }
npx.cmd --yes vercel@68.2.0 env add EG_WEB_ASSISTANT --environment production --value enabled --force --yes
if ($LASTEXITCODE -ne 0) { throw 'Falha ao habilitar o assistente.' }
npx.cmd --yes vercel@68.2.0 deploy --prod
if ($LASTEXITCODE -ne 0) { throw 'Falha na publicação.' }
~~~

Para reproduzir o perfil Gemini da demonstração pública, configure `GEMINI_API_KEY`, `EG_AI_PROVIDER=gemini`, `EG_GEMINI_MODEL=gemini-4-hydrogen` e `EG_GEMINI_REASONING_EFFORT=medium`. Para configurar o Terra, use `gpt-6.1-terra` em `EG_OPENAI_MODEL`. Troque uma variável já cadastrada com `vercel env update`. Após alterar Production, faça novo deploy. O endpoint `/api/governance/status` confirma a configuração sem consultar o provedor. [Comandos da Vercel](https://vercel.com/docs/projects/deploy-from-cli) · [Variáveis na Vercel](https://vercel.com/docs/cli/env) · [Modelos OpenAI](https://developers.openai.com/api/docs/models) · [Modelos Gemini](https://ai.google.dev/gemini-api/docs/models)

## Começar com uma IA

Em um chat novo, envie o [link do repositório público](https://github.com/evidentgraph/evidentgraph.github.io). Comece pelo README e pelo [AGENTS.md](AGENTS.md). Use a [arquitetura](docs/arquitetura.md), as [decisões](docs/decisoes.md), o [contexto do SiDi](docs/sidi/README.md) e as Issues conforme a tarefa. O contexto técnico para começar está no GitHub. Se a IA não abrir links, forneça os arquivos pertinentes ou um clone.

A equipe convida qualquer IA a questionar decisões e sugerir melhorias no produto, na arquitetura e no jeito de trabalhar, inclusive no próprio uso de IA. Use código, contratos e testes para sustentar a análise e indique o que ainda é hipótese. As propostas ajudam a equipe a decidir o que testar, priorizar ou mudar.

Você pode copiar este pedido para uma primeira leitura crítica.

> Analise o estado atual do EvidentGraph em https://github.com/evidentgraph/evidentgraph.github.io. Comece pelo README e pelo AGENTS.md. Explique o que o projeto entrega, o que é demonstrado ou testado e o que ainda é hipótese. Questione uma decisão ou prioridade que mereça revisão. Se encontrar uma melhoria relevante, cite a evidência, explique o custo ou risco principal e proponha um teste ou um próximo passo para decidir. Faça a análise sem editar o projeto.

## Equipe e funções

A equipe da Residência em TIC do SiDi tem dez integrantes. Estas são as funções principais confirmadas pelo grupo. Cada pessoa também pode colaborar em outras frentes.

| Função principal | Integrantes |
| --- | --- |
| Dados e Grafo | Gabriel Farias e Fabricio |
| Backend e Integrações | João Victor e Wesley |
| Governança e IA | Sthefferson e Cristiano |
| Interface e Experiência de Uso | Alexsandro e Viviane |
| Testes e Documentação | Rafael |
| Coordenação do projeto | Antonio |

O acompanhamento da divisão de responsabilidades está na [issue #8](https://github.com/evidentgraph/evidentgraph.github.io/issues/8).

## Contribuir

A `main` guarda a versão de referência. O site público e a API de IA são publicados na Vercel. Use [Issues](https://github.com/evidentgraph/evidentgraph.github.io/issues) para combinar o objetivo, o responsável e o critério de aceite de uma tarefa. Use o [modelo de proposta](https://github.com/evidentgraph/evidentgraph.github.io/issues/new?template=proposta.md) para discutir uma mudança de direção. Em um [pull request](https://github.com/evidentgraph/evidentgraph.github.io/pulls), vincule a Issue quando houver, explique a mudança e inclua as verificações com seus resultados e limites. Consulte as [instruções do projeto](AGENTS.md) e a [skill de validação](.agents/skills/validar-entrega-evidentgraph/SKILL.md) para preparar a entrega.

| Caminho | Conteúdo |
| --- | --- |
| [`evidence-graph/`](evidence-graph/README.md) | Páginas públicas e módulos Python e JavaScript para contratos, dados da demo, interface, laboratório, avaliação e revisão. |
| [`docs/`](docs/arquitetura.md) | Arquitetura, [decisões vigentes e próximos passos](docs/decisoes.md) e [documentação da residência](docs/sidi/README.md). |
| [`.agents/skills/`](.agents/skills/validar-entrega-evidentgraph/SKILL.md) | Procedimento de validação e entrega. |

Credenciais, dados pessoais e materiais privados permanecem fora do Git público.

## Licença

Este projeto é licenciado sob a [Apache License 2.0](LICENSE) — Copyright 2026 Antonio Sergio Castro de Carvalho Junior.
