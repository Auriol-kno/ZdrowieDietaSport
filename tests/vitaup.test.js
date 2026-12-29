'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const VitaUpData = require('../vitaup-data');
const { publicConfig } = require('../tools/vitaup-web');

test('konfiguracja dopuszcza wyłącznie publiczny klucz projektu Supabase', () => {
  const url = 'https://test-zds.supabase.co';
  const jwt = role => 'e30.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.signature';
  assert.equal(publicConfig(url + '/', jwt('anon')).SUPABASE_URL, url);
  assert.match(publicConfig(url, 'sb_publishable_fake').SUPABASE_ANON_KEY, /^sb_publishable_/);
  assert.throws(() => publicConfig(url, jwt('service_role')), /publiczny klucz/);
  assert.throws(() => publicConfig(url, 'sb_secret_fake'), /publiczny klucz/);
  assert.throws(() => publicConfig('http://test-zds.supabase.co', jwt('anon')), /HTTPS/);
  assert.deepEqual(publicConfig(), {});
});

test('VitaUp blokuje zapis PostgREST, obce domeny i starsze RPC zapisu', async () => {
  const url = 'https://test-zds.supabase.co';
  const calls = [];
  const guarded = VitaUpData.readOnlyFetch(url, (...args) => { calls.push(args); });
  await guarded(url + '/auth/v1/token?grant_type=password', { method: 'POST' });
  await guarded(url + '/auth/v1/signup', { method: 'POST' });
  await guarded(new Request(url + '/rest/v1/day_logs?select=day'));
  await guarded(url + '/rest/v1/rpc/vitaup_legacy_profile?fid=familia');
  assert.throws(() => guarded(url + '/rest/v1/rpc/vitaup_write_day', {method:'POST'}), /odczyt/);
  assert.equal(calls.length, 4);
  assert.equal(calls[0][1].redirect, 'error');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.throws(() => guarded(new Request(url + '/rest/v1/day_logs', { method })), /odczyt/);
  }
  assert.throws(() => guarded(url + '/rest/v1/rpc/join_family'), /odczyt/);
  assert.throws(() => guarded(url + '/rest/v1/rpc/vitaup_write_day_extra', {method:'POST'}), /odczyt/);
  assert.throws(() => guarded(url + '/auth/v1/signup', { method: 'GET' }), /odczyt/);
  assert.throws(() => guarded('https://other.invalid/auth/v1/signup', { method: 'POST' }), /odczyt/);
  assert.throws(() => guarded('https://other.invalid/rest/v1/day_logs'), /odczyt/);
  assert.equal(calls.length, 4);
  await VitaUpData.readOnlyFetch(url,(...args)=>{calls.push(args);},true)(url+'/rest/v1/rpc/vitaup_write_day',{method:'POST'});
  assert.equal(calls.length, 5);  // Konto: rodzina dla nowego konta i usunięcie konta są dozwolone, ale tylko jako POST.
  await guarded(url + '/rest/v1/rpc/create_family', { method: 'POST' });
  await guarded(url + '/rest/v1/rpc/vitaup_delete_account', { method: 'POST' });
  assert.equal(calls.length, 7);
  assert.throws(() => guarded(url + '/rest/v1/rpc/create_family'), /odczyt/);
  assert.throws(() => guarded(url + '/rest/v1/rpc/create_family_extra', { method: 'POST' }), /odczyt/);
});

test('parowanie dopuszcza wyłącznie określone operacje i wysyła klucz telefonu w treści żądania', async () => {
  const url = 'https://test-zds.supabase.co';
  const calls = [];
  const guarded = VitaUpData.readOnlyFetch(url, (...args) => { calls.push(args); });
  await guarded(url + '/rest/v1/rpc/vitaup_issue_child_code', { method: 'POST' });
  assert.throws(() => guarded(url + '/rest/v1/rpc/vitaup_connect_child'), /odczyt/);
  assert.throws(() => guarded(url + '/rest/v1/rpc/vitaup_connect_child_extra', { method: 'POST' }), /odczyt/);
  assert.throws(() => guarded(url + '/rest/v1/rpc/vitaup_write_child_day',{method:'POST'}),/odczyt/);
  assert.throws(() => guarded(url + '/rest/v1/day_logs', { method: 'POST' }), /odczyt/);
  const code = 'a'.repeat(32);
  assert.equal(VitaUpData.pairingCode(`VITAUP:${code.toUpperCase().match(/.{1,4}/g).join('-')}`), code);
  assert.equal(VitaUpData.pairingCode(`https://test.invalid/${code}`), null);
  const profile = { id: 'existing-child', family_id: 'existing-family', role: 'dziecko' };
  const key = 'b'.repeat(64);
  const config = { SUPABASE_URL: url, SUPABASE_ANON_KEY: 'sb_publishable_fake' };
  const request = async (target, options) => {
    assert(['/rest/v1/rpc/vitaup_read_child_device','/rest/v1/rpc/vitaup_read_child_plan']
      .some(path=>target===url+path));
    assert.equal(options.cache, 'no-store');
    if(target.endsWith('vitaup_read_child_plan')){
      assert.deepEqual(JSON.parse(options.body),{p_key:key});
      return Response.json({data:{'2026-12-08|obiad':[{name:'Owsianka'}]},updated_at:'2026-12-08T10:00:00Z'});
    }
    assert.deepEqual(JSON.parse(options.body), { p_key: key, p_after: null });
    return Response.json({ member: profile, journal: [{ member_id: profile.id, day: '2026-12-08' }], profile: {} });
  };
  const snapshot = await VitaUpData.childSnapshot(config, key, request);
  assert.equal(snapshot.membership.family_id, 'existing-family');
  assert.deepEqual(snapshot.members, [profile]);
  assert.equal(snapshot.familyData[0].key,'plan');
  assert.deepEqual(snapshot.measures, []);
  await assert.rejects(() => VitaUpData.childSnapshot(config, key, () => Response.json({
    member: profile, journal: [{ member_id: 'someone-else' }],
  })), (error) => error.code === 'VITAUP_DEVICE_INVALID');
});

test('natywna sesja używa pluginu Keychain, sesja web pozostaje w pamięci', async () => {
  const keys = new Map(), plugin = {
    // Jak w iOS: brak wpisu to undefined, a nie pusty obiekt.
    get: async ({key}) => (keys.has(key) ? {value: keys.get(key)} : undefined),
    set: async ({key,value}) => keys.set(key,value),
    remove: async ({key}) => keys.delete(key),
  };
  const ctx = {isNativePlatform: () => true, Plugins: { VitaUpKeychain: plugin }};
  const native = VitaUpData.authOptions(ctx);
  await native.storage.setItem(native.storageKey, 'fikcyjna-sesja');
  assert.equal(await VitaUpData.authOptions(ctx).storage.getItem(native.storageKey), 'fikcyjna-sesja');
  await native.storage.removeItem(native.storageKey);
  assert.equal(await native.storage.getItem(native.storageKey), null);
  const local = VitaUpData.authOptions();
  await local.storage.setItem(local.storageKey, 'fikcyjna-sesja');
  assert.equal(await VitaUpData.authOptions().storage.getItem(local.storageKey), null);
  // „Nie wylogowuj mnie” wyłączone: sesja nie trafia do Keychaina, więc znika z aplikacją.
  const once = VitaUpData.authOptions(ctx, false);
  await once.storage.setItem(once.storageKey, 'sesja-na-raz');
  assert.equal(keys.get(once.storageKey), undefined, 'bez zapamiętania nic nie idzie do Keychaina');
  assert.equal(await VitaUpData.authOptions(ctx, false).storage.getItem(once.storageKey), null);
});

test('równoległe zmiany dwóch różnych posiłków scalają się, ten sam wpis wymaga decyzji', () => {
  const base={meals:{obiad:{items:[{name:'Ryż'}]}},water:2,activities:[],drinks:[]};
  const local={...base,meals:{...base.meals,kolacja:{items:[{name:'Kanapka'}]}}};
  const remote={...base,water:3,meals:{...base.meals,sniadanie:{items:[{name:'Owsianka'}]}}};
  const merged=VitaUpData.mergeDay(base,local,remote);
  assert.deepEqual(merged.conflicts,[]);
  assert.equal(merged.data.water,3);
  assert.equal(merged.data.meals.kolacja.items[0].name,'Kanapka');
  assert.equal(merged.data.meals.sniadanie.items[0].name,'Owsianka');
  const conflicting=VitaUpData.mergeDay(base,{...base,water:4},{...base,water:3});
  assert.deepEqual(conflicting.conflicts,['water']);
  assert.deepEqual(VitaUpData.mergeDay(base,{...base,meals:{}},{...base,meals:{obiad:{items:[{name:'Makaron'}]}}}).conflicts,['meals.obiad']);
});

test('plan scala niezależne pozycje i zachowuje usunięcia bez duplikatów', () => {
  const base={a:[{name:'Ryż'}],b:[{name:'Zupa'}]};
  const local={b:base.b,c:[{name:'Owsianka'}]};
  const remote={...base,d:[{name:'Jogurt'}]};
  const result=VitaUpData.mergePlan(base,local,remote);
  assert.deepEqual(result.conflicts,[]);
  assert.deepEqual(Object.keys(result.data).sort(),['b','c','d']);
  assert.deepEqual(VitaUpData.mergePlan(base,{...base,a:[{name:'Makaron'}]},{...base,a:[{name:'Kasza'}]}).conflicts,['a']);
});

test('migawka korzysta z istniejącego członkostwa, wszystkich stron dziennika i ogranicza zapytania roli', async () => {
  const journal = Array.from({length: 251}, (_, i) => ({ day: String(i).padStart(3,'0') }));
  const cases = [['dziecko', true], ['dorosły', true], ['rodzic', false], ['rodzic', true]];
  for (const [role, panel] of cases) {
    const calls = [];
    const make = (table) => ({
      filters: [],
      select() { return this; },
      eq(key, value) { this.filters.push(['eq', key, value]); return this; },
      neq(key, value) { this.filters.push(['neq', key, value]); return this; },
      in(key, value) { this.filters.push(['in', key, value]); return this; },
      order() { return this; },
      async limit() { return { data: [{ id:'own', family_id:'old-family', role, name:'Test' }] }; },
      async range(from, to) {
        calls.push({table, filters: this.filters});
        if (table === 'members') return {data: [{id:'own', role, name:'Test'}]};
        if (table === 'day_logs') return {data: journal.slice(from, to + 1)};
        return { error:{code:'PGRST205'} };
      },
    });
    const sb = { auth:{getUser: async () => ({data:{user:{id:'existing-user'}}})},
      from: make, rpc: async () => ({error:{code:'PGRST202'}}) };
    const read = await VitaUpData.snapshot(sb, panel);
    assert.equal(read.membership.family_id, 'old-family');
    assert.equal(read.days.length, 251);
    assert.equal(calls.filter(x=>x.table==='day_logs').length, 2);
    if (role !== 'rodzic' || !panel) {
      assert(!calls.some(x=>x.table==='measurements' || x.table==='family_backups'));
      assert.deepEqual(calls.find(x=>x.table==='family_data').filters.at(-1), ['neq','key','prof']);
      assert.deepEqual(calls.find(x=>x.table==='parent_data').filters.at(-1), ['in','key',['_reward','_times']]);
    } else assert(calls.some(x => x.table === 'measurements'));
  }
});
