// Exact lucky draw odds: every possible order of prizes is counted, nothing is simulated.
//
// Each tier has `gear` (leaves the machine once you own it) and `repeat` (can be won again and again).
// `weight` is how often one prize comes out compared with the others.

const tier = (id, name, repeat, gear) => ({
  id, name,
  repeat: { count: repeat[0], weight: repeat[1] },
  gear: { count: gear[0], weight: gear[1] },
});

export const MACHINES = [
  {
    id: 'mega',
    name: 'Mega Lucky Draw',
    about: '100 prizes',
    price5: 800,
    tiers: [
      tier('gold', 'Gold', [0, 0], [40, 70]),
      tier('red', 'Red', [8, 80], [32, 80]),
      tier('green', 'Green', [20, 200], [0, 0]),
    ],
  },
  {
    id: 'standard',
    name: 'Standard draw',
    about: '20 prizes, 3 of them materials',
    price5: 1200,
    tiers: [
      tier('gold', 'Gold', [0, 0], [4, 200]),
      tier('red', 'Red', [0, 0], [4, 300]),
      tier('green', 'Green', [0, 0], [4, 600]),
      tier('blue', 'Blue', [0, 0], [4, 800]),
      tier('grey', 'Grey', [3, 500], [1, 900]),
    ],
  },
  {
    id: 'standard2',
    name: 'Standard draw, 2 materials',
    about: '20 prizes, 2 of them materials',
    price5: 1200,
    tiers: [
      tier('gold', 'Gold', [0, 0], [4, 200]),
      tier('red', 'Red', [0, 0], [4, 300]),
      tier('green', 'Green', [0, 0], [4, 600]),
      tier('blue', 'Blue', [0, 0], [4, 800]),
      tier('grey', 'Grey', [2, 300], [2, 900]),
    ],
  },
];

const sum = (values) => values.reduce((a, b) => a + b, 0);
const repeatWeight = (t) => t.repeat.count * t.repeat.weight;
const gearWeight = (t, owned) => (t.gear.count - owned) * t.gear.weight;

// The next draw. `owned` is how much gear of each tier you have, in the machine's tier order.
export function nextDraw({ tiers }, owned) {
  const total = sum(tiers.map((t, i) => repeatWeight(t) + gearWeight(t, owned[i])));
  return tiers.map((t, i) => ({
    any: total ? (repeatWeight(t) + gearWeight(t, owned[i])) / total : 0,
    gear: total ? gearWeight(t, owned[i]) / total : 0,
    onePiece: total && owned[i] < t.gear.count ? t.gear.weight / total : 0,
  }));
}

// Spread of what you own after some draws. Draws that would land on tier `skip` are thrown away,
// so what is left adds up to the chance of never seeing that tier.
function after(machine, owned, draws, skip = -1) {
  let spread = new Map([[owned.join(), 1]]);
  for (let n = 0; n < draws; n++) {
    const next = new Map();
    const add = (key, p) => { if (p > 0) next.set(key, (next.get(key) ?? 0) + p); };
    for (const [key, chance] of spread) {
      const now = key.split(',').map(Number);
      nextDraw(machine, now).forEach((odds, i) => {
        if (i === skip) return;
        add(key, chance * (odds.any - odds.gear));
        if (odds.gear > 0) add(now.map((c, j) => (j === i ? c + 1 : c)).join(), chance * odds.gear);
      });
    }
    spread = next;
  }
  return spread;
}

// Over several draws, for each tier: chance of at least one, new gear on average,
// and the chance that one particular piece you don't own yet is among it.
export function manyDraws(machine, owned, draws) {
  const spread = after(machine, owned, draws);
  return machine.tiers.map((t, i) => {
    const left = t.gear.count - owned[i];
    const newGear = sum([...spread].map(([key, chance]) => chance * (Number(key.split(',')[i]) - owned[i])));
    return {
      atLeastOne: 1 - sum([...after(machine, owned, draws, i).values()]),
      newGear,
      onePiece: left > 0 ? newGear / left : 0,
    };
  });
}

// Average number of draws until the next gear of a tier comes out. Infinity if you own it all.
export function drawsUntil(machine, owned, target) {
  if (owned[target] >= machine.tiers[target].gear.count) return Infinity;
  const known = new Map();
  const from = (now) => {
    const key = now.join();
    if (known.has(key)) return known.get(key);
    const odds = nextDraw(machine, now);
    let stay = 0;
    let onward = 0;
    odds.forEach(({ any, gear }, i) => {
      stay += any - gear;
      if (i !== target && gear > 0) onward += gear * from(now.map((c, j) => (j === i ? c + 1 : c)));
    });
    const draws = (1 + onward) / (1 - stay);
    known.set(key, draws);
    return draws;
  };
  return from(owned);
}
