// Per aggiungere una cucina basta disegnarla qui.
// # bancone  . pavimento  1 partenza  L lattuga  T pomodoro  M carne  B pane
// C tagliere  S fornello  P piatti  D consegna  X cestino
export const RECIPES = {
  insalata: { name: 'Insalata', needs: ['lettuce', 'tomato'], points: 20 },
  hamburger: { name: 'Hamburger', needs: ['bun', 'meat'], points: 30 },
  completo: { name: 'Completo', needs: ['bun', 'lettuce', 'meat', 'tomato'], points: 50 },
};

export const LEVELS = [
  {
    name: 'Primo giorno',
    hint: 'Taglia lattuga e pomodoro, mettili nel piatto e consegna!',
    map: [
      '#L#T##C#C##',
      '#.........#',
      'P.........D',
      '#....1....D',
      '#...###...#',
      'X.........#',
      '###########',
    ],
    recipes: ['insalata'],
    time: 150, orderEvery: 17, patience: 65, stars: [60, 120, 180],
    floor: ['#f3d9b1', '#e8c795'], sky: '#8fd3e8',
  },
  {
    name: 'Griglia rovente',
    hint: 'Taglia la carne, cuocila e toglila prima che bruci!',
    map: [
      '#M#B##S#S##',
      '#.........#',
      'P...#.....D',
      '#...#1....D',
      '#...#.....#',
      'X.........#',
      '###C##C####',
    ],
    recipes: ['hamburger'],
    time: 180, orderEvery: 20, patience: 75, stars: [80, 160, 240],
    floor: ['#d7dfe6', '#c3ced8'], sky: '#f2b880',
  },
  {
    name: 'Ora di punta',
    hint: 'Tutte le ricette insieme. Buona fortuna, chef!',
    map: [
      '#L#T##M#B##',
      '#.........#',
      'P...###...D',
      '#....1....D',
      'X...###...#',
      '#.........#',
      '##C#C##S#S#',
    ],
    recipes: ['insalata', 'hamburger', 'completo'],
    time: 210, orderEvery: 19, patience: 85, stars: [100, 200, 300],
    floor: ['#cfe3c8', '#b9d4b0'], sky: '#9c8ad6',
  },
];
