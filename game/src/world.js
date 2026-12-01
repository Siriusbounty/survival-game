// Emberwood's rules and state, with no drawing and no browser in it: the forager,
// the forest's resources, the day-night cycle, the campfire, the traps, the wolves
// and the hunger, warmth and health meters. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { COST, CYCLE, FIRE, FOOD, PLAYER, SCORE, TORCH, WOLF, WORLD } from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;
export const KIND_MUSHROOM = 3;

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DOWN = 4;
export const EVENT_BUILD = 8;
export const EVENT_COOK = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;
export const EVENT_EAT = 128;

const YIELD = {
  [KIND_TREE]: { item: 'wood', amount: 2, hits: 3, regrow: 55, radius: 16 },
  [KIND_ROCK]: { item: 'stone', amount: 2, hits: 2, regrow: 45, radius: 20 },
  [KIND_BUSH]: { item: 'berry', amount: 2, hits: 2, regrow: 35, radius: 14 },
  [KIND_MUSHROOM]: { item: 'mushroom', amount: 1, hits: 1, regrow: 30, radius: 10 },
};
const NAMES = { wood: 'Wood', stone: 'Stone', berry: 'Berries', mushroom: 'Mushroom', meat: 'Raw meat', roast: 'Roast' };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2, angle: -Math.PI / 2,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
    swingTimer: 0, swingAngle: 0, invulnerable: 0, moving: false, inPond: false,
  };
  const inv = { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, roast: 0 };
  const state = {
    player, inv,
    day: 1, cycleT: 0, phase: 'day', light: 1,
    rain: 0, rainTimer: 0, nextRainIn: 34,
    score: 0, gathers: 0, wolvesDown: 0, cooks: 0, builds: 0,
    resources: [], fires: [], traps: [], wolves: [], pickups: [], particles: [],
    toasts: [], gatherTarget: null, gatherProgress: 0, torchTime: 0,
    wolvesSpawnedTonight: 0, nightSpawnTimer: 0, elapsed: 0, won: false, over: false,
  };

  /** The pond: a shallow pool the forager wades through, slowly. */
  const pond = { x: 1950, y: 1330, rx: 270, ry: 150 };
  state.pond = pond;

  function inPond(x, y) {
    const dx = (x - pond.x) / pond.rx;
    const dy = (y - pond.y) / pond.ry;
    return dx * dx + dy * dy < 1;
  }

  function scatter(count, minGap, radius) {
    const points = [];
    let guard = 0;
    while (points.length < count && guard < count * 60) {
      guard += 1;
      const x = 90 + random() * (WORLD.width - 180);
      const y = 90 + random() * (WORLD.height - 180);
      if (inPond(x, y)) continue;
      let ok = true;
      for (const p of points) if (dist(x, y, p.x, p.y) < minGap) { ok = false; break; }
      if (ok) points.push({ x, y, radius, variant: Math.floor(random() * 3) });
    }
    return points;
  }

  function growForest() {
    state.resources = [];
    for (const p of scatter(64, 130, 16)) state.resources.push({ kind: KIND_TREE, ...p, hitsLeft: 3, maxHits: 3, regrow: 0 });
    for (const p of scatter(20, 170, 20)) state.resources.push({ kind: KIND_ROCK, ...p, hitsLeft: 2, maxHits: 2, regrow: 0 });
    for (const p of scatter(15, 170, 14)) state.resources.push({ kind: KIND_BUSH, ...p, hitsLeft: 2, maxHits: 2, regrow: 0 });
    for (const p of scatter(13, 190, 10)) state.resources.push({ kind: KIND_MUSHROOM, ...p, hitsLeft: 1, maxHits: 1, regrow: 0 });
  }

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2 + 260;
    player.angle = -Math.PI / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.warmth = PLAYER.maxWarmth;
    player.swingTimer = 0;
    player.invulnerable = 0;
    player.moving = false;
    for (const key of Object.keys(inv)) inv[key] = 0;
    state.day = 1;
    state.cycleT = 0;
    state.phase = 'day';
    state.light = 1;
    state.rain = 0;
    state.rainTimer = 0;
    state.nextRainIn = 34;
    state.score = 0;
    state.gathers = 0;
    state.wolvesDown = 0;
    state.cooks = 0;
    state.builds = 0;
    state.fires = [];
    state.traps = [];
    state.wolves = [];
    state.pickups = [];
    state.particles = [];
    state.toasts = [];
    state.gatherTarget = null;
    state.gatherProgress = 0;
    state.torchTime = 0;
    state.wolvesSpawnedTonight = 0;
    state.nightSpawnTimer = 0;
    state.elapsed = 0;
    state.won = false;
    state.over = false;
    growForest();
  }

  function toast(text) {
    state.toasts.push({ text, ttl: 3.2 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length > 320) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + random() * 0.4, maxLife: 0.9, size: 2 + random() * 3, color });
    }
  }

  /** Daylight 1 at noon, 0.12 at deep night; dawn and dusk blend between. */
  function updateLight() {
    const t = state.cycleT;
    const dayLen = CYCLE.daySeconds;
    const nightLen = CYCLE.nightSeconds;
    if (state.phase === 'day') {
      state.light = t < dayLen - 14 ? 1 : 1 - (0.85 * (t - (dayLen - 14))) / 14;
    } else {
      state.light = t < nightLen - 12 ? 0.13 : 0.13 + (0.87 * (t - (nightLen - 12))) / 12;
    }
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const fire of state.fires) {
      const d = dist(x, y, fire.x, fire.y);
      if (d < bestD) { bestD = d; best = fire; }
    }
    return best === null ? null : { fire: best, d: bestD };
  }

  function fireRadius() {
    return state.rain > 0 ? FIRE.rainRadius : FIRE.lightRadius;
  }

  function nearestGatherable() {
    let best = null;
    let bestD = Infinity;
    for (const r of state.resources) {
      if (r.hitsLeft <= 0) continue;
      const d = dist(player.x, player.y, r.x, r.y);
      if (d < PLAYER.gatherReach && d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function gatherTick(dt, held) {
    const target = nearestGatherable();
    state.gatherTarget = target;
    if (!held || target === null) {
      state.gatherProgress = 0;
      return 0;
    }
    state.gatherProgress += dt / PLAYER.gatherTime;
    if (state.gatherProgress < 1) return 0;
    state.gatherProgress = 0;
    const spec = YIELD[target.kind];
    inv[spec.item] += spec.amount;
    target.hitsLeft -= 1;
    if (target.hitsLeft <= 0) target.regrow = spec.regrow;
    state.gathers += 1;
    state.score += SCORE.perGather;
    burst(target.x, target.y - 10, target.kind === KIND_TREE ? '#8a6b3f' : target.kind === KIND_ROCK ? '#9aa0a8' : '#c94f6d', 10, 90);
    toast(`+${spec.amount} ${NAMES[spec.item]}`);
    return EVENT_GATHER;
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([item, n]) => inv[item] >= n);
  }

  function pay(cost) {
    for (const [item, n] of Object.entries(cost)) inv[item] -= n;
  }

  function buildCampfire() {
    if (!canAfford(COST.campfire)) { toast('Campfire needs 3 Wood + 2 Stone'); return 0; }
    pay(COST.campfire);
    const x = player.x + Math.cos(player.angle) * 44;
    const y = player.y + Math.sin(player.angle) * 44;
    state.fires.push({ x, y, fuel: FIRE.fuelSeconds });
    state.builds += 1;
    state.score += SCORE.perBuild;
    toast('Campfire built — its light holds the wolves back');
    return EVENT_BUILD;
  }

  function buildTrap() {
    if (!canAfford(COST.trap)) { toast('Spike trap needs 2 Wood + 1 Stone'); return 0; }
    pay(COST.trap);
    state.traps.push({ x: player.x + Math.cos(player.angle) * 40, y: player.y + Math.sin(player.angle) * 40, armed: true });
    state.builds += 1;
    state.score += SCORE.perBuild;
    toast('Spike trap set');
    return EVENT_BUILD;
  }

  function lightTorch() {
    if (state.torchTime > 0) { toast('Torch is already lit'); return 0; }
    if (!canAfford(COST.torch)) { toast('Torch needs 2 Wood'); return 0; }
    pay(COST.torch);
    state.torchTime = TORCH.burnSeconds;
    toast('Torch lit — wolves keep their distance');
    return EVENT_BUILD;
  }

  /** E beside a fire cooks raw meat first, else feeds the fire with wood. */
  function useFire() {
    const near = nearestFire(player.x, player.y);
    if (near === null || near.d > 100) return 0;
    if (inv.meat > 0) {
      inv.meat -= 1;
      inv.roast += 1;
      state.cooks += 1;
      state.score += SCORE.perCook;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 6);
      toast('Roast cooked over the fire (+45 hunger when eaten)');
      return EVENT_COOK;
    }
    if (inv.wood > 0 && near.fire.fuel < 60) {
      inv.wood -= 1;
      near.fire.fuel += FIRE.refuelSeconds;
      toast('Fed the fire with wood (+30s)');
      return EVENT_BUILD;
    }
    return 0;
  }

  function eatFood() {
    if (inv.roast > 0) {
      inv.roast -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.roastHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + FOOD.roastHealth);
      toast('Ate roast — full and warm (+45 hunger)');
      return EVENT_EAT;
    }
    if (inv.berry > 0) {
      inv.berry -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.berryHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + FOOD.berryHealth);
      toast('Ate berries (+18 hunger)');
      return EVENT_EAT;
    }
    if (inv.mushroom > 0) {
      inv.mushroom -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.mushroomHunger);
      player.health = Math.max(0, player.health + FOOD.mushroomHealth);
      toast('Ate a raw mushroom… queasy (−6 health, +12 hunger)');
      return EVENT_EAT;
    }
    toast('Nothing to eat — gather berries first');
    return 0;
  }

  function swingHatchet(aimX, aimY) {
    if (player.swingTimer > 0) return 0;
    player.swingTimer = PLAYER.swingCooldown;
    player.swingAngle = Math.atan2(aimY - player.y, aimX - player.x);
    player.angle = player.swingAngle;
    let hitWolf = false;
    for (const wolf of state.wolves) {
      if (wolf.hp <= 0) continue;
      const d = dist(player.x, player.y, wolf.x, wolf.y);
      if (d > PLAYER.swingReach + WOLF.radius) continue;
      const a = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      let diff = Math.abs(a - player.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.swingArc) continue;
      wolf.hp -= 1;
      wolf.lungeTimer = 0;
      const ka = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      wolf.x += Math.cos(ka) * 46;
      wolf.y += Math.sin(ka) * 46;
      wolf.retreat = 0.9;
      hitWolf = true;
      burst(wolf.x, wolf.y, '#c0392b', 8, 120);
      if (wolf.hp <= 0) {
        state.wolvesDown += 1;
        state.score += SCORE.perWolf;
        state.pickups.push({ kind: 'meat', x: wolf.x, y: wolf.y });
        burst(wolf.x, wolf.y, '#5a5f6b', 16, 140);
        toast('Wolf driven off — it dropped raw meat');
        return EVENT_WOLF_DOWN;
      }
    }
    if (hitWolf) return EVENT_HIT;
    return 0;
  }

  function spawnWolf() {
    const night = state.day;
    const angle = random() * Math.PI * 2;
    const d = WOLF.spawnDistance + random() * 260;
    let x = player.x + Math.cos(angle) * d;
    let y = player.y + Math.sin(angle) * d;
    x = Math.max(60, Math.min(WORLD.width - 60, x));
    y = Math.max(60, Math.min(WORLD.height - 60, y));
    state.wolves.push({
      x, y, hp: WOLF.hp, angle: 0, speed: night >= 3 ? WOLF.speedNight3 : WOLF.speed,
      attackTimer: 0, lungeTimer: 0, retreat: 0, circleDir: random() < 0.5 ? 1 : -1,
      lungeCooldown: 2 + random() * 3, vx: 0, vy: 0,
    });
    state.wolvesSpawnedTonight += 1;
  }

  function startNight() {
    state.phase = 'night';
    state.cycleT = 0;
    state.wolvesSpawnedTonight = 0;
    const count = Math.min(2 + state.day, 5);
    for (let i = 0; i < count; i += 1) spawnWolf();
    state.nightSpawnTimer = 18;
    toast(`Night ${state.day} falls — the ash-wolves are out`);
  }

  function startDay() {
    state.day += 1;
    state.phase = 'day';
    state.cycleT = 0;
    state.wolves = [];
    state.score += SCORE.perDay;
    if (state.day > CYCLE.nightsToWin) {
      state.won = true;
      return EVENT_WIN;
    }
    toast(`Dawn of day ${state.day} — you survived the night (+${SCORE.perDay})`);
    return 0;
  }

  function updateWolves(dt) {
    const radius = fireRadius();
    let events = 0;
    for (const wolf of state.wolves) {
      if (wolf.hp <= 0) continue;
      if (wolf.attackTimer > 0) wolf.attackTimer -= dt;
      if (wolf.retreat > 0) wolf.retreat -= dt;
      if (wolf.lungeCooldown > 0) wolf.lungeCooldown -= dt;
      const dPlayer = dist(wolf.x, wolf.y, player.x, player.y);
      const near = nearestFire(player.x, player.y);
      const playerByFire = near !== null && near.d < radius;
      const torchOut = state.torchTime > 0;

      let tx = player.x;
      let ty = player.y;
      let speed = wolf.speed;
      if (wolf.retreat > 0) {
        const a = Math.atan2(wolf.y - player.y, wolf.x - player.x);
        tx = wolf.x + Math.cos(a) * 200;
        ty = wolf.y + Math.sin(a) * 200;
        speed = wolf.speed * 1.15;
      } else if (wolf.lungeTimer > 0) {
        wolf.lungeTimer -= dt;
        wolf.x += wolf.vx * dt;
        wolf.y += wolf.vy * dt;
        if (dPlayer < 44 && player.invulnerable <= 0) {
          player.health -= WOLF.damage;
          player.invulnerable = 0.9;
          const a = Math.atan2(player.y - wolf.y, player.x - wolf.x);
          player.x += Math.cos(a) * 26;
          player.y += Math.sin(a) * 26;
          wolf.retreat = 0.7;
          wolf.lungeTimer = 0;
          burst(player.x, player.y, '#c0392b', 10, 130);
          toast('The wolf bites! (−12 health)');
          events |= EVENT_HIT;
        }
        continue;
      } else if (playerByFire && near !== null) {
        // Circle the firelight, probing for an opening.
        const a = Math.atan2(wolf.y - near.fire.y, wolf.x - near.fire.x) + wolf.circleDir * dt * 0.45;
        tx = near.fire.x + Math.cos(a) * (radius + FIRE.wolfKeepOut);
        ty = near.fire.y + Math.sin(a) * (radius + FIRE.wolfKeepOut);
        if (wolf.lungeCooldown <= 0 && dPlayer < radius + 60) {
          wolf.lungeCooldown = 4 + random() * 3;
          wolf.lungeTimer = 0.85;
          const la = Math.atan2(player.y - wolf.y, player.x - wolf.x);
          wolf.vx = Math.cos(la) * WOLF.lungeSpeed;
          wolf.vy = Math.sin(la) * WOLF.lungeSpeed;
          continue;
        }
      } else if (torchOut && dPlayer < TORCH.wolfKeepOut + 60) {
        const a = Math.atan2(wolf.y - player.y, wolf.x - player.x);
        tx = player.x + Math.cos(a) * (TORCH.wolfKeepOut + 40);
        ty = player.y + Math.sin(a) * (TORCH.wolfKeepOut + 40);
        if (wolf.lungeCooldown <= 0 && dPlayer < 130) {
          wolf.lungeCooldown = 5 + random() * 3;
          wolf.lungeTimer = 0.85;
          const la = Math.atan2(player.y - wolf.y, player.x - wolf.x);
          wolf.vx = Math.cos(la) * WOLF.lungeSpeed;
          wolf.vy = Math.sin(la) * WOLF.lungeSpeed;
          continue;
        }
      } else if (dPlayer < 46 && wolf.attackTimer <= 0) {
        wolf.attackTimer = WOLF.attackCooldown;
        wolf.lungeTimer = 0.4;
        const la = Math.atan2(player.y - wolf.y, player.x - wolf.x);
        wolf.vx = Math.cos(la) * WOLF.lungeSpeed;
        wolf.vy = Math.sin(la) * WOLF.lungeSpeed;
        continue;
      }
      const a = Math.atan2(ty - wolf.y, tx - wolf.x);
      wolf.angle = a;
      wolf.x += Math.cos(a) * speed * dt;
      wolf.y += Math.sin(a) * speed * dt;
      wolf.x = Math.max(30, Math.min(WORLD.width - 30, wolf.x));
      wolf.y = Math.max(30, Math.min(WORLD.height - 30, wolf.y));

      // A spike trap ends the stalk.
      for (const trap of state.traps) {
        if (!trap.armed) continue;
        if (dist(wolf.x, wolf.y, trap.x, trap.y) < 34) {
          trap.armed = false;
          wolf.hp -= 2;
          wolf.retreat = 1.1;
          burst(wolf.x, wolf.y, '#d8c27a', 12, 130);
          toast('A wolf hit your spike trap!');
          if (wolf.hp <= 0) {
            state.wolvesDown += 1;
            state.score += SCORE.perWolf;
            state.pickups.push({ kind: 'meat', x: wolf.x, y: wolf.y });
            events |= EVENT_WOLF_DOWN;
          }
        }
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);
    return events;
  }

  function updateMeters(dt) {
    const night = state.phase === 'night';
    player.hunger = Math.max(0, player.hunger - (night ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay) * dt);
    const near = nearestFire(player.x, player.y);
    const byFire = near !== null && near.d < fireRadius();
    if (night) {
      let drain = PLAYER.warmthDrainNight;
      if (state.rain > 0) drain *= PLAYER.warmthDrainRain;
      if (byFire) player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + PLAYER.warmthRegenFire * dt);
      else if (state.torchTime > 0) player.warmth = Math.max(0, player.warmth - drain * 0.55 * dt);
      else player.warmth = Math.max(0, player.warmth - drain * dt);
    } else if (byFire) {
      player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + PLAYER.warmthRegenFire * dt);
    } else {
      player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 2 * dt);
    }
    if (player.hunger <= 0) player.health -= PLAYER.starveDamage * dt;
    if (player.warmth <= 0) player.health -= PLAYER.freezeDamage * dt;
    if (player.hunger > 70 && player.warmth > 50 && player.health > 0) {
      player.health = Math.min(PLAYER.maxHealth, player.health + 1.5 * dt);
    }
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      return EVENT_OVER;
    }
    return 0;
  }

  function updateWeather(dt) {
    if (state.rain > 0) {
      state.rainTimer -= dt;
      if (state.rainTimer <= 0) {
        state.rain = 0;
        state.nextRainIn = 30 + random() * 30;
      }
    } else {
      state.nextRainIn -= dt;
      if (state.nextRainIn <= 0) {
        state.rain = 1;
        state.rainTimer = 12 + random() * 8;
        toast('Rain moves in — fires burn lower, warmth fades faster');
      }
    }
  }

  /** One fixed step. `input` carries the frame's controls (see input.js). */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over || state.won) return 0;
    state.elapsed += dt;
    state.cycleT += dt;
    updateLight();
    if (state.phase === 'day' && state.cycleT >= CYCLE.daySeconds) startNight();
    else if (state.phase === 'night' && state.cycleT >= CYCLE.nightSeconds) {
      events |= startDay();
      if (state.won) return events | EVENT_WIN;
    }
    updateWeather(dt);

    // Movement, slowed while wading through the pond.
    const speed = PLAYER.speed * (inPond(player.x, player.y) ? 0.72 : 1);
    const len = Math.hypot(input.dx, input.dy);
    player.moving = len > 0.1;
    if (len > 0.1) {
      const nx = player.x + (input.dx / len) * speed * dt;
      const ny = player.y + (input.dy / len) * speed * dt;
      player.x = Math.max(24, Math.min(WORLD.width - 24, nx));
      player.y = Math.max(24, Math.min(WORLD.height - 24, ny));
      if (Math.abs(input.dx) + Math.abs(input.dy) > 0.1) player.angle = Math.atan2(input.dy, input.dx);
    }
    player.inPond = inPond(player.x, player.y);

    // Trunks and boulders are solid; bushes and mushrooms are not.
    for (const r of state.resources) {
      if (r.kind !== KIND_TREE && r.kind !== KIND_ROCK) continue;
      if (r.hitsLeft <= 0) continue;
      const d = dist(player.x, player.y, r.x, r.y);
      const min = r.radius + PLAYER.radius - 2;
      if (d < min && d > 0.01) {
        player.x = r.x + ((player.x - r.x) / d) * min;
        player.y = r.y + ((player.y - r.y) / d) * min;
      }
    }
    for (const fire of state.fires) {
      const d = dist(player.x, player.y, fire.x, fire.y);
      if (d < 26 && d > 0.01) {
        player.x = fire.x + ((player.x - fire.x) / d) * 26;
        player.y = fire.y + ((player.y - fire.y) / d) * 26;
      }
    }

    if (player.swingTimer > 0) player.swingTimer -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (state.torchTime > 0) state.torchTime -= dt;

    if (input.swing) events |= swingHatchet(input.aimX, input.aimY);
    if (input.buildFire) events |= buildCampfire();
    if (input.buildTrap) events |= buildTrap();
    if (input.lightTorch) events |= lightTorch();
    if (input.eat) events |= eatFood();
    if (input.interact) {
      events |= useFire();
      events |= gatherTick(dt, true);
    } else {
      events |= gatherTick(dt, false);
    }

    // Fires burn down; regrowing resources come back.
    for (const fire of state.fires) {
      fire.fuel -= dt;
      if (random() < dt * 14 && state.particles.length < 320) {
        state.particles.push({
          x: fire.x + (random() - 0.5) * 22, y: fire.y - 6,
          vx: (random() - 0.5) * 12, vy: -34 - random() * 30,
          life: 0.6 + random() * 0.7, maxLife: 1.3, size: 1.5 + random() * 2.5,
          color: random() < 0.5 ? '#ffb347' : '#ff7b2e',
        });
      }
    }
    state.fires = state.fires.filter((f) => f.fuel > 0);
    for (const r of state.resources) {
      if (r.hitsLeft <= 0 && r.regrow > 0) {
        r.regrow -= dt;
        if (r.regrow <= 0) r.hitsLeft = r.maxHits;
      }
    }

    // Meat on the ground, waiting to be picked up.
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const p = state.pickups[i];
      if (dist(player.x, player.y, p.x, p.y) < 30) {
        inv.meat += 1;
        state.pickups.splice(i, 1);
        toast('Picked up raw meat — cook it at a campfire (E)');
      }
    }

    // Wolves: reinforce the pack while the night is young.
    if (state.phase === 'night' && !harmless) {
      state.nightSpawnTimer -= dt;
      if (state.nightSpawnTimer <= 0 && state.wolvesSpawnedTonight < 2 + state.day + 2) {
        spawnWolf();
        state.nightSpawnTimer = 20;
      }
      events |= updateWolves(dt);
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].ttl -= dt;
      if (state.toasts[i].ttl <= 0) state.toasts.splice(i, 1);
    }

    if (!harmless) events |= updateMeters(dt);
    return events;
  }

  // ---- staging helpers for the screenshot scenes (shots.js) ----
  function addFire(x, y, fuel) {
    state.fires.push({ x, y, fuel: fuel ?? FIRE.fuelSeconds });
  }

  function addTrap(x, y) {
    state.traps.push({ x, y, armed: true });
  }

  function setTime(day, phase, cycleT) {
    state.day = day;
    state.phase = phase;
    state.cycleT = cycleT;
    updateLight();
  }

  reset();
  return { state, pond, reset, step, toast, spawnWolf, addFire, addTrap, setTime, fireRadius, inPond };
}
