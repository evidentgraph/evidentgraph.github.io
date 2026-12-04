'use strict';

// Embedded in the public entry HTML so the navigation is ready before the dataset.
(() => {
  const entry = document.querySelector('base[data-entry-view]');
  const params = new URLSearchParams(location.search);
  const stripeEntry = entry.getAttribute('href') === '/evidence-graph/caso-stripe/';
  const stripe = stripeEntry && params.get('source') !== 'aurora';
  const titles = {
    lineage: 'Mapa de dependências',
    analysis: 'Análises de mudança',
    inventory: 'Inventário',
    governance: 'Governança de IA'
  };
  const requestedView = params.get('eg_view') ?? entry.dataset.entryView;
  const view = Object.hasOwn(titles, requestedView) && !(stripeEntry && requestedView === 'governance')
    ? requestedView : 'lineage';
  const governance = view === 'governance';
  const currentCase = governance ? 'governance' : stripe ? 'stripe' : 'aurora';

  for (const link of document.querySelectorAll('[data-demo-entry]')) {
    link.href = link.dataset.demoEntry;
    if (!link.dataset.caseLink) continue;
    if (link.dataset.caseLink === currentCase) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  const sidebar = document.querySelector('.sidebar');
  sidebar.querySelector(':scope > .workspace-label').hidden = governance;
  sidebar.querySelector(':scope > nav').hidden = governance;
  for (const button of sidebar.querySelectorAll('[data-view]')) {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  document.getElementById('breadcrumb').textContent = titles[view];
  const workspaceHome = new URL(stripe ? '/stripe/' : '/aurora/', location.origin);
  if (stripe) {
    for (const key of ['eg_api', 'eg_version', 'eg_compare']) {
      if (params.has(key)) workspaceHome.searchParams.set(key, params.get(key));
    }
  }
  document.getElementById('workspaceHome').href = workspaceHome.href;
  if (stripe) {
    const orders = params.get('eg_api') === 'orders';
    document.getElementById('contextName').textContent = orders ? 'Pedidos · Exemplo sintético' : 'Faturas · Stripe';
    document.getElementById('workspaceEnvironment').textContent = orders ? 'Contratos sintéticos' : 'Contratos públicos';
    sidebar.querySelector('.side-foot .workspace-label').textContent = 'REVISÃO DOCUMENTAL';
  }

  document.documentElement.dataset.entryNavigation = 'ready';
})();
