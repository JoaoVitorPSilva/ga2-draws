import test from 'node:test';
import assert from 'node:assert/strict';
import { MACHINES, drawsUntil, manyDraws, nextDraw } from '../calc.js';

const [mega, standard, standard2] = MACHINES;
const near = (actual, expected, margin, label) =>
  assert.ok(Math.abs(actual - expected) <= margin, `${label}: got ${actual}, expected ${expected}`);

test('prize counts match the machines', () => {
  const count = (m) => m.tiers.reduce((n, t) => n + t.repeat.count + t.gear.count, 0);
  assert.deepEqual(MACHINES.map(count), [100, 20, 20]);
});

test('known gold odds', () => {
  near(nextDraw(mega, [0, 0, 0])[0].any, 0.28, 1e-9, 'fresh Mega');
  near(nextDraw(mega, [25, 20, 0])[0].any, 0.158, 0.0005, 'Mega with 25 gold and 20 red');
  near(nextDraw(standard, [0, 0, 0, 0, 0])[0].any, 0.08, 1e-9, 'fresh standard');
  near(nextDraw(standard, [0, 4, 4, 4, 1])[0].any, 0.348, 0.0005, 'standard, only gold left');
  near(nextDraw(standard2, [0, 4, 4, 4, 2])[0].any, 0.571, 0.0005, 'standard with 2 materials, only gold left');
});

test('one draw agrees with the next draw', () => {
  const owned = [3, 10, 0];
  const next = nextDraw(mega, owned);
  manyDraws(mega, owned, 1).forEach((m, i) => {
    near(m.atLeastOne, next[i].any, 1e-12, 'tier');
    near(m.onePiece, next[i].onePiece, 1e-12, 'one piece');
  });
});

// A plain simulation written separately from the exact calculation.
function simulate(machine, owned, draws, runs) {
  let seed = 12345;
  const random = () => { // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hits = machine.tiers.map(() => 0);
  const gained = machine.tiers.map(() => 0);
  let waited = 0;
  for (let run = 0; run < runs; run++) {
    const pool = machine.tiers.flatMap((t, i) => [
      ...Array.from({ length: t.gear.count - owned[i] }, () => ({ i, weight: t.gear.weight, leaves: true })),
      ...Array.from({ length: t.repeat.count }, () => ({ i, weight: t.repeat.weight, leaves: false })),
    ]);
    const seen = new Set();
    let firstGold = 0;
    for (let n = 1; n <= draws || !firstGold; n++) {
      let roll = random() * pool.reduce((a, p) => a + p.weight, 0);
      let at = 0;
      while ((roll -= pool[at].weight) >= 0) at++;
      const prize = pool[at];
      if (prize.leaves) pool.splice(at, 1);
      if (n <= draws) { seen.add(prize.i); if (prize.leaves) gained[prize.i]++; }
      if (prize.i === 0 && !firstGold) firstGold = n;
    }
    seen.forEach((i) => hits[i]++);
    waited += firstGold;
  }
  return { hits: hits.map((h) => h / runs), gained: gained.map((g) => g / runs), untilGold: waited / runs };
}

for (const [machine, owned, draws] of [[mega, [25, 20, 0], 10], [standard, [1, 1, 2, 3, 0], 10], [standard2, [0, 0, 0, 0, 0], 5]]) {
  test(`${machine.name} agrees with a simulation`, () => {
    const exact = manyDraws(machine, owned, draws);
    const sim = simulate(machine, owned, draws, 40000);
    exact.forEach((e, i) => {
      near(e.atLeastOne, sim.hits[i], 0.012, `${machine.tiers[i].name} at least one`);
      near(e.newGear, sim.gained[i], 0.04, `${machine.tiers[i].name} new gear`);
    });
    near(drawsUntil(machine, owned, 0), sim.untilGold, sim.untilGold * 0.03, 'draws until gold');
  });
}

test('owning everything in a tier', () => {
  assert.equal(drawsUntil(mega, [40, 0, 0], 0), Infinity);
  assert.equal(nextDraw(mega, [40, 0, 0])[0].any, 0);
  assert.equal(manyDraws(mega, [40, 0, 0], 5)[0].onePiece, 0);
});
