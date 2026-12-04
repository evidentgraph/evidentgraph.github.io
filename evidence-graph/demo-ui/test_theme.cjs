'use strict';

const assert = require('node:assert/strict');
const {chromium} = require(process.env.EG_PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.EG_PREVIEW_URL;
assert.ok(baseURL, 'Set EG_PREVIEW_URL to the public demo server.');

const picker = page => page.getByRole('combobox', {name: 'Tema', exact: true});

async function open(page, path) {
  const response = await page.goto(new URL(path, baseURL).href);
  assert.equal(response.status(), 200);
  await picker(page).waitFor();
}

async function checkTheme(page, option, scheme) {
  await page.waitForFunction(expected => getComputedStyle(document.documentElement).colorScheme === expected, scheme);
  assert.equal(await picker(page).inputValue(), option);
  const fits = await picker(page).evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0 && bounds.left >= 0 &&
      bounds.right <= document.documentElement.clientWidth;
  });
  assert.ok(fits, 'The theme picker should fit within the viewport.');
}

async function checkAtWidth(browser, width) {
  const context = await browser.newContext({viewport: {width, height: 900}});
  try {
    const home = await context.newPage();
    const workspace = await context.newPage();
    await open(home, '/');
    await open(workspace, '/aurora/');
    await checkTheme(home, 'default', 'dark');
    await checkTheme(workspace, 'default', 'light');

    const background = page => page.locator('body').evaluate(element => getComputedStyle(element).backgroundColor);
    const originalHome = await background(home);
    const originalWorkspace = await background(workspace);
    await picker(home).selectOption({label: 'Claro'});
    await checkTheme(home, 'light', 'light');
    assert.notEqual(await background(home), originalHome);
    await workspace.reload();
    await checkTheme(workspace, 'light', 'light');
    await picker(workspace).selectOption({label: 'Escuro'});
    await checkTheme(workspace, 'dark', 'dark');
    assert.notEqual(await background(workspace), originalWorkspace);
    await checkTheme(home, 'dark', 'dark');

    for (const route of ['/governanca/', '/stripe/']) {
      await open(workspace, route);
      await checkTheme(workspace, 'dark', 'dark');
    }
    await picker(workspace).selectOption({label: 'Padrão'});
    await checkTheme(workspace, 'default', 'light');
    await home.reload();
    await checkTheme(home, 'default', 'dark');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless: true, chromiumSandbox: true});
  try {
    for (const width of [1440, 320]) await checkAtWidth(browser, width);
    console.log('Public routes honor theme choices across tabs, reloads and viewport sizes.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
