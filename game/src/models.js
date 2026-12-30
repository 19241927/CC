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
function strawberry(g, x, y, z, k) {
  const b = cone(g, 0.075 * k, 0.13 * k, 7, '#e2453f', x, y, z); b.rotation.x = Math.PI;
  cone(g, 0.06 * k, 0.035 * k, 5, '#5f9e58', x, y + 0.075 * k, z);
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
    cyl(g, 0.235, 0.235, 0.012, 10, { empty: '#4a76ae', strawberry: '#f7afc0', honey: '#f4c95d' }[state] ?? '#fffef8', 0, 0.176, 0);
    if (state === 'strawberry') strawberry(g, 0.03, 0.22, 0, 1);
    if (state === 'foam') { // schiuma alta con la zampina di cacao
      for (const [x, z, k] of [[0, 0, 0.17], [0.12, 0.05, 0.1], [-0.12, 0.04, 0.1], [0.03, -0.12, 0.1], [0, 0.13, 0.09]]) ball(g, k, '#fffef8', x, 0.19, z).scale.y = 0.55;
      cyl(g, 0.06, 0.06, 0.02, 7, '#8a5a3c', 0, 0.285, 0.03); for (const x of [-0.07, 0, 0.07]) cyl(g, 0.025, 0.025, 0.02, 6, '#8a5a3c', x, 0.28, -0.06 + Math.abs(x) * 0.4);
    }
    if (state === 'honey') { cyl(g, 0.12, 0.13, 0.014, 7, '#e59a1f', 0, 0.187, 0); ball(g, 0.05, '#e59a1f', 0.03, 0.2, 0); }
    const f = sardine(g, '#fff3df', '#fff3df', 0.09); f.scale.setScalar(0.42); f.position.z = 0.235;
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
const shade = (color, k) => `#${new THREE.Color(color).multiplyScalar(k).getHexString()}`;
export { shade };
export function stationModel(kind, counter = '#8a5a3c', cushions = false) {
  const g = new THREE.Group();
  if (kind === 'A') { // tavolino con due sgabelli
    cyl(g, 0.46, 0.46, 0.07, 10, '#f0d3a2', 0, 0.52, 0); cyl(g, 0.06, 0.2, 0.5, 7, '#8a5a3c', 0, 0.25, 0);
    cyl(g, 0.05, 0.04, 0.1, 7, '#6f9fd8', 0, 0.6, -0.3); ball(g, 0.07, '#f0b93f', 0, 0.71, -0.3, 0);
    for (const s of [-0.78, 0.78]) { cyl(g, 0.2, 0.2, 0.07, 9, '#e8706a', s, 0.31, 0); cyl(g, 0.05, 0.14, 0.28, 7, '#8a5a3c', s, 0.14, 0); if (cushions) cyl(g, 0.22, 0.24, 0.07, 8, '#f0b93f', s, 0.37, 0); }
    return g;
  }
  const bar = kind === 'D' || kind === '#';
  const crate = { F: ['sardine', '#4f86a6'], B: ['bread', '#b9772f'] }[kind];
  box(g, 1, H - 0.1, 1, crate ? crate[1] : kind === 'S' ? '#59616e' : counter, 0, (H - 0.1) / 2, 0);
  box(g, 1, 0.1, 1, kind === 'S' ? '#3a404a' : '#f0d3a2', 0, H - 0.05, 0);
  if (bar) for (const x of [-0.3, 0, 0.3]) box(g, 0.22, 0.46, 0.03, shade(counter, 1.3), x, 0.36, 0.5);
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
  } else if (kind === 'M') { // montalatte: la ciotolina va sotto il beccuccio
    box(g, 0.78, 0.62, 0.3, '#e8706a', 0, H + 0.31, -0.3); box(g, 0.78, 0.16, 0.66, '#e8706a', 0, H + 0.62, -0.12); box(g, 0.7, 0.03, 0.56, '#5d6672', 0, H + 0.015, 0.1);
    box(g, 0.5, 0.05, 0.4, '#fff3df', 0, H + 0.72, -0.14); cyl(g, 0.05, 0.03, 0.14, 7, '#dfe6ea', 0, H + 0.48, 0.1); ball(g, 0.06, '#f0b93f', 0.26, H + 0.62, 0.22, 0); ball(g, 0.045, '#fff3df', -0.26, H + 0.62, 0.22, 0);
    cyl(g, 0.02, 0.02, 0.36, 6, '#dfe6ea', 0.32, H + 0.36, 0.12);
  } else if (kind === 'R') { // sciroppo di fragola
    cyl(g, 0.15, 0.17, 0.4, 8, '#ef7f98', -0.16, H + 0.2, -0.12); cyl(g, 0.06, 0.13, 0.14, 8, '#ef7f98', -0.16, H + 0.47, -0.12); cyl(g, 0.07, 0.07, 0.07, 8, '#fff3df', -0.16, H + 0.57, -0.12);
    box(g, 0.2, 0.16, 0.02, '#fff3df', -0.16, H + 0.22, 0.05); cyl(g, 0.21, 0.15, 0.1, 9, '#fff3df', 0.2, H + 0.05, 0.16);
    for (const [x, z] of [[0.12, 0.12], [0.28, 0.12], [0.2, 0.25]]) strawberry(g, x, H + 0.15, z, 1.1);
  } else if (kind === 'H') { // vasetto di miele
    cyl(g, 0.27, 0.23, 0.16, 9, '#e8a62d', 0, H + 0.08, 0); cyl(g, 0.23, 0.27, 0.2, 9, '#e8a62d', 0, H + 0.26, 0); cyl(g, 0.21, 0.21, 0.05, 9, '#c97f16', 0, H + 0.385, 0);
    box(g, 0.24, 0.16, 0.03, '#fff3df', 0, H + 0.2, 0.25); const d = cyl(g, 0.025, 0.025, 0.4, 6, '#a06c48', 0.08, H + 0.5, 0); d.rotation.z = -0.4;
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
// Figurine per l'albero dei miglioramenti.
export function iconModel(id) {
  const g = new THREE.Group(), part = (kind, k, y) => { const m = stationModel(kind); if ('KRHM'.includes(kind)) m.remove(...m.children.slice(0, 2)); m.scale.setScalar(k); m.position.y = y; g.add(m); };
  if (id === 'bidone') part('K', 0.62, -0.5);
  else if (id === 'montalatte') part('M', 0.58, -0.46);
  else if (id === 'aiutante') { const c = catModel(HELPER_LOOK).group; c.scale.setScalar(0.34); g.add(c); }
  else if (id === 'fragola-ingrediente') part('R', 0.7, -0.54);
  else if (id === 'miele-ingrediente') part('H', 0.75, -0.58);
  else if (id.startsWith('tavolo')) part('A', 0.36, 0);
  else if (id === 'posti') part('D', 0.42, 0);
  else if (id === 'straccio') { box(g, 0.44, 0.05, 0.32, '#fff3df', 0, 0.06, 0); box(g, 0.44, 0.052, 0.07, '#e8706a', 0, 0.06, 0.05); box(g, 0.26, 0.06, 0.2, '#fff3df', 0.05, 0.11, -0.04).rotation.y = 0.5; }
  else if (id === 'scarpette') for (const x of [-0.13, 0.13]) { const b = ball(g, 0.12, '#e8503a', x, 0.08, 0.04); b.scale.set(0.85, 0.7, 1.4); cyl(g, 0.08, 0.09, 0.1, 7, '#e8503a', x, 0.15, -0.05); box(g, 0.1, 0.02, 0.05, '#fff3df', x, 0.17, 0.07); }
  else { const b = ball(g, 0.26, '#f0b93f', 0, 0.12, 0); b.scale.set(1.1, 0.5, 1); ball(g, 0.04, '#e8706a', 0, 0.25, 0, 0); }
  return g;
}

// Dove si appoggia un oggetto su ciascun banco.
export const restHeight = (kind) => H + ({ C: 0.05, S: 0.09, K: 0 }[kind] ?? 0);

// Quello che resta sul tavolino o al bancone: stoviglie vuote e briciole.
export function dirtModel(dirty, bar) {
  const g = new THREE.Group();
  if (bar) g.position.y = 0.26;
  for (const { side, items } of dirty) {
    items.forEach((it, i) => {
      const m = itemModel(it.type === 'bowl' ? { type: 'bowl', state: 'empty' } : { type: 'plate', contents: [] });
      m.position.set(side * 0.24, 0.56 + i * 0.09, 0.05); m.rotation.set(0.06, side, 0.08 * side); m.scale.setScalar(0.72); g.add(m);
    });
    for (let i = 0; i < 6; i++) box(g, 0.05, 0.025, 0.04, i % 2 && !bar ? '#b9773a' : '#fffef8', (side || (i % 2 ? 1 : -1)) * (0.1 + (i * 0.37 % 1) * 0.28), 0.565, 0.16 + (i * 0.61 % 1) * 0.2).rotation.y = i;
  }
  return g;
}

// ---------- gattini ----------
// Tutto ciò che si può scegliere nell'editor. I clienti pescano dagli stessi colori.
const COATS = {
  arancione: { name: 'Arancione', fur: '#e8954a', dark: '#bd6623', light: '#fff0dc', pattern: 'stripes' },
  siamese: { name: 'Siamese', fur: '#efe1ca', dark: '#5a4235', light: '#5a4235', pattern: 'siamese' },
  soriano: { name: 'Soriano', fur: '#a38462', dark: '#59412f', light: '#efe1ca', pattern: 'stripes' },
  grigio: { name: 'Grigio tigrato', fur: '#a7a9ac', dark: '#5f6266', light: '#f6f4f0', pattern: 'stripes' },
  nero: { name: 'Nero', fur: '#36323a', dark: '#36323a', light: '#4d4852', pattern: 'plain' },
  bianco: { name: 'Bianco', fur: '#faf6ee', dark: '#faf6ee', light: '#ffffff', pattern: 'plain' },
  smoking: { name: 'Bianco e nero', fur: '#36323a', dark: '#faf6ee', light: '#faf6ee', pattern: 'tuxedo' },
  calico: { name: 'Calico', fur: '#fbf5ea', dark: '#3f3738', second: '#dd8437', light: '#ffffff', pattern: 'patches' },
  certosino: { name: 'Certosino', fur: '#7f858e', dark: '#7f858e', light: '#9ca2aa', pattern: 'plain' },
  crema: { name: 'Crema', fur: '#efd7b2', dark: '#d3a56b', light: '#fff8ea', pattern: 'stripes' },
};
export const CHOICES = {
  coat: { label: 'Mantello', names: Object.fromEntries(Object.entries(COATS).map(([k, c]) => [k, c.name])), swatch: (k) => [COATS[k].fur, COATS[k].second ?? COATS[k].dark] },
  eyes: { label: 'Occhi', colors: ['#4f9a58', '#d9a32b', '#4a8fd0', '#b5652a', '#2b2430'] },
  socks: { label: 'Zampine', names: { no: 'Come il pelo', white: 'Calzini bianchi' } },
  shirt: { label: 'Maglietta', colors: ['#ffffff', '#5fae9b', '#f0b93f', '#e8706a', '#6f9fd8', '#b487c9', '#8fbf5a', '#33283d'] },
  apron: { label: 'Grembiule', colors: ['#3f7f78', '#e8706a', '#f0b93f', '#5b6fb5', '#8a5a3c', '#33283d', '#d97fa8', '#ffffff'] },
  extra: { label: 'Accessorio', names: { beret: 'Basco', cap: 'Cappellino', bow: 'Fiocco', flower: 'Fiore', glasses: 'Occhiali', scarf: 'Sciarpa', none: 'Niente' } },
};
export const HELPER_LOOK = { coat: 'smoking', eyes: '#d9a32b', socks: 'no', shirt: '#f0b93f', apron: '#d97fa8', extra: 'bow' };
export const DEFAULT_LOOK = { coat: 'arancione', eyes: '#4f9a58', socks: 'no', shirt: '#ffffff', apron: '#3f7f78', extra: 'beret' };
const options = (k) => CHOICES[k].colors ?? Object.keys(CHOICES[k].names);

export function randomLook(random = Math.random) {
  const look = {};
  for (const k of Object.keys(CHOICES)) look[k] = options(k)[Math.floor(random() * options(k).length)];
  if (look.coat === 'siamese') look.eyes = '#4a8fd0'; // come quelli veri
  return look;
}
// Un salvataggio vecchio o rovinato non deve rompere il gattino.
export function validLook(saved) {
  const look = { ...DEFAULT_LOOK };
  for (const k of Object.keys(CHOICES)) if (options(k).includes(saved?.[k])) look[k] = saved[k];
  return look;
}

const ARM = 0.32;
const DOWN = new THREE.Vector3(0, -1, 0), reach = new THREE.Vector3();
// Porta una zampa in un punto (coordinate del corpo): il braccio si orienta e si allunga da solo.
export function moveHand(cat, i, x, y, z, k = 1) {
  const arm = cat.arms[i];
  arm.hand.lerp(reach.set(x, y, z), k);
  reach.copy(arm.hand).sub(arm.group.position);
  const len = Math.max(0.05, reach.length());
  arm.group.quaternion.setFromUnitVectors(DOWN, reach.divideScalar(len));
  arm.sleeve.scale.y = arm.fur.scale.y = len / ARM;
  arm.sleeve.position.y = -len * 0.25; arm.fur.position.y = -len * 0.7; arm.paw.position.y = -len;
}

// Un gattino in piedi, con braccia e gambe che si muovono.
export function catModel(look) {
  const { coat, eyes: iris, socks, shirt, apron, extra, shoes } = look;
  const { fur, pattern, dark, light, second = dark } = COATS[coat];
  const tip = pattern === 'plain' || pattern === 'tuxedo' ? fur : dark;
  const limb = pattern === 'siamese' ? dark : fur, paws = socks === 'white' || pattern === 'tuxedo' ? '#faf6ee' : limb;
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();

  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.105, 0.36, 0);
    cyl(l, 0.09, 0.075, 0.3, 7, apron ? '#4d4a66' : shirt, 0, -0.14, 0);
    const foot = ball(l, 0.09, shoes ? '#e8503a' : paws, 0, -0.3, 0.035); foot.scale.set(0.95, 0.7, 1.35);
    g.add(l); return l;
  });
  cyl(body, 0.14, 0.2, 0.42, 9, shirt, 0, 0.54, 0);
  cyl(body, 0.2, 0.18, 0.08, 9, apron ? '#4d4a66' : shirt, 0, 0.35, 0);
  const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.16);
  [[0, -0.07, 0.058], [0.06, -0.17, 0.058], [0.16, -0.23, 0.056], [0.27, -0.24, 0.054], [0.37, -0.2, 0.052]].forEach(([y, z, r], i) => ball(tail, r, i > 2 || (pattern === 'stripes' && i === 1) ? tip : fur, 0, y, z));
  body.add(tail);
  const arms = [-1, 1].map((s) => {
    const group = new THREE.Group(); group.position.set(s * 0.16, 0.7, 0);
    const sleeve = cyl(group, 0.065, 0.07, ARM * 0.55, 7, shirt, 0, 0, 0);
    const f = cyl(group, 0.05, 0.05, ARM * 0.6, 7, limb, 0, 0, 0);
    const paw = ball(group, 0.075, paws, 0, 0, 0);
    body.add(group);
    return { group, sleeve, fur: f, paw, hand: new THREE.Vector3(s * 0.27, 0.42, 0.04) };
  });

  head.position.y = 1.04;
  const skull = ball(head, 0.33, fur, 0, 0, 0, 2); skull.scale.set(1.1, 0.93, 0.98);
  const eyes = [];
  for (const s of [-1, 1]) {
    const patch = pattern === 'siamese' || pattern === 'patches', tint = s < 0 ? dark : second;
    const ear = cone(head, 0.13, 0.25, 4, patch ? tint : fur, s * 0.21, 0.33, 0); ear.rotation.set(0, Math.PI / 4, -s * 0.28); ear.scale.z = 0.8;
    const inner = cone(head, 0.07, 0.14, 4, '#f2a3a0', s * 0.205, 0.31, 0.06); inner.rotation.set(0.1, Math.PI / 4, -s * 0.28);
    if (pattern === 'siamese' || (pattern === 'patches' && s < 0)) { const p = ball(head, 0.13, dark, s * 0.15, 0.02, 0.215); p.scale.set(1, 1.15, 0.6); }
    const eye = new THREE.Group(); eye.position.set(s * 0.145, 0.01, 0.295); head.add(eye);
    const e = ball(eye, 0.058, iris, 0, 0, 0); e.scale.set(0.85, 1.35, 0.5);
    if (iris !== '#2b2430') { const p = ball(eye, 0.034, '#2b2430', 0, 0, 0.017); p.scale.set(0.8, 1.5, 0.5); }
    ball(eye, 0.018, '#ffffff', 0.018, 0.035, 0.034, 0);
    eyes.push(eye);
    const cheek = ball(head, 0.045, '#f5a9a0', s * 0.235, -0.09, 0.235); cheek.scale.z = 0.4;
    for (const y of [-0.05, -0.1]) box(head, 0.16, 0.012, 0.012, '#fff8ea', s * 0.36, y, 0.2).rotation.z = s * (y + 0.075) * 3;
    const m = ball(head, 0.075, light, s * 0.05, -0.1, 0.29); m.scale.set(1, 0.8, 0.7);
  }
  ball(head, 0.03, '#e8706a', 0, -0.055, 0.345, 0);
  if (pattern === 'stripes') for (const x of [-0.08, 0, 0.08]) box(head, 0.035, 0.03, 0.13, dark, x, 0.295 - Math.abs(x) * 0.3, 0.11).rotation.x = 0.4;
  if (pattern === 'patches') { const p = ball(head, 0.19, second, 0.15, 0.15, -0.05); p.scale.set(1, 0.9, 1); }
  if (pattern === 'tuxedo') { const p = ball(head, 0.1, light, 0, 0.06, 0.262); p.scale.set(0.5, 1.6, 0.5); }

  if (apron) {
    box(body, 0.25, 0.2, 0.04, apron, 0, 0.6, 0.155).rotation.x = -0.12; box(body, 0.33, 0.24, 0.05, apron, 0, 0.4, 0.19);
    box(body, 0.14, 0.07, 0.03, '#fff3df', 0, 0.42, 0.22);
    if (extra !== 'scarf') for (const s of [-1, 1]) { const b = cone(body, 0.05, 0.09, 4, '#e8706a', s * 0.05, 0.71, 0.17); b.rotation.z = s * Math.PI / 2; }
  }
  const hat = apron || shirt;
  if (extra === 'beret') { cyl(head, 0.19, 0.2, 0.07, 9, hat, 0, 0.33, -0.02); cyl(head, 0.13, 0.19, 0.08, 9, hat, 0, 0.4, -0.02); ball(head, 0.035, hat, 0, 0.46, -0.02, 0); }
  else if (extra === 'cap') { cyl(head, 0.17, 0.23, 0.13, 9, hat, 0, 0.33, 0); box(head, 0.28, 0.03, 0.2, hat, 0, 0.285, 0.22); }
  else if (extra === 'scarf') { cyl(body, 0.18, 0.2, 0.09, 9, '#e8706a', 0, 0.73, 0); box(body, 0.09, 0.2, 0.05, '#e8706a', 0.1, 0.62, 0.19); }
  else if (extra === 'glasses') { for (const s of [-1, 1]) add(head, geo('lens', () => new THREE.TorusGeometry(0.085, 0.014, 5, 10)), '#2b2430', s * 0.145, 0.01, 0.335).castShadow = false; box(head, 0.1, 0.02, 0.02, '#2b2430', 0, 0.02, 0.35); }
  else if (extra === 'bow') for (const s of [-1, 1]) { const b = cone(head, 0.08, 0.13, 4, '#e8706a', 0.17 + s * 0.065, 0.33, 0.14); b.rotation.z = s * Math.PI / 2; }
  else if (extra === 'flower') { for (let i = 0; i < 5; i++) ball(head, 0.045, i % 2 ? '#f7b7cd' : '#ffffff', 0.2 + Math.cos(i * 1.257) * 0.06, 0.27 + Math.sin(i * 1.257) * 0.06, 0.18, 0); ball(head, 0.04, '#f0b93f', 0.2, 0.27, 0.2, 0); }

  // Attrezzi che compaiono nella zampa quando servono.
  const knife = new THREE.Group(); box(knife, 0.03, 0.12, 0.28, '#dfe6ec', 0, -0.03, 0.2); box(knife, 0.05, 0.06, 0.16, '#33283d', 0, 0, 0);
  const spatula = new THREE.Group(); box(spatula, 0.04, 0.04, 0.34, '#33283d', 0, 0, 0.12); box(spatula, 0.15, 0.02, 0.17, '#dfe6ec', 0, -0.02, 0.36);
  const cloth = new THREE.Group(); box(cloth, 0.24, 0.035, 0.18, '#fff3df', 0, -0.04, 0.03); box(cloth, 0.24, 0.037, 0.04, '#e8706a', 0, -0.04, 0.03);
  knife.visible = spatula.visible = cloth.visible = false;
  body.add(head, knife, spatula, cloth); g.add(body);
  g.scale.setScalar(1.15);
  const cat = { group: g, body, head, tail, legs, arms, eyes, knife, spatula, cloth, side: 1, idle: 0 };
  cat.arms.forEach((a, i) => moveHand(cat, i, a.hand.x, a.hand.y, a.hand.z));
  return cat;
}

// La sala: parete di fondo con porte, finestre, insegna a pesce, sgabelli e arredi comprati.
export function roomModel(w, seats, seatZ, { wall, trim }, decor) {
  const g = new THREE.Group(), z = -0.6, mid = (w - 1) / 2;
  box(g, w, 1.7, 0.2, wall, mid, 0.85, z); box(g, w, 0.6, 0.06, trim, mid, 0.3, z + 0.12); box(g, w, 0.07, 0.1, '#fff3df', mid, 0.62, z + 0.13);
  for (const x of [0, w - 1]) { // entrata e uscita
    box(g, 0.98, 1.5, 0.08, '#8a5a3c', x, 0.75, z + 0.12); box(g, 0.78, 1.36, 0.08, '#b97a4e', x, 0.7, z + 0.14);
    box(g, 0.5, 0.46, 0.04, '#bfe6f2', x, 1.02, z + 0.18); ball(g, 0.045, '#f0b93f', x + 0.28, 0.66, z + 0.2, 0);
  }
  for (const x of [2.2, w - 3.2]) { box(g, 1.3, 0.8, 0.06, '#fff3df', x, 1.12, z + 0.11); box(g, 1.14, 0.64, 0.06, '#bfe6f2', x, 1.12, z + 0.13); box(g, 0.05, 0.64, 0.07, '#fff3df', x, 1.12, z + 0.14); }
  const sign = new THREE.Group(); // insegna
  box(sign, 1.7, 0.66, 0.08, '#3f7f78', 0, 0, 0);
  const f = sardine(sign, '#f0b93f', '#ffe3a0', 0); f.scale.setScalar(2.4); f.position.set(0.05, 0, 0.1);
  sign.position.set(mid, 1.2, z + 0.16); g.add(sign);
  if (decor.includes('piante')) for (const x of [1.05, w - 2.05]) { cyl(g, 0.17, 0.12, 0.26, 8, '#c9742c', x, 0.13, -0.36); for (const [dx, y, r] of [[0, 0.46, 0.2], [0.11, 0.36, 0.14], [-0.11, 0.38, 0.14]]) ball(g, r, '#5f9e58', x + dx, y, -0.36); }
  if (decor.includes('quadri')) for (const [x, c] of [[3.5, '#e8706a'], [w - 4.5, '#6f9fd8']]) { // ritratti di gatti
    box(g, 0.5, 0.56, 0.05, '#a06c48', x, 1.15, z + 0.12); box(g, 0.4, 0.46, 0.05, c, x, 1.15, z + 0.13);
    ball(g, 0.12, '#fff3df', x, 1.1, z + 0.14).scale.z = 0.3; for (const s of [-1, 1]) cone(g, 0.05, 0.1, 4, '#fff3df', x + s * 0.07, 1.22, z + 0.16);
  }
  if (decor.includes('tappeto')) { // tondo, con la zampina
    cyl(g, 1.25, 1.25, 0.02, 16, '#e8706a', mid, 0.01, 2.6); cyl(g, 1.05, 1.05, 0.02, 16, '#fbe3cf', mid, 0.016, 2.6);
    cyl(g, 0.34, 0.34, 0.02, 9, '#e8706a', mid, 0.022, 2.8); for (const [x, y] of [[-0.42, 2.45], [-0.15, 2.2], [0.15, 2.2], [0.42, 2.45]]) cyl(g, 0.14, 0.14, 0.02, 8, '#e8706a', mid + x, 0.022, y);
  }
  if (decor.includes('lucine')) for (let i = 0; i <= 26; i++) {
    const x = i / 26 * (w - 1), y = 1.66 - Math.abs(Math.sin(i / 26 * Math.PI * 4)) * 0.2, c = ['#ffd65c', '#ff9b8a', '#9fe0c4'][i % 3];
    add(g, geo('lamp', () => new THREE.IcosahedronGeometry(0.055, 0)), c, x, y, z + 0.2, { emissive: c, emissiveIntensity: 0.8 }).castShadow = false;
  }
  if (decor.includes('acquario')) {
    box(g, 0.94, 0.42, 0.5, '#8a5a3c', 4, 0.21, -0.12); box(g, 0.86, 0.46, 0.42, '#7cc8e6', 4, 0.65, -0.12, { transparent: true, opacity: 0.55 }); box(g, 0.9, 0.05, 0.46, '#33283d', 4, 0.9, -0.12); box(g, 0.84, 0.06, 0.4, '#f0d3a2', 4, 0.46, -0.12);
    for (const [x, y, c] of [[-0.18, 0.62, '#f08a3c'], [0.16, 0.74, '#f0d03c']]) { const f = sardine(g, c, '#fff3df', y); f.scale.setScalar(0.7); f.position.x = 4 + x; f.position.z = 0.02; f.name = 'fish'; }
  }
  if (decor.includes('tiragraffi')) {
    box(g, 0.8, 0.08, 0.6, '#d8b48c', 6, 0.04, -0.12); cyl(g, 0.09, 0.09, 0.7, 8, '#cfa878', 5.8, 0.42, -0.12); cyl(g, 0.09, 0.09, 1.15, 8, '#cfa878', 6.2, 0.62, -0.12);
    box(g, 0.5, 0.07, 0.46, '#7fb3a6', 5.8, 0.78, -0.12); box(g, 0.5, 0.07, 0.46, '#7fb3a6', 6.2, 1.2, -0.12); ball(g, 0.07, '#e8706a', 6, 0.55, 0.1, 0);
  }
  for (const s of seats) { cyl(g, 0.2, 0.2, 0.06, 9, '#e8706a', s, 0.33, seatZ - 0.95); cyl(g, 0.05, 0.14, 0.3, 7, '#8a5a3c', s, 0.15, seatZ - 0.95); }
  return g;
}
