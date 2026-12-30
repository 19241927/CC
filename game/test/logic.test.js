import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/logic.js';
import { BRANCHES, DECOR, RECIPES, UPGRADES, buy, buyDecor, canBuy, newBar, planDay, validBar } from '../src/bar.js';

const everything = () => ({ ...newBar(), owned: Object.keys(UPGRADES), decor: Object.keys(DECOR) });
const quiet = (bar, change = {}) => { const g = new Game({ ...planDay(bar), ...change }, () => 0); g.nextCustomer = 1e9; return g; };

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

const MAKE = {
  latte(g) { take(g, 'G'); take(g, 'K'); wait(g, 2.7); g.grab(); },
  fragola(g) { MAKE.latte(g); take(g, 'R'); },
  miele(g) { MAKE.latte(g); take(g, 'H'); },
  cappuccino(g) { MAKE.latte(g); take(g, 'M'); wait(g, 3.2); g.grab(); },
  sardine(g) { take(g, 'P'); take(g, 'F'); },
  griglia(g) { take(g, 'F'); const s = face(g, 'S'); g.grab(); wait(g, 6.2); take(g, 'P'); take(g, 'S', (t) => t === s); },
  crostino(g) {
    take(g, 'F'); face(g, 'C'); g.grab(); g.action(); wait(g, 1.7);
    take(g, 'P'); take(g, 'C'); take(g, 'B');
  },
};
function guest(g, table, wants) {
  g.addCustomer(g.spots.find((s) => s.table === table));
  const c = g.customers.at(-1);
  c.wants = wants;
  wait(g, 8);
  assert.equal(c.state, 'waiting');
  g.events = [];
  return c;
}

for (const [recipe, make] of Object.entries(MAKE)) {
  const table = !!RECIPES[recipe].needs;
  test(`${recipe}: si prepara, si serve ${table ? 'al tavolino' : 'al bancone'}, si incassa e si pulisce`, () => {
    const g = quiet({ ...everything(), owned: Object.keys(UPGRADES).filter((k) => k !== 'aiutante') }), c = guest(g, table, [recipe]);
    make(g);
    take(g, table ? 'A' : 'D', (t) => t === c.spot.tile);
    assert.equal(g.chef.held, null);
    assert.equal(c.state, 'eating');
    assert.equal(g.coins, 0); // si paga andando via
    wait(g, c.eat + 0.1);
    assert.equal(c.state, 'leaving');
    const paid = g.events.find((e) => e.type === 'paid');
    assert.ok(paid.points >= RECIPES[recipe].points);
    assert.equal(g.coins, paid.points);
    assert.equal(c.spot.tile.dirty.length, 1);
    face(g, c.spot.tile.kind, (t) => t === c.spot.tile); g.action(); wait(g, 1);
    assert.equal(c.spot.tile.dirty.length, 0);
    assert.ok([1, 2].includes(g.coins - paid.points));
    wait(g, 10);
    assert.ok(!g.customers.includes(c));
  });
}

test('primo giorno: solo il bancone e solo latte; i tavolini arrivano con la cucina', () => {
  const plan = planDay(newBar());
  assert.deepEqual([plan.drinks, plan.foods], [['latte'], []]);
  assert.ok(!plan.map.join('').includes('A'));
  assert.ok(planDay({ ...newBar(), owned: ['sardine'] }).map.join('').includes('A'));
});

test('chi si siede mangia, chi sta al bancone beve', () => {
  const g = new Game(planDay(everything()));
  for (let i = 0; i < 60; i++) for (const s of g.spots) {
    g.addCustomer(s);
    assert.ok((s.table ? g.plan.foods : g.plan.drinks).includes(g.customers.at(-1).wants[0]));
  }
});

test('al tavolino solo amici: arrivano insieme e vanno via insieme', () => {
  const g = quiet(everything());
  const table = g.tiles.find((t) => t.kind === 'A');
  assert.equal(g.welcome(table), 2);
  const [a, b] = g.customers;
  assert.equal(a.party, b.party);
  wait(g, 10);
  a.wants = b.wants = ['sardine'];
  const plate = () => ({ type: 'plate', contents: ['sardine-raw'] });
  b.wants = ['sardine']; a.wants = ['sardine'];
  g.serve(a, plate()); wait(g, 8);
  assert.equal(a.state, 'done');
  g.serve(b, plate()); wait(g, 7.2);
  assert.deepEqual([a.state, b.state], ['leaving', 'leaving']);
  // In tante giornate, due gruppi diversi non dividono mai un tavolino.
  for (let n = 0; n < 5; n++) {
    const day = new Game(planDay(everything()));
    while (!day.over) {
      day.update(1 / 20);
      for (const t of day.tiles.filter((t) => t.kind === 'A')) assert.ok(new Set(day.customers.filter((c) => c.spot.tile === t && c.state !== 'leaving').map((c) => c.party)).size <= 1);
    }
  }
});

test("l'aiutante pulisce da solo bancone e tavolini", () => {
  const g = quiet(everything());
  for (const t of g.tiles.filter((t) => 'DA'.includes(t.kind))) t.dirty = [{ side: 0, items: [] }];
  for (let i = 0; i < 60 * 60; i++) { g.update(1 / 60); assert.ok(!g.solid(Math.round(g.helper.x), Math.round(g.helper.z))); }
  assert.ok(g.tiles.every((t) => !t.dirty.length));
  assert.ok(g.coins >= 7);
});

test('chiudendo prima, chi è stato servito paga', () => {
  const g = quiet(newBar()), c = guest(g, false, ['latte']);
  g.serve(c, { type: 'bowl', state: 'full' });
  g.closeNow();
  assert.equal(g.coins, 5);
});

test('qualsiasi combinazione di acquisti dà un locale valido e raggiungibile', () => {
  const branches = Object.values(BRANCHES).map((b) => b.items);
  for (let n = 0; n < 5 ** 4; n++) {
    const bar = newBar();
    branches.forEach((items, i) => bar.owned.push(...items.slice(0, Math.floor(n / 5 ** i) % 5)));
    if (n % 2) bar.decor = Object.keys(DECOR);
    const g = quiet(bar);
    assert.ok(g.plan.map.every((r) => r.length === 11));
    for (const t of g.tiles.filter((t) => 'GKRHMPFBSCXDA'.includes(t.kind))) { t.dirty = [{ side: 1, items: [] }]; face(g, t.kind, (x) => x === t); }
  }
});

test('si pulisce anche con una zampa occupata', () => {
  const g = quiet(newBar()), c = guest(g, false, ['latte']), { tile } = c.spot;
  g.serve(c, { type: 'bowl', state: 'full' });
  wait(g, 4.6);
  face(g, 'D', (t) => t === tile);
  g.chef.held = { type: 'bowl', state: 'empty' };
  g.action();
  wait(g, 1.7);
  assert.equal(tile.dirty.length, 0);
  assert.ok(g.chef.held);
});

test('niente trabocca e niente brucia', () => {
  const g = quiet(everything());
  take(g, 'G'); const k = face(g, 'K'); g.grab(); take(g, 'F'); const s = face(g, 'S'); g.grab();
  wait(g, 60);
  assert.deepEqual([k.item.state, s.item.state], ['full', 'cooked']);
});

test('il latte non va nei piatti e non si appoggia dove si serve', () => {
  const g = quiet(everything());
  take(g, 'P'); const s = face(g, '#'); g.grab();
  MAKE.latte(g);
  const milk = g.chef.held;
  for (const [kind, ok] of [['#', (t) => t === s], ['P'], ['F'], ['D']]) { take(g, kind, ok); assert.equal(g.chef.held, milk); }
});

test('il prezzo resta pieno per metà attesa, poi scende', () => {
  const pay = (share) => {
    const g = quiet(newBar()), c = guest(g, false, ['latte']);
    c.left = c.total * share;
    g.serve(c, { type: 'bowl', state: 'full' });
    return c.pay;
  };
  assert.deepEqual([pay(1), pay(0.5), pay(0.1)], [5, 5, 3]);
});

test('chi si stanca se ne va senza togliere monete', () => {
  const g = quiet(newBar()), c = guest(g, false, ['latte']);
  g.coins = 12;
  wait(g, 86);
  assert.deepEqual([g.coins, g.missed, c.happy], [12, 1, false]);
});

test("l'albero si compra in ordine e solo con le monete", () => {
  const bar = newBar();
  assert.ok(!canBuy(bar, 'sardine'));
  bar.coins = 1000;
  assert.ok(!buy(bar, 'griglia'));
  assert.ok(buy(bar, 'sardine') && buy(bar, 'griglia') && !buy(bar, 'griglia'));
  assert.equal(bar.coins, 1000 - 40 - 90);
  assert.ok(!buy(bar, 'tavolo2') && buy(bar, 'posti') && buy(bar, 'tavolo2'));
  bar.coins = 100;
  assert.ok(buyDecor(bar, 'piante') && !buyDecor(bar, 'piante'));
  assert.deepEqual(validBar(JSON.parse(JSON.stringify(bar))), bar);
  assert.deepEqual(validBar({ day: 'x', coins: -4, owned: ['boh', 'toString'], style: 3 }), newBar());
});

test('il barista non attraversa i banchi e la giornata finisce sempre', () => {
  for (const bar of [newBar(), everything()]) {
    const g = new Game(planDay(bar));
    let a = 0, steps = 0;
    for (; !g.over; steps++) {
      if (steps % 20 === 0) { a = Math.random() * 7; g.action(); }
      g.update(1 / 30, Math.cos(a), Math.sin(a));
      assert.ok(!g.solid(Math.round(g.chef.x), Math.round(g.chef.z)));
      const taken = g.customers.filter((c) => c.state !== 'leaving').map((c) => c.spot);
      assert.equal(new Set(taken).size, taken.length);
      assert.ok(steps < 30 * 400);
    }
    assert.ok(g.missed > 0);
  }
});
