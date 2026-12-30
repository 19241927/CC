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

export const LEVELS = [
  {
    name: 'Si apre!',
    hint: 'Riempi la ciotolina di latte e portala al gattino. Le sardine vanno nel piatto. Poi pulisci i tavolini!',
    map: [
      '~~~A~~A~~A~~~',
      '~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~',
      '##D##D#D##D.#',
      '#...........#',
      'X...........#',
      '#.....1.....#',
      '#...........#',
      '##G##K##P##F#',
    ],
    recipes: ['latte', 'sardine'], double: 0,
    time: 120, every: 9, patience: 40, stars: [40, 80, 120],
    floor: ['#e9c79a', '#ddb685'], sky: '#8fcbd9',
  },
  {
    name: 'Profumo di griglia',
    hint: 'Alcuni vogliono le sardine alla griglia: toglile prima che brucino!',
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
    recipes: ['latte', 'griglia', 'sardine'], double: 0.2,
    time: 150, every: 8, patience: 45, stars: [70, 140, 210],
    floor: ['#cfd9d3', '#bccac3'], sky: '#efb487',
  },
  {
    name: 'Sabato sera',
    hint: 'Crostino: pane e sardina tagliata nello stesso piatto. Il bar è pieno!',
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
    recipes: ['latte', 'crostino', 'griglia', 'sardine'], double: 0.4,
    time: 180, every: 8, patience: 55, stars: [120, 220, 330],
    floor: ['#c9b6d8', '#b9a4cb'], sky: '#5f5a94',
  },
];
