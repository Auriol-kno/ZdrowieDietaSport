/* global state, parent, cur, esc, dayKey, save, render, askConfirm, DOC_SCAN, docNum, docDate */
let measureMonth = '', measureEdit = null, measureReading = false, measureMessage = '';

function copyVisitMeasurements(st, profile) {
  if (!profile) return false;
  st.measurements ||= {};
  let changed = false;
  for (const [docId, visit] of Object.entries(st.docInfo || {})) {
    const id = 'doc-' + docId;
    if (!visit || visit.del || !visit.scan || st.measurements[id] || (visit.profile && visit.profile !== profile.id)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(visit.date || '')) continue;
    st.measurements[id] = { ...visit.scan, id, profile: profile.id, day: visit.date, source: 'lekarz', docId, u: Date.now() };
    changed = true;
  }
  return changed;
}

const measureTitle = (m) => m.source === 'lekarz' ? tr('🩺 Badanie u lekarza') : tr('🏠 Pomiar w domu');
const measureList = () => Object.values(state.measurements || {})
  .filter((m) => m.profile === cur().id && !m.del).sort((a, b) => a.day.localeCompare(b.day) || a.u - b.u);

function measureChart(list, key, title, unit) {
  const values = list.filter((m) => m[key] != null && Number.isFinite(Number(m[key])));
  if (!values.length) return '';
  const dates = values.map((m) => Date.parse(m.day));
  const nums = values.map((m) => Number(m[key]));
  const min = Math.min(...nums), max = Math.max(...nums);
  const pts = values.map((m, i) => [
    dates.at(-1) === dates[0] ? 150 : 16 + 268 * (dates[i] - dates[0]) / (dates.at(-1) - dates[0]),
    max === min ? 48 : 78 - 62 * (nums[i] - min) / (max - min),
  ]);
  return iHtml`<figure class="measure-chart"><figcaption>${title} · ${docNum(min, unit)}${min !== max ? ' – ' + docNum(max, unit) : ''}</figcaption>
    <svg viewBox="0 0 300 92" role="img" aria-label="${title} w czasie">
      <polyline fill="none" stroke="currentColor" stroke-width="2" points="${pts.map((p) => p.join(',')).join(' ')}"/>
      ${pts.map(([x, y], i) => `<circle class="${values[i].source === 'lekarz' ? 'lekarz' : 'dom'}" cx="${x}" cy="${y}" r="5"><title>${esc(values[i].day)} · ${docNum(nums[i], unit)}</title></circle>`).join('')}
    </svg><small>${dates.length > 1 ? esc(values[0].day) + ' – ' : ''}${esc(values.at(-1).day)}</small></figure>`;
}

function measureCalendar(list) {
  const month = measureMonth || dayKey().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const start = new Date(y, m - 1, 1);
  const offset = (start.getDay() + 6) % 7;
  const count = new Date(y, m, 0).getDate();
  return iHtml`<div class="measure-nav"><button type="button" class="ghost" data-action="measure-month" data-d="-1" aria-label="Poprzedni miesiąc">‹</button>
    <strong>${start.toLocaleDateString(appLocale(), { month: 'long', year: 'numeric' })}</strong>
    <button type="button" class="ghost" data-action="measure-month" data-d="1" aria-label="Następny miesiąc">›</button></div>
    <div class="measure-cal">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map((d) => `<small>${tr(d)}</small>`).join('')}
      ${'<span></span>'.repeat(offset)}${Array.from({ length: count }, (_, i) => {
        const d = month + '-' + String(i + 1).padStart(2, '0');
        const sources = [...new Set(list.filter((e) => e.day === d).map((e) => e.source))];
        return `<span aria-label="${i + 1}${sources.map((s) => ', ' + (s === 'lekarz' ? tr('badanie u lekarza') : tr('pomiar w domu'))).join('')}">${i + 1}${sources.map((s) => `<i class="${s === 'lekarz' ? 'lekarz' : 'dom'}"></i>`).join('')}</span>`;
      }).join('')}</div>`;
}

function measureFields(m) {
  const field = ([k, label, unit]) => `<label class="field">${tr(label)}${unit ? ' (' + unit + ')' : ''}<input name="${k}"${m.ocr && m[k] == null ? ' class="ocr-empty"' : ''} type="number" step="0.1" min="0"
    max="${({height: 300, weight: 9999, fat: 100, tbwPct: 100, clothes: 99.9, imp: 99999.9})[k] || 9999}" inputmode="decimal" value="${esc(m[k] ?? '')}"></label>`;
  return iHtml`<div class="grid">${DOC_SCAN.filter(([k]) => k === 'height' || k === 'weight').map(field).join('')}</div>
    <details${m.ocr ? ' open' : ''}><summary>Skład ciała</summary><div class="grid">${DOC_SCAN.filter(([k]) => !['height', 'weight', 'bmi'].includes(k)).map(field).join('')}</div></details>`;
}

function measureForm(m) {
  return iHtml`<form class="card measure-form"><h2>${m.id ? tr('Edytuj pomiar') : tr('Dodaj pomiar')}</h2>
    <button type="button" class="ghost" data-action="measure-photo"${measureReading ? ' disabled' : ''}>📷 Ze zdjęcia wydruku</button>
    ${measureMessage ? `<p class="note" role="status">${esc(measureMessage)}</p>` : ''}
    ${m.ocr ? iHtml`<h3>Sprawdź odczytane wartości</h3><p class="muted small">Uzupełnij zaznaczone pola, jeśli są na wydruku.${m.bmi != null ? tr(' Odczytane BMI: ') + esc(m.bmi) + tr('. Przy zapisie BMI zostanie przeliczone z wagi i wzrostu.') : ''}</p>
      ${m.time ? iHtml`<p class="small">Godzina na wydruku: ${esc(m.time)}</p>` : ''}
      ${m.range ? iHtml`<p class="small">Zakres z wydruku: ${esc(Object.entries(m.range).map(([k, v]) => (k === 'fat' ? tr('tłuszcz (%) ') : tr('masa tłuszczu (kg) ')) + v).join(' · '))}</p>` : ''}` : ''}
    <label class="field">Data<input name="day" type="date" required max="${dayKey()}" value="${esc(m.day || dayKey())}"></label>
    <label class="field">Źródło<select name="source"><option value="dom">🏠 Pomiar w domu</option><option value="lekarz"${m.source === 'lekarz' ? ' selected' : ''}>🩺 Badanie u lekarza</option></select></label>
    ${measureFields(m)}<label class="field">Urządzenie<input name="device" maxlength="100" value="${esc(m.device || '')}"></label>
    <label class="field">Notatka<textarea name="note" maxlength="1000">${esc(m.note || '')}</textarea></label>
    <div class="chips"><button type="submit">Zapisz pomiar</button><button type="button" class="ghost" data-action="measure-cancel">Anuluj</button></div>
    <p class="note warn" role="alert" hidden></p></form>`;
}

function viewMeasurements() {
  if (!parent) return '';
  const firstKid = state.profiles.find((p) => p.role === 'dziecko');
  if (copyVisitMeasurements(state, firstKid)) save();
  const list = measureList();
  return iHtml`<section class="card"><h2>Pomiary · ${esc(cur().name)}</h2>
    <button type="button" data-action="measure-add">+ Dodaj pomiar</button>${measureCalendar(list)}
    <p class="small muted">🩺 Badanie u lekarza · 🏠 Pomiar w domu</p></section>
    ${measureEdit && measureEdit.profile === cur().id ? measureForm(measureEdit) : ''}
    ${list.length ? iHtml`<section class="card"><h2>Wykresy</h2>${measureChart(list, 'weight', tr('Waga'), 'kg')}${measureChart(list, 'height', tr('Wzrost'), 'cm')}</section>` : iFragment('<p class="card muted">Brak pomiarów w tym profilu.</p>')}
    ${list.map((m, i) => {
      const prev = list[i - 1];
      const changes = [['weight', 'kg'], ['height', 'cm']].map(([k, u]) => {
        if (m[k] == null || prev?.[k] == null) return '';
        const diff = (Number(m[k]) - Number(prev[k])).toFixed(1);
        return (Number(diff) > 0 ? '+' : '') + docNum(Number(diff), u);
      }).filter(Boolean);
      return iHtml`<section class="card"><p class="small muted">${measureTitle(m)}</p><h3>${esc(docDate(m.day))}</h3>
        <dl class="measure-values">${DOC_SCAN.filter(([k]) => m[k] != null && m[k] !== '').map(([k, n, u]) => `<div><dt>${tr(n)}</dt><dd>${esc(docNum(m[k], u))}</dd></div>`).join('')}</dl>
        ${changes.length ? iHtml`<p class="small">Od poprzedniego wpisu: ${changes.join(' · ')}</p>` : ''}
        ${m.device || m.note ? `<p class="muted small">${esc([m.device, m.note].filter(Boolean).join(' · '))}</p>` : ''}
        <div class="chips"><button type="button" class="ghost" data-action="measure-edit" data-id="${esc(m.id)}">Edytuj</button>
        <button type="button" class="ghost" data-action="measure-delete" data-id="${esc(m.id)}">Usuń</button></div></section>`;
    }).reverse().join('')}`;
}

function measurePhoto() {
  const draft = measureEdit;
  const activeState = state;
  if (!draft || measureReading) return;
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*';
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file || !parent || measureEdit !== draft || state !== activeState) return;
    measureReading = true; measureMessage = tr('Odczytuję zdjęcie na urządzeniu…'); render();
    try {
      const parsed = parseTanita(await readText(file));
      if (!parent || measureEdit !== draft || state !== activeState) return;
      measureEdit = { ...draft, ...parsed, source: 'lekarz', device: 'Tanita BC-420MA', ocr: true };
      measureMessage = Object.keys(parsed).length ? '' : tr('Brak rozpoznanych pól. Wpisz wartości ręcznie.');
    } catch (e) {
      if (measureEdit === draft) measureMessage = tr('Odczyt nie powiódł się. Możesz wpisać wartości ręcznie.');
    } finally { measureReading = false; render(); }
  }, { once: true });
  input.click();
}

async function measureAction(a, t) {
  if (!parent) return;
  if (a === 'measure-photo') return measurePhoto();
  measureMessage = '';
  if (a === 'measure-month') {
    const [y, m] = (measureMonth || dayKey().slice(0, 7)).split('-').map(Number);
    measureMonth = new Date(y, m - 1 + Number(t.dataset.d), 1).toLocaleDateString('sv-SE').slice(0, 7);
  }
  if (a === 'measure-add') measureEdit = { profile: cur().id };
  if (a === 'measure-cancel') measureEdit = null;
  if (a === 'measure-edit') measureEdit = measureList().find((m) => m.id === t.dataset.id) || null;
  if (a === 'measure-delete') {
    const m = measureList().find((m) => m.id === t.dataset.id);
    if (!m || !await askConfirm({ title: tr('Usunąć pomiar?'), text: docDate(m.day), yes: tr('Usuń') }) || !parent) return;
    state.measurements[m.id] = { id: m.id, profile: m.profile, day: m.day, del: true, u: Math.max(Date.now(), (m.u || 0) + 1) };
    measureEdit = null;
    save();
  }
  render();
  if (a === 'measure-add' || a === 'measure-edit') document.querySelector('.measure-form input')?.focus();
}

function measureSubmit(form) {
  if (measureReading || !parent || !measureEdit || measureEdit.profile !== cur().id) return;
  const fd = new FormData(form);
  const m = { id: measureEdit.id || crypto.randomUUID(), profile: cur().id, day: fd.get('day'),
    source: fd.get('source'), device: fd.get('device').trim(), note: fd.get('note').trim(),
    docId: measureEdit.docId, u: Math.max(Date.now(), (measureEdit.u || 0) + 1) };
  for (const [k] of DOC_SCAN) {
    if (k !== 'bmi' && fd.get(k)) m[k] = Number(fd.get(k));
  }
  if (!m.weight && !m.height) {
    const err = form.querySelector('[role=alert]');
    err.hidden = false; err.textContent = tr('Wpisz wagę lub wzrost.');
    return;
  }
  if (m.weight && m.height) m.bmi = Math.round(m.weight / (m.height / 100) ** 2 * 10) / 10;
  if (m.bmi > 999.9) {
    const err = form.querySelector('[role=alert]');
    err.hidden = false; err.textContent = tr('Sprawdź jednostki wzrostu i wagi.');
    return;
  }
  state.measurements ||= {};
  state.measurements[m.id] = m;
  measureMonth = m.day.slice(0, 7);
  measureEdit = null;
  save(); render();
}

if (typeof module !== 'undefined') module.exports = { copyVisitMeasurements };
