// „Dania dla mnie”: dziecko przegląda przepisy (bez edycji) i prosi o danie. Rodzic widzi pomarańczową prośbę
// na górze Przepisów: może dodać danie do planu na wybrany dzień albo odpisać „dziś nie, innym razem”.
// Prośby jadą ze wspólnymi danymi rodziny (family_data → prof, wpisy „_w_<id>”).
/* global state, save, render, esc, cur, isKid, uid, su, runSync, ku, rget, MEALS, dayKey, mealName, dayLabel, ZdsRecipes, kidOf */

const wantMe = () => { const p = cur(); return p.remoteId || p.id; };
const wantsAll = () => Object.values(state.wants || {}).filter((w) => w && w.id && !w.del).sort((a, b) => b.t - a.t);
const wantsNew = () => wantsAll().filter((w) => w.status === 'new');
const wantsMine = () => wantsAll().filter((w) => w.kid === wantMe());
const wantsUnseenKid = () => wantsMine().filter((w) => w.status !== 'new' && !w.seen).length;
function wantPush() { save(); if (state.fam && su.session && !su.busy) runSync(true).catch(() => {}); }
const wantWhen = (w) => `${dayLabel(w.day)}${w.meal ? ', ' + mealName(w.meal).toLowerCase() : ''}`;

// ---------- dziecko ----------
function wantBox(r) {
  const open = wantsMine().find((w) => w.rid === r.id && w.status === 'new');
  if (open) return iHtml`<div class="card want"><h2>Prośba wysłana</h2><p>Czekasz na odpowiedź rodzica: ${esc(wantWhen(open))}.</p>` +
    iHtml`<button type="button" class="ghost small" data-action="k-want-cancel" data-id="${esc(open.id)}">Wycofaj prośbę</button></div>`;
  const pm = ku.wm || r.posilki[0] || 'obiad', pd = ku.wd || dayKey(), tom = ZdsRecipes.dayAfter(dayKey(), 1);
  return iFragment('<div class="card want"><h2>Chcę to danie</h2><p class="muted small">Rodzic dostanie prośbę i zdecyduje.</p>') +
    iFragment('<div class="muted small">Kiedy</div><div class="chips">') +
    [[dayKey(), tr('Dziś')], [tom, tr('Jutro')]].map(([v, l]) => `<button type="button" class="chip" data-action="k-wd" data-v="${v}" aria-pressed="${pd === v}">${l}</button>`).join('') +
    iFragment('</div><div class="muted small">Na który posiłek</div><div class="chips scroll">') +
    MEALS.map(([k, n]) => `<button type="button" class="chip" data-action="k-wm" data-v="${k}" aria-pressed="${pm === k}">${esc(tr(n))}</button>`).join('') +
    iHtml`</div><button type="button" class="wantbtn" data-action="k-want" data-id="${esc(r.id)}">Poproś o to danie</button></div>`;
}
function kidWantsHtml() {
  const list = wantsMine().slice(0, 6);
  if (!list.length) return iFragment('<p class="muted small">Wybierz danie i poproś rodzica. Tu zobaczysz odpowiedź.</p>');
  return iFragment('<div class="card wants-kid"><h2>Moje prośby</h2><ul>') + list.map((w) => {
    const st = w.status === 'added' ? iHtml`<span class="wst ok">✓ Rodzic dodał: ${esc(wantWhen({ day: w.aDay, meal: w.aMeal }))}</span>`
      : w.status === 'later' ? iHtml`<span class="wst later">Dziś nie, może innym razem${w.note ? ': ' + esc(w.note) : ''}</span>`
      : iHtml`<span class="wst wait">Czeka na rodzica (${esc(wantWhen(w))})</span>`;
    return `<li class="${w.status !== 'new' && !w.seen ? 'fresh' : ''}"><button type="button" class="linkish" data-action="k-open" data-id="${esc(w.rid)}">${esc(rget(w.rid) ? recipeText(rget(w.rid), w.rname) : w.rname)}</button>${st}</li>`;
  }).join('') + '</ul></div>';
}
function kidSawAnswers() {
  let ch = false;
  for (const w of wantsMine()) if (w.status !== 'new' && !w.seen) { w.seen = Date.now(); ch = true; }
  if (ch) wantPush();
}

// ---------- rodzic ----------
function parentWantsBanner() {
  const list = wantsNew();
  if (!list.length) return '';
  return list.map((w) => iHtml`<div class="wantbar" role="status"><div><strong>${esc(w.kidName || tr('Dziecko'))} chce danie:</strong> ${esc(rget(w.rid) ? recipeText(rget(w.rid), w.rname) : w.rname)}` +
    iHtml`<small>na ${esc(wantWhen(w))}</small></div><div class="row wrap">` +
    iHtml`<button type="button" class="small" data-action="k-want-open" data-id="${esc(w.id)}">Zobacz przepis</button>` +
    iHtml`<button type="button" class="small" data-action="k-want-add" data-id="${esc(w.id)}">Dodaj: ${esc(wantWhen(w))}</button>` +
    iHtml`<button type="button" class="small ghost" data-action="k-want-later" data-id="${esc(w.id)}">Dziś nie, innym razem</button></div></div>`).join('');
}
function wantPlanAdd(w, dayv, mealk, portions) {
  const key = dayv + '|' + mealk;
  (state.plan[key] = state.plan[key] || []).push({ rid: w.rid, portions: portions || 1 });
  Object.assign(w, { status: 'added', aDay: dayv, aMeal: mealk, aT: Date.now(), seen: 0 });
}
// wywoływane z k-plan-add, gdy rodzic przyszedł do przepisu z prośby
function wantMarkAdded(dayv, mealk) {
  const w = ku.reqFor && (state.wants || {})[ku.reqFor];
  if (!w || w.status !== 'new') return;
  Object.assign(w, { status: 'added', aDay: dayv, aMeal: mealk, aT: Date.now(), seen: 0 });
  ku.reqFor = null;
}
function wantNote() {
  const w = ku.reqFor && (state.wants || {})[ku.reqFor];
  if (!w || w.status !== 'new' || w.rid !== ku.rid) return '';
  return iHtml`<div class="wantbar"><div><strong>${esc(w.kidName || tr('Dziecko'))} prosi o to danie</strong><small>na ${esc(wantWhen(w))}. Ustawienia poniżej są już wybrane, możesz je zmienić.</small></div>` +
    iHtml`<div class="row wrap"><button type="button" class="small ghost" data-action="k-want-later" data-id="${esc(w.id)}">Dziś nie, innym razem</button></div></div>`;
}

function wantAction(a, t) {
  const w = t.dataset.id && (state.wants || {})[t.dataset.id];
  switch (a) {
    case 'k-wd': ku.wd = t.dataset.v; return true;
    case 'k-wm': ku.wm = t.dataset.v; return true;
    case 'k-want': {
      const r = rget(t.dataset.id); if (!r) return true;
      const p = cur(), id = uid() + Date.now().toString(36);
      state.wants = state.wants || {};
      state.wants[id] = { id, rid: r.id, rname: r.name, kid: wantMe(), kidName: p.nick || p.name, t: Date.now(), day: ku.wd || dayKey(), meal: ku.wm || r.posilki[0] || 'obiad', status: 'new' };
      ku.wd = null; ku.wm = null; ku.flash = tr('Wysłano prośbę do rodzica.');
      wantPush(); return true;
    }
    case 'k-want-cancel': if (w && w.kid === wantMe() && w.status === 'new') { state.wants[w.id] = { id: w.id, del: Date.now() }; wantPush(); } return true;
    case 'k-want-open': if (w) { ku.reqFor = w.id; ku.rid = w.rid; ku.cook = null; ku.port = 1; ku.pm = w.meal; ku.pd = w.day < dayKey() ? dayKey() : w.day; try { window.scrollTo(0, 0); } catch (e) { /* */ } } return true;
    case 'k-want-add': if (w && w.status === 'new') { const d = w.day < dayKey() ? dayKey() : w.day; wantPlanAdd(w, d, w.meal, 1); ku.flash = iMessage`Dodano ${w.rname}: ${wantWhen({ day: d, meal: w.meal })}.`; wantPush(); } return true;
    case 'k-want-later': if (w && w.status === 'new') { Object.assign(w, { status: 'later', aT: Date.now(), seen: 0 }); if (ku.reqFor === w.id) ku.reqFor = null; wantPush(); } return true;
    default: return false;
  }
}
