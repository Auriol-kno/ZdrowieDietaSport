'use strict';

const { randomBytes, randomUUID, createHash, scryptSync, timingSafeEqual } = require('node:crypto');
const { transaction } = require('../server/demo-store');

const DAY = 864e5;
const SESSION = 14 * DAY;
const codePattern = /^[A-F0-9]{16}$/;
const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const roles = ['rodzic', 'dorosły', 'dziecko'];
const parentKeys = ['measurements', 'docInfo', 'reward', 'mealTimes', 'mealTimesReset'];
const sharedKeys = ['plan', 'recipes', 'pantry', 'shop', 'chat', 'wants'];
const hash = (s) => createHash('sha256').update(s).digest('hex');
const cookieName = (secure) => secure ? '__Host-zds_demo' : 'zds_demo';
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const valid = (v, pattern) => typeof v === 'string' && pattern.test(v);
const object = (v) => v && typeof v === 'object' && !Array.isArray(v);
const cleanText = (v, max = 80) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const result = (data, write = false, token) => ({ data, write, token });
const mapKeys = (obj, keys) => Object.fromEntries(keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]));

function allowAttempt(store, id, now) {
  for (const [k, v] of Object.entries(store.limits)) if (v.until <= now) delete store.limits[k];
  const bucket = store.limits[id] ||= { n: 0, until: now + 15 * 60_000 };
  if (++bucket.n > 25) return false;
  return true;
}

function credentials(store, body, register) {
  const login = cleanText(body.login, 41).toLowerCase();
  const pass = typeof body.password === 'string' ? body.password : '';
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(login) || pass.length < 10 || pass.length > 128) {
    return { error: 'Użyj loginu testowego (3–40 znaków) i hasła od 10 do 128 znaków.' };
  }
  const key = hash(login);
  const old = store.accounts[key];
  const salt = old?.salt || randomBytes(16).toString('hex');
  const digest = scryptSync(pass, salt, 64);
  if (!register) {
    if (!old || !timingSafeEqual(digest, Buffer.from(old.digest, 'hex'))) return { error: 'Nieprawidłowy login lub hasło.' };
    return { account: old };
  }
  if (old) return { error: 'Ten login testowy jest już zajęty.' };
  const account = { id: randomUUID(), salt, digest: digest.toString('hex'), familyId: null, memberId: null };
  store.accounts[key] = account;
  return { account };
}

function accountSummary(account, family) {
  const member = family?.members[account.memberId];
  return { accountId: account.id, memberId: account.memberId,
    family: member && !member.archived ? { id: account.familyId, name: family.name, mode: family.mode, role: member.role } : null };
}

function visibleFamily(family, member) {
  const isParent = member.role === 'rodzic';
  const profiles = Object.values(family.members).filter((p) => !p.archived).map((p) => ({
    ...mapKeys(p, ['id', 'name', 'nick', 'role', 'kcal']),
    linked: Boolean(p.accountId),
    ...(isParent ? mapKeys(p, ['kg']) : {}),
  }));
  const days = Object.fromEntries(Object.entries(family.days)
    .filter(([key]) => isParent || key.split('|')[1] === member.id));
  const shared = { ...family.shared };
  if (member.role === 'dziecko') delete shared.plan;
  return { rev: family.rev, profiles: isParent ? profiles : profiles.filter((p) => p.id === member.id),
    people: profiles.map((p) => mapKeys(p, ['id', 'name', 'nick', 'role'])), days, shared,
    settings: isParent ? family.settings : mapKeys(family.settings, ['reward', 'mealTimes', 'mealTimesReset']) };
}

function applyChanges(family, member, body) {
  if (body.rev !== family.rev) return { conflict: true, ...visibleFamily(family, member) };
  const parent = member.role === 'rodzic';
  let changed = false;
  for (const [key, val] of Object.entries(object(body.days) ? body.days : {})) {
    const [day, id, extra] = key.split('|');
    const target = family.members[id];
    if (extra != null || !valid(id, uuidPattern) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !target || target.archived || (!parent && id !== member.id)) {
      fail(403, 'Brak dostępu do tego dziennika.');
    }
    if (!object(val)) fail(400, 'Nieprawidłowy dziennik.');
    family.days[key] = val; changed = true;
  }
  for (const [key, val] of Object.entries(object(body.shared) ? body.shared : {})) {
    if (!sharedKeys.includes(key) || (member.role === 'dziecko' && !['chat', 'wants'].includes(key))) {
      fail(403, 'Brak uprawnień do zmiany tych danych.');
    }
    if (key === 'chat' || key === 'wants') {
      if (!object(val)) fail(400, 'Nieprawidłowa wiadomość.');
      const current = key === 'chat'
        ? Object.fromEntries((family.shared.chat || []).map((m) => [m.id, m]))
        : (family.shared.wants ||= {});
      for (const [id, entry] of Object.entries(val)) {
        const previous = current[id];
        if (!object(entry) || entry.id !== id || !/^[a-zA-Z0-9-]{1,80}$/.test(id)) fail(400, 'Nieprawidłowa wiadomość.');
        if (key === 'chat') {
          if (previous && previous.author !== member.id) fail(403, 'Możesz zmieniać tylko własne wiadomości.');
          const { text, ...rest } = entry;
          current[id] = { ...rest, ...(entry.del ? {} : { text: cleanText(text, 500) }), from: member.id,
            author: member.id, name: member.nick || member.name, role: member.role };
        } else {
          if (!previous && (member.role !== 'dziecko' || entry.kid !== member.id || entry.status !== 'new')) fail(403, 'Prośbę tworzy dziecko.');
          if (previous && !parent && previous.kid !== member.id) fail(403, 'Brak dostępu do tej prośby.');
          if (previous && !parent) {
            if (entry.del && previous.status !== 'new') fail(403, 'Możesz wycofać tylko prośbę bez odpowiedzi.');
            current[id] = entry.del ? { id, kid: member.id, del: Date.now() } : { ...previous, seen: Date.now() };
          } else current[id] = { ...entry, kid: previous?.kid || member.id };
        }
      }
      if (key === 'chat') family.shared.chat = Object.values(current).sort((a, b) => a.t - b.t).slice(-200);
    } else {
      if ((['recipes', 'pantry'].includes(key) && !Array.isArray(val)) ||
          (['plan', 'shop'].includes(key) && !object(val))) fail(400, 'Nieprawidłowy format danych wspólnych.');
      family.shared[key] = val;
    }
    changed = true;
  }
  for (const [key, val] of Object.entries(object(body.settings) ? body.settings : {})) {
    if (!parent || !parentKeys.includes(key)) fail(403, 'Te dane może zapisać tylko rodzic.');
    family.settings[key] = val; changed = true;
  }
  if (changed) family.rev++;
  return { changed, ...visibleFamily(family, member) };
}

async function handle(store, body, oldToken, ip) {
  const now = Date.now();
  const action = body.action;
  if (['login', 'register', 'join'].includes(action) && !allowAttempt(store, hash(ip), now)) {
    return result({ error: 'Za dużo prób. Spróbuj za 15 minut.', status: 429 }, true);
  }
  if (action === 'login' || action === 'register') {
    const auth = credentials(store, body, action === 'register');
    if (!auth.account) return result({ error: auth.error, status: 400 }, true);
    for (const [key, s] of Object.entries(store.sessions)) if (s.expires <= now) delete store.sessions[key];
    if (oldToken) delete store.sessions[hash(oldToken)];
    const token = randomBytes(32).toString('base64url');
    const key = Object.keys(store.accounts).find((k) => store.accounts[k] === auth.account);
    store.sessions[hash(token)] = { key, expires: now + SESSION };
    return result(accountSummary(auth.account, store.households[auth.account.familyId]), true, token);
  }
  const sessionKey = oldToken && hash(oldToken);
  const session = sessionKey && store.sessions[sessionKey];
  const account = session && session.expires > now && store.accounts[session.key];
  if (action === 'logout') {
    if (account && body.actor !== account.id) fail(401, 'Konto na tym urządzeniu się zmieniło.');
    if (session) delete store.sessions[sessionKey];
    return result({}, Boolean(session), '');
  }
  if (!account) fail(401, 'Zaloguj się, aby kontynuować.');
  if (action !== 'session' && body.actor !== account.id) fail(401, 'Konto na tym urządzeniu się zmieniło.');
  let family = store.households[account.familyId];
  const member = family?.members[account.memberId];
  if (action === 'session') return result(accountSummary(account, family));
  if (action === 'create' || action === 'join') {
    if (account.familyId) fail(409, 'To konto ma już przypisaną przestrzeń.');
    if (action === 'join') {
      const code = cleanText(body.code, 32).replace(/[\s-]/g, '').toUpperCase();
      const invite = codePattern.test(code) ? store.invites[hash(code)] : null;
      family = invite && store.households[invite.familyId];
      const target = family?.members[invite?.memberId];
      if (!invite || invite.used || invite.expires <= now || !target || target.archived || target.accountId) {
        return result({ error: 'Kod jest nieprawidłowy, wykorzystany lub wygasł.', status: 400 }, true);
      }
      target.accountId = account.id;
      account.familyId = invite.familyId; account.memberId = target.id;
      invite.used = now; family.rev++;
    } else {
      const name = cleanText(body.name), mode = body.mode;
      const familyName = mode === 'solo' ? 'Tylko ja' : cleanText(body.familyName);
      if (!name || !familyName || !['solo', 'family'].includes(mode)) fail(400, 'Uzupełnij nazwę i wybierz tryb.');
      const id = randomUUID(), memberId = randomUUID();
      family = store.households[id] = { name: familyName, mode, rev: 1, members: {}, days: {}, shared: {}, settings: {}, backups: {} };
      family.members[memberId] = { id: memberId, accountId: account.id, role: 'rodzic', name, kcal: 0 };
      account.familyId = id; account.memberId = memberId;
    }
    return result(accountSummary(account, family), true);
  }
  if (!member || member.archived || member.accountId !== account.id) fail(403, 'Brak dostępu do przestrzeni.');
  if (action === 'read') return result(visibleFamily(family, member));
  if (action === 'sync') {
    const data = applyChanges(family, member, body);
    return result(data, Boolean(data.changed));
  }
  if (member.role !== 'rodzic') fail(403, 'Ta czynność jest dostępna tylko rodzicowi.');
  if (action === 'member' || action === 'archive' || action === 'invite') {
    const id = valid(body.id, uuidPattern) ? body.id : null;
    const target = id && family.members[id];
    if (id && (!target || target.archived)) fail(404, 'Profil jest niedostępny.');
    if (action === 'archive') {
      if (!target || target.role === 'rodzic' || target.accountId) fail(400, 'Możesz ukryć profil bez połączonego konta.');
      target.archived = true;
    } else if (action === 'member') {
      const p = object(body.profile) ? body.profile : {};
      const name = cleanText(p.name), role = p.role;
      if (!name || !roles.includes(role) || (!id && family.mode !== 'family')) fail(400, 'Wpisz imię i wybierz rolę.');
      if ((target && target.role !== role && target.accountId) || (target && target.accountId === account.id && role !== 'rodzic')) {
        fail(400, 'Rola połączonego konta jest zablokowana.');
      }
      const person = target || { id: randomUUID(), accountId: null };
      Object.assign(person, { name, nick: cleanText(p.nick), role,
        kcal: Math.min(20_000, Math.max(0, Number(p.kcal) || 0)), kg: Math.min(300, Math.max(0, Number(p.kg) || 0)) });
      family.members[person.id] = person;
    } else {
      if (family.mode !== 'family' || !target || target.accountId) fail(400, 'Wybierz osobę bez połączonego konta.');
      for (const invite of Object.values(store.invites)) {
        if (invite.memberId === id && !invite.used) invite.used = now;
      }
      const code = randomBytes(8).toString('hex').toUpperCase();
      const expires = now + DAY;
      store.invites[hash(code)] = { familyId: account.familyId, memberId: id, expires };
      return result({ code, expires }, true);
    }
    family.rev++;
    return result(visibleFamily(family, member), true);
  }
  if (action === 'backups') return result(Object.values(family.backups)
    .filter((b) => !b.archived).map((b) => mapKeys(b, ['id', 'created_at', 'label', 'device', 'size_bytes'])).reverse().slice(0, 30));
  if (action === 'backup-save') {
    if (!object(body.data) || body.data.app !== 'ZdrowieDietaSport' || body.data.format !== 1) fail(400, 'Nieprawidłowa kopia.');
    const json = JSON.stringify(body.data);
    if (json.length > 2_500_000) fail(413, 'Kopia jest zbyt duża. Pobierz ją do pliku.');
    const id = randomUUID(), created_at = new Date(now).toISOString();
    family.backups[id] = { id, created_at, label: cleanText(body.label), device: cleanText(body.device), size_bytes: json.length, data: body.data };
    return result({ id, created_at }, true);
  }
  const backup = valid(body.id, uuidPattern) && family.backups[body.id];
  if ((action === 'backup-get' || action === 'backup-archive') && (!backup || backup.archived)) fail(404, 'Kopia jest niedostępna.');
  if (action === 'backup-get') return result(mapKeys(backup, ['data', 'created_at']));
  if (action === 'backup-archive') { backup.archived = true; return result({}, true); }
  fail(404, 'Nieznana czynność.');
}

module.exports = async function demo(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status, data) => { res.statusCode = status; res.end(JSON.stringify(data)); };
  if (req.method !== 'POST') return send(405, { error: 'Użyj POST.' });
  const origin = (process.env.VERCEL ? 'https://' : 'http://') + req.headers.host;
  const preview = !process.env.VERCEL && process.env.ZDS_DEMO_PUBLIC_ORIGIN;
  const trustedPreview = Boolean(preview && req.headers.origin === preview);
  const secure = Boolean(process.env.VERCEL || trustedPreview);
  if ((!trustedPreview && req.headers.origin !== origin) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    return send(403, { error: 'Otwórz demo w jego własnej karcie.' });
  }
  try {
    let body = req.body;
    if (body == null) {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 3_900_000) fail(413, 'Za dużo danych w jednym zapisie.');
      }
      body = JSON.parse(raw);
    }
    if (!object(body) || JSON.stringify(body).length > 3_900_000) fail(400, 'Nieprawidłowe żądanie.');
    const name = cookieName(secure);
    const old = (req.headers.cookie || '').split('; ').find((c) => c.startsWith(name + '='))?.slice(name.length + 1);
    const token = valid(old, /^[A-Za-z0-9_-]{43}$/) ? old : null;
    const ip = (process.env.VERCEL ? req.headers['x-real-ip'] : req.socket.remoteAddress) || 'unknown';
    const out = await transaction((store) => handle(store, body, token, ip));
    if (out.token !== undefined) res.setHeader('Set-Cookie',
      name + '=' + out.token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + (out.token ? SESSION / 1000 : 0) + (secure ? '; Secure' : ''));
    return send(out.data.status || 200, out.data);
  } catch (e) {
    if (e instanceof SyntaxError) return send(400, { error: 'Nieprawidłowe żądanie.' });
    if (e.status) return send(e.status, { error: e.message });
    console.error('ZDS demo storage failure:', e.name);
    return send(503, { error: 'Nie udało się połączyć z magazynem demonstracyjnym.' });
  }
};
