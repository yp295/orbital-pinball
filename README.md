# ORBITAL — Pinball Among the Planets

[![Rank](https://make.fun/badge/best-pinball-game-20261208-1600/yp295/orbital-pinball/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Reward](https://make.fun/badge/best-pinball-game-20261208-1600/yp295/orbital-pinball/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Bounty](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

A complete, original pinball game that plays offline in a desktop browser from
its own files — an entry for the [make.fun best pinball game bounty](https://make.fun/bounty/best-pinball-game-20261208-1600).

## The game

ORBITAL is a neon pinball table set among the planets. The ball falls through
a starfield, bounces off three planet bumpers — Mars, Jupiter and Neptune —
and each planet's **gravity well** bends the ball's path as it passes close,
so no two bounces are ever quite the same.

- **Flippers, ball, bumpers, ramps, drain** — the full table: two flippers,
  three planet bumpers, two glowing ramps (METEOR and COMET), slingshots,
  inlanes and outlanes, a plunger lane and a drain worth fearing.
- **Light O-R-B to start METEOR SHOWER** — roll over the three lanes at the
  top and two extra balls join: multiball, with the middle planet lit as the
  10,000-point JACKPOT.
- **Ramps build COMBO** — hit a ramp, then another within four seconds, and
  the points multiply: x2, x3, and up.
- **Skill shot** — charge the launch into the gold zone (72–88% power) and the
  ball pays 5,000 the first time it reaches the top.
- **Standup targets raise the multiplier** — knock all three down the left
  wall and every point pays more, up to x5.
- **Ball save, extra ball, nudge and tilt** — every serve is protected for
  ten seconds, 100,000 points banks an extra ball, and three quick nudges
  tilt the table and kill the flippers for a moment.

## Controls

| Key | Action |
| --- | --- |
| Z or ← | Left flipper |
| / or → | Right flipper |
| Space (hold, release) | Charge and launch the ball |
| ↑ or N | Nudge the table (three quick ones = TILT) |
| P or Esc | Pause |
| M | Sound on/off |
| Click | Start / flip (left or right half of the table) |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules, plus
WebAudio bleeps synthesized live. `?shot=play|multiball|start|end&seed=N`
stages a screenshot scene instead of the loop.

## Files

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning, palette and table geometry
- `game/src/table.js` — the static table: walls, bumpers, ramps, lanes
- `game/src/physics.js` — the ball: gravity, collisions, flippers, ramps
- `game/src/world.js` — the rules: score, modes, multiball, bonus
- `game/src/input.js` — keyboard and pointer
- `game/src/audio.js` — synthesized sound effects
- `game/src/render.js` — everything you see
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes the dossier

## License

MIT — see [LICENSE](LICENSE).
