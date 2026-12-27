'use strict';
// Logika przepisów: sprawdzanie składników względem zaleceń dietetyka, skalowanie porcji, lista zakupów.
// Czyste funkcje bez DOM, żeby dało się je testować w Node.

const ZdsRecipes = (() => {
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').trim();
  const RANK = { ok: 0, lim: 1, no: 2 };
  const KEYS = [['ok', 'dozwolone'], ['lim', 'ograniczone'], ['no', 'zakazane']];

  const SECTIONS = ['Warzywa', 'Owoce', 'Mięso i ryby', 'Nabiał i jaja', 'Zboża i pieczywo', 'Tłuszcze i przyprawy', 'Inne'];
  const CAT_SECTION = {
    'Produkty zbożowe': 'Zboża i pieczywo',
    'Mięso, ryby, jaja': 'Mięso i ryby',
    'Mleko i produkty mleczne': 'Nabiał i jaja',
    'Tłuszcze': 'Tłuszcze i przyprawy',
    'Warzywa, przetwory z warzyw': 'Warzywa',
    'Owoce': 'Owoce',
    'Przyprawy': 'Tłuszcze i przyprawy',
  };

  // Proste ujednolicenie polskich końcówek: jabłko / jabłka / jabłek → jabłk, marchewka / marchewki → marchewk.
  const stem = (w) => (w.length >= 5 ? w.replace(/(ami|ach|ow|om|em|ek|a|o|e|i|y|u)$/, '') : w);
  const stems = (s) => s.split(/[^a-z0-9]+/).filter((t) => t.length >= 3).map(stem);
  const near = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

  // Do wyszukiwarki: „jabłko” znajduje „jabłka”, „ogórki” znajduje „ogórek zielony”.
  function looseMatch(q, text) {
    const a = norm(q), b = norm(text);
    if (!a) return true;
    if (b.includes(a)) return true;
    const qs = stems(a), ts = stems(b);
    return qs.length > 0 && qs.every((u) => ts.some((t) => near(u, t)));
  }

  // Same przymiotniki z listy (kolory papryki) nie mogą dopasować się do dowolnej nazwy.
  const ADJ = new Set(['zielona', 'zolta', 'czerwona']);

  function indexRules(rules) {
    const idx = [];
    for (const c of (rules && rules.kategorie) || []) {
      for (const [st, key] of KEYS) {
        for (const it of c[key]) {
          let n = norm(it);
          if (ADJ.has(n)) n = 'papryka ' + n; // w zaleceniach: „papryka czerwona, zielona, żółta”
          const simple = !/[:(),]/.test(n);
          const core = n.replace(/\([^)]*\)/g, ' ').split(':').pop().trim();
          idx.push({ cat: c.nazwa, st, it, n, core, word: n.length >= 3 && simple, stems: /,/.test(core) ? null : stems(core) });
        }
      }
    }
    return idx;
  }

  // Zwraca najlepsze dopasowanie albo null. Przy kilku różnych wynikach bierze ostrożniejszy (gorszy)
  // i ustawia amb: true, żeby widok mógł poprosić o sprawdzenie dokładnego rodzaju.
  function matchRule(idx, text) {
    const q = norm(text);
    if (q.length < 2) return null;
    const exact = idx.filter((x) => x.n === q || (x.core === q && !x.n.includes(':')));
    let hits = exact.slice();
    if (!hits.length) {
      hits = idx.filter((x) => (q.length >= 4 && x.n.includes(q)) || x.n.startsWith(q + ' ') || (x.word && !ADJ.has(x.n) && (' ' + q + ' ').includes(' ' + x.n + ' ')));
    }
    const qs = stems(q);
    if (!exact.length && qs.length === 1) {
      // Jedno słowo, np. „ogórki”: dokładamy wszystkie rodzaje zaczynające się od tego słowa (ogórek zielony, ogórki konserwowe).
      for (const x of idx) if (x.stems && x.stems.length && near(qs[0], x.stems[0]) && !hits.includes(x)) hits.push(x);
    }
    if (!hits.length) {
      // Inna forma słowa (liczba pojedyncza / mnoga, odmiana): porównujemy rdzenie wyrazów.
      if (qs.length) hits = idx.filter((x) => x.stems && x.stems.length === qs.length && x.stems.every((t) => qs.some((u) => near(u, t))));
    }
    if (!hits.length) return null;
    let worst = hits[0];
    for (const h of hits) if (RANK[h.st] > RANK[worst.st]) worst = h;
    const amb = new Set(hits.map((h) => h.st)).size > 1;
    return { st: worst.st, cat: worst.cat, it: worst.it, amb };
  }

  // st: ok | lim | no | unk (brak w zaleceniach) | neutral (np. woda)
  function checkIngredient(idx, ing) {
    if (ing.neutral) return { st: 'neutral' };
    const m = matchRule(idx, ing.rule || ing.n);
    return m ? { st: m.st, cat: m.cat, it: m.it, amb: m.amb } : { st: 'unk' };
  }

  // Wynik przepisu: najgorszy status składników. Składniki drobne (sól, pieprz) nie zmieniają oceny całości.
  function checkRecipe(idx, r) {
    const items = r.skladniki.map((ing) => ({ ing, ...checkIngredient(idx, ing) }));
    let st = 'ok';
    let unk = 0;
    let fruit = false;
    for (const x of items) {
      if (x.st === 'unk') { unk++; continue; }
      if (x.st === 'neutral') continue;
      if (x.cat === 'Owoce') fruit = true;
      if (x.ing.drobny && x.st !== 'no') continue;
      if (RANK[x.st] > RANK[st]) st = x.st;
    }
    return { st, unk, fruit, items };
  }

  function fmtQty(q, unit, up) {
    if (q == null) return '';
    let v = q;
    if (unit === 'g' || unit === 'ml') {
      const step = v >= 50 ? 5 : 1;
      v = (up ? Math.ceil(v / step - 1e-9) : Math.round(v / step)) * step;
    } else if (up && ['szt', 'kromka', 'ząbek', 'pęczek', 'garść', ''].includes(unit)) {
      v = Math.ceil(v - 1e-9);
    } else {
      v = (up ? Math.ceil(v * 4 - 1e-9) : Math.round(v * 4)) / 4;
    }
    return String(v).replace('.', ',') + (unit ? ' ' + unit : '');
  }

  function parseLine(line) {
    const m = String(line).trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|szt|łyżka|łyżki|łyżeczka|łyżeczki|ząbek|ząbki|pęczek|garść|kromka|kromki)?\.?\s+(.+)$/i);
    if (!m) return { n: String(line).trim(), q: null, u: '' };
    let q = Number(m[1].replace(',', '.'));
    let u = (m[2] || '').toLowerCase();
    if (u === 'kg') { q *= 1000; u = 'g'; }
    if (u === 'l') { q *= 1000; u = 'ml'; }
    return { n: m[3].trim(), q, u };
  }

  function guessSection(idx, ing) {
    if (ing.s) return ing.s;
    if (/jaj/.test(norm(ing.n))) return 'Nabiał i jaja';
    const m = matchRule(idx, ing.rule || ing.n);
    return (m && CAT_SECTION[m.cat]) || 'Inne';
  }

  // entries: [{ rid, portions }], byId: id -> przepis
  function shoppingList(idx, entries, byId) {
    const map = new Map();
    for (const e of entries) {
      const r = byId[e.rid];
      if (!r) continue;
      const f = e.portions / (r.porcje || 1);
      for (const ing of r.skladniki) {
        if (ing.neutral) continue;
        const key = norm(ing.n) + '|' + (ing.u || '');
        const cur = map.get(key) || { key, name: ing.n, unit: ing.u || '', qty: ing.q == null ? null : 0, section: guessSection(idx, ing) };
        if (ing.q != null && cur.qty != null) cur.qty += ing.q * f;
        map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || a.name.localeCompare(b.name, 'pl'));
  }

  const dayAfter = (iso, n) => {
    // Sama arytmetyka na dacie: bez strefy czasowej i bez kosztownego formatowania.
    const [y, m, d] = String(iso).split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d + n));
    return isNaN(t) ? 'Invalid Date' : t.toISOString().slice(0, 10);
  };

  // Indeks glikemiczny (zalecenia z 03.12.2026: dieta z IG do 55). Bierzemy najwyższy przybliżony IG
  // spośród składników węglowodanowych (bez przypraw i ilości na łyżeczkę). To orientacja, nie wynik laboratoryjny.
  function igOf(map, ing) {
    const keys = Object.keys(map || {});
    const nk = Object.fromEntries(keys.map((k) => [norm(k), k]));
    for (const t of [ing.rule, ing.n]) if (t && nk[norm(t)]) return { k: nk[norm(t)], v: map[nk[norm(t)]] };
    for (const t of [ing.rule, ing.n]) {
      if (!t) continue;
      const hit = keys.filter((k) => looseMatch(k, t)).sort((a, b) => b.length - a.length)[0];
      if (hit) return { k: hit, v: map[hit] };
    }
    return null;
  }
  function recipeIG(map, r) {
    let top = null;
    for (const ing of r.skladniki || []) {
      if (ing.neutral || ing.drobny || /^(łyżeczk|szczypt)/.test(ing.u || '')) continue;
      const g = igOf(map, ing);
      if (g && (!top || g.v > top.v)) top = { v: g.v, n: ing.n };
    }
    const v = top ? top.v : 0;
    return { v: top ? v : null, top: top ? top.n : '', cls: v <= 55 ? 'niski' : v <= 69 ? 'sredni' : 'wysoki' };
  }

  return { norm, looseMatch, igOf, recipeIG, indexRules, matchRule, checkIngredient, checkRecipe, fmtQty, parseLine, guessSection, shoppingList, dayAfter, SECTIONS };
})();

if (typeof module !== 'undefined') module.exports = ZdsRecipes;
