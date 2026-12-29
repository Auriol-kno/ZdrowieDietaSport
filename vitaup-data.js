'use strict';

const VitaUpData = (() => {
  const pageSize = 250;
  const roles = ['rodzic', 'dorosły', 'dziecko'];
  const childRpc = new Set(['vitaup_connect_child', 'vitaup_read_child_device', 'vitaup_read_child_plan',
    'vitaup_write_child_day', 'vitaup_write_child_plan', 'vitaup_disconnect_child']);
  const pairingRpc = new Set([...childRpc, 'vitaup_issue_child_code', 'vitaup_revoke_child_devices']);
  const childWrites = new Set(['vitaup_write_child_day','vitaup_write_child_plan']);
  const accountRpc = new Set(['/rest/v1/rpc/create_family', '/rest/v1/rpc/vitaup_delete_account']);

  function fail(code, message) {
    return Object.assign(new Error(message), { code });
  }

  function result({ data, error }) { if (error) throw error; return data; }

  // Wydanie rodzinne może utworzyć konto Auth, uwierzytelnić użytkownika i wykonać odczyt.
  // Wszystkie wywołania PostgREST przechodzą przez ten sam filtr.
  function readOnlyFetch(url, request, allowDayWrite = false) {
    const origin = new URL(url).origin;
    return (input, init) => {
      const target = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      const method = (init?.method || input.method || 'GET').toUpperCase();
      const tables = /^\/rest\/v1\/(members|day_logs|family_data|family_profiles|parent_data|measurements|family_backups)$/;
      const auth = {
        '/auth/v1/token': 'POST',
        '/auth/v1/signup': 'POST',
        '/auth/v1/user': ['GET', 'PUT'],
        '/auth/v1/recover': 'POST',
        '/auth/v1/resend': 'POST',
        '/auth/v1/verify': 'POST',
        '/auth/v1/logout': 'POST',
      };
      const projection = '/rest/v1/rpc/vitaup_legacy_profile';
      const allowed = (method === 'GET' && (tables.test(target.pathname) || target.pathname === projection || target.pathname === '/rest/v1/rpc/vitaup_read_reward'))
        || (allowDayWrite && method === 'POST' && ['/rest/v1/rpc/vitaup_write_day',
          '/rest/v1/rpc/vitaup_write_plan', '/rest/v1/rpc/vitaup_write_reward',
          '/rest/v1/rpc/vitaup_write_recipes'].includes(target.pathname))
        || (method === 'POST' && target.pathname.startsWith('/rest/v1/rpc/') && pairingRpc.has(target.pathname.slice(13))
          && (allowDayWrite || !childWrites.has(target.pathname.slice(13))))
        // Konto: założenie własnej rodziny dla nowego konta i usunięcie konta (App Store 5.1.1(v)).
        || (method === 'POST' && accountRpc.has(target.pathname))
        || [].concat(auth[target.pathname] || []).includes(method);
      if (target.origin !== origin || !allowed) throw fail('READ_ONLY', 'Ten tryb VitaUp umożliwia wyłącznie odczyt danych.');
      return request(input, { ...init, redirect: 'error' });
    };
  }

  function pairingCode(input) {
    const code = String(input).trim().replace(/^vitaup:/i, '').replace(/[\s-]/g, '').toLowerCase();
    return /^[a-f0-9]{32}$/.test(code) ? code : null;
  }

  // Trójstronne scalenie pól dnia; równoległa edycja tego samego pola wymaga decyzji użytkownika.
  function mergeDay(base, local, remote) {
    const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const out = {}, conflicts = [];
    for (const field of ['meals', 'water', 'drinks', 'activities']) {
      if (field === 'meals') {
        out.meals = {};
        const keys = new Set([...Object.keys(base?.meals || {}), ...Object.keys(local?.meals || {}), ...Object.keys(remote?.meals || {})]);
        for (const key of keys) {
          const b = base?.meals?.[key], l = local?.meals?.[key], r = remote?.meals?.[key];
          if (!equal(l,b) && !equal(r,b) && !equal(l,r)) conflicts.push(`meals.${key}`);
          else if ((equal(l,b) ? r : l) !== undefined) out.meals[key] = equal(l,b) ? r : l;
        }
      } else {
        const b=base?.[field], l=local?.[field], r=remote?.[field];
        if (!equal(l,b) && !equal(r,b) && !equal(l,r)) conflicts.push(field);
        else if ((equal(l,b) ? r : l) !== undefined) out[field] = equal(l,b) ? r : l;
      }
    }
    return { data: out, conflicts };
  }

  function mergePlan(base, local, remote) {
    const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),data={},conflicts=[];
    const slots=new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})]);
    for(const slot of slots){
      const b=base?.[slot],l=local?.[slot],r=remote?.[slot];
      if(!equal(l,b)&&!equal(r,b)&&!equal(l,r))conflicts.push(slot);
      else if((equal(l,b)?r:l)!==undefined)data[slot]=equal(l,b)?r:l;
    }
    return {data,conflicts};
  }

  async function childRequest(config, action, body, request = fetch) {
    if (!childRpc.has(action) || !config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) {
      throw fail('VITAUP_PAIR_DISABLED', 'Parowanie wymaga połączenia z kontem rodziny.');
    }
    const base = new URL(config.SUPABASE_URL).origin;
    const key = config.SUPABASE_ANON_KEY;
    const response = await readOnlyFetch(base, request, config.VITAUP_FAMILY_WRITE===true)(`${base}/rest/v1/rpc/${action}`, {
      method: 'POST', cache: 'no-store',
      headers: { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_publishable_') ? {} : { Authorization: `Bearer ${key}` }) },
      body: JSON.stringify(body),
    });
    if (response.status === 204) return null;
    const data = await response.json();
    if (response.ok) return data;
    if (missing(data)) throw fail('VITAUP_PAIR_DISABLED', 'Parowanie trzeba włączyć w bazie VitaUp.');
    if (data.message === 'VITAUP_DEVICE_INVALID') throw fail(data.message, 'Połączenie tego telefonu wygasło. Poproś rodzica o nowy kod.');
    if (data.message === 'VITAUP_PAIR_INVALID') throw fail(data.message, 'Kod wygasł, został użyty lub jest nieprawidłowy.');
    throw fail('VITAUP_PAIR_FAILED', 'Nie udało się połączyć telefonu. Spróbuj ponownie.');
  }

  async function childSnapshot(config, key, request = fetch) {
    let after = null, member, profile;
    const days = [];
    for (;;) {
      const page = await childRequest(config, 'vitaup_read_child_device', { p_key: key, p_after: after }, request);
      if (page?.member?.role !== 'dziecko' || !page.member.id || !page.member.family_id || !Array.isArray(page.journal)
        || (member && (member.id !== page.member.id || member.family_id !== page.member.family_id))
        || page.journal.some((row) => row.member_id !== page.member.id)) {
        throw fail('VITAUP_DEVICE_INVALID', 'Połączenie tego telefonu wygasło. Poproś rodzica o nowy kod.');
      }
      if (!member) { member = page.member; profile = page.profile; }
      days.push(...page.journal);
      if (page.journal.length < pageSize) {
        const plan=await childRequest(config,'vitaup_read_child_plan',{p_key:key},request);
        return { membership:member,members:[member],days,familyData:[{key:'plan',data:plan?.data||{},updated_at:plan?.updated_at||null}],shared:profile,protectedRows:[],measures:[] };
      }
      const last = page.journal.at(-1)?.day;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(last || '') || (after && last <= after)) throw fail('VITAUP_PAIR_FAILED', 'Nie udało się odczytać dziennika. Spróbuj ponownie.');
      after = last;
    }
  }

  // remember === false: sesja żyje tylko w pamięci i znika po zamknięciu aplikacji.
  function authOptions(capacitor, remember = true) {
    const memory = new Map();
    const keychain = remember && capacitor?.isNativePlatform?.() && capacitor.Plugins?.VitaUpKeychain;
    const storage = keychain ? {
      // Brak wpisu (nowa instalacja, wylogowanie) przychodzi z iOS jako undefined, a nie pusty obiekt.
      async getItem(key) { return (await keychain.get({ key }))?.value ?? null; },
      async setItem(key, value) { await keychain.set({ key, value }); },
      async removeItem(key) { await keychain.remove({ key }); },
    } : {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => { memory.set(key, value); },
      removeItem: (key) => { memory.delete(key); },
    };
    return { storage, storageKey: 'vitaup.auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false };
  }

  async function rows(query, fields, optional = false) {
    const all = [];
    // Klucze sortowania są unikatowe w obrębie odczytywanego zakresu.
    for (let from = 0; ; from += pageSize) {
      let q = query();
      for (const field of fields) q = q.order(field);
      const response = await q.range(from, from + pageSize - 1);
      if (optional && missing(response.error)) return null;
      const page = result(response);
      all.push(...page);
      if (page.length < pageSize) return all;
    }
  }

  function missing(error) {
    return Boolean(error && ['42P01', 'PGRST202', 'PGRST205'].includes(error.code));
  }

  async function snapshot(sb, parentPanel = true) {
    const user = result(await sb.auth.getUser()).user;
    if (!user?.id) throw fail('NO_SESSION', 'Zaloguj się do swojego konta VitaUp.');
    const memberships = result(await sb.from('members').select('id,family_id,role,name,families(name)')
      .eq('user_id', user.id).limit(2));
    if (memberships.length !== 1) {
      throw memberships.length ? fail('MULTIPLE', 'To konto ma kilka profili. Skontaktuj się z administratorem rodziny.')
        : fail('NO_PROFILE', 'To konto nie jest połączone z profilem VitaUp.');
    }
    const membership = memberships[0];
    const role = membership.role, family = membership.family_id;
    if (!roles.includes(role) || !family) throw fail('NO_PROFILE', 'To konto nie jest połączone z profilem VitaUp.');
    const parent = role === 'rodzic';
    const privateParent = parent && parentPanel;

    const members = await rows(() => {
      const q = sb.from('members').select('id,name,role,kcal_goal').eq('family_id', family);
      return parent ? q : q.eq('id', membership.id);
    }, ['id']);
    if (!members.some((m) => m.id === membership.id && m.role === role)) {
      throw fail('SESSION_CHANGED', 'Uprawnienia profilu się zmieniły. Odśwież połączenie.');
    }

    const ids = members.map(({ id }) => id);
    const familyRows = () => {
      const q = sb.from('family_data').select('key,data,updated_at').eq('family_id', family);
      return privateParent ? q : q.neq('key', 'prof');
    };
    const [journalPages, familyData, sharedProfiles, protectedRows, measures, legacyProjection, safeReward] = await Promise.all([
      Promise.all(chunks(ids).map((part) => rows(() => sb.from('day_logs').select('member_id,day,data,updated_at')
        .in('member_id', part), ['member_id','day']))),
      rows(familyRows, ['key'], true),
      rows(() => sb.from('family_profiles').select('data').eq('family_id', family), ['family_id'], true),
      rows(() => {
        const q = sb.from('parent_data').select('key,data').eq('family_id', family);
        return privateParent ? q : q.in('key', ['_reward', '_times']);
      }, ['key'], true),
      privateParent ? Promise.all(chunks(ids).map((part) => rows(() => sb.from('measurements').select('*')
        .in('member_id', part), ['id'], true))) : [],
      privateParent ? null : readProjection(sb, family),
      privateParent ? null : readReward(sb, family),
    ]);
    return { membership, members, days: journalPages.flat(), familyData: familyData || [],
      shared: sharedProfiles?.[0]?.data || legacyProjection || null, protectedRows: protectedRows || [],
      safeReward,
      measures: measures.flatMap((part) => part || []) };
  }

  async function readReward(sb, fid) {
    const response=await sb.rpc('vitaup_read_reward',{fid},{get:true});
    return missing(response.error)?null:result(response);
  }

  async function readProjection(sb, fid) {
    const response = await sb.rpc('vitaup_legacy_profile', { fid }, { get: true });
    return missing(response.error) ? null : result(response);
  }

  function chunks(items) {
    const parts = [];
    for (let i = 0; i < items.length; i += 40) parts.push(items.slice(i, i + 40));
    return parts;
  }

  return { readOnlyFetch, authOptions, snapshot, pairingCode, childRequest, childSnapshot, mergeDay, mergePlan };
})();

if (typeof module !== 'undefined') module.exports = VitaUpData;
