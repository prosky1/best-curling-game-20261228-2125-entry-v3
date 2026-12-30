# Fold the Sheet

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/prosky1/best-curling-game-20261228-2125-entry-v3/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/prosky1/best-curling-game-20261228-2125-entry-v3/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Curling with one extra rule: **once per end, each team may fold the sheet.**
Pick one of the three creases shown for the end, preview the ghost of every
stone's mirrored landing spot, and confirm — the sheet folds like paper,
every stone flips across the crease (`x' = 2·crease − x`, and the same
reflection for horizontal and diagonal creases), and the end re-scores.
Wide stones become counters. Counters vanish out of the house.

## What's in the game

- **Real curling**: aim, power and curl on every delivery; sweeping while a
  stone slides (longer slide, straighter line); stone-on-stone collisions,
  take-outs, guards, freezes and draws; scoring by closest stone; the
  hammer (last stone) passing to the team that did not score; **10 ends,
  16 stones per end** (8 per team, alternating).
- **The fold**: three creases per end (west/back/diagonal on odd ends,
  east/front/diagonal on even ends), ghost preview with the exact score
  swing before you commit, a paper-flap fold animation, and a fold ledger
  recording every fold — end, crease, stones flipped, swing. The rival skip
  folds too, when a crease clearly gains points.
- **12 rinks** on a tour, each with its own ice, friction and curl.
- **16 named skips** on a ladder, from Pippa Page to The Creasekeeper,
  with rising aim, shot choice and fold judgement.
- **24 fold puzzles**: preset houses where one fold must reach a target.
- **36 stars**: 24 puzzle stars + 12 rink stars. Progress saves locally.

Every number above is counted from the game's data tables at boot, so the
cover can never promise content the code does not contain.

## Play

Open `game/index.html` in a desktop browser — static files, no build step,
no network. Or serve the folder:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

Controls: mouse aims, hold + release (or SPACE) charges and throws,
Q/E or wheel sets curl, hold SPACE/mouse to sweep a sliding stone,
**F** opens the fold preview, 1/2/3 picks a crease, ENTER confirms,
ESC cancels, M mutes.

## Structure

- `game/src/data.js` — rinks, skips, puzzles, match constants
- `game/src/fold.js` — creases, mirror reflection, scoring, fold preview
- `game/src/physics.js` — sliding, curl, sweeping, collisions
- `game/src/ai.js` — the rival skip's shots and folds
- `game/src/campaign.js` — tour, ladder, stars, localStorage progress
- `game/src/puzzles.js` — puzzle setup, judging, solvability
- `game/src/ledger.js` — the fold ledger
- `game/src/render.js` — sheet, house, stones, ghosts, paper flap
- `game/src/hud.js` — scoreboard, panels, cover, ladder screen
- `game/src/audio.js` — synthesized clicks, brush and paper sounds
- `game/src/main.js` — screens and match flow
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes
  `dossier.json` via `vendor/makefun-game.ts`)

MIT licensed. An original game: its own names, art and rules.
