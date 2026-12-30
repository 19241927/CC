import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/logic.js';
import { LEVELS } from '../src/levels.js';

function reachable(g) {
  const seen = new Set(), todo = [[g.chef.x, g.chef.z]];
  while (todo.length) {
    const [x, z] = todo.pop();
    if (seen.has(`${x},${z}`) || g.solid(x, z)) continue;
    seen.add(`${x},${z}`);
    todo.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  return seen;
}
// Mette il barista davanti a un banco del tipo richiesto.
function face(g, kind, ok = () => true) {
  const free = reachable(g);
  for (const t of g.tiles) {
    if (t.kind !== kind || !ok(t)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!free.has(`${t.x - dx},${t.z - dz}`)) continue;
      Object.assign(g.chef, { x: t.x - dx, z: t.z - dz, dx, dz });
      assert.equal(g.target(), t);
      return t;
    }
  }
  assert.fail(`nessun banco ${kind} raggiungibile`);
}
const wait = (g, s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); };
const take = (g, kind, ok) => { face(g, kind, ok); g.grab(); };
const open = (level, recipe) => new Game({ ...level, recipes: [recipe], double: 0 }, () => 0);

const MAKE = {
  latte(g) { take(g, 'G'); take(g, 'K'); wait(g, 2.7); g.grab(); },
  sardine(g) { take(g, 'P'); take(g, 'F'); },
  griglia(g) { take(g, 'F'); const s = face(g, 'S'); g.grab(); wait(g, 6.2); take(g, 'P'); take(g, 'S', (t) => t === s); },
  crostino(g) {
    take(g, 'F'); const c = face(g, 'C'); g.grab(); g.action(); wait(g, 1.7);
    take(g, 'P'); take(g, 'C', (t) => t === c);
    const spot = face(g, '#'); g.grab(); take(g, 'B'); take(g, '#', (t) => t === spot); g.grab();
  },
};

LEVELS.forEach((level, n) => level.recipes.forEach((recipe) => {
  test(`bar ${n + 1}: ${recipe} si prepara e si serve`, () => {
    assert.ok(level.map.every((r) => r.length === level.map[0].length));
    const g = open(level, recipe);
    wait(g, 8);
    const c = g.customers[0];
    assert.equal(c.state, 'waiting');
    MAKE[recipe](g);
    take(g, 'D', (t) => t === c.seat);
    assert.equal(g.chef.held, null);
    assert.equal(g.delivered, 1);
    if (g.stools.length) {
      assert.equal(c.state, 'carrying');
      wait(g, 5);
      assert.deepEqual([c.x, c.z], [c.stool.x, c.stool.z]);
    }
    assert.equal(c.state, 'eating');
    wait(g, c.eat + 0.1);
    assert.equal(c.state, 'leaving');
    wait(g, 10);
    assert.ok(!g.customers.includes(c));
  });
}));

test('tutti i posti al bancone sono raggiungibili', () => {
  for (const level of LEVELS) {
    const g = new Game(level);
    for (const s of g.tiles.filter((t) => t.kind === 'D')) face(g, 'D', (t) => t === s);
  }
});

test('il latte aspetta senza traboccare, la sardina invece brucia', () => {
  const g = open(LEVELS[3], 'latte');
  take(g, 'G'); const k = face(g, 'K'); g.grab(); take(g, 'F'); const s = face(g, 'S'); g.grab();
  wait(g, 14);
  assert.equal(k.item.state, 'full');
  assert.equal(s.item.state, 'burnt');
  take(g, 'P'); take(g, 'S', (t) => t === s);
  assert.deepEqual(g.chef.held.contents, []);
});

test('il cliente rifiuta il piatto sbagliato, poi si stanca e se ne va', () => {
  const g = open(LEVELS[1], 'latte');
  wait(g, 8);
  const c = g.customers[0];
  take(g, 'P'); take(g, 'D', (t) => t === c.seat);
  assert.ok(g.chef.held);
  wait(g, 41);
  assert.equal(g.failed, 1);
  assert.equal(c.happy, false);
});

test('un ordine doppio si serve un pezzo alla volta', () => {
  const g = new Game({ ...LEVELS[1], recipes: ['latte'], double: 1 }, () => 0);
  g.customerId = 1;
  g.addCustomer(g.tiles.find((t) => t.kind === 'D'));
  const c = g.customers[0];
  wait(g, 5);
  for (const left of [1, 0]) {
    MAKE.latte(g); take(g, 'D', (t) => t === c.seat);
    assert.equal(c.wants.length, left);
  }
  assert.equal(g.delivered, 1);
});

test('ogni gattino ha il suo sgabello; se i tavolini sono pieni mangia al bancone', () => {
  const g = new Game({ ...LEVELS[4], every: 99 }, () => 0);
  const bar = g.tiles.filter((t) => t.kind === 'D');
  for (let i = 0; i <= g.stools.length; i++) {
    g.addCustomer(bar[i % bar.length]);
    const c = g.customers.at(-1);
    c.wants = ['latte'];
    assert.ok(g.serve(c, { type: 'bowl', state: 'full' }));
    assert.equal(c.state, i < g.stools.length ? 'carrying' : 'eating');
  }
  const taken = g.customers.map((c) => c.stool).filter(Boolean);
  assert.equal(new Set(taken).size, g.stools.length);
});

test('ogni bar aggiunge una novità alla volta', () => {
  const news = LEVELS.map((l) => [...l.recipes, ...(l.map[0].includes('A') ? ['tavolini'] : [])]);
  news.forEach((now, i) => assert.equal(now.filter((x) => !news[i - 1]?.includes(x)).length, 1));
});

test('il tavolino resta sporco finché il barista non esce a pulirlo', () => {
  for (const level of LEVELS.filter((l) => l.map[0].includes('A'))) {
    const g = open({ ...level, every: 99 }, 'latte');
    g.addCustomer(g.tiles.find((t) => t.kind === 'D'));
    const c = g.customers[0];
    g.serve(c, { type: 'bowl', state: 'full' });
    const { stool } = c, { table } = stool;
    wait(g, 13);
    assert.equal(table.dirty.length, 1);
    const before = g.score;
    face(g, 'A', (t) => t === table);
    g.chef.held = { type: 'plate', contents: [] };
    g.action();
    wait(g, 1.3);
    assert.equal(table.dirty.length, 0);
    assert.equal(g.score, before + 5);
    assert.ok(g.chef.held); // si pulisce anche con una zampa occupata
  }
});

test('il latte non va nei piatti e non si appoggia dove si serve', () => {
  const g = open(LEVELS[1], 'latte');
  take(g, 'P'); const s = face(g, '#'); g.grab();
  MAKE.latte(g);
  const milk = g.chef.held;
  for (const [kind, ok] of [['#', (t) => t === s], ['P'], ['F'], ['D', (t) => !g.waitingAt(t)]]) {
    take(g, kind, ok);
    assert.equal(g.chef.held, milk);
  }
  assert.deepEqual(s.item.contents, []);
});

test('il barista non attraversa i banchi e il turno finisce', () => {
  for (const level of LEVELS) {
    const g = new Game(level);
    let a = 0;
    for (let i = 0; !g.over; i++) {
      if (i % 20 === 0) { a = Math.random() * 7; g.action(); }
      g.update(1 / 30, Math.cos(a), Math.sin(a));
      assert.ok(!g.solid(Math.round(g.chef.x), Math.round(g.chef.z)));
      const seats = g.customers.filter((c) => c.atBar).map((c) => c.seat);
      assert.equal(new Set(seats).size, seats.length);
    }
    assert.ok(g.failed > 0);
  }
});
