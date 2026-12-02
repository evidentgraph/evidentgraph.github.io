'use strict';

(() => {
  const sourceLabels = new Map([
    ['configuration', 'Configuração'],
    ['policy', 'Política'],
    ['observation', 'Observação'],
    ['test', 'Teste']
  ]);
  const coverageLabels = new Map([
    ['recorded', 'Registrada'],
    ['partial', 'Parcial'],
    ['unknown', 'Lacuna de evidência']
  ]);

  const caseSelect = $('governance-case');
  const form = $('governance-ask');
  const providerSelect = $('governance-provider');
  const question = $('governance-question');
  const submit = form.querySelector('button');
  const loadStatus = $('governanceLoadStatus');
  const answerStatus = $('governance-answer-status');
  const answer = $('governance-answer');
  const answerMessage = $('governance-answer-message');
  const answerModel = $('governance-answer-model');
  const answerSources = $('governance-answer-sources');
  const providers = new Map();
  const shortEntry = document.querySelector('base[data-entry-view]');
  let cases = [];
  let requestedCase = '';
  let currentCase;
  let initialized = false;
  let request;

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function workspaceHref(relative) {
    return shortEntry ? new URL(relative, location.href).href : relative;
  }

  function assetLink(id) {
    const link = element('a', assets[id]?.name || id);
    const route = new URLSearchParams({eg_view: 'lineage', eg_focus: id, eg_technical: '1'});
    if (requestedCase) route.set('eg_governance_case', requestedCase);
    link.href = workspaceHref('?' + route);
    const item = element('li', '');
    item.append(link);
    return item;
  }

  function factMetadata(context) {
    const sourceTypes = Array.isArray(context?.source) ? context.source : null;
    const sources = sourceTypes?.length
      ? sourceTypes.map(kind => sourceLabels.get(kind)).filter(Boolean).join(', ')
      : sourceTypes && 'Sem fonte registrada';
    const coverage = coverageLabels.get(context?.coverage);
    if (!sources && !coverage) return null;

    const metadata = element('dl', '');
    metadata.className = 'governance-fact-meta';
    for (const [label, value] of [['Tipos de fonte', sources], ['Cobertura do fato', coverage]]) {
      if (!value) continue;
      const group = element('div', '');
      group.append(element('dt', label), element('dd', value));
      metadata.append(group);
    }
    return metadata;
  }

  function clearAnswer() {
    request?.abort();
    request = null;
    submit.disabled = false;
    answer.hidden = true;
    answerStatus.textContent = '';
    answerMessage.textContent = '';
    answerModel.textContent = '';
    answerSources.replaceChildren();
  }

  function showCase(id) {
    const selected = cases.find(item => item.id === id) || cases[0];
    if (!selected) return;
    requestedCase = selected === cases[0] ? '' : selected.id;
    if (selected === currentCase) return;
    clearAnswer();
    currentCase = selected;
    caseSelect.value = selected.id;
    question.value = selected.question;
    $('governance-case-title').textContent = selected.title;
    $('governance-case-summary').textContent = selected.summary;
    $('governance-assets').replaceChildren(...selected.asset_ids.map(assetLink));
    $('governance-facts').replaceChildren(...selected.facts.map((fact, index) => {
      const item = element('li', '');
      item.id = 'governance-fact-' + selected.id + '-' + index;
      item.tabIndex = -1;
      item.append(element('h4', fact.label), element('p', fact.detail));
      const metadata = factMetadata(fact.context);
      if (metadata) item.append(metadata);
      return item;
    }));
  }

  async function loadCases() {
    try {
      const response = await fetch('../governance/scenarios.json');
      if (!response.ok) throw new Error('Cenários indisponíveis');
      const dataset = await response.json();
      if (dataset.schema_version !== 'evidentgraph-governance-1' || !dataset.cases?.length) {
        throw new Error('Cenários inválidos');
      }
      cases = dataset.cases;
      caseSelect.replaceChildren(...cases.map(item => new Option(item.title, item.id)));
      showCase(requestedCase);
      loadStatus.hidden = true;
      $('governanceWorkspace').hidden = false;
    } catch {
      loadStatus.textContent = 'Não foi possível carregar os cenários. Recarregue a página para tentar de novo.';
    }
  }

  async function checkAssistant() {
    const status = $('governance-assistant-status');
    try {
      const response = await fetch('/api/governance/status');
      const settings = response.ok ? await response.json() : null;
      if (settings?.available === true) {
        const list = Array.isArray(settings.providers) ? settings.providers : [];
        for (const provider of list) {
          if (typeof provider?.id === 'string' && provider.id &&
              typeof provider.label === 'string' && typeof provider.model === 'string') {
            providers.set(provider.id, provider);
          }
        }
        if (providers.size) {
          const options = [...providers.values()].map(({id, label, model}) => new Option(label + ' · ' + model, id));
          const defaultProvider = providers.has(settings.default_provider) ? settings.default_provider : '';
          if (!defaultProvider) {
            const chooseProvider = new Option('Escolha um provedor', '');
            chooseProvider.disabled = true;
            options.unshift(chooseProvider);
          }
          providerSelect.replaceChildren(...options);
          providerSelect.value = defaultProvider;
          providerSelect.required = true;
          $('governance-provider-field').hidden = false;
        }
        status.textContent = 'Assistente disponível.';
        form.hidden = false;
        return;
      }
    } catch {
      // The manual review also works with a static HTTP server.
    }
    status.textContent = 'Assistente indisponível neste servidor.';
    $('governance-local-help').hidden = false;
  }

  function showAnswer(result, scenario) {
    answerMessage.textContent = result.message;
    const providerLabel = providers.get(result.provider)?.label;
    answerModel.textContent = 'Modelo usado · ' + (providerLabel ? providerLabel + ' · ' : '') + result.model;
    const factsById = new Map(scenario.facts.map((fact, index) => [fact.id, {fact, index}]));
    const sourceLinks = [...new Set(result.evidence_ids)]
      .map(id => factsById.get(id))
      .filter(Boolean)
      .map(({fact, index}) => {
        const link = element('a', fact.label);
        link.href = workspaceHref('#governance-fact-' + scenario.id + '-' + index);
        const item = element('li', '');
        item.append(link);
        return item;
      });
    answerSources.replaceChildren(...sourceLinks);
    answer.hidden = false;
    answerStatus.textContent = sourceLinks.length
      ? 'Resposta disponível. Confira as fontes citadas.'
      : 'Resposta disponível sem fontes citadas.';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (request || !currentCase) return;
    const text = question.value.trim();
    if (!text) {
      answerStatus.textContent = 'Escreva uma pergunta sobre o cenário.';
      question.focus();
      return;
    }
    const scenario = currentCase;
    const payload = {case_id: scenario.id, question: text};
    if (providerSelect.value) payload.provider = providerSelect.value;
    const controller = new AbortController();
    request = controller;
    submit.disabled = true;
    answer.hidden = true;
    answerStatus.textContent = 'Consultando o assistente…';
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
        answerStatus.textContent = 'Limite de consultas atingido. Tente novamente mais tarde ou consulte as fontes da revisão manual.';
        return;
      }
      if (response.status === 503) {
        answerStatus.textContent = 'Assistente temporariamente indisponível. Consulte as fontes da revisão manual.';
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
        answerStatus.textContent = 'O assistente não respondeu. Tente novamente ou confira as fontes da revisão manual.';
      }
    } finally {
      if (request === controller) {
        request = null;
        submit.disabled = false;
      }
    }
  });

  providerSelect.addEventListener('change', clearAnswer);
  caseSelect.addEventListener('change', () => {
    showCase(caseSelect.value);
    emit('governance');
  });
  document.addEventListener('eg:view', () => {
    if (view !== 'governance' || initialized) return;
    initialized = true;
    void loadCases();
    void checkAssistant();
  });
  window.EGGovernance = {
    selection: () => requestedCase,
    restore: id => {
      requestedCase = id;
      showCase(id);
    }
  };
})();
