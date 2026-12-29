/* global state, tr, esc, render, su, tab, setTab, parent, ZdsSync, iHtml */
const vitaup = { ready: false, connected: false, busy: false, message: '', notice: false, screen: 'welcome', email: '', demo: false, local: false, deviceKey: null };
const vitaupThemes = [['blush','Jasny'], ['sport','Ciemny']];
const vitaupThemeKey = 'vitaup.sport.theme';
function vuBrand(extra=''){
  return `<div class="vu-brand ${extra}" aria-label="VitaUp"><img src="icons/icon-512.png" alt="" aria-hidden="true"><div class="vu-wordmark">Vita<span>Up</span></div></div>`;
}
function vuPrivacyLink(){return '<a class="vu-privacy-link" href="privacy.html">'+tr('Polityka prywatności')+'</a>';}
function vuPrivacyCard(){return '<section class="card"><h2>'+tr('Prywatność')+'</h2><p>'+tr('Sprawdź, gdzie zapisują się Twoje dane i jak je usunąć.')+'</p>'+vuPrivacyLink()+'</section>';}

const vitaupActions = new Set([
  'open-settings', 'pick-profile', 'parent-toggle', 'set-tab', 'theme', 'language',
  'hero-sync', 'vitaup-refresh', 'vitaup-logout', 'cal-peek', 'journal-today', 'photo-view',
  'vitaup-issue-qr', 'vitaup-revoke-phones',
  'vitaup-ask-delete', 'vitaup-cancel-delete', 'vitaup-delete-account',
  'chk-top', 'measure-month', 'measure-add', 'measure-edit', 'measure-delete', 'measure-cancel', 'measure-photo',
  'doc-propose', 'bk-download',
  'st-range', 'rep-print', 'rep-prep', 'rep-send', 'stats-share',
  'k-back', 'k-open', 'k-kat', 'k-diet', 'k-port', 'k-cook', 'k-cook-exit', 'k-timer',
  'k-timer-stop', 'k-prev', 'k-next', 'k-day', 'k-mon', 'k-sub', 'k-wk', 'k-copy',
  'k-want', 'k-wd', 'k-wm', 'k-want-cancel', 'k-want-open', 'k-want-add', 'k-want-later',
]);

function vitaupEmpty() {
  const placeholder = { id: 'guest', role: 'dorosły', name: '', kcal: 0 };
  let theme = 'blush';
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
  if (/invalid login credentials/i.test(message)) return 'Nieprawidłowy e-mail lub hasło. Jeśli nie pamiętasz hasła, ustaw nowe.';
  if (error?.code === 'email_not_confirmed' || /email not confirmed/i.test(message)) return 'Najpierw potwierdź adres e-mail konta VitaUp.';
  if (error?.code === 'NO_PROFILE') return 'Połącz konto z profilem rodziny, a potem zaloguj się w VitaUp. Możesz też wypróbować demo.';
  if (error?.code === 'signup_disabled' || /signups? not allowed/i.test(message)) return 'Rejestracja jest teraz wyłączona. Możesz zalogować się istniejącym kontem lub wybrać demo.';
  if (error?.code === 'weak_password') return 'Wybierz silniejsze hasło i spróbuj ponownie.';
  if (['VITAUP_PAIR_DISABLED', 'VITAUP_PAIR_INVALID', 'VITAUP_PAIR_FAILED', 'VITAUP_DEVICE_INVALID'].includes(error?.code)) return message;
  if (['NO_SESSION', 'MULTIPLE', 'SESSION_CHANGED', 'READ_ONLY'].includes(error?.code)) return message;
  if (error?.code === 'PGRST202' || /vitaup_delete_account/.test(message)) return 'Usuwanie konta nie jest jeszcze włączone w bazie. Napisz na psykotyimyszy@gmail.com, usuniemy konto i dane ręcznie.';
  // Rejestracja i sieć: konkretna przyczyna zamiast ogólnego komunikatu (kody błędów Supabase Auth).
  const code = String(error?.code || '');
  if (code === 'user_already_exists' || code === 'email_exists' || /already (been )?registered|already exists/i.test(message)) return 'Konto z tym adresem e-mail już istnieje. Wybierz „Zaloguj się” i wpisz swoje hasło.';
  if (/only request this (after|once)/i.test(message)) return 'Wiadomość została już wysłana. Poczekaj minutę i spróbuj ponownie.';
  if (code === 'otp_expired' || /token has expired|otp/i.test(message)) return 'Kod jest nieprawidłowy albo wygasł. Sprawdź cyfry lub wyślij nowy kod.';
  if (code === 'same_password' || /different from the old/i.test(message)) return 'Nowe hasło musi być inne niż poprzednie.';
  if (code === 'over_email_send_rate_limit' || /email rate limit/i.test(message)) return 'Za dużo e-maili z potwierdzeniem w krótkim czasie. Spróbuj ponownie za godzinę.';
  if (code === 'over_request_rate_limit' || /rate limit|too many requests/i.test(message)) return 'Za dużo prób w krótkim czasie. Odczekaj kilka minut i spróbuj ponownie.';
  if (code === 'email_address_not_authorized' || /email address.*not authorized/i.test(message)) return 'Serwer VitaUp nie może teraz wysłać potwierdzenia na ten adres e-mail. Napisz na psykotyimyszy@gmail.com.';
  if (code === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(message)) return 'Ten adres e-mail jest nieprawidłowy albo nie może być użyty.';
  if (code === 'validation_failed' || /password/i.test(message)) return 'Wpisz hasło (co najmniej 6 znaków) i spróbuj ponownie.';
  if (code === 'email_provider_disabled' || /email logins are disabled|provider is disabled/i.test(message)) return 'Logowanie e-mailem jest wyłączone w bazie VitaUp (ustawienia Supabase).';
  if (error?.code === 'VITAUP_BLOCKED') return 'Telefon jest w sieci, ale nie może połączyć się z serwerem VitaUp. Wyłącz na chwilę Wi-Fi i spróbuj na danych komórkowych.';
  if (VU_NET_ERROR.test(message)) return 'Brak połączenia z internetem albo serwer VitaUp nie odpowiada. Sprawdź internet i spróbuj ponownie.';
  const detail = code || (error?.status ? 'HTTP ' + error.status : '') || message.slice(0, 80);
  return 'Nie udało się połączyć z kontem rodziny. Spróbuj ponownie.' + (detail ? ` (${detail})` : '');
}

function vitaupWelcome() {
  if(['welcome','intro','login','register','reset','reset-code','confirm'].includes(vitaup.screen)){const html=vuLocalWelcome().replace('</footer></div>', vuPrivacyLink()+'</footer></div>');return typeof ZdsI18n!=='undefined'&&ZdsI18n.lang()==='en'?ZdsI18n.fragment(html):html;}
  const registering = vitaup.screen === 'register';
  const pairing = vitaup.screen === 'pair';
  const configured = ZdsSync.enabled();
  const heading = pairing ? 'Połącz telefon dziecka' : registering ? 'Utwórz konto w VitaUp' : 'Zaloguj się do VitaUp';
  const help = pairing ? 'Poproś rodzica o kod QR z panelu rodzica.' : registering ? 'Jeśli masz już konto VitaUp, użyj go, aby zachować dostęp do profilu dziecka.' : 'Użyj konta VitaUp, aby otworzyć dziennik dziecka lub swój profil.';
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
              <label class="vu-check"><input type="checkbox" name="remember" value="1"${ZdsSync.rememberSession && ZdsSync.rememberSession() === false ? '' : ' checked'}><span>${esc(tr('Nie wylogowuj mnie na tym telefonie'))}</span></label>
              <button type="submit"${disabled}>${esc(tr(registering ? 'Utwórz konto' : 'Zaloguj się'))}</button>
            </form>`}
      <button type="button" class="ghost vitaup-account-link" data-action="${registering ? 'vitaup-show-login' : 'vitaup-show-register'}"${disabled}>${esc(tr(registering ? 'Mam już konto VitaUp' : 'Utwórz konto'))}</button>
    </section>`}
    ${!pairing && configured ? iHtml`<button type="button" class="ghost vitaup-pair-link" data-action="vitaup-show-pair"${disabled}>Połącz telefon dziecka</button>` : ''}
    <button type="button" class="ghost" data-action="vitaup-welcome">← Wróć</button><button type="button" class="vitaup-demo-button" data-action="vitaup-demo"${disabled}>
      <span><strong>Wypróbuj demo</strong><small>Przykładowy dziennik dziecka bez logowania</small></span><span aria-hidden="true">→</span>
    </button>
    ${vuPrivacyLink()}
  </div>`;
}

function vuOwnDay(){
  return parent&&tab==='dzis'&&state.fam?.role==='rodzic'&&!vitaup.deviceKey&&
    !!state.meId&&state.current===state.meId&&cur().id===state.meId&&cur().role!=='dziecko';
}
function vitaupContext(activeTab) {
  if(vuOwnDay())return '';
  const gear = activeTab === 'dzis' ? '' : gearBtn();
  const language = activeTab === 'profile' ? languageSwitch() : '';
  const status = vitaup.message && activeTab !== 'profile' && !vitaup.local ? iHtml`<p class="note warn" role="status">${esc(tr(vitaup.message))}</p>` : '';
  if (parent) return iHtml`<div class="vitaup-parent-bar">
    <button type="button" class="vitaup-panel-button" data-action="parent-toggle">${esc(tr(kidOf() ? 'Wróć do widoku dziecka' : 'Zamknij panel rodzica'))}</button>
    ${language || gear}</div>${status}`;
  if (activeTab === 'dzis') return status;
  const child = cur().role === 'dziecko';
  const label = child ? 'Dieta dziecka' : 'Profil osobisty';
  return iHtml`<div class="vitaup-context"><div class="vitaup-context-name">${vuLogo()}</div>
    <div class="vitaup-context-tools">${vuWalletBtn()}<button type="button" class="vu-icon-btn" data-action="cal-peek" aria-label="${esc(tr('Kalendarz'))}">${vuIcon('calendar')}</button>${gear}</div></div>${language?`<div class="vitaup-context-lang">${language}</div>`:''}${status}`;
}

/* Zakładka „Plan” u rodzica: ten sam edytor planu co w VitaUp, z wyborem dnia z kalendarza. */
function vitaupPlanTab() {
  if (!VITAUP) return typeof viewPlan === 'function' ? viewPlan() : '';
  if (parent && !vuParentWrite()) return typeof viewPlan === 'function' ? viewPlan() : '';
  if (!parent) return vuPlanBody();
  const kid = (state.profiles.find((p) => p.id === state.current) || {}).name || '';
  return iHtml`<div class="vu-parent"><header class="demo-settings-head"><h1>Plan posiłków</h1>
    <p>${esc(kid)} · ${tr('dziś i dowolny dzień z kalendarza')}</p></header>` + vuPlanBody() + '</div>';
}

function vitaupParentPanel() {
  const sections = [['ust', 'Rodzina'], ['pomiary', 'Pomiary'], ['lekarz', 'Notatki lekarza']];
  const header = iHtml`<header class="demo-settings-head"><h1>Panel rodzica</h1><p>${esc(state.fam.name || '')}</p></header>${setTab==='ust'?vuAccountSet():''}
    ${!vitaup.deviceKey&&state.meId?`<button type="button" class="vu-myday" data-vu="my-day">${vuIcon('user')}<span>${vuT('Mój profil')} · ${esc(pName(meProfile()))}</span>${vuIcon('chevron')}</button>`:''}
    <section class="card" data-section="profiles"><h2>Profil w panelu</h2><div class="chips">
    ${state.profiles.map((p) => iHtml`<button type="button" class="chip" data-action="pick-profile" data-id="${esc(p.id)}" aria-pressed="${state.current === p.id}">${esc(pName(p))}</button>`).join('')}
    </div></section>${vuParentJournal()&&cur().id!==state.meId?`<button type="button" class="vu-secondary" data-vu="page" data-page="home">${vuT('Dziennik')} · ${esc(pName(cur()))}</button>`:''}
    <div class="seg tabsseg" role="group" aria-label="Sekcje panelu rodzica">
    ${sections.map(([key, title]) => iHtml`<button type="button" class="${setTab === key ? 'on' : ''}" data-action="set-tab" data-t="${key}" aria-pressed="${setTab === key}">${esc(tr(title))}</button>`).join('')}
    </div>`;
  const wrap = (body) => `<div class="vu-parent">${body}</div>`;
  if (setTab === 'pomiary') return wrap(header + vuSection('measurements','Pomiary',viewMeasurements()));
  if (setTab === 'lekarz') return wrap(header + vuSection('doctor','Notatki lekarza',viewDoctor()));
  const overview=header+vuSoundSettings()+vitaupSportFamilyOverview()+vuSenParentCard();
  const status = vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : '';
  if (vitaup.demo) return wrap(overview + status + statsCard() + vuPrivacyCard());
  return wrap(overview + status + vitaupPairingCard() + statsCard() + (window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true?iHtml`<section class="card"><h2>Zasady nagrody</h2>${vuRewardAckCard()}<p>Kwotę, warunki i samą nagrodę ustala i finansuje rodzic – nie aplikacja ani jej autorzy. Zmiany zapiszą się na koncie rodziny.</p><form class="vu-form" data-vu-form="family-reward"><label>Kwota za dzień (zł)<input type="number" name="amount" min="0" max="100" step="0.01" required value="${esc(String(state.reward?.perDay??2))}"></label><p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">Zapisz zasadę</button></form>${vuPayoutCard()}${vuFamilyQueue().reward?.conflict?`<p role="alert">Zasady zmieniły się też na innym telefonie.</p><button type="button" data-vu="resolve-family" data-kind="reward" data-choice="server">Weź tamtą wersję</button><button type="button" data-vu="resolve-family" data-kind="reward" data-choice="mine">Zachowaj moje</button>`:''}</section>`:'')+vuBackupSet()+vuPrivacyCard());
}

// Rozwinięcie sekcji należy do bieżącego ekranu, nie do danych rodziny.
function vuSection(key,title,body){
  return `<details class="vu-section" data-section="${key}"><summary>${vuT(title)}</summary><div class="vu-section-body">${body}</div></details>`;
}
function vuSoundSettings(){
  return vuSection('sounds','Dźwięki i przypomnienia',vuAlerts())+vuTintEntry()+vuRingEntry();
}
function vitaupSettings(){
  const scope=JSON.stringify([state.meId,cur().id,parent,parent?setTab:'',vitaup.local]);
  const previous=document.querySelector('#view .vu-settings');
  const same=previous?.dataset.scope===scope;
  const opened=new Set(Array.from(previous?.querySelectorAll('details.vu-section[open]')||[])
    .filter(el=>same||el.dataset.section==='profiles').map(el=>el.dataset.section));
  const root=document.createElement('div');
  root.className='vu-settings';
  root.dataset.scope=scope;
  root.innerHTML=vuSettingsContent();
  const panel=root.querySelector('.vu-parent')||root;
  // Karty wspólne z ZDS zachowują własne formularze i obsługę zdarzeń.
  for(const card of panel.querySelectorAll(':scope > .card, :scope > .vu-family-summary')){
    const title=card.querySelector(':scope > h2, :scope > .row > h2');
    if(!title)continue;
    const key=card.dataset.section||card.querySelector('[data-vu-form]')?.dataset.vuForm||
      card.querySelector('[data-action]')?.dataset.action||card.querySelector('[data-vu]')?.dataset.vu||
      (card.classList.contains('vu-family-summary')?'overview':card.classList.contains('stats')?'stats':'privacy');
    const details=document.createElement('details'),summary=document.createElement('summary');
    details.className='vu-section';details.dataset.section=key;
    summary.textContent=title.textContent;
    const row=title.parentElement;
    title.remove();
    if(row!==card&&!row.childElementCount)row.remove();
    card.replaceWith(details);details.append(summary,card);
  }
  for(const section of root.querySelectorAll('details.vu-section')){
    const key=section.dataset.section;
    section.open=opened.has(key)||!!section.querySelector('[data-action="vitaup-delete-account"],.demo-invite,[data-vu="resolve-family"]');
  }
  return root.outerHTML;
}
// Konto i wylogowanie zawsze na górze ustawień, także w panelu rodzica.
function vuAccountSet(){
  if(vitaup.demo||vitaup.local||vitaup.deviceKey||!vitaup.connected)return '';
  return `<section class="vu-account-set"><h2>${vuT('Konto VitaUp')}</h2><p>${vitaup.email?esc(vitaup.email)+'<br>':''}${vuT('Po wylogowaniu utworzysz nowe konto albo zalogujesz się na inne.')}</p><button type="button" class="vu-secondary" data-action="vitaup-logout">${vuT('Wyloguj się')}</button></section>`;
}
function vuSettingsContent() {
  if(vitaup.local) return vuLocalSettings()+vuPrivacyCard();
  if (parent && canParent()) return vitaupParentPanel();
  const family = state.fam;
  const roles = { rodzic: 'Rodzic', 'dorosły': 'Dorosły', dziecko: 'Dziecko' };
  let h = iHtml`<header class="demo-settings-head"><h1>Ustawienia i profile</h1>
    <p>${esc(family.name || '')} · ${tr(roles[family.role])}</p></header>` + vuAccountSet();
  if (canParent()) {
    h += iHtml`<button type="button" class="vitaup-settings-entry" data-action="parent-toggle">
      <span class="ps-txt"><strong>Panel rodzica</strong><span>Profile, pomiary, notatki i kopia danych</span></span>
      <span aria-hidden="true">›</span>
    </button>`;
  }
  h += vuSoundSettings()+(vuTintMe()?'':`<section class="card"><h2>${vuT('Wygląd')}</h2>${vuModeChips()}</section>`);

  if (vitaup.demo) return h + iHtml`<section class="card"><h2>Dane przykładowe</h2><button type="button" class="ghost" data-action="vitaup-logout">Zakończ demo</button></section>` + vuPrivacyCard();
  return h + vuBackupSet() + iHtml`<section class="card"><h2>${esc(tr(vitaup.deviceKey ? 'Połączony telefon dziecka' : 'Synchronizacja'))}</h2>
    <p>Dziennik synchronizuje się między telefonami rodziny.</p>
    ${vitaup.message ? iHtml`<p class="note${vitaup.notice ? '' : ' warn'}" role="status">${esc(tr(vitaup.message))}</p>` : ''}
    <div class="chips"><button type="button" data-action="vitaup-refresh">Odśwież dane</button>
    ${vitaup.deviceKey ? iHtml`<button type="button" class="ghost" data-action="vitaup-logout">Odłącz ten telefon</button>` : ''}</div></section>` + vuDeleteAccountCard() + vuPrivacyCard();
}

// Usunięcie konta i danych w aplikacji — wymóg App Store 5.1.1(v).
function vuDeleteAccountCard() {
  if (vitaup.deviceKey || vitaup.demo) return '';
  return iHtml`<section class="card" data-section="account"><h2>${esc(tr('Konto i dane'))}</h2>
    <p>${esc(tr('Usunięcie konta kasuje Twój profil w rodzinie, Twój dziennik, pomiary, zdjęcia wpisów i połączone telefony. Jeśli jesteś ostatnią osobą w rodzinie, znikają też wspólne dane i kopie tej rodziny. Tej operacji nie można cofnąć.'))}</p>
    ${vitaup.confirmDelete
      ? iHtml`<p class="note warn" role="alert">${esc(tr('Na pewno usunąć konto i wszystkie powiązane dane?'))}</p>
        <div class="chips"><button type="button" class="danger" data-action="vitaup-delete-account">${esc(tr('Tak, usuń konto i dane'))}</button>
        <button type="button" class="ghost" data-action="vitaup-cancel-delete">${esc(tr('Anuluj'))}</button></div>`
      : iHtml`<button type="button" class="ghost" data-action="vitaup-ask-delete">${esc(tr('Usuń konto i dane'))}</button>`}
  </section>`;
}

// Błąd sieci to nie brak sesji. Tylko prawdziwy błąd uwierzytelnienia może skasować zapamiętane logowanie.
// Komunikaty sieci w Chrome i w iOS. Inny TypeError to błąd aplikacji, więc nie udajemy, że brakuje internetu.
const VU_NET_ERROR = /failed to fetch|load failed|network|internet connection|hostname|timed? ?out|offline|connection|aborted/i;
function vuOffline(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  return VU_NET_ERROR.test(String(error?.message || error || ''));
}
function vuAuthFatal(error) {
  return !vuOffline(error) && ['NO_SESSION', 'NO_PROFILE', 'MULTIPLE', 'SESSION_CHANGED'].includes(error?.code);
}

function vitaupAllowsAction(action) {
  const restricted = ['bk-download', 'rep-print', 'rep-prep', 'rep-send', 'stats-share', 'st-range'];
  if(vitaup.local && ['vitaup-refresh','hero-sync','parent-toggle'].includes(action))return false;
  return vitaupActions.has(action) && (!restricted.includes(action) || allowEnergy());
}

function vitaupLimit(view) {
  const local=view.querySelector('.vu-local-sections');
  if(local)local.addEventListener('invalid',e=>{
    const section=e.target.closest('details');
    if(section)section.open=true;
  },true);
  for (const control of view.querySelectorAll('[data-action]')) {
    const action = control.dataset.action;
    if (!vitaupAllowsAction(action) || (vitaup.demo && ['hero-sync', 'vitaup-refresh'].includes(action))) {
      control.hidden = true;
      control.dataset.vitaupHidden = '';
    }
  }
  for (const form of view.querySelectorAll('form')) {
    // Rodzic prowadzi nagrody, plan, bazę potraw i pomiary dziecka.
    if(parent&&['family-reward','payout','plan','dish'].includes(form.dataset.vuForm)&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true)continue;
    if(parent&&form.classList.contains('measure-form'))continue;
    if(form.dataset.vuForm==='range'&&allowEnergy())continue;
    if (vuWritable() && (!parent || vuJournalForm(form)) && form.hasAttribute('data-vu-form')) continue;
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

// Nowe konto bez rodziny (np. po potwierdzeniu e-maila i ponownym otwarciu aplikacji): zakładamy rodzinę,
// a zakładający zostaje rodzicem (RPC create_family). Działa przy logowaniu i przy starcie z zapisaną sesją.
async function vitaupLoadOrCreate() {
  try {
    let own='';try{own=vitaup.connected||vitaup.deviceKey?'':localStorage.getItem(VU_START_KEY)||'';}catch(e){}
    await vitaupLoad(own?true:parent);
    // Telefon rodzica może startować od razu na jego dniu; przy innym koncie wracamy do zwykłego widoku.
    if(own&&(own!==state.meId||!canParent())){setParent(false);try{localStorage.removeItem(VU_START_KEY);}catch(e){}await vitaupLoad(false);}
    else if(own){state.current=state.meId;tab='dzis';vu.page='home';}
    return;
  }
  catch (e) {
    if (e?.code !== 'NO_PROFILE' || vitaup.deviceKey) throw e;
    const email = vitaup.email || (await ZdsSync.session())?.user?.email || '';
    const name = String((typeof vuIntro !== 'undefined' && vuIntro?.name) || email.split('@')[0] || 'Rodzic').slice(0, 60);
    await ZdsSync.createFamily(`Rodzina ${name}`.slice(0, 80), name);
    return vitaupLoad();
  }
}

// Łączenie w tle przestaje obowiązywać, gdy ktoś zacznie coś innego: profil bez konta, demo, inne konto albo pisanie w formularzu.
function vuLoadCancel(){vitaup.seq=(vitaup.seq||0)+1;return vitaup.seq;}
function vuGateDirty(){return vitaup.screen!=='welcome'||!!document.querySelector('#vitaup-intro input[name=name]')?.value;}
async function vitaupLoad(parentPanel = parent) {
  const seq = vitaup.seq;
  const previous = vitaup.connected ? state.current : null;
  const snapshot = vitaup.deviceKey ? await ZdsSync.vitaUpReadChild(vitaup.deviceKey) : await ZdsSync.vitaUpRead(parentPanel);
  if (!vitaup.deviceKey && !vitaup.email) vitaup.email = await ZdsSync.accountEmail?.().catch(() => '') || '';
  if (seq !== vitaup.seq) throw Object.assign(new Error('Łączenie przerwane.'), { code: 'VITAUP_STALE' });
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
  void vuFlushPending();
}

function vitaupStartDemo() {
  vuLoadCancel();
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

function vitaupGuestAction(action, id) {
  if (action === 'vitaup-intro-start') return vuStartLocal();
  if (action === 'vitaup-open-local') { if (vitaup.ready) return vuLocalOpen(id || ''); return; }
  if (action === 'vitaup-intro-back') { vitaup.screen = 'welcome'; return render(); }
  if (!vitaup.ready || vitaup.busy) return;
  if(action==='vitaup-local') return vuStartLocal();
  if(action==='vitaup-welcome'){vitaup.screen='welcome';return render();}
  if (action === 'vitaup-scan') return vitaupConnectPhone('', true);
  if (action === 'vitaup-retry-pair') return vitaupRetryPhone();
  if (action === 'vitaup-retry') {
    vitaup.busy = true; vitaup.message = ''; render();
    return (async () => {
      try { if (await ZdsSync.init() && await ZdsSync.session()) { vitaup.retry = false; await vitaupLoadOrCreate(); } else { vitaup.retry = false; vitaup.message = 'Zaloguj się ponownie.'; } }
      catch (e) { vitaup.message = vitaupError(e); if (vuAuthFatal(e)) { vitaup.retry = false; await ZdsSync.signOut().catch(() => {}); } }
      finally { vitaup.busy = false; render(); }
    })();
  }
  if (action === 'vitaup-resend') return vuResend();
  if (action === 'vitaup-connect') return vitaupConnectSaved();
  if (action === 'vitaup-demo') {
    vitaup.message = '';
    return vitaupStartDemo();
  }
  if (!['vitaup-show-login', 'vitaup-show-register', 'vitaup-show-pair', 'vitaup-show-reset', 'vitaup-show-reset-code'].includes(action)) return;
  vitaup.email = document.querySelector('#vitaup-login input[name="email"]')?.value.trim() || vitaup.email;
  vitaup.screen = action.slice('vitaup-show-'.length);
  vitaup.resetOk = false;
  vuLoadCancel();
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
    vitaupSportReset(); setTab = 'ust'; journalDate = null;
    window.scrollTo(0, 0);
  } catch (e) {
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}

async function vitaupInit() {
  try { if(localStorage.getItem(VU_MODE)==='local'){vitaup.ready=true;await vuStartLocal();} } catch(e) { /* pokaż ekran startowy */ }
  const retryLoad = () => {
    if (!vitaup.retry || vitaup.busy || vitaup.local || vitaup.demo || vitaup.connected || document.hidden || vitaup.pending || vuGateDirty()) return;
    const seq = vuLoadCancel();
    vitaup.pending = true;
    void (async () => {
      try { if (await ZdsSync.init() && await ZdsSync.session()) await vitaupLoadOrCreate(); if (seq === vitaup.seq) vitaup.retry = false; }
      catch (e) { if (seq === vitaup.seq) { vitaup.message = vitaupError(e); vitaup.retry = !vuAuthFatal(e); if (!vitaup.retry) await ZdsSync.signOut().catch(() => {}); } }
      finally { vitaup.pending = false; if (seq === vitaup.seq) render(); }
    })();
  };
  const refresh = () => {
    void vuWakeSync();
    if (!document.hidden) { ZdsSync.resumeAuth?.(true); retryLoad(); } else ZdsSync.resumeAuth?.(false);
    const editing = document.activeElement?.matches('input, select, textarea');
    if (!document.hidden && tab === 'dzis' && vitaup.connected && !vitaup.demo && !vitaup.local && !editing && !document.querySelector('.askbg, .sheetbg, .photoview')) vitaupAction('vitaup-refresh');
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', () => { ZdsSync.resumeAuth?.(true); retryLoad(); if (vitaup.connected && !vitaup.local && !vitaup.demo) void vuFlushPending(); });
  setInterval(refresh, 60_000);
  setInterval(vuNextTick,30000);
  if(vitaup.local)return;
  await vuLocalRescue();
  const seq = vuLoadCancel(), work = (async () => {
    try {
      if (ZdsSync.enabled()) vitaup.deviceKey = await ZdsSync.vitaUpChildSession();
      if (vitaup.deviceKey) await vitaupLoad(false);
      else if (await ZdsSync.init() && await ZdsSync.session()) await vitaupLoadOrCreate();
      if (seq === vitaup.seq) vitaup.retry = false;
    } catch (e) {
      if (seq !== vitaup.seq) return;
      vitaup.message = vitaupError(e);
      if (vitaup.deviceKey) {
        vitaup.screen = 'pair';
        if (e.code === 'VITAUP_DEVICE_INVALID') {
          vitaup.deviceKey = null;
          await ZdsSync.vitaUpForgetChild().catch(() => {});
        }
      } else if (vuAuthFatal(e)) { vitaup.retry = false; await ZdsSync.signOut().catch(() => {}); }
      else { vitaup.retry = true; setTimeout(retryLoad, 2000); setTimeout(retryLoad, 7000); }   // sesja zostaje; próbujemy sami, zanim ktoś dotknie przycisku
    }
    finally { vitaup.pending = false; vitaup.ready = true; if (seq === vitaup.seq) render(); }
  })();
  vitaup.pending = true;
  // Słaby internet: po 3 s ekran startowy działa, a łączenie z zapamiętanym kontem trwa dalej w tle.
  await Promise.race([work, new Promise((r) => setTimeout(r, 3000))]);
  if (!vitaup.ready && !vitaup.deviceKey) { vitaup.ready = true; vitaup.retry = true; render(); }
  document.addEventListener('input', (e) => { if (vitaup.pending && !vitaup.connected && e.target.closest?.('#vitaup-intro,#vitaup-login')) vuLoadCancel(); });
}

async function vitaupLogin(form) {
  if (vitaup.busy || !ZdsSync.enabled()) return;
  const data = new FormData(form);
  vitaup.busy = true;
  vitaup.message = '';
  vitaup.notice = false;
  vitaup.email = String(data.get('email')).trim();
  if (vitaup.screen === 'register' && String(data.get('name') || '').trim()) vuIntro = { name: String(data.get('name')).trim().slice(0, 60), gender: '' };
  render();
  vuLoadCancel();
  let back = null;
  try {
    const screen = vitaup.screen, password = String(data.get('password')), code = String(data.get('code') || '').replace(/\s/g, '');
    if (screen === 'reset') {
      ZdsSync.restartAuth?.();
      await ZdsSync.init();
      await ZdsSync.sendReset(vitaup.email);
      vitaup.screen = 'reset-code'; vitaup.resetOk = false; vitaup.notice = true;
      vitaup.message = 'Jeśli to konto istnieje, kod jest w drodze. Sprawdź też folder ze spamem.';
      return;
    }
    if (data.get('email') && !code && !vitaup.resetOk) ZdsSync.setRememberSession?.(data.get('remember') !== null);
    if (!vitaup.resetOk) back = await ZdsSync.otherAccount?.();
    await ZdsSync.init();
    if (screen === 'reset-code') {
      if (!vitaup.resetOk) { await ZdsSync.confirmCode(vitaup.email, code, 'recovery'); vitaup.resetOk = true; }
      // Kod jest jednorazowy: przy odrzuconym haśle zostajemy zalogowani i prosimy tylko o inne hasło.
      try { await ZdsSync.setPassword(password); } catch (e) { vitaup.message = vitaupError(e); return; }
      vitaup.resetOk = false;
    } else if (screen === 'confirm') await ZdsSync.confirmCode(vitaup.email, code, 'signup');
    else if (screen === 'register') {
      const signedIn = await ZdsSync.signUpPw(vitaup.email, password);
      vitaup.screen = signedIn ? 'login' : 'confirm';
      if (!signedIn) {
        vitaup.retry = false;
        vitaup.notice = true;
        vitaup.message = 'Konto założone. Wysłaliśmy wiadomość z potwierdzeniem, sprawdź też folder ze spamem.';
        return;
      }
    } else await ZdsSync.signInPw(vitaup.email, password);
    if (vitaup.deviceKey) {
      await ZdsSync.vitaUpForgetChild();
      vitaup.deviceKey = null;
    }
    await vitaupLoadOrCreate();
  } catch (e) {
    const net = vuOffline(e), blocked = net && navigator.onLine !== false && ZdsSync.reachable && !await ZdsSync.reachable();
    vitaup.message = vitaupError(blocked ? { code: 'VITAUP_BLOCKED' } : e);
    if (e?.code === 'email_not_confirmed' || /email not confirmed/i.test(String(e?.message))) vitaup.screen = 'confirm';
    if (!net) { try { await ZdsSync.signOut(); } catch (_) { /* klient czyści swój magazyn sesji również przy błędzie */ } }
    await back?.().catch?.(() => {});
  } finally { vitaup.busy = false; render(); }
}

async function vitaupAction(action, id) {
  if (vitaup.busy || !vitaup.connected) return;
  if(vitaup.local){if(action==='vitaup-logout'){if(!vuPersist())return render();localStorage.removeItem(VU_MODE);vitaupClear();if(['register','login'].includes(id))vitaup.screen=id;window.scrollTo?.(0,0);return render();}return;}
  if (action === 'vitaup-issue-qr' || action === 'vitaup-revoke-phones') return vitaupManagePairing(action, id);
  if (action === 'vitaup-ask-delete' || action === 'vitaup-cancel-delete') {
    vitaup.confirmDelete = action === 'vitaup-ask-delete';
    vitaup.message = '';
    return render();
  }
  if (action === 'vitaup-logout' && !vitaup.demo && !vitaup.deviceKey && typeof askConfirm === 'function' && !await askConfirm({ title: 'Wylogować się?', text: 'Dane zostają na koncie. Do ponownego wejścia potrzebne będą e-mail i hasło.', yes: 'Wyloguj się' })) return;
  vitaup.busy = true;
  vitaup.message = '';
  vitaup.notice = false;
  try {
    if (action === 'vitaup-logout') {
      const wasDemo = vitaup.demo;
      const paired = Boolean(vitaup.deviceKey);
      if(!wasDemo){void vuPlanAlertClear();vuPlanWatch.sig='';try{localStorage.removeItem(VU_START_KEY);}catch{}}
      vitaupClear(); render();
      if (paired) await ZdsSync.vitaUpForgetChild(true);
      else if (!wasDemo) await ZdsSync.signOut();
    } else if (action === 'vitaup-delete-account') {
      const deletedId=state.meId;
      await ZdsSync.deleteAccount();
      void vuPlanAlertClear();try{localStorage.removeItem(VU_START_KEY);}catch{}
      try{
        for(const prefix of ['vitaup.personalPlan.','vitaup.accent.',VU_PREF_KEY+'.',VU_RANG_KEY+'.',VU_MOT_KEY,VU_TR_KEY,VU_REM_KEY,'vitaup.tint.'])localStorage.removeItem(prefix+deletedId);
        const sleep=vuSleepAll();delete sleep[deletedId];localStorage.setItem(VU_SLEEP_KEY,JSON.stringify(sleep));
      }catch{}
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
    } else if (vuAuthFatal(e)) {
      vitaupClear();
      await ZdsSync.signOut().catch(() => {});
    }
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}


/* VitaUp Sport Energy — nowy interfejs i izolowane operacje demonstracyjne. */
const VU_ICONS = {"user":"<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c.6-4.4 3.8-7 8-7s7.4 2.6 8 7\"/>","exit":"<path d=\"M10 4H5v16h5M14 8l4 4-4 4M18 12H9\"/>","breath":"<circle cx=\"12\" cy=\"12\" r=\"3.5\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/>","moon":"<path d=\"M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z\"/>","pen":"<path d=\"m4 20 1-5L16 4l4 4L9 19z\"/>","trainer":"<circle cx=\"8\" cy=\"15\" r=\"5\"/><path d=\"m8 15 5-8h4M13 7l3 13M4 21h16\"/>","home":"<path d=\"M3 10 12 3l9 7v10H3z\"/><path d=\"M9 20v-6h6v6\"/>","food":"<path d=\"M5 3v8a3 3 0 0 0 6 0V3M8 3v18M17 3v18M17 3c4 2 4 9 0 9\"/>","move":"<circle cx=\"16\" cy=\"4\" r=\"2\"/><path d=\"m8 10 5-4 4 5 4 1M13 7l-3 7 5 3v4M10 14l-6 7\"/>","water":"<path d=\"M12 2C9 7 4 11 4 15a8 8 0 0 0 16 0c0-4-5-8-8-13Z\"/><path d=\"M8 15a4 4 0 0 0 4 4\"/>","plus":"<path d=\"M12 5v14M5 12h14\"/>","more":"<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>","calendar":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 3v4M17 3v4M3 10h18\"/>","chevron":"<path d=\"m9 18 6-6-6-6\"/>","check":"<path d=\"m5 12 4 4L19 6\"/>","camera":"<path d=\"M3 8h4l2-3h6l2 3h4v12H3z\"/><circle cx=\"12\" cy=\"14\" r=\"4\"/>","club":"<path d=\"M12 3 15 9l7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z\"/>","family":"<circle cx=\"8\" cy=\"7\" r=\"3\"/><circle cx=\"17\" cy=\"8\" r=\"2\"/><path d=\"M2 21v-3a6 6 0 0 1 12 0v3M15 14a5 5 0 0 1 7 5v2\"/>","bike":"<circle cx=\"5\" cy=\"17\" r=\"4\"/><circle cx=\"19\" cy=\"17\" r=\"4\"/><path d=\"m5 17 5-9 5 9H5m10 0 3-10h-3M8 8h4\"/>","ball":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m12 7 5 4-2 6H9l-2-6 5-4Zm0 0V2m5 9 5-2m-7 8 3 4m-9-4-3 4m1-10L2 9\"/>","walk":"<circle cx=\"13\" cy=\"4\" r=\"2\"/><path d=\"m7 11 4-4 4 4 5 1m-9-5-1 7 4 3 2 5m-6-8-5 8\"/>","swim":"<circle cx=\"18\" cy=\"7\" r=\"2\"/><path d=\"m4 12 6-5 5 4-4 4M2 16q3-3 6 0t6 0t8 0M2 21q3-3 6 0t6 0t8 0\"/>","dumbbell":"<path d=\"M2 10v4m3-8v12m14-12v12m3-8v4M5 12h14\"/>","judo":"<path d=\"M12 3 6 5l-4 7 4 3 3-4v10h6V11l3 4 4-3-4-7-6-2Zm-4 9 8 5m0-5-8 5\"/>","school":"<path d=\"m2 8 10-5 10 5-10 5-10-5Zm4 2v7l6 4 6-4v-7m4-2v8\"/>","basket":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2v20M5 5c8 2 12 7 14 14M19 5C11 7 7 12 5 19\"/>","search":"<circle cx=\"10\" cy=\"10\" r=\"6\"/><path d=\"m15 15 6 6\"/>","recipe":"<path d=\"M4 10h16v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-6Zm-2 0h20M8 6c0-1 2-2 2-4m4 4c0-1 2-2 2-4\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l4 2\"/>","shield":"<path d=\"M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6z\"/><path d=\"m8 12 3 3 5-6\"/>","bolt":"<path d=\"m13 2-9 12h7l-1 8 10-12h-8z\"/>","flame":"<path d=\"M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z\"/>","star":"<path d=\"M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z\"/>","close":"<path d=\"M6 6l12 12M18 6 6 18\"/>"};
const VU_ACTS = [["Rower","bike","outside",45],["Piłka nożna","ball","outside",60],["Spacer","walk","outside",30],["Pływanie","swim","water",45],["Ćwiczenia w domu","home","home",20],["Judo","judo","school",60],["W-F w szkole","school","school",45],["Bieganie","move","outside",30],["Koszykówka","basket","outside",60],["Siłownia","dumbbell","school",60],["Trenażer","trainer","home",45]];
const vu = {page:'home',filter:'all',sport:'Rower',duration:30,meal:'obiad',notice:'',nav:null,formToken:0};
function vitaupSportReset(){
  if(typeof vuMotReset==='function'){vuMotReset();vuTrReset();}
  vuTmStop();Object.assign(vuTm,{run:false,acc:0,laps:[],round:1,phase:'work',reps:0,done:false});
  // Zachowaj oryginalną nawigację także przy wylogowaniu z ekranu Sport Energy.
  Object.assign(vu,{page:'home',colors:false,filter:'all',sport:'Rower',duration:30,meal:'obiad',notice:'',edit:null,sleep:null,dishes:null,bubbleOpen:false,bubbleOff:null,pick:null,pickQ:'',planIso:null,senMorning:null,senStage:'',senHalf:'',calm:null,calmDim:false,senScroll:0,senBackScroll:0,formToken:vu.formToken+1});
}

function vuIcon(name, cls=''){
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VU_ICONS[name] || VU_ICONS.more}</svg>`;
}

function vuT(s){return esc(tr(s));}

function vuPage(page,label,icon,detail=''){
  return `<button type="button" class="vu-link" data-vu="page" data-page="${page}">${vuIcon(icon)}<span><strong>${vuT(label)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span>${vuIcon('chevron','vu-arrow')}</button>`;
}

const vuDateFmt=new Map();
function vuFormatDate(iso){
  const l=appLocale();if(!vuDateFmt.has(l))vuDateFmt.set(l,new Intl.DateTimeFormat(l,{weekday:'long',day:'numeric',month:'long'}));
  return vuDateFmt.get(l).format(new Date(iso+'T12:00:00'));
}

function vuWeek(){
  const iso=journalKey(), date=new Date(iso+'T12:00:00');
  date.setDate(date.getDate()-((date.getDay()+6)%7));
  const short=new Intl.DateTimeFormat(appLocale(),{weekday:'short'});
  // Strzałki przechodzą o tydzień. Do przodu tylko do bieżącego tygodnia.
  const shift=n=>{const x=new Date(iso+'T12:00:00');x.setDate(x.getDate()+n);const k=x.toLocaleDateString('sv-SE');return k>dayKey()?dayKey():k;};
  const end=new Date(date);end.setDate(end.getDate()+6);const past=end.toLocaleDateString('sv-SE')<dayKey();
  return `<div class="vu-week" aria-label="${vuT('Wybierz dzień')}"><button type="button" class="vu-week-go" data-vu="date" data-date="${shift(-7)}" aria-label="${vuT('Poprzedni tydzień')}">${vuIcon('chevron')}</button>${Array.from({length:7},(_,i)=>{
    const x=new Date(date);x.setDate(x.getDate()+i);const k=x.toLocaleDateString('sv-SE');
    if(k>dayKey()){const on=vuPlanEditable(),n=vuPlanCount(k);return `<button type="button" class="vu-day-next" data-vu="plan-open" data-iso="${k}" aria-label="${esc(vuFormatDate(k))} · ${vuT(on?'zaplanuj posiłki':'Plan posiłków')}" aria-pressed="false"${on?'':' disabled'}><small>${esc(short.format(x).replace('.',''))}</small><strong>${x.getDate()}</strong>${n?'<span class="vu-day-plan" aria-hidden="true"></span>':''}</button>`;}
    const earned=k<=dayKey()&&vuRewardsOn()&&dayCheck(cur().id,k).good;
    return `<button type="button" data-vu="date" data-date="${k}" aria-label="${esc(vuFormatDate(k))}${earned?(vuEn()?' · goal reached, coin':' · cel osiągnięty, moneta'):''}" aria-pressed="${k===iso}"${k>dayKey()?' disabled':''}><small>${esc(short.format(x).replace('.',''))}</small><strong>${x.getDate()}</strong>${earned?`<span class="vu-day-coin${vuCoinPaid(k)?' paid':''}" aria-hidden="true">★</span>`:k<=dayKey()&&vuOwnPl()&&vuGoodDay(k)?`<span class="vu-day-ok" aria-hidden="true">${vuIcon('check')}</span>`:''}</button>`;
  }).join('')}<button type="button" class="vu-week-go next" ${past?`data-vu="date" data-date="${shift(7)}"`:'disabled'} aria-label="${vuT('Następny tydzień')}">${vuIcon('chevron')}</button></div>`;
}

// ZDS nie przekazuje płci. Kolor można wybrać na urządzeniu osobno dla każdego profilu.
function vuAccentKey(){return 'vitaup.tint.'+state.meId;}
const VU_TINTS=[['lime','Limonka'],['graf','Grafit'],['blue','Błękit'],['rose','Popielaty róż']];
// Limonka to wygląd profilu bez konta. Profil dorosłego w rodzinie zaczyna od grafitu, żeby nie mylił się z dzieckiem.
const vuTints=()=>vitaup.local?VU_TINTS:VU_TINTS.slice(1);
const vuTintMe=()=>{const m=!vitaup.deviceKey&&state.meId?state.profiles.find(p=>p.id===state.meId):null;return !!m&&m.role!=='dziecko';};
function vuAccent(){
  try{const saved=localStorage.getItem(vuAccentKey());if(vuTints().some(([k])=>k===saved))return saved;}catch{}
  return vuTints()[0][0];
}
// Paleta całego ekranu: '' zostawia zwykły wygląd VitaUp.
function vuTintNow(){
  if(tab==='dzis'&&typeof vuOwn==='function'&&vuOwn())return vuAccent();
  return vitaup.local&&vuTintMe()&&vuAccent()!=='lime'?vuAccent():'';
}
function vuTintChips(){const now=vuAccent();return `<div class="chips vu-tints" role="group" aria-label="${vuT('Kolor aplikacji')}">${vuTints().map(([v,l])=>`<button type="button" class="chip" data-vu="accent" data-color="${v}" aria-pressed="${v===now}"><i class="vu-tint-${v}" aria-hidden="true"></i>${vuT(l)}</button>`).join('')}</div>`;}
// Jasny albo ciemny wygląd. Dorosły ma go razem z kolorem, dziecko w osobnej sekcji „Wygląd”.
function vuModeChips(){return `<div class="chips vu-modes" role="group" aria-label="${vuT('Wygląd')}">${vitaupThemes.map(([id,n])=>`<button type="button" class="chip" data-action="theme" data-v="${id}" aria-pressed="${state.theme===id}">${vuT(n)}</button>`).join('')}</div>`;}
const vuTintEntry=()=>vuTintMe()?vuSection('tint','Kolor aplikacji',`<section class="card"><h3>${vuT('Tryb')}</h3>${vuModeChips()}<h3>${vuT('Kolor')}</h3>${vuTintChips()}<p>${vuT(vitaup.local?'Zmienia tło, przyciski i nagłówek. Kolory ślimaka ustawisz osobno.':'Zmienia tło, przyciski i nagłówek w Twoim profilu. Kolory ślimaka ustawisz osobno.')}</p></section>`):'';
/* Nagłówek osobistego profilu: ciemny, z linkiem do profilu dziecka, żeby nie pomylić go z widokiem dziecka. */
function vuPersonal(){
  const accent=vuAccent(),name=cur().nick||cur().name,kid=parent&&vuOwnDay()&&kidOf();
  return `<section class="vu-personal ${accent}"><div class="vu-personal-top"><button type="button" class="vu-personal-chip" data-vu="accent" aria-expanded="${!!vu.colors}" aria-label="${vuT('Zmień kolor')}"><i class="vu-tint-${accent}" aria-hidden="true"></i>${vuT('Kolor')}</button>${kid?`<button type="button" class="vu-personal-kid" data-action="parent-toggle">${vuIcon('user')}<span>${vuT('Profil')}: ${esc(pName(kid))}</span>${vuIcon('chevron')}</button>`:''}</div>
    <strong>${vuT('Hej')}, <b>${esc(name)}!</b></strong><small>${esc(vuFormatDate(journalKey()))}</small></section>${vu.colors?vuModeChips()+vuTintChips():''}`;
}
/* Skrót z widoku dziecka do własnego dnia i wybór ekranu startowego na tym telefonie. */
const VU_START_KEY='vitaup.start.own';
function vuCanMyDay(){return !vitaup.local&&!vitaup.deviceKey&&state.fam?.role==='rodzic'&&state.profiles.some(p=>p.id===state.meId&&p.role!=='dziecko');}
function vuMyDayPill(){return !parent&&vu.page==='home'&&vuCanMyDay()&&cur().id!==state.meId?`<button type="button" class="vu-myday" data-vu="my-day">${vuIcon('user')}<span>${vuT('Mój profil')}</span>${vuIcon('chevron')}</button>`:'';}
function vuStartOwn(){try{return localStorage.getItem(VU_START_KEY)===state.meId;}catch(e){return false;}}
function vuStartCard(){
  if(!vuOwnDay()||vitaup.demo)return '';const on=vuStartOwn();
  return `<section class="vu-mot-box vu-tr vu-own-box"><button type="button" class="vu-tr-sw" role="switch" aria-checked="${on}" data-vu="start-own"><span><strong>${vuT('Otwieraj VitaUp na moim profilu')}</strong><small>${vuT('Tylko na tym telefonie. Nie włączaj, jeśli korzysta z niego dziecko.')}</small></span><i aria-hidden="true"></i></button></section>`;
}
async function vuOpenMyDay(){
  if(vitaup.busy||!vuCanMyDay())return;
  if(!await askConfirm({title:'Otworzyć Twój profil?',text:'Zobaczysz własny dzień oraz dane dostępne dla rodzica.',yes:'Otwórz'}))return;
  vitaup.busy=true;vitaup.message='';
  try{if(vitaup.demo)setParent(true);else await vitaupLoad(true);
    if(parent){vitaupSportReset();state.current=state.meId;journalDate=null;vuGo('home');}
  }catch(e){vitaup.message=vitaupError(e);}finally{vitaup.busy=false;render();}
}
function vuHeader(title,sub){
  const home=vu.page==='home';
  const personal=home&&cur().id===state.meId&&cur().role!=='dziecko';
  const conflict=vuFamilyWritable()?vuQueue()[journalKey()+'|'+cur().id]?.conflict:null;
  const pending=vuFamilyWritable()&&(Object.keys(vuQueue()).length||Object.keys(vuFamilyQueue()).length);
  return `<header class="vu-head"><div class="vu-head-top">${vuLogo()}<div class="vu-head-tools">${vuWalletBtn()}<button type="button" class="vu-icon-btn" data-action="cal-peek" aria-label="${vuT('Kalendarz')}">${vuIcon('calendar')}</button>${!vuWritable()?syncBtn():''}${gearBtn()}</div></div>${personal?vuPersonal():vuMyDayPill()}<div class="vu-date"${personal&&journalKey()===dayKey()?' hidden':''}><button type="button" class="vu-date-btn" data-action="cal-peek">${esc(vuFormatDate(journalKey()))}</button>${journalKey()!==dayKey()?`<button type="button" class="vu-today" data-vu="date" data-date="${dayKey()}">${vuT('Wróć do dzisiaj')}</button>`:''}</div>${personal?'':`<h1>${vuT(title)}${home?` <span class="vu-bolt">${vuIcon('bolt')}</span>`:''}</h1><p>${vuT(sub)}</p>`}</header>${['plan','sleep-facts','calm','quick','lazy','colors'].includes(vu.page)?'':vuWeek()+vuPlanHint()}${vitaup.local?`<div class="vu-mode">${vuIcon('shield')} ${vuT('Na urządzeniu · bez synchronizacji')}</div>`:vitaup.demo?`<div class="vu-mode">${vuIcon('shield')} ${vuT('DEMO · dane przykładowe · zapisy tylko w tej sesji')}</div>`:vuFamilyWritable()?`<div class="vu-mode${pending?'':' ok'}">${vuIcon('shield')} ${pending?'Zmiany czekają na synchronizację':'Zsynchronizowano'}</div>`:`<div class="vu-mode">${vuIcon('shield')} Podgląd · bez zapisu</div>`}${conflict?`<div class="vu-notice" role="alert">Ten dzień zmienił się też na innym telefonie. Wybierz wersję: <button type="button" data-vu="resolve" data-choice="server">Weź tamtą wersję</button><button type="button" data-vu="resolve" data-choice="mine">Zachowaj mój wpis</button></div>`:''}${vu.notice?`<div class="vu-notice" role="status">${vuT(vu.notice)}</div>`:''}`;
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
// Dorosły w osobistym profilu nie zbiera monet: ma dobre słowo i poziomy (rozwoj.js).
function vuRewardsOn(){return !vuOwnPl()&&!!(vitaup.local||state.reward||vuOwnDay());}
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
  return `<span class="vu-streak${n?' on':''}">${vuIcon('flame')}${n?(vuEn()?`${n}-day streak`:`${n} ${n===1?'dzień':'dni'} z rzędu`):vuT('Zacznij serię')}</span>`;
}

/* Pasek „za ile następny posiłek”: nad ślimakiem na każdym koncie, odświeżany co 30 s. Ten sam opis dostaje ekran Swift. */
function vuNextInfo(d){
  if(journalKey()!==dayKey())return null;
  const x=nextMealInfo(d),hm=m=>`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`,name=tr(x.next.n);
  if(x.end)return {title:tr(x.all?'Na dziś wszystko zjedzone':'Posiłki na dziś za nami'),time:`${tr('jutro')} ${hm(x.next.at)}`,f:1,state:'end'};
  if(x.due)return {title:`${tr('Czas na:')} ${name.toLowerCase()}`,time:`${tr('od')} ${hm(x.next.at)}`,f:1,state:'due'};
  return {title:`${name} ${tr('za')} ${fmtLeft(x.left)}`,time:hm(x.next.at),f:Math.max(0,Math.min(1,x.pct/100)),state:''};
}
function vuNextBar(d){
  const x=vuNextInfo(d);if(!x)return '';
  return `<button type="button" class="vu-next${x.state?' '+x.state:''}" data-vu="page" data-page="food">${vuIcon('food')}<span><strong>${esc(x.title)}</strong><i class="vu-next-bar" aria-hidden="true"><i style="width:${(x.f*100).toFixed(1)}%"></i></i></span><b>${esc(x.time)}</b></button>`;
}
function vuNextTick(){
  if(!vitaup.connected||tab!=='dzis'||vu.page!=='home'||(parent&&!vuOwnDay())||journalKey()!==dayKey())return;
  const el=document.querySelector('.vu-next');if(!el)return;
  const box=document.createElement('div');box.innerHTML=vuNextBar(day());if(box.firstElementChild)vuMorph(el,box.firstElementChild);
  vuNatSync();
}

function vuHome(){
  const d=day(), count=vuCount(d),water=vuWater(d),minutes=vuMinutes(d), moveGoal=vuMoveGoal();
  const recent=d.activities?.at(-1)?.name;
  const progress=vuRewardsOn()?dayCheck(cur().id,journalKey()):null;
  const remaining=progress?.steps.filter(s=>!s.ok)||[];
  const pct=Math.round(100*(Math.min(1,water/WATER_GOAL)+Math.min(1,count/MEALS.length)+Math.min(1,minutes/moveGoal))/3);
  const streak=vuStreak(), ch=vuChallenge(), week=vuWeekDays().filter(k=>k<=dayKey()&&vuEarned(k)).length;
  const name=cur().nick||cur().name;
  if(parent&&!vuOwnDay())return vuHeader(`${tr('Hej')}, ${name}!`,'Dziennik dnia')+
    vuPage('water','Woda','water',water+' '+tr('szkl.'))+vuPage('food','Posiłki','food',count+' / '+MEALS.length)+vuPage('move','Aktywność','move',minutes+' min');
  const writable=vuWritable();
  const hero=progress?`<button type="button" class="vu-hero-coin${progress.good?' earned':''}" data-vu="page" data-page="club"><span class="vu-hero-top"><small>${progress.good?'MONETA ZDOBYTA':'MONETA DNIA'}</small>${vuStreakChip(streak)}</span><span class="vu-hero-main"><i class="vu-coin vu-coin-big ${progress.good?'earned':''}" aria-hidden="true">${!vuOwnDay()&&Number(rw().perDay)>0?`${esc(String(rw().perDay))}<small>★</small>`:'★'}</i><span><strong>${progress.good?'Brawo! Dzień zaliczony':remaining.length===1?'Jeszcze 1 krok do monety':remaining.length&&vuEn()?`${remaining.length} steps left to the coin`:remaining.length?`Jeszcze ${remaining.length} ${remaining.length<5?'kroki':'kroków'} do monety`:'Zdobądź monetę za ten dzień'}</strong><em>${progress.good?'Moneta jest w Twojej kolekcji · zobacz Klub':remaining.slice(0,2).map(s=>esc(s.miss)).join(' · ')}</em></span></span><span class="vu-steps">${progress.steps.map(s=>`<i class="${s.ok?'ok':''}">${s.ok?vuIcon('check'):''}${esc(s.label)}</i>`).join('')}</span></button>`:'';
  const quick=writable?`<section class="vu-quick" aria-label="${vuT('Szybkie dodawanie')}"><button type="button" data-vu="page" data-page="add-meal"><i class="vu-q-food">${vuIcon('plus')}</i>${vuT('Posiłek')}</button><button type="button" data-vu="water" data-delta="1"><i class="vu-q-water">+1</i>${vuT('Woda')}</button><button type="button" data-vu="page" data-page="move"><i class="vu-q-move">${vuIcon('plus')}</i>${vuT('Ruch')}</button><button type="button" data-vu="page" data-page="sleep"><i class="vu-q-sleep">☾</i>${vuT('Sen')}</button></section>`:'';
  return vuHeader(`${tr('Hej')}, ${name}!`,progress?.good?'Twój dzień zaliczony. Tak trzymaj!':'Twój dzień. Twój rytm.')+(vu.bubbleOpen?vuMealBubble():'')+vuNextBar(d)+vuTrEntry()+vuDayRings(d)+vuTrRest()+(vuOwnPl()?vuKiHome()+vuLvUpCard()+vuWordCard():'')+(vuOwnPl()&&vuKiData().cur?'':vuMotEntry())+hero+
    quick+
    `<button type="button" class="vu-challenge${ch.done?' done':''}" data-vu="page" data-page="${vuOwnPl()?'water':'club'}"><span><small>WYZWANIE TYGODNIA</small><strong>${vuT(ch.title)}</strong></span><b>${ch.n}/${ch.goal}</b></button>`+
    (vuOwnPl()?`<button type="button" class="vu-week-card" data-vu="page" data-page="progress">${vuIcon('calendar')}<span><strong>Twój tydzień</strong><small>Dobre dni: ${vuWeekDays().filter(k=>k<=dayKey()&&vuGoodDay(k)).length} z 7</small></span>${vuIcon('chevron','vu-arrow')}</button>`:'')+
    (vuRewardsOn()?`<button type="button" class="vu-week-card" data-vu="page" data-page="progress">${vuIcon('bolt')}<span><strong>Twój tydzień</strong><small>${vuEn()?`${week} ${week===1?'day':'days'} with a coin · see the recap`:`${week} ${week===1?'dzień':'dni'} z monetą · zobacz podsumowanie`}</small></span>${vuIcon('chevron','vu-arrow')}</button>`:'')+
    `<div class="vu-stack">${vuPage('timer','Licznik treningowy','clock',tr('Stoper · timer · interwały'))}${vuPage('move','Ruch','move',minutes?`${recent||tr('Aktywność')} · ${minutes} min`:tr('Co dzisiaj robiłeś?'))}${vuPage('plan','Plan dnia','calendar')}</div>`;
}

/* Plan posiłków: dziś i dwa dni do przodu. Dania wybiera się z bazy rodziny albo wpisuje ręcznie.
   Dziecko w rodzinie proponuje, rodzic akceptuje. Baza potraw jest edytowalna dla rodzica i w trybie bez konta. */
function vuPlanDays(){
  const t=dayKey(),base=[t,ZdsRecipes.dayAfter(t,1),ZdsRecipes.dayAfter(t,2)];
  // Rodzic może wybrać dowolny dzień z kalendarza; dochodzi wtedy jako czwarta zakładka.
  if(vu.planIso&&!base.includes(vu.planIso)&&vu.planIso>=t)base.push(vu.planIso);
  return base;
}
function vuPlanIso(){const days=vuPlanDays();if(!days.includes(vu.planIso))vu.planIso=days[0];return vu.planIso;}
function vuParentWrite(){return parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true;}
function vuPlanEditable(){return vuWritable()||vuParentWrite();}
function vuProposes(){return !vitaup.local&&!vitaup.demo&&!parent&&cur().role==='dziecko';}
function vuPlanKey(){return 'vitaup.personalPlan.'+state.meId;}
function vuActivePlan(){
  if(!vuOwnDay())return state.plan;
  try{const data=JSON.parse(localStorage.getItem(vuPlanKey())||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:null;}catch{return null;}
}
function vuPlanSave(before,plan){
  if(vuOwnDay()){
    try{localStorage.setItem(vuPlanKey(),JSON.stringify(plan));return true;}catch{return false;}
  }
  return vitaup.local?vuPersist():vitaup.demo?true:vuPersistFamily('plan',before);
}
function vuBase(){try{return typeof allRecipes==='function'?allRecipes():[];}catch(e){return [];}}
function vuOwnDishes(){return (state.recipes||[]).filter(r=>r&&r.id);}
function vuPlanEntryName(entry){
  if(entry?.rid){const r=vuBase().find(x=>x.id===entry.rid);return r?r.name:tr('Danie z bazy');}
  return String(entry?.name||'').trim();
}
function vuPlanList(iso,key){return vuActivePlan()?.[iso+'|'+key]||[];}
function vuPlanCount(iso){return MEALS.filter(([k])=>vuPlanList(iso,k).length).length;}
// Podpowiedź pod paskiem dni: jutro można zaplanować, a potem widać, ile już jest w planie.
function vuPlanHint(){
  if(!['home','food'].includes(vu.page)||journalKey()!==dayKey()||!vuPlanEditable())return '';
  const iso=ZdsRecipes.dayAfter(dayKey(),1),n=vuPlanCount(iso),seen=new Date(iso+'T12:00:00').getDay()!==1;
  const text=n?`${vuT('Plan na jutro, posiłki')}: ${n} / ${MEALS.length}`:vuT(seen?'Dotknij jutra, aby zaplanować posiłki':'Zaplanuj posiłki na jutro');
  return `<button type="button" class="vu-plan-hint" data-vu="plan-open" data-iso="${iso}">${vuIcon('calendar')}<span>${text}</span>${vuIcon('chevron')}</button>`;
}
function vuPlanDayLabel(iso){const t=dayKey();return iso===t?'Dziś':iso===ZdsRecipes.dayAfter(t,1)?'Jutro':iso===ZdsRecipes.dayAfter(t,2)?'Pojutrze':'Wybrany dzień';}

function vuDishPicker(){
  const pick=vu.pick;if(!pick)return '';
  const meal=MEALS.find(m=>m[0]===pick.key),q=String(vu.pickQ||'').trim().toLowerCase();
  const base=vuBase().filter(r=>r&&r.name).filter(r=>!q||String(r.name).toLowerCase().includes(q));
  const forMeal=base.filter(r=>Array.isArray(r.posilki)&&r.posilki.includes(pick.key));
  const rest=base.filter(r=>!forMeal.includes(r));
  const list=forMeal.concat(rest).slice(0,120);
  return `<section class="vu-pick" role="dialog" aria-label="${vuT('Wybierz danie')}">
    <div class="vu-pick-head"><h2>${vuT(meal?.[1]||'Posiłek')} · ${esc(vuFormatDate(pick.iso))}</h2><button type="button" class="vu-pick-x" data-vu="plan-cancel" aria-label="${vuT('Zamknij')}">${vuIcon('close')}</button></div>
    <input type="search" class="vu-pick-q" data-vu-input="pick" value="${esc(vu.pickQ||'')}" placeholder="${vuT('Szukaj w bazie potraw')}" autocomplete="off">
    <div class="vu-pick-list">${list.length?list.map(r=>`<button type="button" data-vu="plan-add" data-rid="${esc(r.id)}">${esc(r.name)}${r.kcal?`<small>${Math.round(r.kcal)} kcal</small>`:''}</button>`).join(''):`<p class="vu-footnote">${vuT('Nic nie pasuje. Wpisz własne danie poniżej.')}</p>`}</div>
    <form class="vu-form" data-vu-form="plan"><label>${vuT('Albo wpisz własne danie')}<input name="name" data-vu-sugg="1" maxlength="160" placeholder="${vuT('Nazwa dania')}" autocomplete="off"></label><p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">${vuT(vuProposes()?'Zaproponuj':'Dodaj do planu')}</button></form></section>`;
}

function vuDishBaseCard(){
  if(!(vitaup.local||vitaup.demo||vuParentWrite()))return '';
  const own=vuOwnDishes();
  return `<section class="vu-base"><h2>${vuT('Baza potraw')}</h2><p class="vu-footnote">${vuT('Dania dodane tutaj widać przy planowaniu i w podpowiedziach. Gotowe przepisy z aplikacji zostają bez zmian.')}</p>
    ${own.length?`<div class="vu-base-list">${own.map(r=>`<div class="vu-base-row"><span><strong>${esc(r.name)}</strong><small>${(r.posilki||[]).map(k=>vuT((MEALS.find(m=>m[0]===k)||[,k])[1])).join(' · ')||vuT('Każdy posiłek')}${r.kcal?` · ${Math.round(r.kcal)} kcal`:''}</small></span><button type="button" data-vu="dish-base-del" data-id="${esc(r.id)}" aria-label="${vuT('Usuń danie')}: ${esc(r.name)}">${vuIcon('close')}</button></div>`).join('')}</div>`:`<p>${vuT('Nie ma jeszcze własnych dań.')}</p>`}
    <form class="vu-form" data-vu-form="dish"><label>${vuT('Nazwa dania')}<input name="name" maxlength="80" required placeholder="${vuT('np. Naleśniki z serem')}"></label>
    <label>${vuT('Posiłek')}<select name="meal"><option value="">${vuT('Każdy posiłek')}</option>${MEALS.map(([k,n])=>`<option value="${k}">${vuT(n)}</option>`).join('')}</select></label>
    <label>${vuT('Kalorie (opcjonalnie)')}<input name="kcal" type="number" min="0" max="3000" step="10" inputmode="numeric"></label>
    <p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">${vuIcon('plus')}${vuT('Dodaj do bazy')}</button></form></section>`;
}

function vuPlanAdd(entry){
  if(!vuPlanEditable()||!vu.pick)return;
  const {iso,key}=vu.pick,slot=iso+'|'+key;
  const name=entry.rid?vuPlanEntryName(entry):String(entry.name||'').trim();
  if(!name)return;
  const before=JSON.parse(JSON.stringify(state));
  const plan=vuActivePlan();if(!plan){vu.notice=tr('Nie udało się odczytać planu.');return render();}
  const list=(plan[slot]||[]).slice();
  if(list.length>=8){vu.notice=tr('W jednym posiłku mieści się osiem dań.');return render();}
  const row=entry.rid?{rid:entry.rid}:{name};
  if(vuProposes())row.prop=true;
  list.push(row);plan[slot]=list;
  if(!vuPlanSave(before,plan)){state=before;vu.notice=tr('Nie udało się zapisać planu.');return render();}
  vu.pick=null;vu.pickQ='';
  vu.notice=tr(vuProposes()?'Propozycja zapisana. Rodzic ją zobaczy.':vitaup.local||vuOwnDay()?'Plan zapisany na urządzeniu.':vitaup.demo?'Plan zapisany w demo.':'Plan czeka na synchronizację.');
  render();
}
function vuPlanRowAction(a,t){
  if(!vuPlanEditable())return;
  const iso=t.dataset.iso,key=t.dataset.key,i=Number(t.dataset.i),slot=iso+'|'+key;
  const plan=vuActivePlan();if(!plan){vu.notice=tr('Nie udało się odczytać planu.');return render();}
  const list=(plan[slot]||[]).slice();
  if(!Number.isInteger(i)||!list[i])return;
  const before=JSON.parse(JSON.stringify(state));
  if(a==='plan-del')list.splice(i,1); else {const row={...list[i]};delete row.prop;list[i]=row;}
  if(list.length)plan[slot]=list;else delete plan[slot];
  if(!vuPlanSave(before,plan)){state=before;vu.notice=tr('Nie udało się zapisać planu.');}
  else vu.notice=tr(a==='plan-del'?'Usunięto z planu.':'Propozycja zatwierdzona.');
  render();
}
function vuDishBaseSave(before){return vitaup.local?vuPersist():vitaup.demo?true:vuPersistFamily('recipes',before);}
function vuDishBaseDel(id){
  if(!(vitaup.local||vitaup.demo||vuParentWrite())||!id)return;
  const before=JSON.parse(JSON.stringify(state));
  state.recipes=(state.recipes||[]).filter(r=>r.id!==id);
  if(!vuDishBaseSave(before)){state=before;vu.notice=tr('Nie udało się usunąć dania.');}
  else vu.notice=tr('Danie usunięte z bazy.');
  render();
}

function vuPlan(){return vuHeader('Plan posiłków',vuOwnDay()?'Mój plan · tylko na tym urządzeniu':'Na dziś, jutro albo dowolny dzień.')+vuPlanBody();}

function vuPlanBody(){
  const iso=vuPlanIso(),days=vuPlanDays(),edit=vuPlanEditable();
  const conflict=!vuOwnDay()&&vuFamilyQueue().plan?.conflict&&vuPlanEditable()?`<div class="vu-notice" role="alert">Plan zmienił się też na innym telefonie. <button data-vu="resolve-family" data-kind="plan" data-choice="server">Weź tamtą wersję</button><button data-vu="resolve-family" data-kind="plan" data-choice="mine">Zachowaj mój plan</button></div>`:'';
  const tabs=`<div class="vu-plan-days" role="group" aria-label="${vuT('Dzień planu')}">${days.map(d=>`<button type="button" data-vu="plan-day" data-iso="${d}" aria-pressed="${d===iso}"><strong>${vuT(vuPlanDayLabel(d))}</strong><small>${esc(vuFormatDate(d).replace(/^[^,]+,\s*/,''))}</small></button>`).join('')}</div>`;
  const picker=(key)=>vu.pick&&vu.pick.iso===iso&&vu.pick.key===key?vuDishPicker():'';
  const dateField=edit?`<label class="vu-plan-date">${vuT('Inny dzień z kalendarza')}<input type="date" data-vu-date="plan" value="${iso}" min="${dayKey()}" max="${ZdsRecipes.dayAfter(dayKey(),120)}"></label>`:'';
  const rows=MEALS.map(([key,name,time])=>{
    const list=vuPlanList(iso,key);
    const items=list.map((entry,i)=>{
      const label=vuPlanEntryName(entry)||tr('Bez nazwy');
      const proposal=!!entry.prop;
      return `<li class="${proposal?'prop':''}"><span>${esc(label)}${proposal?`<i>${vuT('propozycja')}</i>`:''}</span>${edit?`${proposal&&(vuParentWrite()||vitaup.local)?`<button type="button" data-vu="plan-accept" data-iso="${iso}" data-key="${key}" data-i="${i}" aria-label="${vuT('Akceptuj')}">${vuIcon('check')}</button>`:''}<button type="button" data-vu="plan-del" data-iso="${iso}" data-key="${key}" data-i="${i}" aria-label="${vuT('Usuń z planu')}: ${esc(label)}">${vuIcon('close')}</button>`:''}</li>`;
    }).join('');
    return `<div class="vu-plan-meal"><div class="vu-plan-head"><strong>${vuT(name)}</strong><small>${esc(state.mealTimes?.[key]||time)}</small></div>${items?`<ul class="vu-plan-items">${items}</ul>`:`<p class="vu-plan-empty">${vuT('Bez planu')}</p>`}${edit?`<button type="button" class="vu-plan-add" data-vu="plan-pick" data-iso="${iso}" data-key="${key}">${vuIcon('plus')}${vuT(vuProposes()?'Zaproponuj danie':'Wybierz danie')}</button>`:''}${picker(key)}</div>`;
  }).join('');
  const nextIso=ZdsRecipes.dayAfter(iso,1);
  const tip=edit?`<p class="vu-plan-tip">${vuT('Dotknij daty, na przykład jutra, i wybierz dania na ten dzień.')}</p>`:'';
  const nextBtn=edit?`<button type="button" class="vu-secondary vu-plan-next" data-vu="plan-open" data-iso="${nextIso}">${vuIcon('calendar')}<span>${vuT('Zaplanuj następny dzień')}<small>${esc(vuFormatDate(nextIso))}</small></span></button>`:'';
  return conflict+tip+tabs+dateField+`<section class="vu-plan">${rows}</section>`+nextBtn+
    (vuProposes()?`<p class="vu-footnote">${vuT('Twoje propozycje zobaczy rodzic i może je zatwierdzić.')}</p>`:'')+
    (vuOwnDay()?'':vuDishBaseCard());
}

function vuProgress(){
  const today=dayKey(),days=Array.from({length:7},(_,i)=>ZdsRecipes.dayAfter(today,i-6));
  const rows=days.map(iso=>({iso,d:vuDayData(iso),coin:vuOwnPl()?vuGoodDay(iso):vuEarned(iso)}));
  const coins=rows.filter(r=>r.coin).length, name=cur().nick||cur().name;
  const score=r=>{if(vuRewardsOn()){const c=dayCheck(cur().id,r.iso);return c.good?1:c.steps.length?c.steps.filter(s=>s.ok).length/c.steps.length:0;}return Math.min(1,vuCount(r.d)/MEALS.length);};
  const short=new Intl.DateTimeFormat(appLocale(),{weekday:'short'});
  const water=rows.reduce((a,r)=>a+vuWater(r.d),0), move=rows.reduce((a,r)=>a+vuMinutes(r.d),0), meals=rows.reduce((a,r)=>a+vuCount(r.d),0);
  const headline=vuEn()?(coins>=5?`Strong week, ${name}!`:coins>=3?`Good rhythm, ${name}!`:`Every day counts, ${name}!`):(coins>=5?`Mocny tydzień, ${name}!`:coins>=3?`Dobry rytm, ${name}!`:`Każdy dzień się liczy, ${name}!`);
  const recap=`<section class="vu-recap"><small>TWÓJ TYDZIEŃ</small><h2>${esc(headline)}</h2><div class="vu-recap-big"><strong>${vuRewardsOn()||vuOwnPl()?coins:meals}/${vuRewardsOn()||vuOwnPl()?7:7*MEALS.length}</strong><span>${vuOwnPl()?'dobrych dni':vuRewardsOn()?'dni z monetą':'posiłków zapisanych'}</span></div><div class="vu-bars" aria-hidden="true">${rows.map(r=>`<span><i class="${r.coin?'on':''}" style="height:${Math.max(8,Math.round(score(r)*100))}%"></i><small>${esc(short.format(new Date(r.iso+'T12:00:00')).replace('.',''))}</small></span>`).join('')}</div></section><section class="vu-stats"><div><small class="vu-l-water">WODA</small><strong>${water} ${vuT('szkl.')}</strong></div><div><small class="vu-l-move">RUCH</small><strong>${move} min</strong></div><div><small class="vu-l-food">POSIŁKI</small><strong>${meals} / ${7*MEALS.length}</strong></div><div><small class="vu-l-coin">SERIA</small><strong>${vuStreak()} ${vuT(vuStreak()===1?'dzień':'dni')}</strong></div></section>`;
  return vuHeader('Twój tydzień','Twoje nawyki w ostatnich 7 dniach.')+recap+`<section class="vu-log"><h2>Ostatni tydzień</h2>${days.map(iso=>{
    const d=state.days[iso+'|'+cur().id]||{meals:{},water:0};
    const earned=vuRewardsOn()&&dayCheck(cur().id,iso).good;
    return `<div class="vu-log-row">${earned?`<i class="vu-day-coin${vuCoinPaid(iso)?' paid':''}" title="${vuT(vuCoinPaid(iso)?'Moneta rozliczona':'Moneta zdobyta')}">★</i>`:vuIcon('calendar')}<span><strong>${esc(vuFormatDate(iso))}</strong><small>${vuEn()?`${vuCount(d)} meals · ${vuWater(d)} glasses · ${vuMinutes(d)} min of activity${earned?' · coin earned':''}`:`${vuCount(d)} posiłków · ${vuWater(d)} szklanek · ${vuMinutes(d)} min ruchu${earned?' · moneta zdobyta':''}`}</small></span></div>`;
  }).join('')}</section>`;
}
function vuMealLabel(m,key){
  const own=(m?.items||[]).filter(i=>!i.prop).map(i=>String(i.name||'').trim()).filter(Boolean);
  if(own.length)return {text:own.join(' · '),planned:!m.done&&!(m.items||[]).some(i=>i.kid)};
  const plans=vuPlanList(journalKey(),key);
  const recipes=typeof byIdMap==='function'?byIdMap():{};
  const names=plans.map(e=>e.rid?(recipes[e.rid]?recipeText(recipes[e.rid],recipes[e.rid].name):''):e.name).filter(Boolean);
  return {text:names.length?names.join(' · '):tr('Brak wpisu'),planned:!!names.length};
}

function vuFood(){
  const d=day();
  const nextKey=journalKey()===dayKey()?MEALS.find(([k])=>!d.meals?.[k]?.done)?.[0]:null;
  return vuHeader('Posiłki','Plan i to, co zjedzone.')+
    (vuWritable()?`<button type="button" class="vu-primary vu-food-add" data-vu="page" data-page="add-meal">${vuIcon('plus')}${vuT('Zapisz posiłek')}</button>`:'')+
    `<section class="vu-timeline" aria-label="${vuT('Dziennik posiłków')}">${MEALS.map(([key,name,time])=>{
      const m=d.meals?.[key]||{},status=!!m.done;
      const label=vuMealLabel(m,key);
      const photo=photosOf(m)[0];
      const thumb=photo&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(photo.src||'');
      const hasEntry=!!(m.items?.length||photosOf(m).length);
      return `<article class="vu-meal ${status?'logged':''}${key===nextKey?' next':''}"><div class="vu-meal-thumb">${thumb?`<button type="button" data-action="photo-view" data-meal="${key}" data-i="0" aria-label="${vuT('Powiększ zdjęcie')}"><img src="${esc(photo.src)}" alt="${vuT(name)}"></button>`:vuWritable()?`<button type="button" class="vu-meal-tap${hasEntry?' has':''}" data-vu="${hasEntry?'edit-meal':'meal'}" data-key="${key}" aria-label="${vuT(hasEntry?'Edytuj':'Dodaj danie')}: ${vuT(name)}">${vuIcon(hasEntry?'food':'plus')}</button>`:vuIcon('food')}</div><div class="vu-meal-info"${vuWritable()?` data-vu="${hasEntry?'edit-meal':'meal'}" data-key="${key}"`:''}><h2>${vuT(name)}</h2><p>${esc(label.text)}</p><small><time>${esc(state.mealTimes?.[key]||time)}</time>${key===nextKey?`, <b class="vu-now">${vuT('teraz')}</b>`:!status&&label.planned?`, ${vuT('Plan').toLowerCase()}`:''}</small></div>${vuWritable()?`<button type="button" class="vu-status" data-vu="toggle-meal" data-key="${key}" aria-label="${vuT(status?'Cofnij potwierdzenie':'Potwierdź zjedzenie')}: ${vuT(name)}" aria-pressed="${status}">${status?vuIcon('check'):''}<em aria-hidden="true">${vuT(status?'Zjedzone':'Potwierdź')}</em></button><button type="button" class="vu-edit-meal" data-vu="${hasEntry?'edit-meal':'meal'}" data-key="${key}" aria-label="${vuT(hasEntry?'Edytuj':'Dodaj danie')}: ${vuT(name)}">${hasEntry?vuIcon('food'):vuIcon('plus')}<span>${vuT(hasEntry?'Edytuj':'Dodaj danie')}</span></button><button type="button" class="vu-propose" data-vu="propose" data-key="${key}" aria-label="${vuT(vuProposes()?'Zaproponuj danie na jutro':'Zaplanuj danie na jutro')}: ${vuT(name)}">${vuIcon('calendar')}<span>${vuT(vuProposes()?'Zaproponuj na jutro':'Zaplanuj na jutro')}</span></button>${hasEntry?`<div class="vu-row-actions"><button type="button" data-vu="remove-meal" data-key="${key}">${vuT('Usuń wpis')}</button>${photosOf(m).map((_,i)=>`<button type="button" data-vu="remove-photo" data-key="${key}" data-index="${i}">${vuT('Usuń zdjęcie')} ${i+1}</button>`).join('')}</div>`:''}`:`<span class="vu-status" aria-label="${status?vuT('Zjedzone'):vuT('Niepotwierdzone')}">${status?vuIcon('check'):''}</span>`}</article>`;
    }).join('')}</section>`+
    (vuWritable()?'':`<p class="vu-footnote">${vuT('Nowe wpisy wprowadź na koncie rodziny. Tutaj odświeżysz i obejrzysz dziennik.')}</p>`)+
    `<button type="button" class="vu-secondary" data-tab="przepisy">${vuIcon('recipe')}${vuT('Dania dla mnie')}</button>`;
}

/* Kapsel „dodaj posiłek”: wychodzi z pierścieni 10 minut przed porą posiłku i znika 10 minut po niej
   albo po zapisaniu wpisu. Iksik zamyka go do końca tego posiłku. */
const VU_BUBBLE_MIN=10;
function vuMealDue(now){
  if(journalKey()!==dayKey()||!vuWritable())return null;
  const d=day(),t=now??(()=>{const n=new Date();return n.getHours()*60+n.getMinutes();})();
  for(const [key,,time] of MEALS){
    const at=vuMinOf(state.mealTimes?.[key]||time);
    if(!Number.isFinite(at)||Math.abs(t-at)>VU_BUBBLE_MIN)continue;
    const m=d.meals?.[key]||{};
    if(m.done||(m.items||[]).length||photosOf(m).length)continue;
    return key;
  }
  return null;
}
function vuMealSlot(key){return [cur().id,journalKey(),key].join('|');}
function vuMealBubble(){
  const key=vuMealDue();
  if(!key||vu.bubbleOff===vuMealSlot(key))return '';
  const [,name,time]=MEALS.find(x=>x[0]===key);
  const at=state.mealTimes?.[key]||time;
  const plan=vuPlanList(journalKey(),key).map(x=>String(x.name||'').trim()).filter(Boolean);
  if(!vu.bubbleOpen)return `<button type="button" class="vu-cap" data-vu="bubble-open" aria-label="${vuT('Dodaj posiłek')}: ${vuT(name)} ${esc(at)}">${vuIcon('plus')}<span class="vu-cap-time">${esc(at)}</span></button>`;
  return `<div class="vu-bubble-wrap" role="dialog" aria-modal="false" aria-label="${vuT('Dodaj posiłek')}: ${vuT(name)}">
    <button type="button" class="vu-bubble-x" data-vu="bubble-close" aria-label="${vuT('Zamknij')}">${vuIcon('close')}</button>
    <form class="vu-bubble" data-vu-form="meal" data-vu-stay="1">
      <div class="vu-bubble-top"><small>${esc(at)} · ${vuT('PORA POSIŁKU')}</small><strong>${vuT(name)}</strong></div>
      <div class="vu-bubble-plus" aria-hidden="true">${vuIcon('plus')}</div>
      <input type="hidden" name="meal" value="${esc(key)}"><input type="hidden" name="time" value="${esc(vuLocalTime())}">
      <input class="vu-bubble-field" type="text" name="dish" data-vu-sugg="1" maxlength="160" value="${esc(plan[0]||'')}" placeholder="${vuT('Co zjadłeś?')}" autocomplete="off" enterkeyhint="done">
      <button type="submit" class="vu-bubble-cta">${vuT('Dodaj posiłek')}</button>
      <p class="vu-form-error" role="alert"></p>
    </form></div>`;
}

// Podpowiedzi dań: najpierw to, co użytkownik jadł ostatnio, potem baza przepisów.
function vuDishNames(){
  const seen=new Set(),out=[];
  const add=(n)=>{const s=String(n||'').trim();const k=s.toLowerCase();if(s&&s.length<=80&&!seen.has(k)){seen.add(k);out.push(s);}};
  const mine=[];
  for(const [key,d] of Object.entries(state.days||{})){
    if(!key.endsWith('|'+cur().id))continue;
    for(const m of Object.values(d.meals||{}))for(const it of (m.items||[]))if(it.name)mine.push([key,String(it.name)]);
  }
  mine.sort((a,b)=>b[0].localeCompare(a[0]));
  for(const [,n] of mine){add(n);if(out.length>=24)break;}
  try{ for(const r of (typeof allRecipes==='function'?allRecipes():[])){add(r.name);if(out.length>=90)break;} }catch(e){/* baza przepisów może być niegotowa */}
  return out;
}
/* Podpowiedzi rysujemy sami pod polem. iOS pokazuje <datalist> tylko w pasku klawiatury,
   więc lista musi być zwykłym elementem strony. Nie przerysowujemy widoku, żeby nie gubić pisania. */
function vuSuggPool(){
  const out=vuDishNames();
  try{ if(typeof suggPool==='function')for(const x of suggPool())if(x&&x.name)out.push(String(x.name)); }catch(e){/* baza produktów może być niegotowa */}
  const seen=new Set(),res=[];
  for(const n of out){const k=n.toLowerCase();if(!seen.has(k)){seen.add(k);res.push(n);}}
  return res;
}
function vuSuggMatch(q){
  const n=String(q||'').trim().toLowerCase();
  if(n.length<2)return [];
  const pool=vuSuggPool(),starts=[],rest=[];
  for(const x of pool){const l=x.toLowerCase();if(l===n)continue;if(l.startsWith(n))starts.push(x);else if(l.includes(n))rest.push(x);}
  return starts.concat(rest).slice(0,6);
}
function vuSuggShow(input){
  const host=input?.closest?.('.vu-bubble-wrap')||input?.parentElement;if(!host)return;
  const list=vuSuggMatch(input.value);
  let box=host.querySelector('.vu-sugg');
  if(!list.length){if(box)box.remove();return;}
  if(!box){box=document.createElement('div');box.className='vu-sugg';box.setAttribute('role','listbox');host.appendChild(box);}
  box.innerHTML=list.map(n=>`<button type="button" data-vu="sugg-pick" role="option" data-v="${esc(n)}">${esc(n)}</button>`).join('');
}
// Wybór dania otwiera się w karcie posiłku, więc przewijamy do niego, żeby było widać, że coś się stało.
function vuShowPick(){
  if(typeof requestAnimationFrame!=='function')return;
  requestAnimationFrame(()=>{try{document.querySelector('.vu-pick')?.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}});
}
function vuSuggPick(t){
  const box=t.parentElement,host=box?.parentElement;
  const input=host?.querySelector('input[type=text],input[name=dish],input[name=name]');
  if(input){input.value=t.dataset.v||'';try{input.focus();}catch(e){}}
  box?.remove();if(!input?.closest?.('.vu-bubble'))vuDishSync();
}
function vuDishDraft(){
  if(!Array.isArray(vu.dishes)){
    const items=vu.edit?.kind==='meal'?(vu.edit.row.items||[]).map(x=>String(x.name||'').trim()).filter(Boolean):[];
    vu.dishes=items.length?items:[''];
  }
  return vu.dishes;
}
function vuDishSync(){
  const inputs=document.querySelectorAll('input[name="dish"]');
  if(inputs.length)vu.dishes=Array.from(inputs).map(i=>i.value);
}
function vuDishRows(){
  const rows=vuDishDraft();
  return `<div class="vu-dishes">${rows.map((v,i)=>`<div class="vu-dish-row"><input type="text" name="dish" data-vu-sugg="1" maxlength="160" value="${esc(v)}" placeholder="${i?vuT('Kolejne danie'):vuT('Nazwa dania')}" autocomplete="off" enterkeyhint="done">${rows.length>1?`<button type="button" class="vu-dish-del" data-vu="dish-del" data-i="${i}" aria-label="${vuT('Usuń danie')} ${i+1}">${vuIcon('close')}</button>`:''}</div>`).join('')}</div>`+
    (rows.length<8?`<button type="button" class="vu-dish-add" data-vu="dish-add">${vuIcon('plus')}${vuT('Dodaj kolejne danie')}</button>`:'');
}

function vuLocalTime(){
  const now=new Date();
  return `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}

function vuMealForm(){
  if(!vuWritable())return vuFood();
  const options=MEALS.map(([k,n])=>`<option value="${k}"${k===vu.meal?' selected':''}>${vuT(n)}</option>`).join('');
  return vuHeader('Zapisz posiłek','Co było na Twoim talerzu?')+
    `<form class="vu-form" data-vu-form="meal"><label>${vuT('Posiłek')}<select name="meal">${options}</select></label><fieldset class="vu-fieldset"><legend>${vuT('Co jadłeś?')}</legend>${vuDishRows()}</fieldset><label>${vuT('Rzeczywista godzina')}<input type="time" name="time" value="${esc(vu.edit?.kind==='meal'?vu.edit.row.sportTime||vuLocalTime():vuLocalTime())}" required></label><label class="vu-photo-label">${vuIcon('camera')} ${vuT('Zdjęcie (opcjonalnie)')}<input type="file" name="photo" accept="image/*" class="vu-file"><span class="vu-file-btn" data-empty="${vuT('Dodaj zdjęcie')}">${vuT('Dodaj zdjęcie')}</span></label>${vuTogether()}<p class="vu-footnote">${vuT('Wpisz nazwę lub dodaj zdjęcie. Zmiany rodzinne zsynchronizują się po połączeniu.')}</p><p class="vu-form-error" role="alert"></p><button type="submit" class="vu-primary">${vuIcon('check')}${vuT('Zapisz posiłek')}</button><button type="button" class="vu-secondary" data-vu="page" data-page="food">${vuT('Anuluj')}</button></form>`;
}

function vuMove(){
  const d=day();
  return vuHeader('Ruch','Wybierz aktywność i czas.')+
    (vuWritable()?vuActDial():`<p class="vu-footnote">${vuT('Podgląd aktywności, bez dodawania wpisów.')}</p>`)+
    `<button type="button" class="vu-link vu-timer-link" data-vu="page" data-page="timer">${vuIcon('clock')}<span><strong>${vuT('Licznik treningowy')}</strong><small>${vuT('Zmierz czas i zapisz go jako ruch')}</small></span>${vuIcon('chevron','vu-arrow')}</button>`+
    `<section class="vu-log"><h2>${vuT('Moje aktywności')} <span>${vuMinutes(d)} min</span></h2>${(d.activities||[]).map((a,i)=>`<div class="vu-log-row">${vuIcon('move')}<span><strong>${esc(a.name||'')}</strong><small>${a.sportTime?esc(a.sportTime)+' · ':''}${Math.max(0,Number(a.min)||0)} min</small></span>${vuWritable()?`<button type="button" data-vu="edit-activity" data-index="${i}" aria-label="Edytuj aktywność">✎</button><button type="button" data-vu="remove-activity" data-index="${i}" aria-label="${vuT('Usuń aktywność')}">${vuIcon('close')}</button>`:''}</div>`).join('')||`<p>${vuT('Nie ma jeszcze wpisów.')}</p>`}</section>`;
}

function vuHydro(){
  const d=day(),water=vuWater(d);
  const options=(typeof ku!=='undefined'&&Array.isArray(ku.drinks)?ku.drinks:[]).slice(0,18).map(x=>x.name).filter(Boolean);
  const names=[...new Set(['Herbata owocowa','Kefir',...options])];
  return vuHeader('Woda','Dotknij kółka, żeby dodać szklankę.')+
    `<section class="vu-hydro-hero"><div class="vu-water-art">${vuIcon('water')}</div>${vuWritable()?`<button type="button" class="vu-ring-tap" data-vu="water" data-delta="1" aria-label="${vuT('Dodaj szklankę')}: ${water} / ${WATER_GOAL}">`:''}${vuRing(water,WATER_GOAL,`${vuIcon('water')}<strong>${water}<small>/${WATER_GOAL}</small></strong><span>${vuT(vuWritable()?'dotknij, +1':'szklanek')}</span>`,'vu-ring-aqua')}${vuWritable()?'</button>':''}<p>${esc((water*GLASS_ML/1000).toLocaleString(appLocale(),{maximumFractionDigits:2}))} l · ${GLASS_ML} ml / ${vuT('szklanka')}</p>${vuWritable()?`<div class="vu-water-buttons"><button type="button" data-vu="water" data-delta="-1" aria-label="${vuT('Odejmij szklankę')}"${water===0?' disabled':''}>−</button><button type="button" class="vu-primary" data-vu="water" data-delta="1">${vuIcon('plus')}${vuT('Dodaj szklankę')}</button></div>${parent&&water?`<button type="button" class="chip" data-vu="clear-water">Usuń wodę z tego dnia</button>`:''}`:''}</section>`+
    `<section class="vu-log"><h2>${vuT('Inne napoje')}</h2>${(d.drinks||[]).map((a,i)=>`<div class="vu-log-row">${vuIcon('water')}<span><strong>${esc(a.name||'')}</strong><small>${Math.max(0,Number(a.ml)||0)} ml${a.sportTime?' · '+esc(a.sportTime):''}</small></span>${vuWritable()?`<button type="button" data-vu="edit-drink" data-index="${i}" aria-label="Edytuj napój">✎</button><button type="button" data-vu="remove-drink" data-index="${i}" aria-label="${vuT('Usuń napój')}">${vuIcon('close')}</button>`:''}</div>`).join('')||`<p>${vuT('Nie ma jeszcze wpisów.')}</p>`}</section>`+
    (typeof vuWaterRemCard==='function'?vuWaterRemCard():'')+(vuWritable()?`<form class="vu-form" data-vu-form="drink"><label>${vuT('Napój')}<input type="text" name="name" maxlength="100" list="vu-drinks" value="${esc(vu.edit?.kind==='drink'?vu.edit.row.name:'')}" required placeholder="${vuT('Wybierz lub wpisz')}"><datalist id="vu-drinks">${names.map(n=>`<option value="${esc(tr(n))}"></option>`).join('')}</datalist></label><label>${vuT('Ilość (ml)')}<input type="number" name="ml" min="1" max="3000" step="1" value="${vu.edit?.kind==='drink'?Number(vu.edit.row.ml)||250:250}" required></label><label>${vuT('Godzina')}<input type="time" name="time" value="${esc(vu.edit?.row?.sportTime||vuLocalTime())}" required></label><p class="vu-form-error" role="alert"></p><button type="submit" class="vu-primary">${vuIcon('plus')}${vuT(vu.edit?.kind==='drink'?'Zapisz zmianę':'Dodaj napój')}</button></form>`:`<p class="vu-footnote">${vuT('Nowe wpisy wprowadź na koncie rodziny.')}</p>`);
}

function vuClub(){
  if(vuOwnPl()){vuLvSetSeen(vuLv().lv);return vuLevelPage();}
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
  const top=`<section class="vu-level"><div><small>${vuT('POZIOM')} ${lv.n}</small><h2>${vuT(lv.name)}</h2></div><i>${vuIcon('bolt')}</i><div class="vu-level-bar"><span style="width:${fill}%"></span></div><p>${lv.next?(vuEn()?`${lv.p} / ${lv.to} pts to ${esc(tr(lv.next))}`:`${lv.p} / ${lv.to} pkt do poziomu ${esc(tr(lv.next))}`):(vuEn()?`${lv.p} pts · top level`:`${lv.p} pkt · najwyższy poziom`)}</p></section>`+
    `<section class="vu-log vu-challenges"><h2>${vuT('Wyzwania')}</h2><div class="vu-log-row">${vuIcon('water')}<span><strong>${vuT(ch.title)}</strong><small>${vuEn()?`${ch.n} of ${ch.goal} this week${ch.done?' · completed':''}`:`${ch.n} z ${ch.goal} w tym tygodniu${ch.done?' · ukończone':''}`}</small></span></div><div class="vu-log-row">${vuIcon('flame')}<span><strong>Seria 7 dni z monetą</strong><small>${vuEn()?`${Math.min(streak,7)} of 7${streak>=7?' · completed':''}`:`${Math.min(streak,7)} z 7${streak>=7?' · ukończone':''}`}</small></span></div><div class="vu-log-row">${vuIcon('move')}<span><strong>150 minut ruchu w tygodniu</strong><small>${Math.min(150,vuWeekDays().filter(k=>k<=dayKey()).reduce((a,k)=>a+vuMinutes(vuDayData(k)),0))}${vuEn()?' of 150 min':' z 150 min'}</small></span></div></section>`+
    `<p class="vu-footnote">${vuT('Punkty: 2 za potwierdzony posiłek, 5 za pełną wodę, do 6 za ruch i 10 za monetę dnia.')}</p>`;
  return vuHeader('Klub','Skarbonka, poziom, wyzwania i odznaki.')+vuPiggy()+top+
    (vuRewardsOn()?(()=>{const L=vuLedger();if(vuOwnDay())return '';return `<section class="vu-log"><h2>${vuT('Monetki za nawyki')}</h2><p>${vuEn()?`${L.days} days with a coin · ${L.weeks} full weeks (+${vuMoney(L.bonus)} each)`:`${L.days} dni z monetą · ${L.weeks} pełnych tygodni (po +${vuMoney(L.bonus)})`}</p><p>${vuEn()?`Earned ${vuMoney(L.total)} · settled ${vuMoney(L.paid)} · to collect ${vuMoney(L.toPay)}`:`Zarobione ${vuMoney(L.total)} · rozliczone ${vuMoney(L.paid)} · do odebrania ${vuMoney(L.toPay)}`}</p><p>${vuT('Monety to tylko licznik postępów. O nagrodzie, jej wysokości i finansowaniu decydują rodzice – nie aplikacja ani jej autorzy.')}</p></section>`;})()+`<section class="vu-log"><h2>${vuT('Historia monet')}</h2>${completed.slice(0,30).map(([k])=>{const pd=vuCoinPaid(k.slice(0,10));return `<div class="vu-log-row"><i class="vu-day-coin${pd?' paid':''}" aria-hidden="true">★</i><span>${esc(vuFormatDate(k.slice(0,10)))}${pd?` <small>· ${vuT('rozliczona')}</small>`:''}</span><strong>${vuOwnDay()?'★':esc(vuMoney(Number(rw().perDay)))}</strong></div>`;}).join('')||'<p>Moneta pojawi się po osiągnięciu pierwszego celu.</p>'}</section>`:'')+
    `<section class="vu-log"><h2>${vuT('Moja kolekcja')}</h2><div class="vu-badges">${badges.map(([ic,name,desc,on],i)=>`<article class="vu-badge ${on?'earned':'locked'}" style="--badge-h:${[65,192,258,104,34,205][i]}"><div class="vu-medal">${vuIcon(ic)}</div><strong>${vuT(name)}</strong><small>${vuT(desc)}</small><span>${on?vuT('Odkryto'):vuT('Do odkrycia')}</span></article>`).join('')}</div></section>`+
    `<p class="vu-footnote">${vuT('Odznaki nie oceniają wagi, kalorii ani ilości jedzenia.')}</p>`;
}

function vuSoundAction(t){
  const a=t.dataset.vu;
  const v=a==='meal-alert'||VU_SOUNDS.some(([key])=>key===t.dataset.v)?t.dataset.v:'dzwonek';
  if(a==='sound-test'||a==='meal-sound-test')return vuBeep(1,false,a==='sound-test'?vuSound():vuMealSound());
  if(a==='meal-alert'&&!['on','off'].includes(v))return;
  const prefs=vuPrefs();
  if(a==='meal-alert')prefs.mealAlert=v==='on';
  else prefs[a==='sound'?'sound':'mealSound']=v;
  if(!vuPrefsSave(prefs)){
    const body=t.closest?.('.vu-section-body');
    if(body)body.innerHTML='<p role="alert">'+vuT('Nie udało się zapisać ustawień.')+'</p>'+vuAlerts();
    return;
  }
  if(a!=='sound')void vuMealAlertSync();
  if(a!=='meal-alert'||prefs.mealAlert)vuBeep(1,false,a==='sound'?vuSound():vuMealSound());
  const body=t.closest?.('.vu-section-body');
  if(!body)return render();
  body.innerHTML=vuAlerts();
  body.querySelector(`[data-vu="${a}"][data-v="${v}"]`)?.focus({preventScroll:true});
}
function vuAlerts(){
  const on=vuMealAlertOn();
  return vuMealAlertCard()+vuSoundCard()+
    `<p class="vu-footnote">${vuT('Budzik ustawisz w panelu snu.')}</p>`+
    (on?'':`<p class="vu-footnote">${vuT('Przy wyłączonych przypomnieniach kapsel „Dodaj posiłek” nadal pojawia się na ekranie Dziś.')}</p>`);
}

function vuMore(){
  return vuHeader('Więcej','Wszystkie Twoje funkcje w jednym miejscu.')+(typeof vuStartCard==='function'?vuStartCard():'')+
    `<div class="vu-stack">${typeof vuOwnPl==='function'&&vuOwnPl()?vuPage('train','Trening','dumbbell','Plan, seria i przypomnienia')+vuPage('grow','Rozwój','star','Samopoczucie i jeden krok dziennie')+vuPage('motiva','MOTIVA','bolt','Myśl na dziś, ćwiczenia i programy'):''}${vuPage('sleep','Mój sen','clock',(()=>{const z=vuSleepData();return z.bed+'–'+z.wake;})())}${vuPage('timer','Licznik treningowy','bolt')}${vuPage('progress','Twój tydzień','star')}${vuPage('move','Ruch','move')}${vuPage('water','Woda','water')}${vuPage('plan','Plan dnia','calendar')}${vuPage('club',vuOwnPl()?'Twój poziom':'Klub','club')}<button type="button" class="vu-link" data-tab="przepisy">${vuIcon('recipe')}<span><strong>${vuT('Dania dla mnie')}</strong><small>${vuT('Przepisy i pomysły')}</small></span>${vuIcon('chevron','vu-arrow')}</button><button type="button" class="vu-link" data-tab="sprawdz">${vuIcon('search')}<span><strong>${vuT('Sprawdź produkt')}</strong><small>${vuT('Zalecenia specjalisty')}</small></span>${vuIcon('chevron','vu-arrow')}</button><button type="button" class="vu-link" data-action="cal-peek">${vuIcon('calendar')}<span><strong>${vuT('Kalendarz')}</strong></span>${vuIcon('chevron','vu-arrow')}</button><button type="button" class="vu-link" data-action="open-settings">${vuIcon('family')}<span><strong>${vuT('Rodzina i ustawienia')}</strong><small>${vuT('Przypomnienia, prywatność, konto i dane')}</small></span>${vuIcon('chevron','vu-arrow')}</button>${vitaup.demo||vitaup.deviceKey?'':`<button type="button" class="vu-link" data-action="vitaup-logout">${vuIcon('exit')}<span><strong>${vuT('Wyloguj się')}</strong><small>${vuT(vitaup.local?'Profil zostanie na tym telefonie':'Zmiana konta lub nowe konto')}</small></span>${vuIcon('chevron','vu-arrow')}</button>`}</div><section class="vu-appearance"><h2>${vuT('Wygląd')}</h2><div role="group" aria-label="${vuT('Wygląd')}">${vitaupThemes.map(([id,n])=>`<button type="button" data-action="theme" data-v="${id}" aria-pressed="${state.theme===id}">${vuT(n)}</button>`).join('')}</div></section>`;
}

function vuQuick(){return vuQuickWheel();}

function vitaupSportRender(){
  if(typeof vuMotLang==='function')vuMotLang();
  vuRingPaint();
  void vuWakeSync();
  if(vitaup.connected&&(!parent||vuOwnDay())){
    vuMealWatch();
    // Powiadomienia przeplanowujemy, gdy zmienią się pory posiłków albo ustawienia sygnału.
    const sig=JSON.stringify([cur().id,appLocale(),vuMealAlertOn(),vuMealSound(),MEALS.map(m=>vuMealTime(m[0]))]);
    if(vuMealAlertSync.sig!==sig){vuMealAlertSync.sig=sig;void vuMealAlertSync();}
    if(typeof vuPlanWatch==='function')vuPlanWatch();
  }
  const pages={home:vuHome,food:vuFood,move:vuMove,water:vuHydro,plan:vuPlan,progress:vuProgress,club:vuClub,more:vuMore,quick:vuQuick,'add-meal':vuMealForm,sleep:vuSleepPage,timer:vuTimerPage,'sleep-facts':vuSenFactsPage,calm:vuSenCalmPage,motiva:vuMotPage,train:vuTrPage,lazy:vuLazyPage,grow:vuKiDayPage,'grow-road':vuKiRoadPage,'grow-set':vuKiSetPage,'grow-week':vuKiWeekPage,colors:vuColorsPage};
  const back=parent&&!vuOwnDay()&&vu.page!=='home'?`<button type="button" class="vu-link" data-vu="page" data-page="home">‹ ${vuT('Dziennik')} · ${esc(pName(cur()))}</button>`:'';
  const html=`<div class="vu-app${parent&&!vuOwnDay()?' vu-journal':''}${vu.page==='move'?' vu-short vu-act':vu.page==='add-meal'?' vu-short':''}">${back}${(pages[vu.page]||vuHome)()}</div>`;
  return typeof ZdsI18n!=='undefined'&&ZdsI18n.lang()==='en'?ZdsI18n.fragment(html):html;
}

function vitaupSportRestoreNav(nav){
  if(nav?.dataset.vuNav==='1'&&vu.nav!==null){nav.innerHTML=vu.nav;delete nav.dataset.vuNav;}
}

/* W panelu rodzica dolny pasek też ma pięć miejsc i zawsze prowadzi z powrotem do własnego dnia. */
function vuParentNav(nav){
  if(!nav||!vitaup.connected||!vuCanMyDay())return;
  vu.nav=nav.innerHTML;nav.dataset.vuNav='1';
  const tabs=[['my-day','Mój profil','user'],['dzis','Dziennik','food'],['plan','Plan','calendar'],['przepisy','Przepisy','recipe'],['sprawdz','Sprawdź','search']];
  nav.innerHTML=tabs.map(([id,l,ic])=>`<button type="button" ${id==='my-day'?'class="vu-nav-me" data-vu="my-day"':`data-tab="${id}"`}${tab===id?' aria-current="page"':''}><i>${vuIcon(ic)}</i><span>${vuT(l)}</span></button>`).join('');
}
function vitaupSportNav(nav){
  if(parent&&!vuOwnDay())return vuParentNav(nav);
  if(!nav||!vitaup.connected||(parent&&!vuOwnDay()))return;
  vu.nav=nav.innerHTML;nav.dataset.vuNav='1';
  const page=tab==='dzis'?vu.page:'more';
  const active=page==='add-meal'?'food':['water','move','plan','progress','sleep','timer','sleep-facts','calm','colors'].includes(page)?'more':(page.startsWith('grow')||['motiva','train'].includes(page))?'home':page==='lazy'?'quick':page;
  const tabs=[['home','Dziś','home'],['food','Posiłki','food'],['quick','Dodaj','plus'],['club',vuOwnPl()?'Poziom':'Klub','club'],['more','Więcej','more']];
  nav.innerHTML=tabs.map(([id,label,ic])=>`<button type="button" class="${id==='quick'?'vu-nav-plus':''}" data-vu="page" data-page="${id}"${active===id?' aria-current="page"':''}><i>${vuIcon(ic)}</i><span>${vuT(label)}</span></button>`).join('');
}

function vuGo(page,keepEdit=false){
  vu.dishes=null;
  if(!keepEdit)vu.edit=null;
  if(!['home','food','move','water','plan','progress','club','more','quick','add-meal','sleep','timer','sleep-facts','calm','motiva','train','lazy','grow','grow-road','grow-set','grow-week','colors'].includes(page))return;
  vu.arc=null;
  if(page.startsWith('grow'))Object.assign(vuKi,{set:null,k:0,eve:null,week:null,edit:false,msg:'',drafts:{}});
  if(!keepEdit||page!=='move')vuActReset();
  vu.withKids=[];
  if(typeof vuMotUi!=='undefined')vuMotUi.focus=false;
  vu.notice='';vu.formToken++;vu.page=page;tab='dzis';addOpen=null;editOpen=null;
  render();window.scrollTo(0,0);
}

function vitaupSportClick(t){
  // Rodzic planuje posiłki i prowadzi bazę potraw, więc te akcje działają także w panelu rodzica.
  const parentOk=['resolve-family','plan-open','copy-save','family-import','family-import-confirm','family-import-cancel','pay-out','reward-ack','plan-day','plan-pick','plan-cancel','plan-add','plan-del','plan-accept','dish-base-del','sugg-pick'];
  if(!vitaup.connected)return;
  const action=t.dataset.vu;
  if(['sound','meal-alert','meal-sound','meal-sound-test','sound-test'].includes(action)){
    if(parent&&(tab!=='profile'||!canParent()||vitaup.deviceKey))return;
    return vuSoundAction(t);
  }
  if(action==='ring-open'){
    if(parent&&!vuOwnDay()&&vuCanMyDay()){vitaupSportReset();state.current=state.meId;journalDate=null;}
    return vuGo('colors');
  }
  if(action.startsWith('ring-')&&vu.page==='colors')return vuRingClick(action,t);
  if(action==='my-day'&&!parent)return void vuOpenMyDay();
  if(action==='start-own'&&vuOwnDay()){try{if(vuStartOwn())localStorage.removeItem(VU_START_KEY);else localStorage.setItem(VU_START_KEY,state.meId);}catch(e){vu.notice='Nie udało się zapisać ustawienia.';}return render();}
  if(action==='my-day'&&parent&&state.fam?.role==='rodzic'&&!vitaup.deviceKey&&state.profiles.some(p=>p.id===state.meId&&p.role!=='dziecko')){
    vitaupSportReset();state.current=state.meId;journalDate=null;return vuGo('home');
  }
  if(parent&&!vuOwnDay()&&!parentOk.includes(action)){
    if(action==='page'&&!['home','food','water','move','add-meal'].includes(t.dataset.page))return;
    if(!['page','date','accent'].includes(action)&&(!vuParentJournal()||tab!=='dzis'||
      !['resolve','filter','sport','act-pick','act-own','act-min','act-del','meal','toggle-meal','dish-add','dish-del','water','clear-water','remove-meal','remove-photo','edit-meal','edit-activity','edit-drink','remove-activity','remove-drink','propose'].includes(action)))return;

  }
  if(action==='accent'&&vuTintMe()){
    if(vuTints().some(([k])=>k===t.dataset.color)){
      try{localStorage.setItem(vuAccentKey(),t.dataset.color);}catch{vu.notice='Nie udało się zapisać koloru.';}
    }else vu.colors=!vu.colors;
    return render();
  }
  if(t.dataset.vu==='pay-out')return void vuPayOut();
  if(t.dataset.vu==='reward-ack'){try{localStorage.setItem(VU_REWARD_ACK,'1');}catch(e){}return render();}
  const a=t.dataset.vu;
  if(a==='page')return vuGo(t.dataset.page);
  if(a==='home'){journalDate=null;return vuGo('home');}
  if(a==='tm')return vuTimerClick(t);
  if(a==='plan-day'){if(vuPlanDays().includes(t.dataset.iso)){vu.planIso=t.dataset.iso;vu.pick=null;}return render();}
  if(a==='plan-open'){
    const iso=t.dataset.iso;if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||'')||iso<dayKey())return;
    vu.planIso=iso;vu.pick=null;
    if(parent&&!vuOwnDay())tab='plan';else if(vu.page!=='plan'||tab!=='dzis')return vuGo('plan');
    render();return window.scrollTo(0,0);
  }
  if(a==='plan-pick'){vu.pick={iso:t.dataset.iso,key:t.dataset.key};vu.pickQ='';render();return vuShowPick();}
  if(a==='plan-cancel'){vu.pick=null;vu.pickQ='';return render();}
  if(a==='plan-add')return vuPlanAdd({rid:t.dataset.rid});
  if(a==='plan-del'||a==='plan-accept')return vuPlanRowAction(a,t);
  if(a==='dish-base-del')return vuDishBaseDel(t.dataset.id);
  if(a==='sugg-pick')return vuSuggPick(t);
  if(a==='propose'){
    const iso=ZdsRecipes.dayAfter(dayKey(),1);
    vu.planIso=iso;vu.pick={iso,key:t.dataset.key};vu.pickQ='';
    if(parent&&!vuOwnDay()){tab='plan';render();return vuShowPick();}
    vuGo('plan');return vuShowPick();
  }
  if(a==='dish-add'){vuDishSync();vuDishDraft().push('');return render();}
  if(a==='dish-del'){vuDishSync();const rows=vuDishDraft();rows.splice(Number(t.dataset.i)||0,1);if(!rows.length)rows.push('');return render();}
  if(a==='bubble-open'){vu.bubbleOpen=true;return render();}
  if(a==='bubble-close'){vu.bubbleOpen=false;vu.bubbleOff=vuMealSlot(vuMealDue());return render();}
  if(a.startsWith('sleep-'))return vuSleepClick(a,t);
  if(a.startsWith('sen-'))return vuSenClick(a,t);
  if(a.startsWith('mot-'))return vuMotClick(a,t);
  if(a.startsWith('tr-'))return vuTrClick(a,t);
  if(a.startsWith('lazy-'))return vuLazyClick(a,t);
  if(a.startsWith('ki-'))return vuKiClick(a,t);
  if(a.startsWith('act-'))return vuActClick(a,t);
  if(a==='word-keep')return vuWordKeep();
  if(a==='lv-seen'){vuLvSetSeen(vuLv().lv);return vuGo('club');}
  if(a==='resolve')return vuResolveConflict(t.dataset.choice);
  if(a==='resolve-family')return vuResolveFamily(t.dataset.kind,t.dataset.choice);
  if(a==='copy-save')return vuCopySave();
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
  if(parent&&(a.startsWith('remove-')||a==='clear-water')&&!t.confirmed){
    const original=state,profile=cur().id,date=journalKey(),snapshot=JSON.stringify(day()),dataset={...t.dataset};
    return askConfirm({title:a==='clear-water'?'Usunąć całą wodę z tego dnia?':'Usunąć wpis?',text:pName(cur())+' · '+date,yes:'Usuń'}).then(ok=>{
      if(ok&&vuParentJournal()&&state===original&&cur().id===profile&&journalKey()===date&&JSON.stringify(day())===snapshot)
        vitaupSportClick({dataset,confirmed:true});
    });
  }
  const before=JSON.parse(JSON.stringify(state));
  const d=day();

  if(a==='clear-water'&&parent){d.water=0;
  }else if(a==='toggle-meal'){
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
  if(a.startsWith('remove-')){vu.edit=null;vu.dishes=null;vu.formToken++;}
  d.u=Date.now();if(!vuPersist(before)){state=before;vu.notice=tr('Brak miejsca lub nierozwiązany konflikt. Zmiana nie została zapisana.');}else vu.notice=tr(vitaup.local?'Zapisano na urządzeniu.':vitaup.demo?'Zmieniono wpis.':'Wpis czeka na synchronizację.');render();
}

function vitaupSportInput(t){
  if(t?.dataset?.vuSugg){vuSuggShow(t);return true;}
  // Rodzic planuje posiłki na dowolny dzień kalendarza.
  if(t?.dataset?.vuDate==='plan'){
    const v=String(t.value||'');
    if(/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>=dayKey()){vu.planIso=v;vu.pick=null;render();}
    return true;
  }
  // Szukanie w bazie potraw filtruje gotową listę, żeby nie przerysowywać pola podczas pisania.
  if(t?.dataset?.vuInput==='pick'){
    vu.pickQ=t.value;
    const q=t.value.trim().toLowerCase();
    document.querySelectorAll('.vu-pick-list button').forEach(b=>{b.hidden=!!q&&!b.textContent.toLowerCase().includes(q);});
    return;
  }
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
  if(form?.dataset?.vuForm==='payout'&&parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true)
    return vuPayOut(Number(new FormData(form).get('amount')),(m)=>{const e=form.querySelector('[role=alert]');if(e)e.textContent=tr(m);});
  if(form?.dataset?.vuForm==='range'){
    const e=form.querySelector('[role=alert]');
    return vuSetRange(new FormData(form),(m)=>{if(e)e.textContent=tr(m);});
  }
  if(!vitaup.connected||!vuWritable()||!form?.dataset?.vuForm||(parent&&!vuJournalForm(form))||form.isConnected===false)return;
  const data=new FormData(form), kind=form.dataset.vuForm, name=String(data.get('name')||'').trim(), time=String(data.get('time')||'');
  const error=form.querySelector('.vu-form-error'), button=form.querySelector('[type=submit]');
  const fail=(msg)=>{if(error)error.textContent=tr(msg);};
  if(kind==='settings')return vuSaveSettings(data,fail);
  if(kind==='plan'&&vu.pick){
    if(!name)return fail('Wpisz nazwę dania.');
    if(name.length>160)return fail('Nazwa dania może mieć najwyżej 160 znaków.');
    return vuPlanAdd({name});
  }
  if(kind==='dish'){
    if(!(vitaup.local||vitaup.demo||vuParentWrite()))return fail('Bazę potraw zmienia rodzic.');
    if(!name||name.length>80)return fail('Podaj nazwę dania (do 80 znaków).');
    const mealKey=String(data.get('meal')||'');
    if(mealKey&&!MEALS.some(m=>m[0]===mealKey))return fail('Wybierz posiłek z listy.');
    const kcal=Number(data.get('kcal')||0);
    if(!Number.isFinite(kcal)||kcal<0||kcal>3000)return fail('Kalorie od 0 do 3000.');
    const before=JSON.parse(JSON.stringify(state));
    state.recipes=(state.recipes||[]).concat([{id:'c-'+uid(),name,posilki:mealKey?[mealKey]:MEALS.map(m=>m[0]),
      porcje:1,czas:0,urz:[],kcal:Math.round(kcal),opis:tr('Danie z bazy rodziny.'),skladniki:[],kroki:[]}]);
    if(!vuDishBaseSave(before)){state=before;return fail('Nie udało się zapisać dania.');}
    vu.notice=tr(vitaup.local?'Danie dodane do bazy.':'Danie czeka na synchronizację.');return render();
  }
  if(kind==='plan'&&vu.planMeal){
    if(name.length>160)return fail('Plan może mieć najwyżej 160 znaków.');
    const before=JSON.parse(JSON.stringify(state)),slot=journalKey()+'|'+vu.planMeal;
    const plan=vuActivePlan();if(!plan)return fail('Nie udało się odczytać planu.');
    if(name)plan[slot]=[{name}];else delete plan[slot];
    if(!vuPlanSave(before,plan)){state=before;return fail('Nie udało się zachować planu.');}
    vu.planMeal=null;vu.notice=vitaup.local||vuOwnDay()?'Plan zapisany na urządzeniu.':vitaup.demo?'Plan zapisany w demo.':'Plan czeka na synchronizację.';return render();
  }
  if(!vuValidTime(time))return fail('Podaj poprawną godzinę.');
  if(button?.disabled)return;
  const before=JSON.parse(JSON.stringify(state));let saved=null;const shared=[];
  const originalState=state, originalDate=journalKey(), profile=cur().id, token=++vu.formToken;
  if(button)button.disabled=true;
  try{
    if(kind==='meal'){
      const key=String(data.get('meal')||'');
      const dishes=data.getAll('dish').map(x=>String(x||'').trim()).filter(Boolean);
      if(!dishes.length&&name)dishes.push(name);
      if(!MEALS.some(x=>x[0]===key)||dishes.length>8||dishes.some(x=>x.length>160))return fail('Sprawdź nazwy dań i rodzaj posiłku.');
      const photo=await vuPhoto(data.get('photo'));
      if(!dishes.length&&!photo&&!(vu.edit?.kind==='meal'&&photosOf(vu.edit.row).length))return fail('Wpisz nazwę lub dodaj zdjęcie.');
      // Po oczekiwaniu na plik ponownie sprawdź sesję, profil, datę i trasę.
      if(!vuWritable()||!vitaup.connected||(parent&&!vuJournalForm(form))||state!==originalState||cur().id!==profile||journalKey()!==originalDate||vu.formToken!==token)return;
      const d=day(originalDate,profile), m=meal(d,key);
      if(vu.edit?.kind==='meal'){
        if(vu.edit.key!==key||vu.edit.row!==m)return fail('Wpis zmienił się. Otwórz go ponownie.');
        const old=[...(m.items||[])];
        m.items=dishes.map(name=>{
          const i=old.findIndex(x=>x.name===name);
          return i<0?{name,kid:true,sportTime:time}:old.splice(i,1)[0];
        });
      }else for(const dish of dishes)(m.items||=[]).push({name:dish,kid:true,sportTime:time});
      if(photo){m.photos=photosOf(m).concat(photo);delete m.photo;}
      m.done=true;m.sportTime=time;d.u=Date.now();vu.dishes=null;
      for(const id of vuTogetherIds(data)){
        const kd=day(originalDate,id),km=meal(kd,key),have=new Set((km.items||[]).map(x=>x.name));
        for(const dish of dishes)if(!have.has(dish))(km.items||=[]).push({name:dish,kid:true,sportTime:time});
        if(photo){km.photos=photosOf(km).concat(photo);delete km.photo;}
        km.done=true;km.sportTime=time;kd.u=Date.now();shared.push(id);
      }
      if(form.dataset.vuStay==='1'){vu.bubbleOpen=false;vu.bubbleOff=vuMealSlot(key);}else vu.page='food';
    }else if(kind==='activity'){
      const min=Number(form.querySelector('#vu-duration-number')?.value||data.get('minutes'));
      if(!name||name.length>100||!Number.isInteger(min)||min<5||min>180)return fail('Podaj aktywność i poprawny czas.');
      const d=day(originalDate,profile);const entry={name,min,sportTime:time};if(vu.edit?.kind==='activity'){
        if(d.activities?.[vu.edit.index]!==vu.edit.row)return fail('Wpis zmienił się. Otwórz go ponownie.');
        d.activities[vu.edit.index]={...vu.edit.row,...entry};
      }else{
        (d.activities||=[]).push(entry);
        for(const id of vuTogetherIds(data)){const kd=day(originalDate,id);(kd.activities||=[]).push({...entry});kd.u=Date.now();shared.push(id);}
      }d.u=Date.now();vu.page='move';saved={name,min};
    }else if(kind==='drink'){
      const ml=Number(data.get('ml'));
      if(!name||name.length>100||!Number.isInteger(ml)||ml<1||ml>3000)return fail('Podaj napój i poprawną ilość.');
      const d=day(originalDate,profile);const entry={id:'wlasny',name,ml,kid:true,sportTime:time};if(vu.edit?.kind==='drink'){
        if(d.drinks?.[vu.edit.index]!==vu.edit.row)return fail('Wpis zmienił się. Otwórz go ponownie.');
        d.drinks[vu.edit.index]={...vu.edit.row,...entry};
      }else (d.drinks||=[]).push(entry);d.u=Date.now();vu.page='water';
    }else return;
    if(!vuPersist(before,[cur().id,...shared])){state=before;return fail('Brak miejsca lub nierozwiązany konflikt. Wpis nie został zapisany.');}
    if(saved){if(vu.ownAct)vuActRemember(saved.name,saved.min);const kept=vuActList().find(x=>x[0]===saved.name||tr(x[0])===saved.name);if(kept){vu.sport=kept[0];vu.duration=saved.min;}vuActReset();}
    vu.edit=null;vu.withKids=[];vu.notice=shared.length?tr('Zapisane razem:')+' '+shared.map(id=>pName(state.profiles.find(p=>p.id===id))).join(', '):tr(vitaup.local?'Zapisano na urządzeniu.':vitaup.demo?'Zapisano w demo.':'Wpis czeka na synchronizację.');render();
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
function vuNativeStore(){return (typeof window!=='undefined'&&window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.VitaUpBackup)||null;}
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
function vuParentJournal(){
  return parent&&vuParentWrite()&&vitaup.connected&&!vitaup.deviceKey&&!vitaup.local&&!vitaup.demo&&
    !!state.meId&&state.current===cur().id&&(cur().role==='dziecko'||cur().id===state.meId);
}
function vuJournalForm(form){
  return tab==='dzis'&&vuParentJournal()&&(['meal','activity','drink'].includes(form.dataset.vuForm)||
    (vuOwnDay()&&form.dataset.vuForm==='plan'));
}
function vuFamilyWritable(){return vuParentJournal()|| window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true&&vitaup.connected&&!vitaup.local&&!vitaup.demo&&!parent&&
  (cur().id===state.meId||!vitaup.deviceKey&&state.fam?.role==='rodzic');}
function vuWritable(){return parent?vuParentJournal():vitaup.demo||vitaup.local||vuFamilyWritable();}
const vuQueueKey=()=>`vitaup.pending.${state.meId}`;
let vuFlushing=false,vuFlushAgain=false;
function vuQueue(){try{return JSON.parse(localStorage.getItem(vuQueueKey())||'{}');}catch(e){return {};}}
const vuFamilyQueueKey=()=>`vitaup.family.pending.${state.meId}`;
function vuFamilyQueue(){try{return JSON.parse(localStorage.getItem(vuFamilyQueueKey())||'{}');}catch(e){return {};}}
const VU_FAM_KEY={plan:'plan',reward:'prof',recipes:'recipes'};
function vuRecipeMap(list){const out={};for(const r of list||[])if(r&&r.id)out[r.id]=r;return out;}
function vuPersistFamily(kind,before){
  const parentWrite=parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true;
  const mayWrite=kind==='plan'?vuFamilyWritable()||parentWrite:parentWrite;
  if(!mayWrite||!['plan','reward','recipes'].includes(kind))return false;
  const queue=vuFamilyQueue(), prior=before||state;
  if(queue[kind]?.conflict)return false;
  const data=kind==='plan'?state.plan:kind==='recipes'?vuRecipeMap(state.recipes):state.reward;
  queue[kind]||={expected:prior.familyVersions?.[VU_FAM_KEY[kind]]||null,
    base:kind==='plan'?prior.familyBase?.plan||{}:kind==='recipes'?prior.familyBase?.recipes||{}:prior.reward||{}};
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
async function vuFlushPending(retryMerge=true){
  if(vuFlushing){vuFlushAgain=true;return;}
  if(window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE!==true||!vitaup.connected||vitaup.local||vitaup.demo||!navigator.onLine)return;
  const owner=state.meId,device=vitaup.deviceKey;
  const sameSession=()=>vitaup.connected&&state.meId===owner&&vitaup.deviceKey===device;
  let mergedDay=false;
  vuFlushing=true;
  try{
    for(const [key,entry] of Object.entries(vuQueue())){
      const [iso,member]=key.split('|');
      if(entry.conflict||!state.profiles.some(p=>p.id===member&&
        (member===owner||!device&&state.fam?.role==='rodzic'&&p.role==='dziecko')))continue;
      let reply;
      try{reply=vitaup.deviceKey?await ZdsSync.vitaUpWriteChildDay(vitaup.deviceKey,iso,entry.expected,entry.data)
        :await ZdsSync.vitaUpWriteDay(member,iso,entry.expected,entry.data);}
      catch(e){vu.notice='Zmiany czekają na synchronizację.';break;}
      if(!sameSession())return;
      const queue=vuQueue(), current=queue[key];if(!current)continue;
      if(reply?.status==='saved'){
        if(JSON.stringify(current.data)===JSON.stringify(entry.data)){
          delete queue[key];state.dayVersions[key]=reply.updated_at;
          if(state.days[key])state.days[key].u=Date.parse(reply.updated_at)||Date.now();
        }
        else{current.expected=reply.updated_at;current.base=entry.data;}
      }else if(reply?.status==='conflict'){
        const merged=VitaUpData.mergeDay(entry.base,current.data,reply.data||{meals:{},water:0});
        current.expected=reply.updated_at;current.base=reply.data;
        state.dayVersions[key]=reply.updated_at;
        if(merged.conflicts.length){current.conflict={data:reply.data,updated_at:reply.updated_at,fields:merged.conflicts};vu.notice='Konflikt zmian w dzienniku. Wybierz wersję przed dalszą synchronizacją.';}
        else{mergedDay=true;current.data=merged.data;state.days[key]={...merged.data,u:Date.now()};}
      }else{vu.notice='Nieznana odpowiedź synchronizacji. Wpis zachowano na urządzeniu.';break;}
      try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się potwierdzić synchronizacji na urządzeniu.';break;}
    }
    for(const [kind,entry] of Object.entries(vuFamilyQueue())){
      if(!['plan','reward','recipes'].includes(kind)||entry.conflict||['reward','recipes'].includes(kind)&&state.fam?.role!=='rodzic')continue;
      let reply;
      try{reply=vitaup.deviceKey?await ZdsSync.vitaUpWriteChildPlan(vitaup.deviceKey,entry.expected,entry.data)
        :await ZdsSync.vitaUpWriteFamily(kind,state.fam.id,entry.expected,entry.data);}
      catch(e){vu.notice='Plan lub zasady nagród czekają na synchronizację.';break;}
      if(!sameSession())return;
      const queue=vuFamilyQueue(),current=queue[kind];if(!current)continue;
      if(reply?.status==='saved'){
        state.familyVersions[VU_FAM_KEY[kind]]=reply.updated_at;
        if(kind==='plan')state.familyBase.plan=entry.data;
        if(kind==='recipes')state.familyBase.recipes=entry.data;
        if(JSON.stringify(current.data)===JSON.stringify(entry.data))delete queue[kind];
        else{current.expected=reply.updated_at;current.base=entry.data;}
      }else if(reply?.status==='conflict'){
        const remote=kind==='plan'?reply.data||{}:kind==='recipes'?reply.data||{}:reply.reward||{};
        // Baza potraw scala się po identyfikatorze dania: moje wpisy wygrywają, cudze zostają.
        const merged=kind==='plan'?VitaUpData.mergePlan(entry.base,entry.data,remote)
          :kind==='recipes'?{data:{...remote,...entry.data},conflicts:[]}:{data:entry.data,conflicts:['reward']};
        current.expected=reply.updated_at;current.base=remote;
        if(merged.conflicts.length){current.conflict={data:remote,updated_at:reply.updated_at};vu.notice='Konflikt planu lub zasad nagród. Wybierz wersję.';}
        else{current.data=merged.data;if(kind==='plan')state.plan=merged.data;else if(kind==='recipes')state.recipes=Object.values(merged.data);}
      }else{vu.notice='Nieznana odpowiedź synchronizacji planu.';break;}
      try{localStorage.setItem(vuFamilyQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się potwierdzić synchronizacji planu.';break;}
    }
  }finally{
    const again=vuFlushAgain;
    vuFlushing=false;vuFlushAgain=false;
    if(sameSession())render();
    if(again||(sameSession()&&mergedDay&&retryMerge))void vuFlushPending(again);
  }
}
async function vuResolveFamily(kind,choice){
  if(!['plan','reward'].includes(kind)||!['server','mine'].includes(choice))return;
  const queue=vuFamilyQueue(),item=queue[kind];if(!item?.conflict)return;
  if(choice==='mine'&&!await askConfirm({title:'Zachować swoją wersję?',text:'Zmiany z innego telefonu w planie lub zasadach nagród zostaną zastąpione.',yes:'Zachowaj moją wersję'}))return;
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
  if(choice==='mine'&&!await askConfirm({title:'Zachować swój wpis?',text:'Twoja wersja zastąpi zmiany z innego telefonu w tym dniu.',yes:'Zachowaj moją wersję'}))return;
  if(choice==='server'){state.days[key]={...item.conflict.data,u:Date.parse(item.conflict.updated_at)||0};state.dayVersions[key]=item.conflict.updated_at;delete queue[key];}
  else{item.expected=item.conflict.updated_at;item.base=item.conflict.data;delete item.conflict;}
  try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));}catch(e){vu.notice='Nie udało się zapisać decyzji.';return render();}
  vu.notice='';render();if(choice==='mine')void vuFlushPending();
}
// members: czyje dni się zmieniły. Wspólny wpis zapisuje się u wszystkich albo u nikogo.
function vuPersist(before,members=[cur().id]){
  if(vuFamilyWritable()){
    const queue=vuQueue(),keys=members.map(id=>journalKey()+'|'+id);
    if(keys.some(k=>queue[k]?.conflict)){vu.notice='Rozwiąż konflikt przed kolejną zmianą.';return false;}
    for(const key of keys){
      const prior=before?.days?.[key],base=prior?vuCore(prior):{meals:{},water:0,drinks:[],activities:[]};
      queue[key]||={expected:before?.dayVersions?.[key]||null,base};
      queue[key].data=vuCore(state.days[key]);
    }
    try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));void vuFlushPending();return true;}catch(e){return false;}
  }
  if(!vitaup.local)return true;
  try{const json=JSON.stringify({format:1,updatedAt:Date.now(),state});localStorage.setItem(VU_LOCAL,json);vuMirrorLocal(json);return true;}catch(e){return false;}
}
/* Kilka profili bez konta na jednym telefonie. Otwarty jest zawsze jeden (VU_LOCAL), pozostałe czekają w VU_MORE razem ze swoimi
   ustawieniami. Nowe imię zakłada nowy profil, a dotychczasowy zostaje odłożony, nigdy nadpisany. */
const VU_MORE='vitaup.local.more.v1', VU_MORE_MAX=5;
function vuLocalCheck(data){
  if(data.format!==1||!data.state||!Array.isArray(data.state.profiles)||data.state.profiles.length!==1||data.state.profiles[0].id!=='local-user'||!data.state.days||data.state.fam)throw Error('Nieprawidłowy lokalny dziennik');
  vuValidateBackup({app:'VitaUp',format:1,state:data.state});return data;
}
function vuLocalMore(){try{const x=JSON.parse(localStorage.getItem(VU_MORE)||'[]');return Array.isArray(x)?x.filter(p=>p?.data?.state?.profiles?.length===1):[];}catch(e){return [];}}
async function vuLocalRead(){
  const raw=localStorage.getItem(VU_LOCAL);let data=raw?JSON.parse(raw):null;
  await vuLocalFileQueue.catch(()=>{});
  const native=vuNativeStore();const file=await native?.readLocal();
  if(file?.json){const fromFile=JSON.parse(file.json);if(!data||Number(fromFile.updatedAt||0)>Number(data.updatedAt||0))data=fromFile;}
  return data?vuLocalCheck(data):null;
}
// Sen, kolory, własne aktywności itp. leżą pod osobnymi kluczami z identyfikatorem profilu.
function vuLocalExtras(){
  const keys={};for(let i=0;i<localStorage.length;i+=1){const k=localStorage.key(i);if(k.includes('local-user')||k===VU_SAFE)keys[k]=localStorage.getItem(k);}
  return {keys,sleep:vuSleepAll()['local-user']||null};
}
function vuLocalExtrasSet(x){
  for(const k of Object.keys(vuLocalExtras().keys))localStorage.removeItem(k);
  const all=vuSleepAll();delete all['local-user'];if(x?.sleep)all['local-user']=x.sleep;localStorage.setItem(VU_SLEEP_KEY,JSON.stringify(all));
  for(const [k,v] of Object.entries(x?.keys||{}))localStorage.setItem(k,v);
}
// Odkłada otwarty profil i wstawia inny (albo pusty). Przy braku miejsca wszystko zostaje tak, jak było.
async function vuLocalSwap(next){
  const now=await vuLocalRead(),extras=vuLocalExtras(),before=localStorage.getItem(VU_MORE),raw=localStorage.getItem(VU_LOCAL);
  const list=vuLocalMore().filter(p=>p.key!==next?.key);
  if(now)list.unshift({key:'p'+Date.now().toString(36),data:now,extras});
  if(list.length>VU_MORE_MAX)throw Error('Na tym telefonie jest już 6 profili. Otwórz jeden z nich i usuń go w ustawieniach.');
  try{
    localStorage.setItem(VU_MORE,JSON.stringify(list));vuLocalExtrasSet(next?.extras);
    if(next){const json=JSON.stringify({...next.data,updatedAt:Date.now()});localStorage.setItem(VU_LOCAL,json);vuMirrorLocal(json);}
    else{localStorage.removeItem(VU_LOCAL);await vuNativeStore()?.removeLocal();}
  }catch(e){
    try{before===null?localStorage.removeItem(VU_MORE):localStorage.setItem(VU_MORE,before);vuLocalExtrasSet(extras);if(raw!==null)localStorage.setItem(VU_LOCAL,raw);}catch(_){ /* dane sprzed zmiany są też w pliku aplikacji */ }
    throw Error('Na telefonie brakuje miejsca na kolejny profil. Dotychczasowy profil jest bez zmian.');
  }
}
// iOS potrafi wyczyścić pamięć strony, a plik aplikacji zostaje. Wtedy profil wraca na listę „Na tym telefonie”.
async function vuLocalRescue(){
  try{if(!vuNativeStore()||localStorage.getItem(VU_LOCAL))return;const data=await vuLocalRead();if(data)localStorage.setItem(VU_LOCAL,JSON.stringify(data));}catch(e){ /* plik nieczytelny: ekran startowy działa dalej */ }
}
const vuLocalName=x=>String(x?.state?.profiles?.[0]?.name||'').trim();
function vuLocalList(){
  let now=null;try{now=JSON.parse(localStorage.getItem(VU_LOCAL)||'null');}catch(e){}
  return [...(vuLocalName(now)?[{key:'',name:vuLocalName(now)}]:[]),...vuLocalMore().map(p=>({key:p.key,name:vuLocalName(p.data)||tr('Mój profil')}))];
}
async function vuLocalOpen(key){
  if(vitaup.busy)return;vitaup.message='';
  try{if(key){const p=vuLocalMore().find(x=>x.key===key);if(!p)return render();vuLocalCheck(p.data);await vuLocalSwap(p);}}
  catch(e){vitaup.message=e.message;return render();}
  vuIntro=null;return vuStartLocal();
}
async function vuStartLocal(){
  vuLoadCancel();
  let stored;
  try{
    const data=await vuLocalRead();
    if(data&&vuIntro){
      const same=x=>x.toLocaleLowerCase('pl')===vuIntro.name.toLocaleLowerCase('pl');
      if(same(vuLocalName(data)))stored=data.state;
      else{const old=vuLocalMore().find(p=>same(vuLocalName(p.data)));try{await vuLocalSwap(old||null);}catch(e){vitaup.message=e.message;vitaup.screen='welcome';return render();}if(old)stored=old.data.state;}
    }else if(data)stored=data.state;
  }
  catch(e){vitaup.message='Nie można odczytać lokalnego dziennika. Dane nie zostały nadpisane.';return render();}
  vitaupClear();
  const profile={id:'local-user',name:vuIntro?.name || 'Mój profil',gender:vuIntro?.gender || '',role:'dorosły',kcal:0};
  state={...state,profiles:[profile],current:profile.id,meId:profile.id,sound:'off',reward:{perDay:0,bonus:0,crit:{meals:true,water:true,clean:false,move:true,photo:false},mealsMin:3,waterMin:6,moveMin:20,swapOn:false,start:dayKey(),paid:0,manual:{}},...stored,fam:null,synced:{}};
  if(!stored){let saved=null;try{saved=localStorage.getItem(vitaupThemeKey);}catch(e){}state.theme=vitaupThemes.some(([id])=>id===saved)?saved:'blush';vitaupSaveTheme(state.theme);}
  if(!vitaupThemes.some(([id])=>id===state.theme))state.theme='blush';
  vitaup.local=true;vitaup.connected=true;
  vuIntro=null;
  if(!vuPersist()){vitaupClear();vitaup.message='Pamięć urządzenia jest niedostępna.';return render();}
  try{localStorage.setItem(VU_MODE,'local');}catch(e){vitaup.message='Nie udało się zapamiętać trybu.';}
  if(typeof window!=='undefined')window.scrollTo?.(0,0);
  render();
}
/* „Mam już konto”: najpierw próbujemy zapamiętanego konta. Dopiero gdy go nie ma, w tym samym miejscu pokazujemy logowanie. */
function vuLoginFirst(){
  const off=vitaup.busy||!vitaup.ready?' disabled':'',label=vitaup.busy?'Łączę z Twoim kontem…':vitaup.retry?'Połącz ponownie':'Mam już konto';
  return '<button type="button" class="vu-login-first" data-action="vitaup-connect"'+off+'>'+label+'</button>'+(vitaup.retry&&!vitaup.busy?'<p class="vu-retry-note" role="status">Twoje konto jest zapamiętane, brakuje tylko połączenia.</p>':
    vitaup.message&&!vitaup.busy?`<p class="note${vitaup.notice?'':' warn'}" role="status">${esc(tr(vitaup.message))}</p>`:'');
}
// Pod wyborem profilu: nowe konto albo inne konto, widoczne zawsze.
function vuAccountLinks(){
  const off=vitaup.busy||!vitaup.ready?' disabled':'';
  return `<div class="vu-account-links"><button type="button" class="vu-login-second" data-action="vitaup-show-register"${off}>Utwórz konto</button><button type="button" class="vu-retry-other" data-action="vitaup-show-login"${off}>Zaloguj się na inne konto</button></div>`;
}
async function vitaupConnectSaved(){
  if(vitaup.busy||!vitaup.ready)return;
  vuLoadCancel();ZdsSync.restartAuth?.();
  vitaup.busy=true;vitaup.message='';vitaup.notice=false;render();
  const limit=new Promise((_,no)=>setTimeout(()=>no(new TypeError('timeout')),15000));
  try{
    const found=await Promise.race([limit,(async()=>{if(!ZdsSync.enabled()||!await ZdsSync.init()||!await ZdsSync.session())return false;await vitaupLoadOrCreate();return true;})()]);
    vitaup.retry=false;if(!found)vitaup.screen='login';
  }catch(e){
    if(vuAuthFatal(e)){vitaup.retry=false;vitaup.screen='login';vitaup.message=vitaupError(e);await ZdsSync.signOut().catch(()=>{});}
    else if(!vitaup.connected){vitaup.retry=true;}
  }finally{vitaup.busy=false;render();}
}
// Nowe hasło i potwierdzenie konta kodem z e-maila.
function vuCodeInline(){
  const off=vitaup.busy||!vitaup.ready?' disabled':'',x=vitaup.screen,msg=vitaup.message?`<p class="note${vitaup.notice?'':' warn'}" role="status">${esc(tr(vitaup.message))}</p>`:'';
  const mail=`<label>E-mail<input type="email" name="email" value="${esc(vitaup.email||'')}" required autocomplete="username" autocapitalize="none"></label>`;
  const code=vitaup.resetOk?'':'<label>Kod z e-maila<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" maxlength="12" required></label>';
  const pass='<label>Nowe hasło<input type="password" name="password" required minlength="6" autocomplete="new-password"><small>Co najmniej 6 znaków.</small></label>';
  const T={reset:['Nowe hasło','Podaj e-mail swojego konta. Wyślemy kod, którym ustawisz nowe hasło.',mail,'Wyślij kod'],
    'reset-code':['Ustaw nowe hasło','Wpisz kod z wiadomości i wymyśl nowe hasło.',mail+code+pass,'Zapisz hasło i zaloguj'],
    confirm:['Potwierdź konto','Wpisz kod z wiadomości. Jeśli jest w niej tylko link, dotknij go, a potem zaloguj się.',mail+code,'Potwierdź']}[x];
  return '<div class="vu-onboard vu-onboard-login"><main><img class="vu-onboard-logo" src="icons/icon-512.png" alt="VitaUp"><h1>'+T[0]+'</h1><p>'+T[1]+'</p>'+msg+
    '<form id="vitaup-login">'+T[2]+`<button type="submit" class="vu-login-first"${off}>${vitaup.busy?'Łączę…':T[3]}</button></form>`+
    `<div class="vu-login-more">${x==='reset'?`<button type="button" data-action="vitaup-show-reset-code"${off}>Mam już kod</button>`:`<button type="button" data-action="vitaup-resend"${off}>Wyślij nowy kod</button>`}<button type="button" data-action="vitaup-show-login"${off}>Zaloguj się</button><button type="button" data-action="vitaup-welcome">Wróć</button></div></main><footer></footer></div>`;
}
async function vuResend(){
  const email=document.querySelector('#vitaup-login input[name="email"]')?.value.trim()||vitaup.email;
  if(!email){vitaup.notice=false;vitaup.message='Wpisz adres e-mail.';return render();}
  vitaup.email=email;vitaup.busy=true;vitaup.message='';vitaup.notice=false;render();
  try{ZdsSync.restartAuth?.();await ZdsSync.init();await (vitaup.screen==='confirm'?ZdsSync.resendConfirm(email):ZdsSync.sendReset(email));vitaup.notice=true;vitaup.message='Jeśli to konto istnieje, kod jest w drodze. Sprawdź też folder ze spamem.';}
  catch(e){vitaup.message=vitaupError(e);}
  finally{vitaup.busy=false;render();}
}
function vuLoginInline(){
  const reg=vitaup.screen==='register',off=vitaup.busy||!vitaup.ready?' disabled':'',msg=vitaup.message?`<p class="note${vitaup.notice?'':' warn'}" role="status">${esc(tr(vitaup.message))}</p>`:'';
  const form=!ZdsSync.enabled()?'<p class="note warn" role="status">Ta instalacja nie ma jeszcze konfiguracji połączenia z bazą rodziny.</p>':
    `<form id="vitaup-login">${reg?`<label>Twoje imię<input name="name" maxlength="60" autocomplete="given-name" value="${esc(vuIntro?.name||'')}" required></label>`:''}<label>E-mail<input type="email" name="email" value="${esc(vitaup.email||'')}" required autocomplete="username" autocapitalize="none"></label><label>Hasło<input type="password" name="password" required${reg?' minlength="6"':''} autocomplete="${reg?'new-password':'current-password'}">${reg?'<small>Co najmniej 6 znaków.</small>':''}</label>${reg?'':`<button type="button" class="vu-forgot" data-action="vitaup-show-reset"${off}>Nie pamiętam hasła</button>`}<label class="vu-check"><input type="checkbox" name="remember" value="1"${ZdsSync.rememberSession&&ZdsSync.rememberSession()===false?'':' checked'}><span>Nie wylogowuj mnie na tym telefonie</span></label><button type="submit" class="vu-login-first"${off}>${vitaup.busy?'Łączę…':reg?'Utwórz konto':'Zaloguj się'}</button></form>`;
  const head=reg?'<h1>Utwórz konto</h1><p>Jedno konto dla rodziny. Zostaniesz jej rodzicem, a telefon dziecka połączysz później kodem QR.</p>':'<h1>Witaj <em>ponownie</em></h1><p>Zaloguj się, a telefon zapamięta Twoje konto.</p>';
  return '<div class="vu-onboard vu-onboard-login"><main><img class="vu-onboard-logo" src="icons/icon-512.png" alt="VitaUp">'+head+msg+form+
    `<div class="vu-login-other"><span>${reg?'Masz już konto?':'Nie masz konta?'}</span><button type="button" class="vu-login-second" data-action="${reg?'vitaup-show-login':'vitaup-show-register'}"${off}>${reg?'Zaloguj się':'Utwórz konto'}</button></div>`+
    `<div class="vu-login-more"><button type="button" data-action="vitaup-show-pair"${off}>Połącz telefon dziecka</button><button type="button" data-action="vitaup-demo"${off}>Wypróbuj demo</button><button type="button" data-action="vitaup-welcome">Wróć</button></div></main><footer></footer></div>`;
}
// Profile bez konta zapisane na tym telefonie.
function vuLocalPick(){
  const list=vuLocalList();if(!list.length)return '';
  return '<section class="vu-local-pick"><h2>Na tym telefonie</h2>'+list.map(p=>`<button type="button" data-action="vitaup-open-local" data-id="${esc(p.key)}"><i aria-hidden="true">${esc(p.name.slice(0,1).toUpperCase())}</i><strong>${esc(p.name)}</strong><span>Otwórz</span></button>`).join('')+'</section>';
}
// Odświeżenie ekranu startowego nie kasuje tego, co ktoś właśnie wpisuje (hasła nie przepisujemy).
function vuGatePaint(view,html){
  const form=view.querySelector('#vitaup-intro,#vitaup-login'),keep=form?[...form.elements].filter(x=>x.name&&x.type!=='password').map(x=>[x.name,x.type,x.value,x.checked]):[],
    focus=form?.contains(document.activeElement)?document.activeElement.name:null,busy=vuGatePaint.busy;
  vuGatePaint.busy=vitaup.busy;
  if(focus&&!busy&&!vitaup.busy&&vuGatePaint.html===html)return;
  vuGatePaint.html=html;view.innerHTML=html;
  const next=form&&view.querySelector('#'+form.id);if(!next)return;
  for(const [name,type,value,checked] of keep)for(const x of next.querySelectorAll('[name="'+name+'"]')){if(type==='radio'){if(x.value===value)x.checked=checked;}else if(type==='checkbox')x.checked=checked;else if(value)x.value=value;}
  if(focus&&!vitaup.busy)[...next.elements].find(x=>x.name===focus)?.focus?.();
}
function vuLocalWelcome(){
  if(['reset','reset-code','confirm'].includes(vitaup.screen))return vuCodeInline();
  if(['login','register'].includes(vitaup.screen))return vuLoginInline();
  if (vitaup.screen === 'intro' && vuIntro) return '<div class="vu-onboard vu-onboard-plan"><button type="button" class="vu-skip" data-action="vitaup-intro-back">← Wróć do profilu</button><main><h1>'+(vuEn()?'Hi, ':'Cześć, ')+esc(vuIntro.name)+'! 👋</h1><h2>Twój codzienny plan<br>na <em>energię i formę</em></h2><div class="vu-intro-cards">'+[['food','Posiłki','Jedz regularnie i zdrowo'],['water','Woda','Nawadniaj organizm'],['move','Ruch','Bądź aktywny każdego dnia'],['club','Motywacja','Realizuj cele i buduj nawyki']].map(([icon,title,sub])=>'<div class="vu-intro-card">'+vuIcon(icon)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span></div>').join('')+'</div></main><footer><p class="vu-intro-step">Krok 2 z 2 · Twój plan</p><button type="button" class="vu-primary" data-action="vitaup-intro-start">Zaczynam →</button></footer></div>';
  return '<div class="vu-onboard"><main><img class="vu-onboard-logo" src="icons/icon-512.png" alt="VitaUp"><h1>Witaj w <em>VitaUp</em></h1><p>Zdrowe nawyki · Energia · Motywacja</p>'+vuLoginFirst()+'<img class="vu-onboard-people" src="icons/vitaup-onboarding-characters.webp" alt="Rysunkowe postacie dziewczyny i chłopca">'+vuLocalPick()+'<h2>Wybierz profil i wpisz swoje imię</h2><p>aby dopasować aplikację do Ciebie.</p><form id="vitaup-intro"><fieldset><legend>Wybierz profil</legend><label><input type="radio" name="gender" value="Dziewczyna" required><span><b aria-hidden="true">♀</b><small>Dziewczyna</small></span></label><label><input type="radio" name="gender" value="Chłopiec" required><span><b aria-hidden="true">♂</b><small>Chłopiec</small></span></label></fieldset><label class="vu-intro-name">Jak masz na imię?<input name="name" maxlength="60" autocomplete="given-name" required placeholder="Twoje imię"></label><small>Dane zostaną tylko na tym urządzeniu. Kopię JSON zapiszesz w Plikach.</small><p role="alert"></p><button type="submit" class="vu-primary"'+(!vitaup.ready?' disabled':'')+'>Dalej →</button></form>'+vuAccountLinks()+'</main><footer><p class="vu-intro-step">Krok 1 z 2 · Wybierz profil</p></footer></div>';
}
function vuLocalSettings(){const html=vuLocalSettingsRaw();return typeof ZdsI18n!=='undefined'&&ZdsI18n.lang()==='en'?ZdsI18n.fragment(html):html;}
function vuLocalSettingsRaw(){
  const p=cur();
  return '<header class="demo-settings-head"><h1>Mój profil</h1><p>Tryb samodzielny · bez synchronizacji</p></header><section class="vu-account-set"><h2>Konto i inne profile</h2><p>Konto łączy telefony rodziny i zapisuje dziennik na koncie. Ten profil zostanie na telefonie i wrócisz do niego z ekranu startowego.</p><button type="button" class="vu-primary" data-action="vitaup-logout" data-id="register">Utwórz konto</button><button type="button" class="vu-secondary" data-action="vitaup-logout" data-id="login">Zaloguj się na konto</button><button type="button" class="vu-secondary" data-action="vitaup-logout">Wyloguj się lub zmień profil</button></section>'+vuSoundSettings()+'<form class="vu-form vu-local-sections" data-vu-form="settings"><details class="vu-section" data-section="name"><summary>Nazwa profilu</summary><div class="vu-section-body"><label>Nazwa profilu<input name="name" maxlength="60" required value="'+esc(p.name)+'"></label></div></details><details class="vu-section" data-section="motivation"><summary>Moja motywacja</summary><div class="vu-section-body"><label>Kwota za dzień ustalona z rodzicem (zł, opcjonalnie)<input type="number" name="reward" min="0" max="100" step="0.01" value="'+esc(String(state.reward?.perDay??0))+'" required></label><p>Kwotę ustal razem z rodzicem. To umowna wartość monety: nagrodę i jej finansowanie zapewniają rodzice, nie aplikacja.</p></div></details><details class="vu-section" data-section="times"><summary>Godziny posiłków</summary><div class="vu-section-body">'+MEALS.map(([k,n,t])=>'<label>'+vuT(n)+'<input type="time" name="time-'+k+'" value="'+esc(state.mealTimes?.[k]||t.padStart(5,'0'))+'" required></label>').join('')+'</div></details><p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">Zapisz ustawienia</button></form>'+(vuTintMe()?'':'<section class="card"><h2>Wygląd</h2>'+vuModeChips()+'</section>')+'<section class="card"><h2>Kopia danych</h2><p>Ten profil jest tylko na tym telefonie, więc zapisz kopię przed zmianą telefonu. Kopię wczytasz tutaj albo na koncie rodziny.</p><button type="button" class="vu-secondary" data-vu="local-backup">Zapisz kopię do pliku</button><button type="button" class="vu-secondary" data-vu="local-import">Wczytaj kopię z pliku</button>'+vuBackupCard()+'<button type="button" class="vu-secondary" data-vu="local-reset">Usuń lokalne dane</button></section>'+(vu.notice?'<p role="status">'+esc(tr(vu.notice))+'</p>':'');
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
  if(!await askConfirm({title:'Usunąć lokalne dane?',text:'Wszystkie wpisy tego profilu zostaną usunięte z telefonu. Inne profile i dane na koncie pozostaną bez zmian. Najpierw zapisz kopię.',yes:'Usuń'}))return;
  if(!vitaup.local)return;try{await vuLocalFileQueue;await vuNativeStore()?.removeLocal();localStorage.removeItem(VU_LOCAL);localStorage.removeItem(VU_MODE);vuLocalExtrasSet(null);vitaupClear();render();}catch(e){vu.notice='Nie udało się usunąć danych.';render();}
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
function vuFamilyImportRows(source,target,from='local-user'){
  const rows=[];let skipped=0;
  for(const [key,value] of Object.entries(source.days)){
    const [iso,owner]=key.split('|');if(owner!==from||!/^\d{4}-\d{2}-\d{2}$/.test(iso))continue;
    const dst=iso+'|'+target;
    // A recorded day or a server version is never replaced by an imported day.
    if(state.days[dst]||state.dayVersions?.[dst]||vuQueue()[dst]){skipped++;continue;}
    rows.push([dst,vuCore(value)]);
  }
  return {rows,skipped};
}
/* Kopia danych: zapis i wczytanie w jednym miejscu. Rodzic ma ją w panelu, dorosły bez panelu w ustawieniach.
   Wczytanie tylko uzupełnia puste dni, więc niczego nie nadpisze. */
const vuCopyOn=()=>vitaup.connected&&!vitaup.local&&!vitaup.demo&&!vitaup.deviceKey&&(state.fam?.role==='rodzic'?vuParentWrite():state.fam?.role==='dorosły'&&vuFamilyWritable());
// Serwer przyjmuje wpisy własne i dzieci.
const vuCopyTargets=()=>state.profiles.filter(p=>p.id===state.meId||state.fam?.role==='rodzic'&&p.role==='dziecko');
function vuCopyMap(data){
  const to=vuCopyTargets(),same=(a,b)=>String(a).trim().toLocaleLowerCase('pl')===String(b).trim().toLocaleLowerCase('pl'),src=data.state.profiles;
  return Object.fromEntries(src.map(p=>[p.id,(to.find(t=>t.id===p.id)||to.find(t=>same(t.name,p.name))||(src.length===1&&to.find(t=>t.id===state.meId))||{id:''}).id]));
}
function vuCopyRows(x){
  const rows=new Map();let skipped=0;
  for(const [from,to] of Object.entries(x.map)){if(!to||!vuCopyTargets().some(p=>p.id===to))continue;const part=vuFamilyImportRows(x.data.state,to,from);skipped+=part.skipped;for(const [k,v] of part.rows)if(rows.has(k))skipped++;else rows.set(k,v);}
  return {rows:[...rows],skipped};
}
function vuBackupSet(){
  if(!vuCopyOn())return '';
  const x=vuFamilyImportPreview;
  let h=`<p>${vuT('Wpisy z konta są w chmurze i same wracają po zalogowaniu. Plik to dodatkowa kopia, na przykład przed zmianą telefonu.')}</p><button type="button" class="vu-primary" data-vu="copy-save">${vuT('Zapisz kopię do pliku')}</button><button type="button" class="vu-secondary" data-vu="family-import">${vuT('Wczytaj kopię z pliku')}</button><p class="vu-copy-note">${vuT('Pasuje plik zapisany tutaj albo w profilu bez konta. Wczytanie uzupełnia tylko puste dni dziennika.')}</p>`;
  if(x){
    const stats=vuCopyRows(x),to=vuCopyTargets();
    h+=`<div class="vu-copy-map"><h3>${vuT('Plik')}: ${esc(x.name)}</h3>${x.data.state.profiles.map(p=>`<label><span>${esc(p.name)} · ${vuT('dni w pliku')}: ${Object.keys(x.data.state.days).filter(k=>k.split('|')[1]===p.id).length}</span><select data-copy-from="${esc(p.id)}"><option value="">${vuT('Nie wczytuj')}</option>${to.map(t=>`<option value="${esc(t.id)}"${x.map[p.id]===t.id?' selected':''}>${esc(vuT('Do profilu:'))} ${esc(pName(t))}</option>`).join('')}</select></label>`).join('')}<p role="status">${vuT('Nowe dni')}: ${stats.rows.length}. ${vuT('Bez zmian, bo mają już wpisy')}: ${stats.skipped}.</p><button type="button" class="vu-primary" data-vu="family-import-confirm"${stats.rows.length?'':' disabled'}>${vuT('Wczytaj')}</button><button type="button" class="vu-secondary" data-vu="family-import-cancel">${vuT('Anuluj')}</button></div>`;
  }
  return vuSection('backup','Kopia danych',(vu.notice?`<p class="note" role="status">${esc(tr(vu.notice))}</p>`:'')+h);
}
async function vuCopySave(){
  if(!vuCopyOn())return;
  const json=JSON.stringify(backupPayload()),native=vuNativeStore();
  if(!native)return backupDownload();
  try{const done=await native.export({json});vu.notice=done?.completed===false?'':'Kopia zapisana. Wczytasz ją w tym samym miejscu.';}
  catch(e){vu.notice='Nie udało się zapisać kopii: '+e.message;}
  render();
}
function vuPickFamilyImport(){
  if(!vuCopyOn())return;
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;document.body.appendChild(input);
  input.addEventListener('cancel',()=>input.remove(),{once:true});
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];input.remove();if(!file)return;
    try{
      if(file.size>20*1024*1024)throw Error('Plik jest za duży (maks. 20 MB).');
      let raw;try{raw=JSON.parse(await file.text());}catch(e){throw Error('To nie jest plik kopii VitaUp.');}
      const data=vuValidateBackup(raw);
      vuFamilyImportPreview={data,name:file.name,map:vuCopyMap(data)};vu.notice='';
    }catch(e){vuFamilyImportPreview=null;vu.notice='Nie można wczytać pliku: '+e.message;}
    render();
  },{once:true});input.click();
}
async function vuConfirmFamilyImport(){
  const preview=vuFamilyImportPreview;if(!vuCopyOn()||!preview)return;
  const {rows,skipped}=vuCopyRows(preview);if(!rows.length)return;
  if(!await askConfirm({title:'Wczytać kopię?',text:'Nowe dni do dodania: '+rows.length+'. Dni bez zmian, bo mają już wpisy: '+skipped+'.',yes:'Wczytaj'}))return;
  if(!vuCopyOn()||vuFamilyImportPreview!==preview)return;
  // Persist the outbound queue before showing imported entries. The queue's
  // expected null version lets server-side version checks reject races.
  const fresh=vuCopyRows(preview),queue=vuQueue();
  for(const [key,data] of fresh.rows)queue[key]={expected:null,base:{meals:{},water:0,drinks:[],activities:[]},data};
  try{localStorage.setItem(vuQueueKey(),JSON.stringify(queue));}
  catch(e){vu.notice='Nie ma miejsca na zapis importu. Nic nie wgrano.';return render();}
  for(const [key,data] of fresh.rows)state.days[key]={...data,u:Date.now()};
  vuFamilyImportPreview=null;vu.notice='Dodane dni: '+fresh.rows.length+'. Zapiszą się na koncie po połączeniu z internetem.';render();void vuFlushPending();
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('change',e=>{const el=e.target?.closest?.('[data-copy-from]');if(!el||!vuFamilyImportPreview)return;vuFamilyImportPreview.map[el.dataset.copyFrom]=el.value;render();});
function vuBackupCard(){
  let safe=false;try{safe=!!localStorage.getItem(VU_SAFE);}catch(e){}
  let h=safe?'<button type="button" class="vu-secondary" data-vu="local-undo">Cofnij ostatnie przywrócenie</button>':'';
  if(vuBackupPreview)h+='<div class="vu-form"><p>Kopia: '+esc(vuBackupPreview.name)+'. Wybierz profil. Import z konta obejmuje jego dziennik i godziny posiłków; nie obejmuje danych wspólnych ani prywatnych notatek rodziny.</p><label>Profil<select id="vu-backup-profile">'+vuBackupPreview.data.state.profiles.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' ('+Object.keys(vuBackupPreview.data.state.days).filter(k=>k.split('|')[1]===p.id).length+' dni)</option>').join('')+'</select></label><button type="button" class="vu-secondary" data-vu="local-restore">Przywróć wybrany profil</button><button type="button" class="ghost" data-vu="local-cancel">Anuluj</button></div>';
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
    if(!await askConfirm({title:'Przywrócić lokalny dziennik?',text:'Zastąpimy lokalne wpisy wybranym profilem ('+Object.keys(next.days).length+' dni). Najpierw zapiszemy kopię do cofnięcia. Dane na koncie pozostaną bez zmian.',yes:'Przywróć'}))return;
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

/* VitaUp 12.12 — Soft Pro: cztery pierścienie (posiłki, ruch, woda, sen), higiena dnia, portfel w nagłówku,
   Mój sen i licznik treningowy. Sen i licznik zapisują się tylko na urządzeniu; format dziennika ZDS bez zmian. */
const VU_SLEEP_KEY='vitaup.sleep.v1';
const VU_ARC_COLORS={food:'#8CC21F',move:'#F2702E',water:'#2F9BD6',sleep:'#7563E8'};
function vuSleepAll(){try{const o=JSON.parse(localStorage.getItem(VU_SLEEP_KEY)||'{}');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function vuSleepId(){return String(cur()?.id||'me');}
function vuSleepData(){
  const s=vuSleepAll()[vuSleepId()]||{};
  const log={};for(const [k,v] of Object.entries(s.log&&typeof s.log==='object'?s.log:{}))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&vuValidTime(v?.bed)&&vuValidTime(v?.wake))log[k]={bed:v.bed,wake:v.wake};
  const morning={};for(const [k,v] of Object.entries(s.morning&&typeof s.morning==='object'?s.morning:{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!v||typeof v!=='object')continue;const e={};
    if(Number.isInteger(v.w)&&v.w>=0&&v.w<=10)e.w=v.w;if(Array.isArray(v.h))e.h=v.h.filter(x=>typeof x==='string'&&/^[a-z]{2,12}$/.test(x)).slice(0,6);if(typeof v.o==='string'&&v.o.trim())e.o=v.o.slice(0,80);
    if(Object.keys(e).length)morning[k]=e;}
  const t=s.tomorrow,tomorrow=t&&/^\d{4}-\d{2}-\d{2}$/.test(t.iso||'')&&(typeof t.text==='string'||typeof t.act==='string')?{iso:t.iso,text:String(t.text||'').slice(0,200),act:String(t.act||'').slice(0,80)}:null;
  const out={bed:vuValidTime(s.bed)?s.bed:'21:30',wake:vuValidTime(s.wake)?s.wake:'07:00',log,morning};if(tomorrow)out.tomorrow=tomorrow;return out;
}
function vuSleepSave(s){const all=vuSleepAll();all[vuSleepId()]=s;try{localStorage.setItem(VU_SLEEP_KEY,JSON.stringify(all));return true;}catch(e){return false;}}
function vuMinOf(t){const [h,m]=String(t).split(':').map(Number);return h*60+m;}
function vuTimeOf(m){m=((m%1440)+1440)%1440;return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;}
function vuSleepLen(bed,wake){let d=vuMinOf(wake)-vuMinOf(bed);if(d<=0)d+=1440;return d;}
function vuSleepGoal(){return (vitaup.local||vitaupChildView()||cur()?.role==='dziecko')?[540,720]:[420,540];}
function vuSleepScore(len){const [lo,hi]=vuSleepGoal();if(!len)return 0;if(len>=lo&&len<=hi)return 1;return len<lo?Math.max(0,len/lo):Math.max(.6,1-(len-hi)/240);}
function vuFmtLen(m){return `${Math.floor(m/60)}:${String(m%60).padStart(2,'0')} h`;}
function vuHygiene(d,iso){
  const night=vuSleepData().log[iso]||null, len=night?vuSleepLen(night.bed,night.wake):0;
  const parts={food:Math.min(1,vuCount(d)/MEALS.length),move:Math.min(1,vuMinutes(d)/vuMoveGoal()),water:Math.min(1,vuWater(d)/WATER_GOAL),sleep:vuSleepScore(len)};
  const g=vuKiRing(iso);if(g?.on)return {parts:{...parts,grow:g.f},night,len,score:Math.round(100*(.3*parts.food+.2*parts.move+.15*parts.water+.2*parts.sleep+.15*g.f))};
  return {parts,night,len,score:Math.round(100*(.35*parts.food+.25*parts.move+.2*parts.water+.2*parts.sleep))};
}
/* Skarbonka liczona jak w ZDS (earnings): monety od dnia startu + bonus za pełny tydzień, minus wypłacone. */
function vuKidId(){return cur()?.role==='dziecko'||vitaup.local?cur().id:(state.profiles.find(p=>p.role==='dziecko')||cur()).id;}
function vuLedger(){
  if(!vuOwnDay())return vuRewardsOn()?rewardLedger(vuKidId()):null;
  const days=Object.keys(state.days).filter(k=>k.endsWith('|'+state.meId)&&k.slice(0,10)<=dayKey()&&vuEarned(k.slice(0,10))).length;
  return {days,paidDays:new Set(),perDay:0,bonus:0,toPay:0,weekGood:vuWeekDays().filter(vuEarned).length};
}
function vuWalletTotal(){const l=vuLedger();return l?l.toPay:null;}
function vuCoinPaid(iso){const l=vuLedger();return !!(l&&l.paidDays.has(iso));}
function vuMoney(v){return Number(v||0).toLocaleString(appLocale(),{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2})+' zł';}
function vuLogo(){
  return `<button type="button" class="vu-brand vu-logo-btn" data-vu="home" aria-label="${vuT('VitaUp – ekran Dziś')}"><img src="icons/icon-512.png" alt="" aria-hidden="true"><span class="vu-wordmark">Vita<span>Up</span></span></button>`;
}
/* Bez kwoty (np. tryb bez konta, dopóki rodzic jej nie ustali) pokazujemy liczbę monet, nie złotówki. */
function vuCoinsOnly(L){return !!L&&!(L.perDay>0)&&!(L.bonus>0);}
function vuCoinCount(n){return vuEn()?`${n} ${n===1?'coin':'coins'}`:`${n} ${n===1?'moneta':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'monety':'monet'}`;}
function vuWalletLabel(){const L=vuLedger();if(!L)return null;return vuCoinsOnly(L)?vuCoinCount(L.days):vuMoney(L.toPay);}
function vuWalletBtn(){
  if(vuOwnPl())return vuLvPill();
  const total=vuWalletTotal();if(total===null)return '';const lbl=vuWalletLabel();
  return `<button type="button" class="vu-wallet" data-vu="page" data-page="club" aria-label="${vuT('Skarbonka')}: ${esc(lbl)}"><i class="vu-coin-mini" aria-hidden="true">★</i><strong>${esc(lbl)}</strong></button>`;
}
/* Pierścienie R2: tor zaczyna się poziomo po lewej (etykieta), dalej łuk 270° zgodnie ze wskazówkami zegara. */
const VU_ARC={x:214,y:186};
const vuArcD=r=>`M 22 ${(VU_ARC.y-r).toFixed(1)} H ${VU_ARC.x} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(VU_ARC.x-r).toFixed(1)} ${VU_ARC.y}`;
// Jak w Docku i w Swift (RingLayout): tor pod palcem rośnie, dalsze się zwężają, razem zajmują tyle samo miejsca.
function vuArcSizes(n,focus=null){
  const five=n>4,radii=five?[162,135,108,81,54]:[160,126,92,58],width=five?23:28;
  if(focus===null)return radii.map(r=>({r,w:width}));
  const step=radii[0]-radii[1],raw=radii.map((_,i)=>.78+.82*Math.exp(-((i-focus)**2)/.9)),unit=step*radii.length/raw.reduce((a,b)=>a+b,0);
  let edge=radii[0]+step/2;
  return raw.map(p=>{const slot=p*unit;edge-=slot;return {r:edge+slot/2,w:slot*width/step};});
}
const vuArcDist=(x,y)=>x<VU_ARC.x&&y<VU_ARC.y?VU_ARC.y-y:Math.hypot(x-VU_ARC.x,y-VU_ARC.y);
// Numer toru pod palcem w układzie 390 × 372, także między torami; poza ślimakiem null.
function vuArcAt(n,x,y){
  const s=vuArcSizes(n),v=(s[0].r-vuArcDist(x,y))/(s[0].r-s[1].r);
  return v>-.8&&v<n-.4?Math.min(n-1,Math.max(0,v)):null;
}
function vuArcs(vals,score){
  const pick=vals.findIndex(v=>v.key===vu.arc),sizes=vuArcSizes(vals.length,pick<0?null:pick),cx=VU_ARC.x,cy=VU_ARC.y;
  let s='';
  vals.forEach((v,i)=>{
    const {r,w}=sizes[i],line=cx-22,total=line+1.5*Math.PI*r,f=Math.max(0,Math.min(1,v.f)),done=f*total,d=vuArcD(r),sw=w.toFixed(1),y=(cy-r+5).toFixed(1);
    const lab=done>=104?' on':'',val=done>=line-4?' on':'';
    s+=`<g class="vu-arc vu-arc-${v.key}${pick===i?' on':''}" data-vu-arc="${v.page}"><path d="${d}" class="vu-arc-track" stroke-width="${sw}"/><path d="${d}" class="vu-arc-fill${f>0?'':' zero'}" pathLength="1000" stroke-dasharray="${(f*1000).toFixed(0)} 1000" stroke-width="${sw}"/><text x="36" y="${y}" class="vu-arc-label${lab}">${esc(tr(v.label).toUpperCase())}</text><text x="${cx-10}" y="${y}" text-anchor="end" class="vu-arc-value${val}">${esc(v.value)}</text></g>`;
  });
  return `<svg class="vu-arcs" viewBox="0 0 390 372" aria-hidden="true">${s}</svg>`;
}
// Pierwsze dotknięcie toru tylko go powiększa. Sekcję otwiera drugie dotknięcie powiększonego toru albo przycisk w nagłówku.
function vuArcOpen(vals){
  const v=vals.find(x=>x.key===vu.arc);if(!v)return '';
  return `<button type="button" class="vu-arc-open" data-vu="page" data-page="${v.page}"><i class="vu-ck-${v.key}" aria-hidden="true"><i></i></i><strong>${vuT(v.label)}</strong><span>${esc(v.value)}</span><b>${vuT('Otwórz')}</b>${vuIcon('chevron')}</button>`;
}
function vuHabitWheel(vals,score){
  const due=vuMealDue();
  return `<div class="vu-wheel">${vuArcs(vals,score)}<details class="vu-wheel-menu">
    <summary class="${due?'vu-wheel-due':''}" aria-label="${vuT('Co teraz?')}">${vuIcon('plus')}</summary>
    <div class="vu-wheel-options vu-plus-wheel">${vuPlusWheel(due)}</div>
  </details></div>${vuLazyBar()}`;
}
function vuRingVals(d){
  const h=vuHygiene(d,journalKey()),moveGoal=vuMoveGoal();
  const vals=[
    {key:'food',page:'food',label:'Posiłki',value:`${vuCount(d)}/${MEALS.length}`,f:h.parts.food},
    {key:'move',page:'move',label:'Ruch',value:`${vuMinutes(d)} min`,f:h.parts.move},
    {key:'water',page:'water',label:'Woda',value:`${vuWater(d)}/${WATER_GOAL}`,f:h.parts.water},
    {key:'sleep',page:'sleep',label:'Sen',value:h.night?vuFmtLen(h.len):'—',f:h.parts.sleep}];
  const g=vuKiRing(journalKey());if(g)vals.push({key:'grow',page:'grow',label:'Rozwój',value:`${g.n}/3`,f:g.f});
  const legend=[['food','Posiłki',`${vuCount(d)} / ${MEALS.length}`],['move','Ruch',`${vuMinutes(d)} / ${moveGoal} min`],['water','Woda',`${vuWater(d)} / ${WATER_GOAL} ${tr('szkl.')}`],['sleep','Sen',h.night?vuFmtLen(h.len):tr('Zapisz sen')]];if(g)legend.push(['grow','Rozwój',`${g.n} / 3`]);
  return {h,g,vals,legend};
}
function vuDayRings(d){
  const {h,g,vals,legend}=vuRingVals(d);
  return `<section class="vu-rings" aria-label="${vuT('Twój dzień')}: ${h.score}/100">${vuArcOpen(vals)||`<div class="vu-rings-head"><h2>${vuT('Twój dzień')}</h2><span><b>${h.score}</b>/100</span></div>`}${vuHabitWheel(vals,h.score)}<div class="vu-rings-legend">${legend.map(([k,l,v])=>`<button type="button" class="vu-rl vu-rl-${k}" data-vu="page" data-page="${k==='food'?'food':k}"><i aria-hidden="true"></i><span><small>${vuT(l)}</small><strong>${esc(v)}</strong></span>${vuIcon('chevron','vu-arrow')}</button>`).join('')}</div><p class="vu-rings-note">${g?.on?'Twój dzień: posiłki 30% · ruch 20% · woda 15% · sen 20% · rozwój 15%. Dotknij pierścienia, aby zobaczyć wynik i otworzyć sekcję.':vuT('Twój dzień: posiłki 35% · ruch 25% · woda 20% · sen 20%. Dotknij pierścienia, aby zobaczyć wynik i otworzyć sekcję.')}</p></section>`;
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('click',e=>{
  const g=e.target?.closest?.('[data-vu-arc]');
  if(g&&vu.page==='colors'){vu.ring=[...g.classList].map(x=>x.slice(7)).find(k=>VU_RING_KEYS.includes(k))||vu.ring;return render();}
  const svg=e.target?.closest?.('.vu-wheel .vu-arcs');if(svg)vuArcTap(svg,e);
});

/* Mój sen: tarcza 24 h, godziny ustawia użytkownik, zapis tylko na urządzeniu. */
function vuSleepDraft(){
  const s=vuSleepData(),n=s.log[journalKey()];
  if(!vu.sleep||vu.sleep.iso!==journalKey())vu.sleep={iso:journalKey(),bed:n?.bed||s.bed,wake:n?.wake||s.wake};
  return vu.sleep;
}
function vuSleepDial(bed,wake){
  const C=150,R=112,pt=(m,r=R)=>{const a=(m/1440)*2*Math.PI;return [C+r*Math.sin(a),C-r*Math.cos(a)];};
  const b=vuMinOf(bed),len=vuSleepLen(bed,wake),[x1,y1]=pt(b),[x2,y2]=pt(b+len);
  const ticks=Array.from({length:24},(_,h)=>{const [a1,b1]=pt(h*60,R-21),[a2,b2]=pt(h*60,R-(h%6?26:31));return `<line x1="${a1.toFixed(1)}" y1="${b1.toFixed(1)}" x2="${a2.toFixed(1)}" y2="${b2.toFixed(1)}" class="vu-dial-tick${h%6?'':' major'}"/>`;}).join('');
  const nums=[[0,'0'],[360,'6'],[720,'12'],[1080,'18']].map(([m,l])=>{const [x,y]=pt(m,R-42);return `<text x="${x.toFixed(1)}" y="${(y+5).toFixed(1)}" text-anchor="middle" class="vu-dial-num">${l}</text>`;}).join('');
  const knob=(x,y,ic,k)=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="30" class="vu-dial-hit" data-knob="${k}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" class="vu-dial-knob" data-knob="${k}"/><text x="${x.toFixed(1)}" y="${(y+5).toFixed(1)}" text-anchor="middle" class="vu-dial-ic">${ic}</text>`;
  return `<svg class="vu-dial" viewBox="0 0 300 300" aria-hidden="true"><circle cx="${C}" cy="${C}" r="${R}" class="vu-dial-track"/><path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R} ${R} 0 ${len>720?1:0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" class="vu-dial-arc"/>${ticks}${nums}${knob(x1,y1,'☾','bed')}${knob(x2,y2,'☀','wake')}</svg>`;
}
function vuSleepPage(){
  const dr=vuSleepDraft(),s=vuSleepData(),len=vuSleepLen(dr.bed,dr.wake),[lo,hi]=vuSleepGoal(),sc=vuSleepScore(len);
  const verdict=len<lo?'Za krótko – spróbuj położyć się wcześniej.':len>hi?'Dłużej niż zwykle – to też w porządku, jeśli tego potrzebujesz.':'W normie dla Twojego wieku.';
  const saved=s.log[journalKey()];
  const step=(k,label,ic)=>`<div class="vu-sleep-step"><small>${ic} ${vuT(label)}</small><div><button type="button" data-vu="sleep-step" data-k="${k}" data-d="-15" aria-label="${vuT(label)} −15 min">−</button><strong id="vu-sleep-${k}">${esc(dr[k])}</strong><button type="button" data-vu="sleep-step" data-k="${k}" data-d="15" aria-label="${vuT(label)} +15 min">+</button></div></div>`;
  const days=Array.from({length:7},(_,i)=>ZdsRecipes.dayAfter(dayKey(),i-6));
  const short=new Intl.DateTimeFormat(appLocale(),{weekday:'short'});
  const bars=days.map(k=>{const n=s.log[k],l=n?vuSleepLen(n.bed,n.wake):0;return `<span><i style="height:${l?Math.max(10,Math.round(64*Math.min(1,l/hi))):4}px" class="${l?'on':''}"></i><small>${esc(short.format(new Date(k+'T12:00:00')).replace('.',''))}</small></span>`;}).join('');
  return vuHeader('Mój sen','Przesuń końce łuku albo użyj przycisków ±15 min.')+
    `<section class="vu-sleep"><div class="vu-dial-box">${vuSleepDial(dr.bed,dr.wake)}<div class="vu-dial-center"><strong id="vu-sleep-len">${vuFmtLen(len)}</strong><small>${vuT('snu')}</small></div></div><div class="vu-sleep-steps">${step('bed','Zasypiam','☾')}${step('wake','Wstaję','☀')}</div><p class="vu-sleep-verdict ${sc>=1?'ok':''}">${vuT(verdict)} <span>${vuT('Zalecane')}: ${lo/60}–${hi/60} h</span></p><button type="button" class="vu-primary" data-vu="sleep-save">${vuIcon('check')}${vuT(saved?'Zaktualizuj sen z tej nocy':'Zapisz sen z tej nocy')}</button><button type="button" class="vu-secondary" data-vu="sleep-plan">${vuT('Ustaw jako mój stały plan snu')} · ${esc(s.bed)}–${esc(s.wake)}</button></section>`+
    vuSenBlocks()+vuAlarmCard(dr.wake)+
    `<section class="vu-log"><h2>${vuT('Ostatnie 7 nocy')}</h2><div class="vu-sleep-bars" aria-hidden="true">${bars}</div><p class="vu-footnote">${vuT('Sen liczy się do wyniku Twojego dnia (20%). Dane snu zostają na tym telefonie.')}</p></section>`;
}
function vuSleepClick(a,t){
  const dr=vuSleepDraft();
  if(a==='sleep-alarm'||a==='sleep-alarm-off'){
    const on=a==='sleep-alarm';
    void vuAlarmSet(on,dr.wake).then(r=>{
      vu.notice=tr(r.ok?(on?(r.native===false?'Godzina budzika zapamiętana.':'Budzik ustawiony.'):'Budzik wyłączony.'):r.msg);
      render();
    });
    return;
  }
  if(a==='sleep-step'){const k=t.dataset.k,dd=Number(t.dataset.d);if(!['bed','wake'].includes(k)||![-15,15].includes(dd))return;dr[k]=vuTimeOf(vuMinOf(dr[k])+dd);return render();}
  const s=vuSleepData();
  if(a==='sleep-save'){s.log[journalKey()]={bed:dr.bed,wake:dr.wake};const keys=Object.keys(s.log).sort();while(keys.length>120)delete s.log[keys.shift()];}
  else if(a==='sleep-plan'){s.bed=dr.bed;s.wake=dr.wake;}
  else return;
  vu.notice=tr(vuSleepSave(s)?(a==='sleep-save'?'Sen zapisany na tym telefonie.':'Plan snu zapisany.'):'Brak miejsca na urządzeniu. Sen nie został zapisany.');
  render();
}

/* Licznik treningowy: stoper, timer, interwały i licznik powtórzeń. Czas liczony z zegara, więc działa też po zmianie ekranu. */
const vuTm={mode:'stoper',run:false,t0:0,acc:0,laps:[],timer:300,iv:{work:40,rest:20,rounds:8},round:1,phase:'work',reps:0,done:false,h:null};
function vuTmNow(){return vuTm.acc+(vuTm.run?Date.now()-vuTm.t0:0);}
function vuTmFmt(ms,tenths){const t=Math.max(0,Math.floor(ms/100)),s=Math.floor(t/10),m=Math.floor(s/60);return `${String(m).padStart(2,'0')}:${String(s%60).padStart(2,'0')}${tenths?`<small>,${t%10}</small>`:''}`;}
function vuTmState(){
  const e=vuTmNow();
  if(vuTm.mode==='stoper')return {main:vuTmFmt(e,true),f:(e%60000)/60000,sub:vuTm.run?'TRWA':'STOPER',rest:false};
  if(vuTm.mode==='timer'){const left=vuTm.timer*1000-e;return {main:vuTmFmt(left+999,false),f:Math.max(0,left)/(vuTm.timer*1000),sub:vuTm.done?'KONIEC':'TIMER',rest:false,left};}
  if(vuTm.mode==='interwaly'){const dur=(vuTm.phase==='work'?vuTm.iv.work:vuTm.iv.rest)*1000,left=dur-e;return {main:vuTmFmt(left+999,false),f:Math.max(0,left)/dur,sub:vuTm.done?'KONIEC':`${tr(vuTm.phase==='work'?'PRACA':'PRZERWA')} · ${tr('RUNDA')} ${vuTm.round}/${vuTm.iv.rounds}`,rest:vuTm.phase==='rest',left};}
  return {main:String(vuTm.reps),f:(vuTm.reps%10)/10,sub:'POWTÓRZENIA',rest:false};
}
/* Sygnał licznika: wybierany w ustawieniach, zapisany tylko na tym telefonie. */
const VU_PREF_KEY='vitaup.prefs.v1';
const VU_SOUNDS=[['dzwonek','Dzwonek'],['gong','Gong'],['pik','Piknięcia'],['cisza','Bez dźwięku']];
function vuProfileKey(key){
  const ownSettings=tab==='profile'&&parent&&state.fam?.role==='rodzic'&&!vitaup.deviceKey&&state.meId&&cur().id===state.meId;
  return vuOwnDay()||ownSettings?key+'.'+state.meId:key;
}
function vuPrefs(){try{const o=JSON.parse(localStorage.getItem(vuProfileKey(VU_PREF_KEY))||'{}');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function vuPrefsSave(p){try{localStorage.setItem(vuProfileKey(VU_PREF_KEY),JSON.stringify(p));return true;}catch(e){return false;}}
function vuSound(){const s=vuPrefs().sound;return VU_SOUNDS.some(([k])=>k===s)?s:'dzwonek';}
function vuMealSound(){const s=vuPrefs().mealSound;return VU_SOUNDS.some(([k])=>k===s)?s:'dzwonek';}
function vuMealAlertOn(){return vuPrefs().mealAlert!==false;} // domyślnie włączone
function vuTone(c,t,freq,dur,type,gain){
  const o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+dur+.03);
}
// strong: główny sygnał końca. Bez dźwięku zostaje wibracja, jeśli telefon ją obsługuje.
// loud: gra też przy wyciszonym iPhonie (licznik, trening, próba dźwięku). Pora posiłku szanuje tryb cichy.
function vuBeep(n=1,strong=false,kind=vuSound(),loud=true){
  if(kind==='cisza')return vuBuzz(strong?'alert':'tap');
  if(vuNatSound(kind,n,strong,loud)){if(strong)vuBuzz('alert');return;}
  try{
    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
    const c=vuBeep.c||(vuBeep.c=new A());
    if(c.state!=='running')c.resume();
    const t0=c.currentTime+.03,rep=strong?Math.max(n,3):n,gap=strong?.55:.3;
    for(let i=0;i<rep;i++){
      const t=t0+i*gap;
      if(kind==='gong'){vuTone(c,t,196,strong?1.8:1,'sine',.34);vuTone(c,t+.01,392,strong?1.2:.6,'sine',.12);}
      else if(kind==='pik'){vuTone(c,t,1046,.13,'square',.16);}
      else{vuTone(c,t,880,strong?.95:.5,'sine',.28);vuTone(c,t+.005,1320,strong?.7:.35,'sine',.1);}
    }
    if(strong)vuBuzz('alert');
  }catch(e){/* bez dźwięku */}
}
/* Ekran nie gaśnie, dopóki widać licznik. Blokada znika po wyjściu z ekranu i po ukryciu aplikacji. */
let vuWakeLock=null;
async function vuWakeSync(){
  const live=vu.page==='train'&&typeof vuOwn==='function'&&vuOwn()&&vuTrData().live?.run;
  const want=typeof document!=='undefined'&&!document.hidden&&(vu.page==='timer'||live)&&tab==='dzis';
  try{
    if(want&&!vuWakeLock&&navigator.wakeLock?.request){
      vuWakeLock=await navigator.wakeLock.request('screen');
      vuWakeLock.addEventListener?.('release',()=>{vuWakeLock=null;});
    }else if(!want&&vuWakeLock){const l=vuWakeLock;vuWakeLock=null;await l.release?.();}
  }catch(e){vuWakeLock=null;/* starsze iOS nie ma blokady */}
}
/* Budzik: powtarzalne powiadomienie o godzinie pobudki. W aplikacji iOS ustawia je wtyczka
   VitaUpAlarm; w przeglądarce zapamiętujemy tylko godzinę i mówimy o tym wprost. */
function vuAlarmPlugin(){try{return window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.VitaUpAlarm;}catch(e){return null;}}
function vuAlarmAt(){const a=vuPrefs().alarm;return vuValidTime(a)?a:null;}
async function vuAlarmSet(on,time){
  const plugin=vuAlarmPlugin(),prefs=vuPrefs();
  if(!on){prefs.alarm=null;vuPrefsSave(prefs);try{await plugin?.cancel();}catch(e){/* nie było budzika */}return {ok:true};}
  if(!vuValidTime(time))return {ok:false,msg:'Podaj poprawną godzinę pobudki.'};
  const [hour,minute]=time.split(':').map(Number);
  if(!plugin){prefs.alarm=time;vuPrefsSave(prefs);return {ok:true,native:false};}
  try{
    const r=await plugin.set({hour,minute,title:'VitaUp',body:'Pora wstawać'});
    if(r&&r.granted===false)return {ok:false,msg:'Włącz powiadomienia dla VitaUp w ustawieniach telefonu.'};
    prefs.alarm=time;vuPrefsSave(prefs);return {ok:true,native:true};
  }catch(e){return {ok:false,msg:'Nie udało się ustawić budzika.'};}
}
function vuAlarmCard(wake){
  const at=vuAlarmAt();
  return `<section class="vu-alarm"><div><h2>${vuT('Budzik')}</h2><p>${at?`${vuT('Dzwoni codziennie o')} <b>${esc(at)}</b>`:vuT('Wyłączony')}</p></div><div class="vu-alarm-btns"><button type="button" class="vu-secondary" data-vu="sleep-alarm">${at===wake?vuT('Ustaw ponownie'):`${vuT('Ustaw na')} ${esc(wake)}`}</button>${at?`<button type="button" class="vu-secondary" data-vu="sleep-alarm-off">${vuT('Wyłącz')}</button>`:''}</div>${vuAlarmPlugin()?'':`<p class="vu-footnote">${vuT('W przeglądarce budzik tylko zapamiętuje godzinę. Zadzwoni w aplikacji na iPhone.')}</p>`}</section>`;
}

/* Przypomnienie o porze posiłku. Domyślnie włączone.
   Przy otwartej aplikacji gra wybrany sygnał, a w tle iPhone pokazuje powiadomienie. */
const VU_RANG_KEY='vitaup.mealrang.v1';
function vuMealRang(){try{const o=JSON.parse(localStorage.getItem(vuProfileKey(VU_RANG_KEY))||'{}');return o&&o.iso===dayKey()&&Array.isArray(o.keys)?o:{iso:dayKey(),keys:[]};}catch(e){return {iso:dayKey(),keys:[]};}}
function vuMealRangAdd(key){const o=vuMealRang();if(!o.keys.includes(key))o.keys.push(key);try{localStorage.setItem(vuProfileKey(VU_RANG_KEY),JSON.stringify(o));}catch(e){}}
function vuMealTime(key){const t=state.mealTimes?.[key]||(MEALS.find(m=>m[0]===key)||[])[2]||'';return vuValidTime(t)?t:null;}
function vuMealBody(name){return vuEn()?`Time for ${name.toLowerCase()}. Add it in VitaUp.`:`Pora na ${name.toLowerCase()}. Zapisz go w VitaUp.`;}

// Pilnujemy zegara co pół minuty: o porze posiłku dajemy sygnał i pokazujemy kapsel.
function vuMealWatch(){
  if(vuMealWatch.t)return;
  vuMealWatch.t=setInterval(()=>{try{vuMealCheck();}catch(e){}},30000);
  try{vuMealCheck();}catch(e){}
}
function vuMealCheck(){
  if(!vuMealAlertOn()||(parent&&!vuOwnDay())||!vitaup.connected)return;
  const now=new Date(),minutes=now.getHours()*60+now.getMinutes();
  const rang=vuMealRang();
  for(const [key,name] of MEALS){
    const t=vuMealTime(key);if(!t||rang.keys.includes(key))continue;
    const at=vuMinOf(t);
    if(!Number.isFinite(at)||minutes<at||minutes>at+2)continue;
    vuMealRangAdd(key);
    const d=day(),m=d?.meals?.[key];
    if(m&&(m.done||(m.items||[]).length))continue; // posiłek już zapisany
    vuBeep(2,true,vuMealSound(),false);
    if(vu.bubbleOff===vuMealSlot(key)||vu.bubbleOpen)continue;
    vu.notice=tr(`${vuT('Pora na')} ${vuT(name).toLowerCase()}.`);
    if(vu.page==='home'||vu.page==='food')render();
  }
}
async function vuMealAlertSync(){
  const plugin=vuAlarmPlugin();if(!plugin)return {native:false};
  try{
    if(!vuMealAlertOn()){await plugin.cancelMeals?.();return {native:true,off:true};}
    const meals=MEALS.map(([key,name])=>{
      const t=vuMealTime(key);if(!t)return null;
      const [hour,minute]=t.split(':').map(Number);
      return {key,hour,minute,title:'VitaUp',body:vuMealBody(tr(name))};
    }).filter(Boolean);
    const r=await plugin.setMeals?.({meals,silent:vuMealSound()==='cisza'});
    return {native:true,granted:r?.granted!==false};
  }catch(e){return {native:true,error:true};}
}
function vuMealAlertCard(){
  const on=vuMealAlertOn();
  return `<section class="vu-sound vu-mealalert"><h2>${vuT('Przypomnienie o porze posiłku')}</h2>
    <p class="vu-footnote">${on?vuT('Telefon odezwie się o każdej porze posiłku, jeśli nie jest jeszcze zapisany.'):vuT('Przypomnienia są wyłączone.')}</p>
    <div class="vu-sound-chips" role="group" aria-label="${vuT('Przypomnienie o porze posiłku')}">
      <button type="button" data-vu="meal-alert" data-v="on" aria-pressed="${on}">${vuT('Włączone')}</button>
      <button type="button" data-vu="meal-alert" data-v="off" aria-pressed="${!on}">${vuT('Wyłączone')}</button></div>
    ${on?`<h3>${vuT('Dźwięk przypomnienia')}</h3><div class="vu-sound-chips" role="group" aria-label="${vuT('Dźwięk przypomnienia')}">${VU_SOUNDS.map(([k,l])=>`<button type="button" data-vu="meal-sound" data-v="${k}" aria-pressed="${vuMealSound()===k}">${vuT(l)}</button>`).join('')}</div>
    <button type="button" class="vu-secondary" data-vu="meal-sound-test">${vuIcon('bolt')}${vuT('Posłuchaj sygnału')}</button>`:''}
    <p class="vu-footnote">${vuAlarmPlugin()?vuT('Wybrany sygnał słychać przy otwartej aplikacji. Gdy telefon jest zablokowany, VitaUp pokazuje powiadomienie z dźwiękiem iPhone’a (albo ciche, jeśli wybierzesz „Bez dźwięku”).'):vuT('W przeglądarce sygnał odezwie się tylko przy otwartej aplikacji.')}</p>
    <p class="vu-footnote">${vuT('Godziny posiłków zmienisz w ustawieniach pór posiłków. Ustawienie zostaje na tym telefonie.')}</p></section>`;
}

function vuSoundCard(){
  return `<section class="vu-sound"><h2>${vuT('Sygnał licznika')}</h2><div class="vu-sound-chips" role="group" aria-label="${vuT('Sygnał licznika')}">${VU_SOUNDS.map(([k,l])=>`<button type="button" data-vu="sound" data-v="${k}" aria-pressed="${vuSound()===k}">${vuT(l)}</button>`).join('')}</div><button type="button" class="vu-secondary" data-vu="sound-test">${vuIcon('bolt')}${vuT('Posłuchaj sygnału')}</button><p class="vu-footnote">${vuT('Sygnał odzywa się na koniec timera i przy zmianie interwału. Ustawienie zostaje na tym telefonie.')}</p></section>`;
}
function vuTmTick(){
  const st=vuTmState();
  if(vuTm.run&&vuTm.mode==='timer'&&st.left<=0){vuTm.run=false;vuTm.acc=vuTm.timer*1000;vuTm.done=true;vuBeep(3,true);return vuTmStop(true);}
  if(vuTm.run&&vuTm.mode==='interwaly'&&st.left<=0){
    vuBeep(vuTm.phase==='work'?1:2);
    if(vuTm.phase==='work'&&vuTm.round>=vuTm.iv.rounds){vuTm.run=false;vuTm.done=true;vuTm.acc=0;vuBeep(3,true);return vuTmStop(true);}
    if(vuTm.phase==='work')vuTm.phase='rest';else{vuTm.phase='work';vuTm.round++;}
    vuTm.acc=0;vuTm.t0=Date.now();
    if(document.getElementById('vu-tm-time'))render();
    return;
  }
  const el=document.getElementById('vu-tm-time');if(!el)return;
  el.innerHTML=st.main;
  const ring=document.getElementById('vu-tm-ring');if(ring){ring.setAttribute('stroke-dasharray',`${(st.f*1000).toFixed(0)} 1000`);ring.classList.toggle('zero',!(st.f>0));}
}
function vuTmStop(rerender){clearInterval(vuTm.h);vuTm.h=null;if(rerender&&document.getElementById('vu-tm-time'))render();}
function vuTmStart(){vuTm.run=true;vuTm.done=false;vuTm.t0=Date.now();clearInterval(vuTm.h);vuTm.h=setInterval(vuTmTick,100);}
function vuTimerPage(){
  const st=vuTmState(),modes=[['stoper','Stoper'],['timer','Timer'],['interwaly','Interwały'],['licznik','Licznik']];
  const set=(k,label,val,unit)=>`<div class="vu-tm-set"><small>${vuT(label)}</small><div><button type="button" data-vu="tm" data-op="dec" data-k="${k}" aria-label="${vuT(label)} −"${vuTm.run?' disabled':''}>−</button><strong>${esc(val)}${unit?`<span>${unit}</span>`:''}</strong><button type="button" data-vu="tm" data-op="inc" data-k="${k}" aria-label="${vuT(label)} +"${vuTm.run?' disabled':''}>+</button></div></div>`;
  const settings=vuTm.mode==='timer'?`<div class="vu-tm-sets">${set('timer','Czas',vuTmFmt(vuTm.timer*1000,false),'')}</div>`
    :vuTm.mode==='interwaly'?`<div class="vu-tm-sets three">${set('work','Praca',vuTm.iv.work,'s')}${set('rest','Przerwa',vuTm.iv.rest,'s')}${set('rounds','Rundy',vuTm.iv.rounds,'')}</div>`:'';
  const counter=vuTm.mode==='licznik';
  const controls=counter?`<div class="vu-tm-ctrl"><button type="button" class="vu-tm-round" data-vu="tm" data-op="rep-" aria-label="${vuT('Odejmij powtórzenie')}">−1</button><button type="button" class="vu-tm-main" data-vu="tm" data-op="rep+">+1</button><button type="button" class="vu-tm-round" data-vu="tm" data-op="reset" aria-label="${vuT('Zeruj')}">↺</button></div>`
    :`<div class="vu-tm-ctrl"><button type="button" class="vu-tm-round" data-vu="tm" data-op="reset" aria-label="${vuT('Zeruj')}">↺</button><button type="button" class="vu-tm-main" data-vu="tm" data-op="${vuTm.run?'pause':'start'}">${vuTm.run?'❚❚ '+vuT('Pauza'):'▶ '+vuT(vuTmNow()>0&&!vuTm.done?'Wznów':'Start')}</button>${vuTm.mode==='stoper'?`<button type="button" class="vu-tm-round" data-vu="tm" data-op="lap" aria-label="${vuT('Międzyczas')}"${vuTm.run?'':' disabled'}>⚑</button>`:'<span class="vu-tm-gap"></span>'}</div>`;
  const laps=vuTm.mode==='stoper'&&vuTm.laps.length?`<ol class="vu-tm-laps">${vuTm.laps.slice(-3).map((l,i,a)=>`<li><span>${vuT('Okrążenie')} ${vuTm.laps.length-a.length+i+1}</span><strong>${vuTmFmt(l,true)}</strong></li>`).reverse().join('')}</ol>`:'';
  const canSave=vuWritable()&&(vuTm.mode==='stoper'&&vuTmNow()>=60000||vuTm.mode==='timer'&&vuTm.done&&vuTm.timer>=300||vuTm.mode==='interwaly'&&vuTm.done);
  return vuHeader('Licznik treningowy','Stoper, timer, interwały i powtórzenia.')+
    `<div class="vu-tm-modes" role="group" aria-label="${vuT('Tryb licznika')}">${modes.map(([k,l])=>`<button type="button" data-vu="tm" data-op="mode" data-k="${k}" aria-pressed="${vuTm.mode===k}">${vuT(l)}</button>`).join('')}</div>`+
    `<section class="vu-tm${st.rest?' rest':''}"><div class="vu-tm-dial"><svg viewBox="0 0 260 260" aria-hidden="true"><circle cx="130" cy="130" r="112" class="vu-tm-track"/><circle id="vu-tm-ring" cx="130" cy="130" r="112" class="vu-tm-fill${st.f>0?'':' zero'}" pathLength="1000" stroke-dasharray="${(st.f*1000).toFixed(0)} 1000" transform="rotate(-90 130 130)"/></svg><div class="vu-tm-center"><small>${esc(tr(st.sub))}</small><strong id="vu-tm-time" role="timer" aria-live="off">${st.main}</strong></div></div>${settings}${controls}${laps}${canSave?`<button type="button" class="vu-primary" data-vu="tm" data-op="save">${vuIcon('move')}${vuT('Zapisz jako aktywność')}</button>`:''}</section>`;
}
function vuTimerClick(t){
  const op=t.dataset.op,k=t.dataset.k;
  if(op==='mode'){if(!['stoper','timer','interwaly','licznik'].includes(k))return;vuTmStop();Object.assign(vuTm,{mode:k,run:false,acc:0,laps:[],round:1,phase:'work',done:false});return render();}
  if(op==='start'){if(vuTm.done){vuTm.acc=0;vuTm.round=1;vuTm.phase='work';}vuTmStart();return render();}
  if(op==='pause'){vuTm.acc=vuTmNow();vuTm.run=false;vuTmStop();return render();}
  if(op==='reset'){vuTmStop();Object.assign(vuTm,{run:false,acc:0,laps:[],round:1,phase:'work',reps:0,done:false});return render();}
  if(op==='lap'&&vuTm.run){vuTm.laps.push(vuTmNow());if(vuTm.laps.length>50)vuTm.laps.shift();return render();}
  if(op==='rep+'){vuTm.reps=Math.min(9999,vuTm.reps+1);return render();}
  if(op==='rep-'){vuTm.reps=Math.max(0,vuTm.reps-1);return render();}
  if((op==='inc'||op==='dec')&&!vuTm.run){
    const s=op==='inc'?1:-1;
    if(k==='timer')vuTm.timer=Math.max(10,Math.min(5400,vuTm.timer+s*(vuTm.timer<60||s<0&&vuTm.timer<=60?10:30)));
    else if(k==='work')vuTm.iv.work=Math.max(5,Math.min(600,vuTm.iv.work+s*5));
    else if(k==='rest')vuTm.iv.rest=Math.max(5,Math.min(600,vuTm.iv.rest+s*5));
    else if(k==='rounds')vuTm.iv.rounds=Math.max(1,Math.min(50,vuTm.iv.rounds+s));
    else return;
    vuTm.acc=0;vuTm.done=false;return render();
  }
  if(op==='save'&&vuWritable()){
    const min=vuTm.mode==='interwaly'?Math.round(vuTm.iv.rounds*(vuTm.iv.work+vuTm.iv.rest)/60):Math.round(vuTmNow()/60000);
    vu.duration=Math.max(5,Math.min(180,Math.round(min/5)*5||5));vuTmStop();Object.assign(vuTm,{run:false,acc:0,laps:[],done:false,round:1,phase:'work'});
    vuGo('move');vu.notice=tr('Czas z licznika jest wpisany. Wybierz aktywność i zapisz.');return render();
  }
}

/* Klub: skarbonka na górze — monety tygodnia i suma. */
function vuPiggy(){
  if(!vuRewardsOn())return '';
  const L=vuLedger(),short=new Intl.DateTimeFormat(appLocale(),{weekday:'short'}),en=vuEn();
  const days=vuWeekDays(),left=7-L.weekGood;
  const coin=k=>{const got=k<=dayKey()&&dayCheck(cur().id,k).good,paid=got&&L.paidDays.has(k);return `<span class="${got?'on':''}${paid?' paid':''}${k===dayKey()?' today':''}"><i aria-hidden="true">${got?(paid?'✓':'★'):''}</i><small>${esc(short.format(new Date(k+'T12:00:00')).replace('.',''))}</small></span>`;};
  if(vuOwnDay())return `<section class="vu-piggy"><small>${vuT('Moje monety')}</small><div class="vu-piggy-main"><i class="vu-coin-big-gold" aria-hidden="true">★</i><strong>${esc(vuCoinCount(L.days))}</strong></div><div class="vu-piggy-week">${days.map(coin).join('')}</div></section>`;
  const bonusLine=L.bonus>0?`<div class="vu-piggy-bonus"><b>+${esc(vuMoney(L.bonus))}</b><span>${L.weekLost
    ?(en?'Bonus for a full week (7 of 7 coins, Mon–Sun). A new chance starts on Monday, and this week’s coins stay yours.':'Bonus za pełny tydzień (7 z 7 monet, pn–nd). Nowa szansa od poniedziałku, a monety z tego tygodnia zostają.')
    :L.weekGood>=7?(en?'Full week! The bonus is added after Sunday.':'Pełny tydzień! Bonus wpadnie po niedzieli.')
    :(en?`Bonus for a full week of coins (Mon–Sun). This week ${L.weekGood}/7 – ${left} to go.`:`Bonus za pełny tydzień monet (pn–nd). W tym tygodniu ${L.weekGood}/7 – brakuje ${left}.`)}</span></div>`:'';
  return `<section class="vu-piggy"><small>${vuT('SKARBONKA')}</small><div class="vu-piggy-main"><i class="vu-coin-big-gold" aria-hidden="true">★</i><span><strong>${esc(vuCoinsOnly(L)?vuCoinCount(L.days):vuMoney(L.toPay))}</strong><em>${vuCoinsOnly(L)?(en?'no amount set – agree one with a parent':'bez kwoty – ustal ją z rodzicem'):`${en?'to collect':'do odebrania'} · ${esc(vuMoney(L.perDay))} ${vuT('za każdy dzień z monetą')}`}</em></span></div>`+
    `<div class="vu-piggy-week">${days.map(coin).join('')}</div>${bonusLine}`+
    `<p>${en?`Earned in total ${vuMoney(L.total)} (incl. ${L.weeks} week bonuses) · settled ${vuMoney(L.paid)}`:`Zarobione łącznie ${vuMoney(L.total)} (w tym bonusy: ${L.weeks}) · rozliczone ${vuMoney(L.paid)}`}</p>`+
    `<p class="vu-piggy-note">${vuT('Kwotę i nagrodę ustalają rodzice. Aplikacja nie wypłaca pieniędzy.')}</p><p class="vu-piggy-legend"><i class="g"></i>${en?'to collect':'do odebrania'} <i class="s"></i>${en?'settled':'rozliczone'}</p></section>`;
}
function vuEn(){return typeof ZdsI18n!=='undefined'&&ZdsI18n.lang()==='en';}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('change',e=>{const f=e.target;if(!f?.classList?.contains('vu-file'))return;const b=f.nextElementSibling;if(b)b.textContent=f.files?.[0]?f.files[0].name:b.dataset.empty;});
/* Mój sen: przeciąganie końców łuku po tarczy (krok 5 min). Aktualizuje tylko tarczę, pełny render po puszczeniu. */
let vuDrag=null;
function vuDialMin(svg,e){const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*300-150,y=(e.clientY-r.top)/r.height*300-150;let a=Math.atan2(x,-y)*180/Math.PI;if(a<0)a+=360;return Math.round(a/360*1440/5)*5%1440;}
function vuDragMove(e){
  if(!vuDrag)return;const dr=vuSleepDraft(),m=vuDialMin(vuDrag.svg,e),other=vuMinOf(dr[vuDrag.k==='bed'?'wake':'bed']);
  if(Math.min(Math.abs(m-other),1440-Math.abs(m-other))<30)return;
  dr[vuDrag.k]=vuTimeOf(m);
  vuDrag.svg.innerHTML=vuSleepDial(dr.bed,dr.wake).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
  const L=document.getElementById('vu-sleep-len');if(L)L.textContent=vuFmtLen(vuSleepLen(dr.bed,dr.wake));
  const T=document.getElementById('vu-sleep-'+vuDrag.k);if(T)T.textContent=dr[vuDrag.k];
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('pointerdown',e=>{
    const svg=e.target?.closest?.('svg.vu-dial');if(!svg||vu.page!=='sleep')return;
    const dr=vuSleepDraft(),m=vuDialMin(svg,e),dist=(a,b)=>{const x=Math.abs(a-b)%1440;return Math.min(x,1440-x);};
    const k=e.target.closest('[data-knob]')?.dataset.knob||(dist(m,vuMinOf(dr.bed))<=dist(m,vuMinOf(dr.wake))?'bed':'wake');
    vuDrag={k,svg};try{svg.setPointerCapture(e.pointerId);}catch(err){}e.preventDefault();vuDragMove(e);
  });
  document.addEventListener('pointermove',e=>{if(vuDrag){e.preventDefault();vuDragMove(e);}},{passive:false});
  const end=()=>{if(vuDrag){vuDrag=null;render();}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
}
/* Zakres raportu i statystyk: dwie daty zamiast samych 7/14/30 dni. Zapisujemy liczbę dni i ostatni dzień zakresu. */
function vuRangeCard(){
  const to=st.to||dayKey(), from=ZdsRecipes.dayAfter(to,-(Math.max(1,st.range)-1));
  return `<form class="vu-form vu-range" data-vu-form="range"><h3>${vuT('Zakres raportu')}</h3>
    <div class="vu-range-row"><label>${vuT('Od')}<input type="date" name="from" value="${from}" max="${dayKey()}" required></label>
    <label>${vuT('Do')}<input type="date" name="to" value="${to}" max="${dayKey()}" required></label></div>
    <p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">${vuT('Ustaw zakres')}</button>
    <p class="vu-footnote">${vuT('Statystyki i raport obejmują')} ${st.range} ${vuT('dni')}: ${esc(vuFormatDate(from))} – ${esc(vuFormatDate(to))}.</p></form>`;
}
function vuSetRange(data,fail){
  const from=String(data.get('from')||''),to=String(data.get('to')||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to))return fail('Podaj obie daty.');
  if(from>to)return fail('Data „od” musi być wcześniejsza niż „do”.');
  if(to>dayKey())return fail('Zakres nie może sięgać w przyszłość.');
  const days=Math.round((Date.parse(to+'T12:00:00')-Date.parse(from+'T12:00:00'))/86400000)+1;
  if(days>92)return fail('Maksymalny zakres to 92 dni.');
  st.range=days;st.to=to===dayKey()?null:to;
  if(typeof rep!=='undefined'){rep.file=null;rep.msg='';}
  vu.notice=tr('Zakres ustawiony.');return render();
}

/* Panel rodzica: wypłata nagrody. Dopisuje kwotę do „wypłacone” (r.paid) we wspólnych zasadach ZDS; monety zostają, zmieniają kolor na srebrny. */
function vuPayoutCard(){
  if(!(parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true&&state.reward))return '';
  const L=rewardLedger(vuKidId()),kid=(state.profiles.find(p=>p.id===vuKidId())||{}).name||'';
  return `<div class="vu-payout"><h3>${vuT('Rozliczenie nagrody')}</h3><p>${esc(kid)}: ${vuT('do odebrania')} <b>${esc(vuMoney(L.toPay))}</b> · ${vuT('zarobione łącznie')} ${esc(vuMoney(L.total))} · ${vuT('rozliczone')} ${esc(vuMoney(L.paid))}</p><p class="vu-footnote">${vuT('Pełny tydzień monet (pn–nd) dodaje bonus')} +${esc(vuMoney(L.bonus))}.</p><p class="vu-footnote">${vuT('„Rozliczono” tylko zapisuje, że rozliczyłeś nagrodę poza aplikacją. Aplikacja nie przekazuje pieniędzy; o nagrodzie i jej finansowaniu decydujesz Ty.')}</p>${L.toPay>0&&vuRewardAcked()?`<form class="vu-form vu-payout-form" data-vu-form="payout"><label>${vuT('Kwota do rozliczenia (zł)')}<input type="number" name="amount" min="0.01" max="${L.toPay}" step="0.01" value="${L.toPay}" required inputmode="decimal"></label><p class="vu-footnote">${vuT('Możesz rozliczyć część. Reszta zostaje do odebrania.')}</p><p class="vu-form-error" role="alert"></p><button class="vu-primary" type="submit">${vuT('Rozliczono')}</button></form>`:`<p>${vuT('Nic do rozliczenia.')}</p>`}</div>`;
}
async function vuPayOut(amount,fail){
  if(!(parent&&state.fam?.role==='rodzic'&&window.ZDS_CONFIG?.VITAUP_FAMILY_WRITE===true))return;
  const L=rewardLedger(vuKidId());if(!(L.toPay>0))return;
  // Rodzic może rozliczyć część kwoty; reszta zostaje do odebrania.
  const want=Number.isFinite(amount)&&amount>0?Math.round(Math.min(amount,L.toPay)*100)/100:L.toPay;
  if(Number.isFinite(amount)&&(amount<=0||amount>L.toPay+1e-9))return fail?.('Podaj kwotę od 0,01 do '+vuMoney(L.toPay)+'.');
  const rest=Math.round((L.toPay-want)*100)/100;
  const ok=await askConfirm({title:tr('Nagroda rozliczona?'),text:(vuEn()?`${vuMoney(want)} will be marked as settled outside the app.${rest>0?` ${vuMoney(rest)} stays to collect.`:''} Coins and statistics stay; settled coins turn silver.`:`${vuMoney(want)} zostanie oznaczone jako rozliczone poza aplikacją.${rest>0?` Do odebrania zostaje ${vuMoney(rest)}.`:''} Monety i statystyki zostają, rozliczone monety zmienią kolor na srebrny.`),yes:tr('Tak, rozliczono')});
  if(!ok)return;
  const before=JSON.parse(JSON.stringify(state));
  const r=rw();r.paid=Math.round(((Number(r.paid)||0)+want)*100)/100;
  if(!vuPersistFamily('reward',before)){state=before;vu.notice=tr('Nie udało się zapisać rozliczenia.');}
  else vu.notice=tr('Rozliczenie zapisane. Synchronizuję.');
  render();
}
const VU_REWARD_ACK='vitaup.rewardAck.v1';
function vuRewardAcked(){try{return localStorage.getItem(VU_REWARD_ACK)==='1';}catch(e){return false;}}
function vuRewardAckCard(){
  if(vuRewardAcked())return '';
  return `<div class="vu-ack" role="note"><strong>${vuT('Zanim ustawisz nagrody')}</strong><ul><li>${vuT('Monety to tylko licznik postępów dziecka.')}</li><li>${vuT('O nagrodzie, jej formie, wysokości i finansowaniu decydujesz Ty – nie aplikacja ani jej autorzy.')}</li><li>${vuT('Aplikacja nie przyjmuje, nie przechowuje i nie wypłaca pieniędzy. „Rozliczono” tylko zapisuje, że nagroda została rozliczona poza aplikacją.')}</li></ul><button type="button" class="vu-primary" data-vu="reward-ack">${vuT('Rozumiem')}</button></div>`;
}

/* VitaUp 20.12 — Mój sen: ciekawostki o śnie, „Podróż przez noc”, „Wycisz się” i poranne/wieczorne pytania.
   Treść w sen-wiedza.js. Wszystko lokalne, osobno dla każdego profilu (klucz VU_SLEEP_KEY). Bez punktów i monet. */
function vuSen(){return globalThis.VuSenWiedza||{TOPICS:[],FACTS:[],NIGHT:[],STAGES:{},CALM:[],HELPED:[]};}
function vuSenFold(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');}
// Wyszukiwanie odporne na odmianę: „melatonina” znajduje też „melatoniny”.
function vuSenQuery(q){const f=vuSenFold(q).trim();return f.length>=5?f.replace(/[aeiouy]$/,''):f;}
function vuSenDaily(list){if(!list.length)return null;const n=Math.floor(new Date(journalKey()+'T12:00:00').getTime()/864e5);return list[((n%list.length)+list.length)%list.length];}
function vuSenAnim(){try{return localStorage.getItem('vitaup.sen.anim')!=='off';}catch(e){return true;}}
function vuSenTopicName(id){return (vuSen().TOPICS.find(([k])=>k===id)||[,''])[1];}
function vuSenMorningDraft(){
  const s=vuSleepData(),iso=journalKey(),key=iso+'|'+vuSleepId(),m=s.morning[iso]||{};
  if(!vu.senMorning||vu.senMorning.key!==key)vu.senMorning={key,w:Number.isInteger(m.w)?m.w:null,h:[...(m.h||[])],o:m.o||''};
  return vu.senMorning;
}
function vuSenMorningCard(){
  const s=vuSleepData(),dr=vuSenMorningDraft(),iso=journalKey(),yest=ZdsRecipes.dayAfter(iso,-1),note=s.tomorrow&&s.tomorrow.iso===yest?s.tomorrow:null;
  const helped=[...vuSen().HELPED,['wlasne','Własna odpowiedź']];
  return `<section class="vu-log vu-sen-morning"><h2>☀ ${vuT('Poranek')}<span>${vuT('opcjonalnie')}</span></h2>`+
    (note?`<p class="vu-sen-note">${vuT('Myśl zostawiona wczoraj na dziś')}: <b>${esc(note.text||'')}</b>${note.act?` · ${vuT('małe działanie')}: <b>${esc(note.act)}</b>`:''}</p>`:'')+
    `<div class="vu-sen-wake"><span>${vuT('Nocne pobudki, które pamiętasz')}</span><div><button type="button" data-vu="sen-wake" data-d="-1" aria-label="${vuT('Mniej pobudek')}">−</button><strong id="vu-sen-wakes" aria-live="polite">${dr.w==null?'–':dr.w>=10?'10+':dr.w}</strong><button type="button" data-vu="sen-wake" data-d="1" aria-label="${vuT('Więcej pobudek')}">+</button></div></div>`+
    `<fieldset class="vu-sen-helped"><legend>${vuT('Czy coś wczoraj pomogło?')}</legend><div class="chips">${helped.map(([k,l])=>`<button type="button" class="chip" data-vu="sen-help" data-k="${k}" aria-pressed="${dr.h.includes(k)}">${vuT(l)}</button>`).join('')}</div>`+
    (dr.h.includes('wlasne')?`<label class="vu-sen-field">${vuT('Co pomogło?')}<input id="vu-sen-other" maxlength="80" autocomplete="off" value="${esc(dr.o)}"></label>`:'')+`</fieldset>`+
    `<button type="button" class="vu-secondary" data-vu="sen-morning-save">${vuIcon('check')}${vuT(s.morning[iso]?'Zaktualizuj poranek':'Zapisz poranek')}</button><p>${vuT('Pobudki zapisuj rano. To tylko notatka dla Ciebie – nie zmienia wyniku dnia.')}</p></section>`;
}
function vuSenEveningCard(){
  const ex=vuSenDaily(vuSen().CALM);if(!ex)return '';
  return `<section class="vu-log vu-sen-evening"><h2>☾ ${vuT('Wieczór')}<span>${vuT('propozycja na dziś')}</span></h2><button type="button" class="vu-sen-tile" data-vu="sen-calm" data-id="${esc(ex.id)}"><strong>${esc(ex.n)}</strong><small>${ex.min} min · ${esc(ex.tip)}</small>${vuIcon('chevron','vu-arrow')}</button></section>`;
}
function vuSenBanners(){
  const f=vuSenDaily(vuSen().FACTS);
  const facts=f?`<button type="button" class="vu-sen-banner vu-sen-banner-facts" data-vu="sen-facts"><span class="vu-sen-banner-ic" aria-hidden="true">✦</span><span><strong>${vuT('Ciekawostki o śnie')}</strong><small>${esc(f.q)}</small></span>${vuIcon('chevron','vu-arrow')}</button>`:'';
  return facts+vuSenNightCard()+`<button type="button" class="vu-sen-banner vu-sen-banner-calm" data-vu="page" data-page="calm"><span class="vu-sen-banner-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" opacity=".6"/><circle cx="12" cy="12" r="10.5" opacity=".3"/></svg></span><span><strong>${vuT('Wycisz się')}</strong><small>${vuT('Krótkie ćwiczenia na wieczór, od 1 do 2 minut')}</small></span>${vuIcon('chevron','vu-arrow')}</button>`;
}
function vuSenBlocks(){
  const hour=new Date().getHours(),m=vuSenMorningCard(),e=vuSenEveningCard();
  return (journalKey()!==dayKey()||hour<14?m+e:e+m)+vuSenBanners();
}

/* Podróż przez noc: przykładowy hipnogram, dotknięcie fazy pokazuje opis, porównanie początku i końca nocy. */
function vuSenNightStats(half){
  const N=vuSen().NIGHT,total=N.reduce((a,x)=>a+x[1],0),out={};let t=0;
  for(const [st,min] of N){for(let i=0;i<min;i++){const inHalf=!half||(half==='early'?t<total/2:t>=total/2);if(inHalf)out[st]=(out[st]||0)+1;t++;}}
  return out;
}
function vuSenNightCard(){
  const W=vuSen(),N=W.NIGHT;if(!N.length)return '';
  const Y={W:14,R:40,1:66,2:92,3:118},total=N.reduce((a,x)=>a+x[1],0),sx=310/total,half=vu.senHalf||'',stage=vu.senStage||'';
  let t=0,d='',rem='';
  for(const [st,min] of N){const x1=10+t*sx,x2=10+(t+min)*sx;d+=(d?` L ${x1.toFixed(1)} ${Y[st]}`:`M ${x1.toFixed(1)} ${Y[st]}`)+` L ${x2.toFixed(1)} ${Y[st]}`;
    if(st==='R')rem+=`<rect x="${x1.toFixed(1)}" y="${Y.R-5}" width="${Math.max(2,x2-x1).toFixed(1)}" height="10" rx="3" class="vu-hyp-rem"/>`;t+=min;}
  const mid=10+155;
  const shade=half==='early'?`<rect x="${mid}" y="4" width="155" height="124" class="vu-hyp-dim"/>`:half==='late'?`<rect x="10" y="4" width="155" height="124" class="vu-hyp-dim"/>`:'';
  const hl=stage?`<rect x="6" y="${Y[stage]-9}" width="318" height="18" rx="9" class="vu-hyp-hl"/>`:'';
  const labels=[['W','Czuwanie'],['R','REM'],['1','N1'],['2','N2'],['3','N3']].map(([k,l])=>`<text x="2" y="${Y[k]+4}" class="vu-hyp-lab">${l==='Czuwanie'?'W':l}</text>`).join('');
  const hours=Array.from({length:Math.floor(total/60)+1},(_,h)=>`<text x="${(10+h*60*sx).toFixed(1)}" y="144" class="vu-hyp-h" text-anchor="middle">${h} h</text>`).join('');
  const svg=`<svg class="vu-hyp${vuSenAnim()?' vu-anim':''}" viewBox="-14 0 344 150" role="img" aria-label="${vuT('Przykładowy przebieg nocy: na początku więcej snu N3, nad ranem dłuższe okresy REM.')}">${shade}${hl}${labels}<line x1="10" y1="128" x2="320" y2="128" class="vu-hyp-axis"/><path d="${d}" class="vu-hyp-line" pathLength="1"/>${rem}${hours}</svg>`;
  const chip=(k,l)=>`<button type="button" class="chip" data-vu="sen-stage" data-k="${k}" aria-pressed="${stage===k}">${l}</button>`;
  const seg=(k,l)=>`<button type="button" class="${half===k?'on':''}" data-vu="sen-half" data-k="${k}" aria-pressed="${half===k}">${vuT(l)}</button>`;
  const info=stage&&W.STAGES[stage]?`<div class="vu-sen-stage" role="status"><h3>${esc(W.STAGES[stage].n)}</h3><p><b>${vuT('W mózgu')}:</b> ${esc(W.STAGES[stage].brain)}</p><p><b>${vuT('Jak rozpoznają to badacze')}:</b> ${esc(W.STAGES[stage].lab)}</p></div>`:`<p class="vu-footnote">${vuT('Dotknij N1, N2, N3 lub REM, aby zobaczyć, co się wtedy dzieje.')}</p>`;
  let cmp='';
  if(half){const s=vuSenNightStats(half),tot=Object.values(s).reduce((a,b)=>a+b,0)||1,pc=k=>Math.round(100*(s[k]||0)/tot);
    cmp=`<p class="vu-sen-cmp" role="status">${vuT(half==='early'?'Pierwsza połowa nocy':'Druga połowa nocy')}: N3 ${pc('3')}% · REM ${pc('R')}% · N2 ${pc('2')}%. ${vuT(half==='early'?'Głęboki sen przeważa na początku, bo wtedy presja snu jest największa.':'Nad ranem okresy REM są dłuższe, a głębokiego snu jest mniej.')}</p>`;}
  return `<section class="vu-log vu-sen-night"><h2>${vuT('Podróż przez noc')}<span>${vuT('Przykładowy przebieg nocy')}</span></h2>${svg}<div class="chips" role="group" aria-label="${vuT('Fazy snu')}">${chip('1','N1')}${chip('2','N2')}${chip('3','N3')}${chip('R','REM')}</div>${info}<div class="seg vu-sen-halves" role="group" aria-label="${vuT('Porównaj części nocy')}">${seg('','Cała noc')}${seg('early','Początek nocy')}${seg('late','Koniec nocy')}</div>${cmp}<div class="vu-sen-night-foot"><p class="vu-footnote">${vuT('To przykład z badań nad snem (około 7 godzin). Dziennik zapisuje tylko godziny snu, więc nie pokazuje Twoich faz.')}</p><button type="button" class="vu-sen-mini" data-vu="sen-anim" aria-pressed="${vuSenAnim()}">${vuT(vuSenAnim()?'Animacja: włączona':'Animacja: wyłączona')}</button></div></section>`;
}

/* Biblioteka: przewijana lista, wyszukiwarka, tematy. Rozwijanie zmienia tylko DOM, więc lista nie skacze. */
function vuSenFactsPage(){
  const W=vuSen(),q=vu.senQ||'',topic=vu.senTopic||'',open=vu.senOpen||(vu.senOpen=new Set()),more=vu.senMore||(vu.senMore=new Set());
  const rows=W.FACTS.map(f=>{
    const hay=vuSenFold([f.q,f.short,f.more,vuSenTopicName(f.t)].map(tr).join(' ')),show=(!topic||f.t===topic)&&(!q||hay.includes(vuSenQuery(q))),o=open.has(f.id),m=more.has(f.id);
    return `<li class="vu-sen-item" data-t="${f.t}" data-hay="${esc(hay)}"${show?'':' hidden'}><h3><button type="button" class="vu-sen-q" data-vu="sen-open" data-id="${f.id}" aria-expanded="${o}" aria-controls="vu-sen-a-${f.id}"><span><small>${esc(vuSenTopicName(f.t))}</small>${esc(f.q)}</span>${vuIcon('chevron','vu-arrow')}</button></h3>`+
      `<div class="vu-sen-a" id="vu-sen-a-${f.id}"${o?'':' hidden'}><h4>${vuT('W skrócie')}</h4><p>${esc(f.short)}</p><button type="button" class="vu-sen-more-btn" data-vu="sen-more" data-id="${f.id}" aria-expanded="${m}" aria-controls="vu-sen-m-${f.id}">${vuT(m?'Zwiń szczegóły':'Chcę wiedzieć więcej')}</button>`+
      `<div class="vu-sen-more" id="vu-sen-m-${f.id}"${m?'':' hidden'}><p>${esc(f.more)}</p><p class="vu-sen-who">${vuT('Kogo dotyczą badania')}: ${vuT(f.who)}</p><h4>${vuT('Źródła')}</h4><ul class="vu-sen-src">${f.src.map(s=>`<li>${esc(s.n)}${s.u?`<br><span class="vu-sen-url">${esc(s.u)}</span>`:''}</li>`).join('')}</ul></div></div></li>`;
  }).join('');
  const count=W.FACTS.filter(f=>(!topic||f.t===topic)&&(!q||vuSenFold([f.q,f.short,f.more,vuSenTopicName(f.t)].map(tr).join(' ')).includes(vuSenQuery(q)))).length;
  return vuHeader('Ciekawostki o śnie','Pytania i odpowiedzi ze źródłami. Dotknij pytania, aby je rozwinąć.')+
    `<button type="button" class="vu-sen-back" data-vu="sen-back">${vuIcon('chevron','vu-back-ic')}${vuT('Mój sen')}</button>`+
    `<section class="vu-sen-lib"><label class="vu-sen-search">${vuIcon('search')}<span class="sr-only">${vuT('Szukaj w ciekawostkach')}</span><input id="vu-sen-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="${vuT('Szukaj, np. REM, melatonina, koszmar')}" value="${esc(q)}"></label>`+
    `<div class="chips vu-sen-topics" role="group" aria-label="${vuT('Tematy')}"><button type="button" class="chip" data-vu="sen-topic" data-t="" aria-pressed="${!topic}">${vuT('Wszystkie')}</button>${W.TOPICS.map(([k,l])=>`<button type="button" class="chip" data-vu="sen-topic" data-t="${k}" aria-pressed="${topic===k}">${vuT(l)}</button>`).join('')}</div>`+
    `<p class="vu-sen-count" id="vu-sen-count" role="status">${vuSenCountText(count)}</p><ul class="vu-sen-list">${rows}</ul><p class="vu-footnote">${vuT('Treść opiera się na materiałach NIH, AASM, AAP i badaniach recenzowanych. Nie zastępuje porady lekarza.')}</p></section>`;
}
function vuSenCountText(n){return n?vuEn()?`${n} ${n===1?'question':'questions'}`:`${n} ${n===1?'pytanie':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'pytania':'pytań'}`:tr('Brak pytań dla tego wyszukiwania. Spróbuj innego słowa.');}
function vuSenFilterDom(){
  if(typeof document==='undefined')return;
  const q=vuSenQuery(vu.senQ||''),topic=vu.senTopic||'';let n=0;
  document.querySelectorAll('.vu-sen-item').forEach(li=>{const show=(!topic||li.dataset.t===topic)&&(!q||li.dataset.hay.includes(q));li.hidden=!show;if(show)n++;});
  const c=document.getElementById('vu-sen-count');if(c)c.textContent=vuSenCountText(n);
  document.querySelectorAll('[data-vu="sen-topic"]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.t||'')===topic)));
}
function vuSenToggle(t,kind){
  const id=t.dataset.id,set=kind==='open'?vu.senOpen:vu.senMore;if(!set||!id)return;
  const on=!set.has(id);on?set.add(id):set.delete(id);
  const panel=document.getElementById((kind==='open'?'vu-sen-a-':'vu-sen-m-')+id);
  if(panel)panel.hidden=!on;
  t.setAttribute('aria-expanded',String(on));
  if(kind==='more')t.textContent=tr(on?'Zwiń szczegóły':'Chcę wiedzieć więcej');
  if(!on){const head=kind==='open'?t:document.querySelector(`.vu-sen-q[data-id="${id}"]`);const r=head?.getBoundingClientRect?.();if(r&&r.top<0)head.scrollIntoView({block:'start'});}
}

/* Wycisz się: cztery ćwiczenia, Zacznij / Pauza / Zakończ, dźwięk domyślnie wyłączony, bez punktów. */
function vuSenCalmTotal(ex){return ex.steps.reduce((a,[s])=>a+s,0)*1000;}
function vuSenCalmState(){const c=vu.calm;if(!c)return null;const ex=vuSen().CALM.find(x=>x.id===c.id);if(!ex)return null;const el=c.elapsed+(c.running?Date.now()-c.since:0);return {c,ex,el:Math.min(el,vuSenCalmTotal(ex)),done:el>=vuSenCalmTotal(ex)};}
function vuSenCalmStep(ex,el){let t=0;for(const [s,txt] of ex.steps){t+=s*1000;if(el<t)return tr(txt);}return tr('Koniec ćwiczenia. Możesz zostać w ciszy tak długo, jak chcesz.');}
function vuSenFmt(ms){const s=Math.ceil(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
function vuSenSoundOn(){try{return localStorage.getItem('vitaup.sen.sound')==='on';}catch(e){return false;}}
function vuSenCalmPage(){
  const st=vuSenCalmState();
  if(!st)return vuHeader('Wycisz się','Sposoby na spokojny wieczór. Każde ćwiczenie możesz przerwać w dowolnej chwili.')+
    `<button type="button" class="vu-sen-back" data-vu="sen-back">${vuIcon('chevron','vu-back-ic')}${vuT('Mój sen')}</button>`+
    `<section class="vu-sen-calm-list">${vuSen().CALM.map(ex=>`<button type="button" class="vu-sen-tile" data-vu="sen-calm" data-id="${ex.id}"><strong>${esc(ex.n)}</strong><small>${ex.min} min · ${esc(ex.tip)}</small>${vuIcon('chevron','vu-arrow')}</button>`).join('')}</section><p class="vu-footnote">${vuT('To sposoby na wyciszenie. Nie każdego dnia działają tak samo i nie trzeba ich kończyć.')}</p>`;
  const {c,ex,el,done}=st,total=vuSenCalmTotal(ex),s=vuSleepData(),note=s.tomorrow&&s.tomorrow.iso===journalKey()?s.tomorrow:{text:'',act:''};
  const visual=ex.kind==='breath'?`<div class="vu-breath${c.running&&!done?' run':''}${vuSenAnim()?'':' still'}" aria-hidden="true"><i></i></div>`:`<div class="vu-calm-dot${c.running&&!done?' run':''}" aria-hidden="true">◌</div>`;
  const noteBox=ex.kind==='note'?`<div class="vu-sen-notebox"><label class="vu-sen-field">${vuT('O czym chcę pamiętać jutro? (opcjonalnie)')}<textarea id="vu-calm-note" maxlength="200" rows="2">${esc(note.text||'')}</textarea></label><label class="vu-sen-field">${vuT('Jedno małe działanie na rano (opcjonalnie)')}<input id="vu-calm-act" maxlength="80" autocomplete="off" value="${esc(note.act||'')}"></label><p class="vu-footnote">${vuT('Możesz też nic nie wpisywać i zrobić to ćwiczenie w myślach.')}</p></div>`:'';
  const main=done?'':c.running?`<button type="button" class="vu-secondary" data-vu="sen-calm-pause">${vuT('Pauza')}</button>`:`<button type="button" class="vu-primary" data-vu="sen-calm-start">${vuT(c.elapsed?'Wznów':'Zacznij')}</button>`;
  return vuHeader(ex.n,`${ex.min} min · ${ex.tip}`)+
    `<section class="vu-log vu-sen-run" data-kind="${ex.kind}">${visual}<p class="vu-sen-run-text" id="vu-calm-text" aria-live="polite">${esc(c.elapsed||c.running?vuSenCalmStep(ex,el):ex.steps[0][1])}</p><div class="vu-sen-bar" aria-hidden="true"><i id="vu-calm-bar" style="width:${Math.round(100*el/total)}%"></i></div><p class="vu-sen-left" id="vu-calm-left">${vuSenFmt(total-el)}</p>${noteBox}<div class="vu-sen-run-btns">${main}<button type="button" class="vu-secondary" data-vu="sen-calm-end">${vuT('Zakończ')}</button></div>`+
    `<div class="vu-sen-run-opts">${ex.dim?`<button type="button" class="vu-sen-mini" data-vu="sen-dim">${vuT('Wygaś ekran')}</button>`:''}<button type="button" class="vu-sen-mini" data-vu="sen-sound" aria-pressed="${vuSenSoundOn()}">${vuT(vuSenSoundOn()?'Sygnał na koniec: włączony':'Sygnał na koniec: wyłączony')}</button>${ex.kind==='breath'?`<button type="button" class="vu-sen-mini" data-vu="sen-anim" aria-pressed="${vuSenAnim()}">${vuT(vuSenAnim()?'Animacja: włączona':'Animacja: wyłączona')}</button>`:''}</div></section>`+
    (vu.calmDim?`<button type="button" class="vu-sen-dim" data-vu="sen-undim" aria-label="${vuT('Dotknij, aby wrócić')}"><span>${vuT('Dotknij, aby wrócić')}</span></button>`:'');
}
let vuSenTimer=null;
function vuSenTick(){
  const st=vuSenCalmState();
  if(!st||vu.page!=='calm'||!st.c.running){clearInterval(vuSenTimer);vuSenTimer=null;if(st&&st.c.running&&vu.page!=='calm'){st.c.elapsed=st.el;st.c.running=false;}return;}
  const {c,ex,el,done}=st,total=vuSenCalmTotal(ex);
  const tx=document.getElementById('vu-calm-text'),txt=vuSenCalmStep(ex,el);if(tx&&tx.textContent!==txt)tx.textContent=txt;
  const bar=document.getElementById('vu-calm-bar');if(bar)bar.style.width=Math.round(100*el/total)+'%';
  const left=document.getElementById('vu-calm-left');if(left)left.textContent=vuSenFmt(total-el);
  if(done){c.elapsed=total;c.running=false;clearInterval(vuSenTimer);vuSenTimer=null;if(vuSenSoundOn())try{vuBeep(1);}catch(e){}vuSenNoteSave();if(!vu.calmDim)render();}
}
function vuSenNoteSave(){
  if(typeof document==='undefined')return;
  const n=document.getElementById('vu-calm-note'),a=document.getElementById('vu-calm-act');if(!n&&!a)return;
  const text=String(n?.value||'').trim().slice(0,200),act=String(a?.value||'').trim().slice(0,80),s=vuSleepData();
  if(!text&&!act){if(s.tomorrow?.iso===journalKey()){delete s.tomorrow;vuSleepSave(s);}return;}
  s.tomorrow={iso:journalKey(),text,act};vuSleepSave(s);
}
function vuSenClick(a,t){
  if(a==='sen-facts'){vu.senBackScroll=window.scrollY||0;vuGo('sleep-facts');if(vu.senScroll)window.scrollTo(0,vu.senScroll);return;}
  if(a==='sen-back'){if(vu.page==='sleep-facts')vu.senScroll=window.scrollY||0;if(vu.page==='calm'){vuSenNoteSave();vu.calm=null;vu.calmDim=false;}vuGo('sleep');if(vu.senBackScroll)window.scrollTo(0,vu.senBackScroll);return;}
  if(a==='sen-open')return vuSenToggle(t,'open');
  if(a==='sen-more')return vuSenToggle(t,'more');
  if(a==='sen-topic'){vu.senTopic=t.dataset.t||'';return vuSenFilterDom();}
  if(a==='sen-stage'){const k=t.dataset.k;vu.senStage=vu.senStage===k?'':(['1','2','3','R'].includes(k)?k:'');return render();}
  if(a==='sen-half'){vu.senHalf=['early','late'].includes(t.dataset.k)?t.dataset.k:'';return render();}
  if(a==='sen-anim'){try{localStorage.setItem('vitaup.sen.anim',vuSenAnim()?'off':'on');}catch(e){}return render();}
  if(a==='sen-sound'){try{localStorage.setItem('vitaup.sen.sound',vuSenSoundOn()?'off':'on');}catch(e){}return render();}
  if(a==='sen-calm'){const ex=vuSen().CALM.find(x=>x.id===t.dataset.id);if(!ex)return;vu.calm={id:ex.id,elapsed:0,running:false,since:0};vu.calmDim=false;return vuGo('calm');}
  if(a==='sen-calm-start'){const st=vuSenCalmState();if(!st||st.done)return;st.c.running=true;st.c.since=Date.now();render();clearInterval(vuSenTimer);vuSenTimer=setInterval(vuSenTick,250);return;}
  if(a==='sen-calm-pause'){const st=vuSenCalmState();if(!st)return;st.c.elapsed=st.el;st.c.running=false;vuSenNoteSave();return render();}
  if(a==='sen-calm-end'){vuSenNoteSave();clearInterval(vuSenTimer);vuSenTimer=null;vu.calm=null;vu.calmDim=false;vu.notice=tr('Ćwiczenie zakończone.');return render();}
  if(a==='sen-dim'){vu.calmDim=true;return render();}
  if(a==='sen-undim'){vu.calmDim=false;return render();}
  const dr=vuSenMorningDraft();
  const other=typeof document!=='undefined'?document.getElementById('vu-sen-other'):null;if(other)dr.o=String(other.value||'').slice(0,80);
  if(a==='sen-wake'){const d=Number(t.dataset.d);if(![-1,1].includes(d))return;dr.w=dr.w==null?(d>0?1:0):Math.max(0,Math.min(10,dr.w+d));return render();}
  if(a==='sen-help'){const k=t.dataset.k,ok=[...vuSen().HELPED.map(([x])=>x),'wlasne'];if(!ok.includes(k))return;dr.h=dr.h.includes(k)?dr.h.filter(x=>x!==k):[...dr.h,k];return render();}
  if(a==='sen-morning-save'){
    const s=vuSleepData(),iso=journalKey(),entry={};
    if(dr.w!=null)entry.w=dr.w;if(dr.h.length)entry.h=[...dr.h];if(dr.h.includes('wlasne')&&dr.o.trim())entry.o=dr.o.trim().slice(0,80);
    if(Object.keys(entry).length)s.morning[iso]=entry;else delete s.morning[iso];
    const keys=Object.keys(s.morning).sort();while(keys.length>120)delete s.morning[keys.shift()];
    vu.notice=tr(vuSleepSave(s)?'Poranek zapisany na tym telefonie.':'Brak miejsca na urządzeniu. Poranek nie został zapisany.');
    return render();
  }
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('input',e=>{
  if(e.target?.id!=='vu-sen-q')return;vu.senQ=String(e.target.value||'').slice(0,60);vuSenFilterDom();
});

/* Panel rodzica: zestawienie z kilku nocy z liczbą wpisów. Bez wniosków o przyczynach. */
function vuSenObservations(profileId,days=14){
  const raw=vuSleepAll()[String(profileId)]||{},end=dayKey();
  const keys=Array.from({length:days},(_,i)=>ZdsRecipes.dayAfter(end,-i));
  const log=raw.log&&typeof raw.log==='object'?raw.log:{},morning=raw.morning&&typeof raw.morning==='object'?raw.morning:{};
  const nights=keys.filter(k=>vuValidTime(log[k]?.bed)&&vuValidTime(log[k]?.wake)).map(k=>vuSleepLen(log[k].bed,log[k].wake));
  const mk=keys.filter(k=>morning[k]&&typeof morning[k]==='object');
  const wakes=mk.map(k=>morning[k].w).filter(Number.isInteger);
  const helped={};mk.forEach(k=>(Array.isArray(morning[k].h)?morning[k].h:[]).forEach(h=>{helped[h]=(helped[h]||0)+1;}));
  return {days,nights:nights.length,avg:nights.length?Math.round(nights.reduce((a,b)=>a+b,0)/nights.length):0,morning:mk.length,wakeEntries:wakes.length,wakeAvg:wakes.length?Math.round(10*wakes.reduce((a,b)=>a+b,0)/wakes.length)/10:null,helped};
}
function vuSenParentCard(){
  const kids=(state.profiles||[]).filter(p=>p.role==='dziecko');if(!kids.length)return '';
  const names=Object.fromEntries([...vuSen().HELPED,['wlasne','własna odpowiedź']].map(([k,l])=>[k,l.toLowerCase()]));
  const body=kids.map(p=>{const o=vuSenObservations(p.id);
    if(o.nights+o.morning<3)return `<p><b>${esc(pName(p))}</b>: ${vuT('za mało wpisów z ostatnich 14 dni, żeby zobaczyć wzór')} (${o.nights+o.morning}).</p>`;
    const h=Object.entries(o.helped).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${esc(names[k]||k)} ${n}×`).join(', ');
    return `<p><b>${esc(pName(p))}</b> · ${vuT('ostatnie 14 dni')}: ${vuT('wpisy snu')} ${o.nights}${o.nights?` (${vuT('średnio')} ${vuFmtLen(o.avg)})`:''} · ${vuT('poranne odpowiedzi')} ${o.morning}${o.wakeAvg!=null?` · ${vuT('pobudki średnio')} ${o.wakeAvg} (${vuT('z')} ${o.wakeEntries} ${vuT('wpisów')})`:''}${h?` · ${vuT('„pomogło”')}: ${h}`:''}.</p>`;}).join('');
  return `<section class="card vu-sen-parent"><h2>${vuT('Sen – obserwacje z kilku nocy')}</h2>${body}<p class="vu-footnote">${vuT('To zestawienie wpisów, a nie ocena przyczyn. Pojedyncza noc niewiele mówi. Sen zapisuje się na telefonie, na którym go wpisano, osobno dla każdego profilu.')}</p></section>`;
}
