/* global state, esc, render, save, runSync, su, tab, setTab, parent, cur, dayKey, MEALS, ZdsSync, qrcode */
const demoRoles = { rodzic: 'Rodzic', 'dorosły': 'Dorosły', dziecko: 'Dziecko' };
const demoShared = { plan: {}, recipes: [], pantry: [], shop: { checked: {} }, chat: [], wants: {} };
const demoProtected = { measurements: {}, docInfo: {}, reward: null, mealTimes: null, mealTimesReset: 0 };
const demo = { ready: false, pending: false, session: null, base: null, page: 'login',
  mode: '', message: '', error: false, code: '', invite: null, adding: false, backupUndo: null };
const demoClone = (x) => JSON.parse(JSON.stringify(x));
const demoEqual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const demoEntries = (list) => Object.fromEntries((list || []).map((x) => [x.id, x]));

function demoEmpty() {
  const p = { id: 'guest', name: '', role: 'dorosły', kcal: 0 };
  return { ...demoClone(demoShared), days: {}, synced: {}, current: p.id, profiles: [p], fam: null, theme: 'system' };
}

async function demoRequest(action, data = {}) {
  const r = await fetch('/api/demo', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, action, actor: demo.session?.accountId }),
  });
  const reply = await r.json();
  if (!r.ok) {
    if (r.status === 401 && action !== 'session') demoReset();
    throw Object.assign(new Error(reply.error || tr('Nie udało się połączyć z demo.')), { status: r.status });
  }
  return reply;
}

function demoReset() {
  clearTimeout(syncTimer);
  if (typeof chatEl !== 'undefined' && chatEl) chatEl.querySelector('[data-c=close]')?.click();
  document.querySelectorAll('.sheetbg, .askbg').forEach((el) => el.remove());
  document.body.classList.remove('noscroll');
  state = demoEmpty(); parent = false; su.session = false; su.busy = false; su.err = false; su.msg = ''; su.last = 0;
  demo.session = null; demo.base = null; demo.invite = null; demo.adding = false; demo.backupUndo = null;
  demo.page = 'login'; demo.mode = ''; demo.message = '';
  measureEdit = null; measureMessage = ''; scanDraft = null; scanProposal = null; docMsg = '';
  BK.preview = null; BK.list = undefined; BK.msg = ''; BK.err = false;
  ku.rid = null; ku.cook = null; ku.reqFor = null; ku.timer = null;
  if (typeof rep !== 'undefined') { rep.file = null; rep.msg = ''; }
  tab = 'dzis'; setTab = 'ust'; journalDate = null; addOpen = null; editOpen = null;
}

function demoApply(snapshot, renderedChanges = null) {
  const old = state.current;
  const own = demo.session.memberId;
  state.fam = demo.session.family;
  state.meId = own;
  state.profiles = snapshot.profiles.map((p) => ({ ...p, remoteId: p.id }));
  state.current = parent && state.profiles.some((p) => p.id === old) ? old : own;
  state.days = demoClone(snapshot.days);
  for (const [k, def] of Object.entries(demoShared)) state[k] = demoClone(snapshot.shared[k] ?? def);
  for (const [k, def] of Object.entries(demoProtected)) state[k] = demoClone(snapshot.settings[k] ?? def);
  if (renderedChanges) {
    Object.assign(state.days, renderedChanges.days);
    Object.assign(state, renderedChanges.settings);
    for (const [k, v] of Object.entries(renderedChanges.shared)) {
      if (k === 'chat') state.chat = Object.values({ ...demoEntries(state.chat), ...v });
      else if (k === 'wants') state.wants = { ...state.wants, ...v };
      else state[k] = v;
    }
  }
  demo.base = snapshot;
}

function demoChanges(base, current) {
  const days = {}, shared = {}, settings = {};
  for (const [k, v] of Object.entries(current.days)) {
    if (v.u && !demoEqual(base.days[k], v)) days[k] = v;
  }
  for (const [k, def] of Object.entries(demoShared)) {
    if (current.fam.role === 'dziecko' && !['chat', 'wants'].includes(k)) continue;
    const remote = base.shared[k] ?? def;
    const local = current[k] ?? def;
    if (k === 'chat' || k === 'wants') {
      const before = k === 'chat' ? demoEntries(remote) : remote;
      const after = k === 'chat' ? demoEntries(local) : local;
      const diff = Object.fromEntries(Object.entries(after).filter(([id, v]) => !demoEqual(before[id], v)));
      if (Object.keys(diff).length) shared[k] = diff;
    } else if (!demoEqual(remote, local)) shared[k] = local;
  }
  if (current.fam.role === 'rodzic') {
    for (const [k, def] of Object.entries(demoProtected)) {
      if (!demoEqual(base.settings[k] ?? def, current[k] ?? def)) settings[k] = current[k] ?? def;
    }
  }
  return { days, shared, settings };
}

function demoRebase(base, remote, changes) {
  for (const k of Object.keys(changes.days)) {
    if ((remote.days[k]?.u || 0) > (changes.days[k].u || 0)) delete changes.days[k];
  }
  for (const k of ['plan', 'wants']) {
    if (changes.shared[k]) changes.shared[k] = ZdsSync.mergeMap(changes.shared[k], k === 'wants' ? {} : base.shared[k], remote.shared[k], k === 'plan');
    if (k === 'wants' && changes.shared[k]) {
      for (const id of Object.keys(changes.shared[k])) {
        if (demoEqual(changes.shared[k][id], remote.shared[k]?.[id])) delete changes.shared[k][id];
      }
    }
  }
  for (const k of ['measurements', 'docInfo']) {
    if (!changes.settings[k]) continue;
    const entries = { ...remote.settings[k] };
    for (const [id, entry] of Object.entries(changes.settings[k])) {
      if (!demoEqual(entry, base.settings[k]?.[id]) &&
          (entry.u || entry.del || 0) >= (entries[id]?.u || entries[id]?.del || 0)) entries[id] = entry;
    }
    changes.settings[k] = entries;
  }
  return changes;
}

function demoSync(silent) {
  if (!demo.syncing) demo.syncing = demoSyncNow(silent).finally(() => { demo.syncing = null; });
  return demo.syncing;
}

async function demoSyncNow(silent) {
  if (su.busy || demo.pending || !demo.base || !demo.session?.family) return;
  su.busy = true;
  const account = demo.session.accountId;
  const initial = demo.base;
  const sent = demoClone(state);
  try {
    let base = initial;
    let changes = demoChanges(base, sent);
    for (let i = 0; i < 4; i++) {
      const response = await demoRequest('sync', { rev: base.rev, ...changes });
      if (demo.session?.accountId !== account) return;
      if (response.conflict) { changes = demoRebase(base, response, changes); base = response; continue; }
      const meanwhile = demoChanges({ ...initial, days: sent.days, shared: sent, settings: sent }, state);
      demoApply(response, meanwhile);
      if (Object.values(meanwhile).some((o) => Object.keys(o).length)) save();
      su.err = false; su.last = Date.now(); su.msg = silent ? '' : tr('Zsynchronizowano dane demonstracyjne.');
      return;
    }
    throw new Error(tr('Dane się zmieniają. Spróbuj ponownie.'));
  } catch (e) {
    su.err = true; su.msg = e.message || tr('Błąd połączenia.');
  } finally {
    su.busy = false;
    const active = document.activeElement;
    if (!(silent && active?.closest('#view') && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName))) render();
  }
}

async function demoLoadSession(session) {
  demo.session = session;
  su.session = true;
  if (!session.family) return;
  parent = session.family.role === 'rodzic';
  const snapshot = await demoRequest('read');
  demoApply(snapshot);
  if (parent) openKidPreview();
}

async function demoInit() {
  const query = new URLSearchParams(location.hash.slice(1));
  if (query.has('dolacz')) {
    demo.code = (query.get('dolacz') || '').slice(0, 40);
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (demo.initStarted) {
    try { await demoLoadSession(await demoRequest('session')); demo.message = ''; }
    catch (e) { demo.message = e.message; demo.error = true; }
    return render();
  }
  demo.initStarted = true;
  try { await demoLoadSession(await demoRequest('session')); }
  catch (e) { if (e.status !== 401) { demo.message = e.message; demo.error = true; } }
  finally { demo.ready = true; render(); }
  setInterval(() => {
    if (!document.hidden && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) demoSync(true);
  }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) demoSync(true); });
}

function demoWelcome() {
  const heading = demo.session ? (demo.mode === 'join' || demo.code ? tr('Dołącz do rodziny') : tr('Jak chcesz korzystać?'))
    : demo.page === 'register' ? tr('Utwórz konto testowe') : tr('Zaloguj się do demo');
  const brand = iFragment('<header class="demo-brand"><img src="icons/icon-192.png" width="50" height="50" alt=""><strong>ZdrowieDietaSport</strong>' + languageSwitch() + '</header>');
  const message = demo.message ? `<p class="note${demo.error ? ' warn' : ''}" role="status">${esc(tr(demo.message))}</p>` : '';
  let body = iFragment('<p role="status">Sprawdzam sesję…</p>');
  const disabled = demo.pending ? ' disabled' : '';
  if (demo.ready && !demo.session) {
    const register = demo.page === 'register';
    body = iHtml`${demo.code ? iFragment('<p class="note">Masz zaproszenie. Zaloguj się lub utwórz konto testowe, aby dołączyć.</p>') : ''}
      <form class="demo-form" data-demo-form="${register ? 'register' : 'login'}"><label class="field">Login testowy
        <input type="text" name="login" required minlength="3" maxlength="40" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="np. tester-123"></label>
      <label class="field">Hasło<input name="password" type="password" required minlength="10" maxlength="128" autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      <button type="submit"${disabled}>${register ? tr('Utwórz konto') : tr('Zaloguj się')}</button></form>
      <button type="button" class="ghost" data-action="demo-${register ? 'login' : 'register'}"${disabled}>${register ? tr('Mam już konto') : tr('Utwórz konto testowe')}</button>`;
  } else if (demo.ready && demo.session) {
    if (demo.session.family) body = iFragment('<p class="note">Nie udało się pobrać przestrzeni.</p><button type="button" data-action="demo-reload">Spróbuj ponownie</button>');
    else if (demo.mode === 'join' || demo.code) body = iHtml`<form class="demo-form" data-demo-form="join"><label class="field">Kod zaproszenia
      <input type="text" name="code" required maxlength="24" autocapitalize="characters" spellcheck="false" value="${esc(demo.code)}"></label><button type="submit"${disabled}>Dołącz do rodziny</button></form>
      <button type="button" class="ghost" data-action="demo-back"${disabled}>Wróć do wyboru</button>`;
    else if (demo.mode) body = iHtml`<form class="demo-form" data-demo-form="create"><label class="field">Jak mamy się do Ciebie zwracać?
      <input type="text" name="name" required maxlength="80" autocomplete="off"></label>
      ${demo.mode === 'family' ? iFragment('<label class="field">Nazwa rodziny<input type="text" name="familyName" required maxlength="80" autocomplete="off"></label>') : ''}
      <button type="submit"${disabled}>${demo.mode === 'family' ? tr('Utwórz rodzinę') : tr('Zacznij korzystać')}</button></form>
      <button type="button" class="ghost" data-action="demo-back"${disabled}>Wróć do wyboru</button>`;
    else body = iHtml`<div class="demo-options">
      <button type="button" data-action="demo-mode" data-mode="solo"><strong>Tylko ja</strong><small>Własny dziennik i plan posiłków</small></button>
      <button type="button" data-action="demo-mode" data-mode="family"><strong>Moja rodzina</strong><small>Profile, zaproszenia i wspólny plan</small></button>
      </div><button type="button" class="ghost" data-action="demo-join-code">Mam kod zaproszenia</button>`;
    body += iFragment('<button type="button" class="ghost" data-action="demo-out">Wyloguj się</button>');
  }
  return iHtml`<div class="demo-welcome">${brand}<section class="demo-intro"><p class="demo-label">Wersja demonstracyjna</p>
    <h1>${heading}</h1><p>Używaj wyłącznie wymyślonych nazw, haseł i danych testowych.</p></section>
    <section class="card demo-panel">${message}${body}</section></div>`;
}

function demoSettings() {
  const family = demo.session.family;
  const owner = family.role === 'rodzic';
  const groups = [['light', tr('Jasny')], ['green', tr('Zielony')], ['blue', tr('Błękitny')], ['ocean', tr('Morski')], ['laur', tr('Leśny')], ['warm', tr('Ciepły')], ['gray', tr('Szary')], ['dark', tr('Ciemny')], ['system', tr('Systemowy')]];
  let h = iHtml`<header class="demo-settings-head"><p class="demo-label">Wersja demonstracyjna</p><h1>Ustawienia i profile</h1>
    <p>${esc(family.mode === 'solo' ? tr('Tylko ja') : family.name)} · ${tr(demoRoles[family.role])}</p></header>`;
  if (owner) {
    h += iHtml`<button type="button" class="parentsw ${parent ? 'on' : ''}" role="switch" aria-checked="${parent}" data-action="parent-toggle">
      <span class="ps-txt"><strong>Tryb rodzica</strong><span>${parent ? tr('Dostęp do ustawień rodziny i pomiarów') : tr('Włącz panel rodzica')}</span></span>
      <span class="ps-track" aria-hidden="true"><span class="ps-knob"></span></span></button>` + parentPanels();
    if (parent && setTab === 'pomiary') return h + viewMeasurements();
    if (parent && setTab === 'lekarz') return h + viewDoctor();
  }
  h += iHtml`<section class="card"><h2>Wygląd</h2><div class="chips">
    ${groups.map(([v, n]) => `<button class="chip" type="button" data-action="theme" data-v="${v}" aria-pressed="${state.theme === v}">${tr(n)}</button>`).join('')}</div></section>`;
  if (owner && parent) {
    const list = state.profiles;
    h += `<section class="card demo-team"><h2>${family.mode === 'family' ? tr('Osoby w rodzinie') : tr('Mój profil')}</h2>
      ${family.mode === 'family' ? iFragment('<button data-action="demo-add" type="button">+ Dodaj osobę</button>') : ''}
      ${demo.adding ? demoPersonForm() : ''}
      <div class="demo-members">${list.map((p) => iHtml`<details${demo.invite?.id === p.id ? ' open' : ''}><summary>
        <span class="demo-avatar">${esc(p.name.slice(0, 1).toUpperCase())}</span><span><strong>${esc(p.name)}</strong>
        <small>${tr(demoRoles[p.role])}${p.id === state.meId ? tr(' · Ty') : p.linked ? tr(' · Konto połączone') : ''}</small></span></summary>
        <button type="button" class="ghost" data-action="pick-profile" data-id="${p.id}">Otwórz profil</button>
        ${demoPersonForm(p)}
        ${!p.linked && family.mode === 'family' ? iHtml`<button type="button" class="ghost" data-action="demo-invite" data-id="${p.id}">Zaproś kodem lub QR</button>
          <button type="button" class="ghost" data-action="demo-archive" data-id="${p.id}">Ukryj profil</button>` : ''}
        ${demo.invite?.id === p.id ? demoInviteHtml() : ''}</details>`).join('')}</div></section>`;
    h += rewardCard() + mealTimesCard() + statsCard() + backupCard();
  } else if (!isKid()) {
    h += statsCard();
  }
  h += iHtml`<section class="card demo-account"><h2>Konto testowe</h2>
    ${demo.message || su.msg ? `<p class="note${demo.error || su.err ? ' warn' : ''}" role="status">${esc(tr(demo.message || su.msg))}</p>` : ''}
    <div class="chips"><button type="button" class="ghost" data-action="demo-sync">Synchronizuj</button>
    <button type="button" class="ghost" data-action="demo-out">Wyloguj się</button></div></section>`;
  return h;
}

function demoPersonForm(p) {
  const label = p ? tr('Zapisz profil') : tr('Dodaj osobę');
  return iHtml`<form class="demo-form" data-demo-form="member" data-id="${p?.id || ''}">
    <div class="grid"><label class="field">Imię<input type="text" name="name" required maxlength="80" value="${esc(p?.name || '')}"></label>
      <label class="field">Powitanie<input type="text" name="nick" maxlength="80" value="${esc(p?.nick || '')}"></label>
      <label class="field">Rola<select name="role"${p?.linked ? ' disabled' : ''}>${Object.entries(demoRoles).map(([v, n]) =>
        `<option value="${v}"${(p?.role || 'dorosły') === v ? ' selected' : ''}>${tr(n)}</option>`).join('')}</select></label>
      <label class="field">Cel (kcal)<input type="number" name="kcal" min="0" max="20000" value="${p?.kcal || 0}"></label>
      ${p ? iHtml`<label class="field">Waga do szacowania spalonych kcal<input type="number" name="kg" min="0" max="300" step="0.5" value="${p.kg || ''}"></label>` : ''}</div>
    <button type="submit"${demo.pending ? ' disabled' : ''}>${label}</button>
    ${p ? '' : iFragment('<button type="button" class="ghost" data-action="demo-cancel-add">Anuluj</button>')}</form>`;
}

function demoInviteHtml() {
  const code = demo.invite.code.match(/.{4}/g).join('-');
  return iHtml`<div class="demo-invite"><img src="${demo.invite.image}" width="176" height="176" alt="Kod QR dołączenia do rodziny">
    <strong>${code}</strong><p class="small">Kod jednorazowy. Ważny przez 24 godziny.</p>
    <div class="chips"><button type="button" class="ghost" data-action="demo-copy">Kopiuj kod</button>
    <button type="button" class="ghost" data-action="demo-link">Kopiuj link</button></div>
    <p class="small" role="status">${esc(tr(demo.invite.status || ''))}</p></div>`;
}

async function demoAction(a, t) {
  if (demo.pending) return;
  if (a === 'demo-login' || a === 'demo-register') { demo.page = a.slice(5); demo.message = ''; return render(); }
  if (a === 'demo-mode') { demo.mode = t.dataset.mode; demo.message = ''; return render(); }
  if (a === 'demo-join-code') { demo.mode = 'join'; demo.message = ''; return render(); }
  if (a === 'demo-back') { demo.mode = ''; demo.code = ''; demo.message = ''; return render(); }
  if (a === 'demo-sync') return demoSync(false);
  if (a === 'demo-reload') return demoInit();
  if (a === 'demo-out') {
    await demoSync(true);
    demo.pending = true;
    try { await demoRequest('logout'); demoReset(); }
    catch (e) { demo.message = e.message; demo.error = true; }
    finally { demo.pending = false; render(); }
    return;
  }
  if (!parent || !demo.session?.family || su.busy) return;
  if (a === 'demo-add' || a === 'demo-cancel-add') { demo.adding = a === 'demo-add'; demo.message = ''; render(); if (demo.adding) document.querySelector('.demo-team form [name=name]')?.focus(); return; }
  if (a === 'demo-copy' || a === 'demo-link') {
    try {
      await navigator.clipboard.writeText(a === 'demo-copy' ? demo.invite.code : demo.invite.url);
      demo.invite.status = tr('Skopiowano.');
    } catch (e) { demo.invite.status = tr('Nie udało się skopiować. Możesz przepisać kod.'); }
    return render();
  }
  demo.pending = true;
  try {
    const id = t.dataset.id;
    if (a === 'demo-invite') {
      const invite = await demoRequest('invite', { id });
      const url = new URL(location.pathname, location.origin);
      url.hash = 'dolacz=' + invite.code;
      const qr = qrcode(0, 'M');
      qr.addData(url.href); qr.make();
      demo.invite = { id, ...invite, url: url.href, image: qr.createDataURL(5, 20) };
    } else if (a === 'demo-archive') {
      if (await askConfirm({ title: tr('Ukryć profil?'), text: tr('Dziennik pozostanie w magazynie demo.'), yes: tr('Ukryj') })) {
        const previous = demo.base;
        const remote = await demoRequest('archive', { id });
        const changes = demoChanges(previous, state);
        for (const key of Object.keys(changes.days)) if (key.split('|')[1] === id) delete changes.days[key];
        demoApply(remote, demoRebase(previous, remote, changes));
      }
    }
    demo.message = ''; demo.error = false;
  } catch (e) { demo.message = e.message; demo.error = true; }
  finally {
    demo.pending = false; render();
    if (a === 'demo-invite' && demo.invite) document.querySelector('.demo-invite')?.scrollIntoView({ block: 'center' });
  }
}

async function demoSubmit(form) {
  if (demo.pending || su.busy) return;
  const action = form.dataset.demoForm;
  const data = Object.fromEntries(new FormData(form));
  demo.pending = true;
  const btn = form.querySelector('[type=submit]');
  if (btn) btn.disabled = true;
  try {
    if (action === 'member' && parent) {
      const id = form.dataset.id;
      const p = state.profiles.find((p) => p.id === id);
      if (p?.linked) data.role = p.role;
      const previous = demo.base;
      const response = await demoRequest(action, { id, profile: data });
      demoApply(response, demoRebase(previous, response, demoChanges(previous, state)));
      demo.adding = false; demo.message = tr('Zapisano profil.');
    } else {
      const info = await demoRequest(action, { ...data, mode: demo.mode });
      await demoLoadSession(info);
      if (action === 'join') demo.code = '';
      demo.message = '';
    }
    demo.error = false;
  } catch (e) {
    demo.message = e.message || tr('Nie udało się połączyć.');
    demo.error = true;
    if (action === 'join') demo.code = data.code;
  } finally { demo.pending = false; render(); }
}
