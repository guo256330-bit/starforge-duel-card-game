# starforge-duel-card-game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/guo256330-bit/starforge-duel-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/guo256330-bit/starforge-duel-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Starforge Duel** — an original card battler against the Nova Warden.
Forge a hand of Ember, Tide, Grove and Star: 17 card designs, creatures
with readable cost, attack and health, Guard and Rush keywords, and spells
that burn, heal, draw, buff and rain meteors. Energy grows by one each
turn, both heroes start at 30 life, and the AI plays its own hand, trades
into your board and goes for your face. Title screen, a full table with
both hands, and victory and defeat screens; synthesized WebAudio sounds,
no images, no fonts, no network requests — fully offline in a desktop
browser. Mouse or keyboard (1–8 play a card, Space ends the turn, Esc
deselects).

## Run it

```sh
node serve.ts   # then open the printed URL, or just open game/index.html
node tests/logic.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/src/` — the game (`logic.js` pure rules,
  `main.js` rendering and input, `style.css` the card table,
  `audio.js` the WebAudio synth)
- `main.ts` — hand-in entrypoint; copies `game/` and `screenshots/` out and
  writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit library, unchanged
- `screenshots/` — four 1280×720 renders of the game
- `tests/logic.test.mjs` — automated logic tests, including a full
  autopilot match

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
