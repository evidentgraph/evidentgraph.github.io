# Build e testes de interface M2

`build_preview.py` usa o modelo M1 sem modificá-lo, calcula os três resultados e gera `../preview-m2/data.js` e `manifest.json` de forma determinística. Essas saídas são regeneráveis e estão versionadas no Git para o GitHub Pages. Conferir o diff antes de publicar dados regenerados; a automação temporária restrita ao antigo PR #1 foi retirada.

O teste histórico M2 `test_ui.py` define 18 testes de DOM em Chromium via Playwright. Como a navegação local foi bloqueada no ambiente daquela etapa, os arquivos locais são inseridos diretamente na página de teste. Nenhuma rede externa é usada. O fallback sem armazenamento persistente é exercitado; não se trata de teste de publicação.

```sh
python build_preview.py
python -m unittest -v test_ui
```

Informe `CHROMIUM_PATH` quando Chromium não estiver em `/usr/bin/chromium`. Playwright é uma dependência apenas de teste. O [registro M2](https://github.com/evidentgraph/evidentgraph.github.io/blob/87ad7daee2eeededabfd7fe37d0615b499f967f6/evidence-graph/core/docs/16_M2_PREVIEW.md) traz os resultados daquela verificação.

## Contexto e versões

O [README da raiz](../../README.md) mostra como abrir o site com os arquivos versionados. Este diretório também inclui testes de navegação e do consumidor simulado. Os [comandos do caso Stripe](../contract-case/README.md#verificação) descrevem as suítes de navegador mais recentes. Compare cada resultado com a revisão e o ambiente registrados.
