// Per aggiungere un bar basta disegnarlo qui.
// ~ sala dei clienti  A tavolino  D posto al bancone  # bancone  . pavimento  1 partenza
// G ciotoline  K bidone del latte  P piatti  F sardine  B pane
// S griglia  C tagliere  X cestino
export const RECIPES = {
  latte: { name: 'Ciotolina di latte', points: 10 },
  sardine: { name: 'Sardine fresche', needs: ['sardine-raw'], points: 10 },
  griglia: { name: 'Sardine alla griglia', needs: ['sardine-cooked'], points: 20 },
  crostino: { name: 'Crostino di sardine', needs: ['bread-raw', 'sardine-chopped'], points: 30 },
};

// Ogni bar introduce una sola novità.
export const LEVELS = [
  {
    name: 'Solo latte',
    hint: 'Riempi una ciotolina di latte e portala al gattino!',
    map: [
      '~~~~~~~~~',
      '~~~~~~~~~',
      '~~~~~~~~~',
      '##D#D#D##',
      '#.......#',
      '#...1...#',
      '#.......#',
      '##G###K##',
    ],
    recipes: ['latte'], double: 0,
    time: 90, every: 11, patience: 50, stars: [30, 60, 90],
    floor: ['#e9c79a', '#ddb685'], sky: '#8fcbd9',
  },
  {
    name: 'Arrivano le sardine',
    hint: 'Novità: le sardine! Prendi un piatto, mettici le sardine e servi.',
    map: [
      '~~~~~~~~~~~',
      '~~~~~~~~~~~',
      '~~~~~~~~~~~',
      '##D#D#D#D##',
      '#.........#',
      'X....1....#',
      '#.........#',
      '##G#K##P#F#',
    ],
    recipes: ['sardine', 'latte'], double: 0,
    time: 110, every: 10, patience: 45, stars: [40, 80, 120],
    floor: ['#e6d3a8', '#d9c394'], sky: '#9ccfae',
  },
  {
    name: 'Tutti a tavola',
    hint: 'Novità: ora si siedono a mangiare! Quando vanno via, pulisci il tavolino.',
    map: [
      '~~~A~~~A~~~',
      '~~~~~~~~~~~',
      '~~~~~~~~~~~',
      '~~~~~~~~~~~',
      '##D#D#D##.#',
      '#.........#',
      'X....1....#',
      '#.........#',
      '##G#K##P#F#',
    ],
    recipes: ['latte', 'sardine'], double: 0,
    time: 130, every: 10, patience: 50, stars: [50, 100, 150],
    floor: ['#e9c79a', '#ddb685'], sky: '#e9a9a0',
  },
  {
    name: 'Profumo di griglia',
    hint: 'Novità: le sardine alla griglia! Toglile prima che brucino.',
    map: [
      '~~~A~~A~~A~~~',
      '~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~',
      '#D#D#D#D#D#.#',
      'S...........X',
      'S...........#',
      '#.....1.....#',
      '#...........#',
      '##G#K#K##P#F#',
    ],
    recipes: ['griglia', 'latte', 'sardine'], double: 0.1,
    time: 150, every: 9, patience: 50, stars: [70, 140, 210],
    floor: ['#cfd9d3', '#bccac3'], sky: '#efb487',
  },
  {
    name: 'Sabato sera',
    hint: 'Novità: il crostino! Pane e sardina tagliata nello stesso piatto.',
    map: [
      '~~~A~~A~~A~~~',
      '~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~',
      '#D#D#D#D#D#.#',
      'S...........X',
      'S...........C',
      '#.....1.....C',
      '#...........#',
      '##G#K#K#P#FB#',
    ],
    recipes: ['crostino', 'latte', 'griglia', 'sardine'], double: 0.3,
    time: 180, every: 8, patience: 55, stars: [120, 220, 330],
    floor: ['#c9b6d8', '#b9a4cb'], sky: '#5f5a94',
  },
];
