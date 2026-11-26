// Run: node test.js
const assert = require('assert');
const { dateKey, validDays } = require('./app.js');
assert.strictEqual(dateKey(new Date(2026, 0, 5)), '2026-01-05');
assert.strictEqual(dateKey(new Date(2026, 10, 26, 23, 59)), '2026-11-26'); // late night stays local
assert.strictEqual(dateKey(new Date(2026, 11, 31, 0, 1)), '2026-12-31');
assert.ok(validDays(['2026-11-26']));
assert.ok(validDays([]));
assert.ok(!validDays('2026-11-26'));
assert.ok(!validDays(['26/11/2026']));
assert.ok(!validDays([123]));
console.log('ok');
