// Il bar: ricette, miglioramenti e arredi. Qui si aggiungono le novità.
export const RECIPES = {
  latte: { name: 'Ciotolina di latte', bowl: 'full', points: 5,
    steps: [['bowl-empty', 'Prendi una ciotolina'], ['bidone', 'Riempila al bidone']] },
  fragola: { name: 'Latte alla fragola', bowl: 'strawberry', points: 9,
    steps: [['latte', 'Riempi una ciotolina di latte'], ['fragola-ingrediente', 'Aggiungi lo sciroppo']] },
  miele: { name: 'Latte e miele', bowl: 'honey', points: 11,
    steps: [['latte', 'Riempi una ciotolina di latte'], ['miele-ingrediente', 'Aggiungi il miele']] },
  cappuccino: { name: 'Cappuccino di latte', bowl: 'foam', points: 14,
    steps: [['latte', 'Riempi una ciotolina di latte'], ['montalatte', 'Mettila nel montalatte e aspetta la schiuma']] },
  sardine: { name: 'Sardine fresche', needs: ['sardine-raw'], points: 8,
    steps: [['piatto', 'Prendi un piatto'], ['sardine-raw', 'Mettici le sardine']] },
  griglia: { name: 'Sardine alla griglia', needs: ['sardine-cooked'], points: 13,
    steps: [['sardine-raw', 'Prendi una sardina'], ['fornello', 'Cuocila sulla griglia'], ['piatto', 'Raccoglila con un piatto']] },
  crostino: { name: 'Crostino di sardine', needs: ['bread-raw', 'sardine-chopped'], points: 18,
    steps: [['sardine-raw', 'Prendi una sardina'], ['tagliere', 'Tagliala sul tagliere'], ['piatto', 'Raccoglila con un piatto'], ['bread-raw', 'Aggiungi il pane']] },
};

// L'albero: ogni ramo si compra da sinistra a destra.
export const BRANCHES = {
  bar: { name: 'Bar', items: ['fragola', 'bidone', 'miele', 'montalatte'] },
  cucina: { name: 'Cucina', items: ['sardine', 'griglia', 'crostino'] },
  sala: { name: 'Sala', items: ['posti', 'tavolo2', 'tavolo3'] },
  aiuti: { name: 'Comodità', items: ['straccio', 'scarpette', 'cuscini', 'aiutante'] },
};
export const UPGRADES = {
  fragola: { name: 'Latte alla fragola', cost: 50, text: 'Uno sciroppo rosa per una bevanda nuova.', hint: 'Novità: porta la ciotolina piena allo sciroppo di fragola!' },
  bidone: { name: 'Secondo bidone', cost: 60, text: 'Riempi due ciotoline insieme.' },
  miele: { name: 'Latte e miele', cost: 110, text: 'Un vasetto di miele per i più golosi.', hint: 'Novità: porta la ciotolina piena al vasetto di miele!' },
  montalatte: { name: 'Montalatte', cost: 170, text: 'Un macchinario per il cappuccino di latte, con tanta schiuma.', hint: 'Novità: metti la ciotolina piena nel montalatte, a destra!' },
  sardine: { name: 'Cucina e tavolino', cost: 40, text: 'Apre la cucina: arriva il primo tavolino, dove si mangiano le sardine.', hint: 'Novità: prendi un piatto, mettici le sardine e portalo al tavolino! Passa dal varco a destra' },
  griglia: { name: 'Griglia', cost: 90, text: 'Per le sardine alla griglia.', hint: 'Novità: metti una sardina sulla griglia, poi prendila con il piatto!' },
  crostino: { name: 'Pane e tagliere', cost: 150, text: 'Per il crostino di sardine.', hint: 'Novità: taglia la sardina e mettila nel piatto insieme al pane!' },
  tavolo2: { name: 'Secondo tavolino', cost: 60, text: 'Un altro tavolino per chi viene a mangiare.', also: 'sardine' },
  posti: { name: 'Un altro sgabello', cost: 35, text: 'Un posto in più al bancone.' },
  tavolo3: { name: 'Terzo tavolino', cost: 100, text: 'Per una sala bella piena.' },
  straccio: { name: 'Straccio morbido', cost: 30, text: 'Pulisci in metà tempo.' },
  scarpette: { name: 'Scarpette', cost: 60, text: 'Il tuo gattino cammina più veloce.' },
  cuscini: { name: 'Cuscini comodi', cost: 80, text: 'I clienti aspettano più volentieri e lasciano più mancia.' },
  aiutante: { name: 'Gattino aiutante', cost: 180, text: 'Un amico che pulisce bancone e tavolini al posto tuo.', hint: 'È arrivato un aiutante: ci pensa lui a pulire!' },
};
// Il primo acquisto che manca per sbloccare questo.
export function missingFor(bar, id) {
  const { items } = Object.values(BRANCHES).find((b) => b.items.includes(id));
  return [items[items.indexOf(id) - 1], UPGRADES[id].also].find((k) => k && !bar.owned.includes(k)) ?? null;
}

export const DECOR = {
  piante: { name: 'Piante', cost: 20 },
  quadri: { name: 'Quadretti', cost: 25 },
  tappeto: { name: 'Tappeto', cost: 35 },
  lucine: { name: 'Lucine', cost: 45 },
  tiragraffi: { name: 'Tiragraffi', cost: 60 },
  acquario: { name: 'Acquario', cost: 90 },
};
export const STYLES = {
  wall: { label: 'Pareti', colors: ['#f4dcc0', '#f3c6bd', '#cfe0c3', '#bcd9e6', '#d9cbe8', '#f7e3a1'] },
  trim: { label: 'Boiserie', colors: ['#7fb3a6', '#e8917f', '#5b7fa6', '#8a5a3c', '#b487a9', '#fff3df'] },
  counter: { label: 'Bancone', colors: ['#8a5a3c', '#5b7fa6', '#5f9480', '#c46f62', '#6d5a86', '#efe3cf'] },
  hall: { label: 'Sala', colors: ['#c58f63', '#9c6b4a', '#d8b48c', '#b9a08c', '#8f9e8a', '#c9917f'] },
  floor: { label: 'Cucina', colors: ['#e9c79a', '#cfd9d3', '#f0d0cb', '#c9d9ea', '#d8cbe4', '#f3ead9'] },
};

const all = (o) => Object.keys(o);
export function newBar() {
  return { day: 1, coins: 0, owned: [], decor: [], news: [], style: Object.fromEntries(all(STYLES).map((k) => [k, STYLES[k].colors[0]])) };
}
// Un salvataggio vecchio o rovinato non deve rompere il bar.
export function validBar(saved) {
  const bar = newBar();
  const count = (n, min) => (Number.isInteger(n) && n >= min ? n : min);
  const known = (list, from) => (Array.isArray(list) ? [...new Set(list)].filter((k) => Object.hasOwn(from, k)) : []);
  bar.day = count(saved?.day, 1);
  bar.coins = count(saved?.coins, 0);
  bar.owned = known(saved?.owned, UPGRADES);
  bar.news = known(saved?.news, UPGRADES);
  bar.decor = known(saved?.decor, DECOR);
  for (const k of all(STYLES)) if (STYLES[k].colors.includes(saved?.style?.[k])) bar.style[k] = saved.style[k];
  return bar;
}

export function canBuy(bar, id) {
  return !bar.owned.includes(id) && !missingFor(bar, id) && bar.coins >= UPGRADES[id].cost;
}
export function buy(bar, id) {
  if (!canBuy(bar, id)) return false;
  bar.coins -= UPGRADES[id].cost;
  bar.owned.push(id);
  bar.news.push(id);
  return true;
}
export function buyDecor(bar, id) {
  if (bar.decor.includes(id) || bar.coins < DECOR[id].cost) return false;
  bar.coins -= DECOR[id].cost;
  bar.decor.push(id);
  return true;
}

// Il locale è sempre lo stesso: i pezzi compaiono quando si comprano.
// ~ sala  A tavolino  o arredo  D posto al bancone  # bancone  . cucina  1 partenza
// G ciotoline  K bidone del latte  R fragola  H miele  P piatti  F sardine  B pane
// S griglia  C tagliere  M montalatte  X cestino
export function planDay(bar) {
  const has = (id) => bar.owned.includes(id), put = (id, kind) => (has(id) ? kind : '#');
  // I tavolini servono per mangiare: arrivano con la cucina.
  const table = (ok) => (has('sardine') && ok ? 'A' : '~');
  const map = [
    `~~~~${bar.decor.includes('acquario') ? 'o' : '~'}~${bar.decor.includes('tiragraffi') ? 'o' : '~'}~~~~`,
    `~~${table(has('tavolo2'))}~~${table(true)}~~${table(has('tavolo3'))}~~`,
    '~~~~~~~~~~~',
    '~~~~~~~~~~~',
    '~~~~~~~~~~~',
    `#${put('posti', 'D')}#D#D#D#.#`,
    `${put('griglia', 'S')}.........${put('montalatte', 'M')}`,
    `${put('griglia', 'S')}....1....${put('crostino', 'C')}`,
    'X.........#',
    `#G#K${put('bidone', 'K')}${put('fragola', 'R')}${put('miele', 'H')}${put('sardine', 'P')}${put('sardine', 'F')}${put('crostino', 'B')}#`,
  ];
  const places = map.join('').match(/[DA]/g).length;
  return {
    map,
    drinks: ['latte', 'fragola', 'miele', ...(has('montalatte') ? ['cappuccino'] : [])].filter((r) => r === 'latte' || r === 'cappuccino' || has(r)),
    foods: ['sardine', 'griglia', 'crostino'].filter(has),
    time: 110,
    every: Math.max(6.5, 11.5 - places * 0.7),
    patience: has('cuscini') ? 120 : 85,
    speed: has('scarpette') ? 4.5 : 3.7,
    helper: has('aiutante'),
    cleanTime: has('straccio') ? 0.8 : 1.6,
    bonus: Math.floor(bar.decor.length / 2) + (has('cuscini') ? 1 : 0), // un bel locale fa lasciare più mancia
  };
}
