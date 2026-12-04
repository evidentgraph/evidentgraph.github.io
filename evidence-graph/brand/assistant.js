'use strict';

(() => {
  if (!document.querySelector('[data-assistant-mount]')) return;

  const card = document.createElement('details');
  card.className = 'assistant-card';
  card.innerHTML = [
    '<summary class="assistant-heading">',
    '  <span class="assistant-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M10 2.5 12.1 8 17.5 10l-5.4 2.1L10 17.5l-2.1-5.4L2.5 10l5.4-2L10 2.5ZM18.5 13.5l1 2.9 2.9 1-2.9 1-1 2.9-1-2.9-2.9-1 2.9-1 1-2.9Z"/></svg></span>',
    '  <span class="assistant-heading-text"><strong>Assistente de IA</strong><span>Pergunte sobre as evidências deste cenário.</span></span>',
    '  <svg class="assistant-chevron" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m4 6 4 4 4-4"/></svg>',
    '</summary>',
    '<div class="assistant-body">',
    '  <p class="assistant-context" id="assistant-context" hidden><strong>Contexto</strong> <span></span></p>',
    '  <p class="assistant-status" id="governance-assistant-status" role="status"></p>',
    '  <details id="governance-local-help" class="assistant-local-help" hidden>',
    '    <summary>Configurar um provedor local</summary>',
    '    <p>Para o Gemini, execute na raiz do clone e informe a chave no terminal.</p>',
    '    <p><code>python -B evidence-graph/governance/serve.py --ask-key gemini</code></p>',
    '    <p>Se já configurou um provedor no ambiente, inicie o servidor.</p>',
    '    <p><code>python -B evidence-graph/governance/serve.py --port 8765</code></p>',
    '  </details>',
    '  <form id="governance-ask" hidden>',
    '    <div id="governance-provider-field" class="assistant-provider-field" hidden>',
    '      <label for="governance-provider">Provedor de IA</label>',
    '      <select id="governance-provider"></select>',
    '    </div>',
    '    <label for="governance-question">Pergunta sobre o cenário</label>',
    '    <textarea id="governance-question" rows="3" maxlength="500" required aria-describedby="governance-question-help"></textarea>',
    '    <p class="assistant-note" id="governance-question-help">O provedor recebe sua pergunta e as evidências deste cenário. Use apenas dados fictícios.</p>',
    '    <div class="assistant-actions"><button class="primary" type="submit">Consultar assistente</button><span id="assistant-provider-caption" hidden></span></div>',
    '  </form>',
    '  <p class="assistant-status" id="governance-answer-status" role="status"></p>',
    '  <section id="governance-answer" class="assistant-answer" aria-labelledby="governance-answer-title" hidden>',
    '    <h3 id="governance-answer-title">Resposta para revisão</h3>',
    '    <p id="governance-answer-message"></p>',
    '    <ul id="governance-answer-sources" aria-label="Fontes da resposta" hidden></ul>',
    '    <p id="governance-answer-model"></p>',
    '  </section>',
    '</div>'
  ].join('\n');

  const field = id => card.querySelector('#' + id);
  const form = field('governance-ask');
  const providerSelect = field('governance-provider');
  const question = field('governance-question');
  const submit = form.querySelector('button');
  const context = field('assistant-context');
  const availabilityStatus = field('governance-assistant-status');
  const localHelp = field('governance-local-help');
  const answerStatus = field('governance-answer-status');
  const answer = field('governance-answer');
  const answerMessage = field('governance-answer-message');
  const answerModel = field('governance-answer-model');
  const answerSources = field('governance-answer-sources');
  const providers = new Map();

  let scope, currentCase, currentVersion, governanceCase, request;
  let catalog, catalogRequest, catalogUnavailable = false;
  let availability, availabilityRequest;

  function reportStatus(message, spokenOnly = false) {
    answerStatus.classList.toggle('sr-only', spokenOnly);
    answerStatus.textContent = message;
  }

  function clearAnswer() {
    request?.abort();
    request = null;
    submit.disabled = false;
    form.removeAttribute('aria-busy');
    answer.hidden = true;
    reportStatus('');
    answerMessage.textContent = '';
    answerModel.textContent = '';
    answerSources.replaceChildren();
  }

  function selectedCase() {
    if (scope === 'governance') return governanceCase;
    if (scope === 'orders') return catalog?.get('orders-' + window.EGGraph?.snapshot().caseVersion);
    const selection = scope === 'stripe'
      ? window.EGConsumerDemo?.selection()
      : (view === 'analysis' ? document.getElementById('changeSelect').value : result?.change.id);
    const selected = catalog?.get(scope + '-' + selection);
    return selected?.scope === scope ? selected : undefined;
  }

  function updateCase() {
    const selected = selectedCase();
    const version = scope === 'stripe' ? window.EGGraph?.snapshot().caseVersion : undefined;
    if (selected !== currentCase || version !== currentVersion) {
      clearAnswer();
      currentCase = selected;
      currentVersion = version;
      context.hidden = !selected;
      context.querySelector('span').textContent = selected?.title || '';
      const latestVersion = scope === 'stripe' && data.provenance.review?.versions.at(-1)?.tag;
      question.value = selected && version && latestVersion && version !== latestVersion
        ? `Na versão ${version}, quais resultados estão registrados para o cenário “${selected.title}”?`
        : selected?.question || '';
    }
    const unavailable = availability === false;
    const missing = scope !== 'governance' && (catalogUnavailable || (catalog && !selected));
    const ready = availability === true && Boolean(selected);
    form.hidden = !ready;
    localHelp.hidden = !unavailable;
    availabilityStatus.hidden = ready;
    availabilityStatus.textContent = unavailable
      ? 'Assistente indisponível neste servidor.'
      : missing
        ? 'As evidências da seleção atual estão indisponíveis.'
        : availability === undefined
          ? 'Verificando a disponibilidade do assistente…'
          : 'Carregando evidências…';
  }

  async function loadCatalog() {
    if (catalog || catalogRequest || catalogUnavailable) return;
    catalogRequest = fetch('/evidence-graph/governance/demo-scenarios.json');
    try {
      const response = await catalogRequest;
      if (!response.ok) throw new Error('Catálogo indisponível');
      const dataset = await response.json();
      if (dataset.schema_version !== 'evidentgraph-demo-assistant-1' || !Array.isArray(dataset.cases)) {
        throw new Error('Catálogo inválido');
      }
      catalog = new Map(dataset.cases.map(item => [item.id, item]));
    } catch {
      catalogUnavailable = true;
    } finally {
      catalogRequest = null;
      updateCase();
    }
  }

  async function checkAvailability() {
    if (availabilityRequest || availability !== undefined) return;
    if (!['http:', 'https:'].includes(location.protocol)) {
      availability = false;
      updateCase();
      return;
    }
    availabilityRequest = fetch('/api/governance/status');
    try {
      const response = await availabilityRequest;
      const settings = response.ok ? await response.json() : null;
      availability = settings?.available === true;
      if (availability) {
        for (const provider of Array.isArray(settings.providers) ? settings.providers : []) {
          if (typeof provider?.id === 'string' && provider.id &&
              typeof provider.label === 'string' && typeof provider.model === 'string') {
            providers.set(provider.id, provider);
          }
        }
        const options = [...providers.values()].map(({id, label, model}) => new Option(label + ' · ' + model, id));
        if (options.length) {
          const defaultProvider = providers.has(settings.default_provider) ? settings.default_provider : '';
          if (!defaultProvider) {
            const chooseProvider = new Option('Escolha um provedor', '');
            chooseProvider.disabled = true;
            options.unshift(chooseProvider);
          }
          providerSelect.replaceChildren(...options);
          providerSelect.value = defaultProvider;
          providerSelect.required = true;
          const single = Boolean(defaultProvider) && providers.size === 1;
          field('governance-provider-field').hidden = single;
          field('assistant-provider-caption').hidden = !single;
          if (single) field('assistant-provider-caption').textContent = options[0].textContent;
        }
      }
    } catch {
      availability = false;
    } finally {
      availabilityRequest = null;
      updateCase();
    }
  }

  const stripeSourceHeadings = new Map([
    ['#contractComparison', 'contractComparisonTitle'],
    ['#consumerDemo', 'consumerDemoTitle'],
  ]);

  function focusStripeSource() {
    if (!['stripe', 'orders'].includes(scope) || view !== 'analysis') return;
    const id = stripeSourceHeadings.get(location.hash);
    const heading = id && document.getElementById(id);
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    heading.scrollIntoView({block: 'start'});
  }

  function sourceHref(scenario, fact, index) {
    if (scope === 'governance') {
      const anchor = '#governance-fact-' + scenario.id + '-' + index;
      return document.querySelector('base[data-entry-view]') ? new URL(anchor, location.href).href : anchor;
    }
    if (typeof fact.href !== 'string' || !fact.href.startsWith('/')) return '';
    try {
      const url = new URL(fact.href, location.origin);
      if (url.origin !== location.origin) return '';
      if (scope === 'stripe' && view === 'analysis' && stripeSourceHeadings.has(url.hash) &&
          !url.searchParams.has('eg_version')) {
        return new URL(url.hash, location.href).href;
      }
      return url.href;
    } catch {
      return '';
    }
  }

  function showAnswer(result, scenario) {
    answerMessage.textContent = result.message;
    const providerLabel = providers.get(result.provider)?.label;
    answerModel.textContent = 'Modelo usado · ' + (providerLabel ? providerLabel + ' · ' : '') + result.model;
    const factsById = new Map(scenario.facts.map((fact, index) => [fact.id, {fact, index}]));
    const sources = [];
    for (const id of new Set(result.evidence_ids)) {
      const match = factsById.get(id);
      if (!match) continue;
      const item = document.createElement('li');
      const href = sourceHref(scenario, match.fact, match.index);
      if (href) {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = match.fact.label;
        item.append(link);
      } else {
        item.textContent = match.fact.label;
      }
      sources.push(item);
    }
    answerSources.replaceChildren(...sources);
    answerSources.hidden = !sources.length;
    answer.hidden = false;
    reportStatus(sources.length ? 'Resposta disponível. Confira as fontes citadas.' : 'Resposta disponível.', true);
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (request || !currentCase) return;
    const text = question.value.trim();
    if (!text) {
      reportStatus('Escreva uma pergunta sobre o cenário.');
      question.focus();
      return;
    }
    const scenario = currentCase;
    const payload = {case_id: scenario.id, question: text};
    if (providerSelect.value) payload.provider = providerSelect.value;
    const controller = new AbortController();
    request = controller;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    answer.hidden = true;
    reportStatus('Consultando o assistente…');
    try {
      const response = await fetch('/api/governance/ask', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: controller.signal
      });
      if (request !== controller) return;
      if (response.status === 429) {
        reportStatus('Limite de consultas atingido. Tente novamente mais tarde ou consulte as fontes da revisão manual.');
        return;
      }
      if (response.status === 503) {
        reportStatus('Assistente temporariamente indisponível. Consulte as fontes da revisão manual.');
        return;
      }
      if (!response.ok) throw new Error('Resposta indisponível');
      const result = await response.json();
      if (typeof result.message !== 'string' || typeof result.model !== 'string' || !Array.isArray(result.evidence_ids)) {
        throw new Error('Resposta inválida');
      }
      if (request === controller) showAnswer(result, scenario);
    } catch {
      if (request === controller) {
        reportStatus('O assistente não respondeu. Tente novamente ou confira as fontes da revisão manual.');
      }
    } finally {
      if (request === controller) {
        request = null;
        submit.disabled = false;
        form.removeAttribute('aria-busy');
      }
    }
  });

  function opened() {
    if (!card.open) return;
    void checkAvailability();
    if (scope !== 'governance' && ['http:', 'https:'].includes(location.protocol)) void loadCatalog();
  }

  function placeCard() {
    const mount = document.querySelector('main > section:not([hidden]) [data-assistant-mount]');
    if (!mount) return;
    let nextScope = mount.dataset.assistantMount;
    if (nextScope === 'stripe' && data?.provenance?.api_id === 'orders') nextScope = 'orders';
    else if (nextScope === 'stripe' && data?.provenance?.kind !== 'public_contract_case') nextScope = 'aurora';
    if (nextScope === 'stripe' && !window.EGConsumerDemo?.selection()) return;
    if (scope !== nextScope) {
      scope = nextScope;
      card.open = scope === 'governance';
    }
    if (card.parentElement !== mount) mount.append(card);
    updateCase();
    opened();
  }

  providerSelect.addEventListener('change', clearAnswer);
  card.addEventListener('toggle', opened);
  for (const event of ['eg:ready', 'eg:workspace-ready', 'eg:view', 'eg:analysis', 'eg:example']) {
    document.addEventListener(event, placeCard);
  }
  document.getElementById('changeSelect')?.addEventListener('change', placeCard);
  window.addEventListener('popstate', () => setTimeout(placeCard, 0));
  document.addEventListener('eg:workspace-ready', focusStripeSource);
  document.addEventListener('eg:graphpaint', () => { if (scope === 'orders' || scope === 'stripe') updateCase(); });
  window.addEventListener('hashchange', focusStripeSource);
  window.EGAssistant = {
    setGovernanceCase(selected) {
      governanceCase = selected;
      if (scope === 'governance') updateCase();
    }
  };
  if (window.EG_READY) placeCard();
})();
