// The ball's movement: gravity, substepped integration, and collisions with
// wall segments, planet bumpers, slingshots, flippers and ramp arcs. The world
// owns the rules and the score; this file only moves a circle around and
// reports what it touched, as events, so the world can react.
//
// A ball on a ramp is "attached": it rides the ramp's arc instead of falling,
// and leaves at the far end with its speed. A ball is never attached to a
// flipper; a flipper is a moving segment, and the ball takes the velocity of
// the point it touches, which is what makes a flip feel like a hit.

import { BALL_RADIUS, GRAVITY, MAX_SPEED, WALL_BOUNCE } from './config.js';

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_SPEED) {
    ball.vx = (ball.vx / speed) * MAX_SPEED;
    ball.vy = (ball.vy / speed) * MAX_SPEED;
  }
}

/** Closest point on segment (x1,y1)-(x2,y2) to (px,py), and its distance. */
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { x: cx, y: cy, dist: Math.hypot(px - cx, py - cy) };
}

/** Push the ball out of a static segment and bounce it. Returns true on hit. */
function hitSegment(ball, x1, y1, x2, y2, bounce) {
  const c = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  if (c.dist >= BALL_RADIUS || c.dist === 0) return false;
  const nx = (ball.x - c.x) / c.dist;
  const ny = (ball.y - c.y) / c.dist;
  ball.x = c.x + nx * BALL_RADIUS;
  ball.y = c.y + ny * BALL_RADIUS;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + bounce) * vn * nx;
    ball.vy -= (1 + bounce) * vn * ny;
  }
  return true;
}

/** Push the ball out of a circle and bounce it. Returns true on hit. */
function hitCircle(ball, cx, cy, r, bounce) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  const min = BALL_RADIUS + r;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * min;
  ball.y = cy + ny * min;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + bounce) * vn * nx;
    ball.vy -= (1 + bounce) * vn * ny;
  }
  return true;
}

const DEG = Math.PI / 180;

export function createPhysics(table) {
  /** One physics substep for a free ball. Returns the events it caused. */
  function stepBall(ball, flippers, dt) {
    const events = [];
    if (ball.attached !== null) {
      stepRamp(ball, dt, events);
      return events;
    }

    // Gravity wells: a planet bends a slow ball that passes close by.
    for (const bumper of table.bumpers) {
      const dx = bumper.x - ball.x;
      const dy = bumper.y - ball.y;
      const dist = Math.hypot(dx, dy);
      const speed = Math.hypot(ball.vx, ball.vy);
      if (dist < bumper.pullRange && dist > 1 && speed < 950) {
        const pull = bumper.pull * (1 - dist / bumper.pullRange) * dt;
        ball.vx += (dx / dist) * pull;
        ball.vy += (dy / dist) * pull;
      }
    }

    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    clampSpeed(ball);

    // Ramp entries: a ball moving up fast that crosses a ramp's circle inside
    // its entry angle range rides the ramp over the top.
    for (const ramp of table.ramps) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 520 || ball.vy > -400) continue;
      const dx = ball.x - ramp.cx;
      const dy = ball.y - ramp.cy;
      if (Math.abs(Math.hypot(dx, dy) - ramp.r) > 30) continue;
      let angle = (Math.atan2(dy, dx) / DEG + 360) % 360;
      const [lo, hi] = ramp.entry;
      if (angle < lo || angle > hi) continue;
      const dir = ramp.to > ramp.from ? 1 : -1;
      if (dir < 0 && angle > 180) angle -= 360;
      ball.attached = ramp;
      ball.rampAngle = angle;
      ball.rampSpeed = speed;
      ball.rampDir = dir;
      events.push({ type: 'ramp', id: ramp.id });
      return events;
    }

    // Walls.
    for (const w of table.walls) hitSegment(ball, w[0], w[1], w[2], w[3], WALL_BOUNCE);

    // Planet bumpers: an active kick away from the planet, plus the event.
    for (const bumper of table.bumpers) {
      if (hitCircle(ball, bumper.x, bumper.y, bumper.r, 0.6)) {
        const dx = ball.x - bumper.x;
        const dy = ball.y - bumper.y;
        const dist = Math.hypot(dx, dy) || 1;
        const kick = 620;
        const along = (ball.vx * dx + ball.vy * dy) / dist;
        if (along < kick) {
          ball.vx += (dx / dist) * (kick - along);
          ball.vy += (dy / dist) * (kick - along);
        }
        bumper.flash = 1;
        bumper.hits += 1;
        events.push({ type: 'bumper', id: bumper.id });
      }
    }

    // Standup targets: a plain bounce, the world lights them.
    for (const target of table.targets) {
      if (hitCircle(ball, target.x, target.y, target.r, WALL_BOUNCE)) {
        events.push({ type: 'target', id: target.id });
      }
    }

    // Slingshots: the face kicks the ball down and out, the sides are walls.
    for (const sling of table.slingshots) {
      const [ax, ay, bx, by] = sling.face;
      const before = { x: ball.x, y: ball.y };
      if (hitSegment(ball, ax, ay, bx, by, 0.4)) {
        // The face's outward normal points down, away from the table centre.
        const ex = bx - ax;
        const ey = by - ay;
        const len = Math.hypot(ex, ey) || 1;
        let nx = ey / len;
        let ny = -ex / len;
        if (ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        ball.vx += nx * sling.kick;
        ball.vy += ny * sling.kick;
        clampSpeed(ball);
        sling.flash = 1;
        events.push({ type: 'sling' });
      }
      for (const side of sling.sides) hitSegment(ball, side[0], side[1], side[2], side[3], WALL_BOUNCE);
      void before;
    }

    // Flippers: moving segments. The ball takes the velocity of the exact
    // point it touches, so a flipper swinging up launches it.
    for (const flipper of flippers) {
      const tipX = flipper.pivot.x + flipper.length * Math.cos(flipper.angle);
      const tipY = flipper.pivot.y + flipper.length * Math.sin(flipper.angle);
      const c = closestOnSegment(ball.x, ball.y, flipper.pivot.x, flipper.pivot.y, tipX, tipY);
      if (c.dist >= BALL_RADIUS || c.dist === 0) continue;
      const nx = (ball.x - c.x) / c.dist;
      const ny = (ball.y - c.y) / c.dist;
      ball.x = c.x + nx * BALL_RADIUS;
      ball.y = c.y + ny * BALL_RADIUS;
      // Velocity of the contact point from the flipper's rotation.
      const rx = c.x - flipper.pivot.x;
      const ry = c.y - flipper.pivot.y;
      const pvx = -flipper.angularVel * ry;
      const pvy = flipper.angularVel * rx;
      const rvx = ball.vx - pvx;
      const rvy = ball.vy - pvy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        ball.vx -= (1 + 0.4) * vn * nx;
        ball.vy -= (1 + 0.4) * vn * ny;
      }
      // A ball balanced exactly on the pivot would never move: the flipper
      // turns but the pivot itself does not. Shove it toward the tip, where
      // the flipper can actually throw it.
      const pr = Math.hypot(c.x - flipper.pivot.x, c.y - flipper.pivot.y);
      if (pr < 22) {
        const tdx = (tipX - flipper.pivot.x) / flipper.length;
        ball.vx += tdx * 320;
        ball.vy -= 120;
      }
      events.push({ type: 'flipper', side: flipper.side });
    }

    // Rollover lanes: passing over one lights its letter.
    for (const lane of table.lanes) {
      if (!lane.lit && Math.hypot(ball.x - lane.x, ball.y - lane.y) < BALL_RADIUS + lane.r) {
        lane.lit = true;
        events.push({ type: 'lane', id: lane.id });
      }
    }

    return events;
  }

  /** A ball riding a ramp arc: advance along the arc, leave at the far end. */
  function stepRamp(ball, dt, events) {
    const ramp = ball.attached;
    const speed = Math.max(ball.rampSpeed * 0.995, 500);
    ball.rampSpeed = speed;
    const step = (speed / ramp.r) * dt * ball.rampDir;
    ball.rampAngle += step / DEG;
    const done =
      ball.rampDir > 0 ? ball.rampAngle >= ramp.to : ball.rampAngle <= ramp.to;
    if (done) {
      const a = ramp.to * DEG;
      const tx = ball.rampDir > 0 ? -Math.sin(a) : Math.sin(a);
      const ty = ball.rampDir > 0 ? Math.cos(a) : -Math.cos(a);
      ball.x = ramp.exit.x;
      ball.y = ramp.exit.y;
      ball.vx = tx * Math.max(speed, 700);
      ball.vy = ty * Math.max(speed, 700);
      ball.attached = null;
      events.push({ type: 'rampExit', id: ramp.id });
      return;
    }
    const a = ball.rampAngle * DEG;
    ball.x = ramp.cx + ramp.r * Math.cos(a);
    ball.y = ramp.cy + ramp.r * Math.sin(a);
    ball.vx = 0;
    ball.vy = 0;
  }

  return { stepBall };
}
