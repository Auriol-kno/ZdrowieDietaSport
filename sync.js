'use strict';
// Synchronizacja z Supabase. Bez wypełnionego config.js aplikacja działa tylko lokalnie.
// Zasada: dane lokalne są źródłem na urządzeniu, serwer scala zmiany (nowszy wpis dnia wygrywa).

const ZdsSync = (() => {
  const cfg = (typeof window !== 'undefined' && window.ZDS_CONFIG) || {};
  const LIB = cfg.VITAUP ? 'vendor/supabase-umd.js' : 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
  let sb = null, vitaUpAuth, childStorage, authBase = null, authGen = 0, authLive = null;
  const childStorageKey = 'vitaup.child-device';

  const normName = (s) => String(s).trim().toLowerCase();
  const enabled = () => cfg.DEMO || Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  const unwrap = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), error.code ? { code: error.code } : {}); return data; };
  // Dane dnia, które się synchronizują. Napoje dołączamy tylko gdy są, żeby stare wpisy wyglądały jak dawniej.
  const core = (d) => {
    const o = { meals: (d && d.meals) || {}, water: (d && d.water) || 0 };
    if (d && Array.isArray(d.drinks) && d.drinks.length) o.drinks = d.drinks;
    if (d && Array.isArray(d.activities) && d.activities.length) o.activities = d.activities;
    return o;
  };
  const sameDay = (a, b) => JSON.stringify(core(a)) === JSON.stringify(core(b));

  // ---------- czysta logika scalania (testowalna bez sieci) ----------

  // Łączy profile lokalne z członkami rodziny z serwera. Serwer wygrywa w imieniu, roli i celu kcal.
  function mergeMembers(local, remote, mkId) {
    const byId = new Map(remote.map((m) => [m.id, m]));
    const linked = new Set();
    const profiles = [];
    const unlinked = [];
    const fromRemote = (p, m) => ({ ...p, remoteId: m.id, name: m.name, role: m.role, kcal: m.kcal_goal, userId: m.user_id });
    for (const p of local) {
      const m = p.remoteId && byId.get(p.remoteId);
      if (m) { linked.add(m.id); profiles.push(fromRemote(p, m)); }
      else if (!p.remoteId) unlinked.push(p);
      // profil z remoteId, którego nie ma już na serwerze, został tam usunięty: pomijamy
    }
    const toInsert = [];
    for (const p of unlinked) {
      const m = remote.find((r) => !linked.has(r.id) && normName(r.name) === normName(p.name));
      if (m) { linked.add(m.id); profiles.push(fromRemote(p, m)); }
      else { profiles.push(p); toInsert.push(p); }
    }
    for (const m of remote) {
      if (!linked.has(m.id)) profiles.push(fromRemote({ id: mkId() }, m));
    }
    return { profiles, toInsert };
  }

  // Dni lokalne zmienione od ostatniej synchronizacji, do wysłania.
  function dayRowsToPush(days, synced, profiles) {
    const out = [];
    for (const key of Object.keys(days)) {
      const [day, pid] = key.split('|');
      const p = profiles.find((x) => x.id === pid);
      const d = days[key];
      if (!p || !p.remoteId || !d.u || d.u <= (synced[key] || 0)) continue;
      out.push({ key, u: d.u, row: { member_id: p.remoteId, day, data: core(d) } });
    }
    return out;
  }

  // Nakłada dni z serwera. Nowszy wygrywa; identyczne dane nie zmieniają niczego. Zwraca liczbę zmian.
  function applyRemoteDays(days, synced, rows, profiles) {
    let changed = 0;
    for (const r of rows) {
      const p = profiles.find((x) => x.remoteId === r.member_id);
      if (!p) continue;
      const key = r.day + '|' + p.id;
      const ts = Date.parse(r.updated_at) || 0;
      const remote = core(r.data);
      const local = days[key];
      if (local && sameDay(local, remote)) { synced[key] = Math.max(synced[key] || 0, local.u || 0); continue; }
      if (!local || ts > (local.u || 0)) {
        days[key] = { ...remote, u: ts };
        synced[key] = ts;
        changed++;
      }
    }
    return changed;
  }

  // ---------- Supabase ----------

  function loadLib() {
    return new Promise((resolve, reject) => {
      if (typeof window !== 'undefined' && window.supabase) return resolve();
      const s = document.createElement('script');
      s.src = LIB; s.onload = resolve; s.onerror = () => reject(new Error('Nie udało się pobrać biblioteki Supabase (brak sieci?)'));
      document.head.appendChild(s);
    });
  }

  async function init() {
    if (!enabled()) return false;
    if (!sb) {
      await loadLib();
      if (cfg.VITAUP) vitaUpAuth = authClientOptions();
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: cfg.VITAUP ? vitaUpAuth
          : { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        ...(cfg.VITAUP ? { global: { fetch: VitaUpData.readOnlyFetch(cfg.SUPABASE_URL, fetch, cfg.VITAUP_FAMILY_WRITE === true) } } : {}),
      });
    }
    return true;
  }

  // Każdy nowy klient ma własny numer w kluczu, a w pęku kluczy zostaje jeden wpis. Porzucony klient (np. czekający
  // na odświeżenie tokenu przy słabym internecie) nie blokuje następnego i nie nadpisuje sesji innego konta.
  function authClientOptions() {
    const remember = rememberSession();
    if (!authBase || authBase.remember !== remember) authBase = { remember, options: VitaUpData.authOptions(window.Capacitor, remember) };
    const { storage, storageKey } = authBase.options, live = authLive = { on: true }, name = (key) => key.replace(/#\d+/, '');
    authGen += 1;
    return { ...authBase.options, storageKey: `${storageKey}#${authGen}`, storage: {
      getItem: (key) => storage.getItem(name(key)),
      setItem: (key, value) => (live.on ? storage.setItem(name(key), value) : undefined),
      removeItem: (key) => (live.on ? storage.removeItem(name(key)) : undefined),
    } };
  }
  function restartAuth() {
    if (!cfg.VITAUP || !sb) return;
    try { sb.auth.stopAutoRefresh(); } catch (_) { /* nieistotne */ }
    sb = null;
  }
  // Logowanie na inne konto: odkłada zapamiętaną sesję. Zwrócona funkcja przywraca ją, jeśli nowe logowanie się nie uda.
  async function otherAccount() {
    if (!cfg.VITAUP || !authBase) return async () => {};
    const { storage, storageKey } = authBase.options, old = await storage.getItem(storageKey);
    if (authLive) authLive.on = false;
    restartAuth();
    await storage.removeItem(storageKey);
    return async () => { if (old && !await storage.getItem(storageKey)) { await storage.setItem(storageKey, old); restartAuth(); } };
  }

  // Czy serwer kont w ogóle odpowiada z tej sieci. Każda odpowiedź HTTP wystarczy, nic nie wysyłamy o użytkowniku.
  async function reachable(ms = 8000) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
    try { await fetch(cfg.SUPABASE_URL + '/auth/v1/health', { headers: { apikey: cfg.SUPABASE_ANON_KEY }, signal: stop.signal, cache: 'no-store' }); return true; }
    catch (_) { return false; }
    finally { clearTimeout(timer); }
  }

  async function session() { return unwrap(await sb.auth.getSession()).session; }

  // „Nie wylogowuj mnie”: domyślnie włączone. Wybór zapada przed utworzeniem klienta.
  const REMEMBER = 'vitaup.remember';
  function rememberSession() {
    try { return localStorage.getItem(REMEMBER) !== '0'; } catch (_) { return true; }
  }
  function setRememberSession(on) {
    try { localStorage.setItem(REMEMBER, on ? '1' : '0'); } catch (_) { /* brak pamięci */ }
  }
  // iOS wstrzymuje czasomierze w tle, więc po powrocie trzeba wznowić odświeżanie tokenu ręcznie.
  function resumeAuth(active) {
    if (!sb?.auth?.startAutoRefresh) return;
    try { active === false ? sb.auth.stopAutoRefresh() : sb.auth.startAutoRefresh(); } catch (_) { /* nieistotne */ }
  }
  async function signIn(email) {
    unwrap(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }));
  }
  async function verifyCode(email, token) {
    unwrap(await sb.auth.verifyOtp({ email, token, type: 'email' }));
  }
  async function signUpPw(email, password) {
    const request = { email, password };
    // Link potwierdzający VitaUp korzysta z konfiguracji Auth, także po wysłaniu z Capacitor.
    // VitaUp: link z e-maila prowadzi na stronę „adres potwierdzony” (musi być na liście Redirect URLs w Supabase;
    // bez tego Supabase użyje Site URL, czyli dotychczasowej strony ZDS).
    request.options = { emailRedirectTo: cfg.VITAUP ? (cfg.VITAUP_CONFIRM_URL || 'https://auriol-kno.github.io/ZdrowieDietaSport/vitaup-potwierdzono.html') : location.origin + location.pathname };
    const r = unwrap(await sb.auth.signUp(request));
    // Dla istniejącego, potwierdzonego adresu Supabase zwraca sukces bez tożsamości i nie wysyła e-maila.
    if (cfg.VITAUP && r?.user && !r.session && Array.isArray(r.user.identities) && !r.user.identities.length) throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
    return Boolean(r && r.session);
  }
  // Odzyskanie hasła i potwierdzenie konta kodem z e-maila. Bez linków, więc działa też, gdy poczta jest na innym urządzeniu.
  const mailBack = () => (cfg.VITAUP ? cfg.VITAUP_CONFIRM_URL || 'https://auriol-kno.github.io/ZdrowieDietaSport/vitaup-potwierdzono.html' : location.origin + location.pathname);
  async function sendReset(email) { unwrap(await sb.auth.resetPasswordForEmail(email, { redirectTo: mailBack() })); }
  async function resendConfirm(email) { unwrap(await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: mailBack() } })); }
  async function confirmCode(email, token, type) { unwrap(await sb.auth.verifyOtp({ email, token, type })); }
  async function setPassword(password) { unwrap(await sb.auth.updateUser({ password })); }
  async function accountEmail() { return (await session())?.user?.email || ''; }
  async function signInPw(email, password) {
    unwrap(await sb.auth.signInWithPassword({ email, password }));
  }
  async function signOut() {
    if (!sb) return;
    if (!cfg.VITAUP) { await sb.auth.signOut(); return; }
    try { unwrap(await sb.auth.signOut({ scope: 'local' })); }
    finally {
      sb.auth.stopAutoRefresh();
      sb = null;
      await vitaUpAuth.storage.removeItem(vitaUpAuth.storageKey);
      await vitaUpAuth.storage.removeItem(vitaUpAuth.storageKey + '-user');
      await vitaUpAuth.storage.removeItem(vitaUpAuth.storageKey + '-code-verifier');
    }
  }

  async function myMembership() {
    const s = await session();
    if (!s) return null;
    const rows = unwrap(await sb.from('members').select('id, family_id, role, name, families(name)').eq('user_id', s.user.id).limit(1));
    return rows[0] || null;
  }

  const createFamily = async (familyName, myName) => unwrap(await sb.rpc('create_family', { family_name: familyName, my_name: myName }));
  const familyPreview = async (code) => unwrap(await sb.rpc('family_preview', { code }));
  const joinFamily = async (code, myName, claimId) => unwrap(await sb.rpc('join_family', { code, my_name: myName, claim_member_id: claimId || null }));
  const inviteCode = async (fid) => unwrap(await sb.rpc('get_invite_code', { fid }));
  const newInviteCode = async (fid) => unwrap(await sb.rpc('regenerate_invite', { fid }));

  async function pushMember(fid, p) {
    const row = { family_id: fid, name: p.name, role: p.role, kcal_goal: p.kcal || 0 };
    if (p.remoteId) unwrap(await sb.from('members').update({ name: row.name, role: row.role, kcal_goal: row.kcal_goal }).eq('id', p.remoteId));
    else return unwrap(await sb.from('members').insert(row).select('id').single()).id;
    return p.remoteId;
  }
  async function removeMember(remoteId) { unwrap(await sb.from('members').delete().eq('id', remoteId)); }

  const MEAS_FIELDS = {
    height: 'height_cm', weight: 'weight_kg', fat: 'fat_pct', fatMass: 'fat_kg',
    ffm: 'ffm_kg', muscle: 'muscle_kg', tbw: 'tbw_kg', tbwPct: 'tbw_pct', bmi: 'bmi',
    imp: 'impedance', clothes: 'clothes_kg', source: 'source', device: 'device', docId: 'doc_id', note: 'note',
  };

  function measList(ids) {
    return sb.from('measurements').select('*').in('member_id', ids).then(unwrap);
  }

  async function measUpsert(profile, m) {
    const row = { member_id: profile.remoteId, client_id: m.id, day: m.day,
      deleted: Boolean(m.del), updated_at: new Date(m.u).toISOString() };
    for (const [k, column] of Object.entries(MEAS_FIELDS)) row[column] = m[k] ?? (k === 'source' ? 'dom' : null);
    if (m.id.startsWith('row-')) {
      delete row.client_id;
      unwrap(await sb.from('measurements').update(row).eq('id', m.id.slice(4)).eq('member_id', profile.remoteId));
    } else {
      unwrap(await sb.from('measurements').upsert(row, { onConflict: 'member_id,client_id' }));
    }
  }

  function measDelete(profile, m) { return measUpsert(profile, { ...m, del: true }); }

  function mergeMeasurements(st, rows) {
    st.measurements ||= {};
    const remoteTimes = new Map();
    for (const row of rows) {
      const profile = st.profiles.find((p) => p.remoteId === row.member_id);
      if (!profile) continue;
      const id = row.client_id || 'row-' + row.id;
      const u = Date.parse(row.updated_at || row.created_at) || 0;
      remoteTimes.set(id, u);
      if (st.measurements[id] && st.measurements[id].u >= u) continue;
      const m = { id, profile: profile.id, day: row.day, u };
      if (row.deleted) m.del = true;
      else for (const [k, col] of Object.entries(MEAS_FIELDS)) if (row[col] != null) m[k] = row[col];
      st.measurements[id] = m;
    }
    return Object.values(st.measurements).filter((m) => m.u > (remoteTimes.get(m.id) || 0));
  }

  async function syncMeasurements(st, ids) {
    if (!ids.length) return;
    let rows;
    try { rows = await measList(ids); }
    catch (e) { if (/schema cache|does not exist/i.test(e.message)) return; throw e; }
    // Starszy schemat zwraca rekordy bez kolumny updated_at.
    if (rows.length && !('updated_at' in rows[0])) {
      const legacy = rows.map(row => {
        let detail;
        try { detail = JSON.parse(row.note); } catch { return row; }
        if (detail?.format !== 'vitaup.measure.1') return row;
        return {...row, height_cm:detail.height_cm, source:detail.source, device:detail.device, note:detail.note};
      });
      mergeMeasurements(st, legacy);
      return;
    }
    const pending = mergeMeasurements(st, rows);
    for (const m of pending) {
      const profile = st.profiles.find((p) => p.id === m.profile && p.remoteId);
      if (!profile) continue;
      try { await (m.del ? measDelete : measUpsert)(profile, m); }
      catch (e) { if (/schema cache|does not exist/i.test(e.message)) return; throw e; }
    }
  }

  // Pełna synchronizacja. `app` to { state, mkId } z aplikacji; zwraca podsumowanie.
  async function syncAll(fid, myRole, app) {
    const st = app.state;
    if (myRole !== 'rodzic') {
      delete st.docInfo; delete st.measurements; delete st.parentBase;
      if (st.famBase?.prof) st.famBase.prof = sharedProf(st.famBase.prof);
      for (const p of st.profiles) delete p.kg;
    }
    st.synced = st.synced || {};
    const remote = unwrap(await sb.from('members').select('id, user_id, name, role, kcal_goal').eq('family_id', fid));
    const { profiles, toInsert } = mergeMembers(st.profiles, remote, app.mkId);
    st.profiles = profiles;
    if (myRole === 'rodzic') {
      for (const p of toInsert) {
        const target = st.profiles.find((x) => x.id === p.id);
        target.remoteId = await pushMember(fid, target);
      }
    }
    if (!st.profiles.some((p) => p.id === st.current)) st.current = st.profiles[0].id;

    const ids = st.profiles.filter((p) => p.remoteId).map((p) => p.remoteId);
    let pulled = 0, pushed = 0;
    if (ids.length) {
      const rows = unwrap(await sb.from('day_logs').select('member_id, day, data, updated_at').in('member_id', ids));
      pulled = applyRemoteDays(st.days, st.synced, rows, st.profiles);
      const up = dayRowsToPush(st.days, st.synced, st.profiles);
      for (const item of up) {
        unwrap(await sb.from('day_logs').upsert(item.row, { onConflict: 'member_id,day' }));
        st.synced[item.key] = item.u;
        pushed++;
      }
    }
    const fam = await syncFamily(fid, st, myRole);
    if (myRole === 'rodzic') await syncMeasurements(st, ids);
    return { pulled, pushed, members: st.profiles.length, famMissing: fam.missing, famPushed: fam.pushed };
  }

  // ---------- wspólne dane rodziny: plan, własne przepisy, zakupy, spiżarnia, ustawienia profili ----------
  // Scalanie trójstronne na poziomie pozycji: lokalnie / ostatnio zsynchronizowane (base) / serwer.
  const J = (v) => JSON.stringify(v === undefined ? null : v);
  function mergeMap(local, base, remote, union) {
    const out = {}, keys = new Set([...Object.keys(local || {}), ...Object.keys(remote || {}), ...Object.keys(base || {})]);
    for (const k of keys) {
      const l = (local || {})[k], b = (base || {})[k], r = (remote || {})[k];
      let v;
      if (J(l) === J(r)) v = l;
      else if (J(l) === J(b)) v = r;          // zmiana tylko na serwerze
      else if (J(r) === J(b)) v = l;          // zmiana tylko lokalnie
      else if (union && Array.isArray(l) && Array.isArray(r)) {
        const seen = new Set(); v = [];
        for (const x of [...r, ...l]) { const s = J(x); if (!seen.has(s)) { seen.add(s); v.push(x); } }
      } else v = l;                            // konflikt: wygrywa ten telefon
      if (v !== undefined && v !== null) out[k] = v;
    }
    return out;
  }
  // Mapowanie stanu aplikacji na klucze w tabeli family_data.
  function famLocal(st) {
    const rec = {}; for (const r of st.recipes || []) rec[r.id] = r;
    const prof = {}; for (const p of st.profiles || []) if (p.remoteId) prof[p.remoteId] = { nick: p.nick || '', kg: Number(p.kg) || 0 };
    if (st.reward) prof._reward = st.reward;
    prof._times = st.mealTimes || { reset: st.mealTimesReset || 0 };   // godziny posiłków (rodzic)
    for (const m of (st.chat || []).slice(-200)) if (m && m.id) prof['_m_' + m.id] = m;   // czat rodzinny
    for (const [id, e] of Object.entries(st.docInfo || {})) if (e) prof['_doc_' + id] = e;   // info od lekarza
    for (const [id, w] of Object.entries(st.wants || {})) if (w) prof['_w_' + id] = w;   // prośby o danie
    return { plan: st.plan || {}, recipes: rec, pantry: { list: st.pantry || [] }, shop: { checked: (st.shop && st.shop.checked) || {} }, prof };
  }
  function famApply(st, key, v) {
    if (key === 'plan') st.plan = v;
    else if (key === 'recipes') st.recipes = Object.values(v);
    else if (key === 'pantry') st.pantry = (v.list) || [];
    else if (key === 'shop') st.shop = Object.assign(st.shop || {}, { checked: v.checked || {} });
    else if (key === 'prof') {
      for (const p of st.profiles || []) if (p.remoteId && v[p.remoteId]) { p.nick = v[p.remoteId].nick || p.nick; if (v[p.remoteId].kg) p.kg = v[p.remoteId].kg; }
      if (v._reward) st.reward = v._reward;
      if (v._times && v._times.sniadanie) st.mealTimes = v._times; else if (v._times) delete st.mealTimes;
      st.chat = Object.keys(v).filter((k) => k.startsWith('_m_')).map((k) => v[k]).sort((a, b) => a.t - b.t);
      st.docInfo = {}; for (const k of Object.keys(v)) if (k.startsWith('_doc_') && v[k]) st.docInfo[k.slice(5)] = v[k];
      st.wants = {}; for (const k of Object.keys(v)) if (k.startsWith('_w_') && v[k]) st.wants[k.slice(3)] = v[k];
    }
  }
  const FAM_KEYS = ['plan', 'recipes', 'pantry', 'shop', 'prof'];
  function mergeFamily(st, remoteRows, protectedProf = false) {
    st.famBase = st.famBase || {};
    const local = famLocal(st), remote = {}, toPush = [];
    if (protectedProf) {
      local.prof = sharedProf(local.prof);
      if (st.famBase.prof) st.famBase.prof = sharedProf(st.famBase.prof);
    }
    for (const r of remoteRows || []) remote[r.key] = r.data || {};
    for (const key of FAM_KEYS) {
      const whole = key === 'pantry' || key === 'shop';
      const L = whole ? { _: local[key] } : local[key], B = whole ? { _: (st.famBase[key] || {})._ } : st.famBase[key] || {};
      const R0 = remote[key], R = whole ? (R0 ? { _: R0 } : {}) : R0 || {};
      let m = mergeMap(L, B, R, key === 'plan');
      if (key === 'plan') for (const k of Object.keys(m)) if (!m[k].length) delete m[k];
      const val = whole ? m._ || local[key] : m;
      famApply(st, key, protectedProf && key === 'prof' ? { ...val, ...parentLocal(st) } : val);
      if (J(val) !== J(R0)) toPush.push({ key, data: val });
      st.famBase[key] = whole ? { _: val } : JSON.parse(J(val));
    }
    return toPush;
  }
  function sharedProf(prof) {
    return Object.fromEntries(Object.entries(prof || {}).filter(([k]) =>
      k.startsWith('_m_') || k.startsWith('_w_') || /^[0-9a-f-]{36}$/i.test(k)
    ).map(([k, v]) => [k, k.startsWith('_') ? v : { nick: v?.nick || '' }]));
  }

  function parentLocal(st) {
    const data = {};
    if (st.reward) data._reward = st.reward;
    if (st.mealTimes || st.mealTimesReset) data._times = st.mealTimes || { reset: st.mealTimesReset };
    for (const [id, e] of Object.entries(st.docInfo || {})) if (e) data['_doc_' + id] = e;
    for (const p of st.profiles || []) if (p.remoteId && p.kg != null) data['_kg_' + p.remoteId] = Number(p.kg) || 0;
    return data;
  }

  function parentApply(st, data, role) {
    if (data._reward) st.reward = data._reward;
    if (data._times?.sniadanie) st.mealTimes = data._times;
    else if (data._times) { delete st.mealTimes; st.mealTimesReset = data._times.reset; }
    if (role !== 'rodzic') return;
    st.docInfo = {};
    for (const [k, v] of Object.entries(data)) if (k.startsWith('_doc_') && v) st.docInfo[k.slice(5)] = v;
    for (const p of st.profiles || []) if (p.remoteId && data['_kg_' + p.remoteId] != null) p.kg = data['_kg_' + p.remoteId];
  }

  function parentRemoteLegacy(rows) {
    const legacy = rows.find((r) => r.key === 'prof')?.data || {};
    const data = {};
    for (const [key, value] of Object.entries(legacy)) {
      if (key === '_reward' || key === '_times' || key.startsWith('_doc_')) data[key] = value;
      else if (value?.kg != null && /^[0-9a-f-]{36}$/i.test(key)) data['_kg_' + key] = value.kg;
    }
    return data;
  }

  async function syncFamily(fid, st, role) {
    let rows;
    try { rows = unwrap(await sb.from('family_data').select('key, data, updated_at').eq('family_id', fid)); }
    catch (e) {
      if (/family_data|schema cache|does not exist/i.test(e.message || '')) return { missing: true, pushed: 0 };
      throw e;
    }
    let secure = true, protectedRows = [], profiles = [];
    try {
      protectedRows = unwrap(await sb.from('parent_data').select('key,data').eq('family_id', fid));
      profiles = unwrap(await sb.from('family_profiles').select('data').eq('family_id', fid));
    } catch (e) {
      if (!/parent_data|family_profiles|schema cache|does not exist/i.test(e.message)) throw e;
      secure = false;
    }
    const legacy = rows.find((r) => r.key === 'prof')?.data || {};
    const remoteParent = { ...(role === 'rodzic' && secure ? parentRemoteLegacy(rows) : {}),
      ...Object.fromEntries(protectedRows.map((r) => [r.key, r.data])) };
    if (secure || role !== 'rodzic') {
      rows = rows.filter((r) => r.key !== 'prof');
      rows.push({ key: 'prof', data: profiles[0]?.data || sharedProf(legacy) });
    }
    const up = mergeFamily(st, rows, secure || role !== 'rodzic');
    for (const u of up) {
      if (secure && u.key === 'prof') {
        unwrap(await sb.from('family_profiles').upsert({ family_id: fid, data: u.data }, { onConflict: 'family_id' }));
      } else if (role === 'rodzic' || u.key !== 'prof') {
        unwrap(await sb.from('family_data').upsert({ family_id: fid, key: u.key, data: u.data }, { onConflict: 'family_id,key' }));
      } else {
        unwrap(await sb.from('family_data').upsert({ family_id: fid, key: u.key, data: { ...legacy, ...u.data } }, { onConflict: 'family_id,key' }));
      }
    }
    if (secure) {
      let parentData = remoteParent;
      if (role === 'rodzic') {
        parentData = mergeMap(parentLocal(st), st.parentBase || {}, remoteParent);
        const existing = Object.fromEntries(protectedRows.map((r) => [r.key, r.data]));
        const changes = Object.entries(parentData).filter(([key, data]) => J(existing[key]) !== J(data));
        if (changes.length) unwrap(await sb.from('parent_data').upsert(
          changes.map(([key, data]) => ({ family_id: fid, key, data })), { onConflict: 'family_id,key' }));
        st.parentBase = JSON.parse(J(parentData));
      }
      parentApply(st, parentData, role);
    } else if (role !== 'rodzic') {
      parentApply(st, { _reward: legacy._reward, _times: legacy._times }, role);
    }
    return { missing: false, pushed: up.length, pulled: rows.length };
  }

  async function vitaUpRead(parentPanel = false) {
    return vitaUpState(await VitaUpData.snapshot(sb, parentPanel), parentPanel);
  }

  async function vitaUpWriteDay(member, iso, expected, data) {
    if (!cfg.VITAUP || !sb || !await session()) throw new Error('Zaloguj się do rodziny ZDS.');
    const response = await sb.rpc('vitaup_write_day', {
      p_member: member, p_day: iso, p_expected: expected || null, p_data: data,
    });
    if (response.error) throw response.error;
    return response.data;
  }

  async function vitaUpWriteFamily(kind, family, expected, data) {
    if (!cfg.VITAUP || !sb || !await session() || !['plan','reward','recipes'].includes(kind)) throw new Error('Zaloguj się do rodziny ZDS.');
    const payload = kind === 'plan' ? { p_family:family, p_expected:expected||null, p_plan:data }
      : kind === 'recipes' ? { p_family:family, p_expected:expected||null, p_recipes:data }
      : { p_family:family, p_expected:expected||null, p_reward:data };
    const response = await sb.rpc('vitaup_write_'+kind,payload);
    if(response.error) throw response.error;
    return response.data;
  }

  function vitaUpState({ membership, members, days, familyData, shared, protectedRows, measures, safeReward }, parentPanel) {
    const parent = parentPanel && membership.role === 'rodzic';
    const st = {
      profiles: members.map((p) => ({ id: p.id, remoteId: p.id, name: p.name, role: p.role, kcal: p.kcal_goal || 0 })),
      meId: membership.id, current: membership.id, days: {}, synced: {}, plan: {}, recipes: [], pantry: [], shop: { checked: {} },
      dayVersions: Object.fromEntries(days.map(r=>[r.day+'|'+r.member_id,r.updated_at])),
      fam: { id: membership.family_id, name: membership.families?.name, role: membership.role, mode: 'family' },
      familyVersions: Object.fromEntries(familyData.filter(r=>['plan','prof','recipes'].includes(r.key)).map(r=>[r.key,r.updated_at])),
      familyBase: Object.fromEntries(familyData.filter(r=>['plan','recipes'].includes(r.key)).map(r=>[r.key,r.data])),
    };
    for (const row of familyData) if (FAM_KEYS.includes(row.key) && row.key !== 'prof') famApply(st, row.key, row.data || {});
    const legacy = parent ? familyData.find((r) => r.key === 'prof')?.data || {} : {};
    famApply(st, 'prof', { ...legacy, ...sharedProf(shared) });
    const settings = { ...(parent ? parentRemoteLegacy(familyData) : {}),
      ...Object.fromEntries(protectedRows.map((r) => [r.key, r.data])) };
    if (!parent && shared) {
      if (!settings._times && shared._times) settings._times = shared._times;
      if (!settings._reward && shared._reward) settings._reward = shared._reward;
    }
    parentApply(st, settings, parent ? 'rodzic' : 'dziecko');
    if(!parent&&safeReward)st.reward=safeReward;
    applyRemoteDays(st.days, st.synced, days, st.profiles);
    if (parent) mergeMeasurements(st, measures);
    return st;
  }

  function vitaUpChildStorage() {
    return childStorage ||= VitaUpData.authOptions(window.Capacitor).storage;
  }

  async function vitaUpChildSession() {
    return vitaUpChildStorage().getItem(childStorageKey);
  }

  async function vitaUpConnectChild(code) {
    const reply = await VitaUpData.childRequest(cfg, 'vitaup_connect_child', { p_code: code });
    if (!/^[0-9a-f]{64}$/.test(reply?.device_key || '')) throw new Error('Nie udało się połączyć telefonu. Spróbuj ponownie.');
    await vitaUpChildStorage().setItem(childStorageKey, reply.device_key);
    return reply.device_key;
  }

  async function vitaUpReadChild(key) {
    return vitaUpState(await VitaUpData.childSnapshot(cfg, key), false);
  }

  async function vitaUpWriteChildDay(key, iso, expected, data) {
    return VitaUpData.childRequest(cfg,'vitaup_write_child_day',
      {p_key:key,p_day:iso,p_expected:expected||null,p_data:data});
  }
  async function vitaUpWriteChildPlan(key, expected, data) {
    return VitaUpData.childRequest(cfg,'vitaup_write_child_plan',
      {p_key:key,p_expected:expected||null,p_plan:data});
  }

  async function vitaUpForgetChild(revoke = false) {
    const key = await vitaUpChildSession();
    try { if (key && revoke) await VitaUpData.childRequest(cfg, 'vitaup_disconnect_child', { p_key: key }); }
    finally { await vitaUpChildStorage().removeItem(childStorageKey); }
  }

  async function vitaUpParentPairing(action, memberId) {
    const { data, error } = await sb.rpc(action, { p_member_id: memberId });
    if (error?.code === 'PGRST202') throw Object.assign(new Error('Parowanie trzeba włączyć w bazie VitaUp.'), { code: 'VITAUP_PAIR_DISABLED' });
    if (error) throw new Error(error.message);
    return data;
  }

  // ---------- kopie zapasowe w bazie ----------
  const missingTable = (e) => /family_backups|schema cache|does not exist/i.test((e && e.message) || '');
  async function backupList(fid) {
    if (cfg.DEMO) return demoRequest('backups');
    try { return unwrap(await sb.from('family_backups').select('id, created_at, label, device, size_bytes').eq('family_id', fid).order('created_at', { ascending: false }).limit(30)); }
    catch (e) { if (missingTable(e)) return null; throw e; }
  }
  async function backupSave(fid, data, label, device) {
    if (cfg.DEMO) return demoRequest('backup-save', { data, label, device });
    const json = JSON.stringify(data);
    return unwrap(await sb.from('family_backups').insert({ family_id: fid, data, label, device, size_bytes: json.length }).select('id, created_at').single());
  }
  async function backupGet(id) { if (cfg.DEMO) return demoRequest('backup-get', { id }); return unwrap(await sb.from('family_backups').select('data, created_at').eq('id', id).single()); }
  // Usunięcie konta i danych na żądanie użytkownika (App Store 5.1.1(v)). Wymaga funkcji
  // public.vitaup_delete_account w bazie: supabase/vitaup/usuwanie-konta.sql.
  async function deleteAccount() {
    if (cfg.DEMO) throw Object.assign(new Error('Tryb demo nie ma konta do usunięcia.'), { code: 'DEMO' });
    const summary = unwrap(await sb.rpc('vitaup_delete_account'));
    try { await sb.auth.signOut({ scope: 'local' }); } catch (_) { /* konto już nie istnieje */ }
    return summary;
  }

  async function backupDelete(id) { if (cfg.DEMO) return demoRequest('backup-archive', { id }); unwrap(await sb.from('family_backups').delete().eq('id', id)); }

  return {
    enabled, init, reachable, sendReset, resendConfirm, confirmCode, setPassword, accountEmail, restartAuth, otherAccount, backupList, backupSave, backupGet, backupDelete, session, signIn, verifyCode, signUpPw, signInPw, signOut, myMembership, createFamily, familyPreview, joinFamily,
    inviteCode, newInviteCode, pushMember, removeMember, syncAll, deleteAccount,
    rememberSession, setRememberSession, resumeAuth,
    vitaUpRead, vitaUpWriteDay, vitaUpWriteFamily, vitaUpWriteChildDay, vitaUpWriteChildPlan,
    vitaUpChildSession, vitaUpConnectChild, vitaUpReadChild, vitaUpForgetChild, vitaUpParentPairing,
    measList, measUpsert, measDelete, mergeMeasurements,
    mergeMembers, dayRowsToPush, applyRemoteDays, mergeMap, mergeFamily,
    _setClient: (c) => { sb = c; }, // tylko do testów
  };
})();

if (typeof module !== 'undefined') module.exports = ZdsSync;
