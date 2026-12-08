const assert = require('node:assert/strict');
const { redactNote, noteBlocks, suggestNoteRules } = require('../notatki-ocr');
const note = redactNote('PESEL: 999 999 999 99\nData urodzenia: 2090-01-02\nNumer dokumentu ABC 123456\nAdres: ul. Przykładowa 45\nZALECENIA:\n1. Więcej wody\n2. Spacer\n\nINNE:\n• Test');
assert.equal(note.hidden.length, 4);
for (const value of ['999 999', '2090', 'ABC', 'Przykładowa']) assert(!note.text.includes(value));
assert.deepEqual(noteBlocks(note.text).slice(-2), [
  { h: 'ZALECENIA', ol: true, items: ['Więcej wody', 'Spacer'] }, { h: 'INNE', ol: false, items: ['Test'] },
]);
assert.deepEqual(suggestNoteRules('Unikać:\n• miód', [{ dozwolone:['miód'] }], (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()), [
  { product:'miód', from:'dozwolone', to:'zakazane' },
]);
console.log('Notatki: redakcja identyfikatorów, sekcje, listy i propozycje OK');
