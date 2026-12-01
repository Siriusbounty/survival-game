// Emberwood — every tunable number in one place. Times are seconds, distances
// are world pixels, the view is 1280 x 720 and the world is 2560 x 1800.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1800 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 245,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrainDay: 0.5,
  hungerDrainNight: 0.85,
  warmthDrainNight: 2.6,
  warmthDrainRain: 1.6,
  warmthRegenFire: 7,
  warmthRegenTorch: 2,
  starveDamage: 2.2,
  freezeDamage: 2.6,
  swingCooldown: 0.45,
  swingReach: 78,
  swingArc: 1.9,
  gatherTime: 0.7,
  gatherReach: 78,
};

export const CYCLE = {
  /** One full day: day, dusk, night, dawn. Survive 3 nights to win. */
  daySeconds: 100,
  nightSeconds: 70,
  nightsToWin: 3,
};

export const COST = {
  campfire: { wood: 3, stone: 2 },
  trap: { wood: 2, stone: 1 },
  torch: { wood: 2 },
};

export const FIRE = {
  lightRadius: 270,
  rainRadius: 215,
  fuelSeconds: 120,
  refuelSeconds: 30,
  wolfKeepOut: 46,
};

export const TORCH = { lightRadius: 155, burnSeconds: 45, wolfKeepOut: 95 };

export const WOLF = {
  radius: 15,
  speed: 168,
  speedNight3: 196,
  hp: 3,
  damage: 12,
  attackCooldown: 1.25,
  lungeSpeed: 330,
  spawnDistance: 620,
};

export const SCORE = {
  perDay: 1000,
  perGather: 10,
  perWolf: 50,
  perCook: 25,
  perBuild: 30,
};

export const FOOD = {
  berryHunger: 18,
  berryHealth: 4,
  mushroomHunger: 12,
  mushroomHealth: -6,
  roastHunger: 45,
  roastHealth: 10,
};

export const BEST_KEY = 'emberwood-best-score';
