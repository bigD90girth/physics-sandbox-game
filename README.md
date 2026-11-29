# physics-sandbox-game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/bigD90girth/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/bigD90girth/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Yardworks — a 2D physics sandbox game built for the make.fun best physics sandbox game bounty. Build structures from wood, steel, wheels, balls, blocks, pins, rope, springs, motors and boulders on a snap grid with a budget — then test them: a wrecking ball swings in and snaps the tower's welds, the ground quakes, and your bridge, tower, vehicle, catapult or domino chain either holds or collapses spectacularly.

## Play

- **Build mode** — pick a part from the toolbar, click the yard to place it. Parts weld to what they touch; wheels spin on axles; pins make hinges.
- **Test mode** — gravity, collisions and joints take over. Five challenges with star ratings: bridge the gap and hold the crate, tower vs the wrecking ball (hard hits snap its welds), drive a vehicle across the pit, push the crate onto the target pad with a motor wheel (Delivery), and topple every domino in a chain reaction (Domino). Plus a free-play yard.
- **Shots** — `?shot=cover`, `?shot=vehicle`, `?shot=bridge`, `?shot=domino` load preset scenes for screenshots.

## Run it

```sh
python3 -m http.server 8000 --directory game
```

Then open `http://localhost:8000` in desktop Chrome. No network requests, no build step. Physics by vendored [matter-js](https://brm.io/matter-js/) (`game/vendor/matter.min.js`).

## Hand in

`MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kk8gvjx9&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
