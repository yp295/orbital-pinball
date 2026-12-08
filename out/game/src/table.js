// The table's static geometry, built once from config: every wall segment the
// ball can bounce off, the planet bumpers, the ramp arcs, the rollover lanes
// and the standup targets. Nothing here moves; physics.js does the moving.

import { ARCH, BUMPERS, GUIDES, LANES, LANE_WIRES, RAMPS, SLINGSHOTS, TARGETS } from './config.js';

/** A wall segment: [x1, y1, x2, y2]. */
function archSegments() {
  const out = [];
  const steps = ARCH.segments;
  let px = ARCH.cx - ARCH.r;
  let py = ARCH.cy;
  for (let i = 1; i <= steps; i += 1) {
    const a = Math.PI + (i / steps) * Math.PI; // 180° -> 360°, over the top
    const x = ARCH.cx + ARCH.r * Math.cos(a);
    const y = ARCH.cy + ARCH.r * Math.sin(a);
    out.push([px, py, x, y]);
    px = x;
    py = y;
  }
  return out;
}

export function buildTable() {
  const walls = [...archSegments(), ...GUIDES, ...LANE_WIRES];
  const bumpers = BUMPERS.map((b) => ({ ...b, flash: 0, hits: 0 }));
  const lanes = LANES.map((l) => ({ ...l, lit: false }));
  const targets = TARGETS.map((t) => ({ ...t, lit: false }));
  const ramps = RAMPS.map((r) => ({ ...r, flash: 0, hits: 0 }));
  const slingshots = SLINGSHOTS.map((s) => ({
    face: s.face,
    sides: s.sides,
    points: s.points,
    kick: s.kick,
    flash: 0,
  }));
  return { walls, bumpers, lanes, targets, ramps, slingshots };
}
