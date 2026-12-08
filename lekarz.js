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
const docNum = (v, u) => {
  if (v === undefined || v === null || v === '') return '–';
  const number = typeof v === 'number' && u !== 'cm' ? v.toFixed(1) : String(v);
  return (ZdsI18n.lang() === 'pl' ? number.replace('.', ',') : number) + (u ? '\u00a0' + tr(u) : '');
};
const docDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(appLocale(), { day: 'numeric', month: 'long', year: 'numeric' });

function docScanTable(e, prev) {
  if (!e.scan) return '';
  let h = iHtml`<h3>Pomiar składu ciała${e.scan.device ? ` <small>(${esc(e.scan.device)})</small>` : ''}</h3><table class="doc-scan"><thead><tr><th scope="col">Wynik</th>` +
    (prev ? `<th scope="col">${esc(new Date(prev.date + 'T12:00:00').toLocaleDateString(appLocale(), { day: 'numeric', month: 'numeric' }))}</th>` : '') +
    `<th scope="col">${esc(new Date(e.date + 'T12:00:00').toLocaleDateString(appLocale(), { day: 'numeric', month: 'numeric' }))}</th>${prev ? iFragment('<th scope="col">Zmiana</th>') : ''}</tr></thead><tbody>`;
  for (const [k, name, u] of DOC_SCAN) {
    if (e.scan[k] === undefined && !(prev && prev.scan && prev.scan[k] !== undefined)) continue;
    let diff = '';
    if (prev && prev.scan && typeof e.scan[k] === 'number' && typeof prev.scan[k] === 'number' && k !== 'clothes' && k !== 'imp') {
      const d = Math.round((e.scan[k] - prev.scan[k]) * 10) / 10;
      const good = d === 0 ? '' : (DOC_LOWER_BETTER[k] ? (d < 0 ? ' good' : ' bad') : '');
      diff = `<td class="d${good}">${d > 0 ? '+' : d < 0 ? '−' : ''}${docNum(Math.abs(d), u === '%' ? tr('pkt %') : u)}</td>`;
    } else if (prev) diff = '<td></td>';
    h += `<tr><th scope="row">${esc(tr(name))}</th>${prev ? `<td>${esc(docNum(prev.scan && prev.scan[k], u))}</td>` : ''}<td><strong>${esc(docNum(e.scan[k], u))}</strong></td>${diff}</tr>`;
  }
  h += '</tbody></table>';
  if (e.scan.range) h += iHtml`<p class="small muted">Zakres pożądany: tkanka tłuszczowa ${esc(e.scan.range.fat || '')}, masa tłuszczu ${esc(e.scan.range.fatMass || '')}.</p>`;
  if (e.scan.note) h += `<p class="small muted">${esc(e.scan.note)}</p>`;
  return h;
}
function docBlocks(e) {
  return (e.blocks || []).map((b, i) => `<details class="doc-b"${i < (e.open || 1) ? ' open' : ''}><summary>${esc(b.h)}</summary>` +
    (b.text ? `<p>${esc(b.text)}</p>` : '') +
    (b.items && b.items.length ? `<${b.ol ? 'ol' : 'ul'}>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</${b.ol ? 'ol' : 'ul'}>` : '') + '</details>').join('');
}
function viewDoctor() {
  if (!parent) return '';
  const list = docList().filter((e) => !window.ZDS_CONFIG?.DEMO || !e.profile || e.profile === cur().id);
  let h = iFragment('<div class="card doc-intro"><h2>Info od lekarza – dieta</h2><p class="muted small">Zalecenia z wizyt i wyniki z wagi. Widoczne tylko w trybie rodzica, zapisane na tym telefonie i w prywatnej bazie rodziny (nie w publicznym kodzie aplikacji).</p>') +
    (docMsg ? `<p class="note small${docErr ? ' warn' : ''}" role="status">${esc(docMsg)}</p>` : '') +
    iFragment('<button type="button" class="ghost small" data-action="doc-import">Wgraj notatkę z wizyty (.json)</button>') +
    iHtml` <button type="button" class="ghost small" data-action="doc-scan"${scanBusy ? ' disabled' : ''}>+ Notatka ze zdjęć</button></div>` + scanEditor();
  if (!list.length) return h + iFragment('<div class="card"><p class="muted">Brak notatek. Wgraj plik z zaleceniami.</p></div>');
  list.forEach((e, i) => {
    const prev = i > 0 ? [...list.slice(0, i)].reverse().find((x) => x.scan) : null;
    h += `<section class="card doc-visit" aria-labelledby="doc-${esc(e.id)}"><p class="doc-kick">${i + 1}. ${esc(e.kind || tr('Wizyta'))}</p>` +
      `<h2 id="doc-${esc(e.id)}">${esc(docDate(e.date))}</h2>${e.who ? `<p class="muted small">${esc(e.who)}</p>` : ''}` +
      (e.summary ? `<p class="doc-sum">${esc(e.summary)}</p>` : '') + docScanTable(e, prev) + docBlocks(e) +
      iHtml`<button type="button" class="small ghost" data-action="doc-propose" data-id="${esc(e.id)}">Zaproponuj zmiany w zasadach</button>` +
      (scanProposal?.id === e.id ? (scanProposal.items.length
        ? `<ul class="small">${scanProposal.items.map((x) => `<li>${esc(x.product)} · ${x.from} → ${x.to}</li>`).join('')}</ul>`
        : iFragment('<p class="small muted">Nie znaleziono pasujących produktów o innej ocenie.</p>')) : '') +
      (window.ZDS_CONFIG?.DEMO ? '' : iHtml`<button type="button" class="small ghost" data-action="doc-photos" data-id="${esc(e.id)}">Zdjęcia na tym telefonie</button>`) +
      iHtml`<button type="button" class="small ghost doc-del" data-action="doc-del" data-id="${esc(e.id)}">Usuń tę notatkę</button></section>`;
  });
  return h;
}
function docImport() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none'; document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0]; inp.remove(); if (!f || !parent) return;
    try {
      const o = JSON.parse(await f.text());
      if (!parent) return;
      if (!o || o.type !== 'info-od-lekarza' || !Array.isArray(o.entries)) throw new Error(tr('To nie jest plik z informacjami od lekarza.'));
      state.docInfo = state.docInfo || {};
      let n = 0;
      for (const e of o.entries) if (e && e.id && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) { state.docInfo[e.id] = e; n++; }
      save(); docMsg = iMessage`Wgrano notatki: ${n}.`; docErr = false;
      if (state.fam && su.session && !su.busy) runSync(true).catch(() => {});
    } catch (e) { docMsg = tr('Nie udało się wgrać: ') + (e.message || e); docErr = true; }
    render();
  }, { once: true });
  inp.click();
}
async function docDelete(id) {
  const e = (state.docInfo || {})[id]; if (!e) return;
  const yes = await askConfirm({ title: iMessage`Usunąć notatkę z ${docDate(e.date)}?`, text: tr('Zniknie na wszystkich telefonach rodziny. Możesz ją potem wgrać ponownie z pliku.'), yes: tr('Usuń') });
  if (!yes || !parent) return;
  state.docInfo[id] = { id, date: e.date, del: Date.now() };
  save(); render();
}
function doctorAction(a, t) {
  if (!parent) return false;
  if (a === 'doc-scan') { scanPick(); return true; }
  if (a === 'doc-scan-cancel') { scanDraft = null; render(); return true; }
  if (a === 'doc-propose') { scanSuggestions(t.dataset.id); return true; }
  if (a === 'doc-photos') { scanViewPhotos(t.dataset.id); return true; }
  if (a === 'doc-import') { docImport(); return true; }
  if (a === 'doc-del') { docDelete(t.dataset.id); return true; }
  return false;
}

let scanDraft = null, scanBusy = false, scanProposal = null;

function scanEditor() {
  if (!scanDraft) return '';
  const d = scanDraft;
  return iHtml`<form class="card scan-editor"><h2>Sprawdź odczytany tekst</h2>
    <p class="muted small">Popraw odczyt i usuń pozostałe dane identyfikacyjne przed zapisem.</p>
    <p class="small" role="status">${d.hidden.length ? tr('Wykryto i zamazano: ') + esc(d.hidden.map(tr).join(', ')) + '.' : tr('Nie wykryto identyfikatorów w odczytanym tekście.')}</p>
    <div class="grid"><label class="field">Data wizyty<input type="date" name="date" required value="${dayKey()}"></label>
    <label class="field">Lekarz lub placówka<input name="who" maxlength="160"></label></div>
    <label class="field">Tytuł<input name="title" value="${esc(tr('Zalecenia po wizycie'))}" required maxlength="160"></label>
    <label class="field">Odczytane zalecenia<textarea name="text" rows="12" maxlength="24000" required>${esc(d.text.slice(0, 24000))}</textarea></label>
    ${window.ZDS_CONFIG?.DEMO ? '' : iFragment('<label class="small"><input type="checkbox" name="keep"> Zachowaj oryginalne zdjęcia na tym telefonie. Mogą zawierać dane osobowe.</label>')}
    <div class="chips"><button type="submit">Potwierdź i zapisz</button><button type="button" class="ghost" data-action="doc-scan-cancel">Anuluj</button></div></form>`;
}

function scanPick() {
  if (!parent || scanBusy) return;
  const activeState = state;
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.multiple = true;
  input.addEventListener('change', async () => {
    const pages = [...input.files];
    if (!pages.length || state !== activeState || !parent) return;
    if (pages.length > 10) { docMsg = tr('Wybierz do 10 stron naraz.'); docErr = true; return render(); }
    scanBusy = true; scanDraft = null; docMsg = tr('Odczytuję strony na urządzeniu…'); docErr = false; render();
    try {
      const texts = [];
      for (const page of pages) texts.push(await readText(page, 'pol'));
      if (parent && state === activeState) {
        scanDraft = { ...redactNote(texts.join('\n\n')), pages };
        docMsg = '';
      }
    } catch (e) { docMsg = tr('Nie udało się odczytać zdjęć. Wybierz czytelne pliki i spróbuj ponownie.'); docErr = true; }
    finally { scanBusy = false; render(); }
  }, { once: true });
  input.click();
}

function scanPhotos(id, action, pages) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('zds-doctor-photos', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('pages');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('pages', action === 'put' ? 'readwrite' : 'readonly');
      const store = tx.objectStore('pages');
      const op = action === 'put' ? store.put(pages, id) : store.get(id);
      tx.oncomplete = () => { db.close(); resolve(op.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

async function scanSubmit(form) {
  if (!parent || !scanDraft || scanBusy) return;
  const d = scanDraft;
  const fd = new FormData(form);
  const title = redactNote(fd.get('title').trim());
  const who = redactNote(fd.get('who').trim());
  const body = redactNote(fd.get('text').trim());
  const blocks = noteBlocks(body.text);
  if (!blocks.length || !title.text) { docMsg = tr('Uzupełnij tytuł i treść notatki.'); docErr = true; return render(); }
  const id = crypto.randomUUID();
  const note = { id, ...(window.ZDS_CONFIG?.DEMO ? { profile: cur().id } : {}), date: fd.get('date'), kind: title.text, who: who.text, blocks, u: Date.now() };
  (state.docInfo ||= {})[id] = note;
  scanDraft = null; scanProposal = null;
  const hidden = [...new Set([...d.hidden, ...title.hidden, ...who.hidden, ...body.hidden])];
  docMsg = tr('Zapisano notatkę.') + (hidden.length ? tr(' Zamazano: ') + hidden.join(', ') + '.' : '');
  docErr = false;
  save(); render();
  if (fd.has('keep') && !window.ZDS_CONFIG?.DEMO) {
    try { await scanPhotos(id, 'put', d.pages); }
    catch (e) { docMsg = tr('Zapisano notatkę. Brak miejsca na oryginalne zdjęcia.'); docErr = true; render(); }
  }
}

async function scanViewPhotos(id) {
  if (!parent || window.ZDS_CONFIG?.DEMO) return;
  try {
    const pages = await scanPhotos(id, 'get');
    if (!parent) return;
    if (pages?.length) {
      const url = URL.createObjectURL(pages[0]);
      viewPhoto(url);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return;
    }
  } catch (e) { /* odczyt lokalny niedostępny */ }
  docMsg = tr('Brak zachowanych zdjęć na tym telefonie.'); docErr = false; render();
}

function scanSuggestions(id) {
  if (!parent) return;
  const note = state.docInfo?.[id];
  const text = (note?.blocks || []).flatMap((b) => [b.h, b.text, ...(b.items || [])]).filter(Boolean).join('\n');
  scanProposal = { id, items: suggestNoteRules(text, rules.kategorie || [], norm) };
  render();
}
