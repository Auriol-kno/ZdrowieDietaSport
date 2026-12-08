'use strict';
// Widoki i akcje kuchni: przepisy, tryb gotowania, plan tygodnia, lista zakupów.
// Korzysta z globalnych elementów app.js (state, render, save, day, meal, MEALS, LABEL, ...), wywoływanych dopiero w czasie działania.

const ku = {
  recipes: [], drinks: [], idx: [], ig: {}, q: '', kat: '', diet: '', sort: '', dev: '', meal: '', rid: null, port: 3, cook: null,
  sub: 'plan', weekOff: 0, month: new Date().toLocaleDateString('sv-SE').slice(0, 7), sel: '', custom: null, days: 7, form: false, target: null, timer: null, wake: null, flash: '',
};
const DAYN = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'];
const DEV = { tm6: 'Thermomix TM6', af: 'Air fryer' };
const mealName = (k) => tr((MEALS.find((m) => m[0] === k) || [k, k])[1]);
const dayShort = (dow) => (ZdsI18n.lang() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : DAYN)[dow];

function recipeText(recipe, text) {
  return ku.recipes.includes(recipe) ? tr(text) : text;
}

function quantityLabel(q, unit, up) {
  const part = ZdsRecipes.fmtQty(q, unit, up);
  if (!part || ZdsI18n.lang() === 'pl') return part;
  const [number] = part.split(' ');
  return number.replace(',', '.') + (unit ? ' ' + tr(unit) : '');
}

const allRecipes = () => ku.recipes.concat(state.recipes || []);
const rget = (id) => allRecipes().find((r) => r.id === id);
const byIdMap = () => Object.fromEntries(allRecipes().map((r) => [r.id, r]));
const pillSt = (st) => `<span class="pill ${st}"><span aria-hidden="true">${MARK[st]}</span>${tr((isKid() ? LABEL_KID : LABEL)[st])}</span>`;
const devPills = (r) => r.urz.map((d) => `<span class="pill dev">${DEV[d]}</span>`).join('');

function dayLabel(iso) {
  const t = dayKey();
  if (iso === t) return tr('Dziś');
  if (iso === ZdsRecipes.dayAfter(t, 1)) return tr('Jutro');
  return dayShort(new Date(iso + 'T12:00:00').getDay()) + ' ' + iso.slice(8) + '.' + iso.slice(5, 7);
}
const fmtT = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

// ---------- lista przepisów ----------
function recipeMatches(r) {
  const nq = ZdsRecipes.norm(ku.q);
  const match = (text) => ZdsRecipes.norm(text).includes(nq) || ZdsRecipes.norm(recipeText(r, text)).includes(nq);
  if (nq && !match(r.name) && !r.skladniki.some((i) => match(i.n))) return false;
  if (ku.dev === 'none' ? r.urz.length : ku.dev && !r.urz.includes(ku.dev)) return false;
  if (ku.meal && !r.posilki.includes(ku.meal)) return false;
  if (ku.kat && (r.kat || 'danie') !== ku.kat) return false;
  if (ku.diet === 'ig' && rIG(r).cls !== 'niski') return false;
  if (ku.diet === 'ubogo' && !(r.dieta ? r.dieta.includes('ubogo') : ZdsRecipes.checkRecipe(ku.idx, r).st !== 'no')) return false;
  return true;
}
// Indeks glikemiczny przepisu (zalecenia 03.12.2026: do 55)
const igCache = new Map();
function rIG(r) { if (!igCache.has(r)) igCache.set(r, ZdsRecipes.recipeIG(ku.ig, r)); return igCache.get(r); }
const IG_LABEL = { niski: 'Niski IG', sredni: 'Średni IG', wysoki: 'Wysoki IG' };
const igPill = (r) => { const g = rIG(r); return `<span class="pill ig ${g.cls}" title="${g.v ? tr('Najwyższy IG składnika: ') + esc(tr(g.top)) + tr(' (ok. ') + g.v + ')' : tr('Bez składników skrobiowych')}">${tr(IG_LABEL[g.cls])}</span>`; };
const IG_SWAP = { 'kasza jaglana': 'kaszę gryczaną albo pęczak', ziemniaki: 'schłodzone ziemniaki, pęczak albo strączki', 'kasza manna': 'płatki owsiane górskie', 'ryż biały': 'ryż brązowy al dente', 'pieczywo graham': 'pumpernikiel albo pieczywo razowe', 'pieczywo chrupkie': 'pumpernikiel', melon: 'owoce jagodowe', 'płatki owsiane zwykłe': 'płatki owsiane górskie' };
function igNote(r) {
  const g = rIG(r);
  if (g.cls === 'niski') return iHtml`<div class="note">Niski indeks glikemiczny${g.v ? iMessage` (najwyższy: ${esc(tr(g.top))}, ok. ${g.v})` : ''}. Zgodne z zaleceniem IG do 55.</div>`;
  const key = Object.keys(IG_SWAP).find((k) => ZdsRecipes.looseMatch(k, g.top));
  return iHtml`<div class="note warn">${g.cls === 'wysoki' ? tr('Wysoki') : tr('Średni')} indeks glikemiczny: ${esc(tr(g.top))} (ok. ${g.v}). Zalecenie z 03.12: IG do 55.` +
    iHtml`${key ? iMessage` Zamień na ${esc(tr(IG_SWAP[key]))}.` : ''} Łącz z białkiem, tłuszczem i warzywami.</div>`;
}

function listHtml() {
  const rs = allRecipes().filter(recipeMatches);
  if (ku.sort === 'ig') rs.sort((a, b) => (rIG(a).v || 0) - (rIG(b).v || 0));
  else if (ku.sort === 'kcal') rs.sort((a, b) => (a.kcal || 9999) - (b.kcal || 9999));
  else if (ku.sort === 'czas') rs.sort((a, b) => a.czas - b.czas);
  else if (ku.sort === 'nowe') rs.sort((a, b) => Number((b.dieta || []).includes('ig')) - Number((a.dieta || []).includes('ig')));
  if (!rs.length) return iFragment('<p class="muted">Brak przepisów dla tych filtrów.</p>');
  return rs.map((r) => {
    const c = ZdsRecipes.checkRecipe(ku.idx, r);
    return `<button type="button" class="card rcard" data-action="k-open" data-id="${esc(r.id)}"><strong>${esc(recipeText(r, r.name))}</strong>` +
      iHtml`<span class="row wrap">${pillSt(c.st)}${igPill(r)}${devPills(r)}<span class="muted">${r.czas} min${allowEnergy() && !isKid() && r.kcal ? ' · ' + r.kcal + ' kcal' : ''}</span></span></button>`;
  }).join('');
}

function customForm() {
  return iFragment('<form class="card" data-recipe="1"><h2>Własny przepis</h2>') +
    iFragment('<div class="field"><label for="cn">Nazwa</label><input type="text" id="cn" required></div>') +
    iFragment('<div class="grid"><div class="field"><label for="cp">Porcje</label><input type="number" id="cp" min="1" value="3"></div>') +
    iFragment('<div class="field"><label for="ct">Czas (min)</label><input type="number" id="ct" min="1" value="20"></div>') +
    iHtml`<div class="field"><label for="cm">Posiłek</label><select id="cm">${MEALS.map((m) => `<option value="${m[0]}">${tr(m[1])}</option>`).join('')}</select></div>` +
    iFragment('<div class="field"><label for="cu">Urządzenie</label><select id="cu"><option value="">Brak</option><option value="tm6">Thermomix TM6</option><option value="af">Air fryer</option></select></div></div>') +
    iFragment('<div class="field"><label for="ci">Składniki (jeden w linii, np. „200 g kasza gryczana”)</label><textarea id="ci" rows="5" required></textarea></div>') +
    iFragment('<div class="field"><label for="cs">Kroki (jeden w linii)</label><textarea id="cs" rows="4" required></textarea></div>') +
    iFragment('<div class="row"><button type="submit">Zapisz i sprawdź</button><button type="button" class="ghost" data-action="k-form">Anuluj</button></div></form>');
}

function viewRecipes() {
  if (ku.cook) return viewCook();
  if (ku.rid) return viewRecipe();
  const kidv = isKid(), flash = ku.flash; ku.flash = '';
  let h = kidv ? iFragment('<h1>Dania dla mnie</h1>') : (typeof parentWantsBanner === 'function' ? parentWantsBanner() : '') + iFragment('<h1>Przepisy</h1>');
  if (flash) h += `<div class="note">${esc(flash)}</div>`;
  if (kidv && typeof kidWantsHtml === 'function') { h += kidWantsHtml(); if (!VITAUP) kidSawAnswers(); }
  if (!kidv) h += ku.form ? customForm() : iFragment('<button type="button" class="addrecipe" data-action="k-form">+ Dodaj własny przepis</button>');
  if (ku.target) {
    h += iHtml`<div class="note">Wybierasz przepis na: ${esc(dayLabel(ku.target.day))}, ${esc(mealName(ku.target.meal))}. ` +
      iFragment('<button type="button" class="small ghost" data-action="k-untarget">Anuluj</button></div>');
  }
  h += iFragment('<div class="field"><label for="rq" class="muted">Szukaj przepisu lub składnika</label><input type="text" id="rq" autocomplete="off" value="') + esc(ku.q) + '"></div>' +
    iFragment('<div class="chips" role="group" aria-label="Rodzaj">') +
    [['', tr('Wszystko')], ['danie', tr('Dania')], ['przekaska', tr('Przekąski')], ['napoj', tr('Napoje')]].map((o) => `<button type="button" class="chip" data-action="k-kat" data-v="${o[0]}" aria-pressed="${ku.kat === o[0]}">${tr(o[1])}</button>`).join('') + '</div>' +
    iFragment('<div class="chips diet" role="group" aria-label="Dieta z zaleceń">') +
    [['', tr('Wszystkie diety')], ['ig', tr('Niski IG (do 55) · 03.12')], ['ubogo', tr(allowEnergy() ? 'Ubogoenergetyczna 1750 kcal · 19.11' : 'Ubogoenergetyczna')]].map((o) => `<button type="button" class="chip" data-action="k-diet" data-v="${o[0]}" aria-pressed="${ku.diet === o[0]}">${tr(o[1])}</button>`).join('') + '</div>' +
    iFragment('<div class="grid"><div class="field"><label for="rsort" class="muted">Sortuj</label><select id="rsort">') +
    [['', tr('Domyślnie')], ['nowe', tr('Nowe (niski IG)')], ['ig', tr('Najniższy IG')], ['kcal', tr('Najmniej kcal')], ['czas', tr('Najszybsze')]].map((o) => `<option value="${o[0]}"${ku.sort === o[0] ? ' selected' : ''}>${tr(o[1])}</option>`).join('') + '</select></div>' +
    iFragment('<div class="field"><label for="rdev" class="muted">Urządzenie</label><select id="rdev">') +
    [['', tr('Wszystkie')], ['tm6', 'Thermomix TM6'], ['af', 'Air fryer'], ['none', tr('Bez urządzeń')]].map((o) => `<option value="${o[0]}"${ku.dev === o[0] ? ' selected' : ''}>${tr(o[1])}</option>`).join('') + '</select></div>' +
    iFragment('<div class="field"><label for="rmeal" class="muted">Posiłek</label><select id="rmeal"><option value="">Wszystkie</option>') +
    MEALS.map((m) => `<option value="${m[0]}"${ku.meal === m[0] ? ' selected' : ''}>${tr(m[1])}</option>`).join('') + '</select></div></div>';
  h += `<div id="rlist" class="stack">${listHtml()}</div>`;
  return h;
}

// ---------- szczegóły przepisu ----------
function banner(c) {
  const kid = isKid();
  const bad = c.items.filter((x) => x.st === 'no').map((x) => x.ing.n);
  const lim = c.items.filter((x) => x.st === 'lim' && !x.ing.drobny).map((x) => x.ing.n);
  let h = '';
  if (c.st === 'no') h += `<div class="note warn">${kid ? tr('Są tu rzeczy, które teraz odpadają. Zapytaj rodzica.') : tr('Zakazane składniki: ') + esc(bad.join(', ')) + '.'}</div>`;
  else if (c.st === 'lim') h += `<div class="note warn">${kid ? tr('Są tu rzeczy „czasem i mało”.') : tr('Składniki w ograniczonych ilościach: ') + esc(lim.join(', ')) + '.'}</div>`;
  else h += `<div class="note">${kid ? tr('Ten przepis jest w porządku.') : tr('Wszystkie składniki są zgodne z zaleceniami.')}</div>`;
  if (c.fruit) h += iFragment('<div class="note warn">Są tu owoce. Jedz je tylko do godziny 16:00.</div>');
  if (!kid && c.unk) h += iHtml`<p class="muted">${c.unk} składników spoza listy zaleceń. Sprawdź z dietetykiem albo po składzie.</p>`;
  if (!kid && c.items.some((x) => x.amb)) h += iFragment('<p class="muted">Część składników pasuje do kilku pozycji z listy. Pokazano ostrożniejszą ocenę.</p>');
  return h;
}

function ingList(r, c) {
  const f = ku.port / r.porcje;
  return '<ul class="ing">' + c.items.map((x) => {
    const q = x.ing.q == null ? '' : quantityLabel(x.ing.q * f, x.ing.u) + ' ';
    const mark = x.st === 'neutral' || x.st === 'unk' ? '' : `<span class="pill ${x.st} tiny" title="${tr((isKid() ? LABEL_KID : LABEL)[x.st])}"><span aria-hidden="true">${MARK[x.st]}</span></span>`;
    return `<li><span>${mark}${esc(q + recipeText(r, x.ing.n))}</span></li>`;
  }).join('') + '</ul>';
}

function stepsHtml(r) {
  return '<ol class="steps">' + r.kroki.map((k) => `<li>${esc(recipeText(r, k.t))}` +
    (k.dev ? `<div class="row wrap"><span class="pill dev">${DEV[k.dev]}</span>${k.p ? `<strong>${esc(recipeText(r, k.p))}</strong>` : ''}</div>` : '') + '</li>').join('') + '</ol>';
}

function planBox(r, defMeal) {
  const pm = ku.pm || defMeal, pd = ku.pd || (ku.target ? ku.target.day : dayKey());
  const t = dayKey();
  const quick = [];
  for (let n = 0; n < 7; n++) {
    const iso = ZdsRecipes.dayAfter(t, n);
    quick.push([iso, n === 0 ? tr('Dziś') : n === 1 ? tr('Jutro') : dayShort(new Date(iso + 'T12:00:00').getDay()) + ' ' + iso.slice(8) + '.' + iso.slice(5, 7)]);
  }
  const mn = (MEALS.find((m) => m[0] === pm) || [])[1] || '';
  const dn = (quick.find((q) => q[0] === pd) || [0, pd.slice(8) + '.' + pd.slice(5, 7)])[1];
  const plural = ku.port === 1 ? tr('porcję') : ku.port < 5 ? 'porcje' : 'porcji';
  return iFragment('<div class="card planadd"><h2>Dodaj do planu</h2><div class="muted">Posiłek</div><div class="chips scroll">') +
    MEALS.map((m) => `<button type="button" class="chip" data-action="k-pm" data-v="${m[0]}" aria-pressed="${m[0] === pm}">${tr(m[1])}</button>`).join('') +
    iFragment('</div><div class="muted">Dzień</div><div class="chips scroll">') +
    quick.map((q) => `<button type="button" class="chip${isWeekend(q[0]) ? ' we' : ''}" data-action="k-pd" data-v="${q[0]}" aria-pressed="${q[0] === pd}">${q[1]}</button>`).join('') +
    iFragment('</div><div class="field"><label for="pday" class="muted">Inny dzień</label>') +
    `<input type="date" id="pday" value="${esc(pd)}"></div>` +
    iHtml`<button type="button" data-action="k-plan-add">Dodaj ${ku.port} ${plural}: ${esc(tr(mn))}, ${esc(dn)}</button></div>`;
}

function viewRecipe() {
  const r = rget(ku.rid);
  if (!r) { ku.rid = null; return viewRecipes(); }
  const c = ZdsRecipes.checkRecipe(ku.idx, r);
  const kid = isKid();
  const flash = ku.flash; ku.flash = '';
  const defMeal = (ku.target && ku.target.meal) || r.posilki[0] || 'ii';
  const mealOpts = (sel) => MEALS.map((m) => `<option value="${m[0]}"${m[0] === sel ? ' selected' : ''}>${tr(m[1])}</option>`).join('');
  let h = `<button type="button" class="ghost small" data-action="k-back">← ${kid ? tr('Wszystkie dania') : tr('Wszystkie przepisy')}</button>` +
    (!kid && typeof wantNote === 'function' ? wantNote() : '') +
    `<h1>${esc(recipeText(r, r.name))}</h1>` + (flash ? `<div class="note">${esc(flash)}</div>` : '') + (kid && typeof wantBox === 'function' ? wantBox(r) : '');
  h += `<p class="muted">${esc(recipeText(r, r.opis || ''))}</p>` +
    iHtml`<div class="row wrap">${pillSt(c.st)}${devPills(r)}<span class="muted">${r.czas} min${allowEnergy() && !kid && r.kcal ? tr(' · ok. ') + r.kcal + tr(' kcal na porcję (szac.)') : ''}</span></div>` +
    banner(c) + igNote(r) + (kid ? '' : planBox(r, defMeal)) +
    iHtml`<div class="card"><div class="row sb"><h2>Składniki</h2><div class="row"><button type="button" class="small ghost" data-action="k-port" data-d="-1" aria-label="Mniej porcji">−</button>` +
    iHtml`<strong>${ku.port} ${ku.port === 1 ? 'porcja' : ku.port < 5 ? 'porcje' : 'porcji'}</strong><button type="button" class="small ghost" data-action="k-port" data-d="1" aria-label="Więcej porcji">+</button></div></div>` +
    ingList(r, c) + '</div>' +
    iHtml`<div class="card"><h2>Przygotowanie</h2>${stepsHtml(r)}<button type="button" data-action="k-cook">Gotuj krok po kroku</button></div>` +
    (r.uwagi ? `<p class="muted">${esc(recipeText(r, r.uwagi))}</p>` : '') +
    (kid ? '' : iFragment('<div class="card"><h2>Zjedzone dziś</h2><div class="field">') +
    iHtml`<label for="lmeal" class="muted">Do którego posiłku (1 porcja)</label><select id="lmeal">${mealOpts(r.posilki[0] || 'ii')}</select></div>` +
    iFragment('<button type="button" class="ghost" data-action="k-log">Zapisz w dzienniku</button></div>'));
  if (!kid && String(r.id).startsWith('c-')) h += iFragment('<button type="button" class="ghost" data-action="k-del">Usuń ten przepis</button>');
  return h;
}

// ---------- tryb gotowania ----------
function viewCook() {
  const r = rget(ku.cook.rid);
  if (!r) { ku.cook = null; return viewRecipes(); }
  const i = ku.cook.i, n = r.kroki.length, k = r.kroki[i];
  const running = ku.timer && ku.timer.rid === r.id && ku.timer.i === i;
  let h = iHtml`<div class="row sb"><button type="button" class="ghost small" data-action="k-cook-exit">Zamknij</button><span class="muted">Krok ${i + 1} z ${n}</span></div>` +
    `<div class="bar"><i style="width:${Math.round(((i + 1) / n) * 100)}%"></i></div><h2>${esc(recipeText(r, r.name))}</h2>` +
    `<div class="card cookstep"><p class="cooktext">${esc(recipeText(r, k.t))}</p>` +
    (k.dev ? `<div class="row wrap"><span class="pill dev">${DEV[k.dev]}</span>${k.p ? `<strong class="cookparam">${esc(recipeText(r, k.p))}</strong>` : ''}</div>` : '');
  if (k.timer) {
    h += running
      ? iHtml`<div class="row sb"><span id="tmr" class="big">${fmtT(Math.max(0, Math.round((ku.timer.end - Date.now()) / 1000)))}</span><button type="button" class="ghost" data-action="k-timer-stop">Stop</button></div>`
      : iHtml`<button type="button" data-action="k-timer" data-s="${k.timer}">Start timera ${fmtT(k.timer)}</button>`;
  }
  h += '</div><div class="row">' +
    iHtml`<button type="button" class="ghost" data-action="k-prev"${i === 0 ? ' disabled' : ''}>Wstecz</button>` +
    (i < n - 1 ? iFragment('<button type="button" data-action="k-next">Dalej</button>') : iFragment('<button type="button" data-action="k-cook-exit">Smacznego!</button>')) + '</div>' +
    iHtml`<details class="card"><summary>Składniki (${ku.port} porcji)</summary>${ingList(r, ZdsRecipes.checkRecipe(ku.idx, r))}</details>` +
    iFragment('<p class="muted">Ekran zostaje włączony na czas gotowania, jeśli telefon na to pozwala.</p>');
  return h;
}

async function wakeOn() {
  try { if (navigator.wakeLock && !ku.wake) ku.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* bez blokady ekranu */ }
}
function wakeOff() {
  try { if (ku.wake) ku.wake.release(); } catch (e) { /* ignoruj */ }
  ku.wake = null;
}

function alarm() {
  try { if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]); } catch (e) { /* bez wibracji */ }
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const ctx = new A();
    for (let n = 0; n < 3; n++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = 880; g.gain.value = 0.15;
      o.start(ctx.currentTime + n * 0.5); o.stop(ctx.currentTime + n * 0.5 + 0.25);
    }
  } catch (e) { /* bez dźwięku */ }
}

function tick() {
  if (!ku.timer) return;
  const left = Math.max(0, Math.round((ku.timer.end - Date.now()) / 1000));
  const el = typeof document !== 'undefined' && document.getElementById('tmr');
  if (el) el.textContent = left > 0 ? fmtT(left) : tr('Gotowe!');
  if (left <= 0 && !ku.timer.done) { ku.timer.done = true; alarm(); }
}
if (typeof document !== 'undefined') setInterval(tick, 500);

// ---------- napoje (karta na ekranie Dziś) ----------
function drinksCard() {
  const d = day(), kid = cur().role === 'dziecko';
  const opts = ku.drinks.filter((x) => x.dla === 'wszyscy' || !kid);
  const list = d.drinks || [];
  const total = list.reduce((a, x) => a + (Number(x.ml) || 0), 0);
  const cups = list.filter((x) => (ku.drinks.find((o) => o.id === x.id) || {}).kawa).length;
  let h = iHtml`<div class="card drinks"><div class="row sb"><h2>Inne napoje</h2><span class="muted">${total ? total + ' ml' : tr('jeszcze nic')}</span></div>` +
    iFragment('<p class="muted">Woda liczy się osobno do celu 2 l. Tu dopisz herbatę, napar, sok albo kefir.</p>') +
    '<div class="chips scroll">' + opts.map((o) => `<button type="button" class="chip" data-action="k-drink" data-id="${esc(o.id)}">+ ${esc(tr(o.name))}</button>`).join('') + '</div>';
  h += iFragment('<form data-drink="1" class="kidform"><label class="sr" for="dn">Co piłeś?</label><input type="text" id="dn" placeholder="Wpisz, co piłeś" required autocomplete="off">') +
    iFragment('<label class="sr" for="dml">ml</label><input type="number" id="dml" value="250" min="10" max="3000" step="10" inputmode="numeric"><button type="submit" class="small">Dodaj</button></form>');
  if (list.length) {
    h += '<ul class="drinklist">' + list.map((x, i) => {
      const o = ku.drinks.find((y) => y.id === x.id);
      const pill = o && o.rule ? pillSt(ZdsRecipes.matchRule(ku.idx, o.rule) ? ZdsRecipes.matchRule(ku.idx, o.rule).st : 'ok') : itemPill(x.name);
      return iHtml`<li class="${x.kid ? 'kiditem' : ''}"><span>${esc(o ? tr(x.name) : x.name)} <span class="muted">${esc(x.ml)} ml</span></span><span class="li-end">${pill}` +
        iHtml`<button type="button" class="small ghost" data-action="k-drink-del" data-i="${i}" aria-label="Usuń ${esc(x.name)}">✕</button></span></li>`;
    }).join('') + '</ul>';
  }
  if (!kid && cups) {
    h += iHtml`<div class="note">Kawa dziś: ${cups}. Ogólna wskazówka dla zdrowych dorosłych to do ok. 400 mg kofeiny dziennie, czyli około 3–4 filiżanek. W ciąży albo przy chorobach zapytaj lekarza.</div>`;
  }
  return h + '</div>';
}

// ---------- plan tygodnia ----------
function planEntries(from, n) {
  const out = [];
  for (let d = 0; d < n; d++) {
    const iso = ZdsRecipes.dayAfter(from, d);
    for (const [mk] of MEALS) for (const e of (state.plan[iso + '|' + mk] || [])) out.push(e);
  }
  return out;
}

const isWeekend = (iso) => { const g = new Date(iso + 'T12:00:00').getDay(); return g === 0 || g === 6; };
const pad2 = (n) => String(n).padStart(2, '0');
const capw = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function dayChip(iso) {
  const wd = dayShort(new Date(iso + 'T12:00:00').getDay());
  return `<span class="daylabel${isWeekend(iso) ? ' we' : ''}">${wd} · ${iso.slice(8)}.${iso.slice(5, 7)}</span>`;
}
function dayTitle(iso) {
  const t = dayKey();
  if (iso === t) return tr('Dziś');
  if (iso === ZdsRecipes.dayAfter(t, 1)) return tr('Jutro');
  return capw(new Date(iso + 'T12:00:00').toLocaleDateString(appLocale(), { weekday: 'long' }));
}

function customPlanForm(iso, mk) {
  return iHtml`<form class="cform" data-cplan="1" data-day="${iso}" data-meal="${mk}"><label class="sr" for="cdn">Nazwa dania</label>` +
    iFragment('<input type="text" id="cdn" placeholder="Nazwa dania" required autocomplete="off"><label class="sr" for="cdk">kcal</label>') +
    iFragment('<input type="number" id="cdk" placeholder="kcal" min="0" inputmode="numeric"><button type="submit" class="small">Dodaj</button></form>');
}

function dayCard(iso, alt) {
  const kid = isKid(), map = byIdMap();
  let kcal = 0, body = '';
  for (const [mk, mn, hr] of MEALS) {
    const es = state.plan[iso + '|' + mk] || [];
    body += `<div class="meal"><div class="row sb"><strong>${esc(tr(mn))} <span class="muted">${hr}</span></strong>` +
      (kid ? '' : iHtml`<span class="row"><button type="button" class="small ghost" data-action="k-pick" data-day="${iso}" data-meal="${mk}">+ Przepis</button>` +
        iHtml`<button type="button" class="small ghost" data-action="k-custom" data-day="${iso}" data-meal="${mk}">+ Własne</button></span>`) + '</div>';
    if (!kid && ku.custom && ku.custom.day === iso && ku.custom.meal === mk) body += customPlanForm(iso, mk);
    const items = es.map((e, i) => {
      const r = e.rid ? map[e.rid] : null;
      if (e.rid && !r) return '';
      const name = r ? recipeText(r, r.name) : e.name;
      kcal += r ? (r.kcal || 0) : (Number(e.kcal) || 0);
      const late = r && ZdsRecipes.checkRecipe(ku.idx, r).fruit && (mk === 'przekaska' || mk === 'kolacja');
      const label = r && !kid ? `<button type="button" class="linkish" data-action="k-open" data-id="${esc(r.id)}">${esc(name)}</button> <span class="muted">× ${e.portions}</span>`
        : r ? `<span>${esc(name)}</span>` : `<span>${esc(name)}</span>${allowEnergy() && !kid && e.kcal ? iHtml` <span class="muted">· ${esc(e.kcal)} kcal</span>` : ''}`;
      return `<li><span>${label}${late ? iFragment('<br><span class="inline-warn">Owoce po 16:00 nie są zalecane</span>') : ''}</span>` +
        (kid ? '' : iHtml`<button type="button" class="small ghost" data-action="k-plan-rm" data-day="${iso}" data-meal="${mk}" data-i="${i}" aria-label="Usuń z planu">×</button>`) + '</li>';
    }).join('');
    if (items) body += `<ul>${items}</ul>`;
    body += '</div>';
  }
  return `<div class="card daycard${isWeekend(iso) ? ' we' : ''}${alt ? ' alt' : ''}"><div class="row sb"><div class="row"><h2>${esc(dayTitle(iso))}</h2>${dayChip(iso)}${typeof coinMark === 'function' ? coinMark(iso) : ''}</div>` +
    (allowEnergy() && !kid && kcal ? iHtml`<span class="muted">ok. ${kcal} kcal${cur().kcal ? tr(' z ') + cur().kcal : ''}</span>` : '') + `</div>${typeof coinDayBox === 'function' ? coinDayBox(iso) : ''}${body}</div>`;
}

function viewMonth() {
  const [y, m] = ku.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), lead = (first.getDay() + 6) % 7, total = new Date(y, m, 0).getDate();
  const today = dayKey();
  if (!ku.sel || ku.sel.slice(0, 7) !== ku.month) ku.sel = today.slice(0, 7) === ku.month ? today : ku.month + '-01';
  let h = iFragment('<div class="row sb"><button type="button" class="small ghost" data-action="k-mon" data-d="-1" aria-label="Poprzedni miesiąc">‹</button>') +
    `<strong>${esc(capw(first.toLocaleDateString(appLocale(), { month: 'long', year: 'numeric' })))}</strong>` +
    iFragment('<button type="button" class="small ghost" data-action="k-mon" data-d="1" aria-label="Następny miesiąc">›</button></div>');
  h += iFragment('<div class="month" role="group" aria-label="Kalendarz planu">') + ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].map((n, i) => `<span class="mh${i > 4 ? ' we' : ''}">${n}</span>`).join('');
  for (let i = 0; i < lead; i++) h += '<span></span>';
  for (let d = 1; d <= total; d++) {
    const iso = `${y}-${pad2(m)}-${pad2(d)}`;
    const marks = MEALS.map(([mk]) => ((state.plan[iso + '|' + mk] || []).length ? '<i class="on"></i>' : '<i></i>')).join('');
    const n = MEALS.reduce((a, [mk]) => a + (state.plan[iso + '|' + mk] || []).length, 0);
    h += iHtml`<button type="button" class="daycell${isWeekend(iso) ? ' we' : ''}${iso === today ? ' today' : ''}" data-action="k-day" data-day="${iso}" aria-pressed="${iso === ku.sel}" ` +
      iHtml`aria-label="${d}. ${esc(first.toLocaleDateString(appLocale(), { month: 'long' }))}, w planie: ${n}"><b>${d}</b><span class="dots">${marks}</span>${typeof coinMark === 'function' ? coinMark(iso) : ''}</button>`;
  }
  return h + '</div>' + dayCard(ku.sel);
}

function viewPlan() {
  const kid = isKid();
  if (kid && ku.sub === 'zakupy') ku.sub = 'plan';
  let h = iFragment('<h1>Plan</h1><div class="row seg">') +
    [['plan', tr('Tydzień')], ['month', tr('Miesiąc')]].concat(kid ? [] : [['zakupy', tr('Zakupy')]]).map((o) => `<button type="button" class="ghost" data-action="k-sub" data-v="${o[0]}" aria-pressed="${ku.sub === o[0]}">${tr(o[1])}</button>`).join('') + '</div>';
  if (ku.sub === 'zakupy') return h + viewShop();
  if (ku.sub === 'month') return h + viewMonth();
  const start = ZdsRecipes.dayAfter(dayKey(), ku.weekOff * 7);
  h += iFragment('<div class="row sb"><button type="button" class="small ghost" data-action="k-wk" data-d="-1" aria-label="Poprzedni tydzień">‹</button>') +
    `<span class="row"><strong>${start.slice(8)}.${start.slice(5, 7)} – ${ZdsRecipes.dayAfter(start, 6).slice(8)}.${ZdsRecipes.dayAfter(start, 6).slice(5, 7)}</strong>` +
    (ku.weekOff ? iFragment('<button type="button" class="small ghost" data-action="k-wk" data-d="0">Dziś</button>') : '') + '</span>' +
    iFragment('<button type="button" class="small ghost" data-action="k-wk" data-d="1" aria-label="Następny tydzień">›</button></div>');
  for (let n = 0; n < 7; n++) h += dayCard(ZdsRecipes.dayAfter(start, n), n % 2 === 1);
  return h;
}

// ---------- lista zakupów ----------
function shopData() {
  const entries = planEntries(dayKey(), ku.days);
  const list = ZdsRecipes.shoppingList(ku.idx, entries, byIdMap());
  const pantry = new Set((state.pantry || []).map(ZdsRecipes.norm));
  return { list, pantry, entries };
}

function shopText() {
  const { list, pantry } = shopData();
  const open = list.filter((x) => !pantry.has(ZdsRecipes.norm(x.name)) && !state.shop.checked[x.key]);
  let t = tr('Lista zakupów:\n'), sec = '';
  for (const x of open) {
    if (x.section !== sec) { sec = x.section; t += '\n' + tr(sec) + '\n'; }
    t += '- ' + tr(x.name) + (x.qty ? ' ' + quantityLabel(x.qty, x.unit, true) : '') + '\n';
  }
  return t;
}

function viewShop() {
  const { list, pantry, entries } = shopData();
  let h = iHtml`<div class="field"><label for="sdays" class="muted">Zakres planu</label><select id="sdays">` +
    [[1, tr('Tylko dziś')], [3, tr('3 dni')], [7, tr('7 dni')]].map((o) => `<option value="${o[0]}"${ku.days === o[0] ? ' selected' : ''}>${tr(o[1])}</option>`).join('') + '</select></div>';
  if (!entries.length) return h + iFragment('<p class="muted">W planie nic nie ma. Dodaj przepisy w zakładce Przepisy, a lista zakupów policzy się sama.</p>');
  const row = (x, have) => {
    const done = state.shop.checked[x.key];
    return iHtml`<div class="shop${done ? ' is-done' : ''}"><button type="button" class="chk ghost" data-action="k-check" data-k="${esc(x.key)}" aria-pressed="${Boolean(done)}" aria-label="Kupione">${done ? '✓' : ''}</button>` +
      `<span class="shopname">${esc(tr(x.name))}${x.qty ? ' <span class="muted">' + esc(quantityLabel(x.qty, x.unit, true)) + '</span>' : ''}</span>` +
      `<button type="button" class="small ghost" data-action="k-pantry" data-n="${esc(x.name)}">${have ? tr('Nie mam') : tr('Mam')}</button></div>`;
  };
  const need = list.filter((x) => !pantry.has(ZdsRecipes.norm(x.name)));
  const have = list.filter((x) => pantry.has(ZdsRecipes.norm(x.name)));
  let sec = '';
  h += '<div class="card">';
  for (const x of need) {
    if (x.section !== sec) { sec = x.section; h += `<h2 class="sec">${esc(tr(sec))}</h2>`; }
    h += row(x, false);
  }
  h += '</div>';
  if (have.length) h += iFragment('<div class="card"><h2 class="sec">Mam w domu</h2>') + have.map((x) => row(x, true)).join('') + '</div>';
  h += iFragment('<div class="row wrap"><button type="button" data-action="k-copy">Kopiuj listę</button><button type="button" class="ghost" data-action="k-clear">Wyczyść zaznaczenia</button></div>') +
    iFragment('<p class="muted">„Mam” zapamiętuje produkt jako zapas w domu, więc następnym razem nie trafi na listę.</p>');
  return h;
}

// ---------- akcje ----------
function kAction(a, t) {
  // Dziecko: tylko przeglądanie przepisów i prośby o danie, bez edycji i planowania.
  const KID_OK = ['k-drink', 'k-drink-del', 'k-open', 'k-back', 'k-kat', 'k-diet', 'k-port', 'k-cook', 'k-prev', 'k-next', 'k-cook-exit', 'k-timer', 'k-timer-stop', 'k-want', 'k-want-cancel', 'k-wd', 'k-wm'];
  if (isKid() && !KID_OK.includes(a)) return;
  if (a.startsWith('k-w') && typeof wantAction === 'function' && wantAction(a, t)) { render(); return; }
  const top = () => { try { window.scrollTo(0, 0); } catch (e) { /* brak okna */ } };
  switch (a) {
    case 'k-open': {
      const r = rget(t.dataset.id);
      if (!r) return;
      ku.rid = r.id; ku.cook = null; ku.port = r.porcje; ku.pm = null; ku.pd = null; tab = 'przepisy'; top(); break;
    }
    case 'k-back': ku.rid = null; ku.reqFor = null; top(); break;
    case 'k-untarget': ku.target = null; break;
    case 'k-port': ku.port = Math.min(12, Math.max(1, ku.port + Number(t.dataset.d))); break;
    case 'k-cook': ku.cook = { rid: ku.rid, i: 0 }; wakeOn(); top(); break;
    case 'k-prev': ku.cook.i = Math.max(0, ku.cook.i - 1); break;
    case 'k-next': { const r = rget(ku.cook.rid); ku.cook.i = Math.min(r.kroki.length - 1, ku.cook.i + 1); break; }
    case 'k-cook-exit': ku.cook = null; ku.timer = null; wakeOff(); top(); break;
    case 'k-timer': ku.timer = { rid: ku.cook.rid, i: ku.cook.i, end: Date.now() + Number(t.dataset.s) * 1000, done: false }; break;
    case 'k-timer-stop': ku.timer = null; break;
    case 'k-pm': ku.pm = t.dataset.v; break;
    case 'k-pd': ku.pd = t.dataset.v; break;
    case 'k-plan-add': {
      const dayv = $('#pday').value || ku.pd || dayKey();
      const key = dayv + '|' + (ku.pm || (ku.target && ku.target.meal) || (rget(ku.rid).posilki[0]) || 'ii');
      (state.plan[key] = state.plan[key] || []).push({ rid: ku.rid, portions: ku.port });
      if (typeof wantMarkAdded === 'function') wantMarkAdded(dayv, key.split('|')[1]);
      ku.sel = dayv; ku.month = dayv.slice(0, 7); ku.pm = null; ku.pd = null;
      if (ku.target) { ku.target = null; ku.rid = null; tab = 'plan'; top(); } else { top(); ku.flash = dayv === dayKey() ? tr('Dodano do planu na dziś. Danie widać już w zakładce Dziś.') : tr('Dodano do planu: ') + dayv.slice(8) + '.' + dayv.slice(5, 7) + '.'; }
      save(); break;
    }
    case 'k-plan-rm': {
      const key = t.dataset.day + '|' + t.dataset.meal;
      (state.plan[key] || []).splice(Number(t.dataset.i), 1);
      if (!state.plan[key].length) delete state.plan[key];
      save(); break;
    }
    case 'k-pick': ku.target = { day: t.dataset.day, meal: t.dataset.meal }; ku.custom = null; ku.meal = t.dataset.meal; ku.rid = null; ku.cook = null; tab = 'przepisy'; top(); break;
    case 'k-log': {
      const r = rget(ku.rid);
      const d = day();
      meal(d, $('#lmeal').value).items.push({ name: r.name, kcal: r.kcal || 0 });
      d.u = Date.now();
      ku.flash = tr('Zapisano w dzienniku.'); save(); break;
    }
    case 'k-kat': ku.kat = t.dataset.v; break;
    case 'k-diet': ku.diet = t.dataset.v; break;
    case 'k-drink': {
      const dr = ku.drinks.find((x) => x.id === t.dataset.id);
      if (!dr) return;
      const d = day();
      const x = { id: dr.id, name: dr.name, ml: dr.ml };
      if (isKid()) x.kid = true;
      (d.drinks = d.drinks || []).push(x);
      d.u = Date.now(); save(); break;
    }
    case 'k-drink-del': {
      const d = day();
      (d.drinks || []).splice(Number(t.dataset.i), 1);
      d.u = Date.now(); save(); break;
    }
    case 'k-sub': ku.sub = t.dataset.v; break;
    case 'k-wk': ku.weekOff = t.dataset.d === '0' ? 0 : ku.weekOff + Number(t.dataset.d); break;
    case 'k-mon': {
      const [y, m] = ku.month.split('-').map(Number);
      const dt = new Date(y, m - 1 + Number(t.dataset.d), 1);
      ku.month = dt.getFullYear() + '-' + pad2(dt.getMonth() + 1); ku.sel = ''; break;
    }
    case 'k-day': ku.sel = t.dataset.day; break;
    case 'k-custom': {
      const same = ku.custom && ku.custom.day === t.dataset.day && ku.custom.meal === t.dataset.meal;
      ku.custom = same ? null : { day: t.dataset.day, meal: t.dataset.meal }; break;
    }
    case 'k-check': state.shop.checked[t.dataset.k] = !state.shop.checked[t.dataset.k]; save(); break;
    case 'k-pantry': {
      const n = t.dataset.n, nn = ZdsRecipes.norm(n);
      const has = state.pantry.some((x) => ZdsRecipes.norm(x) === nn);
      state.pantry = has ? state.pantry.filter((x) => ZdsRecipes.norm(x) !== nn) : state.pantry.concat(n);
      save(); break;
    }
    case 'k-clear': state.shop.checked = {}; save(); break;
    case 'k-copy': {
      const txt = shopText();
      const done = () => alert(tr('Lista skopiowana.'));
      if (navigator.share) navigator.share({ text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, () => prompt(tr('Skopiuj listę:'), txt));
      else prompt(tr('Skopiuj listę:'), txt);
      return;
    }
    case 'k-form': ku.form = !ku.form; break;
    case 'k-del': {
      if (!confirm(tr('Usunąć ten przepis?'))) return;
      state.recipes = state.recipes.filter((r) => r.id !== ku.rid);
      for (const k of Object.keys(state.plan)) { state.plan[k] = state.plan[k].filter((e) => e.rid !== ku.rid); if (!state.plan[k].length) delete state.plan[k]; }
      ku.rid = null; save(); break;
    }
    default: return;
  }
  render();
}

function kSubmitCustom(f) {
  if (isKid()) return;
  const name = f.querySelector('input[type=text]').value.trim();
  const kc = f.querySelector('input[type=number]').value;
  if (!name) return;
  const key = f.dataset.day + '|' + f.dataset.meal;
  (state.plan[key] = state.plan[key] || []).push({ name, kcal: kc === '' ? 0 : Math.max(0, Number(kc)), portions: 1 });
  ku.custom = null; ku.sel = f.dataset.day;
  save(); render();
}

function kSubmitRecipe(f) {
  if (isKid()) return;
  const v = (id) => f.querySelector('#' + id).value;
  const lines = (id) => v(id).split('\n').map((s) => s.trim()).filter(Boolean);
  const name = v('cn').trim();
  const skl = lines('ci').map((l) => {
    const p = ZdsRecipes.parseLine(l);
    const ing = { n: p.n, q: p.q, u: p.u };
    if (/^woda$/i.test(p.n)) ing.neutral = true;
    if (/^(sól|pieprz)/i.test(p.n)) ing.drobny = true;
    ing.s = ZdsRecipes.guessSection(ku.idx, ing);
    return ing;
  });
  const kroki = lines('cs').map((t) => ({ t }));
  if (!name || !skl.length || !kroki.length) return alert(tr('Podaj nazwę, składniki i kroki.'));
  const r = {
    id: 'c-' + uid(), name, posilki: [v('cm')], porcje: Math.max(1, Number(v('cp')) || 1), czas: Math.max(1, Number(v('ct')) || 10),
    urz: v('cu') ? [v('cu')] : [], kcal: 0, opis: tr('Własny przepis.'), skladniki: skl, kroki,
  };
  state.recipes.push(r);
  ku.form = false; ku.rid = r.id; ku.port = r.porcje; ku.flash = tr('Przepis zapisany. Sprawdź ocenę składników poniżej.');
  save(); render();
}

if (typeof module !== 'undefined') module.exports = { ku };
