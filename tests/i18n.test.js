'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const i18n = require('../i18n');
const english = require('../data/en.json');

test('zmiana języka lokalizuje szablon i zachowuje treść użytkownika', async () => {
  const pref = new Map();
  global.localStorage = { getItem: (key) => pref.get(key), setItem: (key, value) => pref.set(key, value) };
  global.document = { documentElement: { lang: 'pl' } };
  global.fetch = async (path) => {
    assert.equal(path, 'data/en.json');
    return { ok: true, json: async () => english };
  };
  assert.equal(i18n.preferred(), 'pl');
  const app = () => i18n.html`<button aria-label="Ustawienia" data-action="plan">Dziś</button><span>${'Dziś'}</span>`;
  assert.equal(app(), '<button aria-label="Ustawienia" data-action="plan">Dziś</button><span>Dziś</span>');
  await i18n.set('en');
  assert.equal(i18n.preferred(), 'en');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(i18n.locale(), 'en-GB');
  assert.equal(app(), '<button aria-label="Settings" data-action="plan">Today</button><span>Dziś</span>');
  assert.equal(i18n.t('Owsianka z jabłkiem i cynamonem'), 'Apple and cinnamon porridge');
  assert.equal(i18n.t('  Posiłki '), '  Meals ');
  await i18n.set('pl');
  assert.equal(i18n.preferred(), 'pl');
  assert.equal(i18n.locale(), 'pl-PL');
  assert.equal(i18n.t('  Posiłki '), '  Posiłki ');
});
