# ai-best-soccer-game-20261207

[![competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/arisasmara/ai-best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/arisasmara/ai-best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Komodo FC vs Garuda FC — a complete 5-a-side soccer game that runs offline in a desktop browser from static files, no network, no libraries. Top-down 2D canvas soccer: two teams of five (a goalkeeper and four outfield players each), a human-controlled player who auto-switches to the teammate nearest the ball, AI teammates and opponents that press, support, pass and shoot, sprint stamina, a two-minute match with a scoreboard and clock, goal celebrations with confetti and a crowd reaction, and a full-time result screen.

## Controls

- **WASD / Arrow keys** — move your player (yellow ring)
- **SHIFT** — sprint (drains stamina, shown above your player)
- **SPACE** — shoot toward the mouse (aim with the mouse)
- **Mouse click** — pass toward the click
- **M** — mute sound
- **R** — restart at full time
- **ENTER / click** — kick off from the title screen

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

Screenshot states for testing: `?shot=start` (title), `?shot=play` (mid-match), `?shot=goal` (goal celebration), `?shot=end` (full time), with `&seed=1` for a deterministic setup.

## Files

- `game/index.html` — canvas and HUD shell
- `game/src/config.js` — pitch, teams, clock and physics constants
- `game/src/input.js` — keyboard and mouse state
- `game/src/world.js` — players, ball, physics, goals and kickoffs
- `game/src/ai.js` — teammate and opponent AI, goalkeeper
- `game/src/render.js` — pitch, players, ball, HUD, banners and confetti
- `game/src/audio.js` — WebAudio sound effects, synthesized in code
- `game/src/main.js` — game loop, state machine and screenshot states
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

Built for the [best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty on [make.fun](https://make.fun/r/pw8p8er1).
