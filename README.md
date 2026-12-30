# Miao Bar

Gioco low poly per Android: un bar di gattini dove si servono ciotoline di latte e sardine, prima che i clienti si stanchino.

**[Scarica l'ultimo APK](https://github.com/19241927/cc/releases/latest/download/cucina-matta.apk)**

**[Gioca nel browser](https://19241927.github.io/CC/)**

A ogni modifica GitHub esegue i test, crea un nuovo APK e lo pubblica nelle release.
L'app scarica da sola le novità del gioco, senza chiedere nulla. Solo se cambia la cartella
`android/` serve un nuovo APK, e l'app propone di installarlo.

- `game/`: il gioco (Three.js). Ricette e bar sono in `game/src/levels.js`.
- `android/`: l'app che lo contiene e gli aggiornamenti.

Prova sul computer: `cd game && npm ci && npm run build`, poi apri `game/dist/index.html`.
Tasti: WASD o frecce, Spazio prende e posa, E taglia o scatta.

`android/hobby.keystore` è una chiave da hobby, pubblica: per il Play Store ne serve una privata.
