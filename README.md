# EvidentGraph

EvidentGraph é um protótipo de pesquisa aplicada para **revisar mudanças em APIs e dependências com evidência rastreável**. Uma equipe de software ou plataforma pode usar o protótipo para investigar o que mudou, quais integrações podem ser afetadas e o que falta verificar antes de aprovar a mudança.

O EvidentGraph é um **projeto em equipe da Residência em TIC do SiDi**. O trabalho na residência começou na Disciplina de Projetos e segue voltado a investigar um problema de engenharia, testar hipóteses técnicas e avaliar a compreensão da solução por outras pessoas. A tese técnica reúne configuração e catálogos, código e contratos, autorização, lineage e registros de execução para responder **o que pode acessar**, **o que foi observado** e **o que uma mudança pode afetar**. [Contexto da residência e entregas](docs/sidi/README.md)

## Experimentar

| Experiência | O que você pode verificar |
| --- | --- |
| [Caso Stripe](https://evidentgraph.github.io/evidence-graph/caso-stripe/) | Contratos públicos Acacia e Basil registram a remoção de `subscription` do mesmo objeto em `GET /v1/invoices/{invoice}`. Leitores próprios, com entradas simuladas, mostram formas de perder ou preservar a associação. São nove cenários e 23 registros de execução. Consumidores reais permanecem `UNKNOWN` e sua execução, `NOT_VERIFIED`. |
| [Grupo Aurora](https://evidentgraph.github.io/evidence-graph/preview-m2/) | Em um catálogo fictício com 240 ativos e 512 relações, percorra o grafo e a lista de conexões, investigue mudanças, inspecione evidências e exporte recortes. Notas e verificações manuais ficam no navegador. |
| [Revisor local para APIs](evidence-graph/contract-case/README.md) | Compare dois contratos OpenAPI 3 em JSON para verificar a remoção de um campo de resposta. Um registro opcional de teste de integração permite informar o resultado no cenário coberto. O comando devolve Markdown ou JSON. |
| [Laboratório L1–L5](evidence-graph/lab-runtime/README.md), [avaliação L6](evidence-graph/evaluation/README.md) e [revisão L7](evidence-graph/review-ui/README.md) | Experimentos locais com dados fictícios, HTTP real, SQLite e OpenTelemetry. A revisão L7 deixa visíveis o indício de uso, a inferência delimitada e o resultado do teste registrado. O viewer L7 é gerado e executado localmente. |

A remoção de um campo, a execução de um leitor e a quebra de uma expectativa de negócio são evidências diferentes. Os testes caracterizam cenários preparados. A hipótese de que a combinação de fontes produz revisões mais úteis ainda precisa de avaliação independente, assim como o valor para equipes reais. O projeto mantém configuração, código e resultados verificáveis no Git. [Arquitetura, semântica e limites da avaliação](docs/arquitetura.md)

## Rodar e testar

Use Git e Python 3.12 ou posterior. No Windows, substitua `python3` por `python`, `py -3` ou pelo caminho do executável disponível. Clone e sirva a raiz para testar as páginas com os mesmos ativos versionados do GitHub Pages.

~~~sh
git clone -c core.autocrlf=false --branch main https://github.com/evidentgraph/evidentgraph.github.io.git EvidentGraph
cd EvidentGraph
python3 -B -m http.server 8765 --bind 127.0.0.1
~~~

Abra [a entrada local](http://127.0.0.1:8765/evidence-graph/) para acessar Stripe ou selecione Aurora. Encerre o servidor com Ctrl+C ao terminar. A partir da raiz, execute o exemplo sintético do revisor para ver como o relatório trata a análise de contrato sem evidência de teste.

~~~sh
python3 -B evidence-graph/contract-case/review_change.py --before evidence-graph/contract-case/examples/orders/before.json --after evidence-graph/contract-case/examples/orders/after.json --method GET --endpoint "/orders/{id}" --field customer_id
~~~

Rode os testes do adaptador e do consumidor simulado em `evidence-graph/contract-case/`. As três suítes usam somente a biblioteca padrão.

~~~sh
cd evidence-graph/contract-case
python3 -B -m unittest -v test_case test_consumer_demo test_review_change
~~~

Para executar o laboratório, gerar a L7 ou testar a interface, siga os requisitos e comandos na [skill de validação](.agents/skills/validar-entrega-evidentgraph/SKILL.md), no [laboratório](evidence-graph/lab-runtime/README.md) e na [revisão L7](evidence-graph/review-ui/README.md).

## Começar com uma IA

Em um chat novo, envie o [link do repositório público](https://github.com/evidentgraph/evidentgraph.github.io). Comece pelo README e pelo [AGENTS.md](AGENTS.md). Use a [arquitetura](docs/arquitetura.md), as [decisões](docs/decisoes.md), o [contexto do SiDi](docs/sidi/README.md) e as Issues conforme a tarefa. O contexto técnico para começar está no GitHub. Se a IA não abrir links, forneça os arquivos pertinentes ou um clone.

A equipe convida qualquer IA a questionar decisões e sugerir melhorias no produto, na arquitetura e no jeito de trabalhar, inclusive no próprio uso de IA. Use código, contratos e testes para sustentar a análise e indique o que ainda é hipótese. As propostas ajudam a equipe a decidir o que testar, priorizar ou mudar.

Você pode copiar este pedido para uma primeira leitura crítica.

> Analise o estado atual do EvidentGraph em https://github.com/evidentgraph/evidentgraph.github.io. Comece pelo README e pelo AGENTS.md. Explique o que o projeto entrega, o que é demonstrado ou testado e o que ainda é hipótese. Questione uma decisão ou prioridade que mereça revisão. Se encontrar uma melhoria relevante, cite a evidência, explique o custo ou risco principal e proponha um teste ou um próximo passo para decidir. Faça a análise sem editar o projeto.

## Contribuir

A `main` é a referência do projeto e a fonte do site. Use [Issues](https://github.com/evidentgraph/evidentgraph.github.io/issues) para combinar o objetivo, o responsável e o critério de aceite de uma tarefa. Use o [modelo de proposta](https://github.com/evidentgraph/evidentgraph.github.io/issues/new?template=proposta.md) para discutir uma mudança de direção. Em um [pull request](https://github.com/evidentgraph/evidentgraph.github.io/pulls), vincule a Issue quando houver, explique a mudança e inclua as verificações com seus resultados e limites. Consulte as [instruções do projeto](AGENTS.md) e a [skill de validação](.agents/skills/validar-entrega-evidentgraph/SKILL.md) para preparar a entrega.

| Caminho | Conteúdo |
| --- | --- |
| [`evidence-graph/`](evidence-graph/README.md) | Páginas públicas e módulos Python e JavaScript para contratos, dados da demo, interface, laboratório, avaliação e revisão. |
| [`docs/`](docs/arquitetura.md) | Arquitetura, [decisões vigentes e próximos passos](docs/decisoes.md) e [documentação da residência](docs/sidi/README.md). |
| [`.agents/skills/`](.agents/skills/validar-entrega-evidentgraph/SKILL.md) | Procedimento de validação e entrega. |

Credenciais, dados pessoais e materiais privados permanecem fora do Git público.
