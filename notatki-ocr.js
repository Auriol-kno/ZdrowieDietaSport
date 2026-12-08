'use strict';

function redactNote(text) {
  const hidden = new Set();
  const patterns = [
    ['PESEL', /\bPESEL\s*[:=]?\s*(?:\d[ \t-]*){11}\b|\b(?:\d[ \t-]*){10}\d\b/giu],
    ['data urodzenia', /(?:data\s+urodzenia|ur\.)[ \t:=]*\d{1,4}[./-]\d{1,2}[./-]\d{1,4}/giu],
    ['numer dokumentu', /(?:nr\.?|numer|seria)\s+(?:dokumentu|dowodu(?:\s+osobistego)?|paszportu)[ \t:=]*[A-Z\d][A-Z\d /-]*/giu],
    ['adres', /(?:^|\b)(?:adres(?:\s+zamieszkania)?[ \t:=-]+|ul\.\s*|ulica\s+|al\.\s*|aleja\s+|os\.\s*|pl\.\s*|\b\d{2}-\d{3}\s+)[^\r\n]+/gimu],
  ];
  let safe = String(text);
  for (const [label, re] of patterns) safe = safe.replace(re, () => {
    hidden.add(label);
    return '[ukryto: ' + label + ']';
  });
  return { text: safe, hidden: [...hidden] };
}

function noteBlocks(text) {
  const out = [];
  let block = { h: 'Zalecenia' };
  const emit = () => { if (block.text || block.items?.length) out.push(block); };
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const item = line.match(/^(?:(\d{1,3})[.)]|[•●*–-])\s+(.+)/u);
    if (item) {
      const ol = Boolean(item[1]);
      if (block.items && block.ol !== ol) { emit(); block = { h: block.h }; }
      block.ol = ol;
      (block.items ||= []).push(item[2]);
    } else if (line.length < 90 && (line.endsWith(':') || (line === line.toUpperCase() && /\p{Lu}/u.test(line)))) {
      emit(); block = { h: line.replace(/:$/, '') };
    } else {
      if (block.items) { emit(); block = { h: block.h }; }
      block.text = [block.text, line].filter(Boolean).join('\n');
    }
  }
  emit();
  return out;
}

function suggestNoteRules(text, categories, normalize) {
  const result = new Map();
  let intent = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = normalize(raw);
    const negative = /\b(?:nie jesc|nie spozywac|unikac|wykluczyc|zakazane|wyeliminowac)\b/.test(line);
    const positive = /\b(?:wlaczyc|dozwolone|zalecane|wprowadzic)\b/.test(line);
    if (negative || positive) intent = negative ? 'zakazane' : 'dozwolone';
    else if (!line.trim() || /:\s*$/.test(line)) intent = null;
    if (!intent) continue;
    for (const category of categories) {
      for (const key of ['dozwolone', 'ograniczone', 'zakazane']) {
        if (key === intent) continue;
        for (const product of category[key] || []) {
          const label = normalize(product);
          const parts = line.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
          if (label.length < 3 || !(' ' + parts + ' ').includes(' ' + label + ' ')) continue;
          result.set(product, { product, from: key, to: intent });
        }
      }
    }
  }
  return [...result.values()];
}

if (typeof module !== 'undefined') module.exports = { redactNote, noteBlocks, suggestNoteRules };
