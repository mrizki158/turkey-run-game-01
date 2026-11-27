// Gobble Dash — the rules and state, with no drawing and no browser in it: the
// turkey, the chasing farmer, the farmyard / barn / kitchen hazards, the pickups,
// the stages and the escape. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sounds, announcements) without
// the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
import {
  ESCAPE_METRES,
  FARMER,
  FIELD,
  LIVES,
  OBSTACLE,
  PICKUP,
  POOL_SIZE,
  PX_PER_METRE,
  SCORE,
  SPEED,
  STAGES,
  TURKEY,
} from './config.js';

export const KIND_HAY = 0;
export const KIND_FENCE = 1;
export const KIND_OVEN = 2;
export const KIND_BLADE = 3;
export const KIND_PUDDLE = 4;

export const PICKUP_CORN = 0;
export const PICKUP_FEATHER = 1;
export const PICKUP_PIE = 2;

export const EVENT_CORN = 1;
export const EVENT_FEATHER = 2;
export const EVENT_PIE = 4;
export const EVENT_HIT = 8;
export const EVENT_OVER = 16;
export const EVENT_CAUGHT = 32;
export const EVENT_ESCAPED = 64;
export const EVENT_STAGE = 128;
export const EVENT_SMASH = 256;

const BLADE_ROPE = 120;
/** How far, in radians, the carving knife swings each way from straight down. */
const BLADE_SWING = 0.55;
/** Radians per second of the knife's swing. */
const BLADE_SPEED = 2.1;
const BLADE_RADIUS = 26;

export { BLADE_ROPE, BLADE_SWING, BLADE_SPEED };

function boxOverlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function circleHitsBox(cx, cy, radius, box) {
  const nearestX = Math.max(box.x, Math.min(cx, box.x + box.width));
  const nearestY = Math.max(box.y, Math.min(cy, box.y + box.height));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

export function createWorld(random) {
  const player = {
    y: FIELD.groundY,
    vy: 0,
    grounded: true,
    dashTime: 0,
    dashCooldown: 0,
    invulnerable: 0,
    shieldTime: 0,
    runPhase: 0,
    slow: false,
  };
  const farmer = { x: TURKEY.x - FARMER.startGap, lunge: false };
  const obstacles = [];
  const pickups = [];
  const particles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: KIND_HAY, x: 0, y: 0, width: 0, height: 0, phase: 0, flame: 0, passed: false });
    pickups.push({ active: false, kind: PICKUP_CORN, x: 0, y: 0, bob: 0 });
  }
  for (let index = 0; index < 32; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#ffffff', size: 4 });
  }
  const state = {
    player,
    farmer,
    obstacles,
    pickups,
    particles,
    score: 0,
    distancePx: 0,
    lives: LIVES,
    stage: 0,
    elapsed: 0,
    scroll: 0,
    speed: SPEED.base,
    obstacleTimer: 1.2,
    pickupTimer: 1.4,
    shake: 0,
    banner: '',
    bannerTime: 0,
    over: null,
  };

  function reset() {
    player.y = FIELD.groundY;
    player.vy = 0;
    player.grounded = true;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    player.shieldTime = 0;
    player.runPhase = 0;
    player.slow = false;
    farmer.x = TURKEY.x - FARMER.startGap;
    farmer.lunge = false;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    for (const item of particles) item.active = false;
    state.score = 0;
    state.distancePx = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.elapsed = 0;
    state.scroll = 0;
    state.speed = SPEED.base;
    state.obstacleTimer = 1.2;
    state.pickupTimer = 1.4;
    state.shake = 0;
    state.banner = '';
    state.bannerTime = 0;
    state.over = null;
  }

  function burst(x, y, color, count, power) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const particle = particles[index];
      if (particle.active) continue;
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = (random() - 0.5) * power;
      particle.vy = -random() * power * 0.8;
      particle.life = 0.45 + random() * 0.3;
      particle.maxLife = particle.life;
      particle.color = color;
      particle.size = 3 + random() * 4;
      made += 1;
    }
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) if (!obstacles[index].active) return obstacles[index];
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) if (!pickups[index].active) return pickups[index];
    return null;
  }

  /** Which hazards the current stage throws at the turkey. */
  function pickKind() {
    const roll = random();
    if (state.stage === 0) {
      if (roll < 0.42) return KIND_HAY;
      if (roll < 0.72) return KIND_FENCE;
      if (roll < 0.88) return KIND_PUDDLE;
      return KIND_HAY;
    }
    if (state.stage === 1) {
      if (roll < 0.3) return KIND_HAY;
      if (roll < 0.52) return KIND_FENCE;
      if (roll < 0.76) return KIND_BLADE;
      if (roll < 0.9) return KIND_PUDDLE;
      return KIND_OVEN;
    }
    if (roll < 0.22) return KIND_OVEN;
    if (roll < 0.48) return KIND_BLADE;
    if (roll < 0.66) return KIND_FENCE;
    if (roll < 0.84) return KIND_HAY;
    return KIND_PUDDLE;
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (item === null) return;
    const kind = pickKind();
    item.active = true;
    item.kind = kind;
    item.x = FIELD.width + 60 + random() * 120;
    item.phase = random() * Math.PI * 2;
    item.flame = 0;
    item.passed = false;
    if (kind === KIND_HAY) {
      item.width = 84;
      item.height = 62;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_FENCE) {
      item.width = 44;
      item.height = 80;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_OVEN) {
      item.width = 100;
      item.height = 96;
      item.y = FIELD.groundY - item.height;
    } else if (kind === KIND_BLADE) {
      item.width = 40;
      item.height = 40;
      // The pivot hangs from a low branch above the field, the knife dangling
      // just over the ground: a grounded turkey that runs into it is cut.
      item.y = 470;
    } else {
      item.width = 130;
      item.height = 14;
      item.y = FIELD.groundY - item.height;
    }
  }

  function spawnPickupRow() {
    // Corn comes in a little arc of three; feathers and pie fly solo, higher up.
    const roll = random();
    if (roll < 0.14 && state.lives < LIVES) {
      const item = freePickup();
      if (item !== null) {
        item.active = true;
        item.kind = PICKUP_PIE;
        item.x = FIELD.width + 80;
        item.y = FIELD.groundY - 150;
        item.bob = random() * Math.PI * 2;
      }
      return;
    }
    if (roll < 0.3) {
      const item = freePickup();
      if (item !== null) {
        item.active = true;
        item.kind = PICKUP_FEATHER;
        item.x = FIELD.width + 80;
        item.y = FIELD.groundY - 190;
        item.bob = random() * Math.PI * 2;
      }
      return;
    }
    const low = random() < 0.5;
    for (let count = 0; count < 3; count += 1) {
      const item = freePickup();
      if (item === null) return;
      item.active = true;
      item.kind = PICKUP_CORN;
      item.x = FIELD.width + 80 + count * 46;
      item.y = low ? FIELD.groundY - 44 - (count === 1 ? 34 : 0) : FIELD.groundY - 150 - (count === 1 ? 30 : 0);
      item.bob = random() * Math.PI * 2;
    }
  }

  function obstacleInterval() {
    return Math.max(
      OBSTACLE.minInterval,
      OBSTACLE.interval - OBSTACLE.intervalPerStage * state.stage + random() * OBSTACLE.intervalJitter,
    );
  }

  function stageFor(distanceMetres) {
    for (let index = 0; index < STAGES.length; index += 1) {
      if (distanceMetres < STAGES[index].until) return index;
    }
    return STAGES.length - 1;
  }

  function bladeTip(item) {
    const angle = Math.sin(state.elapsed * BLADE_SPEED + item.phase) * BLADE_SWING;
    return {
      x: item.x + Math.sin(angle) * BLADE_ROPE,
      y: item.y + Math.cos(angle) * BLADE_ROPE,
      angle,
    };
  }

  function hitPlayer() {
    if (player.invulnerable > 0 || player.shieldTime > 0 || player.dashTime > 0) return 0;
    state.lives -= 1;
    player.invulnerable = TURKEY.invulnerableAfterHit;
    farmer.x = Math.min(TURKEY.x - FARMER.width - 6, farmer.x + FARMER.stumbleCloseIn);
    state.shake = 0.45;
    burst(TURKEY.x + TURKEY.width / 2, player.y - TURKEY.height / 2, '#e8a33c', 10, 260);
    if (state.lives <= 0) {
      state.over = 'caught';
      return EVENT_HIT | EVENT_OVER | EVENT_CAUGHT;
    }
    return EVENT_HIT;
  }

  /**
   * One fixed step. `jump` / `dash` are edge-triggered intents for this step.
   * With `attract` set (the title screen's backdrop) the turkey runs in place,
   * the scenery scrolls and nothing can hurt it.
   */
  function step(dt, jump, dash, attract) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTime > 0) state.bannerTime = Math.max(0, state.bannerTime - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }

    const stageSpeed = SPEED.base + SPEED.perStage * state.stage;
    const dashBoost = player.dashTime > 0 ? TURKEY.dashSpeed : 0;
    state.speed = stageSpeed + dashBoost;

    // The turkey's legs keep running whatever the screen.
    player.runPhase += dt * (state.speed / 28);

    if (attract) {
      state.scroll += state.speed * 0.6 * dt;
      farmer.x = 40 + Math.sin(state.elapsed * 2) * 6;
      return 0;
    }

    // --- the player ---
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.shieldTime > 0) player.shieldTime = Math.max(0, player.shieldTime - dt);
    if (player.dashTime > 0) player.dashTime = Math.max(0, player.dashTime - dt);
    if (dash && player.dashCooldown <= 0 && player.dashTime <= 0) {
      player.dashTime = TURKEY.dashSeconds;
      player.dashCooldown = TURKEY.dashCooldown;
      farmer.x = Math.max(30, farmer.x - FARMER.dashFallBack);
    }
    if (jump && player.grounded) {
      player.vy = -TURKEY.jumpVelocity;
      player.grounded = false;
    }
    player.vy += TURKEY.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY) {
      if (!player.grounded && player.vy > 500) burst(TURKEY.x + 20, FIELD.groundY, '#c9a06a', 5, 120);
      player.y = FIELD.groundY;
      player.vy = 0;
      player.grounded = true;
    }

    // --- the world scrolls, the distance grows ---
    player.slow = false;
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (item.active && item.kind === KIND_PUDDLE && player.grounded) {
        if (TURKEY.x + TURKEY.width > item.x && TURKEY.x < item.x + item.width) player.slow = true;
      }
    }
    const scrollSpeed = player.slow ? state.speed * 0.55 : state.speed;
    state.scroll += scrollSpeed * dt;
    state.distancePx += scrollSpeed * dt;
    state.score += (scrollSpeed * dt) / PX_PER_METRE * SCORE.perMetre;
    const distanceMetres = state.distancePx / PX_PER_METRE;
    const nextStage = stageFor(distanceMetres);
    if (nextStage !== state.stage) {
      state.stage = nextStage;
      state.banner = STAGES[nextStage].name;
      state.bannerTime = 2.6;
      events |= EVENT_STAGE;
    }

    // --- the farmer: he never stops, and he lunges when he is close ---
    const gap = TURKEY.x - farmer.x;
    farmer.lunge = gap < FARMER.lungeGap;
    const farmerSpeed = farmer.lunge ? scrollSpeed + FARMER.lungeCloseIn : scrollSpeed * 0.97 + state.stage * 2;
    farmer.x += (farmerSpeed - scrollSpeed) * dt;
    if (player.slow) farmer.x += 30 * dt;
    farmer.x = Math.max(30, farmer.x);
    if (farmer.x + FARMER.width >= TURKEY.x - 4) {
      state.over = 'caught';
      return events | EVENT_OVER | EVENT_CAUGHT;
    }

    // --- spawning ---
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer += obstacleInterval();
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickupRow();
      state.pickupTimer += PICKUP.cornInterval + random() * PICKUP.cornJitter;
    }

    // --- obstacles move and hit ---
    const turkeyBox = {
      x: TURKEY.x + 8,
      y: player.y - TURKEY.height + 6,
      width: TURKEY.width - 16,
      height: TURKEY.height - 8,
    };
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      item.x -= scrollSpeed * dt;
      if (item.kind === KIND_OVEN) item.flame = 0.5 + 0.5 * Math.sin(state.elapsed * 2.2 + item.phase);
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < TURKEY.x) {
        item.passed = true;
        if (item.kind !== KIND_PUDDLE) state.score += SCORE.dodge;
      }
      if (item.kind === KIND_PUDDLE) continue;
      if (item.kind === KIND_BLADE) {
        const tip = bladeTip(item);
        if (circleHitsBox(tip.x, tip.y, BLADE_RADIUS, turkeyBox)) {
          const hit = hitPlayer();
          events |= hit;
          if (events & EVENT_OVER) return events;
        }
        continue;
      }
      const box = { x: item.x + 4, y: item.y + 4, width: item.width - 8, height: item.height - 4 };
      if (boxOverlaps(box, turkeyBox)) {
        if (player.dashTime > 0 && item.kind === KIND_HAY) {
          // A dashing turkey smashes straight through a hay bale.
          item.active = false;
          state.score += 15;
          burst(item.x + item.width / 2, item.y + item.height / 2, '#e8c25a', 12, 320);
          events |= EVENT_SMASH;
          continue;
        }
        const hit = hitPlayer();
        events |= hit;
        if (events & EVENT_OVER) return events;
        item.active = false;
        continue;
      }
      if (item.kind === KIND_OVEN && item.flame > 0.55) {
        // The oven's flame jet: jumping over it at the wrong moment burns.
        const flameBox = { x: item.x + 18, y: item.y - 100 * item.flame, width: item.width - 36, height: 100 * item.flame };
        if (boxOverlaps(flameBox, turkeyBox)) {
          const hit = hitPlayer();
          events |= hit;
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // --- pickups move and collect ---
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= scrollSpeed * dt;
      item.bob += dt * 4;
      if (item.x < -40) {
        item.active = false;
        continue;
      }
      const box = { x: item.x - 16, y: item.y - 16 + Math.sin(item.bob) * 4, width: 32, height: 32 };
      if (!boxOverlaps(box, turkeyBox)) continue;
      item.active = false;
      if (item.kind === PICKUP_CORN) {
        state.score += PICKUP.cornPoints;
        farmer.x = Math.max(30, farmer.x - FARMER.cornFallBack);
        burst(item.x, item.y, '#f2c94c', 6, 160);
        events |= EVENT_CORN;
      } else if (item.kind === PICKUP_FEATHER) {
        state.score += PICKUP.featherPoints;
        player.shieldTime = PICKUP.featherShield;
        player.dashCooldown = 0;
        burst(item.x, item.y, '#ffd94d', 10, 220);
        events |= EVENT_FEATHER;
      } else {
        state.lives = Math.min(LIVES, state.lives + 1);
        burst(item.x, item.y, '#ff9a7a', 8, 180);
        events |= EVENT_PIE;
      }
    }

    if (distanceMetres >= ESCAPE_METRES) {
      state.over = 'escaped';
      return events | EVENT_OVER | EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step, bladeTip, distanceMetres: () => state.distancePx / PX_PER_METRE };
}
