// What must stay true of the tire, whatever the settings. Run: node --test tests/*.test.js
const assert = require('node:assert/strict');
const test = require('node:test');
const { DEFAULTS, solveTire } = require('../src/physics.js');

const tire = (change = {}) => solveTire({ ...DEFAULTS, camber: 0, ...change });
const grip = change => Math.abs(tire(change).Fy);

test('the road carries exactly the weight on the tire', () => {
  for (const load of [1, 4.2, 9]) {
    const result = tire({ load });
    const area = result.contactArea / result.cells.length;
    const carried = result.cells.reduce((sum, cell) => sum + cell.p * area, 0);
    assert.ok(Math.abs(carried - load * 1000) < 1e-6 * load * 1000);
  }
});

test('going straight, nothing pushes sideways and nothing slides', () => {
  const result = tire({ slip: 0 });
  assert.equal(Math.abs(result.Fy), 0);
  assert.equal(result.slidingFraction, 0);
});

test('left and right are mirror images', () => {
  for (const slip of [1, 4, 9, 16]) assert.ok(Math.abs(tire({ slip }).Fy + tire({ slip: -slip }).Fy) < 1e-6);
});

test('the rubber never pushes harder than friction allows', () => {
  for (const slip of [0, 2, 5, 9, 16]) {
    for (const load of [0.5, 4, 10]) {
      const result = tire({ slip, load });
      assert.ok(Math.abs(result.Fy) <= result.capability + 1e-6, `${slip} degrees, ${load} kN`);
      assert.ok(result.slidingFraction >= 0 && result.slidingFraction <= 1);
    }
  }
});

test('with the wings pressing, grip rises with steering, peaks, then drops', () => {
  for (const compound of ['soft', 'medium', 'hard']) {
    const curve = Array.from({ length: 17 }, (_, slip) => grip({ slip, compound, load: 6.5 }));
    const top = Math.max(...curve);
    const peak = curve.indexOf(top);
    assert.ok(peak >= 5 && peak <= 10, `${compound}: peak at ${peak} degrees`);
    for (let slip = 1; slip <= peak; slip++) assert.ok(curve[slip] > curve[slip - 1]);
    assert.ok(Math.min(...curve.slice(peak)) < top * 0.96, compound);
  }
});

test('more weight gives more grip, but less friction for each kilo', () => {
  for (const slip of [2, 8, 14]) {
    assert.ok(grip({ load: 8, slip }) > grip({ load: 4, slip }));
    assert.ok(grip({ load: 4, slip }) > grip({ load: 2, slip }));
  }
  assert.ok(tire({ load: 2 }).mu > tire({ load: 4 }).mu && tire({ load: 4 }).mu > tire({ load: 8 }).mu);
});

test('each tire is best near its own temperature, and soft grips most', () => {
  for (const [compound, best] of [['soft', 99], ['medium', 93], ['hard', 88]]) {
    const at = temperature => solveTire({ ...DEFAULTS, compound, slip: 10 }, 10, temperature).capability;
    assert.ok(at(best) > at(best - 40) && at(best) > at(best + 40), compound);
  }
  const top = compound => solveTire({ ...DEFAULTS, compound }, 10, 95).capability;
  assert.ok(top('soft') > top('medium') && top('medium') > top('hard'));
});

test('a tire in the air does nothing, and does not break anything', () => {
  const result = tire({ load: 0, slip: 10 });
  assert.equal(result.Fy, 0);
  assert.equal(result.contactArea, 0);
  for (const [name, value] of Object.entries(result)) if (typeof value === 'number') assert.ok(Number.isFinite(value), name);
});

test('the soft tire has more to give, the hard one answers first', () => {
  assert.ok(grip({ compound: 'hard', slip: 3 }) > grip({ compound: 'soft', slip: 3 }));
  assert.ok(tire({ compound: 'soft' }).capability > tire({ compound: 'hard' }).capability);
});

test('impossible values are refused instead of spreading', () => {
  assert.throws(() => tire({ load: NaN }), /load/);
  assert.throws(() => tire({ speed: Infinity }), /speed/);
  assert.throws(() => solveTire(DEFAULTS, 4, 90, 0), /grid/);
});
