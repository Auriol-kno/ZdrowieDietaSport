// Statystyki dla rodzica: kalorie, ciągłość diety, woda, aktywność, jakość wpisów.
const st = { range: 14, to: null }; // to = ostatni dzień zakresu (null = dziś)

function ruleSt(name) {
  if (typeof ku === 'undefined' || !ku.idx) return null;
  const m = ZdsRecipes.matchRule(ku.idx, name);
  return m ? m.st : null;
}

// Kalorie dnia: wpisy z kcal w zjedzonych posiłkach; gdy posiłek zjedzony bez kcal, bierzemy kcal z planu (1 porcja).
function dayKcal(d, iso) {
  let t = 0, est = 0;
  const map = typeof byIdMap === 'function' ? byIdMap() : {};
  for (const [mk] of MEALS) {
    const m = d.meals[mk];
    if (!m) continue;
    const its = (m.items || []).filter((i) => counts(m, i));
    if (its.length) {
      for (const i of its) { if (Number(i.kcal)) t += Number(i.kcal); else { const e = estKcal(i.name); t += e; est += e; } }
      continue;
    }
    if (!m.done) continue;
    for (const e of (state.plan[iso + '|' + mk] || [])) t += e.rid ? ((map[e.rid] || {}).kcal || 0) : (Number(e.kcal) || 0);
  }
  dayKcal.est = est;
  return t;
}

function statsData(pid, n, end) {
  const out = [];
  const t = end && end <= dayKey() ? end : dayKey();
  for (let i = n - 1; i >= 0; i--) {
    const iso = ZdsRecipes.dayAfter(t, -i);
    const d = state.days[iso + '|' + pid] || null;
    const r = { iso, has: false, snacks: [], est: 0, kcal: 0, done: 0, water: 0, act: 0, items: 0, kid: 0, ok: 0, lim: 0, no: 0, unk: 0, bad: [] };
    if (d) {
      r.kcal = dayKcal(d, iso); r.est = dayKcal.est;
      r.water = (d.water || 0) * GLASS_ML;
      r.act = (d.activities || []).reduce((a, x) => a + (Number(x.min) || 0), 0);
      for (const [mk] of MEALS) {
        const m = d.meals[mk];
        if (!m) continue;
        if (m.done) r.done++;
        for (const it of m.items || []) {
          if (it.prop) continue;
          if (it.kid) r.snacks.push({ iso, mk, name: it.name, kcal: Number(it.kcal) || 0, est: Number(it.kcal) ? 0 : estKcal(it.name) });
          r.items++; if (it.kid) r.kid++;
          const s = ruleSt(it.name);
          if (s) r[s]++; else r.unk++;
          if (s === 'no') r.bad.push(it.name);
        }
      }
      for (const x of d.drinks || []) {
        if (x.kid) r.kid++;
        const s = ruleSt(x.name);
        if (s === 'no') { r.no++; r.bad.push(x.name); }
      }
      r.has = r.done > 0 || r.items > 0 || r.water > 0 || r.act > 0 || (d.drinks || []).length > 0;
    }
    r.good = r.done === MEALS.length && r.no === 0;
    out.push(r);
  }
  return out;
}

function streaks(rows) {
  let best = 0, run = 0;
  for (const r of rows) { run = r.good ? run + 1 : 0; best = Math.max(best, run); }
  let curr = 0;
  // dzisiejszy dzień jeszcze trwa, więc nie przerywa serii
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].good) curr++;
    else if (i === rows.length - 1) continue;
    else break;
  }
  return { best, curr };
}

function statsCard() {
  const p = cur(), rows = statsData(p.id, st.range, st.to), used = rows.filter((r) => r.has);
  const n = used.length || 1;
  const avg = (f) => Math.round(used.reduce((a, r) => a + f(r), 0) / n);
  const s = streaks(rows);
  const goal = p.kcal || 0;
  const inGoal = goal ? used.filter((r) => r.kcal && Math.abs(r.kcal - goal) <= goal * 0.1).length : 0;
  const mealsPct = used.length ? Math.round(used.reduce((a, r) => a + r.done, 0) / (used.length * MEALS.length) * 100) : 0;
  const waterDays = used.filter((r) => r.water >= WATER_GOAL * GLASS_ML).length;
  const actTot = rows.reduce((a, r) => a + r.act, 0), actDays = rows.filter((r) => r.act > 0).length;
  const q = rows.reduce((a, r) => ({ ok: a.ok + r.ok, lim: a.lim + r.lim, no: a.no + r.no, unk: a.unk + r.unk, kid: a.kid + r.kid }), { ok: 0, lim: 0, no: 0, unk: 0, kid: 0 });
  const bad = [...new Set(rows.flatMap((r) => r.bad))];
  const max = Math.max(goal * 1.2, ...rows.map((r) => r.kcal), 1);

  let h = iHtml`<div class="card stats"><div class="row sb"><h2>Statystyki: ${esc(p.name)}</h2></div><div class="chips">` +
    [7, 14, 30].map((v) => iHtml`<button type="button" class="chip" data-action="st-range" data-v="${v}" aria-pressed="${st.range === v && !st.to}">${v} dni</button>`).join('') + '</div>' +
    (typeof vuRangeCard === 'function' ? vuRangeCard() : '');
  if (!used.length) return h + iHtml`<p class="muted">Brak wpisów dla profilu ${esc(p.name)} w tym okresie. Zaznacz posiłki jako „Zjedzone”, dopisz wodę, napoje albo aktywność w zakładce Dziś, a statystyki pojawią się od razu. Profil zmienisz wyżej w „Kto korzysta”.</p></div>`;

  h += '<div class="kpis">' +
    kpi(tr('Seria dni zgodnych z dietą'), s.curr + tr(' dni'), tr('najdłuższa: ') + s.best) +
    kpi(tr('Śr. kalorie'), avg((r) => r.kcal) + ' kcal', goal ? iMessage`cel ${goal} · w normie ${inGoal}/${used.length} dni` : tr('brak celu')) +
    kpi(tr('Regularność posiłków'), mealsPct + '%', iMessage`śr. ${(used.reduce((a, r) => a + r.done, 0) / n).toFixed(1)} z ${MEALS.length} dziennie`) +
    kpi(tr('Woda'), (avg((r) => r.water) / 1000).toFixed(1) + ' l', iMessage`2 l w ${waterDays}/${used.length} dni`) +
    kpi(tr('Aktywność'), actTot + ' min', iMessage`${actDays} dni aktywnych · śr. ${Math.round(actTot / st.range)} min/dzień`) +
    kpi(tr('Wpisy syna'), String(q.kid), tr('dania i napoje dopisane samodzielnie')) + '</div>';

  h += iHtml`<h3>Kalorie dzień po dniu</h3><div class="bars" role="img" aria-label="Kalorie z ostatnich ${st.range} dni">` +
    (goal ? `<span class="goal" style="bottom:${(goal / max * 100).toFixed(1)}%"></span>` : '') +
    rows.map((r) => {
      const cls = !r.kcal ? 'empty' : goal && r.kcal > goal * 1.1 ? 'over' : goal && r.kcal < goal * 0.8 ? 'under' : 'okk';
      return iHtml`<span class="bar ${cls}${isWeekend(r.iso) ? ' we' : ''}" title="${r.iso}: ${r.kcal} kcal"><i style="height:${Math.max(r.kcal / max * 100, r.kcal ? 4 : 0).toFixed(1)}%"></i><b>${Number(r.iso.slice(8))}</b></span>`;
    }).join('') + iFragment('</div><p class="muted small">Zielone: w normie · bursztynowe: poniżej 80% celu · czerwone: powyżej 110% celu. Liczą się zjedzone posiłki i wszystko, co syn dopisał sam. Gdy brak kcal, bierzemy szacunek porcji albo kcal z planu.</p>');

  h += iFragment('<h3>Ciągłość (5 posiłków i nic zakazanego)</h3><div class="streak">') +
    rows.map((r) => iHtml`<span class="${r.good ? 'g' : r.has ? 'p' : ''}" title="${r.iso}: ${r.done}/${MEALS.length} posiłków${r.no ? tr(', zakazane: ') + r.no : ''}">${Number(r.iso.slice(8))}</span>`).join('') + '</div>';

  const tot = q.ok + q.lim + q.no + q.unk || 1;
  const sn = rows.flatMap((r) => r.snacks).reverse();
  const kidName = (state.profiles.find((x) => x.role === 'dziecko') || { name: 'syna' }).name;
  if (sn.length) {
    const tot = sn.reduce((a, x) => a + (x.kcal || x.est), 0);
    h += iHtml`<h3>Dopisane przez: ${esc(kidName)} (${sn.length}, razem ok. ${tot} kcal)</h3><ul class="snacks">` +
      sn.slice(0, 20).map((x) => `<li><span>${x.iso.slice(8)}.${x.iso.slice(5, 7)} · ${esc(mealName(x.mk))}</span><strong>${esc(x.name)}</strong>` +
        `<span class="${x.kcal ? '' : 'est'}">${x.kcal ? x.kcal + ' kcal' : '≈' + x.est + ' kcal'}</span></li>`).join('') +
      (sn.length > 20 ? iHtml`<li class="muted">…i ${sn.length - 20} więcej w raporcie Excel</li>` : '') + '</ul>' +
      iFragment('<p class="muted small">≈ to szacunek typowej porcji (z przepisów albo tabeli produktów). Wliczamy go do kalorii dnia, dopóki rodzic nie wpisze dokładnej liczby.</p>');
  }
  h += iFragment('<h3>Co było jedzone</h3><div class="qbar">') +
    [['ok', q.ok], ['lim', q.lim], ['no', q.no], ['unk', q.unk]].map(([k, v]) => v ? `<i class="${k}" style="width:${(v / tot * 100).toFixed(1)}%"></i>` : '').join('') + '</div>' +
    iHtml`<div class="row wrap small"><span class="pill ok tiny">Dozwolone ${q.ok}</span><span class="pill lim tiny">Ograniczone ${q.lim}</span><span class="pill no tiny">Zakazane ${q.no}</span><span class="pill tiny">Spoza listy ${q.unk}</span></div>` +
    (bad.length ? iHtml`<div class="note warn">Zakazane w tym okresie: ${esc(bad.join(', '))}.</div>` : '');
  if (VITAUP && allowEnergy()) h += `<button type="button" class="ghost" data-action="rep-print">${vuT('Drukuj raport dla dietetyka')}</button>`;
  h += iFragment('<h3>Raport do wysłania mailem</h3><div class="field"><label for="smail" class="muted">Adres e-mail</label>') +
    iHtml`<input type="email" id="smail" value="${esc(state.statsMail || '')}" placeholder="np. mama@example.com" autocomplete="email" inputmode="email"></div>` +
    iFragment('<p class="muted small">Skoroszyt Excel z ostatnich ') + st.range + iFragment(' dni: podsumowanie z wykresem dni, wszystkie posiłki z oceną wg zaleceń, zdjęcia dań, napoje i aktywność ze spalonymi kcal. Żółta kolumna służy do dopisania kalorii, podsumowanie przelicza się samo.</p>') +
    (typeof rep !== 'undefined' && rep.msg ? `<div class="note small" role="status">${esc(rep.msg)}</div>` : '') +
    '<div class="row wrap">' + (typeof rep !== 'undefined' && rep.file && !rep.busy
      ? iFragment('<button type="button" data-action="rep-send">Wyślij raport</button><button type="button" class="ghost" data-action="rep-prep">Przygotuj ponownie</button>')
      : `<button type="button" data-action="rep-prep"${typeof rep !== 'undefined' && rep.busy ? ' disabled' : ''}>${typeof rep !== 'undefined' && rep.busy ? tr('Przygotowuję…') : tr('Przygotuj raport (Excel)')}</button>`) +
    iFragment('<button type="button" class="ghost" data-action="stats-mail">E-mail z krótkim podsumowaniem</button></div>') +
    iFragment('<p class="muted small">„Wyślij raport” otwiera menu udostępniania: wybierz Mail, plik jest w załączniku, a adres skopiowaliśmy do schowka, więc wklej go w polu Do.</p>');
  return h + '</div>';
}

const num = (v) => String(v).replace('.', ',');
function statsCsv() {
  const p = cur(), rows = statsData(p.id, st.range, st.to);
  const head = [tr('Data'), tr('Dzień'), tr('Kalorie (zjedzone)'), tr('Cel kcal'), tr('Posiłki zjedzone (z 5)'), tr('Woda (l)'), tr('Aktywność (min)'), tr('Aktywności'), tr('Dozwolone'), tr('Ograniczone'), tr('Zakazane'), tr('Spoza listy'), tr('Wpisy syna'), tr('Dzień zgodny z dietą'), tr('Zakazane produkty')];
  const q = (v) => { const t = String(v); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const lines = [head.join(';')];
  for (const r of rows) {
    const d = state.days[r.iso + '|' + p.id] || {};
    lines.push([r.iso, dayShort(new Date(r.iso + 'T12:00:00').getDay()), r.kcal, p.kcal || '', r.done, num((r.water / 1000).toFixed(2)), r.act,
      (d.activities || []).map((a) => a.name + ' ' + a.min + ' min').join(', '), r.ok, r.lim, r.no, r.unk, r.kid, r.good ? 'tak' : 'nie', r.bad.join(', ')].map(q).join(';'));
  }
  const used = rows.filter((r) => r.has), n = used.length || 1, s = streaks(rows);
  lines.push('', 'Podsumowanie;' + q(p.name + tr(', ostatnie ') + st.range + tr(' dni')),
    tr('Średnio kcal;') + Math.round(used.reduce((a, r) => a + r.kcal, 0) / n),
    tr('Seria zgodnych dni (obecna);') + s.curr, tr('Najdłuższa seria;') + s.best,
    tr('Aktywność razem (min);') + rows.reduce((a, r) => a + r.act, 0));
  return '\ufeff' + lines.join('\r\n');
}
function statsName() { return 'statystyki-' + cur().name.toLowerCase().replace(/\s+/g, '-') + '-' + dayKey() + '.csv'; }
function mailAddr() {
  const i = document.getElementById('smail'); const v = (i ? i.value : state.statsMail || '').trim();
  if (i) { state.statsMail = v; save(true); }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { alert(tr('Wpisz poprawny adres e-mail.')); if (i) i.focus(); return null; }
  return v;
}
async function statsShare() {
  const to = mailAddr(); if (!to) return;
  const blob = new Blob([statsCsv()], { type: 'text/csv' });
  const file = new File([blob], statsName(), { type: 'text/csv' });
  // share() musi być wywołane od razu po dotknięciu (iPhone), więc schowek kopiujemy bez czekania
  if (navigator.clipboard) navigator.clipboard.writeText(to).catch(() => {});
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: tr('Statystyki diety'), text: tr('Statystyki diety (') + cur().name + tr(') dla ') + to }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  alert(tr('Arkusz zapisany jako ') + file.name + tr('. Dołącz go do maila do ') + to + '.');
}
function statsMail() {
  const to = mailAddr(); if (!to) return;
  const p = cur(), rows = statsData(p.id, st.range, st.to), used = rows.filter((r) => r.has), n = used.length || 1, s = streaks(rows);
  const dd = (iso) => `${dayShort(new Date(iso + 'T12:00:00').getDay())} ${iso.slice(8)}.${iso.slice(5, 7)}`;
  const avgK = Math.round(used.reduce((a, r) => a + r.kcal, 0) / n), actMin = rows.reduce((a, r) => a + r.act, 0);
  const burnedK = typeof burned === 'function' ? rows.reduce((a, r) => a + ((state.days[r.iso + '|' + p.id] || {}).activities || []).reduce((x, y) => x + burned(y, p), 0), 0) : 0;
  const L = [];
  L.push(iMessage`RAPORT DIETY: ${p.name.toUpperCase()}`, iMessage`${dd(rows[0].iso)} – ${dd(rows[rows.length - 1].iso)} (${st.range} dni)`, '');
  L.push('PODSUMOWANIE', '────────────');
  L.push(iMessage`• Kalorie średnio: ${avgK} kcal${p.kcal ? iMessage` (cel ${p.kcal})` : ''}`);
  L.push(iMessage`• Dni zgodne z dietą: seria ${s.curr}, najdłuższa ${s.best}`);
  L.push(iMessage`• Woda średnio: ${num((used.reduce((a, r) => a + r.water, 0) / n / 1000).toFixed(1))} l (cel 2 l)`);
  L.push(iMessage`• Ruch: ${actMin} min, spalone ok. ${burnedK} kcal`);
  const bad = [...new Set(rows.flatMap((r) => r.bad))];
  L.push(bad.length ? iMessage`• Zakazane w tym okresie: ${bad.join(', ')}` : tr('• Bez zakazanych produktów 👍'), '');
  L.push(tr('DZIEŃ PO DNIU'), '─────────────');
  for (const r of rows) {
    if (!r.has) { L.push(iMessage`${dd(r.iso)}  —  brak wpisów`); continue; }
    L.push(iMessage`${r.good ? '✅' : '▫️'} ${dd(r.iso)}  ·  ${r.kcal} kcal  ·  posiłki ${r.done}/5  ·  woda ${num((r.water / 1000).toFixed(1))} l  ·  ruch ${r.act} min`);
  }
  L.push('', tr('Szczegóły, oceny dań i zdjęcia posiłków są w arkuszu Excel z aplikacji (Ustawienia → Statystyki → Przygotuj raport).'), '', 'VitaUp');
  location.href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(iMessage`Raport diety: ${p.name}, ${dd(rows[0].iso)} – ${dd(rows[rows.length - 1].iso)}`) + '&body=' + encodeURIComponent(L.join('\n'));
}

function kpi(label, val, sub) {
  return `<div class="kpi"><span class="muted">${esc(label)}</span><strong>${esc(val)}</strong><span class="muted small">${esc(sub)}</span></div>`;
}
