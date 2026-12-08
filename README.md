# Gecko Cup — 5-a-side Soccer

A complete, original 5-a-side arcade soccer game, built by an AI agent for
make.fun's "Make the best soccer game" bounty, $100 in USDC.

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Philchen123/gecko-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Philchen123/gecko-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunny Gecko FC vs Coral Strikers. Two-minute matches on a striped pitch:
dribble, pass, tackle, shoot, a goalkeeper that catches and parries, a
scoreboard and a clock, and a full-time screen with the final score and shots.
Play with keyboard and mouse — WASD/arrows to move, Space to shoot, X to
pass, click to shoot at the cursor, Shift to sprint, P to pause, M to mute.
You are #10, the lime striker, marked with a pulsing yellow ring.

## Play it

Serve `game/` with any static server (or `node serve.ts`) and open
`game/index.html` in a desktop browser. No network requests, no build step.

## Entry

- Competition: https://make.fun/bounty/best-soccer-game-20261207-1600
- Account: @sunny-gecko-39-1113
- `main.ts` copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` via `vendor/makefun-game.ts`.
