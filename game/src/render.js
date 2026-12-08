// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with deep space. The table is the left half, a neon space scene with
// planet bumpers and glowing ramps; the right half is the side panel with the
// score, the lamps and the rules. Nothing here changes the game.

import { ARCH, BALL_SPAWN, FIELD, FONT, MONO, PALETTE, PLUNGER, SKILL_ZONE, TABLE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { x: 660, y: 20, w: 600, h: 680 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const trails = new Map();

  // The starfield and nebulae, painted once to an offscreen canvas.
  const space = document.createElement('canvas');
  space.width = FIELD.width;
  space.height = FIELD.height;
  (function paintSpace() {
    const c = space.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.space1);
    g.addColorStop(1, PALETTE.space0);
    c.fillStyle = g;
    c.fillRect(0, 0, FIELD.width, FIELD.height);
    const rng = createRandom(20261208);
    for (let i = 0; i < 3; i += 1) {
      const nx = 200 + rng() * 900;
      const ny = 100 + rng() * 500;
      const nr = 120 + rng() * 180;
      const ng = c.createRadialGradient(nx, ny, 0, nx, ny, nr);
      const hue = ['45,212,255', '255,93,162', '120,90,255'][i];
      ng.addColorStop(0, `rgba(${hue},0.10)`);
      ng.addColorStop(1, `rgba(${hue},0)`);
      c.fillStyle = ng;
      c.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
    for (let i = 0; i < 170; i += 1) {
      const x = rng() * FIELD.width;
      const y = rng() * FIELD.height;
      const r = 0.5 + rng() * 1.4;
      c.fillStyle = `rgba(255,255,255,${0.25 + rng() * 0.6})`;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, mono) {
    const key = `${size}:${mono ? 'm' : 's'}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${mono ? MONO : FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }
  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawTableShape() {
    ctx.beginPath();
    ctx.moveTo(ARCH.cx - ARCH.r, ARCH.cy);
    for (let i = 1; i <= ARCH.segments; i += 1) {
      const a = Math.PI + (i / ARCH.segments) * Math.PI;
      ctx.lineTo(ARCH.cx + ARCH.r * Math.cos(a), ARCH.cy + ARCH.r * Math.sin(a));
    }
    ctx.lineTo(TABLE.right, TABLE.drainY - 2);
    ctx.lineTo(TABLE.left, TABLE.drainY - 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#16224a');
    g.addColorStop(1, PALETTE.table);
    ctx.fillStyle = g;
    ctx.fill();
    glow(PALETTE.tableEdge, 14);
    ctx.strokeStyle = PALETTE.tableEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    noGlow();
  }

  function drawArchText() {
    ctx.save();
    glow(PALETTE.cyan, 12);
    text('O R B I T A L', 330, 92, 40, PALETTE.cyan, 'center');
    noGlow();
    text('PINBALL AMONG THE PLANETS', 330, 116, 14, PALETTE.muted, 'center');
    ctx.restore();
  }

  function drawRamps(state, dt) {
    for (const ramp of state.table.ramps) {
      ramp.flash = Math.max(0, ramp.flash - dt * 2.5);
      const a0 = ramp.from * (Math.PI / 180);
      const a1 = ramp.to * (Math.PI / 180);
      ctx.beginPath();
      ctx.arc(ramp.cx, ramp.cy, ramp.r, a0, a1, ramp.to < ramp.from);
      ctx.strokeStyle = ramp.flash > 0 ? 'rgba(255,197,61,0.35)' : 'rgba(45,212,255,0.14)';
      ctx.lineWidth = 30;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ramp.cx, ramp.cy, ramp.r - 15, a0, a1, ramp.to < ramp.from);
      ctx.strokeStyle = ramp.flash > 0 ? PALETTE.gold : 'rgba(45,212,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ramp.cx, ramp.cy, ramp.r + 15, a0, a1, ramp.to < ramp.from);
      ctx.strokeStyle = ramp.flash > 0 ? PALETTE.gold : 'rgba(45,212,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Direction chevrons along the arc.
      const dir = ramp.to > ramp.from ? 1 : -1;
      for (let k = 1; k <= 3; k += 1) {
        const t = ramp.from + dir * ((ramp.to - ramp.from) * k) / 4;
        const a = t * (Math.PI / 180);
        const x = ramp.cx + ramp.r * Math.cos(a);
        const y = ramp.cy + ramp.r * Math.sin(a);
        const tx = dir > 0 ? -Math.sin(a) : Math.sin(a);
        const ty = dir > 0 ? Math.cos(a) : -Math.cos(a);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(ty, tx));
        ctx.fillStyle = ramp.flash > 0 ? PALETTE.gold : 'rgba(45,212,255,0.8)';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-6, -6);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawBumpers(state, dt) {
    for (const bumper of state.table.bumpers) {
      bumper.flash = Math.max(0, bumper.flash - dt * 3);
      const lit = state.multiball && state.jackpotLit && bumper.id === 'jupiter';
      // Gravity-well rings.
      ctx.strokeStyle = 'rgba(143,163,200,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r + 26, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(143,163,200,0.12)';
      ctx.stroke();
      if (bumper.flash > 0) {
        glow(lit ? PALETTE.gold : bumper.colour, 26);
      } else if (lit) {
        glow(PALETTE.gold, 18);
      }
      const g = ctx.createRadialGradient(
        bumper.x - 8, bumper.y - 9, 2, bumper.x, bumper.y, bumper.r + 2,
      );
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, lit ? PALETTE.gold : bumper.colour);
      g.addColorStop(1, '#1a1030');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
      ctx.fill();
      noGlow();
      if (bumper.ring) {
        ctx.save();
        ctx.translate(bumper.x, bumper.y);
        ctx.rotate(-0.35);
        ctx.strokeStyle = 'rgba(255,197,61,0.85)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, bumper.r + 12, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (lit) {
        text('★ JACKPOT', bumper.x + bumper.r + 10, bumper.y + 5, 13, PALETTE.gold, 'left');
      }
    }
  }

  function drawLanes(state) {
    for (const lane of state.table.lanes) {
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
      if (lane.lit) {
        glow(PALETTE.gold, 16);
        ctx.fillStyle = PALETTE.gold;
        ctx.fill();
        noGlow();
        text(lane.id, lane.x, lane.y + 7, 20, '#241a05', 'center');
      } else {
        ctx.fillStyle = 'rgba(16,26,51,0.9)';
        ctx.fill();
        ctx.strokeStyle = PALETTE.goldDim;
        ctx.lineWidth = 2;
        ctx.stroke();
        text(lane.id, lane.x, lane.y + 7, 20, PALETTE.muted, 'center');
      }
    }
  }

  function drawTargets(state) {
    for (const target of state.table.targets) {
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
      if (target.lit) {
        glow(PALETTE.green, 14);
        ctx.fillStyle = PALETTE.green;
        ctx.fill();
        noGlow();
      } else {
        ctx.fillStyle = '#3a1520';
        ctx.fill();
        ctx.strokeStyle = PALETTE.red;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function drawSlingshots(state, dt) {
    for (const sling of state.table.slingshots) {
      sling.flash = Math.max(0, sling.flash - dt * 3);
      const [ax, ay, bx, by] = sling.face;
      const cx = sling.sides[0][2];
      const cy = sling.sides[0][3];
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fillStyle = '#182544';
      ctx.fill();
      ctx.strokeStyle = sling.flash > 0 ? PALETTE.cyan : PALETTE.panelEdge;
      ctx.lineWidth = 2;
      if (sling.flash > 0) glow(PALETTE.cyan, 12);
      ctx.stroke();
      noGlow();
    }
  }

  function drawFlippers(state) {
    for (const flipper of state.flippers) {
      const tipX = flipper.pivot.x + flipper.length * Math.cos(flipper.angle);
      const tipY = flipper.pivot.y + flipper.length * Math.sin(flipper.angle);
      ctx.strokeStyle = PALETTE.flipper;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      glow(PALETTE.gold, 8);
      ctx.beginPath();
      ctx.moveTo(flipper.pivot.x, flipper.pivot.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      noGlow();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(flipper.pivot.x, flipper.pivot.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlunger(state) {
    // Spring zigzag in the lane.
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const px = BALL_SPAWN.x;
    for (let i = 0; i < 5; i += 1) {
      const y = 690 - i * 7;
      const x = px + (i % 2 === 0 ? -8 : 8);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Power meter beside the lane, gold zone marked for the skill shot.
    const mx = 626;
    const my = 560;
    const mh = 120;
    ctx.fillStyle = '#0a1226';
    ctx.fillRect(mx, my, 12, mh);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(mx, my, 12, mh);
    const [lo, hi] = SKILL_ZONE;
    ctx.fillStyle = 'rgba(255,197,61,0.35)';
    ctx.fillRect(mx, my + mh * (1 - hi / 100), 12, mh * ((hi - lo) / 100));
    if (state.phase === 'serving') {
      const fill = state.plungePower * mh;
      ctx.fillStyle = state.plungePower * 100 >= lo && state.plungePower * 100 <= hi ? PALETTE.gold : PALETTE.cyan;
      ctx.fillRect(mx, my + mh - fill, 12, fill);
      text('SKILL', mx + 6, my - 8, 11, PALETTE.gold, 'center');
    }
    text('POWER', mx + 6, my + mh + 16, 10, PALETTE.muted, 'center');
  }

  function drawBalls(state) {
    const seen = new Set();
    state.balls.forEach((ball, index) => {
      seen.add(index);
      if (!trails.has(index)) trails.set(index, []);
      const trail = trails.get(index);
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 9) trail.shift();
      for (let i = 0; i < trail.length - 1; i += 1) {
        const p = trail[i];
        ctx.fillStyle = `rgba(255,197,61,${0.05 + (i / trail.length) * 0.22})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ball.r * (0.4 + (i / trail.length) * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      if (ball.attached !== null) {
        glow(PALETTE.cyan, 18);
      }
      const g = ctx.createRadialGradient(
        ball.x - 4, ball.y - 5, 1, ball.x, ball.y, ball.r + 2,
      );
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, PALETTE.ball);
      g.addColorStop(1, '#c77f2e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      noGlow();
    });
    for (const key of [...trails.keys()]) {
      if (!seen.has(key)) trails.delete(key);
    }
  }

  function lamp(x, y, r, lit, colour, label) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (lit) {
      glow(colour, 14);
      ctx.fillStyle = colour;
      ctx.fill();
      noGlow();
      text(label, x, y + 7, 18, '#241a05', 'center');
    } else {
      ctx.fillStyle = '#131f3d';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(label, x, y + 7, 18, PALETTE.muted, 'center');
    }
  }

  function drawPanel(state, best, muted) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();

    let y = PANEL.y + 46;
    text('O R B I T A L', PANEL.x + 30, y, 30, PALETTE.cyan, 'left');
    text('PINBALL', PANEL.x + PANEL.w - 30, y, 16, PALETTE.muted, 'right');
    y += 34;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(PANEL.x + 30, y);
    ctx.lineTo(PANEL.x + PANEL.w - 30, y);
    ctx.stroke();

    y += 58;
    text('SCORE', PANEL.x + 30, y, 15, PALETTE.muted, 'left');
    text(state.score.toLocaleString('en-US'), PANEL.x + PANEL.w - 30, y + 8, 56, PALETTE.text, 'right', true);
    y += 46;
    text(`BEST  ${best.toLocaleString('en-US')}`, PANEL.x + PANEL.w - 30, y, 16, PALETTE.muted, 'right', true);

    y += 52;
    text('BALLS', PANEL.x + 30, y, 15, PALETTE.muted, 'left');
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(PANEL.x + 120 + i * 34, y - 6, 11, 0, Math.PI * 2);
      ctx.fillStyle = i < state.ballsLeft ? PALETTE.gold : '#1a2547';
      ctx.fill();
      if (i < state.ballsLeft) {
        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    if (state.extraBalls > 0) text('+1 EXTRA', PANEL.x + 240, y, 14, PALETTE.green, 'left');
    text(`MULTIPLIER  x${state.multiplier}`, PANEL.x + PANEL.w - 30, y, 18, state.multiplier > 1 ? PALETTE.gold : PALETTE.text, 'right');

    y += 56;
    // Mode line: what is happening right now.
    let mode = '—';
    let modeColour = PALETTE.muted;
    if (state.tilt > 0) {
      mode = 'TILT — flippers dead';
      modeColour = PALETTE.red;
    } else if (state.multiball) {
      mode = 'METEOR SHOWER — multiball!';
      modeColour = PALETTE.gold;
    } else if (state.ballSave > 0 && state.phase === 'live') {
      mode = `BALL SAVE  ${Math.ceil(state.ballSave)}s`;
      modeColour = PALETTE.cyan;
    } else if (state.skillArmed) {
      mode = 'SKILL SHOT ARMED';
      modeColour = PALETTE.gold;
    } else if (state.combo > 1) {
      mode = `COMBO x${state.combo} — keep hitting ramps`;
      modeColour = PALETTE.magenta;
    } else if (state.phase === 'serving') {
      mode = 'HOLD SPACE — charge the launch';
      modeColour = PALETTE.text;
    }
    text('MODE', PANEL.x + 30, y, 15, PALETTE.muted, 'left');
    text(mode, PANEL.x + 110, y, 18, modeColour, 'left');

    y += 62;
    text('LIGHT O-R-B FOR METEOR SHOWER', PANEL.x + 30, y, 14, PALETTE.muted, 'left');
    y += 42;
    state.table.lanes.forEach((lane, i) => {
      lamp(PANEL.x + 52 + i * 64, y, 22, lane.lit, PALETTE.gold, lane.id);
    });
    text('JACKPOT', PANEL.x + 300, y - 8, 13, PALETTE.muted, 'left');
    lamp(PANEL.x + 330, y + 22, 18, state.jackpotLit, PALETTE.gold, '★');
    text(state.jackpotLit ? '10,000 ready' : 'light O-R-B first', PANEL.x + 360, y + 28, 13, PALETTE.muted, 'left');

    y += 62;
    text('TARGETS — all three raise the multiplier', PANEL.x + 30, y, 14, PALETTE.muted, 'left');
    y += 36;
    state.table.targets.forEach((target, i) => {
      ctx.beginPath();
      ctx.arc(PANEL.x + 52 + i * 44, y, 12, 0, Math.PI * 2);
      ctx.fillStyle = target.lit ? PALETTE.green : '#3a1520';
      ctx.fill();
      if (target.lit) {
        glow(PALETTE.green, 10);
        ctx.fill();
        noGlow();
      } else {
        ctx.strokeStyle = PALETTE.red;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
    text(`RAMPS ${state.stats.ramps}  ·  BUMPERS ${state.stats.bumpers}`, PANEL.x + 220, y + 5, 14, PALETTE.muted, 'left');

    y += 58;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(PANEL.x + 30, y);
    ctx.lineTo(PANEL.x + PANEL.w - 30, y);
    ctx.stroke();
    y += 30;
    text('HOW TO SCORE', PANEL.x + 30, y, 14, PALETTE.muted, 'left');
    y += 26;
    const rules = [
      'Ramps 500 — hit them in a row for COMBO x2, x3…',
      'Planets 100 — their gravity bends the ball',
      'O-R-B lanes 250 each — all three start METEOR SHOWER',
      'Gold launch (72–88% power) — SKILL SHOT 5,000',
      'Extra ball at 100,000 · Ball save 10s on every serve',
    ];
    for (const line of rules) {
      text('·  ' + line, PANEL.x + 30, y, 15, PALETTE.text, 'left');
      y += 26;
    }
    y += 12;
    text('Z / ←  left flipper      / / →  right flipper', PANEL.x + 30, y, 14, PALETTE.muted, 'left');
    y += 24;
    text('SPACE  launch      ↑  nudge (3x = TILT)      P  pause      M  sound', PANEL.x + 30, y, 14, PALETTE.muted, 'left');
    if (muted) text('SOUND OFF', PANEL.x + PANEL.w - 30, y, 14, PALETTE.red, 'right');
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const remain = state.bannerUntil - state.elapsed;
    const alpha = Math.min(1, remain / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = 460;
    const h = 92;
    const x = 330 - w / 2;
    const y = 300;
    ctx.fillStyle = 'rgba(6,12,30,0.88)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    glow(PALETTE.gold, 16);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    noGlow();
    text(state.banner.text, 330, y + 44, 34, PALETTE.gold, 'center');
    text(state.banner.sub, 330, y + 72, 15, PALETTE.text, 'center');
    ctx.restore();
  }

  function drawCentrePanel(title, lines, prompt) {
    const w = 440;
    const h = 150 + lines.length * 30;
    const x = 330 - w / 2;
    const y = 330 - h / 2;
    ctx.fillStyle = 'rgba(6,12,30,0.92)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.tableEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(title, 330, y + 56, 40, PALETTE.text, 'center');
    lines.forEach((line, i) => {
      text(line, 330, y + 96 + i * 30, 18, PALETTE.muted, 'center');
    });
    text(prompt, 330, y + h - 24, 18, PALETTE.gold, 'center');
  }

  /** Paint one frame. `dt` is the frame time, used to decay flashes. */
  function draw(state, screen, best, dt, muted) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.space0;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    ctx.drawImage(space, 0, 0);
    drawTableShape();
    drawArchText();
    drawRamps(state, dt);
    drawLanes(state);
    drawTargets(state);
    drawSlingshots(state, dt);
    drawBumpers(state, dt);
    drawFlippers(state);
    drawPlunger(state);
    drawBalls(state);
    drawPanel(state, best, muted);
    drawBanner(state);

    if (screen === SCREEN_TITLE) {
      // A start bar across the bottom of the table; the table stays visible.
      ctx.fillStyle = 'rgba(6,12,30,0.85)';
      roundRect(ctx, 90, 596, 480, 64, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
      text('PRESS SPACE OR CLICK TO START', 330, 624, 20, PALETTE.gold, 'center');
      text(`BEST  ${best.toLocaleString('en-US')}   ·   3 BALLS   ·   LIGHT O-R-B FOR MULTIBALL`, 330, 648, 13, PALETTE.muted, 'center');
    } else if (screen === SCREEN_PAUSED) {
      drawCentrePanel('PAUSED', ['The ball waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawCentrePanel('GAME OVER', [
        `SCORE  ${state.score.toLocaleString('en-US')}`,
        `BEST  ${best.toLocaleString('en-US')}`,
        `Ramps ${state.stats.ramps}  ·  Bumpers ${state.stats.bumpers}  ·  Best combo x${state.stats.maxCombo}`,
      ], 'Press SPACE to play again');
    } else if (state.phase === 'bonus') {
      drawCentrePanel('BONUS', [
        `Lanes, targets and ramps x${state.multiplier}`,
        `+${state.bonus.toLocaleString('en-US')} points`,
      ], '');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
