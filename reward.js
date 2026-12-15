// Monetki motywacyjne: za każdy dzień, w którym dziecko trzyma się zasad, dostaje monetę (domyślnie 2 zł).
// Ustawienia nagrody są wspólne dla rodziny (synchronizują się razem z profilami).
/* global state, MEALS, WATER_GOAL, GLASS_ML, dayKey, ZdsRecipes, ku, esc, isKid, save, render */

const RW_DEF = { perDay: 2, bonus: 5, crit: { meals: true, water: true, clean: true, move: true, photo: false }, paid: 0, start: '',
  mealsMin: 5, waterMin: 8, moveMin: 30, swapOn: true, swapMove: 60, swapMeals: 1, manual: {} };
function rw() {
  const r = state.reward || (state.reward = {});
  for (const k of Object.keys(RW_DEF)) if (r[k] === undefined) r[k] = k === 'crit' ? Object.assign({}, RW_DEF.crit) : RW_DEF[k];
  for (const k of Object.keys(RW_DEF.crit)) if (r.crit[k] === undefined) r.crit[k] = RW_DEF.crit[k];
  if (!r.start) r.start = dayKey();
  return r;
}
const kidProfile = () => state.profiles.find((p) => p.role === 'dziecko') || state.profiles[0];
const monday = (iso) => { const g = new Date(iso + 'T12:00:00').getDay(); return ZdsRecipes.dayAfter(iso, -((g + 6) % 7)); };

// Co jest spełnione danego dnia, a czego brakuje.
function dayCheck(pid, iso) {
  const r = rw(), d = state.days[iso + '|' + pid] || { meals: {}, water: 0 };
  const done = MEALS.filter(([k]) => d.meals[k] && d.meals[k].done).length;
  const water = (d.water || 0);
  let bad = false, photos = 0;
  for (const [k] of MEALS) {
    const m = d.meals[k]; if (!m) continue;
    photos += (Array.isArray(m.photos) ? m.photos.length : m.photo ? 1 : 0);
    for (const it of m.items || []) {
      if (it.prop) continue;
      const x = ku && ku.idx ? ZdsRecipes.matchRule(ku.idx, it.name) : null;
      if (x && x.st === 'no' && !x.amb) bad = true;
    }
  }
  const move = (d.activities || []).reduce((a, x) => a + (Number(x.min) || 0), 0);
  const steps = [];
  const left = MEALS.length - done, pl = left === 1 ? tr('posiłek') : left < 5 ? tr('posiłki') : tr('posiłków');
  const litres = String(Math.round((WATER_GOAL - water) * GLASS_ML / 10) / 100).replace('.', ',');
  // Zamiana: dużo ruchu pozwala opuścić posiłek (np. śniadanie), jeśli rodzic tak ustawi.
  const swapped = r.swapOn && move >= r.swapMove;
  const need = Math.max(1, Math.min(MEALS.length, r.mealsMin - (swapped ? r.swapMeals : 0)));
  const leftN = Math.max(0, need - done), plN = leftN === 1 ? tr('posiłek') : leftN < 5 ? tr('posiłki') : tr('posiłków');
  const wl = String(Math.round(Math.max(0, r.waterMin - water) * GLASS_ML / 10) / 100).replace('.', ',');
  if (r.crit.meals) steps.push({ ok: done >= need, label: `${need} ${need === 1 ? tr('posiłek') : need < 5 ? tr('posiłki') : tr('posiłków')}${swapped ? tr(' (ruch zamiast posiłku)') : ''}`, miss: `${leftN} ${plN}` });
  if (r.crit.water) steps.push({ ok: water >= r.waterMin, label: iMessage`${String(r.waterMin * GLASS_ML / 1000).replace('.', ',')} l wody`, miss: iMessage`${wl} l wody` });
  if (r.crit.clean) steps.push({ ok: !bad, label: tr('nic zakazanego'), miss: tr('coś zakazanego w posiłkach') });
  if (r.crit.move) steps.push({ ok: move >= r.moveMin, label: iMessage`ruch ${r.moveMin} min`, miss: iMessage`${Math.max(0, r.moveMin - move)} min ruchu` });
  if (r.crit.photo) steps.push({ ok: photos > 0, label: tr('zdjęcie dania'), miss: tr('zdjęcie dania') });
  const personal = typeof VITAUP !== 'undefined' && VITAUP && state.fam?.role === 'rodzic' && pid === state.meId;
  const manual = !personal && Boolean(r.manual && r.manual[iso]);
  const rules = steps.length > 0 && steps.every((s) => s.ok);
  return { good: rules || manual, manual: manual && !rules, steps, any: done > 0 || water > 0 || move > 0 };
}

function weekCoins(pid) {
  const t = dayKey(), m = monday(t), names = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];
  return names.map((label, i) => {
    const iso = ZdsRecipes.dayAfter(m, i);
    const st = iso > t ? 'future' : dayCheck(pid, iso).good ? 'on' : iso === t ? 'today' : 'miss';
    return { iso, label, st };
  });
}

function coinColumn(d) {
  const r = rw(), p = state.profiles.find((x) => x.id === state.current);
  const coins = weekCoins(p.id), n = coins.filter((c) => c.st === 'on').length;
  return iHtml`<div class="coinvial" role="img" aria-label="Monetki w tym tygodniu: ${n} z 7, ${n * r.perDay} zł">` +
    coins.map((c) => `<span class="coinwrap"><i class="coin ${c.st}" title="${tr(c.label)} ${c.iso.slice(8)}.${c.iso.slice(5, 7)}">${c.st === 'on' || c.st === 'today' ? r.perDay + iFragment('<small>★</small>') : ''}</i><b>${tr(c.label)}</b></span>`).join('') + '</div>';
}

function todayCoinCard() {
  const r = rw(), p = state.profiles.find((x) => x.id === state.current), c = dayCheck(p.id, dayKey());
  if (!c.steps.length) return '';
  const miss = c.steps.filter((s) => !s.ok);
  if (!miss.length) return iHtml`<div class="coincard won"><i class="coin on big">${r.perDay}<small>★</small></i><div><strong>Dzisiejsza moneta zdobyta!</strong><span>+${r.perDay} zł do skarbonki. Brawo!</span></div></div>`;
  return iHtml`<div class="coincard"><i class="coin today big">${r.perDay}<small>★</small></i><div><strong>Dzisiejsza moneta: jeszcze ${miss.length} ${miss.length === 1 ? 'krok' : 'kroki'}</strong>` +
    `<span>${miss.map((s) => esc(s.miss)).join(' · ')}</span></div></div>`;
}

// Zarobki od początku (minus wypłacone), z bonusem za pełny tydzień.
function earnings(pid) {
  const r = rw(), t = dayKey();
  let days = 0, weeks = 0, total = 0, thisWeek = 0, month = 0;
  const wk = monday(t), mo = t.slice(0, 7);
  const from = [r.start, ...Object.keys(r.manual || {})].sort()[0];
  for (let iso = from; iso <= t; iso = ZdsRecipes.dayAfter(iso, 1)) {
    if (!dayCheck(pid, iso).good) continue;
    days++; total += r.perDay;
    if (iso >= wk) thisWeek += r.perDay;
    if (iso.slice(0, 7) === mo) month += r.perDay;
  }
  for (let m = monday(from); ZdsRecipes.dayAfter(m, 6) < t; m = ZdsRecipes.dayAfter(m, 7)) {
    let all = true; for (let i = 0; i < 7; i++) { const iso = ZdsRecipes.dayAfter(m, i); if (iso < from || !dayCheck(pid, iso).good) { all = false; break; } }
    if (all) { weeks++; total += r.bonus; if (ZdsRecipes.dayAfter(m, 6).slice(0, 7) === mo) month += r.bonus; }
  }
  return { days, weeks, total, toPay: Math.max(0, total - (r.paid || 0)), thisWeek, month };
}

// Księga nagród: kolejne monety dni i bonusy tygodniowe (+bonus za pełny tydzień pn–nd), po kolei w czasie.
// Wypłacona kwota (r.paid) pokrywa je od najstarszych, więc wiadomo, które monety są już wypłacone.
function rewardLedger(pid) {
  const r = rw(), t = dayKey();
  const key = pid + '|' + t + '|' + JSON.stringify(r) + '|' + Object.keys(state.days || {}).length;
  const c = rewardLedger._c; if (c && c.key === key && Date.now() - c.at < 250) return c.v;
  const e = earnings(pid);
  const from = [r.start, ...Object.keys(r.manual || {})].sort()[0];
  const ev = [];
  for (let iso = from; iso <= t; iso = ZdsRecipes.dayAfter(iso, 1)) if (dayCheck(pid, iso).good) ev.push({ iso, amt: Number(r.perDay) || 0, kind: 'day' });
  for (let m = monday(from); ZdsRecipes.dayAfter(m, 6) < t; m = ZdsRecipes.dayAfter(m, 7)) {
    let all = true; for (let i = 0; i < 7; i++) { const iso = ZdsRecipes.dayAfter(m, i); if (iso < from || !dayCheck(pid, iso).good) { all = false; break; } }
    if (all) ev.push({ iso: ZdsRecipes.dayAfter(m, 6), amt: Number(r.bonus) || 0, kind: 'bonus' });
  }
  ev.sort((a, b) => a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : a.kind === 'day' ? -1 : 1);
  const paid = Math.max(0, Number(r.paid) || 0), paidDays = new Set();
  let cum = 0;
  for (const x of ev) { cum += x.amt; if (paid > 0 && x.amt > 0 && cum <= paid + 1e-9 && x.kind === 'day') paidDays.add(x.iso); }
  const wk = monday(t); let weekGood = 0, weekLost = false;
  for (let i = 0; i < 7; i++) { const iso = ZdsRecipes.dayAfter(wk, i); if (iso > t) break; const ok = dayCheck(pid, iso).good; if (ok) weekGood++; else if (iso < t) weekLost = true; }
  const v = { ...e, paid, paidDays, bonus: Number(r.bonus) || 0, perDay: Number(r.perDay) || 0, weekGood, weekLost, bonuses: ev.filter((x) => x.kind === 'bonus') };
  rewardLedger._c = { key, at: Date.now(), v };
  return v;
}

function rewardCard() {
  const r = rw(), p = kidProfile(), e = earnings(p.id), t = dayKey();
  const last = []; for (let i = 1; i <= 5; i++) { const iso = ZdsRecipes.dayAfter(t, -i); if (iso < r.start) break; const c = dayCheck(p.id, iso); last.push({ iso, c }); }
  const C = [['meals', tr('posiłki oznaczone jako zjedzone')], ['water', 'woda'], ['clean', tr('nic zakazanego')], ['move', 'ruch'], ['photo', tr('zdjęcie dania')]];
  return iHtml`<div class="card rewardcard"><div class="rw-top"><span>${esc(p.name)} zarobił</span><strong>${e.toPay} zł</strong><em>do odebrania</em></div>` +
    iHtml`<div class="rw-kpis"><span><b>${e.thisWeek} zł</b>ten tydzień</span><span><b>${e.month} zł</b>ten miesiąc</span><span><b>${e.days}</b>dobrych dni</span></div>` +
    (e.toPay ? iHtml`<button type="button" class="rw-pay" data-action="rw-pay">Rozliczono ${e.toPay} zł: wyzeruj licznik</button>` : '') + '</div>' +
    iFragment('<div class="card"><h2>Zasady nagrody</h2><div class="grid">') +
    iHtml`<div class="field"><label for="rw-day" class="muted">Za dobry dzień (zł)</label><input type="number" id="rw-day" data-rw="perDay" min="0" max="100" step="0.5" inputmode="decimal" value="${r.perDay}"></div>` +
    iHtml`<div class="field"><label for="rw-bonus" class="muted">Bonus za 7 z 7 (zł)</label><input type="number" id="rw-bonus" data-rw="bonus" min="0" max="500" step="0.5" inputmode="decimal" value="${r.bonus}"></div></div>` +
    iFragment('<p class="muted small">Dzień się liczy, gdy:</p><div class="rw-crit">') +
    C.map(([k, n]) => `<label><input type="checkbox" data-rwc="${k}"${r.crit[k] ? ' checked' : ''}> ${n}</label>`).join('') + '</div>' +
    '<div class="rw-num">' +
    iHtml`<label>Posiłków co najmniej<select data-rw="mealsMin">${[3, 4, 5].map((v) => `<option${v === r.mealsMin ? ' selected' : ''}>${v}</option>`).join('')}</select></label>` +
    iHtml`<label>Wody co najmniej<select data-rw="waterMin">${[4, 5, 6, 7, 8].map((v) => iHtml`<option value="${v}"${v === r.waterMin ? ' selected' : ''}>${String(v * GLASS_ML / 1000).replace('.', ',')} l</option>`).join('')}</select></label>` +
    iHtml`<label>Ruchu co najmniej<select data-rw="moveMin">${[15, 20, 30, 45, 60].map((v) => iHtml`<option value="${v}"${v === r.moveMin ? ' selected' : ''}>${v} min</option>`).join('')}</select></label></div>` +
    iHtml`<label class="rw-swap"><input type="checkbox" data-rwc="_swap"${r.swapOn ? ' checked' : ''}> Ruch zamiast posiłku: jeśli ruchu jest co najmniej ` +
    iHtml`<select data-rw="swapMove">${[45, 60, 90, 120].map((v) => iHtml`<option value="${v}"${v === r.swapMove ? ' selected' : ''}>${v} min</option>`).join('')}</select>, wystarczy o ` +
    iHtml`<select data-rw="swapMeals">${[1, 2].map((v) => `<option value="${v}"${v === r.swapMeals ? ' selected' : ''}>${v}</option>`).join('')}</select> posiłek mniej (np. bez śniadania).</label>` +
    (last.length ? iFragment('<p class="muted small">Ostatnie dni</p><ul class="rw-last">') + last.map(({ iso, c }) => `<li><span>${iso.slice(8)}.${iso.slice(5, 7)}</span>` +
      (c.good ? iHtml`<b class="ok">+${r.perDay} zł · ${c.manual ? tr('przyznana ręcznie') : tr('wszystko spełnione')}</b>` : iHtml`<b class="no">0 zł · ${esc(c.steps.filter((s) => !s.ok).map((s) => s.label).join(', ') || tr('brak wpisów'))}</b>`) + '</li>').join('') + '</ul>' : '') +
    iFragment('<p class="muted small">Monetę za dowolny dzień możesz przyznać albo cofnąć w Planie: wybierz dzień w kalendarzu.</p>') +
    iHtml`<p class="muted small">Liczymy od ${r.start.slice(8)}.${r.start.slice(5, 7)}.${r.start.slice(0, 4)}. Ustawienia są wspólne dla całej rodziny.</p></div>`;
}

function rewardAction(a, t) {
  const r = rw();
  if (a === 'rw-grant') { const iso = t.dataset.day; r.manual = r.manual || {}; if (r.manual[iso]) delete r.manual[iso]; else r.manual[iso] = true; save(); render(); return true; }
  if (a === 'rw-pay') { r.paid = (r.paid || 0) + earnings(kidProfile().id).toPay; save(); render(); return true; }
  return false;
}
function rewardChange(t) {
  const r = rw();
  if (t.dataset.rw) { r[t.dataset.rw] = Math.max(0, Number(t.value) || 0); save(); render(); return true; }
  if (t.dataset.rwc === '_swap') { r.swapOn = t.checked; save(); render(); return true; }
  if (t.dataset.rwc) { r.crit[t.dataset.rwc] = t.checked; save(); render(); return true; }
  return false;
}

// Kalendarz: moneta przy dniu i przycisk przyznania wstecz (dla rodzica).
function coinMark(iso) {
  if (iso > dayKey()) return '';
  if (typeof VITAUP !== 'undefined' && VITAUP && vuOwnDay()) return vuEarned(iso) ? '<i class="coin on mini">★</i>' : '';
  const c = dayCheck(kidProfile().id, iso);
  if (!c.good) return '';
  const paidOut = rewardLedger(kidProfile().id).paidDays.has(iso);
  return iHtml`<i class="coin on mini${paidOut ? ' paid' : ''}" title="Moneta${c.manual ? tr(' (ręcznie)') : ''}${paidOut ? tr(' · rozliczona') : ''}">${rw().perDay}</i>`;
}
function coinDayBox(iso) {
  if (iso > dayKey()) return '';
  const r = rw(), p = kidProfile(), c = dayCheck(p.id, iso), kid = isKid();
  let h = '<div class="coinday">' + (c.good ? iHtml`<i class="coin on big">${r.perDay}<small>★</small></i><span><strong>Moneta ${c.manual ? tr('przyznana ręcznie') : 'zdobyta'}</strong>${esc(p.name)} +${r.perDay} zł</span>`
    : iHtml`<i class="coin miss big"></i><span><strong>Bez monety</strong>${esc(c.steps.filter((s) => !s.ok).map((s) => s.miss).join(' · ') || tr('brak wpisów'))}</span>`);
  if (!kid && (!c.good || c.manual)) h += `<button type="button" class="small ${c.manual ? 'ghost' : ''}" data-action="rw-grant" data-day="${iso}">${c.manual ? tr('Cofnij') : tr('Przyznaj monetę')}</button>`;
  return h + '</div>';
}
