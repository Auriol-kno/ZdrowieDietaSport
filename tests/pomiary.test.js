const assert = require('node:assert/strict');
const { mergeMeasurements } = require('../sync');
const { copyVisitMeasurements } = require('../pomiary');

const profile = { id: 'kid', remoteId: 'remote' };
const st = { profiles: [profile], docInfo: { visit: { date: '2099-01-01', scan: { weight: 65 } } } };
const before = JSON.stringify(st.docInfo);
assert.equal(copyVisitMeasurements(st, profile), true);
assert.equal(copyVisitMeasurements(st, profile), false);
assert.equal(JSON.stringify(st.docInfo), before);
assert.equal(st.measurements['doc-visit'].source, 'lekarz');
const local = st.measurements['doc-visit'];
const row = { client_id: local.id, member_id: 'remote', day: local.day, deleted: true };
assert.deepEqual(mergeMeasurements(st, [{...row, updated_at: new Date(local.u - 1).toISOString()}]), [local]);
assert.deepEqual(mergeMeasurements(st, [{...row, updated_at: new Date(local.u + 1).toISOString()}]), []);
assert.equal(st.measurements[local.id].del, true);
assert.equal(copyVisitMeasurements(st, profile), false);
console.log('Pomiary: kopiowanie bez utraty, scalanie oraz znacznik usunięcia OK');
