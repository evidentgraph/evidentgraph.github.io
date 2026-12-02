# L7 — revisão por níveis de evidência

A L7 permite confrontar a fonte de um achado com as hipóteses e os resultados de teste do cenário.

O [checkpoint 30](https://github.com/evidentgraph/evidentgraph.github.io/blob/87ad7daee2eeededabfd7fe37d0615b499f967f6/evidence-graph/core/docs/30_L7_EVIDENCE_REVIEW.md) registra as 249 verificações Python e 36 verificações HTTP distintas de outubro de 2026, além das capturas inspecionadas e das limitações daquele ambiente. Confira o SHA de cada execução ao comparar resultados.

Interface isolada sobre uma saída íntegra da L6-B. Reutiliza grafo/lista M3 e o Grupo Aurora; não altera a aplicação publicada nem amplia o analisador experimental.

```sh
python -m pip install -r evidence-graph/lab-runtime/requirements.txt
python evidence-graph/evaluation/refinement/run_refinement.py --out evidence-graph/evaluation/runs/l6b-review
python evidence-graph/review-ui/build_review.py --reference evidence-graph/evaluation/runs/l6b-review --out evidence-graph/review-ui/runs/view-01
```

Abrir `review-ui/runs/view-01/EvidentGraph_L7.html`. A saída deve ser nova. Para a versão em arquivos separados, servir a pasta gerada por HTTP. Fontes independentes: Aurora Revisão (12 casos e a resposta da API), Aurora Validação (8 casos e a resposta) e Grupo Aurora (240 ativos/512 relações). Não são conjuntos unidos.

A previsão é recalculada dos inputs anteriores e comparada com a versão registrada. Os resultados posteriores só alimentam o painel de teste, não a previsão. A opção **Mostrar testes registrados** revela a referência histórica; não executa testes. Não é controle de confidencialidade: o HTML já contém as referências dos casos fictícios.

As relações `USES_RESPONSE` representam consumo de respostas na fixture, não chamadas HTTP descobertas. Equipes/processos não foram inventados. Os rótulos amigáveis são mapeamentos de apresentação; exemplos: Consulta resiliente=c06, Pedido identificado=n01, Consulta anônima=n02.

Para revisar: abrir c06 e distinguir leitura observada de exceção; revelar os testes; abrir n01/n02 em Aurora Validação e comparar o requisito de negócio. Em c10, a inferência continua inconclusiva mesmo quando o teste posterior registra uma exceção. Anotações não modificam evidências.

Testes: `python -m unittest -v test_review` e, com Chromium/Playwright instalado, `python -m unittest -v test_review_http`. A suíte HTTP não usa fallback DOM ou retries. A reprodução de inicialização antiga existe apenas dentro da fixture do teste, nunca no site. O servidor retém a resposta da extensão até a ordem relevante ser observada; não usa uma espera fixa para presumir essa ordem.

Use o Chromium correspondente ao Playwright 1.57.0 em uma plataforma suportada. As suítes HTTP mantêm o sandbox habilitado. No Ubuntu 26.04 desta integração, a instalação do navegador foi recusada pelo instalador oficial: não existe URL de download para a chave detectada. Essa limitação local permanece; não forçar outra identificação de plataforma ou usar um navegador diferente para apresentar aprovação.

No GitHub Actions, somente os jobs de navegador de `evidentgraph-review.yml` e `evidentgraph-runtime-lab.yml` usam Ubuntu 22.04, mantendo Python 3.12 e Playwright 1.57.0/Chromium correspondente, com sandbox habilitado e usuário não root. Antes das suítes, `lab-runtime/check_browser_environment.py` registra versões/opções, abre uma página real em HTTP loopback, verifica um clique JavaScript e encerra os recursos; falha de capacidade impede as suítes e conserva diagnóstico de leitura. Não é teste funcional nem auditoria de segurança. No checkpoint 30, ambos passaram com Chromium 143.0.7499.4/revisão 1200 e UID 1001. Naquela rodada, o WSL local e os runs anteriores em Ubuntu 24.04 falharam por `No usable sandbox!` antes de executar casos HTTP.

Após a checagem de capacidade, o job de revisão tenta os 20 casos Python L7, os 14 HTTP e as três repetições corrigidas; o laboratório tenta os 124 Python e as duas suítes HTTP (12 e 10). Os códigos de saída de cada suíte são registrados e qualquer falha faz o job falhar, preservando os resultados das demais. Consulte o SHA efetivamente testado nos logs; o checkout de PR pode ser um merge temporário. O workflow de avaliação anterior mantém as 229 regressões Python. Execuções repetidas não são testes distintos.

Para guardar screenshots e observações locais em um ambiente suportado, defina `EG_TEST_EVIDENCE_DIR` com um diretório de evidências fora da árvore versionada antes de executar `test_review_http`. Os casos usam capturas próprias, HTTP real e dados de negócio fictícios. O CI seleciona explicitamente apenas logs e screenshots, com retenção de sete dias; não disponibiliza o viewer como site. Examinar os arquivos produzidos continua necessário para afirmar revisão visual.
