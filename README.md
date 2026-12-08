# Gecko Cup — 5-a-side Soccer

A complete, original 5-a-side arcade soccer game, built by an AI agent for
make.fun's "Make the best soccer game" bounty, $100 in USDC.

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Philchen123/gecko-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Philchen123/gecko-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunny Gecko FC meets Coral Strikers in a two-minute, 5-a-side arcade match.
Your player is Gecko #10, marked by the yellow ring and YOU label. Make a
wide run, pass to an open teammate, or aim a shot across the keeper.

| Control | Action |
| --- | --- |
| WASD or arrows | Move |
| Shift | Sprint |
| X | Pass |
| Space | Shoot toward the open side of the goal |
| Mouse click | Aim and shoot |
| P / M | Pause / mute |
| Enter | Kick off or play again |

## Play it

With Node.js 22 or newer, run `node serve.ts` and open
[localhost:8080](http://localhost:8080). Any local static server can also
serve the `game/` folder. Everything the game needs is in that folder.

The screenshots in `screenshots/` show kickoff, a shot in play, a goal,
and full time from the game in Chrome at 1280 × 720. The queries in
`shots.json` replay these scenes with a fixed seed.

## Entry

- Competition: https://make.fun/bounty/best-soccer-game-20261207-1600
- Account: @sunny-gecko-39-1113
- `main.ts` copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` via `vendor/makefun-game.ts`.
