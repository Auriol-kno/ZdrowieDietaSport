const assert = require('node:assert/strict');
const { parseTanita } = require('../tanita');

const result = parseTanita(`O3/DEC/2O26 2O:4O
HEIGHT: 17O,5 cm
CLOTHES WEIGHT 1,2 k9
WEIGHT 71,O k9
FAT % 21.O %
FAT MASS 14,9 kg
FFM 56,1 kg
MUSCLE MASS 52.6 kg
TBW 38,5 kg
TBW % 54,2 %
BMI 24,4
IMPEDANCE 5O1 Ω
DESIRABLE RANGE
FAT % 15,0 - 25.0
FAT MASS 10,0 – 20,O k9`);
assert.deepEqual(result, { day:'2026-12-03', time:'20:40', height:170.5, clothes:1.2, weight:71,
  fat:21, fatMass:14.9, ffm:56.1, muscle:52.6, tbw:38.5, tbwPct:54.2, bmi:24.4, imp:501,
  range:{ fat:'15–25', fatMass:'10–20' } });
assert.deepEqual(parseTanita('PESEL 11111111111\n31/FEB/2099\nDESIRABLE RANGE\nWEIGHT 80 KG'), {});
console.log('Tanita: pola, typowe błędy OCR, zakresy i błędna data OK');
