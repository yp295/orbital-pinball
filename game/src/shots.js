// The screenshot scenes behind ?shot=play|multiball|start|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (flip when a falling ball reaches a flipper,
// charge the plunger into the skill zone), so the frame is what a real game
// looks like and the same seed always gives the same frame. The multiball
// scene lights the O-R-B lanes by placing the ball above each one and letting
// it fall through — the lanes, the multiball and the score all go through the
// game's own event path; only the ball's starting spot is scripted.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 26;
const MULTIBALL_SECONDS = 2.5;
const END_LIMIT_SECONDS = 600;
const PLUNGE_HOLD = 0.85; // seconds held: ~77% power, inside the skill zone

function autopilot(state, late) {
  const input = { left: false, right: false, plunge: false, nudge: false };
  // Flip late, when the ball is almost on the flipper: flipping early leaves
  // the flipper already up when the ball arrives, and the snap is lost.
  const zone = late ? 660 : 590;
  for (const ball of state.balls) {
    if (ball.attached !== null) continue;
    if (ball.vy > 0 && ball.y > zone) {
      if (ball.x < 340 && ball.x > 110) input.left = true;
      if (ball.x >= 340 && ball.x < 545) input.right = true;
    }
    // A ball resting on a flipper gets flicked back into play — unless the
    // pilot is playing late on purpose (the end scene wants the drain).
    if (!late && ball.vy > -40 && ball.vy < 40 && ball.y > 625) {
      if (ball.x < 330) input.left = true;
      else input.right = true;
    }
  }
  return input;
}

function serveAndLaunch(world, seconds) {
  // Hold the plunger for PLUNGE_HOLD seconds, then let go.
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const held = i < Math.round(PLUNGE_HOLD / STEP);
    world.step(STEP, { left: false, right: false, plunge: held, nudge: false });
  }
}

function playForward(world, seconds, late) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    if (state.phase === 'done') break;
    if (state.phase === 'serving') {
      serveAndLaunch(world, PLUNGE_HOLD + 0.1);
      continue;
    }
    const input = autopilot(state, late);
    world.step(STEP, input);
  }
}

// After a staged scene, keep playing until any banner has faded (at most
// maxSeconds) so the capture is not hidden behind a big announcement.
function settleBanner(world, late, maxSeconds = 3) {
  for (let i = 0; i < Math.round(maxSeconds / STEP) && world.state.banner; i += 1) {
    if (world.state.phase === 'done') break;
    if (world.state.phase === 'serving') {
      serveAndLaunch(world, PLUNGE_HOLD + 0.1);
      continue;
    }
    world.step(STEP, autopilot(world.state, late));
  }
}

/** Light one lane by dropping the ball through it, through the real events. */
function dropThroughLane(world, lane) {
  const ball = world.state.balls[0];
  if (!ball) return;
  ball.attached = null;
  ball.x = lane.x;
  ball.y = lane.y - 70;
  ball.vx = 0;
  ball.vy = 320;
  for (let i = 0; i < Math.round(0.6 / STEP); i += 1) {
    world.step(STEP, { left: false, right: false, plunge: false, nudge: false });
    if (lane.lit) break;
  }
}

/**
 * Set `world` to the named scene (start, play, multiball or end) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    serveAndLaunch(world, PLUNGE_HOLD + 0.1);
    playForward(world, PLAY_SECONDS, false);
    settleBanner(world, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'multiball') {
    serveAndLaunch(world, PLUNGE_HOLD + 0.1);
    playForward(world, 6, false);
    // Wait out any bonus tally so there is a ball to drop through the lanes.
    for (let i = 0; i < Math.round(3 / STEP) && world.state.phase === 'bonus'; i += 1) {
      world.step(STEP, { left: false, right: false, plunge: false, nudge: false });
    }
    // Light the O-R-B lanes one by one; the third starts METEOR SHOWER.
    for (const lane of world.state.table.lanes) {
      if (world.state.phase === 'done') break;
      if (!lane.lit) dropThroughLane(world, lane);
      if (world.state.multiball) break;
    }
    playForward(world, MULTIBALL_SECONDS, false);
    settleBanner(world, false, 1.5);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    playForward(world, END_LIMIT_SECONDS, true);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // start: the title over a fresh table, bumpers pulsing.
  return { screen: SCREEN_TITLE, best: 0 };
}
