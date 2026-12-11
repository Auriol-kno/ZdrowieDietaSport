'use strict';

// Zrzuty do karty App Store: prawdziwy interfejs VitaUp, wyłącznie fikcyjne dane.
// Rozmiar 1290 x 2796 px to wymagany format iPhone 6,9". Zapis: fastlane/screenshots/<locale>.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { serve } = require('./demo-server');

const WIDTH = 430;
const HEIGHT = 932;
const SCALE = 3;

const seed = () => {
  const iso = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('sv-SE'); };
  const dishes = ['Owsianka z jabłkiem', 'Kanapka z serem', 'Dorsz z pieca i kasza', 'Jogurt z borówkami', 'Zupa jarzynowa'];
  for (let back = 1; back <= 9; back += 1) {
    const key = iso(back) + '|' + cur().id;
    const slim = back === 2 || back === 6;
    const meals = {};
    MEALS.forEach(([k], i) => { if (!slim || i < 3) meals[k] = { done: true, items: [{ name: dishes[i % dishes.length] }] }; });
    state.days[key] = { meals, water: slim ? 5 : 8, activities: [{ name: back % 2 ? 'Rower' : 'Spacer', min: slim ? 20 : 45, sportTime: '16:30' }] };
  }
  const today = day();
  today.water = 6;
  today.activities = [{ name: 'Rower', min: 30, sportTime: '15:20' }];
  MEALS.slice(0, 3).forEach(([k], i) => { today.meals[k] = { done: true, items: [{ name: dishes[i] }] }; });
  vuPersist();
  render();
};

(async () => {
  const server = serve({ release: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const output = path.join(__dirname, '..', 'fastlane', 'screenshots');
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: SCALE,
      locale: 'pl-PL', timezoneId: 'Europe/Warsaw', colorScheme: 'dark', isMobile: true, hasTouch: true
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.locator('#vitaup-intro button[type=submit]:not([disabled])').waitFor();
    await page.locator('input[name=gender][value=Chłopiec]').check();
    await page.locator('input[name=name]').fill('Alex');
    await page.locator('#vitaup-intro button[type=submit]').click();
    await page.locator('[data-action=vitaup-intro-start]').click();
    await page.locator('.vu-hero-coin').waitFor();
    await page.evaluate(seed);

    const shots = [['1', 'home'], ['2', 'food'], ['3', 'quick'], ['4', 'progress'], ['5', 'club']];
    for (const locale of ['pl', 'en-US']) fs.mkdirSync(path.join(output, locale), { recursive: true });
    const save = async (name) => {
      const file = path.join(output, 'pl', name + '.png');
      await page.screenshot({ path: file, animations: 'disabled' });
      fs.copyFileSync(file, path.join(output, 'en-US', name + '.png'));
    };
    for (const [n, target] of shots) {
      await page.evaluate(t => vuGo(t), target);
      await page.waitForTimeout(120);
      await save(`${n}_6.9_${target}`);
    }
    await page.evaluate(() => { state.theme = 'blush'; vuPersist(); vuGo('home'); });
    await page.waitForTimeout(120);
    await save('6_6.9_jasny');
    console.log(`Zapisano 6 zrzutów ${WIDTH * SCALE} x ${HEIGHT * SCALE} w fastlane/screenshots.`);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
