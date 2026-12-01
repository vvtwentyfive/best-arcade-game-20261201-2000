// Every tuning number and colour for Neon Reef Rescue in one place. The reef is a fixed
// 1280x720 logical field; the renderer scales it to the window, so no rule depends on the
// screen size. All art is vector shapes drawn in code: no image, font or sound files.

export const FIELD = { width: 1280, height: 720, floorY: 676 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The lantern sub the player pilots. */
export const SUB = {
  radius: 26,
  speed: 430,
  scoopRadius: 54,
  invulnerable: 1.6,
};

/** Hull points: one mine hit or shark bite costs one. */
export const HULL = 3;

/** A drifting glow fish. Its rescue pays more the nearer it swims to danger. */
export const FISH = {
  radius: 15,
  basePoints: 10,
  driftSpeed: 46,
  bobAmplitude: 14,
  bobRate: 2.1,
  interval: 1.1,
  intervalJitter: 0.7,
  maxAlive: 7,
};

/** A spiked red mine, slowly drifting and blinking. */
export const MINE = {
  radius: 20,
  driftSpeed: 22,
  baseCount: 3,
  perWave: 1,
  maxCount: 10,
};

/** A shark patrolling the reef in a readable sine lane. */
export const SHARK = {
  length: 118,
  height: 40,
  baseSpeed: 150,
  speedPerWave: 26,
  maxSpeed: 380,
  firstWave: 1,
  extraEveryWaves: 3,
  maxCount: 3,
  laneAmplitude: 46,
  laneRate: 0.9,
};

/** Risk scoring: a fish's multiplier grows as its distance to the nearest threat shrinks. */
export const RISK = {
  farDistance: 340,
  nearDistance: 70,
  maxMultiplier: 5,
};

/** Waves: rescue this many fish to clear a wave; each wave is denser and faster. */
export const WAVE = {
  fishToClear: 6,
  fishPerWave: 2,
  bannerSeconds: 1.6,
};

/** How many drifting things can exist at once; pools are allocated once, at boot. */
export const POOL = { fish: 24, mines: 16, sharks: 4, particles: 160, bubbles: 36 };

export const PALETTE = {
  backdrop: '#02141f',
  deepTop: '#06314a',
  deepBottom: '#02141f',
  floor: '#0a2e3d',
  coral: '#0e4d5c',
  subHull: '#ffd23f',
  subDome: '#b8f3ff',
  subTrim: '#ff7a1a',
  lantern: '#fff3b0',
  fish: '#37f4e4',
  fishHot: '#ff4fd8',
  mine: '#ff3355',
  mineCore: '#7a0c22',
  shark: '#9fb7c9',
  sharkBelly: '#e8f4fb',
  sharkFin: '#5f7d94',
  panel: '#04263a',
  panelEdge: '#37f4e4',
  text: '#eefcff',
  muted: '#8fd8e8',
  warn: '#ff3355',
  good: '#7dff6a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-reef-rescue.best';

/** Fixed default seed: the same reef every visit unless ?seed=N says otherwise. */
export const DEFAULT_SEED = 20261201;
