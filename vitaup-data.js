'use strict';

const VitaUpData = (() => {
  const pageSize = 250;
  const roles = ['rodzic', 'dorosły', 'dziecko'];

  function fail(code, message) {
    return Object.assign(new Error(message), { code });
  }

  function result({ data, error }) { if (error) throw error; return data; }

  // Wydanie rodzinne może utworzyć konto Auth, uwierzytelnić użytkownika i wykonać odczyt.
  // Wszystkie wywołania PostgREST przechodzą przez ten sam filtr.
  function readOnlyFetch(url, request) {
    const origin = new URL(url).origin;
    return (input, init) => {
      const target = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      const method = (init?.method || input.method || 'GET').toUpperCase();
      const tables = /^\/rest\/v1\/(members|day_logs|family_data|family_profiles|parent_data|measurements|family_backups)$/;
      const auth = {
        '/auth/v1/token': 'POST',
        '/auth/v1/signup': 'POST',
        '/auth/v1/user': 'GET',
        '/auth/v1/logout': 'POST',
      };
      const projection = '/rest/v1/rpc/vitaup_legacy_profile';
      const allowed = (method === 'GET' && (tables.test(target.pathname) || target.pathname === projection))
        || auth[target.pathname] === method;
      if (target.origin !== origin || !allowed) throw fail('READ_ONLY', 'Ten tryb VitaUp umożliwia wyłącznie odczyt danych.');
      return request(input, { ...init, redirect: 'error' });
    };
  }

  function authOptions(capacitor) {
    const memory = new Map();
    const keychain = capacitor?.isNativePlatform?.() && capacitor.Plugins?.VitaUpKeychain;
    const storage = keychain ? {
      async getItem(key) { return (await keychain.get({ key })).value ?? null; },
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
    if (!user?.id) throw fail('NO_SESSION', 'Zaloguj się do swojego konta ZDS.');
    const memberships = result(await sb.from('members').select('id,family_id,role,name,families(name)')
      .eq('user_id', user.id).limit(2));
    if (memberships.length !== 1) {
      throw memberships.length ? fail('MULTIPLE', 'To konto ma kilka profili. Skontaktuj się z administratorem rodziny.')
        : fail('NO_PROFILE', 'To konto nie jest połączone z profilem ZDS.');
    }
    const membership = memberships[0];
    const role = membership.role, family = membership.family_id;
    if (!roles.includes(role) || !family) throw fail('NO_PROFILE', 'To konto nie jest połączone z profilem ZDS.');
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
      const q = sb.from('family_data').select('key,data').eq('family_id', family);
      return privateParent ? q : q.neq('key', 'prof');
    };
    const [journalPages, familyData, sharedProfiles, protectedRows, measures, legacyProjection] = await Promise.all([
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
    ]);
    return { membership, members, days: journalPages.flat(), familyData: familyData || [],
      shared: sharedProfiles?.[0]?.data || legacyProjection || null, protectedRows: protectedRows || [],
      measures: measures.flatMap((part) => part || []) };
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

  return { readOnlyFetch, authOptions, snapshot };
})();

if (typeof module !== 'undefined') module.exports = VitaUpData;
