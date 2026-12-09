'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { Journal } = require('../tools/vitaup-local/store');
test('Dwie sesje, ponowienie zapisu, konflikt, role, przywracanie i cofnięcie', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vitaup-db-'));
  const a = new Journal(join(dir, 'journal.sqlite')),
    b = new Journal(join(dir, 'journal.sqlite'));
  const child = { id: 'sample-child', role: 'dziecko', panel: false },
    parent = { id: 'sample-parent', role: 'rodzic', panel: true };
  const date = new Date(Date.now() - 86400000).toISOString().slice(0, 10),
    key = date + '|' + child.id;
  const entry = (name) => ({
    profile: child.id,
    date,
    epoch: 0,
    request: randomUUID(),
    meal: 'obiad',
    name,
  });
  const read = () => b.snapshot(child).days[key].meals.obiad.items;
  try {
    const first = entry('Zupa');
    a.edit(child, first);
    b.edit(child, first);
    assert.equal(read().length, 1);
    const item = read()[0].id;
    const change = { ...entry('Zupa z ryżem'), item, before: 'Zupa' };
    a.edit(parent, change);
    b.edit(child, entry('Owoce'));
    assert.throws(
      () => b.edit(child, { ...change, request: randomUUID(), name: 'Inne' }),
      /changed/,
    );
    assert.deepEqual(
      read().map((x) => x.name),
      ['Zupa z ryżem', 'Owoce'],
    );
    assert.throws(
      () => a.edit(child, { ...entry('Obcy'), profile: parent.id }),
      /denied/,
    );
    const file = a.backup(parent);
    assert.throws(() => a.backup(child));
    assert.throws(() => a.backup({ ...parent, panel: false }));
    assert.throws(() => a.preview(parent, { ...file, format: 2 }));
    const broken = structuredClone(file);
    broken.state.days = {};
    assert.throws(() => a.preview(parent, broken), /Damaged/);
    const other = structuredClone(file);
    delete other.sha256;
    other.state.fam.id = 'other';
    assert.throws(() => a.preview(parent, other), /Foreign/);
    const legacy = structuredClone(file);
    delete legacy.sha256;
    legacy.state.pantry = ['Ryż'];
    legacy.state.plan[date + '|obiad'] = [{ name: 'Zupa', kcal: 321 }];
    a.restore(parent, legacy, a.preview(parent, legacy));
    assert.deepEqual(b.snapshot(child).pantry, ['Ryż']);
    assert.equal(b.snapshot(child).plan[date + '|obiad'][0].kcal, undefined);
    assert.equal(b.snapshot(parent).plan[date + '|obiad'][0].kcal, 321);
    a.undo(parent, a.snapshot(parent).revision);
    assert.deepEqual(b.snapshot(child).pantry, []);
    const stale = a.preview(parent, file);
    a.edit(child, { ...entry('Dodatek'), epoch: a.row().epoch });
    assert.throws(() => a.restore(parent, file, stale), /expired/);
    a.restore(parent, file, a.preview(parent, file));
    assert.equal(read().length, 2);
    assert.throws(() => a.edit(child, first), /restored/);
    a.undo(parent, a.snapshot(parent).revision);
    assert.equal(read().length, 3);
  } finally {
    a.db.close();
    b.db.close();
    rmSync(dir, { recursive: true });
  }
});
