'use strict';

const assert = require('node:assert/strict');
const {chromium} = require(process.env.EG_PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.EG_CASE_URL;
assert.ok(base, 'Set EG_CASE_URL to the public demo server.');

const back = page => page.locator('#workspaceBack');
const parent = page => page.locator('#workspaceHome');

async function checkStripeView(page, section, api, version) {
  const name = section === 'analysis' ? 'Análises de mudança' : 'Mapa de dependências';
  await page.locator('#' + section + 'View').waitFor();
  await page.locator('#breadcrumb[aria-current="page"]').filter({hasText: name}).waitFor();
  const selector = section === 'analysis' ? '#analysisVersion' : '#caseVersion';
  await page.waitForFunction(({selector, api, version}) =>
    document.querySelector('#caseApi')?.value === api &&
    document.querySelector(selector)?.value === version, {selector, api, version});
}

async function checkRecentSteps(browser) {
  const page = await browser.newPage();
  try {
    await page.goto(new URL('/stripe/', base).href);
    const version = '2025-02-24.acacia';
    await page.locator('#caseVersion').selectOption(version);
    await page.waitForURL(url => url.searchParams.get('eg_version') === version);
    const mapURL = page.url();
    await page.getByRole('button', {name: 'Ver evidências', exact: true}).click();
    await page.waitForURL(url => url.searchParams.get('eg_view') === 'analysis');
    const reviewURL = page.url();
    await checkStripeView(page, 'analysis', 'stripe', version);
    await page.reload();
    await checkStripeView(page, 'analysis', 'stripe', version);
    await back(page).click();
    await page.waitForURL(mapURL);
    await checkStripeView(page, 'lineage', 'stripe', version);
    await page.goForward();
    await page.waitForURL(reviewURL);
    await checkStripeView(page, 'analysis', 'stripe', version);

    const contract = page.locator('#contractComparison [data-evidence-type="contract"]');
    const contractOpen = contract.locator('h3');
    await page.getByRole('button', {name: 'Ver contrato', exact: true}).click();
    await contractOpen.waitFor();
    const validation = page.getByRole('dialog', {name: 'Preparar validação'});
    await page.locator('#analysisView').getByRole('button', {name: 'Preparar validação', exact: true}).click();
    await validation.waitFor();
    await page.goBack();
    await validation.waitFor({state: 'hidden'});
    await contractOpen.waitFor();
    await page.goForward();
    await validation.waitFor();
    await validation.getByRole('button', {name: 'Fechar', exact: true}).click();
    await validation.waitFor({state: 'hidden'});
    await contractOpen.waitFor();
    await page.getByRole('button', {name: 'Examinar registro', exact: true}).click();
    await page.waitForURL(url => url.searchParams.has('eg_detail'));
    const detailURL = page.url();
    const dialog = page.locator('#detailDialog');
    await dialog.waitFor();
    await page.goBack();
    await dialog.waitFor({state: 'hidden'});
    await page.goForward();
    await page.waitForURL(detailURL);
    await dialog.waitFor();
    await dialog.getByRole('button', {name: 'Fechar detalhes'}).click();
    await dialog.waitFor({state: 'hidden'});
    await contractOpen.waitFor();
    await back(page).click();
    await contractOpen.waitFor({state: 'hidden'});
    await checkStripeView(page, 'analysis', 'stripe', version);
    await page.getByRole('button', {name: 'Ver resultados simulados', exact: true}).click();
    const examples = page.locator('#demoCaseSelect');
    await examples.waitFor();
    await back(page).click();
    await examples.waitFor({state: 'hidden'});
    await checkStripeView(page, 'analysis', 'stripe', version);
    await back(page).click();
    await page.waitForURL(mapURL);
    await checkStripeView(page, 'lineage', 'stripe', version);
  } finally {
    await page.close();
  }
}

async function checkSharedLink(browser) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true});
  try {
    const url = new URL('/stripe/?eg_api=orders&eg_view=analysis&eg_version=1.0', base);
    await page.goto(url.href);
    await checkStripeView(page, 'analysis', 'orders', '1.0');
    assert.match(await parent(page).innerText(), /Pedidos/);
    const bounds = await back(page).boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390 && bounds.height >= 44,
      'Back must be reachable at a mobile viewport width.');
    await parent(page).tap();
    await checkStripeView(page, 'lineage', 'orders', '1.0');
    await page.goBack();
    await checkStripeView(page, 'analysis', 'orders', '1.0');

    // Reopen the shared analysis in an independent tab with no previous app entry.
    const visitor = await browser.newPage();
    try {
      await visitor.goto(url.href);
      await checkStripeView(visitor, 'analysis', 'orders', '1.0');
      await back(visitor).click();
      await checkStripeView(visitor, 'lineage', 'orders', '1.0');
      await back(visitor).click();
      await visitor.waitForURL(new URL('/', base).href);
      await visitor.getByRole('region', {name: 'Casos para explorar'}).waitFor();
    } finally {
      await visitor.close();
    }
  } finally {
    await page.close();
  }
}

async function checkAcrossCases(browser) {
  const page = await browser.newPage();
  try {
    await page.goto(new URL('/governanca/', base).href);
    await page.getByLabel('Cenário', {exact: true}).selectOption('modelo');
    await page.waitForURL(url => url.searchParams.get('eg_governance_case') === 'modelo');
    const scenarioURL = page.url();
    await page.locator('#governance-assets a').first().click();
    await page.waitForURL(url => url.pathname === '/aurora/');
    await page.getByRole('heading', {name: 'Mapa de dependências'}).waitFor();
    await back(page).click();
    await page.waitForURL(scenarioURL);
    await page.getByRole('heading', {name: 'Indisponibilidade de um modelo'}).waitFor();
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless: true, chromiumSandbox: true});
  try {
    await checkRecentSteps(browser);
    await checkSharedLink(browser);
    await checkAcrossCases(browser);
    console.log('Header and browser navigation restore case views, contract versions and investigation details.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
