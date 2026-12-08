'use strict';

function parseTanita(text) {
  const values = {};
  const labels = [
    ['clothes', 'CLOTHES\\s*(?:WEIGHT|WT)'], ['fatMass', 'FAT\\s*MASS'], ['muscle', 'MUSCLE\\s*MASS'],
    ['fat', 'FAT\\s*%'], ['tbwPct', 'TBW\\s*%'], ['tbw', 'TBW'],
    ['height', 'HEIGHT'], ['weight', 'WEIGHT'], ['ffm', 'FFM'], ['bmi', 'BMI'], ['imp', 'IMPEDANCE'],
  ];
  const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
  const number = (s) => Number(s.replace(/O/g, '0').replace(',', '.'));
  const input = String(text).toUpperCase();
  const date = input.match(/([0-9O]{1,2})\s*\/\s*([A-Z]{3})\s*\/\s*([0-9O]{4})(?:\s+([0-9O]{1,2}):([0-9O]{2}))?/);
  if (date && months.includes(date[2])) {
    const day = [number(date[3]), months.indexOf(date[2]) + 1, number(date[1])].map((x) => String(x).padStart(2, '0')).join('-');
    const ts = Date.parse(day);
    if (!isNaN(ts) && new Date(ts).toISOString().slice(0, 10) === day) values.day = day;
    if (date[4] && number(date[4]) < 24 && number(date[5]) < 60) {
      values.time = [date[4], date[5]].map((x) => String(number(x)).padStart(2, '0')).join(':');
    }
  }
  let inRange = false;
  const numeric = '[0-9O]+(?:[.,][0-9O]+)?';
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (/DESIRABLE\s*RANGE/.test(line)) { inRange = true; continue; }
    for (const [k, label] of labels) {
      const match = line.match(new RegExp('^' + label + '\\s*[:=]?\\s*(' + numeric + ')(?=\\s|[%ΩKCO]|$)'));
      if (!match) continue;
      if (!inRange && values[k] == null) values[k] = number(match[1]);
      if (inRange && (k === 'fat' || k === 'fatMass')) {
        const range = line.match(new RegExp('(' + numeric + ')\\s*[-–~]\\s*(' + numeric + ')'));
        if (range) (values.range ||= {})[k] = number(range[1]) + '–' + number(range[2]);
      }
      break;
    }
  }
  return values;
}

if (typeof module !== 'undefined') module.exports = { parseTanita };
