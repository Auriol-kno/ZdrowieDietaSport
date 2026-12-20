'use strict';
// Podgląd „Mój sen” (20.12) na fikcyjnym profilu lokalnym: oba motywy, mały ekran, duży tekst, ograniczone animacje.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { serve } = require('./demo-server');

(async () => {
  const server = serve({ release: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const out = path.join(__dirname, '..', 'docs', 'vitaup-preview');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const open = async (opts = {}) => {
      const page = await browser.newPage({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, locale: 'pl-PL', timezoneId: 'Europe/Warsaw', ...opts });
      page.on('pageerror', e => errors.push(String(e)));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.locator('#vitaup-intro button[type=submit]:not([disabled])').waitFor();
      await page.locator('input[name=gender][value=Chłopiec]').check();
      await page.locator('input[name=name]').fill('Alex');
      await page.locator('#vitaup-intro button[type=submit]').click();
      await page.locator('[data-action=vitaup-intro-start]').click();
      await page.getByRole('region', { name: /^Twój dzień:/ }).waitFor();
      // Przykładowe wpisy snu (dane fikcyjne).
      await page.evaluate(() => {
        const s = vuSleepData();
        for (let i = 1; i <= 5; i++) s.log[ZdsRecipes.dayAfter(dayKey(), -i)] = { bed: '21:' + (10 + i * 5), wake: '07:00' };
        s.tomorrow = { iso: ZdsRecipes.dayAfter(dayKey(), -1), text: 'Zabrać strój na WF', act: 'spakować plecak' };
        vuSleepSave(s);
      });
      return page;
    };
    const shot = (page, name, full = true) => page.screenshot({ path: path.join(out, name + '.png'), fullPage: full, animations: 'disabled' });

    // Jasny motyw, mały ekran.
    let p = await open({ colorScheme: 'light' });
    await p.evaluate(() => { state.theme = 'blush'; vitaupSaveTheme('blush'); vuGo('sleep'); });
    await shot(p, 'sen-01-moj-sen-jasny');
    await p.locator('[data-vu=sen-stage][data-k="3"]').click();
    await p.locator('[data-vu=sen-half][data-k=early]').click();
    await p.locator('.vu-sen-night').screenshot({ path: path.join(out, 'sen-02-podroz-przez-noc.png'), animations: 'disabled' });
    await p.locator('[data-vu=sen-facts]').click();
    await p.locator('#vu-sen-q').waitFor();
    await shot(p, 'sen-03-biblioteka', false);
    await p.locator('[data-vu=sen-open][data-id=sny-badanie]').click();
    await p.locator('[data-vu=sen-more][data-id=sny-badanie]').click();
    await p.locator('.vu-sen-item[data-t=sny]').nth(3).screenshot({ path: path.join(out, 'sen-04-odpowiedz.png'), animations: 'disabled' });
    // Pozycja listy zostaje po zwinięciu.
    const y1 = await p.evaluate(() => window.scrollY);
    await p.locator('[data-vu=sen-open][data-id=sny-badanie]').click();
    const y2 = await p.evaluate(() => window.scrollY);
    await p.locator('#vu-sen-q').fill('melatonina');
    const shown = await p.locator('.vu-sen-item:not([hidden])').count();
    await shot(p, 'sen-05-szukaj', false);
    await p.locator('#vu-sen-q').fill('');
    await p.locator('[data-vu=sen-topic][data-t=lab]').click();
    const lab = await p.locator('.vu-sen-item:not([hidden])').count();
    console.log('scroll przed/po zwinięciu', y1, y2, '· „melatonina”:', shown, '· temat Laboratorium:', lab);
    await p.locator('[data-vu=sen-back]').click();
    await p.locator('[data-page=calm]').first().click();
    await shot(p, 'sen-06-wycisz-sie');
    await p.locator('[data-vu=sen-calm][data-id=oddech]').click();
    await p.locator('[data-vu=sen-calm-start]').click();
    await p.waitForTimeout(1200);
    await shot(p, 'sen-07-oddech');
    await p.locator('[data-vu=sen-calm-pause]').click();
    await p.locator('[data-vu=sen-calm-end]').click();
    await p.locator('[data-vu=sen-calm][data-id=jutro]').click();
    await shot(p, 'sen-08-mysl-na-jutro');
    // Ćwiczenie od początku do końca (zegar przyspieszony w przeglądarce).
    await p.evaluate(() => { vuSenClick('sen-calm-end', { dataset: {} }); vuSenClick('sen-calm', { dataset: { id: 'oddech' } }); });
    await p.locator('[data-vu=sen-calm-start]').click();
    await p.evaluate(() => { vu.calm.since -= 61000; vuSenTick(); });
    const finished = await p.locator('#vu-calm-text').textContent();
    console.log('koniec ćwiczenia:', finished);
    await p.close();

    // Ciemny motyw, duży tekst i ograniczone animacje.
    p = await open({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await p.evaluate(() => { state.theme = 'sport'; vitaupSaveTheme('sport'); document.documentElement.style.fontSize = '130%'; document.body.style.zoom = '1.25'; vuGo('sleep'); });
    await shot(p, 'sen-09-moj-sen-ciemny-duzy-tekst');
    const anim = await p.evaluate(() => getComputedStyle(document.querySelector('.vu-hyp-line')).animationName);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log('animacja przy reduced motion:', anim, '· poziome przewijanie:', overflow);
    await p.evaluate(() => vuGo('sleep-facts'));
    await p.locator('[data-vu=sen-open][data-id=zegar-nastolatki]').click();
    await shot(p, 'sen-10-biblioteka-ciemna', false);
    await p.close();
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
  console.log(errors.length ? 'Błędy w konsoli:\n' + errors.join('\n') : 'Bez błędów w konsoli.');
})().catch(e => { console.error(e); process.exitCode = 1; });
