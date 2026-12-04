# Guia dos três casos do EvidentGraph

O Caso Stripe usa documentos públicos de uma API. O Grupo Aurora é uma empresa fictícia de comércio e distribuição. A Governança de IA investiga agentes, modelos e permissões **dentro do próprio Grupo Aurora**. Por isso, abrir um ativo da Governança leva ao mapa do Aurora. [Página inicial](https://evidentgraph.vercel.app/)

| Se você precisa decidir… | Comece por… |
| --- | --- |
| Que comportamento testar antes de migrar uma integração de faturamento? | [Caso Stripe](#caso-stripe) |
| Quem precisa revisar uma mudança e que evidência justifica o contato? | [Grupo Aurora](#grupo-aurora) |
| Um agente conseguiu ler um campo? Podemos concluir que o modelo o recebeu? | [Governança de IA](#governança-de-ia) |

No topo de cada caso, **Voltar** retorna ao passo anterior. Por exemplo, depois de abrir uma análise a partir do mapa, use a seta para rever o mapa com a versão que estava selecionada. Na análise de faturas, o link **Faturas · Stripe** também leva diretamente ao mapa dessa API. Quem chegou à análise por um link compartilhado pode usar **Voltar** para chegar ao mapa.

## Caso Stripe

Uma equipe de faturamento precisa continuar associando cada fatura à assinatura que a gerou. A versão “Acacia”, de fevereiro de 2025, declara essa referência no campo `subscription`. Na versão “Basil”, de março de 2025, a documentação indica o caminho `parent.subscription_details.subscription` quando a origem da fatura é uma assinatura. [Contratos e fontes preservadas](../evidence-graph/caso-stripe/README.md)

1. Abra o **Caso Stripe**. Em **Versão do contrato**, o mapa abre na versão “Basil”. Selecione “Acacia” para inspecionar `subscription`. Volte a “Basil” e marque **Comparar com a anterior** para localizar a alteração no próprio mapa. [Abrir o mapa de faturas](https://evidentgraph.vercel.app/stripe/)
2. Na simulação da versão “Basil”, o leitor antigo divergiu do esperado em 7 dos 9 cenários. O adaptado acertou os 9. Em **Evidências → Execuções registradas**, confira o exemplo “Fatura vinculada a uma assinatura”. O leitor antigo devolveu “Sem assinatura” e o adaptado encontrou `sub_demo_001`. Para verificar se alguma integração em produção foi afetada, abra **Preparar validação**. [Entradas e 23 execuções preservadas](../evidence-graph/caso-stripe/demo/result.json)
3. Selecione **Pedidos · Exemplo sintético** em **API**. A versão 1.0 declara `customer_id`, e a 2.0 declara `buyer_id`. Abra **Contrato da API** para consultar a fonte de cada versão e **Execuções registradas** para conferir o resultado do importador. O exemplo demonstra a mesma revisão com dados independentes. [Abrir o mapa de pedidos](https://evidentgraph.vercel.app/stripe/?eg_api=orders) · [Contratos e código da simulação](../evidence-graph/contract-case/examples/orders/)

## Grupo Aurora

A equipe comercial planeja remover o campo `cliente_id` da API de clientes. Quem deve ser chamado para testar a mudança? O catálogo sintético contém 240 ativos e 512 relações. A mudança **CHG-001** tem quatro consumidores em revisão. [Modelo e cenários do Aurora](../evidence-graph/demo-data/README.md)

1. Abra o **Grupo Aurora**, selecione **CHG-001** em **Mudança em revisão** e localize o **Serviço de pedidos** no mapa. Siga sua ligação com a API de clientes. [Abrir Grupo Aurora](https://evidentgraph.vercel.app/aurora/)
2. Abra **Lista da análise**. O **Serviço de pedidos** apresenta incompatibilidade de contrato. O resultado do **Exportador financeiro** é inconclusivo. Abra **Detalhes** em cada linha para comparar as evidências e identificar a equipe responsável.
3. Use a primeira linha para priorizar um teste de pedidos e a segunda para investigar se o exportador usa o campo. Marcar uma verificação salva uma anotação local. A ocorrência de uma falha numa empresa real continuaria dependendo de evidência dessa empresa. [Resultados esperados das três mudanças](../evidence-graph/demo-data/expected.json)

## Governança de IA

Uma pessoa inicia uma ação por meio de um agente. A identidade que o agente usa ao chamar o serviço pode ter permissões diferentes das permissões da pessoa. O cenário trabalha com o **nome do campo CPF** e registros fictícios. [Abrir Governança de IA](https://evidentgraph.vercel.app/governanca/)

1. Em **Cenário**, escolha **Leitura de CPF por um agente**. Em **Fontes do cenário**, compare a política da pessoa com a da identidade do agente. A primeira nega a leitura e a segunda permite.
2. Confira **Tentativa de leitura**, **Leitura do campo** e **Envio ao modelo**. Neste cenário há registro de que o serviço retornou o campo ao agente. Falta um registro para concluir se ele o enviou ao modelo. Em **Ativos no mapa**, abra um ativo para vê-lo no catálogo do Aurora.
3. Troque para **Indisponibilidade de um modelo** se o problema for continuidade do serviço. Dois serviços registram falha na chamada ao modelo principal. Só um deles tem um teste em que a alternativa concluiu a tarefa. Os outros cenários permitem conferir a troca de modelo entre ambientes e uma revogação de leitura. [Quatro cenários e fontes por etapa](../evidence-graph/governance/scenarios.json)

## Reproduzir e conferir

Os percursos acima funcionam no navegador sem chave de IA. Para percorrê-los no clone, inicie o servidor local conforme as [instruções da raiz](../README.md#rodar-e-testar). Quando o assistente estiver disponível, uma pergunta adicional para a Governança é “Que evidência faltaria para saber se o modelo recebeu o CPF?”. Confira as fontes citadas na resposta. [Perguntas para testar o assistente nos três casos](../evidence-graph/evaluation/assistant_demo_tasks.json)

Os comandos a seguir conferem os dados a partir da raiz do clone e usam Python 3.12 ou posterior.

```sh
python -B -X utf8 evidence-graph/caso-stripe/demo/replay_consumer.py
python -B -X utf8 -m unittest discover -s evidence-graph/demo-data -p test_model.py
python -B -X utf8 -m unittest discover -s evidence-graph/governance -p test_scenario_core.py
```

O primeiro comando reexecuta os leitores da Stripe para os nove exemplos e compara as 23 saídas com o registro preservado. O segundo confere os dados e os resultados das mudanças do Aurora. O terceiro confere as regras que geram os fatos dos cenários de Governança.
