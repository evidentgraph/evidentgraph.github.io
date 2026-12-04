'use strict';

const assert = require('node:assert/strict');
const {chromium} = require(process.env.EG_PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.EG_PREVIEW_URL;
assert.ok(baseURL, 'Set EG_PREVIEW_URL to the public demo server.');

const picker = page => page.getByRole('switch', {name: 'Tema escuro', exact: true});

async function open(page, path) {
  const response = await page.goto(new URL(path, baseURL).href);
  assert.equal(response.status(), 200);
  await picker(page).waitFor();
}

async function checkTheme(page, scheme) {
  await page.waitForFunction(expected => getComputedStyle(document.documentElement).colorScheme === expected, scheme);
  assert.equal(await picker(page).isChecked(), scheme === 'dark');
  const fits = await picker(page).evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.width >= 44 && bounds.height >= 44 && bounds.left >= 0 &&
      bounds.right <= document.documentElement.clientWidth;
  });
  assert.ok(fits, 'The theme picker should fit within the viewport.');
}

async function checkAssistantSurface(page) {
  const heading = page.locator('.assistant-card > summary');
  await heading.waitFor();
  for (const open of [false, true]) {
    if (open) await heading.press('Enter');
    const surface = await heading.evaluate(element => ({
      open: element.parentElement.open,
      card: getComputedStyle(element.parentElement).backgroundColor,
      header: getComputedStyle(element).backgroundColor,
      image: getComputedStyle(element).backgroundImage
    }));
    assert.equal(surface.open, open);
    assert.notEqual(surface.card, 'rgba(0, 0, 0, 0)');
    assert.equal(surface.header, 'rgba(0, 0, 0, 0)');
    assert.equal(surface.image, 'none', 'A separate header fill can cover the rounded corners.');
  }
  await heading.press('Enter');
}

async function checkAtWidth(browser, width) {
  const mobile = width === 320;
  const context = await browser.newContext({viewport: {width, height: 900}, hasTouch: mobile});
  try {
    const home = await context.newPage();
    const workspace = await context.newPage();
    await open(home, '/');
    await open(workspace, '/aurora/');
    await checkTheme(home, 'dark');
    await checkTheme(workspace, 'dark');
    await checkAssistantSurface(workspace);

    const background = page => page.locator('body').evaluate(element => getComputedStyle(element).backgroundColor);
    const originalHome = await background(home);
    const originalWorkspace = await background(workspace);
    if (mobile) {
      await picker(home).tap();
    } else {
      await home.keyboard.press('Tab');
      assert.ok(await picker(home).evaluate(button => button.matches(':focus-visible')));
      await home.keyboard.press('Space');
    }
    await checkTheme(home, 'light');
    assert.notEqual(await background(home), originalHome);
    await checkTheme(workspace, 'light');
    await checkAssistantSurface(workspace);
    assert.notEqual(await background(workspace), originalWorkspace);
    await workspace.reload();
    await checkTheme(workspace, 'light');
    await workspace.emulateMedia({reducedMotion: 'reduce'});
    assert.equal(await workspace.locator('.theme-track').evaluate(el => getComputedStyle(el, '::before').transitionDuration), '0s');
    const thumb = () => workspace.locator('.theme-track').evaluate(el => getComputedStyle(el, '::before').transform);
    const lightPosition = await thumb();
    await picker(workspace).press('Enter');
    await checkTheme(workspace, 'dark');
    assert.notEqual(await thumb(), lightPosition);
    assert.equal(await background(workspace), originalWorkspace);
    await checkTheme(home, 'dark');

    for (const route of ['/governanca/', '/stripe/']) {
      await open(workspace, route);
      await checkTheme(workspace, 'dark');
    }
    await picker(workspace).click();
    await home.reload();
    await checkTheme(home, 'light');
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
