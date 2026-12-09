'use strict';

const { t: tr, html: iHtml, fragment: iFragment, message: iMessage, locale: appLocale } =
  typeof module !== 'undefined' ? require('./i18n') : ZdsI18n;

const MEALS = [
  ['sniadanie', 'Śniadanie', '7:00'],
  ['ii', 'II śniadanie', '10:00'],
  ['obiad', 'Obiad', '13:00'],
  ['przekaska', 'Przekąska', '16:00'],
  ['kolacja', 'Kolacja', '19:00'],
];
// Domyślne godziny: śniadanie 7:00, kolacja 19:00, pozostałe równo co 3 h (przekąska z owocami najpóźniej o 16:00).
const MEAL_DEF = Object.fromEntries(MEALS.map((m) => [m[0], m[2]]));
// Rodzic może zmienić godziny w panelu rodzica (state.mealTimes, wspólne dla rodziny).
function applyMealTimes() { const t = (typeof state !== 'undefined' && state && state.mealTimes) || {}; for (const m of MEALS) m[2] = /^\d{1,2}:\d{2}$/.test(t[m[0]] || '') ? t[m[0]] : MEAL_DEF[m[0]]; }
const KEY = 'zds.v1';
const DEMO = typeof window !== 'undefined' && window.ZDS_CONFIG?.DEMO === true;
const VITAUP = typeof window !== 'undefined' && window.ZDS_CONFIG?.VITAUP === true;
const GLASS_ML = 250;
const WATER_GOAL = 8; // 8 x 250 ml = 2 l (zalecenie dietetyka)
const FRUIT_DEADLINE_HOUR = 16;

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dayKey = () => new Date().toLocaleDateString('sv-SE');
const uid = () => Math.random().toString(36).slice(2, 9);

function defaults() {
  const f = { id: uid(), name: 'Franek', nick: 'Franek', role: 'dziecko', kcal: 1750 };
  return {
    profiles: [f, { id: uid(), name: 'Dorosły 1', role: 'dorosły', kcal: 0 }, { id: uid(), name: 'Dorosły 2', role: 'dorosły', kcal: 0 }],
    current: f.id,
    pin: '',
    days: {},
    synced: {},
    fam: null,
    plan: {},
    pantry: [],
    shop: { checked: {} },
    recipes: [],
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.profiles) && s.profiles.length) {
      s.synced = s.synced || {}; s.fam = s.fam || null;
      s.plan = s.plan || {}; s.pantry = s.pantry || []; s.shop = s.shop || { checked: {} }; s.shop.checked = s.shop.checked || {}; s.recipes = s.recipes || [];
      for (const p of s.profiles) if (p.name === 'Franciszek') { p.name = 'Franek'; p.nick = 'Franek'; }
      // zdjęcia dań trzymamy 14 dni, żeby nie zapchać pamięci telefonu
      const cut = new Date(Date.now() - 14 * 864e5).toLocaleDateString('sv-SE');
      for (const [k, d] of Object.entries(s.days || {})) if (k.slice(0, 10) < cut) for (const m of Object.values(d.meals || {})) if (m) { delete m.photo; delete m.photos; }
      return s;
    }
  } catch (e) { /* brak danych lub pamięć niedostępna */ }
  return defaults();
}

let state = VITAUP ? vitaupEmpty() : DEMO ? demoEmpty() : load();
// Tryb rodzica zostaje włączony (także po odświeżeniu), dopóki rodzic sam go nie wyłączy.
let parent = !DEMO && !VITAUP && (() => { try { return localStorage.getItem('zds.parent') === '1'; } catch (e) { return false; } })();
const canParent = () => (!VITAUP && !state.fam) || state.fam?.role === 'rodzic';
if (!canParent()) parent = false;
const allowEnergy = () => !VITAUP || (parent && canParent());
const setParent = (v) => { v = Boolean(v && canParent()); parent = v; if (DEMO || VITAUP) return; try { if (v) localStorage.setItem('zds.parent', '1'); else localStorage.removeItem('zds.parent'); } catch (e) { /* tryb prywatny */ } };
let tab = 'dzis';
let setTab = 'ust';   // w ustawieniach rodzica: 'ust' albo 'lekarz'
const kidOf = () => state.profiles.find((p) => p.role === 'dziecko');
// Panel rodzica startuje od podglądu dziecka; do swojego profilu rodzic przechodzi świadomie.
function openKidPreview() { const k = kidOf(); if (k) state.current = k.id; }
if (parent) openKidPreview();   // tryb rodzica zapamiętany: po uruchomieniu też najpierw podgląd dziecka
let journalDate = null;
const journalKey = () => tab === 'dzis' && journalDate && journalDate <= dayKey() ? journalDate : dayKey();
function openJournalDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso > dayKey()) return;
  journalDate = iso === dayKey() ? null : iso;
  tab = 'dzis'; addOpen = null; editOpen = null; render(); window.scrollTo(0, 0);
}
let rules = { kategorie: [] };

let syncTimer = null;
function save(noSync) {
  if (VITAUP) return true;
  let ok = true;
  try { if (!DEMO) localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { ok = false; /* pamięć pełna albo niedostępna */ }
  if (!noSync && state.fam && typeof ZdsSync !== 'undefined' && ZdsSync.enabled()) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => runSync(true), 4000);
  }
  return ok;
}

const cur = () => state.profiles.find((p) => p.id === state.current) || state.profiles[0];
// Telefon dziecka: bez trybu rodzica zawsze pokazuje profil dziecka i nie pozwala go zmienić.
function lockKidDevice() {
  if (parent || !state.kidDevice) return;
  if (state.profiles.some((p) => p.id === state.kidDevice)) state.current = state.kidDevice;
}
const isKid = () => { if (VITAUP) return vitaupChildView(); if (DEMO) return state.fam?.role === 'dziecko'; lockKidDevice(); return (cur().role === 'dziecko' || Boolean(state.kidDevice)) && !parent; };
// „Mój profil” na tym telefonie (tylko lokalnie). Gdy rodzic ogląda inny profil, cała aplikacja pokazuje wyraźny pasek podglądu.
const meProfile = () => state.profiles.find((p) => p.id === state.meId) || state.profiles.find((p) => p.role !== 'dziecko') || state.profiles[0];
const previewing = () => !isKid() && cur().id !== meProfile().id;
const pName = (p) => p.nick || p.name;
function previewBar() {
  if (!previewing()) return '';
  const p = cur(), me = meProfile();
  return '<div class="previewbar" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' +
    iHtml`<span><strong>Podgląd profilu: ${esc(pName(p))}</strong><small>${esc(tr(VITAUP ? 'Oglądasz wpisy tego profilu.' : 'Zmiany trafią do tego profilu, nie Twojego.'))}</small></span>` +
    iHtml`<button type="button" class="small" data-action="pick-profile" data-id="${me.id}" aria-label="Wróć do swojego profilu: ${esc(me.name)}">Wróć do mnie</button></div>`;
}

function day(date = journalKey(), profile = cur().id) {
  const k = date + '|' + profile;
  if (!state.days[k]) state.days[k] = { meals: {}, water: 0 };
  return state.days[k];
}

function meal(d, key) {
  if (!d.meals[key]) d.meals[key] = { done: false, items: [] };
  return d.meals[key];
}

// Szacunkowe kcal typowej porcji, gdy nikt ich nie wpisał (najpierw przepisy z aplikacji, potem tabela produktów).
const KCAL_EST = [[/zup|rosół|krem z/, 150], [/pizz/, 600], [/frytk/, 350], [/chips/, 300], [/parówk|kiełbas/, 220], [/pierog/, 350], [/naleśnik/, 250], [/kotlet/, 300],
  [/kurczak|indyk|pierś/, 200], [/ryb|łosoś|dorsz/, 180], [/owsiank/, 250], [/jajecznic|omlet/, 200], [/kanapk/, 200], [/bułk/, 150], [/chleb|pieczyw|grzank/, 80],
  [/kasz|ryż|quinoa/, 200], [/makaron|spaghetti/, 250], [/ziemniak/, 150], [/jogurt/, 120], [/kefir/, 130], [/maślank/, 100], [/mleko/, 125], [/twaróg|twarożek|serek/, 110],
  [/ser\b|ser /, 110], [/jajk/, 75], [/płatk|musli|granol/, 200], [/ciastk|herbatnik/, 150], [/ciast|drożdżówk|pączek/, 300], [/batonik|baton/, 200], [/czekolad/, 250],
  [/lod/, 200], [/żelk/, 100], [/cukierk/, 60], [/orzech|migdał/, 180], [/hummus/, 100], [/koktajl|smoothie/, 180], [/kompot/, 90], [/sok/, 110],
  [/banan/, 105], [/jabłk/, 80], [/gruszk/, 90], [/winogron/, 70], [/pomarańcz/, 70], [/brzoskwin|nektaryn/, 50], [/mandaryn|klementyn/, 40], [/kiwi/, 45],
  [/truskaw|borówk|malin|jagod|porzecz/, 35], [/śliwk/, 40], [/marchew/, 30], [/papryk/, 30], [/pomidor/, 20], [/ogór/, 15], [/rzodkiew/, 10], [/kalarep|brokuł|kalafior/, 30],
  [/herbat|woda|kawa/, 0]];
function estKcal(name) {
  const n = String(name || '').toLowerCase().trim();
  if (!n) return 0;
  if (typeof allRecipes === 'function') {
    const nn = norm(n), r = allRecipes().find((x) => norm(x.name) === nn);
    if (r && r.kcal) return r.kcal;
  }
  const f = KCAL_EST.find(([re]) => re.test(n));
  return f ? f[1] : 150;
}
// Pozycja się liczy, gdy posiłek jest zjedzony albo syn sam ją dopisał (wpisuje to, co zjadł).
const counts = (m, it) => !it.prop && (m.done || it.kid);
const itemKcal = (it) => Number(it.kcal) || estKcal(it.name);
function eatenKcal(d) {
  let t = 0;
  for (const [key] of MEALS) {
    const m = d.meals[key];
    if (!m) continue;
    const own = (m.items || []).filter((i) => counts(m, i));
    if (own.length) t += own.reduce((a, i) => a + itemKcal(i), 0);
    else if (m.done && typeof byIdMap === 'function') {
      const pm = byIdMap();
      for (const e of (state.plan[journalKey() + '|' + key] || [])) t += e.rid ? ((pm[e.rid] || {}).kcal || 0) : (Number(e.kcal) || 0);
    }
  }
  return t;
}

// ---------- reguły z zaleceń dietetyka ----------
const LABEL = { ok: 'Dozwolone', lim: 'W ograniczonych ilościach', no: 'Zakazane' };
const LABEL_KID = { ok: 'Można', lim: 'Czasem i mało', no: 'Nie teraz' };
const foodMatches = (q, name) => ZdsRecipes.looseMatch(q, name) || ZdsRecipes.looseMatch(q, tr(name));
const MARK = { ok: '✓', lim: '▲', no: '✕' };
const KEYS = [['ok', 'dozwolone'], ['lim', 'ograniczone'], ['no', 'zakazane']];

function searchRules(q) {
  const nq = norm(q.trim());
  if (nq.length < 2) return [];
  const out = [];
  for (const c of rules.kategorie) {
    for (const [st, key] of KEYS) {
      for (const it of c[key]) {
        if (norm(it).includes(nq) || norm(tr(it)).includes(nq)) out.push({ cat: c.nazwa, st, it });
      }
    }
  }
  return out;
}

function resultsHtml(q) {
  const kid = isKid();
  const res = searchRules(q);
  if (q.trim().length < 2) return iFragment('<p class="muted">Wpisz co najmniej 2 litery.</p>');
  if (!res.length) return iFragment('<p class="muted">Brak w zaleceniach. Zapytaj dietetyka albo sprawdź skład produktu.</p>');
  return res.map((r) => `<div class="card res"><div><strong>${esc(cap(tr(r.it)))}</strong></div>` +
    `<div class="row sb"><span class="muted">${esc(tr(r.cat))}</span>` +
    `<span class="pill ${r.st}"><span aria-hidden="true">${MARK[r.st]}</span>${tr((kid ? LABEL_KID : LABEL)[r.st])}</span></div></div>`).join('');
}

// ---------- widoki ----------
// Kapsułka posiłków: 5 segmentów (od dołu śniadanie), zjedzone wypełnione.
function mealGauge(d) {
  const flags = MEALS.map(([k]) => Boolean(d.meals[k] && d.meals[k].done)), n = flags.filter(Boolean).length;
  return iHtml`<div class="gauge-wrap"><div class="gauge seg" role="img" aria-label="Posiłki: zjedzone ${n} z ${MEALS.length}">` +
    '<div class="gin">' + MEALS.map(([k, nm], i) => `<i class="${flags[i] ? 'on' : ''}" title="${esc(tr(nm))}"></i>`).reverse().join('') + '</div></div>' +
    iHtml`<div class="gauge-text"><strong>${n} z ${MEALS.length}</strong><span class="muted">${MEALS.length - n ? tr('zostało ') + (MEALS.length - n) : 'wszystkie!'}</span></div></div>`;
}
function gauge(pct, tone, label, sub) {
  return `<div class="gauge-wrap"><div class="gauge ${tone}" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div class="gin"><i style="height:${pct ? Math.max(pct, 6) : 0}%"></i></div></div>` +
    `<div class="gauge-text"><strong>${pct}%</strong><span class="muted">${esc(sub)}</span></div></div>`;
}

function ring(done, total) {
  const r = 26, c = 2 * Math.PI * r, off = c * (1 - done / total);
  return iHtml`<svg class="ring" width="68" height="68" viewBox="0 0 68 68" role="img" aria-label="Zjedzone posiłki: ${done} z ${total}">` +
    `<circle cx="34" cy="34" r="${r}" fill="none" stroke="var(--track)" stroke-width="8"/>` +
    `<circle cx="34" cy="34" r="${r}" fill="none" stroke="var(--blue)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 34 34)"/>` +
    `<text x="34" y="39" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">${done}/${total}</text></svg>`;
}

let addOpen = null;
let editOpen = null;
function itemPill(name) {
  if (typeof ku === 'undefined' || !ku.idx) return '';
  const matches = ku.idx.filter((x) => norm(tr(x.it)) === norm(name) && tr(x.it) !== x.it);
  const m = matches.length > 1
    ? { ...matches[0], st: matches.some((x) => x.st === 'no') ? 'no' : 'lim', amb: true }
    : ZdsRecipes.matchRule(ku.idx, matches[0]?.it || name);
  if (!m) return iFragment('<span class="pill tiny unk">nie ma na liście</span>');
  if (m.amb) return iHtml`<span class="pill lim tiny" title="Na liście są różne rodzaje: ${esc(tr(m.it))}">${isKid() ? tr('Zapytaj rodzica') : tr('Zależy od rodzaju')}</span>`;
  return `<span class="pill ${m.st} tiny"><span aria-hidden="true">${MARK[m.st]}</span>${tr((isKid() ? LABEL_KID : LABEL)[m.st])}</span>`;
}
const QUICK_ACT = [['Ćwiczenia w domu', 20], ['Judo', 60], ['W-F w szkole', 45], ['Spacer', 30], ['Rower', 45], ['Bieganie', 30], ['Pływanie', 45], ['Piłka nożna', 60], ['Koszykówka', 60]];
// Spalone kcal (szacunkowo): MET × waga (kg) × czas (h). Wartości MET z tabel wysiłku, dla dzieci orientacyjne.
const MET = [[/spacer|chodz/, 3.5], [/rower/, 6], [/pływ|basen/, 6], [/piłk|nożn|kosz|siatk|ręczn/, 7], [/bieg|jogging/, 8], [/siłown|ćwicz|trening/, 5],
  [/taniec|tańcz/, 5], [/hulajn|rolk|wrotk/, 5], [/w-f|wf|wychowanie/, 5], [/narty|snowboard/, 6], [/łyżw/, 6], [/sztuki walki|karate|judo|taekwondo/, 7], [/joga|rozciąg/, 2.5], [/tenis/, 7]];
const metOf = (name) => { const n = String(name).toLowerCase(); const f = MET.find(([r]) => r.test(n)); return f ? f[1] : 4; };
const weightOf = (p) => Number(p.kg) || (p.role === 'dziecko' ? 40 : 75);
const burned = (x, p) => Math.round(metOf(x.name) * weightOf(p) * (x.min / 60));
function activityCard(d) {
  const p = cur(), kid = isKid();
  const list = d.activities || [], tot = list.reduce((a, x) => a + x.min, 0), kc = list.reduce((a, x) => a + burned(x, p), 0);
  return iHtml`<div class="card sport"><div class="row sb"><h2>Aktywność</h2><span class="muted">${tot ? tot + ' min' + (allowEnergy() ? ` · ${kid ? 'spalone' : 'ok.'} ${kc} kcal` : '') : tr('jeszcze nic')}</span></div>` +
    '<div class="actgrid">' + QUICK_ACT.map(([n, m], i) => `<button type="button" class="acttile${i < 3 ? ' main' : ''}" data-action="act-pick" data-name="${esc(n)}" data-min="${m}">` +
      iHtml`<strong>${esc(tr(n))}</strong><span>${m} min</span>${allowEnergy() ? iHtml`<span>${kid ? '🔥 ' : tr('ok. ')}${burned({ name: n, min: m }, p)} kcal</span>` : ''}</button>`).join('') + '</div>' +
    iFragment('<form data-act="1"><label class="sr" for="an">Aktywność</label><input type="text" id="an" placeholder="Aktywność" required autocomplete="off">') +
    iFragment('<label class="sr" for="am">Minuty</label><input type="number" id="am" value="30" min="1" max="1440" inputmode="numeric" required><button type="submit" class="small">Dodaj</button></form>') +
    `<p class="muted small" id="aest">${actEst('', 30)}</p>` +
    (list.length ? '<ul class="drinklist">' + list.map((x, i) => iHtml`<li><span>${esc(x.name)} <span class="muted">${x.min} min${allowEnergy() ? iHtml` · ${kid ? '🔥 ' : tr('ok. ')}${burned(x, p)} kcal` : ''}</span></span>` +
      iHtml`<button type="button" class="small ghost" data-action="act-del" data-i="${i}" aria-label="Usuń ${esc(x.name)}">✕</button></li>`).join('') + '</ul>' : '') + '</div>';
}
function actEst(n0, m0) {
  const n = n0 !== undefined ? n0 : ($('#an') || {}).value || '', m = m0 !== undefined ? m0 : Number(($('#am') || {}).value) || 30, p = cur();
  if (!allowEnergy()) return '';
  const x = { name: n, min: m };
  if (isKid()) return iHtml`${n ? esc(n) : tr('Ruch')} przez ${m} min to ok. <strong>${burned(x, p)} kcal</strong> spalonych. Brawo za każdy ruch! 💪`;
  return iHtml`${n ? esc(n) : tr('Aktywność')} przez ${m} min spala ok. <strong>${burned(x, p)} kcal</strong> (waga ${weightOf(p)} kg${p.kg ? '' : tr(', przyjęta, wpisz w Profilach')}).`;
}

// Pasek do następnego posiłku: liczy czas od poprzedniego posiłku do następnego niezjedzonego.
const mins = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
function nextMealInfo(d, now = new Date()) {
  const t = now.getHours() * 60 + now.getMinutes();
  const list = MEALS.map(([k, n, hm]) => ({ k, n, at: mins(hm), done: Boolean(d.meals[k] && d.meals[k].done) }));
  const DUE = 30; // przez pół godziny po porze posiłku: „czas na …”
  let idx = list.findIndex((m) => !m.done && t < m.at + DUE);
  if (idx < 0) return { end: true, all: list.every((m) => m.done), next: list[0], left: 24 * 60 - t + list[0].at, pct: 0 };
  const next = list[idx];
  const prevAt = idx > 0 ? list[idx - 1].at : list[list.length - 1].at - 24 * 60;
  const span = Math.max(1, next.at - prevAt);
  const left = next.at - t;
  const pct = Math.max(0, Math.min(100, ((t - prevAt) / span) * 100));
  return { next, left, pct, due: left <= 0 };
}
const fmtLeft = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h ${r} min` : `${r} min`; };
// Dźwięk pory posiłku: pik, pyk albo cisza. Gra raz, gdy przychodzi pora (aplikacja musi być otwarta).
let actx = null;
function audio() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
  return actx;
}
document.addEventListener('pointerdown', () => audio(), { once: true });
function playChime(kind) {
  const c = audio(); if (!c || kind === 'off') return;
  const tone = (f1, f2, at, dur, vol) => {
    const o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + at;
    o.type = 'sine'; o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  };
  if (kind === 'pyk') { tone(520, 180, 0, 0.09, 0.5); tone(520, 180, 0.22, 0.09, 0.45); }
  else { tone(1046, 1046, 0, 0.12, 0.25); tone(1568, 1568, 0.16, 0.16, 0.25); }
}
const SOUNDS = { pik: 'pik', pyk: 'pyk', off: 'wyciszone' };
function soundBtn() {
  const s = state.sound || 'pik';
  return iHtml`<button type="button" class="sndbtn ${s}" data-action="sound" aria-label="Dźwięk pory posiłku: ${SOUNDS[s]}. Dotknij, aby zmienić."><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>` +
    (s === 'off' ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>') + `</svg><span>${SOUNDS[s]}</span></button>`;
}
function checkChime() {
  const d = day(dayKey()), x = nextMealInfo(d);
  if (x.end || !x.due) return;
  const k = dayKey() + '|' + x.next.k;
  if (state.chimed === k) return;
  state.chimed = k; save(true);
  playChime(state.sound || 'pik');
}

function nextMealCard(d) {
  const x = nextMealInfo(d);
  const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  if (x.end) {
    return `<div class="nextmeal end" role="status"><div class="nm-top"><span class="nm-title">${x.all ? tr('Na dziś wszystko zjedzone 🎉') : tr('Posiłki na dziś za nami')}</span>` +
      iHtml`<span class="nm-time">jutro ${esc(tr(x.next.n).toLowerCase())} ${hm(x.next.at)}</span></div><div class="nm-row"><div class="nm-bar"><i style="width:100%"></i></div>${soundBtn()}</div></div>`;
  }
  // kolor: zielony daleko, pomarańczowy blisko, fioletowy gdy pora posiłku
  const hue = x.due ? 270 : Math.round(140 - (x.pct / 100) * 110);
  const title = x.due ? iMessage`Czas na: ${tr(x.next.n).toLowerCase()}!` : iMessage`Do posiłku: ${tr(x.next.n).toLowerCase()}`;
  const time = x.due ? `${tr('od')} ${hm(x.next.at)}` : `${fmtLeft(x.left)} · ${hm(x.next.at)}`;
  return `<div class="nextmeal${x.due ? ' due' : ''}" role="status" style="--nm:${hue}"><div class="nm-top"><span class="nm-title">${esc(title)}</span>` +
    iHtml`<span class="nm-time">${esc(time)}</span></div><div class="nm-row"><div class="nm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(x.pct)}" aria-label="Czas do następnego posiłku">` +
    `<i style="width:${x.due ? 100 : x.pct.toFixed(1)}%"></i></div>${soundBtn()}</div></div>`;
}

// Zdjęcie zjedzonego dania: zmniejszone do 360 px (JPEG), zapisane w dniu, więc synchronizuje się z rodziną.
// Starsze dane miały jedno zdjęcie w m.photo, teraz lista m.photos.
const photosOf = (m) => (Array.isArray(m.photos) ? m.photos : m.photo && m.photo.src ? [m.photo] : []).slice();
function takePhoto(key) {
  const date = journalKey(), profile = cur().id;
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
  inp.style.display = 'none'; document.body.appendChild(inp);
  inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0]; inp.remove();
    if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const max = 360, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const dd = day(date, profile), m = meal(dd, key), wasDone = m.done;
      const ph = photosOf(m); ph.push({ src: c.toDataURL('image/jpeg', 0.6), at: Date.now() }); m.photos = ph; delete m.photo;
      m.done = true; dd.u = Date.now();
      if (!save()) { ph.pop(); m.done = wasDone; save(true); alert(tr('Brak miejsca w pamięci telefonu na zdjęcie. Usuń starsze zdjęcia.')); }
      render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); alert(tr('Nie udało się wczytać zdjęcia.')); };
    img.src = url;
  }, { once: true });
  inp.click();
}
function viewPhoto(src) {
  const o = document.createElement('div'); o.className = 'photoview'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', tr('Zdjęcie dania'));
  o.innerHTML = iHtml`<img src="${src}" alt="Zdjęcie dania"><button type="button" class="small">Zamknij</button>`;
  o.addEventListener('click', () => o.remove()); document.body.appendChild(o); o.querySelector('button').focus();
}

const gearBtn = (cls = '') => iHtml`<button type="button" class="gearbtn ${cls}" data-action="open-settings" aria-label="Ustawienia i profile"${tab === 'profile' ? ' aria-pressed="true"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.3"/></svg></button>`;
// Formularz dodawania / proponowania / poprawiania: nazwa, kcal (jeśli ktoś wie), Dodaj i ✕ do wyjścia bez zapisywania.
function dishForm(attrs, key, label, ph, val, kcal, btn) {
  return `<form ${attrs} class="dishform"><label class="sr" for="${val.id}">${esc(tr(label))}</label>` +
    `<input type="text" id="${val.id}" placeholder="${esc(tr(ph))}" value="${esc(val.v || '')}" required autocomplete="off">` +
    iHtml`<label class="sr" for="${kcal.id}">Kalorie, jeśli wiesz</label><span class="kcalbox"><input type="number" id="${kcal.id}" value="${esc(kcal.v || '')}" placeholder="kcal?" min="0" max="5000" inputmode="numeric"><i>kcal</i></span>` +
    `<button type="submit" class="small">${esc(tr(btn))}</button>` +
    iHtml`<button type="button" class="small ghost xbtn" data-action="form-cancel" aria-label="Zamknij bez zapisywania">✕</button></form>`;
}

function syncBtn() {
  const ready = typeof ZdsSync !== 'undefined' && ZdsSync.enabled() && su.session && state.fam;
  const st = su.busy ? 'spin' : !ready ? 'off' : su.err ? 'bad' : su.last ? 'ok' : '';
  return iHtml`<button type="button" class="syncbtn ${st}" data-action="hero-sync" aria-label="Odśwież i synchronizuj">` +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3.5v4h-4M5.5 20.5v-4h4"/></svg><i></i></button>';
}
async function heroSync(btn) {
  if (VITAUP) return vitaupAction('vitaup-refresh');
  if (btn) btn.classList.add('spin');
  try { if (credGet()) await ensureSession(!su.session); } catch (e) { /* spróbujemy niżej */ }
  const ready = typeof ZdsSync !== 'undefined' && ZdsSync.enabled() && su.session && state.fam;
  if (btn) btn.classList.add('spin');
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
  if (!ready) {
    setTimeout(() => {
      if (btn) btn.classList.remove('spin');
      su.msg = tr('Żeby synchronizować, zaloguj się i połącz z rodziną tutaj.'); su.err = false;
      if (!isKid()) { tab = 'profile'; window.scrollTo(0, 0); }
      render();
    }, 500);
    return;
  }
  const t0 = Date.now();
  await runSync(true);
  if (!su.err) su.last = Date.now();
  else su.last = Date.now();
  setTimeout(render, Math.max(0, 600 - (Date.now() - t0)));
}

function viewToday() {
  const p = cur(), d = day(), kid = isKid();
  const done = MEALS.filter(([k]) => d.meals[k] && d.meals[k].done).length;
  const pct = Math.min(100, Math.round((d.water / WATER_GOAL) * 100));
  const historical = journalKey() !== dayKey();
  const now = new Date(journalKey() + 'T12:00:00');
  let html = iHtml`<div class="hero"><button type="button" class="hero-plate" data-action="cal-peek" aria-label="Kalendarz miesiąca: postępy i monetki"><span class="hero-day">${now.getDate()}</span>` +
    `<span class="hero-month">${now.toLocaleDateString(appLocale(), { month: 'long' })}</span></button>` +
    `<div><h1>${previewing() ? iHtml`<span class="hi">Podgląd profilu:</span> ${esc(p.nick || p.name)}` : iHtml`<span class="hi">Cześć,</span> ${esc(p.nick || p.name)}!`}</h1><div class="hero-sub">${now.toLocaleDateString(appLocale(), { weekday: 'long' })}</div>` +
    (su.last ? `<div class="hero-sync">${su.err ? tr('Nie udało się zsynchronizować') : tr('Zsynchronizowano ') + new Date(su.last).toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' })}</div>` : '') + '</div>' +
    `<div class="hero-acts">${typeof chatPill === 'function' ? chatPill() : ''}${syncBtn()}</div>` + gearBtn('corner') + '</div>';

  const waterW = iHtml`<div class="card widget"><h2>Woda</h2>${gauge(pct, 'water', tr('Woda'), iMessage`${d.water * GLASS_ML / 1000} z 2 l`)}` +
    iHtml`<div class="row"><button type="button" class="small" data-action="water" data-d="1" aria-label="Dodaj szklankę">+ 250 ml</button>` +
    iHtml`<button type="button" class="small ghost" data-action="water" data-d="-1" aria-label="Odejmij szklankę">−</button></div></div>`;
  let side;
  if (allowEnergy() && !kid && p.kcal > 0) {
    const e = eatenKcal(d), kp = Math.min(100, Math.round((e / p.kcal) * 100));
    side = iHtml`<div class="card widget"><h2>Kalorie</h2>${gauge(kp, 'rose', tr('Kalorie'), iMessage`${e} z ${p.kcal} kcal`)}<span class="muted">Zostało ${Math.max(0, p.kcal - e)} kcal</span></div>`;
  } else {
    side = iHtml`<div class="card widget"><h2>Posiłki</h2>${mealGauge(d)}<span class="muted">${kid ? tr('Dobra robota!') : tr('Zjedzone dziś')}</span></div>`;
  }
  if (historical) {
    const readOnly = VITAUP && !window.VitaUpLocal;
    const label = readOnly ? tr('Dziennik') : tr('Uzupełniasz');
    const hint = readOnly ? tr('Dziennik tylko do odczytu.') : tr('Wpisy zapiszą się w wybranym dniu.');
    html += iHtml`<div class="card journal-past"><h2>${esc(label)} · ${esc(now.toLocaleDateString(appLocale(), {day:'numeric', month:'long', year:'numeric'}))}</h2><p class="muted">${esc(hint)}</p><button type="button" class="small" data-action="journal-today">Wróć do dzisiaj</button></div>`;
  }
  html += historical ? `<div class="widgets">${waterW}${side}</div>` : nextMealCard(d) + `<div class="widgets coins">${waterW}${typeof coinColumn === 'function' ? coinColumn(d) : ''}${side}</div>` + (typeof todayCoinCard === 'function' ? todayCoinCard() : '');

  if (!historical && (!VITAUP || p.role === 'dziecko') && new Date().getHours() >= FRUIT_DEADLINE_HOUR) {
    html += iFragment('<div class="note warn">Owoce jemy tylko do 16:00 i nie na ostatni posiłek.</div>');
  }

  html += iFragment('<div class="card"><h2>Posiłki</h2>');
  for (const [key, name, time] of MEALS) {
    const m = meal(d, key);
    html += `<div class="meal m-${key}"><div class="row sb"><div class="mealname"><strong>${esc(tr(name))}</strong> <span>${time}</span></div>` +
      '<span class="row">' +
      `<span class="eatpill${m.done ? ' on' : ''}"><button type="button" class="eat" data-action="done" data-meal="${key}" aria-pressed="${m.done}">${m.done ? tr('✓ Zjedzone') : tr('Zjedzone')}</button>` +
      iHtml`<button type="button" class="cam" data-action="photo" data-meal="${key}" aria-label="Dodaj zdjęcie: ${esc(tr(name))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg>${photosOf(m).length ? `<b>${photosOf(m).length}</b>` : ''}</button></span></span></div>`;
    const planned = state.plan[journalKey() + '|' + key] || [];
    if (planned.length) {
      const pm = typeof byIdMap === 'function' ? byIdMap() : {};
      html += '<ul>' + planned.map((e, i) => {
        const r = e.rid ? pm[e.rid] : null; if (e.rid && !r) return '';
        const nm = r ? recipeText(r, r.name) : e.name, kc = r ? r.kcal : Number(e.kcal) || 0;
        return iHtml`<li class="planitem"><span class="pname">${esc(nm)}<span class="by">z planu${allowEnergy() && !kid && kc ? iMessage` · ${kc} kcal/porcja` : ''}</span></span><span class="li-end">${r && typeof pillSt === 'function' ? pillSt(ZdsRecipes.checkRecipe(ku.idx, r).st) : itemPill(nm)}` +
          (kid ? '' : iHtml`<button type="button" class="small ghost" data-action="k-plan-rm" data-day="${journalKey()}" data-meal="${key}" data-i="${i}" aria-label="Usuń z planu ${esc(nm)}">✕</button>`) + '</span></li>';
      }).join('') + '</ul>';
    }
    if (m.items.length) {
      html += '<ul>' + m.items.map((it, i) => {
        if (it.prop) {
          const mine = (it.from === 'dziecko') === kid;
          const who = it.from === 'dziecko' ? (state.profiles.find((p) => p.role === 'dziecko') || { name: 'dziecko' }).name : 'rodzic';
          const rej = it.rej;
          const state_ = rej ? 'odrzucona' : mine ? tr('czeka na odpowiedź') : tr('potwierdź albo odrzuć');
          return `<li class="propitem${rej ? ' rej' : ''}"><span class="propname"><span class="pn">${esc(it.name)}</span>${allowEnergy() && it.kcal ? iHtml` <span class="pk">· ${esc(it.kcal)} kcal</span>` : ''}` +
            iHtml`<span class="by">proponuje: ${esc(who)} · ${state_}</span></span><span class="li-end">${rej ? '' : itemPill(it.name)}` +
            (rej
              ? iHtml`<span class="badge no" aria-label="Odrzucona">✕</span><button type="button" class="small nobtn" data-action="prop-rm" data-meal="${key}" data-i="${i}" aria-label="Usuń z listy ${esc(it.name)}">Usuń</button>`
              : iHtml`<button type="button" class="small okbtn" data-action="prop-ok" data-meal="${key}" data-i="${i}" aria-label="Potwierdź ${esc(it.name)}"${mine ? ' disabled title="Potwierdza druga osoba"' : ''}>✓</button>` +
                `<button type="button" class="small nobtn" data-action="${mine ? 'prop-rm' : 'prop-no'}" data-meal="${key}" data-i="${i}" aria-label="${mine ? tr('Wycofaj') : tr('Odrzuć')} ${esc(it.name)}">✕</button>`) +
            '</span></li>';
        }
        const cls = it.kid ? 'kiditem' : it.by === 'rodzic' ? 'paritem' : '';
        if (editOpen === key + '|' + i) {
          return `<li class="${cls} editing">` + dishForm(`data-edit="${key}" data-i="${i}"`, key, tr('Popraw nazwę'), tr('Nazwa dania'), { id: 'e-' + key, v: it.name }, { id: 'ek-' + key, v: it.kcal || '' }, tr('Zapisz')) + '</li>';
        }
        const label = esc(it.name) + (!allowEnergy() ? '' : it.kcal ? iHtml` <span class="muted">· ${esc(it.kcal)} kcal</span>` : kid ? '' : iHtml` <span class="muted">· ≈${estKcal(it.name)} kcal</span>`) +
          (it.by === 'rodzic' ? iFragment(' <span class="by">od rodzica</span>') : '');
        const item = VITAUP ? `<span class="itemname">${label}</span>` :
          iHtml`<button type="button" class="itemname" data-action="edit-item" data-meal="${key}" data-i="${i}" aria-label="Popraw ${esc(it.name)}">${label}</button>`;
        return `<li class="${cls}">${item}<span class="li-end">${it.acc ? iFragment('<span class="badge ok" title="Propozycja zaakceptowana" aria-label="Zaakceptowana">✓</span>') : ''}${itemPill(it.name)}` +
          iHtml`<button type="button" class="small ghost" data-action="del" data-meal="${key}" data-i="${i}" aria-label="Usuń ${esc(it.name)}">✕</button></span></li>`;
      }).join('') + '</ul>';
    }
    const phs = photosOf(m);
    if (phs.length) {
      html += '<div class="mphotos">' + phs.map((p, pi) => iHtml`<span class="phw"><button type="button" class="ph" data-action="photo-view" data-meal="${key}" data-i="${pi}" aria-label="Powiększ zdjęcie ${pi + 1}: ${esc(tr(name))}">` +
        iHtml`<img src="${p.src}" alt="Zdjęcie ${pi + 1}: ${esc(tr(name))}"></button><button type="button" class="phdel" data-action="photo-del" data-meal="${key}" data-i="${pi}" aria-label="Usuń zdjęcie ${pi + 1}">✕</button>` +
        `<span class="pht">${p.at ? new Date(p.at).toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' }) : ''}</span></span>`).join('') +
        iHtml`<button type="button" class="phadd" data-action="photo" data-meal="${key}" aria-label="Dodaj kolejne zdjęcie">+</button></div>`;
    }
    html += iHtml`<div class="addrow"><button type="button" class="addbtn" data-action="kid-add" data-meal="${key}" aria-expanded="${addOpen === key}" aria-label="${kid ? tr('Dopisz, co zjadłeś na') : tr('Dodaj danie do')} ${esc(tr(name))}"><span class="ic">+</span>Dodaj</button>` +
      (!historical && ['sniadanie', 'obiad', 'kolacja'].includes(key) ?       iHtml`<button type="button" class="addbtn prop" data-action="prop-add" data-meal="${key}" aria-expanded="${addOpen === 'p:' + key}" aria-label="Zaproponuj danie na ${esc(tr(name))}"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg></span>Zaproponuj</button>` : '') + '</div>';
    if (addOpen === 'p:' + key) html += dishForm(`data-meal="${key}" data-prop="1"`, key, tr('Propozycja dania'), tr('Zaproponuj danie'), { id: 'n-' + key }, { id: 'k-' + key }, tr('Zaproponuj')).replace('class="dishform"', 'class="dishform propform"');
    if (addOpen === key) html += dishForm(`data-meal="${key}"`, key, kid ? tr('Co zjadłeś?') : tr('Danie'), kid ? tr('np. marchewka') : tr('Danie'), { id: 'n-' + key }, { id: 'k-' + key }, tr('Dodaj'));
    html += '</div>';
  }
  html += '</div>' + activityCard(d);
  if (typeof drinksCard === 'function') html += drinksCard();
  return html;
}

const chk = { q: '', cat: '' };
const UZU = {};
function uzuNote(cols) {
  const shown = Object.keys(UZU).filter((it) => cols.ok.includes(it) || cols.lim.includes(it) || cols.no.includes(it));
  if (!shown.length) return '';
  return iFragment('<div class="note small"><strong>* Dopisane w aplikacji</strong>, nie ma ich w zaleceniach dietetyka:<ul class="uzu">') +
    shown.map((it) => `<li><strong>${esc(cap(tr(it)))}</strong>: ${esc(tr(UZU[it]))}</li>`).join('') + '</ul></div>';
}
function colsHtml() {
  const kid = isKid(), nq = norm(chk.q.trim());
  const cols = { ok: [], lim: [], no: [] };
  for (const c of rules.kategorie) {
    if (chk.cat && c.nazwa !== chk.cat) continue;
    for (const [st, key] of KEYS) for (const it of c[key]) if (!nq || foodMatches(nq, it)) cols[st].push(it);
  }
  const top = state.chkTop || [];
  const rank = (it) => { const i = top.indexOf(it); return i < 0 ? 1e9 : i; };
  for (const k of Object.keys(cols)) cols[k] = cols[k].map((it, i) => [it, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
  const L = kid ? { ok: tr('Można'), lim: tr('Czasem i mało'), no: tr('Nie teraz') } : { ok: tr('Można'), lim: tr('Z ograniczeniami'), no: tr('Nie można') };
  return '<div class="cols3">' + ['ok', 'lim', 'no'].map((st) =>
    `<section class="col ${st}" aria-label="${tr(L[st])}"><h2><span aria-hidden="true">${MARK[st]}</span> ${tr(L[st])} <span class="muted">${cols[st].length}</span></h2>` +
    `<div class="pills">${cols[st].map((it) => `<button type="button" class="pill ${st} tiny" data-action="chk-top" data-it="${esc(it)}" aria-pressed="${(state.chkTop || []).includes(it)}"${UZU[it] ? ` title="${esc(tr(UZU[it]))}"` : ''}>${esc(cap(tr(it)))}${UZU[it] ? ' *' : ''}</button>`).join('') || '<span class="muted">–</span>'}</div></section>`).join('') + '</div>' + uzuNote(cols);
}
function viewCheck() {
  const heading = VITAUP && !isKid() ? 'Produkty w diecie dziecka' : 'Czy mogę to zjeść?';
  return `<h1>${esc(tr(heading))}</h1><div class="grid">` +
    iHtml`<div class="field"><label for="q" class="muted">Szukaj produktu</label><input type="text" id="q" value="${esc(chk.q)}" placeholder="np. kefir, płatki" autocomplete="off"></div>` +
    iFragment('<div class="field"><label for="ccat" class="muted">Kategoria</label><select id="ccat"><option value="">Wszystkie</option>') +
    rules.kategorie.map((c) => `<option value="${esc(c.nazwa)}"${c.nazwa === chk.cat ? ' selected' : ''}>${esc(tr(c.nazwa))}</option>`).join('') + '</select></div></div>' +
    `<div id="cols">${colsHtml()}</div>`;
}
let mtMsg = '', mtErr = false;
function mealTimesCard() {
  applyMealTimes();
  const gaps = MEALS.slice(1).map((m, i) => mins(m[2]) - mins(MEALS[i][2]));
  return iFragment('<div class="card mtimes"><h2>Godziny posiłków</h2><p class="muted small">Wspólne dla rodziny: pasek „do następnego posiłku”, dźwięk pory posiłku i plan dnia. Zalecenie dietetyka: 5 posiłków co 3,5–4 h, owoce do 16:00.</p>') +
    (mtMsg ? `<p class="note small${mtErr ? ' warn' : ''}" role="status">${esc(mtMsg)}</p>` : '') +
    '<div class="mt-grid">' + MEALS.map(([k, n, hm], i) => `<label for="mt-${k}">${esc(tr(n))}</label><input type="time" lang="${ZdsI18n.lang()}" id="mt-${k}" value="${hm.padStart(5, '0')}" step="300">` +
      (i ? iHtml`<span class="muted small">${fmtGap(gaps[i - 1])} po poprzednim</span>` : '<span></span>')).join('') + '</div>' +
    iFragment('<button type="button" class="ghost small" data-action="mt-reset">Przywróć domyślne (7:00, 10:00, 13:00, 16:00, 19:00)</button></div>');
}
const fmtGap = (m) => (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
function mealTimeChange(inp) {
  const vals = Object.fromEntries(MEALS.map(([k]) => { const el = document.getElementById('mt-' + k); return [k, el && el.value ? el.value.replace(/^0(\d):/, '$1:') : MEAL_DEF[k]]; }));
  const ord = MEALS.map(([k]) => mins(vals[k]));
  const bad = ord.findIndex((v, i) => i && v <= ord[i - 1]);
  if (bad > 0) { mtMsg = iMessage`${MEALS[bad][1]} musi być później niż ${MEALS[bad - 1][1].replace(/^Ś/, "ś").replace(/^O/, "o").replace(/^P/, "p").replace(/^K/, "k")}. Nie zapisano.`; mtErr = true; return render(); }
  state.mealTimes = vals; mtMsg = tr('Zapisano godziny posiłków.'); mtErr = false;
  save(); render();
  const el = document.getElementById(inp.id); if (el) el.focus();
}
function parentPanels() {
  if (!parent) return '';
  const k = kidOf(), me = meProfile(), onKid = k && state.current === k.id;
  return '<div class="ppanels">' +
    (k ? iFragment('<div class="seg" role="group" aria-label="Czyj panel">') +
      iHtml`<button type="button" class="${onKid ? 'on kidp' : ''}" data-action="pick-profile" data-id="${k.id}" aria-pressed="${onKid}">👁 Panel: ${esc(k.nick || k.name)}</button>` +
      iHtml`<button type="button" class="${state.current === me.id ? 'on mep' : ''}" data-action="pick-profile" data-id="${me.id}" aria-pressed="${state.current === me.id}">Mój panel</button></div>` : '') +
    iFragment('<div class="seg tabsseg" role="tablist" aria-label="Sekcje panelu rodzica">') +
    iHtml`<button type="button" role="tab" class="${setTab === 'ust' ? 'on' : ''}" aria-selected="${setTab === 'ust'}" data-action="set-tab" data-t="ust">Ustawienia</button>` +
    iHtml`<button type="button" role="tab" class="${setTab === 'lekarz' ? 'on' : ''}" aria-selected="${setTab === 'lekarz'}" data-action="set-tab" data-t="lekarz" aria-label="Info od lekarza – dieta">🩺 Info od lekarza</button>` +
    iHtml`<button type="button" role="tab" class="${setTab === 'pomiary' ? 'on' : ''}" aria-selected="${setTab === 'pomiary'}" data-action="set-tab" data-t="pomiary">📏 Pomiary</button></div></div>`;
}
function viewProfiles() {
  if (VITAUP) return vitaupSettings();
  if (DEMO) return demoSettings();
  const kd = state.profiles.find((p) => p.id === state.kidDevice);
  let html = iFragment('<h1>Ustawienia i profile</h1>') +
    (canParent() ? `<button type="button" class="parentsw${parent ? ' on' : ''}" data-action="parent-toggle" role="switch" aria-checked="${parent}">` +
    iHtml`<span class="ps-txt"><strong>Tryb rodzica</strong><span>${parent ? tr('Włączony. Zostaje włączony, dopóki go nie wyłączysz.') : tr('Wyłączony: widok dziecka. Włączenie wymaga PIN-u.')}</span></span>` +
    '<span class="ps-track" aria-hidden="true"><span class="ps-knob"></span></span></button>' : '') + parentPanels();
  if (parent && setTab === 'pomiary') return html + viewMeasurements();
  if (parent && setTab === 'lekarz' && typeof viewDoctor === 'function') return html + viewDoctor();
  html += iFragment('<div class="card"><h2>Kto korzysta</h2>') + (isKid()
    ? iHtml`<p class="muted">Profil: <strong>${esc(cur().name)}</strong>. Zmiana profilu tylko w trybie rodzica.</p>`
    : (previewing()
      ? iHtml`<p class="whois pv"><b aria-hidden="true">👁</b><span><strong>Podgląd: ${esc(cur().name)}</strong>Widzisz ustawienia i dane tego profilu, nie swoje.</span></p>`
      : iHtml`<p class="whois mine"><b aria-hidden="true">✓</b><span><strong>Korzystasz ze swoich ustawień</strong>Profil: ${esc(meProfile().name)}</span></p>`) +
      '<div class="chips">' + state.profiles.map((p) => `<button type="button" class="chip${p.id === meProfile().id ? ' mine' : ''}" data-action="pick-profile" data-id="${p.id}" aria-pressed="${p.id === state.current}">${esc(p.name)}${p.id === meProfile().id ? iFragment(' <small>(ja)</small>') : iFragment(' <small>podgląd</small>')}</button>`).join('') + '</div>' +
      iHtml`<div class="field mesel"><label for="me-sel">Mój profil na tym telefonie</label><select id="me-sel">${state.profiles.map((p) => `<option value="${p.id}"${p.id === meProfile().id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>`) + '</div>' +
    iFragment('<div class="card"><h2>Wygląd</h2><div class="chips">') + [['light', tr('Jasny')], ['green', tr('Zielony')], ['blue', tr('Błękitny')], ['ocean', tr('Morski (Pelagia)')], ['laur', tr('Leśny (Laur)')], ['warm', tr('Ciepły przygaszony')], ['gray', tr('Szary')], ['dark', tr('Ciemny')], ['system', tr('Jak w systemie')]].map(([v, n]) =>
      `<button type="button" class="chip" data-action="theme" data-v="${v}" aria-pressed="${(state.theme || 'system') === v}">${n}</button>`).join('') + '</div></div>' +
    '';
  if (isKid()) return html + iFragment('<div class="note warn">Reszta profili jest widoczna tylko w trybie rodzica.</div>') + (state.fam ? syncCard() : '');
  const kids = state.profiles.filter((p) => p.role === 'dziecko');
  if (kids.length) {
    html += iFragment('<div class="card"><h2>Telefon dziecka</h2>') +
      (kd ? iHtml`<p class="muted">Ten telefon jest ustawiony jako telefon: <strong>${esc(kd.name)}</strong>. Po wyłączeniu trybu rodzica widać tylko jego profil, bez statystyk, innych profili i synchronizacji.</p>` +
        iFragment('<button type="button" class="ghost" data-action="kid-device" data-id="">To nie jest telefon dziecka</button>')
        : iFragment('<p class="muted">Na telefonie syna włącz to raz. Wtedy bez PIN-u nie da się przełączyć na profil rodzica.</p><div class="chips">') +
          kids.map((p) => iHtml`<button type="button" class="chip" data-action="kid-device" data-id="${p.id}">To telefon: ${esc(p.name)}</button>`).join('') + '</div>') + '</div>';
  }
  if (!canParent()) return html + syncCard();
  if (typeof rewardCard === 'function') html += rewardCard();
  html += mealTimesCard();
  if (typeof statsCard === 'function') html += statsCard();
  for (const p of state.profiles) {
    html += `<div class="card" data-pid="${p.id}"><div class="grid">` +
      iHtml`<div class="field"><label for="pn-${p.id}">Imię</label><input type="text" id="pn-${p.id}" data-field="name" value="${esc(p.name)}"></div>` +
      iHtml`<div class="field"><label for="pz-${p.id}">Powitanie (zdrobnienie)</label><input type="text" id="pz-${p.id}" data-field="nick" value="${esc(p.nick || '')}" placeholder="np. Franek"></div>` +
      iHtml`<div class="field"><label for="pr-${p.id}">Rola</label><select id="pr-${p.id}" data-field="role">` +
      ['dziecko', 'dorosły', 'rodzic'].map((r) => `<option${r === p.role ? ' selected' : ''}>${r}</option>`).join('') + '</select></div>' +
      iHtml`<div class="field"><label for="pk-${p.id}">Cel kcal (0 = brak)</label><input type="number" id="pk-${p.id}" data-field="kcal" min="0" value="${p.kcal}"></div>` +
      (parent ? iHtml`<div class="field"><label for="pw-${p.id}">Waga (kg), do spalonych kcal</label><input type="number" id="pw-${p.id}" data-field="kg" min="0" max="300" step="0.5" inputmode="decimal" value="${esc(p.kg || '')}" placeholder="np. ${p.role === 'dziecko' ? 40 : 75}"></div>` : '') +
      iHtml`<div class="field"><span>&nbsp;</span><button type="button" class="ghost" data-action="rm-profile" data-id="${p.id}">Usuń profil</button></div></div></div>`;
  }
  html += iFragment('<button type="button" data-action="add-profile">Dodaj profil</button>') + syncCard() + (!isKid() && typeof backupCard === 'function' ? backupCard() : '');
  return html;
}

// Motyw: jasny, ciemny albo jak w systemie.
const darkMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  const t = state.theme || 'system';
  const v = t === 'system' ? (darkMq && darkMq.matches ? 'dark' : 'light') : t;
  document.documentElement.dataset.theme = v;
  document.documentElement.dataset.tone = v === 'dark' || v === 'ocean' ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = { dark: '#27434E', warm: '#CFC5B8', gray: '#D4D4D6', green: '#E3ECE3', blue: '#E2EAF3', ocean: '#0F3A55', laur: '#E9E5D8', light: '#F7FBFA' }[v] || '#F7FBFA';
}
if (darkMq && darkMq.addEventListener) darkMq.addEventListener('change', () => applyTheme());

function render() {
  applyTheme();
  const labels = { dzis: 'Dziś', plan: 'Plan', przepisy: 'Przepisy', sprawdz: 'Sprawdź' };
  const nav = document.querySelector('.tabs');
  if (nav) {
    nav.setAttribute('aria-label', tr('Nawigacja'));
    for (const button of nav.querySelectorAll('[data-tab]')) button.querySelector('span').textContent = tr(labels[button.dataset.tab]);
  }
  const gate = VITAUP ? !vitaup.connected : DEMO && (!demo.ready || !demo.session?.family || !demo.base);
  document.body.classList.toggle('demo-shell', DEMO || VITAUP);
  document.body.classList.toggle('vitaup-shell', VITAUP);
  document.body.classList.toggle('demo-gate', gate);
  if (gate) {
    document.body.classList.remove('kid', 'previewing');
    $("#view").innerHTML = VITAUP ? vitaupWelcome() : demoWelcome();
    return;
  }
  applyMealTimes();
  if (isKid() && tab === 'plan') tab = 'dzis';
  { const rt = document.querySelector('.tabs [data-tab=plan]'); if (rt) rt.hidden = isKid(); }
  { // dziecko: „Dania dla mnie” (przepisy tylko do oglądania); kropka przy nowej odpowiedzi albo nowej prośbie
    const rt = document.querySelector('.tabs [data-tab=przepisy]');
    if (rt) {
      const sp = rt.querySelector('span'); if (sp) sp.textContent = isKid() ? tr('Dla mnie') : tr('Przepisy');
      const n = typeof wantsNew === 'function' ? (isKid() ? wantsUnseenKid() : wantsNew().length) : 0;
      rt.classList.toggle('dot', n > 0);
      rt.setAttribute('aria-label', (isKid() ? tr('Dania dla mnie') : tr('Przepisy')) + (n ? (isKid() ? tr(', nowa odpowiedź rodzica') : iMessage`, prośby o danie: ${n}`) : ''));
    }
  }
  document.body.classList.toggle('kid', isKid());
  const showPreview = previewing() && !(VITAUP && parent && tab === 'profile');
  document.body.classList.toggle('previewing', showPreview);
  document.querySelectorAll('.tabs button').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const views = { dzis: viewToday, sprawdz: viewCheck, przepisy: typeof viewRecipes === 'function' ? viewRecipes : viewToday, plan: typeof viewPlan === 'function' ? viewPlan : viewToday, profile: viewProfiles };
  const controls = VITAUP || tab === 'dzis' ? '' : DEMO && tab === 'profile'
    ? `<div class="demo-settings-tools">${gearBtn()}${languageSwitch()}</div>`
    : `<div class="topgear">${gearBtn()}</div>`;
  const view = $("#view");
  view.innerHTML = (VITAUP ? vitaupContext(tab) : '') + controls + (showPreview ? previewBar() : '') + (views[tab] || viewToday)();
  if (VITAUP) { vitaupLimit(view); window.VitaUpLocal?.decorate(view); if (!window.VitaUpLocal) vitaupJournalControls(view); }
}

// ---------- zdarzenia ----------
function toggleParent() {
  if (!canParent()) return;
  if (VITAUP) return vitaupToggleParent();
  if (DEMO) {
    if (DEMO && !demo.session?.family) return;
    setParent(!parent);
    if (parent) openKidPreview();
    else {
      state.current = state.meId;
      scanDraft = null; scanProposal = null; measureEdit = null;
    }
    setTab = 'ust'; render(); return;
  }
  if (parent) { setParent(false); lockKidDevice(); save(true); render(); return; }
  pinPad(!state.pin).then((ok) => { if (ok) { setParent(true); openKidPreview(); setTab = 'ust'; save(true); render(); } });
}
// Klawiatura numeryczna PIN-u: wyśrodkowane kropki, cyfry 0–9, kasowanie. Nowy PIN: 4 cyfry wpisane dwa razy.
function pinPad(setNew) {
  return new Promise((res) => {
    const prev = document.activeElement, len = setNew ? 4 : state.pin.length;
    let val = '', first = '', step = setNew ? 'new' : 'enter';
    const title = () => ({ new: tr('Ustaw PIN rodzica'), again: tr('Powtórz PIN'), enter: tr('PIN rodzica') })[step];
    const hint = () => ({ new: tr('4 cyfry. To zasłona widoku dziecka, nie zabezpieczenie danych.'), again: tr('Wpisz ten sam PIN jeszcze raz.'), enter: tr('Wpisz PIN, żeby włączyć tryb rodzica.') })[step];
    const w = document.createElement('div'); w.className = 'askbg pinbg';
    w.innerHTML = '<div class="pinpad" role="dialog" aria-modal="true" aria-labelledby="pin-t" aria-describedby="pin-d">' +
      iFragment('<button type="button" class="xbtn small ghost" data-k="x" aria-label="Anuluj">✕</button>') +
      '<h2 id="pin-t"></h2><p id="pin-d" class="muted small"></p><div class="pin-dots" aria-live="polite"></div>' +
      '<div class="pin-keys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'c', '0', 'b'].map((k) =>
        k === 'c' ? iFragment('<button type="button" class="ghost pk-fn" data-k="c" aria-label="Wyczyść">C</button>')
        : k === 'b' ? iFragment('<button type="button" class="ghost pk-fn" data-k="b" aria-label="Usuń cyfrę">⌫</button>')
        : `<button type="button" class="ghost" data-k="${k}">${k}</button>`).join('') + '</div></div>';
    const pad = w.querySelector('.pinpad');
    const draw = (err) => {
      w.querySelector('#pin-t').textContent = title();
      const d = w.querySelector('#pin-d'); d.textContent = err || hint(); d.classList.toggle('bad', Boolean(err));
      w.querySelector('.pin-dots').innerHTML = Array.from({ length: len }, (_, i) => `<i class="${i < val.length ? 'on' : ''}"></i>`).join('') +
        iHtml`<span class="sr">Wpisano ${val.length} z ${len} cyfr</span>`;
    };
    const done = (v) => { w.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); res(v); };
    const shake = (msg) => { pad.classList.remove('shake'); void pad.offsetWidth; pad.classList.add('shake'); val = ''; draw(msg); if (navigator.vibrate) navigator.vibrate(120); };
    const press = (k) => {
      if (k === 'x') return done(false);
      if (k === 'c') { val = ''; return draw(); }
      if (k === 'b') { val = val.slice(0, -1); return draw(); }
      if (val.length >= len) return;
      val += k; draw();
      if (val.length < len) return;
      setTimeout(() => {
        if (step === 'enter') { if (val === state.pin) done(true); else shake(tr('Zły PIN. Spróbuj jeszcze raz.')); }
        else if (step === 'new') { first = val; val = ''; step = 'again'; draw(); }
        else if (val === first) { state.pin = val; save(); done(true); }
        else { step = 'new'; first = ''; shake(tr('PIN-y się różnią. Ustaw PIN od nowa.')); }
      }, 150);
    };
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); press('b'); }
      else if (e.key === 'Escape') done(false);
    };
    w.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); else if (e.target === w) done(false); });
    document.addEventListener('keydown', onKey);
    draw(); document.body.appendChild(w); w.querySelector('[data-k="5"]').focus();
  });
}

// Usuwanie tylko po świadomym potwierdzeniu.
const lbl = (t) => (t.getAttribute('aria-label') || '').replace(/^(?:Usuń(?: z listy| z planu)?|Wycofaj|Odrzuć|Delete from list|Remove from plan|Delete|Withdraw|Reject)\s*/i, '');
const mealN = (k) => mealName(k).toLowerCase();
const NEED_OK = {
  del: (t) => {
    const it = (day().meals[t.dataset.meal] || { items: [] }).items[Number(t.dataset.i)] || {};
    return { title: iMessage`Usunąć „${it.name || lbl(t)}”?`, text: iMessage`Danie zniknie z posiłku: ${mealN(t.dataset.meal)}.` + (isKid() && it.by === 'rodzic' ? tr(' To danie dodał rodzic.') : ''), yes: tr('Usuń') };
  },
  'prop-rm': (t) => ({ title: iMessage`Usunąć propozycję „${lbl(t)}”?`, text: tr('Propozycja zniknie z listy.'), yes: tr('Usuń') }),
  'prop-no': (t) => ({ title: iMessage`Odrzucić propozycję „${lbl(t)}”?`, text: tr('Autor zobaczy, że propozycja została odrzucona.'), yes: tr('Odrzuć') }),
  'photo-del': () => ({ title: tr('Usunąć to zdjęcie?'), text: tr('Zdjęcia nie da się przywrócić.'), yes: tr('Usuń') }),
  'act-del': (t) => ({ title: iMessage`Usunąć aktywność „${lbl(t)}”?`, text: '', yes: tr('Usuń') }),
  'k-drink-del': (t) => ({ title: iMessage`Usunąć napój „${lbl(t)}”?`, text: '', yes: tr('Usuń') }),
  'k-plan-rm': () => ({ title: tr('Usunąć danie z planu?'), text: '', yes: tr('Usuń') }),
  'rw-grant': (t) => (rw().manual && rw().manual[t.dataset.day] ? { title: tr('Cofnąć ręcznie przyznaną monetę?'), text: '', yes: tr('Cofnij') } : { title: tr('Przyznać monetę za ten dzień?'), text: iMessage`Dzień ${t.dataset.day.slice(8)}.${t.dataset.day.slice(5, 7)} będzie liczony jako dobry, nawet jeśli nie spełnił zasad.`, yes: tr('Przyznaj') }),
  'rw-pay': () => ({ title: tr('Wypłacono pieniądze?'), text: tr('Licznik „do wypłaty” wyzeruje się. Zarobione monety i statystyki zostają.'), yes: tr('Tak, wyzeruj') }),
};
function askConfirm(o) {
  return new Promise((res) => {
    const prev = document.activeElement;
    const w = document.createElement('div');
    w.className = 'askbg';
    w.innerHTML = `<div class="ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" aria-describedby="ask-d"><h2 id="ask-t">${esc(tr(o.title))}</h2>` +
      (o.text ? `<p id="ask-d" class="muted">${esc(tr(o.text))}</p>` : iFragment('<p id="ask-d" class="sr">Potwierdź</p>')) +
      iHtml`<div class="row"><button type="button" class="ghost" data-ask="0">Anuluj</button><button type="button" class="danger" data-ask="1">${esc(tr(o.yes) || tr('Tak'))}</button></div></div>`;
    const done = (v) => { w.remove(); document.removeEventListener('keydown', esc_); if (prev && prev.focus) prev.focus(); res(v); };
    const esc_ = (e) => { if (e.key === 'Escape') done(false); };
    w.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-ask]'); if (b) done(b.dataset.ask === '1'); else if (e.target === w) done(false); });
    document.addEventListener('keydown', esc_);
    document.body.appendChild(w);
    w.querySelector('[data-ask="0"]').focus();
  });
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.tab) {
    if ((DEMO && !demo.base) || (VITAUP && !vitaup.connected)) return;
    if (isKid() && t.dataset.tab === 'plan') return;
    journalDate = null; addOpen = null; editOpen = null;
    if (t.dataset.tab === 'przepisy') {
      if (tab === 'przepisy') { ku.cook = null; ku.timer = null; wakeOff(); }
      if (!ku.cook) ku.rid = null;
    }
    tab = t.dataset.tab;
    return render();
  }
  const a = t.dataset.action;
  if (!a) return;
  if (a === 'language') {
    const next = t.dataset.lang;
    if (next === ZdsI18n.lang()) return;
    const container = t.closest('.language-switch');
    ZdsI18n.set(next).then(() => {
      render();
      document.querySelector('.language-switch button[aria-pressed=true]')?.focus({ preventScroll: true });
    }).catch(() => {
      const msg = document.createElement('span');
      msg.className = 'note warn'; msg.setAttribute('role', 'alert');
      msg.textContent = 'Nie udało się wczytać angielskiej wersji. Spróbuj ponownie.';
      container.after(msg);
    });
    return;
  }
  if (VITAUP) {
    if (!vitaup.connected) return vitaupGuestAction(a);
    if (!vitaupAllowsAction(a)) return;
    if (a.startsWith('vitaup-')) return vitaupAction(a, t.dataset.id);
  }
  if (DEMO && a.startsWith('demo-')) return demoAction(a, t);
  if (DEMO && (!demo.base || !demo.session?.family)) return;
  if (DEMO && !parent && (a.startsWith('bk-') || a.startsWith('rw-') || ['mt-reset', 'add-profile', 'rm-profile'].includes(a))) return;
  if (NEED_OK[a] && !t._ok) {
    askConfirm(NEED_OK[a](t)).then((yes) => { if (yes && t.isConnected) { t._ok = true; t.click(); t._ok = false; } });
    return;
  }
  if (a === 'journal-today') return openJournalDate(dayKey());
  if (a === 'parent-toggle') return toggleParent();
  if (a.startsWith('k-')) return kAction(a, t);
  if (a.startsWith('sync-')) return syncAction(a, t);
  if (!canParent() && (a.startsWith('doc-') || a.startsWith('bk-') || a.startsWith('rw-') || ['add-profile', 'rm-profile', 'mt-reset'].includes(a))) return;
  if (a.startsWith('measure-')) return measureAction(a, t);
  const d = day();
  if (['water', 'done', 'del', 'prop-ok', 'prop-no', 'prop-rm'].includes(a)) d.u = Date.now();
  if (a === 'water') d.water = Math.max(0, d.water + Number(t.dataset.d));
  else if (a === 'done') { const m = meal(d, t.dataset.meal); m.done = !m.done; }
  else if (a === 'del') { meal(d, t.dataset.meal).items.splice(Number(t.dataset.i), 1); editOpen = null; }
  else if (a === 'edit-item') { const k = t.dataset.meal + '|' + t.dataset.i; editOpen = editOpen === k ? null : k; render(); const i = $('#e-' + t.dataset.meal); if (i) i.focus(); return; }
  else if (a === 'chk-top') {
    const it = t.dataset.it; state.chkTop = [it].concat((state.chkTop || []).filter((x) => x !== it)).slice(0, 30);
    save(true); $('#cols').innerHTML = colsHtml();
    document.querySelectorAll('#cols .pills').forEach((p) => { p.scrollTop = 0; });
    return;
  }
  else if (a === 'hero-sync') return heroSync(t);
  else if (a === 'kid-device') { if (!parent) return; state.kidDevice = t.dataset.id || null; save(true); return render(); }
  else if (a === 'pick-profile') { if (isKid() || ((DEMO || VITAUP) && (!parent || !state.profiles.some((p) => p.id === t.dataset.id)))) return; state.current = t.dataset.id; journalDate = null; addOpen = null; editOpen = null; }
  else if (a === 'stats-share') return statsShare();
  else if (a === 'rep-prep') { const i = $('#smail'); if (i) { state.statsMail = i.value.trim(); save(true); } return reportPrepare(); }
  else if (a === 'rep-send') return reportSend();
  else if (a === 'stats-mail') return statsMail();
  else if (a === 'chat-open' && typeof chatOpen === 'function') return chatOpen();
  else if (a === 'cal-peek' && typeof calOpen === 'function') return calOpen();
  else if (a === 'mt-reset') { delete state.mealTimes; state.mealTimesReset = Date.now(); mtMsg = tr('Przywrócono domyślne godziny.'); mtErr = false; save(); }
  else if (a === 'set-tab') { setTab = ['pomiary', 'lekarz'].includes(t.dataset.t) ? t.dataset.t : 'ust'; window.scrollTo(0, 0); }
  else if (a.startsWith('doc-') && typeof doctorAction === 'function' && doctorAction(a, t)) return;
  else if (a.startsWith('bk-') && typeof backupAction === 'function' && backupAction(a, t)) return;
  else if (a.startsWith('rw-') && typeof rewardAction === 'function' && rewardAction(a, t)) return;
  else if (a === 'form-cancel') { addOpen = null; editOpen = null; return render(); }
  else if (a === 'sugg') {
    const inp = document.getElementById(t.dataset.for); if (!inp) return;
    inp.value = t.dataset.v; const box = t.closest('.sugg'); if (box) box.remove();
    const f = inp.closest('form'); if (f) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    return;
  }
  else if (a === 'open-settings') { tab = tab === 'profile' ? 'dzis' : 'profile'; window.scrollTo(0, 0); return render(); }
  else if (a === 'theme') { state.theme = t.dataset.v; if (VITAUP) vitaupSaveTheme(state.theme); save(true); return render(); }
  else if (a === 'sound') {
    const order = ['pik', 'pyk', 'off'], s = state.sound || 'pik';
    state.sound = order[(order.indexOf(s) + 1) % order.length]; save(true); playChime(state.sound); return render();
  }
  else if (a === 'photo') return takePhoto(t.dataset.meal);
  else if (a === 'photo-view') { const ph = photosOf(meal(d, t.dataset.meal))[Number(t.dataset.i) || 0]; if (ph) viewPhoto(ph.src); return; }
  else if (a === 'photo-del') { const m = meal(d, t.dataset.meal), ph = photosOf(m); ph.splice(Number(t.dataset.i) || 0, 1); m.photos = ph; delete m.photo; d.u = Date.now(); }
  else if (a === 'prop-add') { const k = 'p:' + t.dataset.meal; addOpen = addOpen === k ? null : k; render(); const i = $('#n-' + t.dataset.meal); if (i) i.focus(); return; }
  else if (a === 'prop-ok') {
    const it = meal(d, t.dataset.meal).items[Number(t.dataset.i)];
    if (it && it.prop && !it.rej) { delete it.prop; it.acc = true; if (it.from === 'dziecko') it.kid = true; else it.by = 'rodzic'; delete it.from; }
  }
  else if (a === 'prop-no') { const it = meal(d, t.dataset.meal).items[Number(t.dataset.i)]; if (it && it.prop) it.rej = true; }
  else if (a === 'prop-rm') meal(d, t.dataset.meal).items.splice(Number(t.dataset.i), 1);
  else if (a === 'kid-add') { addOpen = addOpen === t.dataset.meal ? null : t.dataset.meal; render(); const i = $('#n-' + addOpen); if (i) i.focus(); return; }
  else if (a === 'st-range') { st.range = Number(t.dataset.v); if (typeof rep !== 'undefined') { rep.file = null; rep.msg = ''; } return render(); }
  else if (a === 'act-del') { (d.activities = d.activities || []).splice(Number(t.dataset.i), 1); d.u = Date.now(); }
  else if (a === 'act-pick') { $('#an').value = t.dataset.name; $('#am').value = t.dataset.min; const es = $('#aest'); if (es) es.innerHTML = actEst(); $('#am').focus(); return; }
  else if (a === 'add-profile') { const p = { id: uid(), name: 'Nowy profil', role: 'dorosły', kcal: 0 }; state.profiles.push(p); }
  else if (a === 'rm-profile') {
    if (state.profiles.length < 2) return alert(tr('Musi zostać co najmniej jeden profil.'));
    if (!confirm(tr('Usunąć ten profil?'))) return;
    const gone = state.profiles.find((p) => p.id === t.dataset.id);
    if (gone && gone.remoteId && state.fam && state.fam.role === 'rodzic') ZdsSync.removeMember(gone.remoteId).catch(() => {});
    state.profiles = state.profiles.filter((p) => p.id !== t.dataset.id);
    if (state.current === t.dataset.id) state.current = state.profiles[0].id;
  }
  save(); render();
});

document.addEventListener('submit', (e) => {
  if (VITAUP) {
    e.preventDefault();
    if (e.target.id === 'vitaup-login') vitaupLogin(e.target);
    if (e.target.id === 'vitaup-pair') vitaupConnectPhone(new FormData(e.target).get('code'));
    return;
  }
  if (DEMO && e.target.matches('[data-demo-form]')) { e.preventDefault(); return demoSubmit(e.target); }
  if (e.target.matches('.scan-editor')) { e.preventDefault(); return scanSubmit(e.target); }
  if (e.target.matches('.measure-form')) { e.preventDefault(); return measureSubmit(e.target); }
  const rf = e.target.closest('form[data-recipe]');
  if (rf) { e.preventDefault(); return kSubmitRecipe(rf); }
  const cf = e.target.closest('form[data-cplan]');
  if (cf) { e.preventDefault(); return kSubmitCustom(cf); }
  const df = e.target.closest('form[data-drink]');
  if (df) {
    e.preventDefault();
    const nm = df.querySelector('input[type=text]').value.trim(), ml = Number(df.querySelector('input[type=number]').value) || 250;
    if (!nm) return;
    const dd = day(); const x = { id: 'wlasny', name: nm, ml: Math.min(3000, Math.round(ml)) };
    if (isKid()) x.kid = true;
    (dd.drinks = dd.drinks || []).push(x); dd.u = Date.now();
    save(); return render();
  }
  const af = e.target.closest('form[data-act]');
  if (af) {
    e.preventDefault();
    const nm = af.querySelector('input[type=text]').value.trim(), mi = Number(af.querySelector('input[type=number]').value);
    if (!nm || !(mi > 0)) return;
    const dd = day(); (dd.activities = dd.activities || []).push({ name: nm, min: Math.min(1440, Math.round(mi)) }); dd.u = Date.now();
    save(); return render();
  }
  const ef = e.target.closest('form[data-edit]');
  if (ef) {
    e.preventDefault();
    const dd = day(), it = meal(dd, ef.dataset.edit).items[Number(ef.dataset.i)];
    const nm = ef.querySelector('input[type=text]').value.trim();
    if (it && nm) {
      it.name = nm;
      const kc = ef.querySelector('input[type=number]');
      if (kc) it.kcal = kc.value === '' ? 0 : Math.max(0, Number(kc.value));
      dd.u = Date.now();
    }
    editOpen = null; save(); return render();
  }
  const f = e.target.closest('form[data-meal]');
  if (!f) return;
  e.preventDefault();
  const name = f.querySelector('input[type=text]').value.trim();
  const ki = f.querySelector('input[type=number]');
  const kcal = ki ? ki.value : '';
  if (!name) return;
  const d = day();
  const item = { name, kcal: kcal === '' ? 0 : Number(kcal) };
  if (f.dataset.prop) { item.prop = true; item.from = isKid() ? 'dziecko' : 'rodzic'; }
  else if (isKid()) item.kid = true; else item.by = 'rodzic';
  const targetMeal = meal(d, f.dataset.meal);
  targetMeal.items.push(item);
  if (journalKey() !== dayKey() && !f.dataset.prop) targetMeal.done = true;
  addOpen = null;
  d.u = Date.now();
  save(); render();
});

// Podpowiedzi przy wpisywaniu dania lub napoju: produkty z zaleceń, przepisy i napoje. Można też wpisać coś swojego.
let SUGG = null;
function suggPool() {
  if (SUGG) return SUGG;
  const seen = new Set(), out = [];
  const add = (name, st, kcal) => { const k = norm(name); if (!k || seen.has(k)) return; seen.add(k); out.push({ name, st, kcal }); };
  if (typeof allRecipes === 'function') for (const r of allRecipes()) add(r.name, ku.idx ? ZdsRecipes.checkRecipe(ku.idx, r).st : 'ok', r.kcal || 0);
  if (typeof ku !== 'undefined') for (const x of ku.drinks || []) add(x.name.replace(/,.*$/, ''), 'ok', 0);
  for (const c of rules.kategorie || []) for (const [st, key] of KEYS) for (const it of c[key]) if (!/:/.test(it) && it.length < 40) add(cap(it.replace(/\s*\(.*\)\s*$/, '')), st, 0);
  return (SUGG = out);
}
function suggHtml(q, id) {
  const n = norm(q.trim());
  if (n.length < 2) return '';
  const pool = suggPool();
  const starts = pool.filter((x) => norm(tr(x.name)).startsWith(n)), rest = pool.filter((x) => !starts.includes(x) && foodMatches(n, x.name));
  const list = starts.concat(rest).slice(0, 6);
  if (!list.length) return iHtml`<div class="sugg" data-for="${id}"><span class="muted small">Nie ma w bazie: dodasz jako własne.</span></div>`;
  return iHtml`<div class="sugg" data-for="${id}" role="listbox" aria-label="Podpowiedzi">` + list.map((x) =>
    `<button type="button" class="sg ${x.st}" data-action="sugg" data-for="${id}" data-v="${esc(x.name)}" role="option">${esc(tr(x.name))}</button>`).join('') + '</div>';
}
function showSugg(inp) {
  const f = inp.closest('form'); if (!f) return;
  let box = f.nextElementSibling && f.nextElementSibling.classList.contains('sugg') ? f.nextElementSibling : null;
  const h = suggHtml(inp.value, inp.id);
  if (!h) { if (box) box.remove(); return; }
  const w = document.createElement('div'); w.innerHTML = h;
  if (box) box.replaceWith(w.firstElementChild); else f.after(w.firstElementChild);
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.closest && e.target.closest('.dishform')) { addOpen = null; editOpen = null; render(); } });

document.addEventListener('input', (e) => {
  if (e.target.matches && e.target.matches('form[data-meal] input[type=text], form[data-edit] input[type=text], form[data-drink] input[type=text]')) showSugg(e.target);
  if ((e.target.id === 'an' || e.target.id === 'am') && $('#aest')) $('#aest').innerHTML = actEst();
  if (e.target.id === 'q') { chk.q = e.target.value; $('#cols').innerHTML = colsHtml(); }
  if (e.target.id === 'rq') { ku.q = e.target.value; $('#rlist').innerHTML = listHtml(); }
});

document.addEventListener('change', (e) => {
  if (VITAUP && !['ccat', 'rdev', 'rsort', 'rmeal', 'sdays'].includes(e.target.id)) return;
  if (DEMO && (!demo.base || (!parent && (e.target.dataset.rw || e.target.dataset.rwc || e.target.id.startsWith('mt-'))))) return;
  if (typeof rewardChange === 'function' && (e.target.dataset.rw || e.target.dataset.rwc) && rewardChange(e.target)) return;
  if (e.target.id === 'pday' && e.target.value) { ku.pd = e.target.value; return render(); }
  if (e.target.id && e.target.id.startsWith('mt-')) return mealTimeChange(e.target);
  if (e.target.id === 'me-sel') { state.meId = e.target.value; state.current = e.target.value; save(true); return render(); }
  if (e.target.id === 'smail') { state.statsMail = e.target.value.trim(); save(true); return; }
  if (e.target.id === 'ccat') { chk.cat = e.target.value; return render(); }
  if (e.target.id === 'rdev') { ku.dev = e.target.value; return render(); }
  if (e.target.id === 'rmeal') { ku.meal = e.target.value; return render(); }
  if (e.target.id === 'rsort') { ku.sort = e.target.value; return render(); }
  if (e.target.id === 'sdays') { ku.days = Number(e.target.value); return render(); }
  const box = e.target.closest('[data-pid]');
  if (box && e.target.dataset.field) {
    const p = state.profiles.find((x) => x.id === box.dataset.pid);
    const f = e.target.dataset.field;
    if (!p || !canParent() || (f === 'kg' && !parent)) return;
    p[f] = f === 'kcal' ? Math.max(0, Number(e.target.value) || 0) : f === 'kg' ? Math.max(0, Number(e.target.value) || 0) : f === 'nick' ? e.target.value.trim() : e.target.value.trim() || p[f];
    save(); render();
    if (p.remoteId && state.fam && state.fam.role === 'rodzic') ZdsSync.pushMember(state.fam.id, p).catch(() => {});
  }
});

// ---------- synchronizacja (Supabase) ----------
const su = { session: false, msg: '', err: false, busy: false, preview: null, code: '' };

function syncCard() {
  if (typeof ZdsSync === 'undefined' || !ZdsSync.enabled()) {
    return iFragment('<div class="card"><h2>Synchronizacja</h2><p class="muted">Wyłączona: wpisz adres i klucz Supabase w pliku config.js. Do tego czasu dane są tylko na tym urządzeniu.</p></div>');
  }
  let h = iFragment('<div class="card"><h2>Synchronizacja</h2>');
  if (su.msg) h += `<p class="note${su.err ? ' warn' : ''}">${esc(su.msg)}</p>`;
  const draft = su.journalDraft || lastJournalDraft();
  if (draft && su.session && draft.family === state.fam?.id && draft.key.endsWith('|' + state.current) && (parent || state.current === state.meId)) {
    h += '<p class="note warn">' + esc(tr('Lokalny dzień zachowano. Wybierz wpis, aby dodać go jako nowy do aktualnego dziennika.')) + '</p>';
    if (!draft.archived) h += '<button data-action="sync-use-remote">'+esc(tr('Zachowaj kopię lokalną i wczytaj dzień z serwera'))+'</button>';
    if (window.ZDS_CONFIG?.VITAUP_JOURNAL_WRITE === true) {
      for (const [meal, slot] of Object.entries(draft.row.data.meals)) {
        for (const [index, entry] of (slot.items || []).entries()) {
          if (!entry.name) continue;
          h += '<button data-action="sync-reapply" data-meal="'+esc(meal)+'" data-i="'+index+'">'+esc(entry.name)+'</button>';
        }
      }
    }
  }
  if (su.famMissing && su.session) h += iFragment('<p class="note warn">Plan, własne przepisy i zakupy nie są jeszcze wspólne. Rodzic musi raz uruchomić w Supabase (SQL Editor) plik <strong>supabase/migracja-2-wspolne-dane.sql</strong>.</p>');
  if (!su.session) {
    h += iHtml`<div class="field"><label for="s-email">E-mail</label><input type="email" id="s-email" autocomplete="email" value="${esc(su.email || '')}"></div>` +
      iFragment('<div class="field"><label for="s-pw">Hasło (min. 6 znaków)</label><input type="password" id="s-pw" autocomplete="current-password" minlength="6"></div>') +
      iFragment('<label class="remember"><input type="checkbox" id="s-remember" checked> Zapamiętaj logowanie na tym telefonie (aplikacja zaloguje się sama)</label>') +
      iFragment('<div class="row wrap"><button type="button" data-action="sync-pw-in">Zaloguj</button><button type="button" class="ghost" data-action="sync-pw-up">Załóż konto</button></div>') +
      iFragment('<p class="muted small">Pierwszy raz: „Załóż konto”. Jeśli przyjdzie mail z potwierdzeniem, kliknij link (wystarczy raz, w dowolnej przeglądarce), a potem wróć tu i „Zaloguj”.</p>');
  } else if (!state.fam) {
    h += iFragment('<p class="muted">Wpisz swoje imię tak samo jak w profilu powyżej, wtedy profile się połączą.</p>') +
      iFragment('<h2>Utwórz rodzinę</h2><div class="grid">') +
      iFragment('<div class="field"><label for="s-fam">Nazwa rodziny</label><input type="text" id="s-fam"></div>') +
      iFragment('<div class="field"><label for="s-me">Twoje imię</label><input type="text" id="s-me"></div></div>') +
      iFragment('<button type="button" data-action="sync-create">Utwórz</button>') +
      iFragment('<h2>Dołącz kodem</h2><div class="field"><label for="s-code">Kod zaproszenia</label><input type="text" id="s-code" autocapitalize="characters" value="') + esc(su.code) + '"></div>' +
      iFragment('<button type="button" class="ghost" data-action="sync-preview">Dalej</button>');
    if (su.preview) {
      h += iFragment('<div class="field"><label for="s-claim">To jestem ja</label><select id="s-claim">') +
        su.preview.map((m) => `<option value="${esc(m.member_id)}">${esc(m.name)} (${esc(m.role)})</option>`).join('') +
        iFragment('<option value="">Nowa osoba</option></select></div>') +
        iFragment('<div class="field"><label for="s-me2">Imię (dla nowej osoby)</label><input type="text" id="s-me2"></div>') +
        iFragment('<button type="button" data-action="sync-join">Dołącz</button>');
    }
  } else {
    const cr = credGet();
    h += (cr ? iHtml`<p class="muted small">✓ Logowanie zapamiętane na tym telefonie (${esc(cr.e)}). Aplikacja zaloguje się sama.</p>`
      : iFragment('<div class="note small">Ten telefon nie ma zapamiętanego logowania i może się wylogować. Wpisz raz dane, żeby logował się sam:</div>') +
        iHtml`<div class="grid"><div class="field"><label for="r-email" class="muted">E-mail</label><input type="email" id="r-email" autocomplete="email" value="${esc(su.email || '')}"></div>` +
        iFragment('<div class="field"><label for="r-pw" class="muted">Hasło</label><input type="password" id="r-pw" autocomplete="current-password"></div></div>') +
        iFragment('<button type="button" class="ghost" data-action="sync-remember">Zapamiętaj logowanie</button>')) +
      iHtml`<p class="muted">Rodzina: <strong>${esc(state.fam.name || '')}</strong> · rola: ${esc(state.fam.role)}</p>` +
      iFragment('<div class="row"><button type="button" data-action="sync-now">Synchronizuj teraz</button>') +
      iFragment('<button type="button" class="ghost" data-action="sync-out">Wyloguj</button></div>');
    if (state.fam.role === 'rodzic') {
      h += iFragment('<div class="row" style="margin-top:8px"><button type="button" class="small ghost" data-action="sync-code">Pokaż kod zaproszenia</button>') +
        iFragment('<button type="button" class="small ghost" data-action="sync-newcode">Nowy kod</button></div>');
    }
  }
  return h + '</div>';
}

async function runSync(silent) {
  if (VITAUP) return;
  if (DEMO) return demoSync(silent);
  if (su.busy || !state.fam) return;
  su.busy = true;
  try {
    await ZdsSync.init();
    let r;
    try { r = await ZdsSync.syncAll(state.fam.id, state.fam.role, { state, mkId: uid }); }
    catch (e) {
      if (!authErr(e) || !credGet()) throw e;
      await ensureSession(true);   // sesja wygasła: logujemy się zapamiętanymi danymi i próbujemy jeszcze raz
      r = await ZdsSync.syncAll(state.fam.id, state.fam.role, { state, mkId: uid });
    }
    save(true);
    su.last = Date.now(); su.err = false;
    su.famMissing = r.famMissing;
    if (!silent) { su.msg = iMessage`Zsynchronizowano: wysłano ${r.pushed}, pobrano ${r.pulled}.` + (r.famMissing ? tr(' Plan, przepisy i zakupy jeszcze się nie synchronizują: uruchom w Supabase plik supabase/migracja-2-wspolne-dane.sql.') : tr(' Plan, przepisy i zakupy są wspólne.')); su.err = false; }
  } catch (e) {
    if (e.journalDraft) su.journalDraft = {...e.journalDraft, family:state.fam.id};
    su.msg = tr('Synchronizacja nie powiodła się: ') + e.message; su.err = true;
  }
  su.busy = false;
  const ae = document.activeElement;
  if (!(silent && ae && ae.closest && ae.closest('#view') && /INPUT|SELECT/.test(ae.tagName))) render();
}

const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };

async function setMembership() {
  const m = await ZdsSync.myMembership();
  if (m) {
    state.fam = { id: m.family_id, role: m.role, name: m.families && m.families.name };
    if (!canParent()) setParent(false);
  }
  save(true);
}

function draftArchiveKey() {
  return JSON.stringify(['zds-journal-drafts',state.fam?.id,state.meId,state.current]);
}
function lastJournalDraft() {
  if (!su.session || !state.fam || (!parent && state.current !== state.meId)) return null;
  try { return JSON.parse(localStorage.getItem(draftArchiveKey()) || '[]').at(-1); } catch { return null; }
}
async function syncAction(a, target) {
  try {
    if (a === 'sync-use-remote') {
      const d=su.journalDraft;
      if (!su.session || !d || d.family!==state.fam?.id || !d.key.endsWith('|'+state.current) || (!parent && state.current!==state.meId)) return;
      if (!confirm(tr('Zachować pełną lokalną kopię tego dnia i otworzyć wersję z serwera?'))) return;
      const profile=state.current, family=state.fam.id;
      const remote=await ZdsSync.journalDay(d.row.member_id,d.row.day);
      if (state.current!==profile || state.fam?.id!==family || state.days[d.key]?.u!==d.u) throw Error(tr('Dzień zmienił się. Ponów synchronizację.'));
      const archiveKey=draftArchiveKey();
      const copies=JSON.parse(localStorage.getItem(archiveKey)||'[]');
      copies.push({...d,archived:true});
      localStorage.setItem(archiveKey,JSON.stringify(copies));
      state.days[d.key]={...remote.data,u:Date.parse(remote.updated_at)};
      state.synced[d.key]=state.days[d.key].u;
      save(true); su.journalDraft=null; su.err=false; su.msg=tr('Wczytano dzień z serwera. Kopia lokalna jest dostępna.');
    } else if (a === 'sync-reapply') {
      const d = su.journalDraft || lastJournalDraft();
      if (!su.session || !d || d.family !== state.fam?.id || !d.key.endsWith('|'+state.current) || (!parent && state.current !== state.meId)) return;
      const meal=target.dataset.meal, index=Number(target.dataset.i), name=d.row.data.meals[meal]?.items?.[index]?.name;
      if (!name || !confirm(tr('Dodać nazwę tego posiłku jako nowy wpis?'))) return;
      const storageKey=JSON.stringify(['journal-reapply',d.family,d.key,d.row.member_id,d.u,meal,index,name]);
      let request=localStorage.getItem(storageKey);
      if (!request) { request=crypto.randomUUID(); localStorage.setItem(storageKey,request); }
      await ZdsSync.journalChange(d.row.member_id,{p_day:d.row.day,p_meal:meal,p_item:request,p_previous:null,p_request:request,p_name:name});
      su.msg=tr('Wpis zastosowano. Lokalna kopia dnia pozostaje na telefonie.'); su.err=false;
    } else if (a === 'sync-login') {
      const email = val('s-email');
      if (!email) throw new Error(tr('Wpisz e-mail.'));
      await ZdsSync.signIn(email);
      su.email = email;
      su.msg = tr('Wysłano mail na ') + email + tr('. Wpisz kod z maila poniżej.'); su.err = false;
    } else if (a === 'sync-pw-in' || a === 'sync-pw-up') {
      const email = val('s-email'), pw = ($('#s-pw') || {}).value || '';
      if (!email || pw.length < 6) throw new Error(tr('Wpisz e-mail i hasło (min. 6 znaków).'));
      su.email = email;
      if (a === 'sync-pw-up') {
        const logged = await ZdsSync.signUpPw(email, pw);
        if (!logged) { su.msg = tr('Konto założone. Sprawdź mail ') + email + tr(', kliknij link potwierdzający, potem wróć i dotknij „Zaloguj”.'); su.err = false; return; }
      } else {
        await ZdsSync.signInPw(email, pw);
      }
      if (!$('#s-remember') || $('#s-remember').checked) credSave(email, pw);
      su.session = true;
      if (!state.fam) await setMembership();
      if (state.fam) await runSync(true);
      su.msg = tr('Zalogowano.'); su.err = false;
    } else if (a === 'sync-remember') {
      const email = val('r-email'), pw = ($('#r-pw') || {}).value || '';
      if (!email || !pw) throw new Error(tr('Wpisz e-mail i hasło.'));
      await ZdsSync.signInPw(email, pw);
      credSave(email, pw); su.session = true; su.email = email;
      su.msg = tr('Logowanie zapamiętane. Ten telefon będzie logował się sam.'); su.err = false;
    } else if (a === 'sync-otp') {
      const code = val('s-otp').replace(/\s/g, '');
      if (!su.email || !code) throw new Error(tr('Wpisz kod z maila.'));
      await ZdsSync.verifyCode(su.email, code);
      su.session = true;
      if (!state.fam) await setMembership();
      if (state.fam) await runSync(true);
      su.msg = tr('Zalogowano.'); su.err = false;
    } else if (a === 'sync-create') {
      const fam = val('s-fam'), me = val('s-me');
      if (!fam || !me) throw new Error(tr('Wpisz nazwę rodziny i swoje imię.'));
      await ZdsSync.createFamily(fam, me);
      await setMembership();
      su.msg = tr('Rodzina utworzona.'); su.err = false;
      await runSync(true);
    } else if (a === 'sync-preview') {
      su.code = val('s-code');
      if (!su.code) throw new Error(tr('Wpisz kod zaproszenia.'));
      su.preview = await ZdsSync.familyPreview(su.code);
      su.msg = su.preview.length ? '' : tr('Brak wolnych profili. Możesz dołączyć jako nowa osoba (wybierz „Nowa osoba").'); su.err = false;
      if (!su.preview.length) su.preview = [];
    } else if (a === 'sync-join') {
      const claim = val('s-claim'), name = val('s-me2');
      if (!claim && !name) throw new Error(tr('Wpisz imię nowej osoby.'));
      await ZdsSync.joinFamily(su.code, name, claim || null);
      await setMembership();
      su.preview = null; su.msg = tr('Dołączono do rodziny.'); su.err = false;
      await runSync(true);
    } else if (a === 'sync-code') {
      su.msg = tr('Kod zaproszenia: ') + await ZdsSync.inviteCode(state.fam.id); su.err = false;
    } else if (a === 'sync-newcode') {
      if (!confirm(tr('Stary kod przestanie działać. Wygenerować nowy?'))) return;
      su.msg = tr('Nowy kod zaproszenia: ') + await ZdsSync.newInviteCode(state.fam.id); su.err = false;
    } else if (a === 'sync-now') {
      return runSync(false);
    } else if (a === 'sync-out') {
      await ZdsSync.signOut();
      credClear(); state.fam = null; su.session = false; su.msg = tr('Wylogowano i usunięto zapamiętane dane logowania. Dane lokalne zostały na telefonie.'); su.err = false; save(true);
    }
  } catch (e) {
    const m = String(e.message || e);
    const PL = [[/invalid login credentials/i, tr('Zły e-mail albo hasło. Jeśli konto było zakładane bez hasła, usuń je w Supabase (Authentication → Users) i załóż ponownie.')],
      [/email not confirmed/i, tr('Najpierw potwierdź adres: kliknij link z maila od Supabase, potem dotknij „Zaloguj”.')],
      [/already registered|already been registered/i, tr('To konto już istnieje: dotknij „Zaloguj”.')],
      [/signups? (are|is) disabled|signups? not allowed|signup.*disabled/i, tr('Supabase nie pozwala zakładać kont. Załóż konto w Supabase: Authentication → Users → Add user → Create new user (zaznacz Auto Confirm), a tu dotknij „Zaloguj”.')],
      [/rate limit|too many/i, tr('Za dużo prób albo maili. Odczekaj kilka minut.')],
      [/password should be at least/i, tr('Hasło musi mieć co najmniej 6 znaków.')],
      [/failed to fetch|network/i, tr('Brak połączenia z internetem.')]];
    su.msg = (PL.find(([r]) => r.test(m)) || [0, m])[1]; su.err = true;
  }
  render();
}

// Zapamiętane logowanie: telefon, który raz się zalogował, loguje się sam (np. gdy sesja wygaśnie).
const CRED = 'zds.cred';
function credSave(e, p) { try { localStorage.setItem(CRED, btoa(unescape(encodeURIComponent(JSON.stringify({ e, p }))))); } catch (x) { /* brak pamięci */ } }
function credGet() { if (DEMO) return null; try { const v = localStorage.getItem(CRED); return v ? JSON.parse(decodeURIComponent(escape(atob(v)))) : null; } catch (x) { return null; } }
function credClear() { try { localStorage.removeItem(CRED); } catch (x) { /* brak pamięci */ } }
async function ensureSession(force) {
  if (typeof ZdsSync === 'undefined' || !ZdsSync.enabled()) return false;
  await ZdsSync.init();
  let ok = !force && Boolean(await ZdsSync.session());
  const c = credGet();
  if (!ok && c && c.e && c.p) { await ZdsSync.signInPw(c.e, c.p); ok = true; }
  su.session = ok;
  if (ok && !state.fam) await setMembership();
  return ok;
}
const authErr = (e) => /jwt|token|auth|401|session|not authenticated|refresh/i.test(String((e && e.message) || e));

async function initSync() {
  if (typeof ZdsSync === 'undefined' || !ZdsSync.enabled()) return;
  try {
    await ensureSession();
    if (su.session && state.fam) await runSync(true);
  } catch (e) { /* brak sieci: działamy lokalnie */ }
  render();
  // Samoodświeżanie: po powrocie do aplikacji i co minutę, gdy jest otwarta
  const auto = async () => {
    const typing = document.activeElement && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (document.hidden || su.busy || typing) return;
    if (!su.session && credGet()) { try { await ensureSession(); render(); } catch (e) { return; } }
    if (su.session && state.fam) runSync(true).catch(() => {});
  };
  document.addEventListener('visibilitychange', auto);
  window.addEventListener('focus', auto);
  setInterval(auto, 60000);
  // odświeżanie paska posiłku co 30 s bez przerysowania całego ekranu
  setInterval(() => {
    const el = document.querySelector('.nextmeal');
    if (el && tab === 'dzis') { const w = document.createElement('div'); w.innerHTML = nextMealCard(day()); el.replaceWith(w.firstElementChild); }
    checkChime();
  }, 30000);
}

async function init() {
  if (ZdsI18n.preferred() === 'en') {
    try { await ZdsI18n.set('en'); } catch (e) { /* wybór pozostaje zapisany na kolejną próbę */ }
  }
  try {
    const r = await fetch('data/rules.json');
    rules = await r.json();
    for (const u of rules.uzupelnienia || []) UZU[u.it] = u.uw;
  } catch (e) { /* offline bez cache: wyszukiwarka pusta */ }
  try {
    ku.recipes = (await (await fetch('data/recipes.json')).json()).recipes;
  } catch (e) { /* offline bez cache: brak wbudowanych przepisów */ }
  try {
    ku.drinks = (await (await fetch('data/napoje.json')).json()).napoje;
  } catch (e) { /* offline bez cache: bez szybkich napojów */ }
  ku.idx = ZdsRecipes.indexRules(rules);
  ku.ig = (rules && rules.ig) || {};
  render();
  if (DEMO) {
    demoInit();
    setInterval(() => {
      const el = document.querySelector('.nextmeal');
      if (el && tab === 'dzis') { const w = document.createElement('div'); w.innerHTML = nextMealCard(day()); el.replaceWith(w.firstElementChild); }
      if (demo.base) checkChime();
    }, 30000);
  } else if (VITAUP) vitaupInit();
  else initSync();
  if (!window.Capacitor?.isNativePlatform?.() && 'serviceWorker' in navigator) {
    const had = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
  }
}

if (typeof document !== 'undefined' && document.getElementById('view')) init();
if (typeof module !== 'undefined') module.exports = { norm, searchRules, setRules: (r) => { rules = r; }, syncCard, su, getState: () => state };
