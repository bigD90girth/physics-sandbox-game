# Yardworks — Build, Break, Rebuild

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-orange)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![physics sandbox](https://img.shields.io/badge/game-physics%20sandbox-blue)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![static files](https://img.shields.io/badge/runs-static%20files-green)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game built for the [make.fun](https://make.fun/?ref=kk8gvjx9) best physics sandbox game bounty. Build structures from wood, steel, wheels, balls, blocks, pins and rope on a snap grid with a budget — then test them: a wrecking ball swings in, the ground quakes, and your bridge, tower or vehicle either holds or collapses spectacularly.

## Play

- **Build mode** — pick a part from the toolbar, click the yard to place it. Parts weld to what they touch; wheels spin on axles; pins make hinges.
- **Test mode** — gravity, collisions and joints take over. Three challenges with star ratings: bridge the gap and hold the crate, tower vs the wrecking ball, and drive a vehicle across the pit. Plus a free-play yard.
- **Shots** — `?shot=cover`, `?shot=vehicle`, `?shot=build`, `?shot=result` load preset scenes for screenshots.

## Run it

Serve `game/` with any static server (e.g. `python3 -m http.server` in `game/`) and open `http://localhost:8000` in desktop Chrome. No network requests, no build step. Physics by vendored [matter-js](https://brm.io/matter-js/) (`game/vendor/matter.min.js`).

## Hand in

`MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.
