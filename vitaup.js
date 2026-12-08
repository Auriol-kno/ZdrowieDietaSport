/* global state, tr, esc, render, su, tab, setTab, parent, ZdsSync, iHtml */
const vitaup = { ready: false, connected: false, busy: false, message: '' };

const vitaupActions = new Set([
  'open-settings', 'pick-profile', 'parent-toggle', 'set-tab', 'theme', 'language',
  'hero-sync', 'vitaup-refresh', 'vitaup-logout', 'cal-peek', 'journal-today', 'photo-view',
  'chat-open', 'chk-top', 'measure-month', 'doc-propose', 'bk-download',
  'st-range', 'rep-prep', 'rep-send', 'stats-share',
  'k-back', 'k-open', 'k-kat', 'k-diet', 'k-port', 'k-cook', 'k-cook-exit', 'k-timer',
  'k-timer-stop', 'k-prev', 'k-next', 'k-day', 'k-mon', 'k-sub', 'k-wk', 'k-copy',
]);

function vitaupEmpty() {
  const placeholder = { id: 'guest', role: 'dorosły', name: '', kcal: 0 };
  return { profiles: [placeholder], current: placeholder.id, days: {}, synced: {}, plan: {},
    recipes: [], pantry: [], shop: { checked: {} }, fam: null, theme: 'system' };
}

function vitaupError(error) {
  const message = String(error?.message || '');
  if (/invalid login credentials/i.test(message)) return 'Nieprawidłowy e-mail lub hasło do ZDS.';
  if (/email not confirmed/i.test(message)) return 'Najpierw potwierdź adres e-mail konta ZDS.';
  if (['NO_SESSION', 'MULTIPLE', 'NO_PROFILE', 'SESSION_CHANGED', 'READ_ONLY'].includes(error?.code)) return message;
  return 'Nie udało się połączyć z bazą ZDS. Spróbuj ponownie.';
}

function vitaupWelcome() {
  const configured = ZdsSync.enabled();
  const status = vitaup.message ? iHtml`<p class="note warn" role="status">${esc(tr(vitaup.message))}</p>` : '';
  return iHtml`<div class="demo-welcome"><header class="demo-brand"><img class="vitaup-brand-logo" src="icons/icon-192.png" width="92" height="92" alt="VitaUp">
    ${languageSwitch()}</header>
    <section class="demo-intro"><h1>Zaloguj się do VitaUp</h1><p>Użyj istniejącego konta ZDS, aby otworzyć swój profil.</p></section>
    <section class="card demo-panel">${status}
      ${!vitaup.ready ? iHtml`<p role="status">Sprawdzam sesję…</p>`
        : !configured ? iHtml`<p role="status">Ta instalacja nie ma jeszcze konfiguracji połączenia z bazą rodziny.</p>`
          : iHtml`<form class="demo-form" id="vitaup-login">
              <label class="field">E-mail<input type="email" name="email" required autocomplete="username" autocapitalize="none"></label>
              <label class="field">Hasło<input type="password" name="password" required autocomplete="current-password"></label>
              <button type="submit"${vitaup.busy ? ' disabled' : ''}>Zaloguj się</button>
            </form>`}
    </section>
  </div>`;
}

function vitaupSettings() {
  const family = state.fam;
  const canView = family.role === 'rodzic';
  const themes = [['system','Systemowy'], ['light','Jasny'], ['dark','Ciemny'], ['green','Zielony'], ['blue','Błękitny'],
    ['ocean','Morski'], ['laur','Leśny'], ['warm','Ciepły'], ['gray','Szary']];
  const roles = { rodzic: 'Rodzic', 'dorosły': 'Dorosły', dziecko: 'Dziecko' };
  let h = iHtml`<header class="demo-settings-head"><h1>Ustawienia i profile</h1>
    <p>${esc(family.name || '')} · ${tr(roles[family.role])}</p></header>`;
  if (canView) {
    h += iHtml`<button type="button" class="parentsw ${parent ? 'on' : ''}" role="switch" aria-checked="${parent}" data-action="parent-toggle">
      <span class="ps-txt"><strong>Tryb rodzica</strong><span>Profile i dokumentacja rodziny</span></span>
      <span class="ps-track" aria-hidden="true"><span class="ps-knob"></span></span>
    </button>` + parentPanels();
    if (parent && setTab === 'pomiary') return h + viewMeasurements();
    if (parent && setTab === 'lekarz') return h + viewDoctor();
  }
  h += iHtml`<section class="card"><h2>Wygląd</h2><div class="chips">
    ${themes.map(([id, name]) => iHtml`<button type="button" class="chip" data-action="theme" data-v="${id}" aria-pressed="${state.theme === id}">${tr(name)}</button>`).join('')}
    </div></section>`;
  if (parent) {
    h += iHtml`<section class="card"><h2>Osoby w rodzinie</h2><div class="chips">
      ${state.profiles.map((p) => iHtml`<button type="button" class="chip" data-action="pick-profile" data-id="${p.id}" aria-pressed="${state.current === p.id}">${esc(p.name)}</button>`).join('')}
      </div></section>`;
    h += iHtml`<section class="card"><h2>Kopia zapasowa</h2><button type="button" class="ghost" data-action="bk-download">Pobierz kopię do pliku</button></section>`;
  }
  if (!isKid()) h += statsCard();
  return h + iHtml`<section class="card"><h2>Konto ZDS</h2>
    <p>Odczyt danych z istniejącej bazy. Zapisy wprowadź w ZDS.</p>
    ${vitaup.message ? iHtml`<p class="note warn" role="status">${esc(tr(vitaup.message))}</p>` : ''}
    <div class="chips"><button type="button" data-action="vitaup-refresh">Odśwież dane</button>
    <button type="button" class="ghost" data-action="vitaup-logout">Wyloguj się</button></div></section>`;
}

function vitaupLimit(view) {
  for (const control of view.querySelectorAll('[data-action]')) {
    if (!vitaupActions.has(control.dataset.action) || (control.dataset.action === 'bk-download' && !parent)) {
      control.hidden = true;
      control.dataset.vitaupHidden = '';
    }
  }
  for (const form of view.querySelectorAll('form')) {
    form.hidden = true;
    form.dataset.vitaupHidden = '';
  }
}

function vitaupClear() {
  if (typeof chatEl !== 'undefined' && chatEl) chatEl.querySelector('[data-c=close]')?.click();
  document.querySelectorAll('.sheetbg, .askbg, .photoview').forEach((el) => el.remove());
  document.body.classList.remove('noscroll');
  state = { ...vitaupEmpty(), theme: state.theme || 'system' };
  parent = false;
  vitaup.connected = false;
  su.session = false; su.last = 0; su.msg = ''; su.err = false;
  tab = 'dzis'; setTab = 'ust'; journalDate = null; addOpen = null; editOpen = null;
  scanDraft = null; scanProposal = null; measureEdit = null;
  rep.file = null; rep.msg = '';
  ku.rid = null; ku.cook = null; ku.timer = null; ku.q = '';
}

async function vitaupLoad() {
  const existing = vitaup.connected;
  const previous = state.current;
  const currentTheme = state.theme;
  const snapshot = await ZdsSync.vitaUpRead();
  state = { ...snapshot, theme: currentTheme };
  parent = state.fam.role === 'rodzic' && (existing ? parent : true);
  if (parent && existing && state.profiles.some((p) => p.id === previous)) state.current = previous;
  else if (parent && !existing) openKidPreview();
  vitaup.connected = true;
  su.session = true;
  su.last = Date.now();
}

async function vitaupInit() {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && vitaup.connected) vitaupAction('vitaup-refresh');
  });
  try {
    if (await ZdsSync.init() && await ZdsSync.session()) await vitaupLoad();
  } catch (e) { vitaup.message = vitaupError(e); }
  finally { vitaup.ready = true; render(); }
}

async function vitaupLogin(form) {
  if (vitaup.busy || !ZdsSync.enabled()) return;
  const data = new FormData(form);
  vitaup.busy = true;
  vitaup.message = '';
  form.querySelector('button').disabled = true;
  try {
    await ZdsSync.init();
    await ZdsSync.signInPw(String(data.get('email')).trim(), String(data.get('password')));
    await vitaupLoad();
  } catch (e) {
    vitaup.message = vitaupError(e);
    try { await ZdsSync.signOut(); } catch (_) { /* klient czyści swój magazyn sesji również przy błędzie */ }
  } finally { vitaup.busy = false; render(); }
}

async function vitaupAction(action) {
  if (vitaup.busy || !vitaup.connected) return;
  vitaup.busy = true;
  vitaup.message = '';
  try {
    if (action === 'vitaup-logout') {
      vitaupClear(); render();
      await ZdsSync.signOut();
    } else await vitaupLoad();
  } catch (e) {
    vitaupClear();
    vitaup.message = vitaupError(e);
    try { await ZdsSync.signOut(); } catch (_) { /* klient czyści swój magazyn sesji */ }
  } finally { vitaup.busy = false; render(); }
}
