# Grupo Aurora

Demonstração do EvidentGraph com 240 ativos e 512 relações fictícios. Explore o grafo,
a lista de conexões, o inventário e os três cenários de revisão de mudanças. A interface
permite examinar o caminho até um ativo, abrir as evidências e exportar um recorte em
Markdown. Notas e verificações são armazenadas no navegador quando ele permite.

Abra o [Grupo Aurora](https://evidentgraph.github.io/evidence-graph/preview-m2/) ou
sirva a raiz do repositório com `python -m http.server 8765 --bind 127.0.0.1` e abra
`http://127.0.0.1:8765/evidence-graph/preview-m2/`. A [outra demonstração](../caso-stripe/README.md)
usa contratos públicos da Stripe e leitores simulados.

O [gerador e os testes de interface](../demo-ui/README.md) explicam como atualizar
os dados versionados. Consulte a [arquitetura](../../docs/arquitetura.md) para
interpretar dependências, simulações e resultados de testes.
