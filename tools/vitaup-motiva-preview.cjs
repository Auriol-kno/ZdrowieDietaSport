'use strict';
// Podgląd osobistego profilu, Treningu i MOTIVY na danych fikcyjnych. Zrzuty: docs/vitaup-preview/motiva-*.png.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { serve } = require('./demo-server');
(async () => {
  const server = serve({ release: true });await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`, out = path.join(__dirname, '..', 'docs', 'vitaup-preview');fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });const errors = [];
  try {
    for (const [theme, w, h] of [['blush', 390, 844], ['sport', 390, 844], ['blush', 320, 640]]) {
      const p = await browser.newPage({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'pl-PL', timezoneId: 'Europe/Warsaw' });
      p.on('pageerror', e => errors.push(String(e)));p.setDefaultTimeout(6000);
      await p.clock.install({ time: new Date('2026-12-30T05:20:00+01:00') });
      await p.goto(url);await p.waitForFunction(() => vitaup.ready);
      await p.evaluate(theme => { vitaupStartDemo();vitaup.demo = false;window.ZDS_CONFIG.VITAUP_FAMILY_WRITE = true;state.theme = theme;state.dayVersions = {};state.fam.id = 'test';render(); }, theme);
      await p.context().setOffline(false);
      const tag = `${theme === 'blush' ? 'jasny' : 'ciemny'}${w < 390 ? '-maly' : ''}`;
      const shot = n => p.screenshot({ path: path.join(out, `motiva-${tag}-${n}.png`), fullPage: true, animations: 'disabled' });
      const fits = async n => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${tag} ${n}: strona mieści się na szerokość`);
      const c = s => p.locator(s).first().click();
      assert.equal(await p.locator('.vu-mot-entry,.vu-tr-hero').count(), 0, 'dziecko nie widzi modułów');
      await shot('00-dziecko');
      await p.evaluate(() => { vitaupLoad = async () => setParent(true); });
      await c('.vu-myday');await c('[data-ask="1"]');
      await p.locator('.vu-personal.graf').waitFor();
      await c('.vu-tr-main');await c('[data-vu=tr-new]');await shot('01-nowy-trening');await fits('formularz');
      await c('[data-vu=tr-save]');
      await p.evaluate(() => { const d = vuTrData();d.plan[0].from = '2026-12-01';d.plan.push({ id: 'x', kind: 'Trenażer', days: [3], time: '18:30', min: 45, from: '2026-12-01' });d.goal = { name: 'Półmaraton', date: '2027-03-28' };vuTrSave(d);
        for (const iso of ['14', '16', '17', '18', '21', '23', '24', '28']) day('2026-12-' + iso, state.meId).activities = [{ name: 'Siłownia', min: 60 }];
        day().water = 3;vuTr.msg = '';render(); });
      await shot('02-trening');await fits('trening');
      await c('.vu-mot-back');await p.locator('.vu-mot-entry strong').waitFor();await p.waitForFunction(() => !!vuMotDb);await shot('03-moj-dzien');await fits('dzień');
      await c('[data-vu=tr-start]');await p.clock.runFor(31 * 60000);await shot('04-sesja');await fits('sesja');
      await p.clock.runFor(27 * 60000);await c('[data-vu=tr-end]');await p.locator('.vu-tr-hero.done').waitFor();await shot('05-po-sesji');
      assert.deepEqual(await p.evaluate(() => day().activities.map(a => a.name + a.min)), ['Siłownia58']);
      await c('[data-page=motiva]');await p.locator('.vu-mot-card').waitFor();await shot('06-dzisiaj');await fits('dzisiaj');
      await c('[data-vu=mot-mode][data-id=mode-3]');await c('[data-vu=mot-refl]');await p.locator('[data-mot-draft]').fill('Spokojna kolacja z rodziną');
      await c('[data-vu=mot-soft]');assert.equal(await p.locator('[data-mot-draft]').inputValue(), 'Spokojna kolacja z rodziną', 'szkic zostaje');await c('[data-vu=mot-soft]');
      await c('[data-vu=mot-finish]');await shot('07-wieczor');
      await c('[data-vu=mot-focus]');assert.equal(await p.locator('.tabs').isVisible(), false);await shot('08-skupienie');await c('[data-vu=mot-focus]');assert.equal(await p.locator('.tabs').isVisible(), true);
      await c('[data-vu=mot-mode][data-id=mode-2]');await shot('09-wsparcie');
      await c('[data-k=library]');await shot('10-biblioteka');await fits('biblioteka');await p.locator('#vu-mot-q').fill('spokój');assert.ok(await p.locator('[data-vu=mot-open]').count() >= 50);
      await c('[data-k=studio]');await c('[data-vu=mot-ex][data-i="2"]');await shot('11-studio');await fits('studio');
      await c('[data-k=mine]');await shot('12-moje');await fits('moje');
      await p.locator('#vu-mot-import').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, favs: ['Własna'], hist: [], ratings: {}, plans: {}, theme: 'zen' })) });
      await p.getByText('Kopia wczytana').waitFor();
      for (const t of ['nature', 'zen']) { await c(`[data-vu=mot-theme][data-k=${t}]`);if (w === 390 && theme === 'blush') { await c('[data-k=today]');await shot('13-' + t);await c('[data-k=mine]'); } }
      await c('.vu-mot-back');await c('[data-page=more]');await shot('14-wiecej');await c('[data-page=water]');await shot('15-woda');await fits('woda');
      await c('[data-page=home]');await c('[data-vu=accent]');await c('[data-color=blue]');await shot('16-blekit');
      await c('.vu-personal-kid');await p.waitForFunction(() => cur().role === 'dziecko');
      assert.equal(await p.evaluate(() => document.body.classList.contains('vu-own')), false, 'kolory dorosłego nie przechodzą do dziecka');
      assert.equal(await p.evaluate(() => (state.days[dayKey() + '|demo-child'].activities || []).length), 0);
      await p.close();
    }
    assert.deepEqual(errors, []);console.log('Podgląd MOTIVA i Trening: OK');
  } finally { await browser.close();server.close(); }
})().catch(e => { console.error(e);process.exitCode = 1;process.exit(1); });
