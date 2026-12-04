'use strict';

const assert = require('node:assert/strict');
const {chromium} = require(process.env.EG_PLAYWRIGHT_MODULE || 'playwright');
assert.ok(process.env.EG_CASE_URL, 'Set EG_CASE_URL to the public demo server.');
const entry = new URL('/stripe/', process.env.EG_CASE_URL);

const invoices = [
  {version: '2025-02-24.acacia', field: 'subscription', source: '5a411d0d1e527229cdb4d6633197ab8009899ce6', origin: 'Público', summary: '5 execuções', verdict: '1 de 5 execuções divergiu', counts: ['1 de 5'], finding: 'O leitor antigo preservou a associação', run: 'Assinatura associada'},
  {version: '2025-03-31.basil', field: 'parent.subscription_details.subscription', source: '072fe51d85959b0ca71c1296b32725c14a78f4a8', origin: 'Público', summary: '18 execuções', verdict: '7 de 18 execuções divergiram', counts: ['7 de 9','0 de 9'], finding: 'O leitor antigo perdeu a associação com a assinatura. O leitor adaptado preservou', run: 'Sem assinatura'},
];
const orders = [
  {version: '1.0', field: 'customer_id', source: 'before.json', origin: 'Sintético', summary: '2 execuções', verdict: 'As 2 execuções conferiram', counts: ['0 de 1','0 de 1'], finding: 'A revisão “legacy” preservou a associação', run: 'Conforme o esperado'},
  {version: '2.0', field: 'buyer_id', source: 'after.json', origin: 'Sintético', summary: '2 execuções', verdict: '1 de 2 execuções divergiu', counts: ['1 de 1','0 de 1'], finding: 'A revisão “legacy” perdeu a associação', run: 'Diverge da expectativa'},
];

async function inspectEvidence(page, record) {
  const panel = page.locator('main > section:not([hidden]) .case-evidence-panel');
  const contract = panel.locator('[data-evidence-type="contract"]');
  const executions = panel.locator('[data-evidence-type="execution"]');
  for (const details of [contract, executions]) {
    if (!(await details.evaluate(element => element.open))) await details.locator('summary').click();
  }
  assert.equal(await contract.locator('[data-contract-origin]').innerText(), record.origin);
  assert.equal(await contract.locator('[data-contract-version]').innerText(), record.version);
  assert.equal(await contract.locator('[data-contract-field]').innerText(), record.field);
  assert.ok((await executions.innerText()).includes(record.summary));
  assert.ok((await executions.locator('[data-runs]').innerText()).includes(record.run));
  const visible = page.locator('main > section:not([hidden])');
  assert.ok((await visible.locator('[data-execution-verdict]').innerText()).includes(record.verdict));
  assert.ok((await visible.locator('[data-execution-finding]').innerText()).includes(record.finding));
  const counts = await panel.locator('[data-run-counts] dd').allTextContents();
  assert.deepEqual(counts, record.counts.map(count => count + ' com divergência'));
  assert.equal(await panel.locator('[data-impact-status]').innerText(), 'Sem execução registrada');

  const href = await contract.getByRole('link', {name: /Abrir fonte/}).evaluate(link => link.href);
  const source = new URL(href);
  if (record.origin === 'Sintético') {
    assert.equal(source.origin, entry.origin);
    assert.equal(source.pathname, '/evidence-graph/contract-case/examples/orders/' + record.source);
    const response = await page.request.get(href);
    assert.equal(response.status(), 200);
    const spec = await response.json();
    assert.equal(spec.info.version, record.version);
    const schema = spec.paths['/orders/{id}'].get.responses['200'].content['application/json'].schema;
    assert.ok(Object.hasOwn(schema.properties, record.field));
  } else {
    assert.equal(source.origin, 'https://raw.githubusercontent.com');
    assert.equal(source.pathname, '/stripe/openapi/' + record.source + '/openapi/spec3.json');
  }
}

async function checkMap(page, api, record, otherVersion) {
  await page.waitForFunction(({api, version}) =>
    document.querySelector('#caseApi')?.value === api &&
    document.querySelector('#caseVersion')?.value === version &&
    document.querySelector('#caseEvidence')?.dataset.release === version, {api, version: record.version});
  const graph = await page.locator('#lineageSvg').textContent();
  assert.ok(graph.includes(record.field));
  assert.ok(!graph.includes(otherVersion), 'The canvas should show a single version.');
  await inspectEvidence(page, record);
}

async function checkAssistant(page, version, requests) {
  const card = page.locator('.assistant-card');
  if (!(await card.evaluate(element => element.open))) await card.locator(':scope > summary').click();
  const question = card.getByRole('textbox', {name: /Pergunta/});
  await question.waitFor();
  assert.equal(await card.locator('#assistant-context span').innerText(), 'Pedidos · versão ' + version);
  await card.getByRole('button', {name: 'Consultar assistente'}).click();
  const citation = card.getByRole('link', {name: 'Campo documentado', exact: true});
  await citation.waitFor();
  assert.equal(requests.at(-1).case_id, 'orders-' + version);
  const href = new URL(await citation.evaluate(link => link.href));
  assert.equal(href.searchParams.get('eg_api'), 'orders');
  assert.equal(href.searchParams.get('eg_version'), version);
  assert.equal(href.searchParams.get('eg_view'), 'analysis');
  assert.equal(href.hash, '#contractComparison');
  return href;
}

async function run(browser) {
  const context = await browser.newContext({permissions: ['clipboard-read', 'clipboard-write']});
  const requests = [];
  try {
    // Exercise the real scenario catalog and source links without contacting an AI provider.
    await context.route('**/api/governance/status', route => route.fulfill({json: {available: true}}));
    await context.route('**/api/governance/ask', route => {
      requests.push(route.request().postDataJSON());
      return route.fulfill({json: {model: 'offline', message: 'Resposta simulada', evidence_ids: ['field']}});
    });
    const page = await context.newPage();
    await page.goto(entry.href);
    await checkMap(page, 'stripe', invoices[1], invoices[0].version);
    await page.locator('#caseVersion').selectOption(invoices[0].version);
    await checkMap(page, 'stripe', invoices[0], invoices[1].version);
    assert.ok(await page.locator('#caseCompare').isDisabled());
    await page.locator('.assistant-card > summary').click();
    const question = page.locator('#governance-question');
    await question.waitFor();
    assert.ok((await question.inputValue()).includes(invoices[0].version));

    const analysis = await context.newPage();
    const scenarioLink = new URL(entry);
    scenarioLink.search = '?eg_view=analysis&eg_example=optional-omitted';
    await analysis.goto(scenarioLink.href);
    const result = analysis.locator('#analysisView .case-outcome');
    await result.waitFor();
    await analysis.waitForFunction(() => document.querySelector('#analysisView [data-execution-finding]').textContent.includes('Pedir revisão'));
    assert.ok((await result.innerText()).includes('“Sem assinatura”'));
    await analysis.locator('#demoCaseSelect').selectOption('unknown-parent-type');
    await analysis.locator('#analysisVersion').selectOption(invoices[0].version);
    assert.ok((await result.innerText()).includes('Sem execução registrada para este cenário nesta versão.'));
    assert.ok((await result.innerText()).includes(invoices[0].verdict));
    await analysis.close();

    await page.locator('#caseApi').selectOption('orders');
    await checkMap(page, 'orders', orders[1], orders[0].version);
    await page.goBack();
    await checkMap(page, 'stripe', invoices[0], invoices[1].version);
    await page.goForward();
    await checkMap(page, 'orders', orders[1], orders[0].version);
    const compare = page.locator('#caseCompare');
    await compare.check();
    const delta = page.locator('#caseVersionDelta');
    assert.ok(await delta.isVisible());
    assert.equal(await delta.locator('[data-previous]').innerText(), orders[0].field);
    assert.equal(await delta.locator('[data-current]').innerText(), orders[1].field);
    await checkAssistant(page, orders[1].version, requests);
    await page.locator('#caseVersion').selectOption(orders[0].version);
    await checkMap(page, 'orders', orders[0], orders[1].version);
    assert.ok(await compare.isDisabled());
    assert.ok(await delta.isHidden());
    const source = await checkAssistant(page, orders[0].version, requests);
    assert.equal(requests.length, 2);

    await page.locator('#copyContextLink').click();
    const shared = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    assert.equal(shared.pathname, '/stripe/');
    assert.equal(shared.searchParams.get('eg_api'), 'orders');
    assert.equal(shared.searchParams.get('eg_version'), '1.0');
    const receiver = await context.newPage();
    await receiver.goto(shared.href);
    await checkMap(receiver, 'orders', orders[0], orders[1].version);
    await receiver.reload();
    await checkMap(receiver, 'orders', orders[0], orders[1].version);
    await receiver.goto(source.href);
    await receiver.locator('#analysisVersion').waitFor();
    assert.equal(await receiver.locator('#analysisVersion').inputValue(), '1.0');
    await inspectEvidence(receiver, orders[0]);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless: true, chromiumSandbox: true});
  try {
    await run(browser);
    console.log('Invoices and orders retain their own contracts, evidence and assistant sources.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
