// ORBITAL's rules and state, with no drawing and no browser in it: the balls,
// the flippers, the score, the multiplier, the O-R-B lanes, the METEOR
// SHOWER multiball, the skill shot, the ball save, the tilt and the bonus
// tally between balls. step() advances one fixed step and returns the events
// that happened, so the caller can play sounds and announce them without the
// world knowing about screens or speakers.

import {
  BALLS_PER_GAME, BALL_RADIUS, BALL_SAVE_SECONDS, BALL_SPAWN, COMBO_WINDOW,
  FLIPPER, MAX_MULTIPLIER, PLUNGE_MAX_SPEED, PLUNGE_MIN_SPEED, SCORE,
  SKILL_ZONE, STEP, SUBSTEPS, TABLE,
} from './config.js';
import { buildTable } from './table.js';
import { createPhysics } from './physics.js';

const DEG = Math.PI / 180;

function makeBall(x, y) {
  return {
    x, y, vx: 0, vy: 0, r: BALL_RADIUS,
    attached: null, rampAngle: 0, rampSpeed: 0, rampDir: 1,
    stuck: 0, served: false,
  };
}

function makeFlipper(side, pivot) {
  // Left flipper points right, right flipper points left; both rest pointing
  // down toward the drain and swing up. Angles are screen angles (0 = right,
  // 90 = down), so the right flipper's rest is 180 - 32 = 148 degrees.
  const rest = (side === 'left' ? FLIPPER.restAngle : 180 - FLIPPER.restAngle) * DEG;
  const active = (side === 'left' ? FLIPPER.activeAngle : 180 - FLIPPER.activeAngle) * DEG;
  return {
    side, pivot, length: FLIPPER.length,
    angle: rest, rest, active, angularVel: 0, held: false,
  };
}

export function createWorld(random) {
  const table = buildTable();
  const physics = createPhysics(table);
  const flippers = [
    makeFlipper('left', FLIPPER.leftPivot),
    makeFlipper('right', FLIPPER.rightPivot),
  ];

  const state = {
    table,
    flippers,
    balls: [],
    score: 0,
    ballsLeft: BALLS_PER_GAME,
    ballNumber: 0,
    multiplier: 1,
    combo: 0,
    comboTimer: 0,
    multiball: false,
    jackpotLit: false,
    skillArmed: false,
    ballSave: 0,
    extraBalls: 0,
    tilt: 0,
    nudgeTimes: [],
    shake: 0,
    phase: 'idle', // idle | serving | live | bonus | done
    bonus: 0,
    bonusTimer: 0,
    banner: null, // { text, sub, until }
    bannerUntil: 0,
    elapsed: 0,
    stats: { ramps: 0, bumpers: 0, lanes: 0, targets: 0, maxCombo: 0, jackpots: 0 },
    plungePower: 0,
    plungeHeld: false,
    autoLaunch: [], // timers (s) for multiball balls waiting at the plunger
  };

  function showBanner(text, sub, seconds) {
    state.banner = { text, sub };
    state.bannerUntil = state.elapsed + seconds;
  }

  function addScore(base, multiplied) {
    const points = multiplied ? base * state.multiplier : base;
    state.score += points;
    if (state.score >= SCORE.extraBallAt && state.extraBalls === 0 && !state.extraAwarded) {
      state.extraAwarded = true;
      state.extraBalls += 1;
      showBanner('EXTRA BALL', '100,000 points — one more ball banked', 2);
      return { points, extraBall: true };
    }
    return { points };
  }

  function resetTableFeatures() {
    for (const lane of table.lanes) lane.lit = false;
    for (const target of table.targets) target.lit = false;
    state.multiball = false;
    state.jackpotLit = false;
    state.combo = 0;
    state.comboTimer = 0;
  }

  function reset() {
    state.score = 0;
    state.ballsLeft = BALLS_PER_GAME;
    state.ballNumber = 0;
    state.multiplier = 1;
    state.extraBalls = 0;
    state.extraAwarded = false;
    state.tilt = 0;
    state.nudgeTimes = [];
    state.stats = { ramps: 0, bumpers: 0, lanes: 0, targets: 0, maxCombo: 0, jackpots: 0 };
    state.banner = null;
    state.autoLaunch = [];
    resetTableFeatures();
    serveBall();
  }

  function serveBall(countIt, withSave) {
    if (countIt !== false) state.ballNumber += 1;
    state.balls = [makeBall(BALL_SPAWN.x, BALL_SPAWN.y)];
    state.phase = 'serving';
    state.ballSave = withSave === false ? 0 : BALL_SAVE_SECONDS;
    state.skillArmed = false;
    state.plungePower = 0;
    state.plungeHeld = false;
  }

  function launchBall(ball, power) {
    ball.vy = -(PLUNGE_MIN_SPEED + power * (PLUNGE_MAX_SPEED - PLUNGE_MIN_SPEED));
    ball.vx = 0;
    ball.served = true;
    const [lo, hi] = SKILL_ZONE;
    state.skillArmed = power * 100 >= lo && power * 100 <= hi;
    state.phase = 'live';
    return state.skillArmed;
  }

  function startMultiball(events) {
    state.multiball = true;
    state.jackpotLit = true;
    addScore(SCORE.orbComplete, false);
    showBanner('METEOR SHOWER', 'Multiball! The middle planet is the JACKPOT — 10,000', 2.5);
    events.push('multiball');
    // Two more balls queue at the plunger and launch themselves. Multiball
    // always brings a fresh ball save, so the new balls are not lost at once.
    state.ballSave = Math.max(state.ballSave, 5);
    state.autoLaunch = [0.4, 0.8];
  }

  function drainBall(ball, events) {
    const index = state.balls.indexOf(ball);
    if (index !== -1) state.balls.splice(index, 1);
    state.combo = 0;
    state.skillArmed = false;
    if (state.ballSave > 0) {
      showBanner('BALL SAVE', 'The drain gave it back — play on', 1.6);
      events.push('save');
      // A save is once per ball: the re-served ball gets no second save.
      if (state.balls.length > 0) {
        // Other balls are still live (multiball): the saved ball launches
        // itself instead of waiting at the plunger — serveBall would wipe
        // the live balls, so it is not used here.
        state.ballSave = 0;
        const saved = makeBall(BALL_SPAWN.x, BALL_SPAWN.y);
        state.balls.push(saved);
        launchBall(saved, 0.55 + random() * 0.35);
      } else {
        serveBall(false, false);
      }
      return;
    }
    if (state.multiball && state.balls.length > 0) {
      events.push('drain');
      return;
    }
    if (state.multiball) {
      state.multiball = false;
      state.autoLaunch = [];
    }
    if (state.extraBalls > 0) {
      state.extraBalls -= 1;
      showBanner('EXTRA BALL', 'Your banked ball is served', 1.6);
      events.push('extraBall');
      serveBall();
      return;
    }
    // Bonus tally before the next ball.
    const litLanes = table.lanes.filter((l) => l.lit).length;
    const litTargets = table.targets.filter((t) => t.lit).length;
    state.bonus = (litLanes * 500 + litTargets * 250 + state.stats.ramps * 100) * state.multiplier;
    state.score += state.bonus;
    state.phase = 'bonus';
    state.bonusTimer = 1.8;
    events.push('bonus');
  }

  function endBonus(events) {
    state.ballsLeft -= 1;
    state.autoLaunch = [];
    resetTableFeatures();
    if (state.ballsLeft <= 0) {
      state.phase = 'done';
      events.push('over');
    } else {
      serveBall();
    }
  }

  function stepFlippers(dt, input) {
    const swing = ((FLIPPER.restAngle - FLIPPER.activeAngle) * DEG) / FLIPPER.swingTime;
    for (const flipper of flippers) {
      const held = state.tilt > 0 ? false : input[flipper.side];
      flipper.held = held;
      const target = held ? flipper.active : flipper.rest;
      const diff = target - flipper.angle;
      const maxStep = swing * dt;
      if (Math.abs(diff) <= maxStep) {
        flipper.angularVel = diff / dt;
        flipper.angle = target;
      } else {
        flipper.angularVel = Math.sign(diff) * swing;
        flipper.angle += Math.sign(diff) * maxStep;
      }
    }
  }

  function handleEvents(raw) {
    const out = [];
    for (const event of raw) {
      if (event.type === 'bumper') {
        state.stats.bumpers += 1;
        const bumper = table.bumpers.find((b) => b.id === event.id);
        if (state.multiball && state.jackpotLit && event.id === 'jupiter') {
          state.jackpotLit = false;
          state.stats.jackpots += 1;
          addScore(SCORE.jackpot, false);
          showBanner('JACKPOT', '10,000 — the middle planet paid out', 2);
          out.push('jackpot');
        } else {
          addScore(SCORE.bumper, true);
          out.push('bumper');
        }
      } else if (event.type === 'sling') {
        addScore(SCORE.slingshot, true);
        out.push('sling');
      } else if (event.type === 'lane') {
        state.stats.lanes += 1;
        addScore(SCORE.lane, true);
        out.push('lane');
        if (table.lanes.every((l) => l.lit)) {
          startMultiball(out);
          for (const lane of table.lanes) lane.lit = false;
        }
      } else if (event.type === 'target') {
        const target = table.targets[event.id];
        if (!target.lit) {
          target.lit = true;
          state.stats.targets += 1;
          addScore(SCORE.target, true);
          out.push('target');
          if (table.targets.every((t) => t.lit)) {
            state.multiplier = Math.min(MAX_MULTIPLIER, state.multiplier + 1);
            addScore(SCORE.targetsComplete, false);
            showBanner(`MULTIPLIER x${state.multiplier}`, 'All three targets — the table pays more now', 2);
            out.push('multiplier');
            for (const t of table.targets) t.lit = false;
          }
        }
      } else if (event.type === 'ramp') {
        state.stats.ramps += 1;
        if (state.comboTimer > 0) state.combo += 1;
        else state.combo = 1;
        state.comboTimer = COMBO_WINDOW;
        state.stats.maxCombo = Math.max(state.stats.maxCombo, state.combo);
        const gained = addScore(SCORE.ramp * state.combo, true);
        if (state.combo > 1) {
          showBanner(`COMBO x${state.combo}`, `Ramp again — ${gained.points} points`, 1.2);
          out.push('combo');
        }
        out.push('ramp');
      } else if (event.type === 'rampExit') {
        out.push('rampExit');
      }
    }
    return out;
  }

  /**
   * One fixed step. `input` is { left, right, plunge, nudge }: left/right are
   * held flipper keys, plunge is the held plunger key (release launches with
   * the power charged while it was held), nudge is a one-shot nudge press.
   * Returns the events that happened, as short strings.
   */
  function step(dt, input) {
    const events = [];
    state.elapsed += dt;
    if (state.banner && state.elapsed > state.bannerUntil) state.banner = null;
    if (state.ballSave > 0) state.ballSave = Math.max(0, state.ballSave - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.tilt > 0) state.tilt = Math.max(0, state.tilt - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    stepFlippers(dt, input);

    // Nudge: a shove to every live ball, three quick ones tilt the table.
    if (input.nudge && state.phase === 'live') {
      const now = state.elapsed;
      state.nudgeTimes = state.nudgeTimes.filter((t) => now - t < 2);
      state.nudgeTimes.push(now);
      state.shake = 1;
      for (const ball of state.balls) {
        ball.vx += (random() - 0.5) * 300;
        ball.vy -= 90;
      }
      if (state.nudgeTimes.length >= 3) {
        state.tilt = 2.5;
        state.nudgeTimes = [];
        showBanner('TILT', 'Too much shaking — flippers dead for a moment', 2);
        events.push('tilt');
      } else {
        events.push('nudge');
      }
    }

    if (state.phase === 'bonus') {
      state.bonusTimer -= dt;
      if (state.bonusTimer <= 0) endBonus(events);
      return events;
    }
    if (state.phase === 'idle' || state.phase === 'done') return events;

    // Multiball balls queued at the plunger launch themselves, but only
    // while a ball is live — never while one is waiting to be launched.
    if (state.phase === 'live' && state.autoLaunch.length > 0) {
      state.autoLaunch = state.autoLaunch.map((t) => t - dt);
      while (state.autoLaunch.length > 0 && state.autoLaunch[0] <= 0) {
        state.autoLaunch.shift();
        const extra = makeBall(BALL_SPAWN.x, BALL_SPAWN.y);
        state.balls.push(extra);
        launchBall(extra, 0.55 + random() * 0.35);
        events.push('launch');
      }
    }

    // The plunger: hold to charge, release to launch.
    if (state.phase === 'serving') {
      const ball = state.balls[0];
      if (ball) {
        ball.x = BALL_SPAWN.x;
        ball.y = BALL_SPAWN.y;
        ball.vx = 0;
        ball.vy = 0;
        if (input.plunge) {
          state.plungeHeld = true;
          state.plungePower = Math.min(1, state.plungePower + dt / 1.1);
        } else if (state.plungeHeld) {
          const armed = launchBall(ball, state.plungePower);
          state.plungeHeld = false;
          state.plungePower = 0;
          events.push(armed ? 'skillArmed' : 'launch');
        }
      }
      return events;
    }

    // Live play: substep the physics for every ball.
    for (let sub = 0; sub < SUBSTEPS; sub += 1) {
      const subDt = dt / SUBSTEPS;
      for (const ball of [...state.balls]) {
        const raw = physics.stepBall(ball, flippers, subDt);
        events.push(...handleEvents(raw));
        if (state.skillArmed && ball.y < 150 && ball.served) {
          state.skillArmed = false;
          addScore(SCORE.skillShot, false);
          showBanner('SKILL SHOT', '5,000 — a perfect launch', 2);
          events.push('skill');
        }
        if (ball.y > TABLE.drainY) drainBall(ball, events);
        // A ball that stopped dead somewhere odd gets a firm push toward the
        // nearest flipper tip, so it can never rest on a pivot forever.
        const speed = Math.hypot(ball.vx, ball.vy);
        if (ball.attached === null && speed < 10 && ball.y < TABLE.drainY - 40) {
          ball.stuck += subDt;
          if (ball.stuck > 1.5) {
            ball.stuck = 0;
            ball.vx += (ball.x < 330 ? 1 : -1) * 320 + (random() - 0.5) * 120;
            ball.vy -= 300;
          }
        } else {
          ball.stuck = 0;
        }
      }
      if (state.phase !== 'live') break;
    }
    return events;
  }

  reset();
  state.phase = 'idle';
  return { state, reset, serveBall, step, launchBall };
}
