// Modelli low poly, costruiti tutti con forme semplici.
import * as THREE from 'three';

const mats = {};
export const mat = (color, extra) => (mats[color + (extra ? JSON.stringify(extra) : '')] ??=
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra }));

const geos = {};
const geo = (key, make) => (geos[key] ??= make());
function add(parent, g, color, x = 0, y = 0, z = 0, extra) {
  const m = new THREE.Mesh(g, mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, c, x, y, z, e) => add(p, geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), c, x, y, z, e);
const cyl = (p, r1, r2, h, n, c, x, y, z, e) => add(p, geo(`c${r1},${r2},${h},${n}`, () => new THREE.CylinderGeometry(r1, r2, h, n)), c, x, y, z, e);
const ball = (p, r, c, x, y, z, detail = 1) => add(p, geo(`i${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)), c, x, y, z);

const cone = (p, r, h, n, c, x, y, z) => add(p, geo(`k${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n)), c, x, y, z);

function sardine(g, body = '#8fb4cf', belly = '#e6eef2', y = 0.07) {
  const f = new THREE.Group();
  const b = ball(f, 0.1, body, 0, 0, 0); b.scale.set(2, 0.6, 0.8);
  const w = ball(f, 0.09, belly, 0, -0.015, 0.025); w.scale.set(1.9, 0.5, 0.8);
  const t = cone(f, 0.09, 0.13, 4, body, -0.24, 0, 0); t.rotation.z = -Math.PI / 2; t.scale.z = 0.4;
  ball(f, 0.02, '#2b2430', 0.13, 0.035, 0.045, 0);
  f.position.y = y; g.add(f); return f;
}
const COOKED = ['#a8682f', '#d79a52'], BURNT = ['#1f1b1d', '#2f292b'];
function slices(g, y) {
  for (let i = 0; i < 4; i++) cyl(g, 0.065, 0.065, 0.04, 7, i % 2 ? '#8fb4cf' : '#e6a7a0', (i - 1.5) * 0.09, y + 0.02 + (i % 2) * 0.012, (i % 2 - 0.5) * 0.09);
}

export function itemModel(item) {
  const g = new THREE.Group();
  const { type, state } = item;
  if (type === 'bowl') {
    // Ciotolina da gatto: larga, bassa, con il pesciolino davanti.
    cyl(g, 0.27, 0.19, 0.15, 10, '#6f9fd8', 0, 0.085, 0); cyl(g, 0.21, 0.23, 0.03, 10, '#5784bd', 0, 0.015, 0);
    cyl(g, 0.28, 0.28, 0.025, 10, '#b5d2f2', 0, 0.165, 0);
    cyl(g, 0.235, 0.235, 0.012, 10, state === 'empty' ? '#4a76ae' : '#fffef8', 0, 0.176, 0);
    const f = sardine(g, '#fff3df', '#fff3df', 0.09); f.scale.setScalar(0.42); f.position.z = 0.235;
    if (state === 'spilled') { cyl(g, 0.42, 0.44, 0.02, 9, '#fffef8', 0, 0.012, 0); for (const [x, z] of [[0.2, 0.14], [-0.22, 0.1], [0.02, 0.27]]) ball(g, 0.07, '#fffef8', x, 0.12, z); }
  } else if (type === 'plate') {
    cyl(g, 0.32, 0.22, 0.05, 12, '#ffffff', 0, 0.025, 0);
    cyl(g, 0.23, 0.23, 0.01, 12, '#9fd0dd', 0, 0.052, 0);
    const c = item.contents;
    if (c.includes('bread-raw')) box(g, 0.42, 0.08, 0.26, '#dda458', 0, 0.09, 0);
    if (c.includes('sardine-chopped')) slices(g, c.includes('bread-raw') ? 0.13 : 0.06);
    for (const [k, col] of [['sardine-raw', []], ['sardine-cooked', COOKED]]) if (c.includes(k)) for (const z of [-0.08, 0.09]) {
      const f = sardine(g, ...(col.length ? col : [undefined, undefined]), 0.11); f.position.z = z; f.rotation.y = z * 2;
    }
  } else if (type === 'bread') {
    const b = ball(g, 0.16, '#d08c3f', 0, 0.12, 0); b.scale.set(1.5, 0.8, 1);
    for (const x of [-0.1, 0, 0.1]) box(g, 0.03, 0.03, 0.16, '#f3d59c', x, 0.24, 0);
  } else if (state === 'chopped') slices(g, 0);
  else {
    const col = { cooked: COOKED, burnt: BURNT }[state] ?? [];
    sardine(g, col[0], col[1]).scale.setScalar(1.25);
  }
  return g;
}

const H = 0.8; // altezza dei banchi
export function stationModel(kind) {
  const g = new THREE.Group();
  const bar = kind === 'D' || kind === '#';
  const crate = { F: ['sardine', '#4f86a6'], B: ['bread', '#b9772f'] }[kind];
  box(g, 1, H - 0.1, 1, crate ? crate[1] : kind === 'S' ? '#59616e' : '#8a5a3c', 0, (H - 0.1) / 2, 0);
  box(g, 1, 0.1, 1, kind === 'S' ? '#3a404a' : '#f0d3a2', 0, H - 0.05, 0);
  if (bar) for (const x of [-0.3, 0, 0.3]) box(g, 0.22, 0.46, 0.03, '#a06c48', x, 0.36, 0.5);
  if (kind === 'D') { // tovaglietta: segna dove si serve
    box(g, 0.8, 0.012, 0.6, '#7fb3a6', 0, H + 0.006, 0); box(g, 0.66, 0.012, 0.46, '#a9d1c5', 0, H + 0.01, 0);
  } else if (crate) {
    for (const s of [-1, 1]) { box(g, 0.86, 0.14, 0.08, '#a87440', 0, H + 0.07, s * 0.39); box(g, 0.08, 0.14, 0.7, '#a87440', s * 0.39, H + 0.07, 0); }
    if (kind === 'F') box(g, 0.7, 0.06, 0.7, '#dff3fb', 0, H + 0.03, 0); // ghiaccio
    for (const [x, z, a] of [[-0.12, -0.2, 0.2], [0.1, 0.02, -0.2], [-0.08, 0.22, 0.1]]) {
      const i = itemModel({ type: crate[0], state: 'raw' }); i.position.set(x, H + 0.05, z); i.rotation.y = a; g.add(i);
    }
  } else if (kind === 'K') {
    // Bidone del latte con il rubinetto; la ciotolina va davanti.
    cyl(g, 0.27, 0.29, 0.5, 9, '#dfe6ea', 0, H + 0.33, -0.24); cyl(g, 0.17, 0.27, 0.12, 9, '#cfd8dd', 0, H + 0.64, -0.24);
    cyl(g, 0.2, 0.2, 0.08, 9, '#6f9fd8', 0, H + 0.74, -0.24); cyl(g, 0.292, 0.292, 0.07, 9, '#6f9fd8', 0, H + 0.42, -0.24);
    box(g, 0.07, 0.07, 0.2, '#c9a03c', 0, H + 0.34, 0.1); box(g, 0.16, 0.04, 0.04, '#c9a03c', 0, H + 0.4, 0.12);
    const jet = cyl(g, 0.025, 0.03, 0.16, 6, '#ffffff', 0, H + 0.24, 0.18); jet.name = 'jet'; jet.visible = false;
  } else if (kind === 'G') {
    for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.24], [0.24, 0.24]]) { const m = itemModel({ type: 'bowl', state: 'empty' }); m.position.set(x, H, z); g.add(m); }
  } else if (kind === 'C') {
    box(g, 0.76, 0.05, 0.56, '#c98b4e', 0, H + 0.025, 0);
    const k = new THREE.Group(); k.name = 'knife';
    box(k, 0.03, 0.12, 0.3, '#dfe6ec', 0, 0.06, 0); box(k, 0.05, 0.06, 0.18, '#33283d', 0, 0.1, 0.23);
    k.position.set(0.3, H + 0.05, 0); g.add(k);
  } else if (kind === 'S') {
    box(g, 0.8, 0.05, 0.7, '#ff6a2b', 0, H + 0.02, 0, { emissive: '#ff4a10', emissiveIntensity: 0.6 });
    for (let i = -3; i <= 3; i++) box(g, 0.05, 0.05, 0.76, '#23272e', i * 0.12, H + 0.07, 0);
  } else if (kind === 'P') {
    for (let i = 0; i < 5; i++) cyl(g, 0.32, 0.22, 0.05, 12, i % 2 ? '#9fd0dd' : '#ffffff', 0, H + 0.025 + i * 0.05, 0);
  } else if (kind === 'X') {
    cyl(g, 0.36, 0.3, 0.2, 8, '#6b7280', 0, H + 0.1, 0); cyl(g, 0.3, 0.3, 0.02, 8, '#15131a', 0, H + 0.2, 0);
  }
  return g;
}
// Dove si appoggia un oggetto su ciascun banco.
export const restHeight = (kind) => H + ({ C: 0.05, S: 0.09, K: 0 }[kind] ?? 0);

// pelo, muso, punte/macchie, maglietta, accessorio
const LOOKS = [
  ['#e79a4b', '#fff0d9', '#c9742c', '#5fae9b', 'scarf'],
  ['#9aa3b0', '#eef1f4', '#717b8a', '#f0b93f', 'glasses'],
  ['#4a4452', '#d9d2dd', '#363140', '#e8706a', 'bow'],
  ['#fbf4e8', '#ffffff', '#e79a4b', '#6f9fd8', 'cap'],
  ['#d9b48a', '#fbecd6', '#7d573d', '#b487c9', 'flower'],
  ['#8b6248', '#f1ddc6', '#694732', '#8fbf5a', 'cap'],
];
export const LOOK_COUNT = LOOKS.length;
export const BARISTA = ['#fff3df', '#ffffff', '#ee9f56', '#ffffff', 'barista'];

// Un gattino in piedi: testa grande, corpo piccolo, vestito.
export function catModel(look) {
  const [fur, light, dark, shirt, extra] = Array.isArray(look) ? look : LOOKS[look];
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const legs = [-1, 1].map((s) => { const l = cyl(g, 0.075, 0.085, 0.2, 7, fur, s * 0.11, 0.1, 0); return l; });
  cyl(body, 0.15, 0.25, 0.36, 9, shirt, 0, 0.35, 0);
  const tail = new THREE.Group(); tail.position.set(0, 0.26, -0.2);
  [[0.02, -0.07, 0.06], [0.1, -0.16, 0.06], [0.21, -0.19, 0.058], [0.31, -0.15, 0.055]].forEach(([y, z, r], i) => ball(tail, r, i === 3 ? dark : fur, 0, y, z));
  body.add(tail);
  const hands = [-1, 1].map((s) => ball(body, 0.08, fur, s * 0.27, 0.36, 0.06));

  head.position.y = 0.78;
  const skull = ball(head, 0.33, fur, 0, 0, 0, 2); skull.scale.set(1.12, 0.94, 1);
  for (const s of [-1, 1]) {
    const ear = cone(head, 0.13, 0.24, 4, s < 0 ? dark : fur, s * 0.21, 0.33, 0); ear.rotation.set(0, Math.PI / 4, -s * 0.28); ear.scale.z = 0.8;
    const inner = cone(head, 0.07, 0.14, 4, '#f2a3a0', s * 0.205, 0.31, 0.06); inner.rotation.set(0.1, Math.PI / 4, -s * 0.28);
    const eye = ball(head, 0.055, '#2b2430', s * 0.145, 0.01, 0.295); eye.scale.set(0.85, 1.35, 0.5);
    ball(head, 0.018, '#ffffff', s * 0.145 + 0.018, 0.045, 0.325, 0);
    const cheek = ball(head, 0.045, '#f5a9a0', s * 0.235, -0.09, 0.235); cheek.scale.z = 0.4;
    for (const y of [-0.05, -0.1]) box(head, 0.16, 0.012, 0.012, light, s * 0.36, y, 0.2).rotation.z = s * (y + 0.075) * 3;
    const m = ball(head, 0.075, light, s * 0.05, -0.1, 0.29); m.scale.set(1, 0.8, 0.7);
  }
  ball(head, 0.03, '#e8706a', 0, -0.055, 0.345, 0);
  for (const x of [-0.08, 0, 0.08]) box(head, 0.035, 0.03, 0.13, dark, x, 0.295 - Math.abs(x) * 0.3, 0.11).rotation.x = 0.4;

  if (extra === 'barista') {
    box(body, 0.3, 0.27, 0.05, '#3f7f78', 0, 0.31, 0.2); box(body, 0.13, 0.07, 0.03, '#f0b93f', 0, 0.33, 0.235);
    for (const s of [-1, 1]) { const b = cone(body, 0.06, 0.1, 4, '#e8706a', s * 0.055, 0.5, 0.19); b.rotation.z = s * Math.PI / 2; }
    cyl(head, 0.19, 0.2, 0.07, 9, '#3f7f78', 0, 0.33, -0.02); cyl(head, 0.13, 0.19, 0.08, 9, '#3f7f78', 0, 0.4, -0.02);
  } else if (extra === 'scarf') { cyl(body, 0.2, 0.22, 0.09, 9, '#e8706a', 0, 0.5, 0); box(body, 0.09, 0.18, 0.05, '#e8706a', 0.1, 0.4, 0.2); }
  else if (extra === 'glasses') { for (const s of [-1, 1]) { const t = add(head, geo('lens', () => new THREE.TorusGeometry(0.085, 0.014, 5, 10)), '#2b2430', s * 0.145, 0.01, 0.335); t.castShadow = false; } box(head, 0.1, 0.02, 0.02, '#2b2430', 0, 0.02, 0.35); }
  else if (extra === 'bow') for (const s of [-1, 1]) { const b = cone(head, 0.08, 0.13, 4, '#f0b93f', 0.17 + s * 0.065, 0.33, 0.14); b.rotation.z = s * Math.PI / 2; }
  else if (extra === 'cap') { cyl(head, 0.17, 0.23, 0.13, 9, shirt, 0, 0.33, 0); box(head, 0.28, 0.03, 0.2, shirt, 0, 0.285, 0.22); }
  else { for (let i = 0; i < 5; i++) ball(head, 0.045, '#ffffff', 0.2 + Math.cos(i * 1.257) * 0.06, 0.27 + Math.sin(i * 1.257) * 0.06, 0.18, 0); ball(head, 0.04, '#f0b93f', 0.2, 0.27, 0.2, 0); }
  body.add(head); g.add(body);
  return { group: g, body, head, tail, legs, hands };
}

// La sala: parete di fondo con porte, finestre, scaffale e insegna a pesce.
export function roomModel(w, seats, seatZ) {
  const g = new THREE.Group(), z = -0.6, mid = (w - 1) / 2;
  box(g, w, 1.7, 0.2, '#f4dcc0', mid, 0.85, z); box(g, w, 0.6, 0.06, '#7fb3a6', mid, 0.3, z + 0.12); box(g, w, 0.07, 0.1, '#fff3df', mid, 0.62, z + 0.13);
  for (const x of [0, w - 1]) { // entrata e uscita
    box(g, 0.98, 1.5, 0.08, '#8a5a3c', x, 0.75, z + 0.12); box(g, 0.78, 1.36, 0.08, '#b97a4e', x, 0.7, z + 0.14);
    box(g, 0.5, 0.46, 0.04, '#bfe6f2', x, 1.02, z + 0.18); ball(g, 0.045, '#f0b93f', x + 0.28, 0.66, z + 0.2, 0);
  }
  for (const x of [2.2, w - 3.2]) { box(g, 1.3, 0.8, 0.06, '#fff3df', x, 1.12, z + 0.11); box(g, 1.14, 0.64, 0.06, '#bfe6f2', x, 1.12, z + 0.13); box(g, 0.05, 0.64, 0.07, '#fff3df', x, 1.12, z + 0.14); }
  const sign = new THREE.Group(); // insegna
  box(sign, 1.7, 0.66, 0.08, '#3f7f78', 0, 0, 0);
  const f = sardine(sign, '#f0b93f', '#ffe3a0', 0); f.scale.setScalar(2.4); f.position.set(0.05, 0, 0.1);
  sign.position.set(mid, 1.2, z + 0.16); g.add(sign);
  // Tavolini e piante in fondo alla sala.
  for (const x of [2.6, w - 3.6]) {
    cyl(g, 0.42, 0.42, 0.07, 10, '#f0d3a2', x, 0.52, 0.05); cyl(g, 0.06, 0.2, 0.5, 7, '#8a5a3c', x, 0.25, 0.05);
    cyl(g, 0.07, 0.05, 0.12, 7, '#6f9fd8', x, 0.61, 0.05); ball(g, 0.08, '#f0b93f', x, 0.74, 0.05, 0);
    for (const s of [-0.7, 0.7]) cyl(g, 0.19, 0.16, 0.28, 8, '#e8706a', x + s, 0.14, 0.05);
  }
  for (const x of [1.05, w - 2.05]) { cyl(g, 0.17, 0.12, 0.26, 8, '#c9742c', x, 0.13, -0.2); for (const [dx, y, r] of [[0, 0.46, 0.2], [0.11, 0.36, 0.14], [-0.11, 0.38, 0.14]]) ball(g, r, '#5f9e58', x + dx, y, -0.2); }
  for (const s of seats) { cyl(g, 0.2, 0.2, 0.06, 9, '#e8706a', s, 0.33, seatZ - 0.95); cyl(g, 0.05, 0.14, 0.3, 7, '#8a5a3c', s, 0.15, seatZ - 0.95); }
  return g;
}
