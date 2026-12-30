import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/logic.js';
import { LEVELS, RECIPES } from '../src/levels.js';

const NEED = { lettuce: 'LC', tomato: 'TC', meat: 'MCS', bun: 'B' };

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

// Mette lo chef davanti a un banco del tipo richiesto.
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

function chop(g, crate) {
  face(g, crate); g.grab();
  face(g, 'C', (t) => !t.item); g.grab(); g.action();
  wait(g, 2);
  g.grab();
  assert.equal(g.chef.held.state, 'chopped');
}

LEVELS.forEach((level, n) => level.recipes.forEach((recipe) => {
  test(`cucina ${n + 1}: ${recipe} si prepara e si consegna`, () => {
    assert.ok(level.map.every((r) => r.length === level.map[0].length));
    const g = new Game({ ...level, recipes: [recipe] }, () => 0);
    wait(g, 0.1);
    face(g, 'P'); g.grab();
    const spot = face(g, '#', (t) => !t.item); g.grab();
    for (const ing of RECIPES[recipe].needs) {
      if (ing === 'bun') { face(g, 'B'); g.grab(); } else chop(g, NEED[ing][0]);
      if (ing === 'meat') { const s = face(g, 'S'); g.grab(); wait(g, 7.2); assert.equal(s.item.state, 'cooked'); g.grab(); }
      face(g, '#', (t) => t === spot); g.grab();
      assert.equal(g.chef.held, null);
    }
    g.grab();
    face(g, 'D'); g.grab();
    assert.equal(g.delivered, 1);
    assert.ok(g.score > RECIPES[recipe].points);
  });
}));

test('la carne dimenticata brucia e non va nel piatto', () => {
  const g = new Game(LEVELS[1]);
  chop(g, 'M');
  const s = face(g, 'S'); g.grab(); wait(g, 16);
  assert.equal(s.item.state, 'burnt');
  g.chef.held = { type: 'plate', contents: [] };
  g.grab();
  assert.deepEqual(g.chef.held.contents, []);
});

test('piatto sbagliato rifiutato senza perderlo', () => {
  const g = new Game(LEVELS[0]);
  wait(g, 0.1);
  face(g, 'P'); g.grab(); face(g, 'D'); g.grab();
  assert.ok(g.chef.held);
  assert.equal(g.score, 0);
});

test('lo chef non attraversa mai i banconi e il turno finisce', () => {
  for (const level of LEVELS) {
    const g = new Game(level);
    let a = 0;
    for (let i = 0; !g.over; i++) {
      if (i % 20 === 0) { a = Math.random() * 7; g.action(); }
      g.update(1 / 30, Math.cos(a), Math.sin(a));
      assert.ok(!g.solid(Math.round(g.chef.x), Math.round(g.chef.z)));
    }
    assert.equal(g.time, 0);
  }
});
