'use strict';
const { DatabaseSync } = require('node:sqlite');
const { randomUUID, createHash } = require('node:crypto');
const meals = ['sniadanie', 'ii', 'obiad', 'przekaska', 'kolacja'];
const profiles = [
  { id: 'sample-parent', name: 'Alex', role: 'rodzic', kcal: 0 },
  { id: 'sample-child', name: 'Sam', role: 'dziecko', kcal: 1700 },
];
const family = 'vitaup-local-fiction';
const emptyShared = {
  plan: {},
  pantry: [],
  shop: { checked: {} },
  recipes: [],
};
function validateShared(s) {
  requireThat(
    object(s.plan) &&
      Array.isArray(s.pantry) &&
      s.pantry.every((n) => typeof n === 'string') &&
      object(s.shop?.checked) &&
      Object.values(s.shop.checked).every((v) => typeof v === 'boolean') &&
      Array.isArray(s.recipes),
    'Invalid family data',
  );
  for (const [key, entries] of Object.entries(s.plan)) {
    const [day, slot, ...extra] = key.split('|');
    requireThat(
      !extra.length &&
        validDate(day) &&
        meals.includes(slot) &&
        Array.isArray(entries) &&
        entries.every(
          (e) =>
            object(e) &&
            (typeof e.name === 'string' || typeof e.rid === 'string') &&
            (!('kcal' in e) || Number.isFinite(e.kcal)) &&
            (!('portions' in e) || Number.isFinite(e.portions)),
        ),
      'Invalid meal plan',
    );
  }
  for (const r of s.recipes)
    requireThat(
      object(r) &&
        typeof r.id === 'string' &&
        typeof r.name === 'string' &&
        Array.isArray(r.skladniki) &&
        Array.isArray(r.kroki) &&
        r.skladniki.every((i) => object(i) && typeof i.n === 'string') &&
        r.kroki.every((k) => object(k) && typeof k.t === 'string'),
      'Invalid recipe',
    );
  return { plan: s.plan, pantry: s.pantry, shop: s.shop, recipes: s.recipes };
}
const digest = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
const object = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
function requireThat(condition, message) {
  if (!condition) throw Error(message);
}
function validDate(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    !isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function validateDays(days) {
  requireThat(object(days), 'Invalid journal');
  const ids = new Set();
  for (const [key, day] of Object.entries(days)) {
    const [date, profile, ...extra] = key.split('|');
    requireThat(
      validDate(date) &&
        profiles.some((p) => p.id === profile) &&
        !extra.length,
      'Invalid journal scope',
    );
    requireThat(
      object(day) &&
        object(day.meals) &&
        Object.keys(day).every((k) =>
          ['water', 'meals', 'u', 'drinks', 'activities'].includes(k),
        ),
      'Unsupported day',
    );
    for (const [slot, m] of Object.entries(day.meals)) {
      requireThat(
        meals.includes(slot) &&
          object(m) &&
          typeof m.done === 'boolean' &&
          Array.isArray(m.items) &&
          Object.keys(m).every((k) =>
            ['done', 'items', 'photo', 'photos'].includes(k),
          ),
        'Unsupported meal',
      );
      const photos = m.photos ?? [];
      requireThat(Array.isArray(photos), 'Invalid photos');
      for (const photo of [...photos, ...(m.photo ? [m.photo] : [])])
        requireThat(
          object(photo) &&
            typeof photo.src === 'string' &&
            /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(
              photo.src,
            ),
          'Invalid photo',
        );
      for (const item of m.items) {
        requireThat(
          object(item) &&
            typeof item.name === 'string' &&
            item.name.trim() &&
            item.name.length <= 240 &&
            Object.keys(item).every((k) =>
              [
                'name',
                'id',
                'kcal',
                'by',
                'from',
                'kid',
                'prop',
                'acc',
                'rej',
              ].includes(k),
            ),
          'Unsupported entry',
        );
        for (const flag of ['kid', 'prop', 'acc', 'rej'])
          if (flag in item)
            requireThat(typeof item[flag] === 'boolean', 'Invalid flag');
        for (const role of ['by', 'from'])
          if (role in item)
            requireThat(
              ['rodzic', 'dziecko', 'dorosły'].includes(item[role]),
              'Invalid role',
            );
        if ('id' in item) {
          requireThat(
            typeof item.id === 'string' &&
              item.id.length > 0 &&
              !ids.has(item.id),
            'Duplicate entry',
          );
          ids.add(item.id);
        }
        if ('kcal' in item)
          requireThat(
            Number.isFinite(item.kcal) && item.kcal >= 0,
            'Invalid entry',
          );
      }
    }
    if ('water' in day)
      requireThat(
        Number.isInteger(day.water) && day.water >= 0,
        'Invalid water',
      );
    for (const [field, unit] of [
      ['activities', 'min'],
      ['drinks', 'ml'],
    ])
      if (field in day) {
        requireThat(
          Array.isArray(day[field]) &&
            day[field].every(
              (v) =>
                object(v) &&
                typeof v.name === 'string' &&
                v.name.trim() &&
                Number.isInteger(v[unit]) &&
                v[unit] > 0 &&
                Object.keys(v).every((k) => ['name', unit].includes(k)),
            ),
          'Unsupported record',
        );
      }
  }
}
class Journal {
  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
    this.db.exec(
      'PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS journal(id INTEGER PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, epoch INTEGER NOT NULL, undo TEXT); CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY, signature TEXT NOT NULL)',
    );
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS copies(id TEXT PRIMARY KEY, created TEXT NOT NULL, payload TEXT NOT NULL)',
    );
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS shared(id INTEGER PRIMARY KEY, data TEXT NOT NULL, undo TEXT)',
    );
    this.db
      .prepare('INSERT OR IGNORE INTO shared VALUES(1,?,NULL)')
      .run(JSON.stringify(emptyShared));
    this.db
      .prepare('INSERT OR IGNORE INTO journal VALUES(1,?,0,0,NULL)')
      .run('{}');
  }
  row() {
    return this.db.prepare('SELECT * FROM journal WHERE id=1').get();
  }
  snapshot(actor) {
    const row = this.row(),
      days = JSON.parse(row.data);
    const members = profiles.filter(
      (p) => actor.role === 'rodzic' || actor.id === p.id,
    );
    for (const key of Object.keys(days)) {
      if (!members.some((p) => key.endsWith('|' + p.id))) {
        delete days[key];
        continue;
      }
      if (!actor.panel)
        for (const m of Object.values(days[key].meals))
          for (const it of m.items) delete it.kcal;
    }
    const shared = JSON.parse(
      this.db.prepare('SELECT data FROM shared WHERE id=1').get().data,
    );
    if (!actor.panel) {
      for (const entries of Object.values(shared.plan))
        for (const e of entries) delete e.kcal;
      for (const r of shared.recipes) delete r.kcal;
    }
    return {
      profiles: members.map((p) =>
        actor.panel ? { ...p } : { id: p.id, role: p.role, name: p.name },
      ),
      days,
      fam: { id: family, name: 'VitaUp Test', role: actor.role },
      meId: actor.id,
      current: actor.id,
      epoch: row.epoch,
      revision: row.rev,
      ...shared,
    };
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn(this.row());
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  edit(actor, op) {
    requireThat(
      validDate(op.date) &&
        profiles.some((p) => p.id === op.profile) &&
        (op.profile === actor.id || (actor.role === 'rodzic' && actor.panel)),
      'Profile access denied',
    );
    requireThat(
      typeof op.request === 'string' && /^[a-f\d-]{36}$/i.test(op.request),
      'Invalid request',
    );
    return this.transaction((row) => {
      requireThat(row.epoch === op.epoch, 'Journal restored; reload');
      const signature = digest([actor.id, op]),
        previous = this.db
          .prepare('SELECT signature FROM receipts WHERE id=?')
          .get(op.request);
      if (previous) {
        requireThat(previous.signature === signature, 'Conflicting retry');
        return;
      }
      const days = JSON.parse(row.data),
        key = op.date + '|' + op.profile;
      const day = (days[key] ||= { meals: {}, water: 0 });
      if (op.kind === 'water') {
        requireThat(op.amount === 1, 'Invalid glass');
        day.water = (day.water || 0) + 1;
      } else if (['drinks', 'activities'].includes(op.kind)) {
        const unit = op.kind === 'drinks' ? 'ml' : 'min',
          max = unit === 'ml' ? 3000 : 1440;
        requireThat(
          typeof op.name === 'string' &&
            op.name.trim() &&
            op.name.length <= 240 &&
            Number.isInteger(op.amount) &&
            op.amount > 0 &&
            op.amount <= max,
          'Invalid quantity',
        );
        (day[op.kind] ||= []).push({ name: op.name.trim(), [unit]: op.amount });
      } else {
        requireThat(
          !op.kind &&
            meals.includes(op.meal) &&
            typeof op.name === 'string' &&
            op.name.trim().length > 0 &&
            op.name.length <= 240,
          'Invalid meal',
        );
        const m = (day.meals[op.meal] ||= { done: false, items: [] });
        if (op.item) {
          const it = m.items.find((i) => i.id === op.item);
          requireThat(it && it.name === op.before, 'Entry changed; reload');
          it.name = op.name.trim();
        } else m.items.push({ id: randomUUID(), name: op.name.trim() });
      }
      day.u = Date.now();
      this.db
        .prepare('UPDATE journal SET data=?, rev=rev+1, undo=NULL WHERE id=1')
        .run(JSON.stringify(days));
      this.db
        .prepare('INSERT INTO receipts VALUES(?,?)')
        .run(op.request, signature);
    });
  }
  backup(actor) {
    requireThat(
      actor.role === 'rodzic' && actor.panel,
      'Parent panel required',
    );
    const state = this.snapshot(actor);
    const payload = {
      app: 'ZdrowieDietaSport',
      format: 1,
      createdAt: new Date().toISOString(),
      device: 'VitaUp local',
      state,
    };
    return { ...payload, sha256: digest(payload) };
  }
  archive(actor) {
    const file = this.backup(actor),
      id = randomUUID();
    this.db
      .prepare('INSERT INTO copies VALUES(?,?,?)')
      .run(id, file.createdAt, JSON.stringify(file));
    return id;
  }
  copies(actor) {
    requireThat(
      actor.role === 'rodzic' && actor.panel,
      'Parent panel required',
    );
    return this.db
      .prepare('SELECT id, created FROM copies ORDER BY created DESC')
      .all();
  }
  copy(actor, id) {
    requireThat(
      actor.role === 'rodzic' && actor.panel,
      'Parent panel required',
    );
    const r = this.db.prepare('SELECT payload FROM copies WHERE id=?').get(id);
    requireThat(r, 'Missing backup');
    return JSON.parse(r.payload);
  }
  validate(actor, file) {
    requireThat(
      actor.role === 'rodzic' && actor.panel,
      'Parent panel required',
    );
    requireThat(
      object(file) &&
        file.format === 1 &&
        file.app === 'ZdrowieDietaSport' &&
        object(file.state),
      'Unsupported backup format',
    );
    const { sha256, ...payload } = file;
    if (sha256 !== undefined)
      requireThat(sha256 === digest(payload), 'Damaged backup');
    const s = file.state;
    requireThat(
      s.fam?.id === family &&
        Array.isArray(s.profiles) &&
        s.profiles.length === profiles.length &&
        profiles.every((p) =>
          s.profiles.some((x) => x.id === p.id && x.role === p.role),
        ),
      'Foreign backup',
    );
    validateShared(s);
    requireThat(
      Object.keys(s).every((k) =>
        [
          'profiles',
          'days',
          'fam',
          'meId',
          'current',
          'epoch',
          'revision',
          'plan',
          'pantry',
          'recipes',
          'shop',
        ].includes(k),
      ),
      'Unsupported backup section',
    );
    validateDays(s.days);
    return s.days;
  }
  preview(actor, file) {
    const days = this.validate(actor, file),
      row = this.row();
    return {
      sharedCounts: [
        Object.keys(file.state.plan).length,
        file.state.recipes.length,
        file.state.pantry.length,
      ],
      revision: row.rev,
      existing: Object.keys(JSON.parse(row.data)).length,
      incoming: Object.keys(days).length,
      hash: digest(file),
    };
  }
  restore(actor, file, preview) {
    return this.transaction((row) => {
      const days = structuredClone(this.validate(actor, file));
      requireThat(
        row.rev === preview.revision && preview.hash === digest(file),
        'Preview expired',
      );
      for (const day of Object.values(days))
        for (const m of Object.values(day.meals))
          for (const it of m.items) it.id ||= randomUUID();
      this.archive(actor);
      this.db
        .prepare('UPDATE shared SET undo=data,data=? WHERE id=1')
        .run(JSON.stringify(validateShared(file.state)));
      this.db
        .prepare(
          'UPDATE journal SET undo=data, data=?, rev=rev+1, epoch=epoch+1 WHERE id=1',
        )
        .run(JSON.stringify(days));
    });
  }
  undo(actor, revision) {
    requireThat(
      actor.role === 'rodzic' && actor.panel,
      'Parent panel required',
    );
    this.transaction((row) => {
      requireThat(row.undo !== null && row.rev === revision, 'Undo expired');
      this.db.exec('UPDATE shared SET data=undo,undo=NULL WHERE id=1');
      this.db.exec(
        'UPDATE journal SET data=undo, undo=NULL, rev=rev+1, epoch=epoch+1 WHERE id=1',
      );
    });
  }
}
module.exports = { Journal, profiles };
