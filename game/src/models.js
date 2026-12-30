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

function pieces(g, color, n, size, y = 0.04) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.05 + 0.13 * (i / n);
    box(g, size, size * 0.6, size, color, Math.cos(a) * r, y + (i % 3) * 0.035, Math.sin(a) * r).rotation.y = a;
  }
}

// Ingrediente già pronto, impilato sul piatto.
function layer(g, type, y) {
  if (type === 'lettuce') { cyl(g, 0.21, 0.17, 0.05, 7, '#6cc04a', 0, y + 0.025, 0); return 0.05; }
  if (type === 'tomato') { cyl(g, 0.16, 0.16, 0.05, 8, '#e2402f', 0, y + 0.025, 0); return 0.05; }
  cyl(g, 0.18, 0.18, 0.08, 8, '#6e3d25', 0, y + 0.04, 0); return 0.08;
}

export function itemModel(item) {
  const g = new THREE.Group();
  const { type, state } = item;
  if (type === 'plate') {
    cyl(g, 0.3, 0.2, 0.05, 12, '#ffffff', 0, 0.025, 0);
    const c = item.contents;
    let y = 0.05;
    if (c.includes('bun')) { cyl(g, 0.2, 0.18, 0.07, 9, '#dd9a48', 0, y + 0.035, 0); y += 0.07; }
    if (!c.includes('bun') && c.length && !c.includes('meat')) {
      if (c.includes('lettuce')) pieces(g, '#6cc04a', 9, 0.12, y + 0.03);
      if (c.includes('tomato')) pieces(g, '#e2402f', 5, 0.1, y + 0.11);
    } else for (const t of ['meat', 'lettuce', 'tomato']) if (c.includes(t)) y += layer(g, t, y);
    if (c.includes('bun')) { const top = ball(g, 0.21, '#dd9a48', 0, y, 0); top.scale.y = 0.65; }
  } else if (type === 'lettuce') {
    if (state === 'chopped') pieces(g, '#6cc04a', 10, 0.12);
    else { ball(g, 0.2, '#6cc04a', 0, 0.18, 0); ball(g, 0.14, '#a6dd76', 0.06, 0.27, 0.06, 0); }
  } else if (type === 'tomato') {
    if (state === 'chopped') pieces(g, '#e2402f', 9, 0.11);
    else { ball(g, 0.18, '#e2402f', 0, 0.16, 0).scale.y = 0.88; cyl(g, 0.02, 0.1, 0.05, 5, '#3f8a3a', 0, 0.33, 0); }
  } else if (type === 'bun') {
    cyl(g, 0.2, 0.18, 0.09, 9, '#dd9a48', 0, 0.045, 0); ball(g, 0.21, '#dd9a48', 0, 0.09, 0).scale.y = 0.75;
  } else {
    if (state === 'raw') { box(g, 0.38, 0.12, 0.28, '#d9575b', 0, 0.06, 0); box(g, 0.4, 0.09, 0.07, '#fbe3d6', 0, 0.06, -0.14); }
    else cyl(g, 0.19, 0.19, 0.09, 8, { chopped: '#d9575b', cooked: '#6e3d25', burnt: '#1d1a1c' }[state], 0, 0.045, 0);
  }
  return g;
}

const H = 0.8; // altezza dei banconi
export function stationModel(kind) {
  const g = new THREE.Group();
  const crate = { L: ['lettuce', '#4f8f45'], T: ['tomato', '#b8442f'], M: ['meat', '#a5525c'], B: ['bun', '#b9772f'] }[kind];
  if (kind === 'D') {
    box(g, 1, H - 0.08, 1, '#4b5563', 0, (H - 0.08) / 2, 0);
    box(g, 1, 0.08, 1, '#2f3640', 0, H - 0.04, 0);
    for (let i = -1; i <= 1; i++) { const a = box(g, 0.08, 0.02, 0.7, '#f5b82e', i * 0.3, H + 0.01, 0); a.userData.belt = i; }
    return g;
  }
  box(g, 1, H - 0.1, 1, crate ? crate[1] : kind === 'S' ? '#59616e' : '#5b8fa8', 0, (H - 0.1) / 2, 0);
  box(g, 1, 0.1, 1, kind === 'S' ? '#3a404a' : '#fff1d6', 0, H - 0.05, 0);
  if (crate) {
    for (const s of [-1, 1]) { box(g, 0.86, 0.14, 0.08, '#a87440', 0, H + 0.07, s * 0.39); box(g, 0.08, 0.14, 0.7, '#a87440', s * 0.39, H + 0.07, 0); }
    for (const [x, z] of [[-0.17, -0.15], [0.17, -0.12], [0, 0.17]]) {
      const i = itemModel({ type: crate[0], state: 'raw' }); i.position.set(x, H, z); i.scale.setScalar(0.85); g.add(i);
    }
  } else if (kind === 'C') {
    box(g, 0.76, 0.05, 0.56, '#c98b4e', 0, H + 0.025, 0);
    const k = new THREE.Group(); k.name = 'knife';
    box(k, 0.03, 0.12, 0.3, '#dfe6ec', 0, 0.06, 0); box(k, 0.05, 0.06, 0.18, '#33283d', 0, 0.1, 0.23);
    k.position.set(0.3, H + 0.05, 0); g.add(k);
  } else if (kind === 'S') {
    cyl(g, 0.34, 0.34, 0.03, 10, '#ff6a2b', 0, H + 0.015, 0, { emissive: '#ff4a10', emissiveIntensity: 0.6 });
    cyl(g, 0.32, 0.27, 0.08, 10, '#23272e', 0, H + 0.07, 0); box(g, 0.08, 0.04, 0.34, '#23272e', 0, H + 0.09, 0.44);
  } else if (kind === 'P') {
    for (let i = 0; i < 5; i++) cyl(g, 0.3, 0.2, 0.05, 12, i % 2 ? '#e4ebf0' : '#ffffff', 0, H + 0.025 + i * 0.05, 0);
  } else if (kind === 'X') {
    cyl(g, 0.36, 0.3, 0.2, 8, '#6b7280', 0, H + 0.1, 0); cyl(g, 0.3, 0.3, 0.02, 8, '#15131a', 0, H + 0.2, 0);
  }
  return g;
}
// Dove si appoggia un oggetto su ciascun banco.
export const restHeight = (kind) => H + ({ C: 0.05, S: 0.1 }[kind] ?? 0);

export function chefModel() {
  const g = new THREE.Group(), body = new THREE.Group();
  const legs = [-1, 1].map((s) => box(g, 0.15, 0.2, 0.18, '#33283d', s * 0.12, 0.1, 0));
  cyl(body, 0.21, 0.29, 0.46, 8, '#ffffff', 0, 0.42, 0);
  box(body, 0.32, 0.34, 0.06, '#e8503a', 0, 0.38, 0.25);
  cyl(body, 0.17, 0.2, 0.08, 8, '#e8503a', 0, 0.66, 0);
  ball(body, 0.24, '#f0b98d', 0, 0.86, 0);
  ball(body, 0.05, '#dd9468', 0, 0.84, 0.25, 0);
  for (const s of [-1, 1]) { box(body, 0.045, 0.07, 0.03, '#33283d', s * 0.1, 0.91, 0.215); box(body, 0.11, 0.04, 0.04, '#6b3f26', s * 0.06, 0.785, 0.225); }
  cyl(body, 0.2, 0.19, 0.16, 8, '#ffffff', 0, 1.1, 0); ball(body, 0.25, '#ffffff', 0, 1.24, 0).scale.y = 0.6;
  const hands = [-1, 1].map((s) => ball(body, 0.085, '#f0b98d', s * 0.3, 0.45, 0.08, 0));
  g.add(body);
  return { group: g, body, legs, hands };
}
