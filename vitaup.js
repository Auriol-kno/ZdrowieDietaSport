/* global state, tr, esc, render, su, tab, setTab, parent, ZdsSync, iHtml */
const vitaup = { ready: false, connected: false, busy: false, message: '', notice: false, screen: 'login', email: '', demo: false, deviceKey: null };
const vitaupThemes = [['light','Jasny'], ['system','Systemowy'], ['dark','Ciemny'], ['green','Zielony'], ['blue','Błękitny'],
  ['ocean','Morski'], ['laur','Leśny'], ['warm','Ciepły'], ['gray','Szary']];
const vitaupThemeKey = 'vitaup.theme';

const vitaupActions = new Set([
  'open-settings', 'pick-profile', 'parent-toggle', 'set-tab', 'theme', 'language',
  'hero-sync', 'vitaup-refresh', 'vitaup-logout', 'cal-peek', 'journal-today', 'photo-view',
  'vitaup-issue-qr', 'vitaup-revoke-phones',
  'chat-open', 'chk-top', 'measure-month', 'doc-propose', 'bk-download',
  'st-range', 'rep-prep', 'rep-send', 'stats-share',
  'k-back', 'k-open', 'k-kat', 'k-diet', 'k-port', 'k-cook', 'k-cook-exit', 'k-timer',
  'k-timer-stop', 'k-prev', 'k-next', 'k-day', 'k-mon', 'k-sub', 'k-wk', 'k-copy',
]);

function vitaupEmpty() {
  const placeholder = { id: 'guest', role: 'dorosły', name: '', kcal: 0 };
  let theme = 'system';
  try {
    const saved = localStorage.getItem(vitaupThemeKey);
    if (vitaupThemes.some(([id]) => id === saved)) theme = saved;
  } catch (e) { /* wybór w bieżącej sesji */ }
  return { profiles: [placeholder], current: placeholder.id, days: {}, synced: {}, plan: {},
    recipes: [], pantry: [], shop: { checked: {} }, fam: null, theme };
}

function vitaupSaveTheme(theme) {
  if (!vitaupThemes.some(([id]) => id === theme)) return;
  try { localStorage.setItem(vitaupThemeKey, theme); } catch (e) { /* wybór w bieżącej sesji */ }
}

function vitaupChildView() {
  return state.fam?.role === 'dziecko' || (state.fam?.role === 'rodzic' && !parent && cur().role === 'dziecko');
}

function vitaupError(error) {
  const message = String(error?.message || '');
  if (/invalid login credentials/i.test(message)) return 'Nieprawidłowy e-mail lub hasło do ZDS.';
  if (/email not confirmed/i.test(message)) return 'Najpierw potwierdź adres e-mail konta ZDS.';
  if (error?.code === 'NO_PROFILE') return 'Połącz konto z profilem w ZDS, a potem zaloguj się w VitaUp. Możesz też wypróbować demo.';
  if (error?.code === 'signup_disabled') return 'Rejestracja jest teraz wyłączona w ZDS. Możesz zalogować się istniejącym kontem lub wybrać demo.';
  if (error?.code === 'weak_password') return 'Wybierz silniejsze hasło i spróbuj ponownie.';
  if (['VITAUP_PAIR_DISABLED', 'VITAUP_PAIR_INVALID', 'VITAUP_PAIR_FAILED', 'VITAUP_DEVICE_INVALID'].includes(error?.code)) return message;
  if (['NO_SESSION', 'MULTIPLE', 'SESSION_CHANGED', 'READ_ONLY'].includes(error?.code)) return message;
  return 'Nie udało się połączyć z bazą ZDS. Spróbuj ponownie.';
}

function vitaupWelcome() {
  const registering = vitaup.screen === 'register';
  const pairing = vitaup.screen === 'pair';
  const configured = ZdsSync.enabled();
  const heading = pairing ? 'Połącz telefon dziecka' : registering ? 'Utwórz konto w VitaUp' : 'Zaloguj się do VitaUp';
  const help = pairing ? 'Poproś rodzica o kod QR z panelu rodzica.' : registering ? 'Jeśli masz już konto ZDS, użyj go, aby zachować dostęp do profilu dziecka.' : 'Użyj konta ZDS, aby otworzyć dziennik dziecka lub swój profil.';
  const disabled = vitaup.busy || !vitaup.ready ? ' disabled' : '';
  const status = vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : '';
  return iHtml`<div class="demo-welcome vitaup-welcome"><header class="demo-brand"><img class="vitaup-brand-logo" src="icons/icon-192.png" width="84" height="84" alt="VitaUp">
    ${languageSwitch()}</header>
    <section class="demo-intro"><p class="vitaup-eyebrow">Dziennik dziecka</p><h1>${esc(tr(heading))}</h1><p>${esc(tr(help))}</p></section>
    ${pairing && configured ? vitaupPairingForm(status, disabled) : iHtml`<section class="card demo-panel">${status}
      ${!vitaup.ready ? iHtml`<p role="status">Sprawdzam sesję…</p>`
        : !configured ? iHtml`<p role="status">Ta instalacja nie ma jeszcze konfiguracji połączenia z bazą rodziny.</p>`
          : iHtml`<form class="demo-form" id="vitaup-login">
              <label class="field">E-mail<input type="email" name="email" value="${esc(vitaup.email)}" required autocomplete="username" autocapitalize="none"></label>
              <label class="field">Hasło<input type="password" name="password" required autocomplete="${registering ? 'new-password' : 'current-password'}"></label>
              <button type="submit"${disabled}>${esc(tr(registering ? 'Utwórz konto' : 'Zaloguj się'))}</button>
            </form>`}
      <button type="button" class="ghost vitaup-account-link" data-action="${registering ? 'vitaup-show-login' : 'vitaup-show-register'}"${disabled}>${esc(tr(registering ? 'Mam już konto ZDS' : 'Utwórz konto'))}</button>
    </section>`}
    ${!pairing && configured ? iHtml`<button type="button" class="ghost vitaup-pair-link" data-action="vitaup-show-pair"${disabled}>Połącz telefon dziecka</button>` : ''}
    <button type="button" class="vitaup-demo-button" data-action="vitaup-demo"${disabled}>
      <span><strong>Wypróbuj demo</strong><small>Przykładowy dziennik dziecka bez logowania</small></span><span aria-hidden="true">→</span>
    </button>
  </div>`;
}

function vitaupContext(activeTab) {
  const quickPanel = activeTab === 'dzis' && canParent() && !parent
    ? iHtml`<button type="button" class="ghost" data-action="parent-toggle">Panel rodzica</button>` : '';
  const readOnly = activeTab === 'dzis' && !vitaup.demo && !window.VitaUpLocal
    ? iHtml`<p class="note">Dziennik tylko do odczytu. <a href="https://auriol-kno.github.io/ZdrowieDietaSport/" target="_blank" rel="noopener noreferrer">Otwórz ZDS, aby edytować wpisy</a></p>` : '';
  const gear = activeTab === 'dzis' ? '' : gearBtn();
  const language = activeTab === 'profile' ? languageSwitch() : '';
  const status = vitaup.message && activeTab !== 'profile' ? iHtml`<p class="note warn" role="status">${esc(tr(vitaup.message))}</p>` : '';
  if (parent) return iHtml`<div class="vitaup-parent-bar">
    <button type="button" class="vitaup-panel-button" data-action="parent-toggle">${esc(tr(kidOf() ? 'Wróć do widoku dziecka' : 'Zamknij panel rodzica'))}</button>
    ${language || gear}</div>${readOnly}${status}`;
  const child = cur().role === 'dziecko';
  const label = child ? 'Dieta dziecka' : 'Profil osobisty';
  return iHtml`<div class="vitaup-context"><div class="vitaup-context-name">
    <img src="icons/icon-192.png" width="42" height="42" alt="VitaUp"><span><strong>${esc(tr(label))}</strong>
    <small>${esc(vitaup.demo ? tr('Dane przykładowe') : pName(cur()))}</small></span></div>
    <div class="vitaup-context-tools">${quickPanel}${gear}${language}</div></div>${readOnly}${status}`;
}

function vitaupParentPanel() {
  const sections = [['ust', 'Rodzina'], ['pomiary', 'Pomiary'], ['lekarz', 'Notatki lekarza']];
  const header = iHtml`<header class="demo-settings-head"><h1>Panel rodzica</h1><p>${esc(state.fam.name || '')}</p></header>
    <section class="card"><h2>Profil w panelu</h2><div class="chips">
    ${state.profiles.map((p) => iHtml`<button type="button" class="chip" data-action="pick-profile" data-id="${esc(p.id)}" aria-pressed="${state.current === p.id}">${esc(pName(p))}</button>`).join('')}
    </div></section>
    <div class="seg tabsseg" role="group" aria-label="Sekcje panelu rodzica">
    ${sections.map(([key, title]) => iHtml`<button type="button" class="${setTab === key ? 'on' : ''}" data-action="set-tab" data-t="${key}" aria-pressed="${setTab === key}">${esc(tr(title))}</button>`).join('')}
    </div>`;
  if (setTab === 'pomiary') return header + viewMeasurements();
  if (setTab === 'lekarz') return header + viewDoctor();
  const status = vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : '';
  if (vitaup.demo) return header + status + statsCard();
  return header + status + vitaupPairingCard() + statsCard() + iHtml`<section class="card"><h2>Kopia zapasowa</h2>
    <button type="button" class="ghost" data-action="bk-download">Pobierz kopię do pliku</button></section>`;
}

function vitaupSettings() {
  if (parent && canParent()) return vitaupParentPanel();
  const family = state.fam;
  const roles = { rodzic: 'Rodzic', 'dorosły': 'Dorosły', dziecko: 'Dziecko' };
  let h = iHtml`<header class="demo-settings-head"><h1>Ustawienia i profile</h1>
    <p>${esc(family.name || '')} · ${tr(roles[family.role])}</p></header>`;
  if (canParent()) {
    h += iHtml`<button type="button" class="vitaup-settings-entry" data-action="parent-toggle">
      <span class="ps-txt"><strong>Panel rodzica</strong><span>Profile, pomiary i notatki rodziny</span></span>
      <span aria-hidden="true">›</span>
    </button>`;
  }
  h += iHtml`<section class="card"><h2>Wygląd</h2><div class="chips">
    ${vitaupThemes.map(([id, name]) => iHtml`<button type="button" class="chip" data-action="theme" data-v="${id}" aria-pressed="${state.theme === id}">${tr(name)}</button>`).join('')}
    </div></section>`;

  if (vitaup.demo) return h + iHtml`<section class="card"><h2>Dane przykładowe</h2><button type="button" class="ghost" data-action="vitaup-logout">Zakończ demo</button></section>`;
  return h + iHtml`<section class="card"><h2>${esc(tr(vitaup.deviceKey ? 'Połączony telefon dziecka' : 'Konto ZDS'))}</h2>
    <p>Odczyt danych z istniejącej bazy. Zapisy wprowadź w ZDS.</p>
    ${vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : ''}
    <div class="chips"><button type="button" data-action="vitaup-refresh">Odśwież dane</button>
    <button type="button" class="ghost" data-action="vitaup-logout">${esc(tr(vitaup.deviceKey ? 'Odłącz ten telefon' : 'Wyloguj się'))}</button></div></section>`;
}

function vitaupAllowsAction(action) {
  const restricted = ['bk-download', 'rep-prep', 'rep-send', 'stats-share', 'st-range'];
  return vitaupActions.has(action) && (!restricted.includes(action) || allowEnergy());
}

function vitaupLimit(view) {
  for (const control of view.querySelectorAll('[data-action]')) {
    const action = control.dataset.action;
    if (!vitaupAllowsAction(action) || (vitaup.demo && ['hero-sync', 'vitaup-refresh'].includes(action))) {
      control.hidden = true;
      control.dataset.vitaupHidden = '';
    }
  }
  for (const form of view.querySelectorAll('form')) {
    form.hidden = true;
    form.dataset.vitaupHidden = '';
  }
}

function vitaupCloseOverlays() {
  if (typeof chatEl !== 'undefined' && chatEl) chatEl.querySelector('[data-c=close]')?.click();
  document.querySelectorAll('.sheetbg, .askbg, .photoview').forEach((el) => el.remove());
  document.body.classList.remove('noscroll');
}

function vitaupClear() {
  window.VitaUpLocal?.clear();
  vitaupCloseOverlays();
  state = { ...vitaupEmpty(), theme: state.theme };
  parent = false;
  vitaup.connected = false;
  vitaup.demo = false;
  vitaup.deviceKey = null;
  vitaupPairing.invite = null;
  vitaup.screen = 'login';
  vitaup.email = '';
  vitaup.notice = false;
  su.session = false; su.last = 0; su.msg = ''; su.err = false;
  tab = 'dzis'; setTab = 'ust'; journalDate = null; addOpen = null; editOpen = null;
  scanDraft = null; scanProposal = null; measureEdit = null;
  rep.file = null; rep.msg = '';
  ku.rid = null; ku.cook = null; ku.timer = null; ku.q = '';
}

async function vitaupLoad(parentPanel = parent) {
  const previous = vitaup.connected ? state.current : null;
  const snapshot = vitaup.deviceKey ? await ZdsSync.vitaUpReadChild(vitaup.deviceKey) : await ZdsSync.vitaUpRead(parentPanel);
  state = { ...snapshot, theme: state.theme };
  setParent(parentPanel);
  if (canParent()) {
    const profile = state.profiles.find((p) => p.id === previous);
    if (profile && (parent || profile.role === 'dziecko')) state.current = profile.id;
    else openKidPreview();
  }
  vitaup.connected = true;
  su.session = true;
  su.last = Date.now();
}

function vitaupStartDemo() {
  const child = { id: 'demo-child', name: 'Mila', role: 'dziecko', kcal: 0 };
  const adult = { id: 'demo-parent', name: 'Ola', role: 'rodzic', kcal: 0 };
  const date = dayKey();
  vitaupClear();
  state = { ...state, profiles: [adult, child], meId: adult.id, current: child.id,
    fam: { name: tr('Przykładowa rodzina'), role: 'rodzic', mode: 'family' }, sound: 'off',
    days: { [`${date}|${child.id}`]: { water: 4, meals: {
      sniadanie: { done: true, items: [{ name: tr('Owsianka z jabłkiem i cynamonem') }] },
      ii: { done: true, items: [{ name: tr('Jogurt naturalny') }] },
      obiad: { done: false, items: [{ name: tr('Makaron z warzywami') }] },
    } } },
  };
  vitaup.demo = true;
  vitaup.connected = true;
  render();
}

function vitaupGuestAction(action) {
  if (!vitaup.ready || vitaup.busy) return;
  if (action === 'vitaup-scan') return vitaupConnectPhone('', true);
  if (action === 'vitaup-retry-pair') return vitaupRetryPhone();
  if (action === 'vitaup-demo') {
    vitaup.message = '';
    return vitaupStartDemo();
  }
  if (!['vitaup-show-login', 'vitaup-show-register', 'vitaup-show-pair'].includes(action)) return;
  vitaup.email = document.querySelector('#vitaup-login input[name="email"]')?.value.trim() || vitaup.email;
  vitaup.screen = action.slice('vitaup-show-'.length);
  vitaup.message = '';
  render();
}

async function vitaupToggleParent() {
  if (!canParent() || vitaup.busy) return;
  vitaup.busy = true;
  vitaup.message = '';
  try {
    if (!parent) {
      if (!await askConfirm({ title: 'Otworzyć panel rodzica?', text: 'Panel pokazuje dane dostępne dla rodzica.', yes: 'Otwórz panel' })) return;
      if (vitaup.demo) setParent(true);
      else await vitaupLoad(true);
      tab = 'profile';
    } else {
      vitaupCloseOverlays();
      vitaupPairing.invite = null;
      setParent(false);
      if (window.VitaUpLocal) await vitaupLoad(false);
      if (cur().role !== 'dziecko') {
        state.current = state.meId;
        openKidPreview();
      }
      delete state.measurements;
      delete state.docInfo;
      for (const profile of state.profiles) delete profile.kg;
      scanDraft = null; scanProposal = null; measureEdit = null;
      rep.file = null; rep.msg = '';
      tab = 'dzis';
    }
    setTab = 'ust'; journalDate = null;
    window.scrollTo(0, 0);
  } catch (e) {
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}

async function vitaupInit() {
  const refresh = () => {
    const editing = document.activeElement?.matches('input, select, textarea');
    if (!document.hidden && tab === 'dzis' && vitaup.connected && !vitaup.demo && !editing && !document.querySelector('.askbg, .sheetbg, .photoview')) vitaupAction('vitaup-refresh');
  };
  document.addEventListener('visibilitychange', refresh);
  setInterval(refresh, 60_000);
  try {
    if (ZdsSync.enabled()) vitaup.deviceKey = await ZdsSync.vitaUpChildSession();
    if (vitaup.deviceKey) await vitaupLoad(false);
    else if (await ZdsSync.init() && await ZdsSync.session()) await vitaupLoad();
  } catch (e) {
    vitaup.message = vitaupError(e);
    if (vitaup.deviceKey) {
      vitaup.screen = 'pair';
      if (e.code === 'VITAUP_DEVICE_INVALID') {
        vitaup.deviceKey = null;
        await ZdsSync.vitaUpForgetChild().catch(() => {});
      }
    } else await ZdsSync.signOut().catch(() => {});
  }
  finally { vitaup.ready = true; render(); }
}

async function vitaupLogin(form) {
  if (vitaup.busy || !ZdsSync.enabled()) return;
  const data = new FormData(form);
  vitaup.busy = true;
  vitaup.message = '';
  vitaup.notice = false;
  vitaup.email = String(data.get('email')).trim();
  form.querySelector('button').disabled = true;
  try {
    await ZdsSync.init();
    const password = String(data.get('password'));
    if (vitaup.screen === 'register') {
      const signedIn = await ZdsSync.signUpPw(vitaup.email, password);
      vitaup.screen = 'login';
      if (!signedIn) {
        vitaup.notice = true;
        vitaup.message = 'Sprawdź skrzynkę i potwierdź adres e-mail. Potem wróć do VitaUp i zaloguj się.';
        return;
      }
    } else await ZdsSync.signInPw(vitaup.email, password);
    if (vitaup.deviceKey) {
      await ZdsSync.vitaUpForgetChild();
      vitaup.deviceKey = null;
    }
    await vitaupLoad();
  } catch (e) {
    vitaup.message = vitaupError(e);
    try { await ZdsSync.signOut(); } catch (_) { /* klient czyści swój magazyn sesji również przy błędzie */ }
  } finally { vitaup.busy = false; render(); }
}

async function vitaupAction(action, id) {
  if (vitaup.busy || !vitaup.connected) return;
  if (action === 'vitaup-issue-qr' || action === 'vitaup-revoke-phones') return vitaupManagePairing(action, id);
  vitaup.busy = true;
  vitaup.message = '';
  vitaup.notice = false;
  try {
    if (action === 'vitaup-logout') {
      const wasDemo = vitaup.demo;
      const paired = Boolean(vitaup.deviceKey);
      vitaupClear(); render();
      if (paired) await ZdsSync.vitaUpForgetChild(true);
      else if (!wasDemo) await ZdsSync.signOut();
    } else if (!vitaup.demo) await vitaupLoad();
  } catch (e) {
    if (e.code === 'VITAUP_DEVICE_INVALID') {
      vitaupClear();
      vitaup.screen = 'pair';
      await ZdsSync.vitaUpForgetChild().catch(() => {});
    } else if (['NO_SESSION', 'MULTIPLE', 'NO_PROFILE', 'SESSION_CHANGED'].includes(e.code)) {
      vitaupClear();
      await ZdsSync.signOut().catch(() => {});
    }
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}

// Włączane wyłącznie w konfiguracji zgodnego backendu.
async function vitaupJournalControls(view) {
  if (window.ZDS_CONFIG?.VITAUP_JOURNAL_WRITE !== true || tab !== 'dzis' || !vitaup.connected || vitaup.demo) return;
  const member = state.current, date = journalKey(), key = vitaup.deviceKey;
  if (!parent && member !== state.meId) return;
  const cards = [...view.querySelectorAll('.meal')];
  const en = ZdsI18n.lang() === 'en';
  let versions;
  try { versions = await ZdsSync.journalVersions(member,date,key); }
  catch { if (cards[0]?.isConnected) cards[0].append(document.createTextNode(en ? 'Journal unavailable' : 'Dziennik niedostępny')); return; }
  for (const [index,card] of cards.entries()) {
    if (!card.isConnected) return;
    const meal = MEALS[index][0];
    function button(entry) {
      const b=document.createElement('button');
      b.textContent=entry ? (en ? 'Edit ' : 'Edytuj ')+entry.name : (en ? 'Add meal entry' : 'Dodaj wpis posiłku');
      b.onclick=async () => {
        const cache=JSON.stringify(['vu.pending.meal',member,date,meal,entry?.item || 'add']);
        let op=JSON.parse(sessionStorage.getItem(cache) || 'null');
        if (!op) {
          const name=window.prompt(en ? 'Meal entry' : 'Wpis posiłku',entry?.name || '')?.trim();
          if (!name) return;
          op={p_day:date,p_meal:meal,p_item:entry?.item || crypto.randomUUID(),p_name:name,p_previous:entry?.version || null,p_request:crypto.randomUUID()};
          sessionStorage.setItem(cache,JSON.stringify(op));
        }
        b.disabled=true;
        try {
          await ZdsSync.journalChange(member,op,key);
          sessionStorage.removeItem(cache);
          await vitaupLoad(); render();
        } catch(e) {
          if (e.code==='40001') sessionStorage.removeItem(cache);
          window.alert(e.message); b.disabled=false;
        }
      };
      card.append(b);
    }
    button(null);
    versions.filter(v=>v.meal===meal).forEach(button);
  }
}
