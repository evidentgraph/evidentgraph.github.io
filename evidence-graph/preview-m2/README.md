# Grupo Aurora

Demonstração do EvidentGraph com 240 ativos e 512 relações fictícios. Explore o grafo,
a lista de conexões, o inventário e os três cenários de revisão de mudanças. A interface
permite examinar o caminho até um ativo, abrir as evidências e exportar um recorte em
Markdown. Notas e verificações são armazenadas no navegador quando ele permite.

Abra o [Grupo Aurora](https://evidentgraph.vercel.app/evidence-graph/preview-m2/) ou
sirva a raiz do repositório com `python -m http.server 8765 --bind 127.0.0.1` e abra
`http://127.0.0.1:8765/evidence-graph/preview-m2/`. A [outra demonstração](../caso-stripe/README.md)
usa contratos públicos da Stripe e leitores simulados.

[Governança de IA](https://evidentgraph.vercel.app/evidence-graph/preview-m2/?eg_view=governance)
abre no mesmo espaço do Grupo Aurora. Os cenários fictícios permitem revisar
a leitura de um campo por um agente, a indisponibilidade de um modelo, uma
troca em produção e a revogação de leitura de CPF. A revisão manual mostra
os tipos de fonte e a cobertura de cada fato e abre os ativos no grafo.
Cada conclusão vale para o ambiente, a etapa e a evidência descritos no cenário.

No site hospedado, o assistente aceita perguntas sem senha quando está configurado
e tem cota disponível. A consulta manual também funciona sem o assistente.

Para testar com o Gemini, execute
`python -B evidence-graph/governance/serve.py --ask-key gemini` na raiz do clone
e digite a chave no terminal quando for solicitada. Abra
`http://127.0.0.1:8765/evidence-graph/preview-m2/?eg_view=governance` para consultar
o assistente e conferir as fontes citadas. Se houver mais de um provedor
configurado, escolha qual recebe a próxima pergunta e os fatos fictícios do
cenário selecionado. Consulte as [instruções de configuração](../../README.md#rodar-e-testar)
para habilitar a OpenAI ou um provedor compatível.

O [gerador e os testes de interface](../demo-ui/README.md) explicam como atualizar
os dados versionados. Consulte a [arquitetura](../../docs/arquitetura.md) para
interpretar dependências, simulações e resultados de testes.
