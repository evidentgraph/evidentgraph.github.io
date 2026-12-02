# EvidentGraph

Protótipo de pesquisa aplicada para **revisar mudanças em APIs e dependências com evidência rastreável**. Contratos, código, permissões, catálogos e registros de execução descrevem partes diferentes de uma dependência. O EvidentGraph investiga como reuni-las para que quem revisa uma mudança consiga entender o que pode ser afetado, em que evidência se apoiar e o que verificar a seguir.

A primeira jornada é a revisão de mudanças por equipes de software e plataforma. O projeto reúne demonstrações e um laboratório controlado. A utilidade para equipes reais, o ganho de tempo e a hipótese de valor comercial seguem em avaliação. Leia [o Core](evidence-graph/core/README.md) para a arquitetura e os limites de cada evidência.

## Experimentar

- [Caso Stripe](https://evidentgraph.github.io/evidence-graph/caso-stripe/?source=case&eg_view=analysis&eg_change=CASE-001). Compara dois contratos públicos e mostra como uma mudança no campo de assinatura aparece para leitores próprios com entradas simuladas. São nove cenários e 23 registros de execução. Consumidores reais permanecem `UNKNOWN` e sua execução, `NOT_VERIFIED`.
- [Grupo Aurora](https://evidentgraph.github.io/evidence-graph/preview-m2/). Catálogo fictício com 240 ativos e 512 relações. Explore grafo, lista de conexões e inventário, revise mudanças, inspecione evidências e exporte recortes. Notas e verificações ficam no navegador.

Execute o comando abaixo na raiz de um checkout para abrir o site localmente.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Abra [a entrada local](http://127.0.0.1:8765/evidence-graph/). Ela encaminha para Stripe, onde o seletor também abre Aurora. A [entrada direta de Aurora](http://127.0.0.1:8765/evidence-graph/preview-m2/) continua disponível. As páginas são estáticas.

No Windows, confira qual comando retorna a versão instalada do Python. Use `python`, `py -3` ou o caminho completo do executável no lugar de `python3` nos exemplos abaixo.

## Código e testes

| Branch | Conteúdo |
| --- | --- |
| [`main`](https://github.com/evidentgraph/evidentgraph.github.io/tree/main) | Site publicado pelo GitHub Pages e documentação pública de entrada. |
| [`codex/continuidade-20261109`](https://github.com/evidentgraph/evidentgraph.github.io/tree/codex/continuidade-20261109) | Desenvolvimento integral público, com adaptador de contratos, laboratório L1–L7, experimentos, testes e registros técnicos. |

Para desenvolver, clone a branch de continuidade em uma pasta nova. `core.autocrlf=false` preserva os bytes dos arquivos conferidos por hash.

```sh
git clone -c core.autocrlf=false --branch codex/continuidade-20261109 https://github.com/evidentgraph/evidentgraph.github.io.git EvidentGraph
cd EvidentGraph
git status --short --branch
```

Os testes do adaptador usam apenas a biblioteca padrão. Execute os comandos abaixo na raiz do checkout de desenvolvimento com Python 3.12.

```sh
cd evidence-graph/core/contract-case
python3 -m unittest -v test_case test_consumer_demo test_review_change
```

### Revisar uma mudança em seus contratos

Na branch de continuidade, `evidence-graph/core/contract-case/review_change.py` analisa um campo removido de uma resposta de API a partir de dois contratos OpenAPI 3 em JSON. O comando aceita um registro de teste opcional e emite Markdown ou JSON. Para ver os parâmetros, execute `python3 review_change.py --help` na pasta dos testes. O `README.md` dessa pasta traz um exemplo reproduzível com pedidos. [Comando completo e exemplos](https://github.com/evidentgraph/evidentgraph.github.io/blob/codex/continuidade-20261109/evidence-graph/core/contract-case/README.md)

## Onde continuar a leitura

- [Mapa técnico e histórico](evidence-graph/core/docs/00_START_HERE.md)
- [Visão de produto e UX](evidence-graph/core/docs/12_PRODUCT_UX_VISION.md), [decisões](evidence-graph/core/docs/08_DECISION_LOG.md) e [roadmap](evidence-graph/core/docs/07_MVP_ROADMAP.md)
- [Disciplina e equipe](evidence-graph/core/academic/project-discipline/README.md)

A leitura pública é autocontida, e as fontes privadas permanecem fora do Git.
