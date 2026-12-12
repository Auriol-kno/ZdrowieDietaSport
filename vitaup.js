/* global state, tr, esc, render, su, tab, setTab, parent, ZdsSync, iHtml */
const vitaup = { ready: false, connected: false, busy: false, message: '', notice: false, screen: 'welcome', email: '', demo: false, local: false, deviceKey: null };
const vitaupThemes = [['sport','Ciemny · limonka'], ['blush','Jasny · turkus i koral']];
const vitaupThemeKey = 'vitaup.sport.theme';
function vuBrand(extra=''){
  return `<div class="vu-brand ${extra}" aria-label="VitaUp"><img src="icons/icon-512.png" alt="" aria-hidden="true"><div class="vu-wordmark">VITA<span>UP.</span></div></div>`;
}
function vuPrivacyLink(){return '<a class="vu-privacy-link" href="privacy.html">Polityka prywatności</a>';}
function vuPrivacyCard(){return '<section class="card"><h2>Prywatność</h2><p>Sprawdź, gdzie zapisują się Twoje dane i jak je usunąć.</p>'+vuPrivacyLink()+'</section>';}

const vitaupActions = new Set([
  'open-settings', 'pick-profile', 'parent-toggle', 'set-tab', 'theme', 'language',
  'hero-sync', 'vitaup-refresh', 'vitaup-logout', 'cal-peek', 'journal-today', 'photo-view',
  'vitaup-issue-qr', 'vitaup-revoke-phones',
  'vitaup-ask-delete', 'vitaup-cancel-delete', 'vitaup-delete-account',
  'chk-top', 'measure-month', 'doc-propose', 'bk-download',
  'st-range', 'rep-prep', 'rep-send', 'stats-share',
  'k-back', 'k-open', 'k-kat', 'k-diet', 'k-port', 'k-cook', 'k-cook-exit', 'k-timer',
  'k-timer-stop', 'k-prev', 'k-next', 'k-day', 'k-mon', 'k-sub', 'k-wk', 'k-copy',
]);

function vitaupEmpty() {
  const placeholder = { id: 'guest', role: 'dorosły', name: '', kcal: 0 };
  let theme = 'sport';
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
  if (error?.code === 'email_not_confirmed' || /email not confirmed/i.test(message)) return 'Najpierw potwierdź adres e-mail konta ZDS.';
  if (error?.code === 'NO_PROFILE') return 'Połącz konto z profilem w ZDS, a potem zaloguj się w VitaUp. Możesz też wypróbować demo.';
  if (error?.code === 'signup_disabled' || /signups? not allowed/i.test(message)) return 'Rejestracja jest teraz wyłączona w ZDS. Możesz zalogować się istniejącym kontem lub wybrać demo.';
  if (error?.code === 'weak_password') return 'Wybierz silniejsze hasło i spróbuj ponownie.';
  if (['VITAUP_PAIR_DISABLED', 'VITAUP_PAIR_INVALID', 'VITAUP_PAIR_FAILED', 'VITAUP_DEVICE_INVALID'].includes(error?.code)) return message;
  if (['NO_SESSION', 'MULTIPLE', 'SESSION_CHANGED', 'READ_ONLY'].includes(error?.code)) return message;
  if (error?.code === 'PGRST202' || /vitaup_delete_account/.test(message)) return 'Usuwanie konta nie jest jeszcze włączone w bazie. Napisz na psykotyimyszy@gmail.com, usuniemy konto i dane ręcznie.';
  // Rejestracja i sieć: konkretna przyczyna zamiast ogólnego komunikatu (kody błędów Supabase Auth).
  const code = String(error?.code || '');
  if (code === 'user_already_exists' || code === 'email_exists' || /already (been )?registered|already exists/i.test(message)) return 'Konto z tym adresem e-mail już istnieje. Wybierz „Mam już konto ZDS” i zaloguj się swoim hasłem.';
  if (code === 'over_email_send_rate_limit' || /email rate limit/i.test(message)) return 'Za dużo e-maili z potwierdzeniem w krótkim czasie. Spróbuj ponownie za godzinę.';
  if (code === 'over_request_rate_limit' || /rate limit|too many requests/i.test(message)) return 'Za dużo prób w krótkim czasie. Odczekaj kilka minut i spróbuj ponownie.';
  if (code === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(message)) return 'Ten adres e-mail jest nieprawidłowy albo nie może być użyty.';
  if (code === 'validation_failed' || /password/i.test(message)) return 'Wpisz hasło (co najmniej 6 znaków) i spróbuj ponownie.';
  if (code === 'email_provider_disabled' || /email logins are disabled|provider is disabled/i.test(message)) return 'Logowanie e-mailem jest wyłączone w bazie ZDS (ustawienia Supabase).';
  if (error instanceof TypeError || /failed to fetch|load failed|network|timeout|offline/i.test(message)) return 'Brak połączenia z internetem albo serwer ZDS nie odpowiada. Sprawdź internet i spróbuj ponownie.';
  const detail = code || (error?.status ? 'HTTP ' + error.status : '') || message.slice(0, 80);
  return 'Nie udało się połączyć z bazą ZDS. Spróbuj ponownie.' + (detail ? ` (${detail})` : '');
}

function vitaupWelcome() {
  if(vitaup.screen==='welcome'||vitaup.screen==='intro') return vuLocalWelcome().replace('</footer></div>', vuPrivacyLink()+'</footer></div>');
  const registering = vitaup.screen === 'register';
  const pairing = vitaup.screen === 'pair';
  const configured = ZdsSync.enabled();
  const heading = pairing ? 'Połącz telefon dziecka' : registering ? 'Utwórz konto w VitaUp' : 'Zaloguj się do VitaUp';
  const help = pairing ? 'Poproś rodzica o kod QR z panelu rodzica.' : registering ? 'Jeśli masz już konto ZDS, użyj go, aby zachować dostęp do profilu dziecka.' : 'Użyj konta ZDS, aby otworzyć dziennik dziecka lub swój profil.';
  const disabled = vitaup.busy || !vitaup.ready ? ' disabled' : '';
  const status = vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : '';
  return iHtml`<div class="demo-welcome vitaup-welcome"><header class="demo-brand">${vuBrand('vu-login-brand')}
    ${languageSwitch()}</header>
    <section class="demo-intro"><p class="vitaup-eyebrow">Dziennik dziecka</p><h1>${esc(tr(heading))}</h1><p>${esc(tr(help))}</p></section>
    ${pairing && configured ? vitaupPairingForm(status, disabled) : iHtml`<section class="card demo-panel">${status}
      ${!vitaup.ready ? iHtml`<p role="status">Sprawdzam sesję…</p>`
        : !configured ? iHtml`<p role="status">Ta instalacja nie ma jeszcze konfiguracji połączenia z bazą rodziny.</p>`
          : iHtml`<form class="demo-form" id="vitaup-login">
              <label class="field">E-mail<input type="email" name="email" value="${esc(vitaup.email)}" required autocomplete="username" autocapitalize="none"></label>
              <label class="field">Hasło<input type="password" name="password" required${registering ? ' minlength="6"' : ''} autocomplete="${registering ? 'new-password' : 'current-password'}"></label>
              <button type="submit"${disabled}>${esc(tr(registering ? 'Utwórz konto' : 'Zaloguj się'))}</button>
            </form>`}
      <button type="button" class="ghost vitaup-account-link" data-action="${registering ? 'vitaup-show-login' : 'vitaup-show-register'}"${disabled}>${esc(tr(registering ? 'Mam już konto ZDS' : 'Utwórz konto'))}</button>
    </section>`}
    ${!pairing && configured ? iHtml`<button type="button" class="ghost vitaup-pair-link" data-action="vitaup-show-pair"${disabled}>Połącz telefon dziecka</button>` : ''}
    <button type="button" class="ghost" data-action="vitaup-welcome">← Wróć</button><button type="button" class="vitaup-demo-button" data-action="vitaup-demo"${disabled}>
      <span><strong>Wypróbuj demo</strong><small>Przykładowy dziennik dziecka bez logowania</small></span><span aria-hidden="true">→</span>
    </button>
    ${vuPrivacyLink()}
  </div>`;
}

function vitaupContext(activeTab) {
  const gear = activeTab === 'dzis' ? '' : gearBtn();
  const language = activeTab === 'profile' ? languageSwitch() : '';
  const status = vitaup.message && activeTab !== 'profile' ? iHtml`<p class="note warn" role="status">${esc(tr(vitaup.message))}</p>` : '';
  if (parent) return iHtml`<div class="vitaup-parent-bar">
    <button type="button" class="vitaup-panel-button" data-action="parent-toggle">${esc(tr(kidOf() ? 'Wróć do widoku dziecka' : 'Zamknij panel rodzica'))}</button>
    ${language || gear}</div>${status}`;
  if (activeTab === 'dzis') return status;
  const child = cur().role === 'dziecko';
  const label = child ? 'Dieta dziecka' : 'Profil osobisty';
  return iHtml`<div class="vitaup-context"><div class="vitaup-context-name">
    ${vuBrand('vu-context-brand')}<span><strong>${esc(tr(label))}</strong>
    <small>${esc(vitaup.demo ? tr('Dane przykładowe') : pName(cur()))}</small></span></div>
    <div class="vitaup-context-tools">${gear}${language}</div></div>${status}`;
}

function vitaupParentPanel() {
  const sections = [['ust', 'Rodzina'], ['pomiary', 'Pomiary'], ['lekarz', 'Notatki lekarza']];
  const header = iHtml`<header class="demo-settings-head"><h1>Panel rodzica</h1><p>${esc(state.fam.name || '')}</p></header>
    ${vitaupSportFamilyOverview()}<section class="card"><h2>Profil w panelu</h2><div class="chips">
    ${state.profiles.map((p) => iHtml`<button type="button" class="chip" data-action="pick-profile" data-id="${esc(p.id)}" aria-pressed="${state.current === p.id}">${esc(pName(p))}</button>`).join('')}
    </div></section>
    <div class="seg tabsseg" role="group" aria-label="Sekcje panelu rodzica">
    ${sections.map(([key, title]) => iHtml`<button type="button" class="${setTab === key ? 'on' : ''}" data-action="set-tab" data-t="${key}" aria-pressed="${setTab === key}">${esc(tr(title))}</button>`).join('')}
    </div>`;
  if (setTab === 'pomiary') return header + viewMeasurements();
  if (setTab === 'lekarz') return header + viewDoctor();
  const status = vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : '';
  if (vitaup.demo) return header + status + statsCard() + vuPrivacyCard();
  return header + status + vitaupPairingCard() + statsCard() + (window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true?`<section class="card"><h2>Zasady nagrody</h2><p>Kwotę i warunki ustala rodzic. Zmiany zapiszą się w ZDS.</p><form class="vu-form" data-vu-form="family-reward"><label>Kwota za dzień (zł)<input type="number" name="amount" min="0" max="100" step="0.01" required value="${esc(String(state.reward?.perDay??2))}"></label><p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">Zapisz zasadę</button></form>${vuFamilyQueue().reward?.conflict?`<p role="alert">Zasady zmieniły się także w ZDS.</p><button type="button" data-vu="resolve-family" data-kind="reward" data-choice="server">Użyj ZDS</button><button type="button" data-vu="resolve-family" data-kind="reward" data-choice="mine">Zachowaj moje</button>`:''}</section>`:'')+iHtml`<section class="card"><h2>Kopia zapasowa</h2>
    <button type="button" class="ghost" data-action="bk-download">Pobierz kopię do pliku</button></section>`+vuPrivacyCard();
}

function vitaupSettings() {
  if(vitaup.local) return vuLocalSettings()+vuPrivacyCard();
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

  if (vitaup.demo) return h + iHtml`<section class="card"><h2>Dane przykładowe</h2><button type="button" class="ghost" data-action="vitaup-logout">Zakończ demo</button></section>` + vuPrivacyCard();
  return h + vuFamilyImportCard() + iHtml`<section class="card"><h2>${esc(tr(vitaup.deviceKey ? 'Połączony telefon dziecka' : 'Konto ZDS'))}</h2>
    <p>Dziennik synchronizuje się z ZDS po włączeniu zapisu. Sprawdzaj status oczekujących zmian.</p>
    ${vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : ''}
    <div class="chips"><button type="button" data-action="vitaup-refresh">Odśwież dane</button>
    <button type="button" class="ghost" data-action="vitaup-logout">${esc(tr(vitaup.deviceKey ? 'Odłącz ten telefon' : 'Wyloguj się'))}</button></div></section>` + vuDeleteAccountCard() + vuPrivacyCard();
}

// Usunięcie konta i danych w aplikacji — wymóg App Store 5.1.1(v).
function vuDeleteAccountCard() {
  if (vitaup.deviceKey || vitaup.demo) return '';
  return iHtml`<section class="card"><h2>${esc(tr('Konto i dane'))}</h2>
    <p>${esc(tr('Usunięcie konta kasuje Twój profil w rodzinie, Twój dziennik, pomiary, zdjęcia wpisów i połączone telefony. Jeśli jesteś ostatnią osobą w rodzinie, znikają też wspólne dane i kopie tej rodziny. Tej operacji nie można cofnąć.'))}</p>
    ${vitaup.confirmDelete
      ? iHtml`<p class="note warn" role="alert">${esc(tr('Na pewno usunąć konto i wszystkie powiązane dane?'))}</p>
        <div class="chips"><button type="button" class="danger" data-action="vitaup-delete-account">${esc(tr('Tak, usuń konto i dane'))}</button>
        <button type="button" class="ghost" data-action="vitaup-cancel-delete">${esc(tr('Anuluj'))}</button></div>`
      : iHtml`<button type="button" class="ghost" data-action="vitaup-ask-delete">${esc(tr('Usuń konto i dane'))}</button>`}
  </section>`;
}

function vitaupAllowsAction(action) {
  const restricted = ['bk-download', 'rep-prep', 'rep-send', 'stats-share', 'st-range'];
  if(vitaup.local && ['vitaup-refresh','hero-sync','parent-toggle'].includes(action))return false;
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
    if(parent&&form.dataset.vuForm==='family-reward'&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true)continue;
    if (vuWritable() && !parent && form.hasAttribute('data-vu-form')) continue;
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
  vitaupCloseOverlays();
  vitaupSportReset();
  vuBackupPreview = null;
  state = { ...vitaupEmpty(), theme: state.theme };
  parent = false;
  vitaup.connected = false;
  vitaup.demo = false;
  vitaup.local = false;
  vitaup.deviceKey = null;
  vitaupPairing.invite = null;
  vitaup.screen = 'welcome';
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
  vuOverlayPending();
  setParent(parentPanel);
  if (canParent()) {
    const profile = state.profiles.find((p) => p.id === previous);
    if (profile && (parent || profile.role === 'dziecko')) state.current = profile.id;
    else openKidPreview();
  }
  vitaup.connected = true;
  su.session = true;
  su.last = Date.now();
  if (!parentPanel) void vuFlushPending();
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
  if (action === 'vitaup-intro-start') return vuStartLocal();
  if (action === 'vitaup-intro-back') { vitaup.screen = 'welcome'; return render(); }
  if (!vitaup.ready || vitaup.busy) return;
  if(action==='vitaup-local') return vuStartLocal();
  if(action==='vitaup-welcome'){vitaup.screen='welcome';return render();}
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
      vu.page = 'home';
    }
    setTab = 'ust'; journalDate = null;
    window.scrollTo(0, 0);
  } catch (e) {
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}

async function vitaupInit() {
  try { if(localStorage.getItem(VU_MODE)==='local'){vitaup.ready=true;await vuStartLocal();} } catch(e) { /* pokaż ekran startowy */ }
  const refresh = () => {
    const editing = document.activeElement?.matches('input, select, textarea');
    if (!document.hidden && tab === 'dzis' && vitaup.connected && !vitaup.demo && !vitaup.local && !editing && !document.querySelector('.askbg, .sheetbg, .photoview')) vitaupAction('vitaup-refresh');
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', () => { if (vitaup.connected && !vitaup.local && !vitaup.demo) void vuFlushPending(); });
  setInterval(refresh, 60_000);
  setInterval(()=>{if(!vitaup.connected||!vitaup.local||tab!=='dzis'||vu.page!=='home'||journalKey()!==dayKey())return;const el=document.querySelector('.vu-next');if(el)el.innerHTML=nextMealCard(day());},30000);
  if(vitaup.local)return;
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
    try { await vitaupLoad(); }
    catch (e) {
      // Nowe konto bez rodziny: zakładamy rodzinę, a zakładający zostaje rodzicem (RPC create_family).
      if (e?.code !== 'NO_PROFILE') throw e;
      const name = String((typeof vuIntro !== 'undefined' && vuIntro?.name) || vitaup.email.split('@')[0] || 'Rodzic').slice(0, 60);
      await ZdsSync.createFamily(`Rodzina ${name}`.slice(0, 80), name);
      await vitaupLoad();
    }
  } catch (e) {
    vitaup.message = vitaupError(e);
    try { await ZdsSync.signOut(); } catch (_) { /* klient czyści swój magazyn sesji również przy błędzie */ }
  } finally { vitaup.busy = false; render(); }
}

async function vitaupAction(action, id) {
  if (vitaup.busy || !vitaup.connected) return;
  if(vitaup.local){if(action==='vitaup-logout'){if(!vuPersist())return render();localStorage.removeItem(VU_MODE);vitaupClear();return render();}return;}
  if (action === 'vitaup-issue-qr' || action === 'vitaup-revoke-phones') return vitaupManagePairing(action, id);
  if (action === 'vitaup-ask-delete' || action === 'vitaup-cancel-delete') {
    vitaup.confirmDelete = action === 'vitaup-ask-delete';
    vitaup.message = '';
    return render();
  }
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
    } else if (action === 'vitaup-delete-account') {
      await ZdsSync.deleteAccount();
      vitaupClear();
      vitaup.confirmDelete = false;
      vitaup.notice = true;
      vitaup.message = 'Konto i powiązane dane zostały usunięte.';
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


/* VitaUp Sport Energy — nowy interfejs i izolowane operacje demonstracyjne. */
const VU_ICONS = {"home":"<path d=\"M3 10 12 3l9 7v10H3z\"/><path d=\"M9 20v-6h6v6\"/>","food":"<path d=\"M5 3v8a3 3 0 0 0 6 0V3M8 3v18M17 3v18M17 3c4 2 4 9 0 9\"/>","move":"<circle cx=\"16\" cy=\"4\" r=\"2\"/><path d=\"m8 10 5-4 4 5 4 1M13 7l-3 7 5 3v4M10 14l-6 7\"/>","water":"<path d=\"M12 2C9 7 4 11 4 15a8 8 0 0 0 16 0c0-4-5-8-8-13Z\"/><path d=\"M8 15a4 4 0 0 0 4 4\"/>","plus":"<path d=\"M12 5v14M5 12h14\"/>","more":"<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>","calendar":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 3v4M17 3v4M3 10h18\"/>","chevron":"<path d=\"m9 18 6-6-6-6\"/>","check":"<path d=\"m5 12 4 4L19 6\"/>","camera":"<path d=\"M3 8h4l2-3h6l2 3h4v12H3z\"/><circle cx=\"12\" cy=\"14\" r=\"4\"/>","club":"<path d=\"M12 3 15 9l7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z\"/>","family":"<circle cx=\"8\" cy=\"7\" r=\"3\"/><circle cx=\"17\" cy=\"8\" r=\"2\"/><path d=\"M2 21v-3a6 6 0 0 1 12 0v3M15 14a5 5 0 0 1 7 5v2\"/>","bike":"<circle cx=\"5\" cy=\"17\" r=\"4\"/><circle cx=\"19\" cy=\"17\" r=\"4\"/><path d=\"m5 17 5-9 5 9H5m10 0 3-10h-3M8 8h4\"/>","ball":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m12 7 5 4-2 6H9l-2-6 5-4Zm0 0V2m5 9 5-2m-7 8 3 4m-9-4-3 4m1-10L2 9\"/>","walk":"<circle cx=\"13\" cy=\"4\" r=\"2\"/><path d=\"m7 11 4-4 4 4 5 1m-9-5-1 7 4 3 2 5m-6-8-5 8\"/>","swim":"<circle cx=\"18\" cy=\"7\" r=\"2\"/><path d=\"m4 12 6-5 5 4-4 4M2 16q3-3 6 0t6 0t8 0M2 21q3-3 6 0t6 0t8 0\"/>","dumbbell":"<path d=\"M2 10v4m3-8v12m14-12v12m3-8v4M5 12h14\"/>","judo":"<path d=\"M12 3 6 5l-4 7 4 3 3-4v10h6V11l3 4 4-3-4-7-6-2Zm-4 9 8 5m0-5-8 5\"/>","school":"<path d=\"m2 8 10-5 10 5-10 5-10-5Zm4 2v7l6 4 6-4v-7m4-2v8\"/>","basket":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2v20M5 5c8 2 12 7 14 14M19 5C11 7 7 12 5 19\"/>","search":"<circle cx=\"10\" cy=\"10\" r=\"6\"/><path d=\"m15 15 6 6\"/>","recipe":"<path d=\"M4 10h16v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-6Zm-2 0h20M8 6c0-1 2-2 2-4m4 4c0-1 2-2 2-4\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l4 2\"/>","shield":"<path d=\"M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6z\"/><path d=\"m8 12 3 3 5-6\"/>","bolt":"<path d=\"m13 2-9 12h7l-1 8 10-12h-8z\"/>","flame":"<path d=\"M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z\"/>","star":"<path d=\"M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z\"/>"};
const VU_ACTS = [["Rower","bike","outside",45],["Piłka nożna","ball","outside",60],["Spacer","walk","outside",30],["Pływanie","swim","water",45],["Ćwiczenia w domu","dumbbell","home",20],["Judo","judo","school",60],["W-F w szkole","school","school",45],["Bieganie","move","outside",30],["Koszykówka","basket","outside",60]];
const vu = {page:'home',filter:'all',sport:'Rower',duration:30,meal:'obiad',notice:'',nav:null,formToken:0};
function vitaupSportReset(){
  // Zachowaj oryginalną nawigację także przy wylogowaniu z ekranu Sport Energy.
  Object.assign(vu,{page:'home',filter:'all',sport:'Rower',duration:30,meal:'obiad',notice:'',edit:null,formToken:vu.formToken+1});
}

function vuIcon(name, cls=''){
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VU_ICONS[name] || VU_ICONS.more}</svg>`;
}

function vuT(s){return esc(tr(s));}

function vuPage(page,label,icon,detail=''){
  return `<button type="button" class="vu-link" data-vu="page" data-page="${page}">${vuIcon(icon)}<span><strong>${vuT(label)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span>${vuIcon('chevron','vu-arrow')}</button>`;
}

function vuFormatDate(iso){
  return new Date(iso+'T12:00:00').toLocaleDateString(appLocale(),{weekday:'long',day:'numeric',month:'long'});
}

function vuWeek(){
  const iso=journalKey(), date=new Date(iso+'T12:00:00');
  date.setDate(date.getDate()-((date.getDay()+6)%7));
  const short=new Intl.DateTimeFormat(appLocale(),{weekday:'short'});
  return `<div class="vu-week" aria-label="${vuT('Wybierz dzień')}">${Array.from({length:7},(_,i)=>{
    const x=new Date(date);x.setDate(x.getDate()+i);const k=x.toLocaleDateString('sv-SE');
    const earned=k<=dayKey()&&(vitaup.local||state.reward)&&dayCheck(cur().id,k).good;
    return `<button type="button" data-vu="date" data-date="${k}" aria-label="${esc(vuFormatDate(k))}${earned?' · cel osiągnięty, moneta':''}" aria-pressed="${k===iso}"${k>dayKey()?' disabled':''}><small>${esc(short.format(x).replace('.',''))}</small><strong>${x.getDate()}</strong>${earned?`<span class="vu-day-coin" aria-hidden="true">zł</span>`:''}</button>`;
  }).join('')}</div>`;
}

function vuHeader(title,sub){
  const home=vu.page==='home';
  const conflict=vuFamilyWritable()?vuQueue()[journalKey()+'|'+cur().id]?.conflict:null;
  const pending=vuFamilyWritable()&&(Object.keys(vuQueue()).length||Object.keys(vuFamilyQueue()).length);
  return `<header class="vu-head"><div class="vu-head-top">${vuBrand()}<div class="vu-head-tools">${!vuWritable()?syncBtn():''}${gearBtn()}</div></div><div class="vu-date"><button type="button" class="vu-date-btn" data-action="cal-peek">${vuIcon('calendar')}${esc(vuFormatDate(journalKey()))}</button>${journalKey()!==dayKey()?`<button type="button" class="vu-today" data-vu="date" data-date="${dayKey()}">${vuT('Wróć do dzisiaj')}</button>`:''}</div><h1>${vuT(title)}${home?` <span class="vu-bolt">${vuIcon('bolt')}</span>`:''}</h1><p>${vuT(sub)}</p></header>${vuWeek()}${vitaup.local?`<div class="vu-mode">${vuIcon('shield')} ${vuT('Na urządzeniu · bez synchronizacji')}</div>`:vitaup.demo?`<div class="vu-mode">${vuIcon('shield')} ${vuT('DEMO · dane przykładowe · zapisy tylko w tej sesji')}</div>`:vuFamilyWritable()?`<div class="vu-mode">${vuIcon('shield')} ZDS · ${pending?'zmiany oczekują na synchronizację':'zsynchronizowano'}</div>`:`<div class="vu-mode">${vuIcon('shield')} Podgląd ZDS · bez zapisu</div>`}${conflict?`<div class="vu-notice" role="alert">Dzień zmienił się również w ZDS. Wybierz wersję: <button type="button" data-vu="resolve" data-choice="server">Użyj ZDS</button><button type="button" data-vu="resolve" data-choice="mine">Zachowaj mój wpis</button></div>`:''}${vu.notice?`<div class="vu-notice" role="status">${esc(vu.notice)}</div>`:''}`;
}

function vuCount(d){
  return MEALS.filter(([k])=>!!d.meals?.[k]?.done).length;
}

function vuMinutes(d){return (d.activities||[]).reduce((sum,a)=>sum+Math.max(0,Number(a.min)||0),0);}

function vuWater(d){return Math.max(0,Number(d.water)||0);}

function vuRing(value,total,content,cls=''){
  const p=total>0?Math.max(0,Math.min(100,100*value/total)):0;
  return `<div class="vu-ring ${cls}" style="--pct:${p}%"><div>${content}</div></div>`;
}

/* Motywacja (11.12): seria, wyzwanie tygodnia i poziomy liczone wyłącznie z dziennika na urządzeniu.
   Nic z tego nie jest zapisywane w stanie ani w bazie, więc format danych i ZDS pozostają bez zmian. */
function vuRewardsOn(){return !!(vitaup.local||state.reward);}
function vuDayData(iso){return state.days?.[iso+'|'+cur().id]||{meals:{},water:0};}
function vuEarned(iso){return vuRewardsOn()&&dayCheck(cur().id,iso).good;}
function vuStreak(){
  if(!vuRewardsOn())return 0;
  let iso=dayKey(),n=0;
  if(!vuEarned(iso))iso=ZdsRecipes.dayAfter(iso,-1);
  for(let i=0;i<400&&vuEarned(iso);i++){n++;iso=ZdsRecipes.dayAfter(iso,-1);}
  return n;
}
function vuWeekDays(){
  const date=new Date(dayKey()+'T12:00:00');date.setDate(date.getDate()-((date.getDay()+6)%7));
  return Array.from({length:7},(_,i)=>{const x=new Date(date);x.setDate(x.getDate()+i);return x.toLocaleDateString('sv-SE');});
}
function vuChallenge(){
  const n=vuWeekDays().filter(k=>k<=dayKey()&&vuWater(vuDayData(k))>=WATER_GOAL).length;
  return {title:'5 dni pełnej wody',n:Math.min(n,5),goal:5,done:n>=5};
}
const VU_LEVELS=[[0,'Start'],[50,'Rozgrzewka'],[150,'Sprinter'],[300,'Maratończyk'],[500,'Mistrz nawyków'],[800,'Legenda VitaUp']];
function vuPoints(){
  let p=0;
  for(const [k,d] of Object.entries(state.days||{})){
    if(!k.endsWith('|'+cur().id))continue;
    p+=vuCount(d)*2+(vuWater(d)>=WATER_GOAL?5:0)+Math.min(6,Math.floor(vuMinutes(d)/10))+(vuEarned(k.slice(0,10))?10:0);
  }
  return p;
}
function vuLevel(){
  const p=vuPoints();let i=0;
  while(i+1<VU_LEVELS.length&&p>=VU_LEVELS[i+1][0])i++;
  const next=VU_LEVELS[i+1];
  return {p,n:i+1,name:VU_LEVELS[i][1],next:next?next[1]:null,from:VU_LEVELS[i][0],to:next?next[0]:VU_LEVELS[i][0]};
}
function vuMoveGoal(){return Math.max(15,Number(state.reward?.moveMin)||60);}
function vuTriple(parts){
  const radii=[70,55,40];
  return `<svg class="vu-triple" viewBox="0 0 160 160" aria-hidden="true"><g transform="rotate(-90 80 80)" fill="none" stroke-width="13" stroke-linecap="round">${parts.map((p,i)=>{
    const r=radii[i],c=2*Math.PI*r,f=p.total>0?Math.max(0,Math.min(1,p.value/p.total)):0;
    return `<circle cx="80" cy="80" r="${r}" class="vu-tr-track vu-tr-${p.key}"/>${f>0?`<circle cx="80" cy="80" r="${r}" class="vu-tr-fill vu-tr-${p.key}" stroke-dasharray="${(f*c).toFixed(1)} ${c.toFixed(1)}"/>`:''}`;
  }).join('')}</g></svg>`;
}
function vuStreakChip(n){
  return `<span class="vu-streak${n?' on':''}">${vuIcon('flame')}${n?`${n} ${n===1?'dzień':'dni'} z rzędu`:'Zacznij serię'}</span>`;
}

function vuHome(){
  const d=day(), count=vuCount(d),water=vuWater(d),minutes=vuMinutes(d), moveGoal=vuMoveGoal();
  const recent=d.activities?.at(-1)?.name;
  const progress=vuRewardsOn()?dayCheck(cur().id,journalKey()):null;
  const remaining=progress?.steps.filter(s=>!s.ok)||[];
  const pct=Math.round(100*(Math.min(1,water/WATER_GOAL)+Math.min(1,count/MEALS.length)+Math.min(1,minutes/moveGoal))/3);
  const streak=vuStreak(), ch=vuChallenge(), week=vuWeekDays().filter(k=>k<=dayKey()&&vuEarned(k)).length;
  const name=cur().nick||cur().name;
  const writable=vuWritable();
  const hero=progress?`<button type="button" class="vu-hero-coin${progress.good?' earned':''}" data-vu="page" data-page="club"><span class="vu-hero-top"><small>${progress.good?'MONETA ZDOBYTA':'MONETA DNIA'}</small>${vuStreakChip(streak)}</span><span class="vu-hero-main"><i class="vu-coin vu-coin-big ${progress.good?'earned':''}" aria-hidden="true">${esc(String(rw().perDay))}<small>zł</small></i><span><strong>${progress.good?'Brawo! Dzień zaliczony':remaining.length===1?'Jeszcze 1 krok do monety':remaining.length?`Jeszcze ${remaining.length} ${remaining.length<5?'kroki':'kroków'} do monety`:'Zdobądź monetę za ten dzień'}</strong><em>${progress.good?'Moneta jest w Twojej kolekcji · zobacz Vita Club':remaining.slice(0,2).map(s=>esc(s.miss)).join(' · ')}</em></span></span><span class="vu-steps">${progress.steps.map(s=>`<i class="${s.ok?'ok':''}">${s.ok?vuIcon('check'):''}${esc(s.label)}</i>`).join('')}</span></button>`:'';
  const quick=writable?`<section class="vu-quick" aria-label="${vuT('Szybkie dodawanie')}"><button type="button" data-vu="page" data-page="add-meal"><i class="vu-q-food">${vuIcon('plus')}</i>${vuT('Posiłek')}</button><button type="button" data-vu="water" data-delta="1"><i class="vu-q-water">+1</i>${vuT('Woda')}</button><button type="button" data-vu="page" data-page="move"><i class="vu-q-move">${vuIcon('plus')}</i>${vuT('Ruch')}</button><button type="button" data-vu="page" data-page="add-meal"><i class="vu-q-photo">${vuIcon('camera')}</i>${vuT('Zdjęcie')}</button></section>`:'';
  return vuHeader(`Hej, ${name}!`,progress?.good?'Twój dzień zaliczony. Tak trzymaj!':'Twój dzień. Twój rytm.')+hero+
    `<section class="vu-daily vu-day-ring" aria-label="Dzisiejsze cele"><div class="vu-ring-box">${vuTriple([{key:'food',value:count,total:MEALS.length},{key:'water',value:water,total:WATER_GOAL},{key:'move',value:minutes,total:moveGoal}])}<strong>${pct}%</strong></div><div class="vu-ring-legend"><button type="button" data-vu="page" data-page="water"><small class="vu-l-water">NAWODNIENIE</small><strong>${water}<span> / ${WATER_GOAL} szkl.</span></strong></button><button type="button" data-vu="page" data-page="food"><small class="vu-l-food">POSIŁKI</small><strong>${count}<span> / ${MEALS.length}</span></strong></button><button type="button" data-vu="page" data-page="move"><small class="vu-l-move">RUCH</small><strong>${minutes}<span> / ${moveGoal} min</span></strong></button></div></section>`+
    quick+
    `<button type="button" class="vu-challenge${ch.done?' done':''}" data-vu="page" data-page="club"><span><small>WYZWANIE TYGODNIA</small><strong>${vuT(ch.title)}</strong></span><b>${ch.n}/${ch.goal}</b></button>`+
    (vuRewardsOn()?`<button type="button" class="vu-week-card" data-vu="page" data-page="progress">${vuIcon('bolt')}<span><strong>Twój tydzień</strong><small>${week} ${week===1?'dzień':'dni'} z monetą · zobacz podsumowanie</small></span>${vuIcon('chevron','vu-arrow')}</button>`:'')+
    (journalKey()===dayKey()?`<section class="vu-next">${nextMealCard(d)}</section>`:'')+
    `<div class="vu-stack">${vuPage('move','Move Zone','move',minutes?`${recent||tr('Aktywność')} · ${minutes} min`:tr('Co dzisiaj robiłeś?'))}${vuPage('plan','Plan dnia','calendar')}</div>`;
}

function vuPlan(){
  const iso=journalKey();
  return vuHeader('Plan dnia','Zaplanuj własny rytm dnia.')+(vuFamilyQueue().plan?.conflict&&vuFamilyWritable()?`<div class="vu-notice" role="alert">Plan zmienił się także w ZDS. <button data-vu="resolve-family" data-kind="plan" data-choice="server">Użyj ZDS</button><button data-vu="resolve-family" data-kind="plan" data-choice="mine">Zachowaj mój plan</button></div>`:'')+`<section class="vu-log"><h2>Posiłki na ${esc(vuFormatDate(iso))}</h2>${MEALS.map(([key,name,time])=>{
    const planned=state.plan?.[iso+'|'+key]||[];
    return `<div class="vu-log-row">${vuIcon('clock')}<span><strong>${vuT(name)} · ${esc(state.mealTimes?.[key]||time)}</strong><small>${planned.map(x=>esc(x.name||'')).join(' · ')||'Bez planu'}</small></span>${vuWritable()?`<button type="button" data-vu="plan-meal" data-key="${key}" aria-label="Edytuj plan: ${vuT(name)}">✎</button>`:''}</div>`;
  }).join('')}</section>`+(vuWritable()&&vu.planMeal?`<form class="vu-form" data-vu-form="plan"><h2>${vuT(MEALS.find(x=>x[0]===vu.planMeal)?.[1]||'Posiłek')}</h2><label>Co planujesz?<input name="name" maxlength="160" value="${esc((state.plan[iso+'|'+vu.planMeal]||[]).map(x=>x.name).join(' · '))}" placeholder="Puste pole usuwa plan"></label><p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">Zapisz plan</button><button type="button" class="vu-secondary" data-vu="plan-cancel">Anuluj</button></form>`:'');
}
function vuProgress(){
  const today=dayKey(),days=Array.from({length:7},(_,i)=>ZdsRecipes.dayAfter(today,i-6));
  const rows=days.map(iso=>({iso,d:vuDayData(iso),coin:vuEarned(iso)}));
  const coins=rows.filter(r=>r.coin).length, name=cur().nick||cur().name;
  const score=r=>{if(vuRewardsOn()){const c=dayCheck(cur().id,r.iso);return c.good?1:c.steps.length?c.steps.filter(s=>s.ok).length/c.steps.length:0;}return Math.min(1,vuCount(r.d)/MEALS.length);};
  const short=new Intl.DateTimeFormat(appLocale(),{weekday:'short'});
  const water=rows.reduce((a,r)=>a+vuWater(r.d),0), move=rows.reduce((a,r)=>a+vuMinutes(r.d),0), meals=rows.reduce((a,r)=>a+vuCount(r.d),0);
  const headline=coins>=5?`Mocny tydzień, ${name}!`:coins>=3?`Dobry rytm, ${name}!`:`Każdy dzień się liczy, ${name}!`;
  const recap=`<section class="vu-recap"><small>TWÓJ TYDZIEŃ</small><h2>${esc(headline)}</h2><div class="vu-recap-big"><strong>${vuRewardsOn()?coins:meals}/${vuRewardsOn()?7:7*MEALS.length}</strong><span>${vuRewardsOn()?'dni z monetą':'posiłków zapisanych'}</span></div><div class="vu-bars" aria-hidden="true">${rows.map(r=>`<span><i class="${r.coin?'on':''}" style="height:${Math.max(8,Math.round(score(r)*100))}%"></i><small>${esc(short.format(new Date(r.iso+'T12:00:00')).replace('.',''))}</small></span>`).join('')}</div></section><section class="vu-stats"><div><small class="vu-l-water">WODA</small><strong>${water} szkl.</strong></div><div><small class="vu-l-move">RUCH</small><strong>${move} min</strong></div><div><small class="vu-l-food">POSIŁKI</small><strong>${meals} / ${7*MEALS.length}</strong></div><div><small class="vu-l-coin">SERIA</small><strong>${vuStreak()} ${vuStreak()===1?'dzień':'dni'}</strong></div></section>`;
  return vuHeader('Postępy','Twoje codzienne nawyki w ostatnich 7 dniach.')+recap+`<section class="vu-log"><h2>Ostatni tydzień</h2>${days.map(iso=>{
    const d=state.days[iso+'|'+cur().id]||{meals:{},water:0};
    const earned=(vitaup.local||state.reward)&&dayCheck(cur().id,iso).good;
    return `<div class="vu-log-row">${earned?`<i class="vu-day-coin" title="Moneta zdobyta">zł</i>`:vuIcon('calendar')}<span><strong>${esc(vuFormatDate(iso))}</strong><small>${vuCount(d)} posiłków · ${vuWater(d)} szklanek · ${vuMinutes(d)} min ruchu${earned?' · moneta zdobyta':''}</small></span></div>`;
  }).join('')}</section>`;
}
function vuMealLabel(m,key){
  const own=(m?.items||[]).filter(i=>!i.prop).map(i=>String(i.name||'').trim()).filter(Boolean);
  if(own.length)return {text:own.join(' · '),planned:!m.done&&!(m.items||[]).some(i=>i.kid)};
  const plans=state.plan?.[journalKey()+'|'+key]||[];
  const recipes=typeof byIdMap==='function'?byIdMap():{};
  const names=plans.map(e=>e.rid?(recipes[e.rid]?recipeText(recipes[e.rid],recipes[e.rid].name):''):e.name).filter(Boolean);
  return {text:names.length?names.join(' · '):tr('Brak wpisu'),planned:!!names.length};
}

function vuFood(){
  const d=day();
  const nextKey=journalKey()===dayKey()?MEALS.find(([k])=>!d.meals?.[k]?.done)?.[0]:null;
  return vuHeader('Moje posiłki','Plan i rzeczywiste wpisy z dziennika.')+
    `<section class="vu-timeline" aria-label="${vuT('Dziennik posiłków')}">${MEALS.map(([key,name,time])=>{
      const m=d.meals?.[key]||{},status=!!m.done;
      const label=vuMealLabel(m,key);
      const photo=photosOf(m)[0];
      const thumb=photo&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(photo.src||'');
      const hasEntry=!!(m.items?.length||photosOf(m).length);
      return `<article class="vu-meal ${status?'logged':''}${key===nextKey?' next':''}"><time>${esc(state.mealTimes?.[key]||time)}</time><div class="vu-meal-thumb">${thumb?`<button type="button" data-action="photo-view" data-meal="${key}" data-i="0" aria-label="${vuT('Powiększ zdjęcie')}"><img src="${esc(photo.src)}" alt="${vuT(name)}"></button>`:vuIcon('food')}</div><div class="vu-meal-info">${key===nextKey?`<b class="vu-now">${vuT('TERAZ')}</b>`:''}<h2>${vuT(name)}</h2><p>${esc(label.text)}</p><small>${status?vuT('Zjedzone'):hasEntry?vuT('Do potwierdzenia'):label.planned?vuT('Plan'):vuT('Brak wpisu')}</small></div>${vuWritable()?`<button type="button" class="vu-status" data-vu="toggle-meal" data-key="${key}" aria-label="${status?'Cofnij potwierdzenie':'Potwierdź zjedzenie'}: ${vuT(name)}" aria-pressed="${status}">${status?vuIcon('check'):''}</button><button type="button" class="vu-edit-meal" data-vu="${hasEntry?'edit-meal':'meal'}" data-key="${key}" aria-label="${hasEntry?'Edytuj szczegóły':'Dodaj szczegóły'}: ${vuT(name)}">${hasEntry?vuIcon('food'):vuIcon('plus')}<span>${hasEntry?'Edytuj':'Dodaj szczegóły'}</span></button>${hasEntry?`<div class="vu-row-actions"><button type="button" data-vu="remove-meal" data-key="${key}">Usuń wpis</button>${photosOf(m).map((_,i)=>`<button type="button" data-vu="remove-photo" data-key="${key}" data-index="${i}">Usuń zdjęcie ${i+1}</button>`).join('')}</div>`:''}`:`<span class="vu-status" aria-label="${status?vuT('Zjedzone'):vuT('Niepotwierdzone')}">${status?vuIcon('check'):''}</span>`}</article>`;
    }).join('')}</section>`+
    (vuWritable()?`<button type="button" class="vu-primary" data-vu="page" data-page="add-meal">${vuIcon('plus')}${vuT('Zapisz posiłek')}</button>`:`<p class="vu-footnote">${vuT('Nowe wpisy wprowadź w ZDS. Tutaj odświeżysz i obejrzysz dziennik.')}</p>`)+
    `<button type="button" class="vu-secondary" data-tab="przepisy">${vuIcon('recipe')}${vuT('Dania dla mnie')}</button>`;
}

function vuLocalTime(){
  const now=new Date();
  return `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}

function vuMealForm(){
  if(!vuWritable())return vuFood();
  const options=MEALS.map(([k,n])=>`<option value="${k}"${k===vu.meal?' selected':''}>${vuT(n)}</option>`).join('');
  return vuHeader('Zapisz posiłek','Co było na Twoim talerzu?')+
    `<form class="vu-form" data-vu-form="meal"><label>${vuT('Posiłek')}<select name="meal">${options}</select></label><label>${vuT('Co jadłeś?')}<input type="text" name="name" maxlength="160" value="${esc(vu.edit?.kind==='meal'?(vu.edit.row.items||[]).map(x=>x.name).join(' · '):'')}" placeholder="${vuT('Nazwa dania')}"></label><label>${vuT('Rzeczywista godzina')}<input type="time" name="time" value="${esc(vu.edit?.kind==='meal'?vu.edit.row.sportTime||vuLocalTime():vuLocalTime())}" required></label><label class="vu-photo-label">${vuIcon('camera')} ${vuT('Zdjęcie (opcjonalnie)')}<input type="file" name="photo" accept="image/*"></label><p class="vu-footnote">${vuT('Wpisz nazwę lub dodaj zdjęcie. Zmiany rodzinne zsynchronizują się po połączeniu.')}</p><p class="vu-form-error" role="alert"></p><button type="submit" class="vu-primary">${vuIcon('check')}${vuT('Zapisz posiłek')}</button><button type="button" class="vu-secondary" data-vu="page" data-page="food">${vuT('Anuluj')}</button></form>`;
}

function vuMove(){
  const d=day(), filters=[['all','Wszystkie'],['outside','Na zewnątrz'],['home','W domu'],['water','W wodzie'],['school','Szkoła / klub']];
  const items=VU_ACTS.filter(a=>vu.filter==='all'||a[2]===vu.filter);
  const selected=VU_ACTS.find(a=>a[0]===vu.sport)||VU_ACTS[0];
  return vuHeader('Move Zone','Wybierz to, co lubisz robić.')+
    `<div class="vu-filters" role="group" aria-label="${vuT('Rodzaj aktywności')}">${filters.map(([k,l])=>`<button type="button" data-vu="filter" data-filter="${k}" aria-pressed="${vu.filter===k}">${vuT(l)}</button>`).join('')}</div><div class="vu-actgrid">${items.map(([name,ic,cat,min])=>`<button type="button" class="vu-acttile vu-cat-${cat}" data-vu="sport" data-name="${esc(name)}" aria-pressed="${name===vu.sport}" aria-label="Wybierz ${vuT(name)} · ${min} min"><div class="vu-actart">${vuIcon(ic)}<i></i></div><strong>${vuT(name)}</strong><small>${name===vu.sport?vu.duration:min} min</small>${name===vu.sport?`<span class="vu-selected">${vuIcon('check')}</span>`:''}</button>`).join('')}</div>`+
    (vuWritable()?`<form class="vu-form vu-duration" data-vu-form="activity"><div class="vu-duration-line"><label for="vu-duration">${vuT('Czas aktywności')}</label><output id="vu-minutes" for="vu-duration">${vu.duration} min</output></div><input id="vu-duration" type="range" min="5" max="180" step="5" name="minutes" value="${vu.duration}"><label>${vuT('Minuty (wpisz dokładnie)')}<input id="vu-duration-number" type="number" min="5" max="180" step="1" inputmode="numeric" value="${vu.duration}"></label><label>${vuT('Aktywność')}<input type="text" name="name" maxlength="100" value="${vu.edit?.kind==='activity'?esc(vu.edit.row.name):vuT(selected[0])}" required></label><label>${vuT('Godzina')}<input type="time" name="time" value="${esc(vu.edit?.row?.sportTime||vuLocalTime())}" required></label><p class="vu-form-error" role="alert"></p><button type="submit" class="vu-primary">${vuIcon('check')}${vuT(vu.edit?.kind==='activity'?'Zapisz zmianę':'Potwierdź aktywność')}</button></form>`:`<p class="vu-footnote">${vuT('Podgląd aktywności. Dodawanie wpisów pozostaje w ZDS.')}</p>`)+
    `<section class="vu-log"><h2>${vuT('Moje aktywności')} <span>${vuMinutes(d)} min</span></h2>${(d.activities||[]).map((a,i)=>`<div class="vu-log-row">${vuIcon('move')}<span><strong>${esc(a.name||'')}</strong><small>${a.sportTime?esc(a.sportTime)+' · ':''}${Math.max(0,Number(a.min)||0)} min</small></span>${vuWritable()?`<button type="button" data-vu="edit-activity" data-index="${i}" aria-label="Edytuj aktywność">✎</button><button type="button" data-vu="remove-activity" data-index="${i}" aria-label="${vuT('Usuń aktywność')}">×</button>`:''}</div>`).join('')||`<p>${vuT('Nie ma jeszcze wpisów.')}</p>`}</section>`;
}

function vuHydro(){
  const d=day(),water=vuWater(d);
  const options=(typeof ku!=='undefined'&&Array.isArray(ku.drinks)?ku.drinks:[]).slice(0,18).map(x=>x.name).filter(Boolean);
  const names=[...new Set(['Herbata owocowa','Kefir',...options])];
  return vuHeader('Hydro','Pamiętaj o piciu w ciągu dnia.')+
    `<section class="vu-hydro-hero"><div class="vu-water-art">${vuIcon('water')}</div>${vuRing(water,WATER_GOAL,`${vuIcon('water')}<strong>${water}<small>/${WATER_GOAL}</small></strong><span>${vuT('szklanek')}</span>`,'vu-ring-aqua')}<p>${esc((water*GLASS_ML/1000).toLocaleString(appLocale(),{maximumFractionDigits:2}))} l · ${GLASS_ML} ml / ${vuT('szklanka')}</p>${vuWritable()?`<div class="vu-water-buttons"><button type="button" data-vu="water" data-delta="-1" aria-label="${vuT('Odejmij szklankę')}"${water===0?' disabled':''}>−</button><button type="button" class="vu-primary" data-vu="water" data-delta="1">${vuIcon('plus')}${vuT('Dodaj szklankę')}</button></div>`:''}</section>`+
    `<section class="vu-log"><h2>${vuT('Inne napoje')}</h2>${(d.drinks||[]).map((a,i)=>`<div class="vu-log-row">${vuIcon('water')}<span><strong>${esc(a.name||'')}</strong><small>${Math.max(0,Number(a.ml)||0)} ml${a.sportTime?' · '+esc(a.sportTime):''}</small></span>${vuWritable()?`<button type="button" data-vu="edit-drink" data-index="${i}" aria-label="Edytuj napój">✎</button><button type="button" data-vu="remove-drink" data-index="${i}" aria-label="${vuT('Usuń napój')}">×</button>`:''}</div>`).join('')||`<p>${vuT('Nie ma jeszcze wpisów.')}</p>`}</section>`+
    (vuWritable()?`<form class="vu-form" data-vu-form="drink"><label>${vuT('Napój')}<input type="text" name="name" maxlength="100" list="vu-drinks" value="${esc(vu.edit?.kind==='drink'?vu.edit.row.name:'')}" required placeholder="${vuT('Wybierz lub wpisz')}"><datalist id="vu-drinks">${names.map(n=>`<option value="${esc(tr(n))}"></option>`).join('')}</datalist></label><label>${vuT('Ilość (ml)')}<input type="number" name="ml" min="1" max="3000" step="1" value="${vu.edit?.kind==='drink'?Number(vu.edit.row.ml)||250:250}" required></label><label>${vuT('Godzina')}<input type="time" name="time" value="${esc(vu.edit?.row?.sportTime||vuLocalTime())}" required></label><p class="vu-form-error" role="alert"></p><button type="submit" class="vu-primary">${vuIcon('plus')}${vuT(vu.edit?.kind==='drink'?'Zapisz zmianę':'Dodaj napój')}</button></form>`:`<p class="vu-footnote">${vuT('Nowe wpisy wprowadź w ZDS.')}</p>`);
}

function vuClub(){
  const days=Object.entries(state.days||{}).filter(([k])=>k.endsWith('|'+cur().id)).map(([,d])=>d);
  const sports=new Set(days.flatMap(d=>(d.activities||[]).map(a=>a.name)).filter(Boolean));
  const badges=[
    ['bolt','Pierwszy wpis','Otwarty dziennik',days.some(d=>vuCount(d)>0)],
    ['water','Aqua','Woda zapisana w dzienniku',days.some(d=>vuWater(d)>0)],
    ['club','Odkrywca','Poznane różne aktywności',sports.size>=2],
    ['move','W ruchu','Pierwszy wpis aktywności',sports.size>0],
    ['camera','Reporter','Zdjęcie w dzienniku',days.some(d=>Object.values(d.meals||{}).some(m=>photosOf(m).length>0))],
    ['calendar','Mój kalendarz','Wpisy z różnych dni',days.filter(d=>vuCount(d)||vuMinutes(d)||vuWater(d)).length>=2]
  ];
  const completed=Object.entries(state.days||{}).filter(([k])=>k.endsWith('|'+cur().id)).filter(([k])=>dayCheck(cur().id,k.slice(0,10)).good).sort(([a],[b])=>b.localeCompare(a));
  const lv=vuLevel(), ch=vuChallenge(), streak=vuStreak();
  const span=Math.max(1,lv.to-lv.from), fill=lv.next?Math.round(100*(lv.p-lv.from)/span):100;
  const top=`<section class="vu-level"><div><small>POZIOM ${lv.n}</small><h2>${vuT(lv.name)}</h2></div><i>${vuIcon('bolt')}</i><div class="vu-level-bar"><span style="width:${fill}%"></span></div><p>${lv.next?`${lv.p} / ${lv.to} pkt do poziomu ${esc(tr(lv.next))}`:`${lv.p} pkt · najwyższy poziom`}</p></section>`+
    `<section class="vu-log vu-challenges"><h2>${vuT('Wyzwania')}</h2><div class="vu-log-row">${vuIcon('water')}<span><strong>${vuT(ch.title)}</strong><small>${ch.n} z ${ch.goal} w tym tygodniu${ch.done?' · ukończone':''}</small></span></div><div class="vu-log-row">${vuIcon('flame')}<span><strong>Seria 7 dni z monetą</strong><small>${Math.min(streak,7)} z 7${streak>=7?' · ukończone':''}</small></span></div><div class="vu-log-row">${vuIcon('move')}<span><strong>150 minut ruchu w tygodniu</strong><small>${Math.min(150,vuWeekDays().filter(k=>k<=dayKey()).reduce((a,k)=>a+vuMinutes(vuDayData(k)),0))} z 150 min</small></span></div></section>`+
    `<p class="vu-footnote">${vuT('Punkty: 2 za potwierdzony posiłek, 5 za pełną wodę, do 6 za ruch i 10 za monetę dnia.')}</p>`;
  return vuHeader('Vita Club','Twój poziom, wyzwania i kolekcja.')+top+
    ((vitaup.local||state.reward)?`<section class="vu-log"><h2>Monetki za nawyki</h2><p>${completed.length} dni z celem · ${Number(rw().perDay).toFixed(2)} zł za dzień</p><p>To motywacyjny licznik, bez wypłat.</p></section><section class="vu-log"><h2>Historia monet</h2>${completed.slice(0,30).map(([k])=>`<div class="vu-log-row"><i class="vu-day-coin" aria-hidden="true">zł</i><span>${esc(vuFormatDate(k.slice(0,10)))}</span><strong>${Number(rw().perDay).toFixed(2)} zł</strong></div>`).join('')||'<p>Moneta pojawi się po osiągnięciu pierwszego celu.</p>'}</section>`:'')+
    `<section class="vu-log"><h2>${vuT('Moja kolekcja')}</h2><div class="vu-badges">${badges.map(([ic,name,desc,on],i)=>`<article class="vu-badge ${on?'earned':'locked'}" style="--badge-h:${[65,192,258,104,34,205][i]}"><div class="vu-medal">${vuIcon(ic)}</div><strong>${vuT(name)}</strong><small>${vuT(desc)}</small><span>${on?vuT('Odkryto'):vuT('Do odkrycia')}</span></article>`).join('')}</div></section>`+
    `<p class="vu-footnote">${vuT('Odznaki nie oceniają wagi, kalorii ani ilości jedzenia.')}</p>`;
}

function vuMore(){
  return vuHeader('Moje VitaUp','Wszystkie Twoje funkcje w jednym miejscu.')+
    `<div class="vu-stack">${vuPage('progress','Twój tydzień','bolt')}${vuPage('move','Move Zone','move')}${vuPage('water','Hydro','water')}${vuPage('plan','Plan dnia','calendar')}${vuPage('club','Vita Club','club')}<button type="button" class="vu-link" data-tab="przepisy">${vuIcon('recipe')}<span><strong>${vuT('Dania dla mnie')}</strong><small>${vuT('Przepisy i pomysły')}</small></span>${vuIcon('chevron','vu-arrow')}</button><button type="button" class="vu-link" data-tab="sprawdz">${vuIcon('search')}<span><strong>${vuT('Sprawdź produkt')}</strong><small>${vuT('Zalecenia specjalisty')}</small></span>${vuIcon('chevron','vu-arrow')}</button><button type="button" class="vu-link" data-action="cal-peek">${vuIcon('calendar')}<span><strong>${vuT('Kalendarz')}</strong></span>${vuIcon('chevron','vu-arrow')}</button><button type="button" class="vu-link" data-action="open-settings">${vuIcon('family')}<span><strong>${vuT('Rodzina i ustawienia')}</strong></span>${vuIcon('chevron','vu-arrow')}</button></div>`;
}

function vuQuick(){
  const w=vuWritable();
  return vuHeader('Co dodajemy?','Jedno dotknięcie i gotowe.')+
    `<section class="vu-add-grid"><button type="button" class="vu-add-food" data-vu="page" data-page="${w?'add-meal':'food'}">${vuIcon('food')}<strong>${vuT('Posiłek')}</strong></button><button type="button" class="vu-add-water" data-vu="page" data-page="water">${vuIcon('water')}<strong>${vuT('Woda')}</strong></button><button type="button" data-vu="page" data-page="water">${vuIcon('water')}<strong>${vuT('Napój')}</strong></button><button type="button" class="vu-add-move" data-vu="page" data-page="move">${vuIcon('move')}<strong>${vuT('Ruch')}</strong></button></section>`+
    (w?`<section class="vu-one-tap"><small>${vuT('JEDNYM DOTKNIĘCIEM')}</small><div><button type="button" data-vu="water" data-delta="1">+1 ${vuT('szklanka')}</button><button type="button" data-vu="page" data-page="add-meal">${vuIcon('camera')}${vuT('Zdjęcie posiłku')}</button></div></section>`:'')+
    (!vuWritable()?`<p class="vu-footnote">${vuT('Zapisy w bazie ZDS są wyłączone w tej wersji testowej. W demo możesz sprawdzić dodawanie wpisów.')}</p>`:'');
}

function vitaupSportRender(){
  const pages={home:vuHome,food:vuFood,move:vuMove,water:vuHydro,plan:vuPlan,progress:vuProgress,club:vuClub,more:vuMore,quick:vuQuick,'add-meal':vuMealForm};
  return `<div class="vu-app">${(pages[vu.page]||vuHome)()}</div>`;
}

function vitaupSportRestoreNav(nav){
  if(nav?.dataset.vuNav==='1'&&vu.nav!==null){nav.innerHTML=vu.nav;delete nav.dataset.vuNav;}
}

function vitaupSportNav(nav){
  if(!nav||!vitaup.connected||parent)return;
  vu.nav=nav.innerHTML;nav.dataset.vuNav='1';
  const page=tab==='dzis'?vu.page:'more';
  const active=page==='add-meal'?'food':['water','move','plan','progress'].includes(page)?'more':page;
  const tabs=[['home','Dziś','home'],['food','Posiłki','food'],['quick','Dodaj','plus'],['club','Klub','club'],['more','Więcej','more']];
  nav.innerHTML=tabs.map(([id,label,ic])=>`<button type="button" class="${id==='quick'?'vu-nav-plus':''}" data-vu="page" data-page="${id}"${active===id?' aria-current="page"':''}>${vuIcon(ic)}<span>${vuT(label)}</span></button>`).join('');
}

function vuGo(page,keepEdit=false){
  if(!keepEdit)vu.edit=null;
  if(!['home','food','move','water','plan','progress','club','more','quick','add-meal'].includes(page))return;
  vu.notice='';vu.formToken++;vu.page=page;tab='dzis';addOpen=null;editOpen=null;
  render();window.scrollTo(0,0);
}

function vitaupSportClick(t){
  if(!vitaup.connected||parent&&t.dataset.vu!=='resolve-family')return;
  const a=t.dataset.vu;
  if(a==='page')return vuGo(t.dataset.page);
  if(a==='resolve')return vuResolveConflict(t.dataset.choice);
  if(a==='resolve-family')return vuResolveFamily(t.dataset.kind,t.dataset.choice);
  if(a==='family-import')return vuPickFamilyImport();
  if(a==='family-import-confirm')return vuConfirmFamilyImport();
  if(a==='family-import-cancel'){vuFamilyImportPreview=null;return render();}
  if(a==='date'){
    const date=t.dataset.date;
    if(/^\d{4}-\d{2}-\d{2}$/.test(date||'')&&date<=dayKey()){
      vu.edit=null;vu.notice='';vu.formToken++;openJournalDate(date);
    }
    return;
  }
  if(a==='filter'){
    const f=t.dataset.filter;
    if(!['all','outside','home','water','school'].includes(f))return;
    vu.filter=f;
    if(f!=='all'&&!VU_ACTS.some(x=>x[0]===vu.sport&&x[2]===f)){
      const first=VU_ACTS.find(x=>x[2]===f);if(first){vu.sport=first[0];vu.duration=first[3];}
    }
    return render();
  }
  if(a==='sport'){
    const s=VU_ACTS.find(x=>x[0]===t.dataset.name);if(!s)return;
    vu.sport=s[0];vu.duration=s[3];return render();
  }
  if(!vuWritable())return;
  if(a==='plan-meal'){if(!MEALS.some(x=>x[0]===t.dataset.key))return;vu.planMeal=t.dataset.key;return render();}
  if(a==='plan-cancel'){vu.planMeal=null;return render();}
  if(a==='meal'){
    if(!MEALS.some(x=>x[0]===t.dataset.key))return;
    vu.edit=null;vu.meal=t.dataset.key;return vuGo('add-meal');
  }
  if(a==='local-backup'&&vitaup.local)return vuExport();
  if(a==='local-import'&&vitaup.local)return vuPickBackup();
  if(a==='local-restore'&&vitaup.local)return vuRestoreBackup();
  if(a==='local-undo'&&vitaup.local)return vuUndoBackup();
  if(a==='local-cancel'&&vitaup.local){vuBackupPreview=null;return render();}
  if(a==='local-reset'&&vitaup.local)return vuResetLocal();
  const before=JSON.parse(JSON.stringify(state));
  const d=day();
  if(a==='toggle-meal'){
    const key=t.dataset.key;if(!MEALS.some(x=>x[0]===key))return;
    const m=meal(d,key);m.done=!m.done;if(m.done)m.sportTime=vuLocalTime();
  }else if(a==='water'){
    const delta=Number(t.dataset.delta);if(![-1,1].includes(delta))return;
    d.water=Math.max(0,vuWater(d)+delta);
  }else if(a==='remove-meal'){
    const key=t.dataset.key;if(!MEALS.some(x=>x[0]===key))return;
    delete d.meals[key];
  }else if(a==='remove-photo'){
    const m=d.meals[t.dataset.key],i=Number(t.dataset.index);if(!m||!Number.isInteger(i)||i<0||i>=photosOf(m).length)return;
    m.photos=photosOf(m).filter((_,j)=>j!==i);delete m.photo;if(!m.photos.length&&!m.items.length)m.done=false;
  }else if(a==='edit-meal'||a==='edit-activity'||a==='edit-drink'){
    const kind=a.slice(5);const key=t.dataset.key;const index=Number(t.dataset.index);const row=kind==='meal'?d.meals[key]:(kind==='activity'?d.activities:d.drinks)?.[index];if(!row)return;
    vu.edit={kind,key,index,row};if(kind==='meal'){vu.meal=key;return vuGo('add-meal',true);}if(kind==='activity'){vu.duration=Number(row.min)||30;return vuGo('move',true);}return vuGo('water',true);
  }else if(a==='remove-activity'||a==='remove-drink'){
    const list=a==='remove-activity'?d.activities:d.drinks, i=Number(t.dataset.index);
    if(!Array.isArray(list)||!Number.isInteger(i)||i<0||i>=list.length)return;
    list.splice(i,1);
  }else return;
  d.u=Date.now();if(!vuPersist(before)){state=before;vu.notice=tr('Brak miejsca lub nierozwiązany konflikt. Zmiana nie została zapisana.');}else vu.notice=tr(vitaup.local?'Zapisano na urządzeniu.':vitaup.demo?'Zmieniono wpis.':'Wpis czeka na synchronizację.');render();
}

function vitaupSportInput(t){
  if(!['vu-duration','vu-duration-number'].includes(t.id))return false;
  const n=Number(t.value);
  if(!Number.isInteger(n)||n<5||n>180)return true;
  vu.duration=n;
  const out=document.getElementById('vu-minutes');if(out)out.value=`${vu.duration} min`;
  const other=document.getElementById(t.id==='vu-duration'?'vu-duration-number':'vu-duration');if(other)other.value=String(vu.duration);
  return true;
}

function vuValidTime(t){return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t||'');}

function vuPhoto(file){
  if(!file||!file.size)return Promise.resolve(null);
  if(file.size>15*1024*1024||!/^image\//.test(file.type))return Promise.reject(new Error('Wybierz zdjęcie do 15 MB.'));
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      try{
        const s=Math.min(1,480/Math.max(img.width,img.height)), c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        resolve({src:c.toDataURL('image/jpeg',.72),at:Date.now()});
      }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Nie udało się odczytać zdjęcia.'));};
    img.src=url;
  });
}

async function vitaupSportSubmit(form){
  if(form?.dataset?.vuForm==='family-reward'&&parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true){
    const amount=Number(new FormData(form).get('amount'));
    if(!Number.isFinite(amount)||amount<0||amount>100){form.querySelector('[role=alert]').textContent='Podaj kwotę od 0 do 100 zł.';return;}
    const before=JSON.parse(JSON.stringify(state));rw().perDay=amount;
    if(!vuPersistFamily('reward',before)){state=before;form.querySelector('[role=alert]').textContent='Nie udało się zapisać zasad.';return;}
    vu.notice='Zasada czeka na synchronizację.';return render();
  }
  if(!vitaup.connected||!vuWritable()||parent||!form?.dataset?.vuForm)return;
  const data=new FormData(form), kind=form.dataset.vuForm, name=String(data.get('name')||'').trim(), time=String(data.get('time')||'');
  const error=form.querySelector('.vu-form-error'), button=form.querySelector('[type=submit]');
  const fail=(msg)=>{if(error)error.textContent=tr(msg);};
  if(kind==='settings')return vuSaveSettings(data,fail);
  if(kind==='plan'&&vu.planMeal){
    if(name.length>160)return fail('Plan może mieć najwyżej 160 znaków.');
    const before=JSON.parse(JSON.stringify(state)),slot=journalKey()+'|'+vu.planMeal;
    if(name)state.plan[slot]=[{name}];else delete state.plan[slot];
    if(!(vitaup.local?vuPersist():vitaup.demo?true:vuPersistFamily('plan',before))){state=before;return fail('Nie udało się zachować planu.');}
    vu.planMeal=null;vu.notice=vitaup.local?'Plan zapisany na urządzeniu.':vitaup.demo?'Plan zapisany w demo.':'Plan czeka na synchronizację.';return render();
  }
  if(!vuValidTime(time))return fail('Podaj poprawną godzinę.');
  if(button?.disabled)return;
  const before=JSON.parse(JSON.stringify(state));
  const originalState=state, originalDate=journalKey(), profile=cur().id, token=++vu.formToken;
  if(button)button.disabled=true;
  try{
    if(kind==='meal'){
      const key=String(data.get('meal')||'');
      if(!MEALS.some(x=>x[0]===key)||name.length>160)return fail('Sprawdź nazwę i rodzaj posiłku.');
      const photo=await vuPhoto(data.get('photo'));
      if(!name&&!photo&&!(vu.edit?.kind==='meal'&&photosOf(vu.edit.row).length))return fail('Wpisz nazwę lub dodaj zdjęcie.');
      // Po oczekiwaniu na plik ponownie sprawdź sesję, profil, datę i trasę.
      if(!vuWritable()||!vitaup.connected||parent||state!==originalState||cur().id!==profile||journalKey()!==originalDate||vu.formToken!==token)return;
      const d=day(originalDate,profile), m=meal(d,key);
      if(vu.edit?.kind==='meal'){const old=vu.edit.key;if(old!==key)return fail('Podczas edycji zachowaj rodzaj posiłku.');m.items=[];}
      if(name)m.items.push({name,kid:true,sportTime:time});
      if(photo){m.photos=photosOf(m).concat(photo);delete m.photo;}
      m.done=true;m.sportTime=time;d.u=Date.now();vu.page='food';
    }else if(kind==='activity'){
      const min=Number(form.querySelector('#vu-duration-number')?.value||data.get('minutes'));
      if(!name||name.length>100||!Number.isInteger(min)||min<5||min>180)return fail('Podaj aktywność i poprawny czas.');
      const d=day(originalDate,profile);const entry={name,min,sportTime:time};if(vu.edit?.kind==='activity')d.activities[vu.edit.index]=entry;else (d.activities||=[]).push(entry);d.u=Date.now();vu.page='move';
    }else if(kind==='drink'){
      const ml=Number(data.get('ml'));
      if(!name||name.length>100||!Number.isInteger(ml)||ml<1||ml>3000)return fail('Podaj napój i poprawną ilość.');
      const d=day(originalDate,profile);const entry={id:'wlasny',name,ml,kid:true,sportTime:time};if(vu.edit?.kind==='drink')d.drinks[vu.edit.index]=entry;else (d.drinks||=[]).push(entry);d.u=Date.now();vu.page='water';
    }else return;
    if(!vuPersist(before)){state=before;return fail('Brak miejsca lub nierozwiązany konflikt. Wpis nie został zapisany.');}
    vu.edit=null;vu.notice=tr(vitaup.local?'Zapisano na urządzeniu.':vitaup.demo?'Zapisano w demo.':'Wpis czeka na synchronizację.');render();
  }catch(e){fail(e.message||'Nie udało się zapisać wpisu.');}
  finally{if(button)button.disabled=false;}
}

function vitaupSportFamilyOverview(){
  const d=day(dayKey(),cur().id);
  return `<section class="vu-family-summary"><small>FAMILY HUB</small><h2>${vuT('Dzisiejszy podgląd')}</h2><div class="vu-family-row">${vuIcon('food')}<span>${vuT('Posiłki')}</span><strong>${vuCount(d)} / ${MEALS.length}</strong></div><div class="vu-family-row">${vuIcon('water')}<span>${vuT('Nawodnienie')}</span><strong>${vuWater(d)} ${vuT('szklanek')}</strong></div><div class="vu-family-row">${vuIcon('move')}<span>${vuT('Aktywność')}</span><strong>${vuMinutes(d)} min</strong></div></section>`;
}

/* Lokalny dziennik: nigdy nie używa magazynu ZDS ani transportu Supabase. */
const VU_LOCAL='vitaup.local.v1', VU_MODE='vitaup.mode.v1';
let vuIntro = null;
let vuLocalFileQueue=Promise.resolve();
function vuNativeStore(){return typeof window!=='undefined'&&window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.VitaUpBackup;}
function vuMirrorLocal(json){
  const native=vuNativeStore();if(!native)return;
  vuLocalFileQueue=vuLocalFileQueue.catch(()=>{}).then(()=>native.saveLocal({json})).catch(()=>{
    if(vitaup.local){vu.notice='Plik lokalny nie został zapisany. Eksportuj kopię w Ustawieniach.';render();}
  });
}
function vuIntroSubmit(form) {
  const data = new FormData(form), name = String(data.get('name') || '').trim();
  const gender = String(data.get('gender') || '');
  if (!name || name.length > 60 || !['Dziewczyna', 'Chłopiec'].includes(gender)) {
    form.querySelector('[role=alert]').textContent = 'Wpisz imię i wybierz profil.';
    return;
  }
  vuIntro = { name, gender };
  vitaup.screen = 'intro';
  render();
}
function vuFamilyWritable(){return window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true&&vitaup.connected&&!vitaup.local&&!vitaup.demo&&!parent&&
  (cur().id===state.meId||!vitaup.deviceKey&&state.fam?.role==='rodzic');}
function vuWritable(){return vitaup.demo||vitaup.local||vuFamilyWritable();}
const vuQueueKey=()=>`vitaup.pending.${state.meId}`;
let vuFlushing=false;
function vuQueue(){try{return JSON.parse(localStorage.getItem(vuQueueKey())||'{}');}catch(e){return {};}}
const vuFamilyQueueKey=()=>`vitaup.family.pending.${state.meId}`;
function vuFamilyQueue(){try{return JSON.parse(localStorage.getItem(vuFamilyQueueKey())||'{}');}catch(e){return {};}}
function vuPersistFamily(kind,before){
  if(!(kind==='reward'?parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true:vuFamilyWritable())||!['plan','reward'].includes(kind))return false;
  const queue=vuFamilyQueue(), prior=before||state;
  if(queue[kind]?.conflict)return false;
  const data=kind==='plan'?state.plan:state.reward;
  queue[kind]||={expected:prior.familyVersions?.[kind==='reward'?'prof':'plan']||null,
    base:kind==='plan'?prior.familyBase?.plan||{}:prior.reward||{}};
  queue[kind].data=JSON.parse(JSON.stringify(data));
  try{localStorage.setItem(vuFamilyQueueKey(),JSON.stringify(queue));void vuFlushPending();return true;}catch(e){return false;}
}
function vuCore(d){return {meals:d?.meals||{},water:d?.water||0,drinks:d?.drinks||[],activities:d?.activities||[]};}
function vuOverlayPending(){
  const queue=vuQueue();
  for(const [key,entry] of Object.entries(queue)){
    const [iso,member]=key.split('|');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||!state.profiles.some(p=>p.id===member)||!entry?.data)continue;
    state.days[key]={...entry.data,u:Date.now()};
  }
  const family=vuFamilyQueue();
  if(family.plan?.data)state.plan=family.plan.data;
  if(state.fam?.role==='rodzic'&&family.reward?.data)state.reward=family.reward.data;
}
async function vuFlushPending(){
  if(window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE!==true||vuFlushing||!vitaup.connected||vitaup.local||vitaup.demo||!navigator.onLine)return;
  vuFlushing=true;
  try{
    for(const [key,entry] of Object.entries(vuQueue())){
      const [iso,member]=key.split('|');
      if(!state.profiles.some(p=>p.id===member)||entry.conflict)continue;
      let reply;
      try{reply=vitaup.deviceKey?await ZdsSync.vitaUpWriteChildDay(vitaup.deviceKey,iso,entry.expected,entry.data)
        :await ZdsSync.vitaUpWriteDay(member,iso,entry.expected,entry.data);}
      catch(e){vu.notice='Zmiany czekają na synchronizację z ZDS.';break;}
      const queue=vuQueue(), current=queue[key];if(!current)continue;
      if(reply?.status==='saved'){
        if(JSON.stringify(current.data)===JSON.stringify(entry.data)){
          delete queue[key];state.dayVersions[key]=reply.updated_at;
          if(state.days[key])state.days[key].u=Date.parse(reply.updated_at)||Date.now();
        }
        else{current.expected=reply.updated_at;current.base=entry.data;}
      }else if(reply?.status==='conflict'){
        const merged=VitaUpData.mergeDay(entry.base,entry.data,reply.data||{meals:{},water:0});
        current.expected=reply.updated_at;current.base=reply.data;
        state.dayVersions[key]=reply.updated_at;
        if(merged.conflicts.length){current.conflict={data:reply.data,updated_at:reply.updated_at,fields:merged.conflicts};vu.notice='Konflikt zmian w dzienniku. Wybierz wersję przed dalszą synchronizacją.';}
        else{current.data=merged.data;state.days[key]={...merged.data,u:Date.now()};}
      }else{vu.notice='Nieznana odpowiedź synchronizacji. Wpis zachowano na urządzeniu.';break;}
      try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się potwierdzić synchronizacji na urządzeniu.';break;}
    }
    for(const [kind,entry] of Object.entries(vuFamilyQueue())){
      if(!['plan','reward'].includes(kind)||entry.conflict||kind==='reward'&&state.fam?.role!=='rodzic')continue;
      let reply;
      try{reply=vitaup.deviceKey?await ZdsSync.vitaUpWriteChildPlan(vitaup.deviceKey,entry.expected,entry.data)
        :await ZdsSync.vitaUpWriteFamily(kind,state.fam.id,entry.expected,entry.data);}
      catch(e){vu.notice='Plan lub zasady nagród czekają na synchronizację.';break;}
      const queue=vuFamilyQueue(),current=queue[kind];if(!current)continue;
      if(reply?.status==='saved'){
        state.familyVersions[kind==='reward'?'prof':'plan']=reply.updated_at;
        if(kind==='plan')state.familyBase.plan=entry.data;
        if(JSON.stringify(current.data)===JSON.stringify(entry.data))delete queue[kind];
        else{current.expected=reply.updated_at;current.base=entry.data;}
      }else if(reply?.status==='conflict'){
        const remote=kind==='plan'?reply.data||{}:reply.reward||{};
        const merged=kind==='plan'?VitaUpData.mergePlan(entry.base,entry.data,remote):{data:entry.data,conflicts:['reward']};
        current.expected=reply.updated_at;current.base=remote;
        if(merged.conflicts.length){current.conflict={data:remote,updated_at:reply.updated_at};vu.notice='Konflikt planu lub zasad nagród. Wybierz wersję.';}
        else{current.data=merged.data;state.plan=merged.data;}
      }else{vu.notice='Nieznana odpowiedź synchronizacji planu.';break;}
      try{localStorage.setItem(vuFamilyQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się potwierdzić synchronizacji planu.';break;}
    }
  }finally{vuFlushing=false;render();}
}
async function vuResolveFamily(kind,choice){
  if(!['plan','reward'].includes(kind)||!['server','mine'].includes(choice))return;
  const queue=vuFamilyQueue(),item=queue[kind];if(!item?.conflict)return;
  if(choice==='mine'&&!await askConfirm({title:'Zachować swoją wersję?',text:'Zmiany ZDS w planie lub zasadach nagród zostaną zastąpione.',yes:'Zachowaj moją wersję'}))return;
  if(choice==='server'){
    if(kind==='plan')state.plan=item.conflict.data;else state.reward=item.conflict.data;
    state.familyVersions[kind==='reward'?'prof':'plan']=item.conflict.updated_at;
    if(kind==='plan')state.familyBase.plan=item.conflict.data;
    delete queue[kind];
  }else{item.expected=item.conflict.updated_at;item.base=item.conflict.data;delete item.conflict;}
  try{localStorage.setItem(vuFamilyQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się zapisać decyzji.';return render();}
  vu.notice='';render();if(choice==='mine')void vuFlushPending();
}
async function vuResolveConflict(choice){
  const key=journalKey()+'|'+cur().id,queue=vuQueue(),item=queue[key];
  if(!item?.conflict)return;
  if(choice==='mine'&&!await askConfirm({title:'Zachować swój wpis?',text:'Twoja wersja zastąpi bieżące zmiany ZDS w tym dniu.',yes:'Zachowaj moją wersję'}))return;
  if(choice==='server'){state.days[key]={...item.conflict.data,u:Date.parse(item.conflict.updated_at)||0};state.dayVersions[key]=item.conflict.updated_at;delete queue[key];}
  else{item.expected=item.conflict.updated_at;item.base=item.conflict.data;delete item.conflict;}
  try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się zapisać decyzji.';return render();}
  vu.notice='';render();if(choice==='mine')void vuFlushPending();
}
function vuPersist(before){
  if(vuFamilyWritable()){
    const key=journalKey()+'|'+cur().id, prior=before?.days?.[key], queue=vuQueue();
    if(queue[key]?.conflict){vu.notice='Rozwiąż konflikt przed kolejną zmianą.';return false;}
    const base=prior?vuCore(prior):{meals:{},water:0,drinks:[],activities:[]};
    queue[key]||={expected:before?.dayVersions?.[key]||null,base};
    queue[key].data=vuCore(state.days[key]);
    try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));void vuFlushPending();return true;}catch(e){return false;}
  }
  if(!vitaup.local)return true;
  try{const json=JSON.stringify({format:1,updatedAt:Date.now(),state});localStorage.setItem(VU_LOCAL,json);vuMirrorLocal(json);return true;}catch(e){return false;}
}
async function vuStartLocal(){
  let stored;
  try{
    const raw=localStorage.getItem(VU_LOCAL);
    let data=raw?JSON.parse(raw):null;
    const native=vuNativeStore();const file=await native?.readLocal();
    if(file?.json){const fromFile=JSON.parse(file.json);if(!data||Number(fromFile.updatedAt||0)>Number(data.updatedAt||0))data=fromFile;}
    if(data){if(data.format!==1||!data.state||!Array.isArray(data.state.profiles)||data.state.profiles.length!==1||data.state.profiles[0].id!=='local-user'||!data.state.days||data.state.fam)throw Error('Nieprawidłowy lokalny dziennik');vuValidateBackup({app:'VitaUp',format:1,state:data.state});stored=data.state;}
  }
  catch(e){vitaup.message='Nie można odczytać lokalnego dziennika. Dane nie zostały nadpisane.';return render();}
  vitaupClear();
  const profile={id:'local-user',name:vuIntro?.name || 'Mój profil',gender:vuIntro?.gender || '',role:'dorosły',kcal:0};
  state={...state,profiles:[profile],current:profile.id,meId:profile.id,sound:'off',reward:{perDay:1,bonus:0,crit:{meals:true,water:true,clean:false,move:true,photo:false},mealsMin:3,waterMin:6,moveMin:20,swapOn:false,start:dayKey(),paid:0,manual:{}},...stored,fam:null,synced:{}};
  if(!stored){state.theme=profile.gender==='Dziewczyna'?'blush':'sport';vitaupSaveTheme(state.theme);}
  if(!vitaupThemes.some(([id])=>id===state.theme))state.theme='sport';
  vitaup.local=true;vitaup.connected=true;
  vuIntro=null;
  if(!vuPersist()){vitaupClear();vitaup.message='Pamięć urządzenia jest niedostępna.';return render();}
  try{localStorage.setItem(VU_MODE,'local');}catch(e){vitaup.message='Nie udało się zapamiętać trybu.';}
  render();
}
function vuLocalWelcome(){
  if (vitaup.screen === 'intro' && vuIntro) return '<div class="vu-onboard vu-onboard-plan"><button type="button" class="vu-skip" data-action="vitaup-intro-back">← Wróć do profilu</button><main><h1>Cześć, '+esc(vuIntro.name)+'! 👋</h1><h2>Twój codzienny plan<br>na <em>energię i formę</em></h2><div class="vu-intro-cards">'+[['food','Posiłki','Jedz regularnie i zdrowo'],['water','Woda','Nawadniaj organizm'],['move','Ruch','Bądź aktywny każdego dnia'],['club','Motywacja','Realizuj cele i buduj nawyki']].map(([icon,title,sub])=>'<div class="vu-intro-card">'+vuIcon(icon)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span></div>').join('')+'</div></main><footer><p class="vu-intro-step">Krok 2 z 2 · Twój plan</p><button type="button" class="vu-primary" data-action="vitaup-intro-start">Zaczynam →</button><button type="button" class="ghost" data-action="vitaup-show-login">Masz już konto? Zaloguj się</button></footer></div>';
  return '<div class="vu-onboard"><main><img class="vu-onboard-logo" src="icons/icon-512.png" alt="VitaUp"><h1>Witaj w <em>VitaUp</em></h1><p>Zdrowe nawyki · Energia · Motywacja</p><img class="vu-onboard-people" src="icons/vitaup-onboarding-characters.webp" alt="Rysunkowe postacie dziewczyny i chłopca"><h2>Wybierz profil i wpisz swoje imię</h2><p>aby dopasować aplikację do Ciebie.</p><form id="vitaup-intro"><fieldset><legend>Wybierz profil</legend><label><input type="radio" name="gender" value="Dziewczyna" required><span><b aria-hidden="true">♀</b><small>Dziewczyna</small></span></label><label><input type="radio" name="gender" value="Chłopiec" required><span><b aria-hidden="true">♂</b><small>Chłopiec</small></span></label></fieldset><label class="vu-intro-name">Jak masz na imię?<input name="name" maxlength="60" autocomplete="given-name" required placeholder="Twoje imię"></label><small>Dane zostaną tylko na tym urządzeniu. Kopię JSON zapiszesz w Plikach.</small><p role="alert"></p><button type="submit" class="vu-primary"'+(!vitaup.ready?' disabled':'')+'>Dalej →</button></form></main><footer><p class="vu-intro-step">Krok 1 z 2 · Wybierz profil</p><button type="button" class="ghost" data-action="vitaup-show-login">Masz już konto? Zaloguj się</button></footer></div>';
}
function vuLocalSettings(){
  const p=cur();
  return '<header class="demo-settings-head"><h1>Mój profil</h1><p>Tryb samodzielny · bez synchronizacji</p></header><form class="vu-form" data-vu-form="settings"><label>Nazwa profilu<input name="name" maxlength="60" required value="'+esc(p.name)+'"></label><h2>Moja motywacja</h2><label>Kwota za osiągnięty dzień (zł)<input type="number" name="reward" min="0" max="100" step="0.01" value="'+esc(String(state.reward?.perDay??1))+'" required></label><p>Kwota jest Twoją zasadą motywacji, nie wypłatą.</p><h2>Godziny posiłków</h2>'+MEALS.map(([k,n,t])=>'<label>'+vuT(n)+'<input type="time" name="time-'+k+'" value="'+esc(state.mealTimes?.[k]||t.padStart(5,'0'))+'" required></label>').join('')+'<p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">Zapisz ustawienia</button></form><section class="card"><h2>Wygląd</h2><div class="chips">'+vitaupThemes.map(([id,n])=>'<button type="button" class="chip" data-action="theme" data-v="'+id+'" aria-pressed="'+(state.theme===id)+'">'+vuT(n)+'</button>').join('')+'</div></section><section class="card"><h2>Moje dane</h2><p>Dane lokalne nie są kopiowane do rodziny. Kopię możesz zapisać w Plikach.</p><button type="button" class="vu-secondary" data-vu="local-backup">Eksportuj kopię JSON</button><button type="button" class="vu-secondary" data-vu="local-import">Wczytaj kopię VitaUp / ZDS</button>'+vuBackupCard()+'<button type="button" class="vu-secondary" data-vu="local-reset">Usuń lokalne dane</button></section><section class="card"><h2>Połączenie z rodziną</h2><p>Na razie tylko odczyt ZDS. Twoje lokalne wpisy pozostaną oddzielne.</p><button type="button" class="vu-secondary" data-action="vitaup-logout">Wróć do ekranu startowego</button></section>'+(vu.notice?'<p role="status">'+esc(vu.notice)+'</p>':'');
}
function vuSaveSettings(data,fail){
  if(!vitaup.local)return;
  const name=String(data.get('name')||'').trim(),times=Object.fromEntries(MEALS.map(([k])=>[k,String(data.get('time-'+k)||'')]));
  if(!name||name.length>60||Object.values(times).some(t=>!vuValidTime(t)))return fail('Sprawdź nazwę i godziny.');
  const ordered=MEALS.map(([k])=>times[k]);if(ordered.some((t,i)=>i>0&&t<=ordered[i-1]))return fail('Godziny muszą być w kolejności.');
  const amount=Number(data.get('reward'));if(!Number.isFinite(amount)||amount<0||amount>100)return fail('Podaj kwotę od 0 do 100 zł.');
  const before=JSON.parse(JSON.stringify(state));cur().name=name;state.mealTimes=times;rw().perDay=amount;
  if(!vuPersist()){state=before;return fail('Nie udało się zapisać ustawień.');}vu.notice='Zapisano ustawienia.';render();
}
async function vuExport(){
  if(!vitaup.local)return;
  const native=window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.VitaUpBackup;
  if(native){try{await native.export({json:JSON.stringify(vuBackupPayload())});}catch(e){vu.notice='Nie udało się wyeksportować kopii: '+e.message;render();}return;}
  const file=new File([JSON.stringify(vuBackupPayload())],'vitaup-local-backup.json',{type:'application/json'});
  try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){if(e.name!=='AbortError'){vu.notice='Nie udało się wyeksportować kopii.';render();}}
}
async function vuResetLocal(){
  if(!vitaup.local)return;
  if(!await askConfirm({title:'Usunąć lokalne dane?',text:'Wszystkie wpisy na tym urządzeniu zostaną usunięte. ZDS pozostanie bez zmian. Najpierw zapisz kopię.',yes:'Usuń'}))return;
  if(!vitaup.local)return;try{await vuLocalFileQueue;await vuNativeStore()?.removeLocal();localStorage.removeItem(VU_LOCAL);localStorage.removeItem(VU_MODE);vitaupClear();render();}catch(e){vu.notice='Nie udało się usunąć danych.';render();}
}

// Import never calls the legacy restore/sync path or writes zds.v1.
const VU_SAFE='vitaup.local.before-restore.v1';
let vuBackupPreview=null;
function vuBackupPayload(){return {app:'ZdrowieDietaSport',source:'VitaUp-local',format:1,createdAt:new Date().toISOString(),state:JSON.parse(JSON.stringify(state))};}
function vuValidateBackup(o){
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const fail=()=>{throw Error('Nieprawidłowa lub nieobsługiwana kopia (wymagany format 1).');};
  if(!obj(o)||!['VitaUp','ZdrowieDietaSport'].includes(o.app)||o.format!==1||!obj(o.state))fail();
  // Reject prototype keys even inside nested records before copying anything.
  const visit=(x,depth=0)=>{if(depth>40)fail();if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){if(['__proto__','prototype','constructor'].includes(k))fail();visit(v,depth+1);}};visit(o);
  const st=o.state;
  if(!Array.isArray(st.profiles)||!st.profiles.length||!obj(st.days))fail();
  const ids=new Set();
  for(const p of st.profiles){if(!obj(p)||typeof p.id!=='string'||!p.id||p.id.includes('|')||ids.has(p.id)||typeof p.name!=='string')fail();ids.add(p.id);}
  for(const [k,d] of Object.entries(st.days)){
    const parts=k.split('|');if(parts.length!==2||!/^\d{4}-\d{2}-\d{2}$/.test(parts[0])||!ids.has(parts[1])||!obj(d)||!obj(d.meals))fail();
    for(const key of ['activities','drinks'])if(d[key]!==undefined&&(!Array.isArray(d[key])||d[key].some(x=>!obj(x)||typeof x.name!=='string')))fail();
    for(const m of Object.values(d.meals)){
      if(!obj(m))fail();
      if(m.items!==undefined&&(!Array.isArray(m.items)||m.items.some(x=>!obj(x)||typeof x.name!=='string')))fail();
      if(m.photos!==undefined&&(!Array.isArray(m.photos)||m.photos.some(x=>!obj(x)||typeof x.src!=='string'||!/^data:image\/(jpeg|png|webp);base64,/.test(x.src))))fail();
    }
  }
  if(st.mealTimes!==undefined&&(!obj(st.mealTimes)||Object.values(st.mealTimes).some(x=>!/^\d{1,2}:\d{2}$/.test(x)||!vuValidTime(x.padStart(5,'0')))))fail();
  return o;
}
function vuImportState(o,id){
  vuValidateBackup(o);
  const source=o.state,profile=source.profiles.find(p=>p.id===id);
  if(!profile)throw Error('Wybierz profil z kopii.');
  // Full round-trip for our local format. ZDS imports only the selected journal,
  // profile and meal times: shared family/medical/auth state is not imported.
  const local=(o.source==='VitaUp-local'||o.app==='VitaUp')&&source.profiles.length===1&&id==='local-user'&&!source.fam;
  const next=local?JSON.parse(JSON.stringify(source)):vitaupEmpty();
  next.profiles=[{...JSON.parse(JSON.stringify(profile)),id:'local-user'}];
  next.current=next.meId='local-user';next.fam=null;next.synced={};next.famBase={};
  next.days=Object.fromEntries(Object.entries(source.days).filter(([k])=>k.split('|')[1]===id).map(([k,v])=>[k.slice(0,10)+'|local-user',JSON.parse(JSON.stringify(v))]));
  if(source.mealTimes)next.mealTimes={...source.mealTimes};
  return next;
}
let vuFamilyImportPreview=null;
function vuFamilyImportRows(source,target){
  const rows=[];let skipped=0;
  for(const [key,value] of Object.entries(source.days)){
    if(!/^\d{4}-\d{2}-\d{2}\|local-user$/.test(key))continue;
    const dst=key.slice(0,10)+'|'+target;
    // A recorded day or a server version is never replaced by an imported day.
    if(state.days[dst]||state.dayVersions?.[dst]||vuQueue()[dst]){skipped++;continue;}
    rows.push([dst,vuCore(value)]);
  }
  return {rows,skipped};
}
function vuFamilyImportCard(){
  if(!vuFamilyWritable()||vitaup.deviceKey)return '';
  let html='<section class="card"><h2>Wgraj lokalny dziennik</h2><p>Po założeniu konta wyeksportuj kopię JSON na poprzednim urządzeniu i wybierz ją tutaj. Wpisy z zajętych dni pozostają bez zmian.</p><button type="button" class="vu-secondary" data-vu="family-import">Wybierz plik VitaUp JSON</button>';
  if(vuFamilyImportPreview){
    const allowed=state.fam?.role==='rodzic'?state.profiles:state.profiles.filter(p=>p.id===state.meId);
    const target=document.getElementById('vu-family-target')?.value||allowed[0]?.id;
    const stats=target?vuFamilyImportRows(vuFamilyImportPreview.data.state,target):{rows:[],skipped:0};
    html+='<div class="vu-form"><p>Plik: '+esc(vuFamilyImportPreview.name)+'. Wybierz profil docelowy. Nowe dni: '+stats.rows.length+', pominięte zajęte dni: '+stats.skipped+'. Kwoty i zasady rodziny pozostają bez zmian.</p><label>Profil<select id="vu-family-target">'+allowed.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===target?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label><button type="button" class="vu-primary" data-vu="family-import-confirm"'+(!stats.rows.length?' disabled':'')+'>Wgraj '+stats.rows.length+' dni</button><button type="button" class="ghost" data-vu="family-import-cancel">Anuluj</button></div>';
  }
  return html+'</section>';
}
function vuPickFamilyImport(){
  if(!vuFamilyWritable()||vitaup.deviceKey)return;
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;document.body.appendChild(input);
  input.addEventListener('cancel',()=>input.remove(),{once:true});
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];input.remove();if(!file)return;
    try{
      if(file.size>20*1024*1024)throw Error('Plik jest za duży (maks. 20 MB).');
      const data=vuValidateBackup(JSON.parse(await file.text()));
      if(data.source!=='VitaUp-local'||data.state.profiles.length!==1||data.state.profiles[0].id!=='local-user'||data.state.fam)throw Error('Wybierz kopię wyeksportowaną z trybu lokalnego VitaUp.');
      vuFamilyImportPreview={data,name:file.name};vu.notice='';
    }catch(e){vuFamilyImportPreview=null;vu.notice='Nie można wczytać pliku: '+e.message;}
    render();
  },{once:true});input.click();
}
async function vuConfirmFamilyImport(){
  if(!vuFamilyWritable()||vitaup.deviceKey||!vuFamilyImportPreview)return;
  const preview=vuFamilyImportPreview,target=document.getElementById('vu-family-target')?.value;
  const allowed=state.fam?.role==='rodzic'?state.profiles:state.profiles.filter(p=>p.id===state.meId);
  if(!allowed.some(p=>p.id===target))return;
  const {rows,skipped}=vuFamilyImportRows(preview.data.state,target);
  if(!rows.length)return;
  if(!await askConfirm({title:'Wgrać lokalne wpisy?',text:'Dodamy '+rows.length+' nowych dni do profilu '+allowed.find(p=>p.id===target).name+'. Pominiemy '+skipped+' zajętych dni. Lokalny plik pozostanie bez zmian.',yes:'Wgraj dni'}))return;
  if(!vuFamilyWritable()||vuFamilyImportPreview!==preview)return;
  // Persist the outbound queue before showing imported entries. The queue's
  // expected null version lets server-side version checks reject races.
  const fresh=vuFamilyImportRows(preview.data.state,target),queue=vuQueue();
  for(const [key,data] of fresh.rows)queue[key]={expected:null,base:{meals:{},water:0,drinks:[],activities:[]},data};
  try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));}
  catch(e){vu.notice='Nie ma miejsca na zapis importu. Nic nie wgrano.';return render();}
  for(const [key,data] of fresh.rows)state.days[key]={...data,u:Date.now()};
  vuFamilyImportPreview=null;vu.notice='Dodano '+fresh.rows.length+' dni. Synchronizacja rozpocznie się po połączeniu z ZDS.';render();void vuFlushPending();
}
function vuBackupCard(){
  let safe=false;try{safe=!!localStorage.getItem(VU_SAFE);}catch(e){}
  let h=safe?'<button type="button" class="vu-secondary" data-vu="local-undo">Cofnij ostatnie przywrócenie</button>':'';
  if(vuBackupPreview)h+='<div class="vu-form"><p>Kopia: '+esc(vuBackupPreview.name)+'. Wybierz profil. Import ZDS obejmuje jego dziennik i godziny posiłków; nie obejmuje danych wspólnych ani prywatnych notatek rodziny.</p><label>Profil<select id="vu-backup-profile">'+vuBackupPreview.data.state.profiles.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' ('+Object.keys(vuBackupPreview.data.state.days).filter(k=>k.split('|')[1]===p.id).length+' dni)</option>').join('')+'</select></label><button type="button" class="vu-secondary" data-vu="local-restore">Przywróć wybrany profil</button><button type="button" class="ghost" data-vu="local-cancel">Anuluj</button></div>';
  return h;
}
function vuPickBackup(){
  if(!vitaup.local)return;
  const original=state,input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;document.body.appendChild(input);
  input.addEventListener('cancel',()=>input.remove(),{once:true});
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];input.remove();if(!file)return;
    try{
      if(file.size>20*1024*1024)throw Error('Kopia jest za duża (maksymalnie 20 MB).');
      const data=vuValidateBackup(JSON.parse(await file.text()));
      if(!vitaup.local||state!==original)return;
      vuBackupPreview={data,name:file.name};vu.notice='';
    }catch(e){if(!vitaup.local||state!==original)return;vuBackupPreview=null;vu.notice=e.message;}
    render();
  },{once:true});input.click();
}
function vuCommitRestore(next){
  if(!vitaup.local)throw Error('Przywracanie jest dostępne tylko w trybie lokalnym.');
  // Both setItem operations are atomic. If either fails, active state is untouched.
  localStorage.setItem(VU_SAFE,JSON.stringify(vuBackupPayload()));
  const json=JSON.stringify({format:1,updatedAt:Date.now(),state:next});
  localStorage.setItem(VU_LOCAL,json);vuMirrorLocal(json);
  state=next;vuBackupPreview=null;vu.edit=null;vu.formToken++;journalDate=null;
}
async function vuRestoreBackup(){
  if(!vitaup.local||!vuBackupPreview)return;
  const preview=vuBackupPreview,original=state,id=document.getElementById('vu-backup-profile')?.value;
  try{
    const next=vuImportState(preview.data,id);
    if(!await askConfirm({title:'Przywrócić lokalny dziennik?',text:'Zastąpimy lokalne wpisy wybranym profilem ('+Object.keys(next.days).length+' dni). Najpierw zapiszemy kopię do cofnięcia. Dane ZDS pozostaną bez zmian.',yes:'Przywróć'}))return;
    if(!vitaup.local||state!==original||vuBackupPreview!==preview)return;
    vuCommitRestore(next);vu.notice='Przywrócono kopię. Możesz cofnąć tę operację.';
  }catch(e){vu.notice='Nie przywrócono kopii: '+e.message;}
  render();
}
async function vuUndoBackup(){
  if(!vitaup.local)return;
  const original=state;
  try{
    const raw=localStorage.getItem(VU_SAFE);if(!raw)return;
    const next=vuImportState(JSON.parse(raw),'local-user');
    if(!await askConfirm({title:'Cofnąć przywrócenie?',text:'Wróci poprzedni lokalny dziennik. Obecny stan zachowamy jako kolejną kopię do cofnięcia.',yes:'Cofnij'}))return;
    if(!vitaup.local||state!==original)return;
    vuCommitRestore(next);vu.notice='Przywrócono poprzedni lokalny dziennik.';
  }catch(e){vu.notice='Nie cofnięto przywrócenia: '+e.message;}
  render();
}
