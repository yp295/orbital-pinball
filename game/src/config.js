// ORBITAL — a neon pinball table among the planets.
// Every tuning number, colour and piece of table geometry lives here, so the
// rest of the game reads like rules instead of magic numbers. The playfield is
// a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size. The table itself is the left half
// (x 40..620); the right half is a side panel with the score, lamps and rules.

export const FIELD = { width: 1280, height: 720 };

// ---- physics ----
export const GRAVITY = 1500; // px/s^2 pulling the ball down
export const BALL_RADIUS = 13;
export const MAX_SPEED = 2400; // px/s, hard cap so the ball never tunnels
export const SUBSTEPS = 4; // physics substeps per 1/60 s frame
export const STEP = 1 / 60;
export const WALL_BOUNCE = 0.35; // restitution off plain walls
export const BALL_SPAWN = { x: 589, y: 655 }; // the plunger lane

// ---- table outline ----
// The top is a semicircular arch; below it straight walls down to the drain.
export const ARCH = { cx: 330, cy: 300, r: 280, segments: 16 };
export const TABLE = { left: 50, right: 610, top: 20, drainY: 712 };
export const PLUNGER = { laneLeft: 568, laneRight: 610, wallTop: 300, restY: 655 };

// ---- flippers ----
export const FLIPPER = {
  length: 95,
  restAngle: 32, // degrees below horizontal at rest
  activeAngle: -28, // degrees above horizontal when flipped
  swingTime: 0.06, // seconds rest -> active
  leftPivot: { x: 215, y: 648 },
  rightPivot: { x: 445, y: 648 },
};

// ---- bumpers: planets with gravity wells ----
// Each planet pulls the ball a little while it is close, bending its path.
export const BUMPERS = [
  { id: 'mars', x: 215, y: 300, r: 26, points: 100, pull: 260, pullRange: 115, colour: '#ff7a45', ring: false },
  { id: 'jupiter', x: 330, y: 238, r: 26, points: 100, pull: 260, pullRange: 115, colour: '#ffc53d', ring: true },
  { id: 'neptune', x: 445, y: 300, r: 26, points: 100, pull: 260, pullRange: 115, colour: '#40a9ff', ring: false },
];

// ---- rollover lanes: light O-R-B to start METEOR SHOWER ----
export const LANES = [
  { id: 'O', x: 200, y: 175, r: 20, points: 250 },
  { id: 'R', x: 330, y: 175, r: 20, points: 250 },
  { id: 'B', x: 460, y: 175, r: 20, points: 250 },
];
// Thin guide wires that form the three lanes under the arch.
export const LANE_WIRES = [
  [172, 120, 172, 212], [228, 120, 228, 212],
  [302, 120, 302, 212], [358, 120, 358, 212],
  [432, 120, 432, 212], [488, 120, 488, 212],
];

// ---- ramps: guided arcs over the top of the table ----
// Two concentric arcs: METEOR rides the outer circle, COMET the inner one.
// A flipped ball travels almost straight up above its flipper, so each ramp
// catches the ball where that vertical path crosses its circle: the left
// flipper's shots cross the outer circle around 245-255 degrees, the right
// flipper's shots cross the inner circle around 290-300 degrees. The ball
// attaches while it is moving up fast inside the ramp's entry angle range,
// rides the arc over the top, and leaves at the far end. Angles are screen
// angles (0 = right, 90 = down, 270 = up), entry ranges in 0..360.
export const RAMPS = [
  {
    id: 'meteor',
    label: 'METEOR RAMP',
    cx: 330, cy: 350, r: 190,
    from: 170, to: 350, // degrees, travelled increasing, over the top
    entry: [225, 265],
    points: 500,
    mouth: { x: 143, y: 383 },
    exit: { x: 517, y: 317 },
  },
  {
    id: 'comet',
    label: 'COMET RAMP',
    cx: 330, cy: 350, r: 150,
    from: 10, to: -170, // degrees, travelled decreasing, over the top
    entry: [275, 315],
    points: 500,
    mouth: { x: 478, y: 376 },
    exit: { x: 182, y: 324 },
  },
];

// ---- standup targets on the left wall ----
export const TARGETS = [
  { id: 0, x: 66, y: 370, r: 13, points: 250 },
  { id: 1, x: 66, y: 415, r: 13, points: 250 },
  { id: 2, x: 66, y: 460, r: 13, points: 250 },
];

// ---- slingshots above the flippers ----
export const SLINGSHOTS = [
  // [ax, ay, bx, by, cx, cy]: A-B is the kicking face, the rest plain walls.
  { face: [128, 495, 200, 512], sides: [[200, 512, 148, 578], [148, 578, 128, 495]], points: 50, kick: 520 },
  { face: [532, 495, 460, 512], sides: [[460, 512, 512, 578], [512, 578, 532, 495]], points: 50, kick: 520 },
];

// ---- outlane / inlane guides ----
export const GUIDES = [
  [118, 470, 118, 632], // left outlane divider
  [505, 470, 505, 632], // right outlane divider
  [150, 600, 205, 642], // left inlane guide onto the flipper
  [510, 600, 455, 642], // right inlane guide onto the flipper
  [50, 660, 50, 712], // left drain side
  [610, 660, 610, 712], // right drain side
  [50, 300, 50, 660], // left wall
  [610, 300, 610, 660], // right wall (plunger lane outer wall)
  [568, 300, 568, 640], // plunger lane inner wall
];

// ---- scoring ----
export const SCORE = {
  bumper: 100,
  slingshot: 50,
  lane: 250,
  target: 250,
  ramp: 500,
  skillShot: 5000,
  jackpot: 10000,
  orbComplete: 2500,
  targetsComplete: 1500,
  extraBallAt: 100000,
};
export const MAX_MULTIPLIER = 5;
export const BALLS_PER_GAME = 3;
export const BALL_SAVE_SECONDS = 10;
export const COMBO_WINDOW = 4; // seconds between ramp shots to keep a combo
export const SKILL_ZONE = [72, 88]; // launch-power percent that arms the skill shot
export const PLUNGE_MIN_SPEED = 650;
export const PLUNGE_MAX_SPEED = 1600;

// ---- palette ----
export const PALETTE = {
  space0: '#04081a',
  space1: '#0a1230',
  table: '#101a33',
  tableEdge: '#2dd4ff',
  tableEdgeDim: '#1b3a5c',
  gold: '#ffc53d',
  goldDim: '#8a6d1f',
  cyan: '#2dd4ff',
  magenta: '#ff5da2',
  green: '#52d273',
  red: '#ff5d5d',
  text: '#eef4ff',
  muted: '#8fa3c8',
  panel: '#0c1428',
  panelEdge: '#22345e',
  ball: '#fff7d6',
  flipper: '#ffc53d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'orbital-pinball.best';
