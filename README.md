# SWORD PvP

Et lite nettleserspill med sverd, tre boter, blå portal og lobby.

## Spill
Åpne GitHub Pages: https://isak-ss.github.io/sword-pvp/

## Filer
- `index.html` – spillsiden.
- `styles.css` – utseende, kontroller og portal.
- `src/core.js` – spillregler som kan testes.
- `src/main.js` – arena, boter, tastatur, mobilkontroller og lobby.
- `src/tests.js` – automatiske tester.
- `tests.html` – side som kjører testene i nettleseren.

## Regler som er testet
- Hver knockout gir angriperen 5 nøkler.
- Spilleren må vente 3 sekunder etter siste treff før portalen kan brukes.
- Respawn gir 100 HP og beholder nøkler, kills og sverd.
- Lobbyoversikten viser hver spillers nøkler og sverd.
- Treffer og knockouts oppdaterer HP og status.

## Kjør testene
Åpne https://isak-ss.github.io/sword-pvp/tests.html
