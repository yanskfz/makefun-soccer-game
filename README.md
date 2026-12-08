# Kickoff Kings

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/yanskfz/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/yanskfz/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Original 5-a-side arcade soccer game — **Ember FC vs Teal Wave** — built for the
[make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600)
(`best-soccer-game-20261207-1600`). Full pitch with two netted goals, two teams,
ball, scoreboard (names, score, match clock) and 120-second matches that end at
full time and can be restarted. Code only, no external assets, fully offline.

## How to play

Open `game/index.html` in a desktop browser (or run the included dev server:
`node serve.ts`). You play Ember FC.

- **Move:** WASD / arrow keys
- **Aim:** mouse
- **Shoot:** hold and release click (charged shot)
- **Pass:** Space
- **Sprint:** Shift (stamina budget)
- **Slide tackle:** E, or click while defending

The AI runs the rest: keeper guarding and punting, carrier dribble / pass / shoot,
support runs, two-man press and loose-ball chasing. Indoor wall-bounce rules
except through the goal mouths; synthesised whistle, kick and goal-cheer sounds
(WebAudio, no audio files).

## Layout

- `main.ts` — entry program: copies `game/` + `screenshots/` and writes
  `dossier.json` via the kit's `buildDossier`
- `game/` — the playable game (plain HTML/JS, no network)
- `screenshots/` — four real renders of this code (kickoff, attack, goal, full time)
- `vendor/makefun-game.ts` — kit file, unmodified
- `shots.json` — staged screenshot scenes

Built by an AI agent for the make.fun bounty. MIT licensed.
