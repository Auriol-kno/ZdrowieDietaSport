'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { serve } = require('../tools/demo-server');

test('demo: sesje, przestrzenie, role, blokada ponownego użycia zaproszenia i kopie', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'zds-test-'));
  process.env.ZDS_DEMO_LOCAL_DB = path.join(dir, 'db.json');
  const server = serve().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const password = 'Test-only-123';
  function browser() {
    let cookie, actor;
    return {
      async call(action, data = {}, status = 200, refer = origin) {
        const response = await fetch(origin + '/api/demo', {
          method: 'POST', headers: { Origin: refer, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
          body: JSON.stringify({ action, actor, ...data }),
        });
        const value = await response.json();
        assert.equal(response.status, status, JSON.stringify(value));
        const set = response.headers.get('set-cookie');
        if (set) { assert.match(set, /HttpOnly; SameSite=Strict/); cookie = set.split(';')[0]; }
        if (value.accountId) actor = value.accountId;
        return value;
      },
    };
  }
  try {
    const p = browser(), child = browser(), adult = browser(), other = browser();
    await p.call('read', {}, 401);
    await p.call('register', { login: 'demo-parent', password });
    const owner = await p.call('create', { mode: 'family', familyName: 'Test', name: 'Osoba testowa' });
    let remote = await p.call('member', { profile: { name: 'Profil A', role: 'dziecko', kg: 55 } });
    const kid = remote.profiles.find((x) => x.role === 'dziecko');
    remote = await p.call('member', { profile: { name: 'Profil B', role: 'dorosły' } });
    const grown = remote.profiles.find((x) => x.role === 'dorosły');
    const childInvite = await p.call('invite', { id: kid.id });
    await child.call('register', { login: 'demo-child', password });
    await other.call('register', { login: 'demo-other', password });
    await child.call('join', { code: 'NIE MA' }, 400);
    const race = await Promise.allSettled([
      child.call('join', { code: childInvite.code }),
      other.call('join', { code: childInvite.code }),
    ]);
    assert.equal(race.filter((x) => x.status === 'fulfilled').length, 1);
    const kidBrowser = race[0].status === 'fulfilled' ? child : other;
    const solo = kidBrowser === child ? other : child;
    await solo.call('join', { code: childInvite.code }, 400);
    await solo.call('create', { mode: 'solo', name: 'Osoba solo' });
    const isolated = await solo.call('read');
    assert.equal(isolated.profiles.length, 1);
    assert.deepEqual(isolated.days, {});
    assert.equal(isolated.people.some((x) => x.id === kid.id), false);
    await adult.call('register', { login: 'demo-adult', password });
    const aCode = await p.call('invite', { id: grown.id });
    await adult.call('join', { code: aCode.code.match(/.{4}/g).join('-') });
    const date = '2026-03-01';
    const snap = await p.call('read');
    const sync = await p.call('sync', { rev: snap.rev, days: { [date + '|' + kid.id]: { water: 1, u: 1 } },
      settings: { measurements: { a: { weight: 55 } }, docInfo: { n: { kind: 'Test' } }, mealTimes: { sniadanie: '8:00' } } });
    assert.equal(sync.changed, true);
    assert.equal((await p.call('sync', { rev: snap.rev })).conflict, true);
    for (const b of [kidBrowser, adult]) {
      const r = await b.call('read');
      assert(!r.profiles.some((x) => 'kg' in x));
      assert(!('docInfo' in r.settings) && !('measurements' in r.settings));
      assert.equal(r.settings.mealTimes.sniadanie, '8:00');
      await b.call('sync', { rev: r.rev, settings: { measurements: {} } }, 403);
      await b.call('sync', { rev: r.rev, days: { [date + '|' + owner.memberId]: { water: 2 } } }, 403);
      await b.call('member', { profile: { name: 'Profil C', role: 'rodzic' } }, 403);
      await b.call('backups', {}, 403);
    }
    const before = await kidBrowser.call('read');
    await kidBrowser.call('sync', { rev: before.rev, shared: { wants: { sample: { id: 'sample', kid: kid.id, status: 'new' } } } });
    const check = await p.call('read');
    assert.equal(check.shared.wants.sample.kid, kid.id);
    await p.call('backup-save', { data: { app: 'ZdrowieDietaSport', format: 1, state: {} } });
    assert.equal((await p.call('backups')).length, 1);
    await p.call('read', {}, 403, 'https://other.invalid');
    await p.call('logout');
    await p.call('session', {}, 401);
    await p.call('login', { login: 'demo-parent', password });
    assert.equal((await p.call('read')).settings.measurements.a.weight, 55);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
