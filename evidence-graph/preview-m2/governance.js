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
  const loadStatus = $('governanceLoadStatus');
  const shortEntry = document.querySelector('base[data-entry-view]');
  let cases = [];
  let requestedCase = '';
  let currentCase;
  let initialized = false;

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

  function showCase(id) {
    const selected = cases.find(item => item.id === id) || cases[0];
    if (!selected) return;
    requestedCase = selected === cases[0] ? '' : selected.id;
    if (selected === currentCase) return;
    currentCase = selected;
    caseSelect.value = selected.id;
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
    window.EGAssistant.setGovernanceCase(selected);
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

  caseSelect.addEventListener('change', () => {
    showCase(caseSelect.value);
    emit('governance');
  });
  document.addEventListener('eg:view', () => {
    if (view !== 'governance' || initialized) return;
    initialized = true;
    void loadCases();
  });
  window.EGGovernance = {
    selection: () => requestedCase,
    restore: id => {
      requestedCase = id;
      showCase(id);
    }
  };
})();
