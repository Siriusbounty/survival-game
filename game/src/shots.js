// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest thing worth gathering and hold E; stand by the
// fire at night and swing at any wolf that comes close), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const NIGHT_SECONDS = 11;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest gatherable thing and hold E once in reach. */
function gatherPilot(world) {
  const state = world.state;
  const player = state.player;
  let target = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.hitsLeft <= 0) continue;
    const d = Math.hypot(r.x - player.x, r.y - player.y);
    if (d < bestD) { bestD = d; target = r; }
  }
  if (target === null) return { dx: 0, dy: 0, aimX: player.x, aimY: player.y, swing: false, interact: false, buildFire: false, buildTrap: false, lightTorch: false, eat: false };
  const d = Math.hypot(target.x - player.x, target.y - player.y);
  const inReach = d < 70;
  return {
    dx: inReach ? 0 : (target.x - player.x) / d,
    dy: inReach ? 0 : (target.y - player.y) / d,
    aimX: target.x,
    aimY: target.y,
    swing: false,
    interact: inReach,
    buildFire: false, buildTrap: false, lightTorch: false, eat: false,
  };
}

/** Stand by the fire and swing the hatchet at any wolf that closes in. */
function nightPilot(world) {
  const state = world.state;
  const player = state.player;
  const fire = state.fires[0];
  let wolf = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d < bestD) { bestD = d; wolf = w; }
  }
  let dx = 0;
  let dy = 0;
  if (fire) {
    const d = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (d > 90) {
      dx = (fire.x - player.x) / d;
      dy = (fire.y - player.y) / d;
    }
  }
  return {
    dx, dy,
    aimX: wolf !== null ? wolf.x : player.x + 40,
    aimY: wolf !== null ? wolf.y : player.y,
    swing: wolf !== null && bestD < 95,
    interact: false, buildFire: false, buildTrap: false, lightTorch: false, eat: false,
  };
}

/** A spot near (px, py) with no tree or rock close enough to hide the campfire. */
function clearSpotNear(world, px, py, radius) {
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2;
    const fx = px + Math.cos(a) * radius;
    const fy = py + Math.sin(a) * radius;
    let clear = true;
    for (const r of world.state.resources) {
      if (Math.hypot(r.x - fx, r.y - fy) < 85) { clear = false; break; }
    }
    if (clear) return { x: fx, y: fy };
  }
  return { x: px + radius, y: py };
}

const IDLE = { dx: 0, dy: 0, aimX: 0, aimY: 0, swing: false, interact: false, buildFire: false, buildTrap: false, lightTorch: false, eat: false };

/**
 * Set `world` to the named scene (start, play, night or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    world.setTime(1, 'day', 18);
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, IDLE, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    state.inv.wood = 4;
    state.inv.stone = 3;
    state.inv.berry = 2;
    state.inv.mushroom = 1;
    // Start beside a pine so the first frame already shows gathering.
    let tree = null;
    for (const r of state.resources) if (r.kind === 0) { tree = r; break; }
    if (tree) {
      state.player.x = tree.x + 52;
      state.player.y = tree.y + 24;
    }
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (world.step(STEP, gatherPilot(world), false) & EVENT_WIN) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'night') {
    // A short day of gathering first, so the score and the pack are real.
    for (let i = 0; i < 6 / STEP; i += 1) world.step(STEP, gatherPilot(world), false);
    world.setTime(1, 'night', 14);
    state.inv.wood = 6;
    state.inv.stone = 4;
    state.inv.berry = 3;
    state.inv.meat = 1;
    state.torchTime = 20;
    const px = state.player.x;
    const py = state.player.y;
    const spot = clearSpotNear(world, px, py, 95);
    world.addFire(spot.x, spot.y, 80);
    world.addTrap(spot.x - 120, spot.y + 70);
    world.spawnWolf();
    world.spawnWolf();
    world.spawnWolf();
    for (let i = 0; i < NIGHT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, nightPilot(world), false) & (EVENT_OVER | EVENT_WIN)) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  // end: a short good run on day 2, then the night takes the forager.
  for (let i = 0; i < 6 / STEP; i += 1) world.step(STEP, gatherPilot(world), false);
  world.setTime(2, 'day', 10);
  state.player.health = 2;
  state.player.hunger = 0;
  state.player.warmth = 0;
  world.spawnWolf();
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    if (world.step(STEP, IDLE, false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: state.score };
}
