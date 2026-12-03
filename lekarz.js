// Panel rodzica → „Info od lekarza – dieta”. Treść (zalecenia, wyniki z wagi) NIE jest w kodzie:
// repozytorium i strona są publiczne, a to dane medyczne dziecka. Rodzic wgrywa plik .json,
// dane trzymamy w state.docInfo i synchronizujemy tylko w prywatnej bazie rodziny (family_data → prof, wpisy „_doc_<id>”).
/* global state, save, render, esc, askConfirm, su, runSync */

const DOC_SCAN = [
  ['weight', 'Waga', 'kg'], ['fat', 'Tkanka tłuszczowa', '%'], ['fatMass', 'Masa tłuszczu', 'kg'], ['ffm', 'Beztłuszczowa masa ciała', 'kg'],
  ['muscle', 'Masa mięśni', 'kg'], ['tbw', 'Woda w organizmie', 'kg'], ['tbwPct', 'Woda (udział)', '%'], ['bmi', 'BMI', ''],
  ['height', 'Wzrost', 'cm'], ['clothes', 'Ubranie (odjęte)', 'kg'], ['imp', 'Impedancja', 'Ω'],
];
const DOC_LOWER_BETTER = { weight: 1, fat: 1, fatMass: 1, bmi: 1 };
let docMsg = '', docErr = false;

const docList = () => Object.values(state.docInfo || {}).filter((e) => e && e.id && !e.del).sort((a, b) => (a.date < b.date ? -1 : 1));
const docNum = (v, u) => (v === undefined || v === null || v === '' ? '–' : (typeof v === 'number' ? (u === 'cm' ? String(v) : v.toFixed(1)) : String(v)).replace('.', ',') + (u ? '\u00a0' + u : ''));
const docDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

function docScanTable(e, prev) {
  if (!e.scan) return '';
  let h = `<h3>Pomiar składu ciała${e.scan.device ? ` <small>(${esc(e.scan.device)})</small>` : ''}</h3><table class="doc-scan"><thead><tr><th scope="col">Wynik</th>` +
    (prev ? `<th scope="col">${esc(new Date(prev.date + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'numeric' }))}</th>` : '') +
    `<th scope="col">${esc(new Date(e.date + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'numeric' }))}</th>${prev ? '<th scope="col">Zmiana</th>' : ''}</tr></thead><tbody>`;
  for (const [k, name, u] of DOC_SCAN) {
    if (e.scan[k] === undefined && !(prev && prev.scan && prev.scan[k] !== undefined)) continue;
    let diff = '';
    if (prev && prev.scan && typeof e.scan[k] === 'number' && typeof prev.scan[k] === 'number' && k !== 'clothes' && k !== 'imp') {
      const d = Math.round((e.scan[k] - prev.scan[k]) * 10) / 10;
      const good = d === 0 ? '' : (DOC_LOWER_BETTER[k] ? (d < 0 ? ' good' : ' bad') : '');
      diff = `<td class="d${good}">${d > 0 ? '+' : d < 0 ? '−' : ''}${docNum(Math.abs(d), u === '%' ? 'pkt %' : u)}</td>`;
    } else if (prev) diff = '<td></td>';
    h += `<tr><th scope="row">${esc(name)}</th>${prev ? `<td>${docNum(prev.scan && prev.scan[k], u)}</td>` : ''}<td><strong>${docNum(e.scan[k], u)}</strong></td>${diff}</tr>`;
  }
  h += '</tbody></table>';
  if (e.scan.range) h += `<p class="small muted">Zakres pożądany: tkanka tłuszczowa ${esc(e.scan.range.fat || '')}, masa tłuszczu ${esc(e.scan.range.fatMass || '')}.</p>`;
  if (e.scan.note) h += `<p class="small muted">${esc(e.scan.note)}</p>`;
  return h;
}
function docBlocks(e) {
  return (e.blocks || []).map((b, i) => `<details class="doc-b"${i < (e.open || 1) ? ' open' : ''}><summary>${esc(b.h)}</summary>` +
    (b.text ? `<p>${esc(b.text)}</p>` : '') +
    (b.items && b.items.length ? `<${b.ol ? 'ol' : 'ul'}>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</${b.ol ? 'ol' : 'ul'}>` : '') + '</details>').join('');
}
function viewDoctor() {
  const list = docList();
  let h = '<div class="card doc-intro"><h2>Info od lekarza – dieta</h2><p class="muted small">Zalecenia z wizyt i wyniki z wagi. Widoczne tylko w trybie rodzica, zapisane na tym telefonie i w prywatnej bazie rodziny (nie w publicznym kodzie aplikacji).</p>' +
    (docMsg ? `<p class="note small${docErr ? ' warn' : ''}" role="status">${esc(docMsg)}</p>` : '') +
    '<button type="button" class="ghost small" data-action="doc-import">Wgraj notatkę z wizyty (.json)</button></div>';
  if (!list.length) return h + '<div class="card"><p class="muted">Brak notatek. Wgraj plik z zaleceniami.</p></div>';
  list.forEach((e, i) => {
    const prev = i > 0 ? [...list.slice(0, i)].reverse().find((x) => x.scan) : null;
    h += `<section class="card doc-visit" aria-labelledby="doc-${esc(e.id)}"><p class="doc-kick">${i + 1}. ${esc(e.kind || 'Wizyta')}</p>` +
      `<h2 id="doc-${esc(e.id)}">${esc(docDate(e.date))}</h2>${e.who ? `<p class="muted small">${esc(e.who)}</p>` : ''}` +
      (e.summary ? `<p class="doc-sum">${esc(e.summary)}</p>` : '') + docScanTable(e, prev) + docBlocks(e) +
      `<button type="button" class="small ghost doc-del" data-action="doc-del" data-id="${esc(e.id)}">Usuń tę notatkę</button></section>`;
  });
  return h;
}
function docImport() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none'; document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (!o || o.type !== 'info-od-lekarza' || !Array.isArray(o.entries)) throw new Error('To nie jest plik z informacjami od lekarza.');
      state.docInfo = state.docInfo || {};
      let n = 0;
      for (const e of o.entries) if (e && e.id && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) { state.docInfo[e.id] = e; n++; }
      save(); docMsg = `Wgrano notatki: ${n}.`; docErr = false;
      if (state.fam && su.session && !su.busy) runSync(true).catch(() => {});
    } catch (e) { docMsg = 'Nie udało się wgrać: ' + (e.message || e); docErr = true; }
    render();
  }, { once: true });
  inp.click();
}
async function docDelete(id) {
  const e = (state.docInfo || {})[id]; if (!e) return;
  const yes = await askConfirm({ title: `Usunąć notatkę z ${docDate(e.date)}?`, text: 'Zniknie na wszystkich telefonach rodziny. Możesz ją potem wgrać ponownie z pliku.', yes: 'Usuń' });
  if (!yes) return;
  state.docInfo[id] = { id, date: e.date, del: Date.now() };
  save(); render();
}
function doctorAction(a, t) {
  if (a === 'doc-import') { docImport(); return true; }
  if (a === 'doc-del') { docDelete(t.dataset.id); return true; }
  return false;
}
