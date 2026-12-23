import { MACHINES, drawsUntil, manyDraws, nextDraw } from './calc.js';

const TIMES = [1, 5, 10, 20, 50];
const STORE = 'ga2-draws';
const $ = (id) => document.getElementById(id);

// owned[machine][tier] is a set of marked capsules. Only its size matters for the odds.
const state = { machine: MACHINES[0], times: 5, owned: {}, prices: {} };

function el(tag, props = {}, ...children) {
  const { aria = {}, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  for (const [key, value] of Object.entries(aria)) node.setAttribute(`aria-${key}`, value);
  node.append(...children);
  return node;
}
const capsule = (id, size) => el('img', { src: `icons/${id}.png`, width: size, height: size, alt: '' });
const percent = (p) => {
  if (p <= 0) return '0%';
  if (p < 0.0005) return '<0.1%';
  if (p > 0.9995) return '>99.9%';
  return `${(p * 100).toFixed(1).replace('.0', '')}%`;
};
const number = (n) => n.toLocaleString('en', { maximumFractionDigits: n < 100 ? 1 : 0 });

function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { /* start fresh */ }
  state.machine = MACHINES.find((m) => m.id === saved.machine) ?? MACHINES[0];
  state.times = TIMES.includes(saved.times) ? saved.times : 5;
  for (const m of MACHINES) {
    state.owned[m.id] = m.tiers.map((t) => {
      const marked = saved.owned?.[m.id]?.[t.id];
      return new Set((Array.isArray(marked) ? marked : []).filter((n) => Number.isInteger(n) && n >= 0 && n < t.gear.count));
    });
    const price = saved.coins?.[m.id];
    state.prices[m.id] = Number.isFinite(price) && price >= 0 ? price : m.price5;
  }
}
function save() {
  const owned = Object.fromEntries(MACHINES.map((m) =>
    [m.id, Object.fromEntries(m.tiers.map((t, i) => [t.id, [...state.owned[m.id][i]]]))]));
  // Only prices you changed are kept, so a new default still reaches you.
  const coins = Object.fromEntries(MACHINES.filter((m) => state.prices[m.id] !== m.price5).map((m) => [m.id, state.prices[m.id]]));
  try {
    localStorage.setItem(STORE, JSON.stringify({ machine: state.machine.id, times: state.times, owned, coins }));
  } catch { /* private window: works, just isn't remembered */ }
}

const marks = () => state.owned[state.machine.id];
const counts = () => marks().map((set) => set.size);

function step(tier, by) {
  const set = marks()[tier];
  const { count } = state.machine.tiers[tier].gear;
  if (by > 0) {
    const free = Array.from({ length: count }, (_, n) => n).find((n) => !set.has(n));
    if (free !== undefined) set.add(free);
  } else if (set.size) set.delete(Math.max(...set));
  update();
}

function buildMachines() {
  $('machines').replaceChildren(...MACHINES.map((m) => {
    const button = el('button', { type: 'button', aria: { pressed: m === state.machine } },
      el('b', { textContent: m.name }), el('small', { textContent: m.about }));
    button.onclick = () => {
      state.machine = m;
      for (const b of $('machines').children) b.setAttribute('aria-pressed', b === button);
      buildTiers();
      update();
    };
    return button;
  }));
}

function buildTiers() {
  $('tiers').replaceChildren(...state.machine.tiers.map((t, i) => {
    const head = el('div', { className: 'tier-head' }, capsule(t.id, 32), el('h3', { textContent: t.name }));
    if (t.gear.count) {
      const less = el('button', { type: 'button', textContent: '−', aria: { label: `One ${t.name} less` } });
      const more = el('button', { type: 'button', textContent: '+', aria: { label: `One ${t.name} more` } });
      less.onclick = () => step(i, -1);
      more.onclick = () => step(i, 1);
      head.append(el('div', { className: 'stepper' }, less, el('output', { id: `count-${t.id}` }), more));
    }
    const box = el('div', { className: `tier ${t.id}` }, head);
    const grid = el('div', { className: 'capsules' });
    for (let n = 0; n < t.gear.count; n++) {
      const button = el('button', { type: 'button', tabIndex: -1, aria: { label: `${t.name} gear ${n + 1}` } }, capsule(t.id, 32));
      button.onclick = () => {
        const set = marks()[i];
        if (!set.delete(n)) set.add(n);
        update();
      };
      grid.append(button);
    }
    for (let n = 0; n < t.repeat.count; n++) grid.append(el('span', { className: 'item' }, capsule(t.id, 32)));
    box.append(grid);
    if (t.repeat.count) {
      box.append(el('p', { textContent: t.gear.count
        ? `The ${t.repeat.count} grey tiles are materials. They never leave the machine.`
        : `These ${t.repeat.count} never leave the machine, so having them doesn't change your odds.` }));
    }
    return box;
  }));
}

function update() {
  const { machine, times } = state;
  const owned = counts();
  machine.tiers.forEach((t, i) => {
    if (!t.gear.count) return;
    $(`count-${t.id}`).textContent = `${owned[i]} of ${t.gear.count}`;
    const box = document.querySelector(`.tier.${t.id}`);
    box.querySelectorAll('.capsules button').forEach((b, n) => b.setAttribute('aria-pressed', marks()[i].has(n)));
    const [less, more] = box.querySelectorAll('.stepper button');
    less.disabled = owned[i] === 0;
    more.disabled = owned[i] === t.gear.count;
  });
  $('clear').disabled = !owned.some(Boolean);

  const odds = nextDraw(machine, owned);
  $('share').replaceChildren(...machine.tiers.map((t, i) => {
    const part = el('span', { className: t.id });
    part.style.flexGrow = odds[i].any;
    return part;
  }));
  $('next').replaceChildren(...machine.tiers.map((t, i) => {
    const { any, gear, onePiece } = odds[i];
    let note = 'You own all of it';
    if (onePiece) note = `${percent(onePiece)} for each piece you don't have`;
    if (t.repeat.count) note = gear ? `${percent(gear)} gear, ${percent(any - gear)} materials` : 'Materials and other items';
    return el('li', { className: t.id }, capsule(t.id, 64),
      el('div', {}, el('span', { textContent: t.name }), el('b', { textContent: percent(any) }), el('small', { textContent: note })));
  }));

  for (const b of $('times').children) b.setAttribute('aria-pressed', Number(b.dataset.times) === times);
  const each = state.prices[machine.id] / 5;
  $('price').value = state.prices[machine.id];
  $('cost').textContent = times === 1
    ? 'One draw at a time costs more, because the discount only comes with 5.'
    : `${times} draws cost ${number(times * each)} coins, bought 5 at a time.`;
  $('many').replaceChildren(...manyDraws(machine, owned, times).map((m, i) => {
    const t = machine.tiers[i];
    const hasGear = t.gear.count > 0;
    return el('tr', {},
      el('th', { scope: 'row' }, el('span', {}, capsule(t.id, 32), t.name)),
      el('td', { textContent: percent(m.atLeastOne) }),
      el('td', { textContent: hasGear ? number(m.newGear) : 'No gear' }),
      el('td', { textContent: !hasGear ? 'No gear' : owned[i] === t.gear.count ? 'You own all' : percent(m.onePiece) }));
  }));
  const wait = drawsUntil(machine, owned, 0);
  $('until').replaceChildren(...(Number.isFinite(wait)
    ? ['Your next gold takes ', el('b', { textContent: `${number(wait)} draws` }), ' on average', ...(each ? [`, about ${number(wait * each)} coins.`] : ['.'])]
    : ['You own every gold in this machine.']));
  save();
}

$('times').append(...TIMES.map((n) => {
  const button = el('button', { type: 'button', textContent: `x${n}`, aria: { label: `${n} draws` } });
  button.dataset.times = n;
  button.onclick = () => { state.times = n; update(); };
  return button;
}));
$('price').onchange = (e) => {
  const price = Number(e.target.value);
  if (e.target.value !== '' && price >= 0) state.prices[state.machine.id] = price;
  update();
};
$('clear').onclick = () => { marks().forEach((set) => set.clear()); update(); };

load();
buildMachines();
buildTiers();
update();
