'use strict';

// Render the actual web bundle with a fictional, local profile. No family data.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { serve } = require('./demo-server');

(async () => {
  const server = serve({ release: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const output = path.join(__dirname, '..', 'docs', 'vitaup-preview');
  fs.mkdirSync(output, { recursive: true });
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'pl-PL', timezoneId: 'Europe/Warsaw', colorScheme: 'dark' });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.locator('#vitaup-intro button[type=submit]:not([disabled])').waitFor();
    const shot = async (name) => {
      await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true, animations: 'disabled' });
    };
    await shot('01-start');
    await page.locator('input[name=gender][value=Chłopiec]').check();
    await page.locator('input[name=name]').fill('Alex');
    await page.locator('#vitaup-intro button[type=submit]').click();
    await page.evaluate(() => vitaupSaveTheme('sport'));
    await page.locator('[data-action=vitaup-intro-start]').click();
    await page.getByRole('region', { name: /^Twój dzień:/ }).waitFor();
    await shot('02-dzis-ciemny');
    await page.evaluate(() => {
      const d = day();
      d.water = 6;
      d.activities = [{ name: 'Spacer', min: 30, sportTime: '15:20' }];
      for (const [key] of MEALS.slice(0, 3)) d.meals[key] = { done: true, items: [{ name: 'Posiłek przykładowy' }] };
      vuPersist(); render();
    });
    await shot('03-cel-i-moneta');
    for (const [name, target] of [['04-posilki', 'food'], ['05-ruch', 'move'], ['06-woda', 'water'], ['07-postepy', 'progress'], ['08-motywacja', 'club'], ['14-dodaj', 'quick']]) {
      await page.evaluate(target => vuGo(target), target);
      await shot(name);
    }
    await page.evaluate(() => { state.theme = 'blush'; cur().name = 'Ala'; cur().gender = 'Dziewczyna'; vuPersist(); vuGo('home'); });
    await shot('09-dzis-jasny');
    await page.locator('[data-action=cal-peek]').first().click();
    await page.locator('.pk-grid').waitFor();
    await shot('12-kalendarz-jasny');
    await page.locator('[data-c=close]').click();
    await page.evaluate(() => { tab = 'profile'; render(); });
    await shot('10-ustawienia-lokalne');

    // The parent panel uses the built-in synthetic demo and never authenticates.
    const parentPage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'pl-PL', timezoneId: 'Europe/Warsaw' });
    await parentPage.goto(url, { waitUntil: 'networkidle' });
    await parentPage.locator('#vitaup-intro button[type=submit]:not([disabled])').waitFor();
    await parentPage.evaluate(() => { vitaupStartDemo(); state.theme = 'sport'; setParent(true); tab = 'profile'; render(); });
    await parentPage.screenshot({ path: path.join(output, '11-panel-rodzica.png'), fullPage: true, animations: 'disabled' });
    await parentPage.evaluate(() => { state.theme = 'blush'; render(); });
    await parentPage.screenshot({ path: path.join(output, '13-panel-rodzica-jasny.png'), fullPage: true, animations: 'disabled' });
    console.log('Zapisano 14 podglądów VitaUp w docs/vitaup-preview.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
