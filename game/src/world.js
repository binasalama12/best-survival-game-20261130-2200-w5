import {
  WORLD_W, WORLD_H, VIEW_W, VIEW_H, PLAYER_SPEED, PLAYER_RADIUS,
  DAY_SECONDS, DUSK_SECONDS, NIGHT_SECONDS, CYCLE_SECONDS,
  HUNGER_DRAIN_PER_SECOND, STARVE_HP_PER_SECOND, EAT_HUNGER_GAIN,
  GATHER_RANGE, GATHER_SECONDS, BANANA_REGROW_SECONDS,
  SWING_SECONDS, SWING_RANGE, SWING_DAMAGE,
  THORN_HP, THORN_SPEED, THORN_DAMAGE, THORN_HIT_EVERY, THORN_SEEK_RANGE,
  FIRE_LIGHT_RADIUS, FIRE_KEEP_AWAY, FIRE_HEAL_RADIUS, PLATFORM_SAFE_RADIUS,
  NODE_COUNTS, BUILD_COSTS,
} from "./config.js";
import { createRng, range, intRange } from "./rng.js";
import { createRain, stepRain, rainIntensity } from "./weather.js";
import { playChop, playPickup, playHit, playEat, playBuild, playSting } from "./audio.js";

export function dist(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function cyclePhase(state) {
  const t = state.cycleT;
  if (t < DAY_SECONDS) return { name: "day", f: t / DAY_SECONDS };
  if (t < DAY_SECONDS + DUSK_SECONDS) return { name: "dusk", f: (t - DAY_SECONDS) / DUSK_SECONDS };
  return { name: "night", f: (t - DAY_SECONDS - DUSK_SECONDS) / NIGHT_SECONDS };
}

export function isNight(state) { return cyclePhase(state).name === "night"; }

export function createWorld(seed) {
  const rng = createRng(seed);
  const nodes = [];
  const shadeZones = [];
  function scatter(kind, count, big) {
    for (let i = 0; i < count; i++) {
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      const yields = intRange(rng, 3, 5);
      nodes.push({ kind, x, y, yields, maxYields: yields, regrowT: 0, seed: rng(), big: !!big });
      if (big) shadeZones.push({ x, y: y - 30, r: range(rng, 95, 130) });
    }
  }
  scatter("kapok", NODE_COUNTS.kapok, false);
  // mark the largest kapoks as shade trees
  for (let i = 0; i < 8 && i < nodes.length; i++) {
    const n = nodes[i];
    n.big = true;
    shadeZones.push({ x: n.x, y: n.y - 34, r: range(rng, 100, 135) });
  }
  scatter("stone", NODE_COUNTS.stone, false);
  scatter("banana", NODE_COUNTS.banana, false);

  const patches = [];
  for (let i = 0; i < 46; i++) patches.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), r: range(rng, 40, 120), s: rng() });
  const speckles = [];
  for (let i = 0; i < 260; i++) speckles.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), s: rng() });

  return {
    seed,
    day: 1,
    cycleT: DAY_SECONDS * 0.3,
    time: 0,
    camX: WORLD_W / 2 - VIEW_W / 2,
    camY: WORLD_H / 2 - VIEW_H / 2,
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2, hp: 100, hunger: 100,
      face: 1, walkT: 0, swingT: 0, swingHitDone: false, hurtT: 0,
      gatherT: 0, gatherNode: null,
    },
    inv: { wood: 0, stone: 0, food: 0, machete: false },
    nodes, structures: [], creatures: [], particles: [], floaters: [], drops: [],
    patches, speckles, shadeZones,
    rain: createRain(seed),
    spawnT: 0,
    over: false,
    daysSurvived: 0,
    started: false,
  };
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || "#ffffff", t: 0, life: 1.4 });
}

export function addParticles(state, x, y, color, count, spread) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + x * 0.01;
    state.particles.push({
      x, y, vx: Math.cos(a) * (spread || 60), vy: Math.sin(a) * (spread || 60) - 30,
      t: 0, life: 0.55, color, size: 3 + (i % 3),
    });
  }
}

export function nearestNode(state) {
  let best = null, bestD = GATHER_RANGE;
  for (const n of state.nodes) {
    if (n.yields <= 0) continue;
    const d = dist(state.player.x, state.player.y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function nodeYieldName(kind) {
  if (kind === "kapok") return "Hardwood";
  if (kind === "stone") return "Stone";
  return "Bananas";
}

export function insideShade(state, x, y) {
  for (const z of state.shadeZones) if (dist(x, y, z.x, z.y) < z.r) return true;
  return false;
}

export function fireAt(state, x, y, radius) {
  for (const s of state.structures) {
    if (s.kind === "fire" && dist(x, y, s.x, s.y) < radius) return s;
  }
  return null;
}

export function tryEat(state) {
  const p = state.player;
  if (state.inv.food > 0 && p.hunger < 100) {
    state.inv.food -= 1;
    p.hunger = Math.min(100, p.hunger + EAT_HUNGER_GAIN);
    addFloater(state, p.x, p.y - 34, "+38 Hunger", "#ffb347");
    playEat();
    return true;
  }
  if (state.inv.food <= 0) addFloater(state, p.x, p.y - 34, "No bananas", "#ff9a8a");
  return false;
}

export function tryBuild(state, kind) {
  const cost = BUILD_COSTS[kind];
  if (!cost) return false;
  if (kind === "machete" && state.inv.machete) {
    addFloater(state, state.player.x, state.player.y - 34, "Already have a machete", "#ffd9a0");
    return false;
  }
  if (state.inv.wood < cost.wood || state.inv.stone < cost.stone) {
    const need = [];
    if (state.inv.wood < cost.wood) need.push("wood");
    if (state.inv.stone < cost.stone) need.push("stone");
    addFloater(state, state.player.x, state.player.y - 34, "Need more " + need.join("/"), "#ff9a8a");
    return false;
  }
  state.inv.wood -= cost.wood;
  state.inv.stone -= cost.stone;
  const p = state.player;
  if (kind === "machete") {
    state.inv.machete = true;
    addFloater(state, p.x, p.y - 34, "Built: Stone Machete", "#ffe9a8");
  } else {
    const bx = p.x + p.face * 46;
    const by = p.y + 10;
    state.structures.push({ kind, x: bx, y: by, t: 0 });
    addFloater(state, bx, by - 40, "Built: " + cost.label, "#ffe9a8");
    addParticles(state, bx, by, "#c9a86a", 8, 70);
  }
  playBuild();
  return true;
}

function spawnThornback(state) {
  const side = state.creatures.length % 4;
  let x = 60, y = 60;
  if (side === 0) { x = 60; y = range(Math.sin(state.time * 7) * 0.5 + 0.5, 0, 1) * WORLD_H; }
  if (side === 1) { x = WORLD_W - 60; y = (0.3 + 0.4 * Math.abs(Math.sin(state.time * 3))) * WORLD_H; }
  if (side === 2) { x = (0.25 + 0.5 * Math.abs(Math.cos(state.time * 5))) * WORLD_W; y = 60; }
  if (side === 3) { x = (0.2 + 0.6 * Math.abs(Math.sin(state.time * 4))) * WORLD_W; y = WORLD_H - 60; }
  state.creatures.push({ x, y, hp: THORN_HP, face: -1, hitT: 0, flashT: 0, walkT: 0 });
}

function blockedByStructure(state, x, y) {
  for (const s of state.structures) {
    if (s.kind === "barricade" && dist(x, y, s.x, s.y) < 30) return true;
    if (s.kind === "platform" && dist(x, y, s.x, s.y) < PLATFORM_SAFE_RADIUS) return true;
  }
  return false;
}

export function stepWorld(state, input, dt) {
  if (state.over) return;
  const p = state.player;
  state.time += dt;
  stepRain(state, dt);

  // day cycle
  state.cycleT += dt;
  if (state.cycleT >= CYCLE_SECONDS) {
    state.cycleT -= CYCLE_SECONDS;
    state.day += 1;
    state.daysSurvived = state.day - 1;
  }
  const night = isNight(state);

  // movement
  let mx = 0, my = 0;
  if (input.isDown("KeyA") || input.isDown("ArrowLeft")) mx -= 1;
  if (input.isDown("KeyD") || input.isDown("ArrowRight")) mx += 1;
  if (input.isDown("KeyW") || input.isDown("ArrowUp")) my -= 1;
  if (input.isDown("KeyS") || input.isDown("ArrowDown")) my += 1;
  const moving = mx !== 0 || my !== 0;
  if (moving) {
    const len = Math.sqrt(mx * mx + my * my);
    p.x += (mx / len) * PLAYER_SPEED * dt;
    p.y += (my / len) * PLAYER_SPEED * dt;
    if (mx !== 0) p.face = mx > 0 ? 1 : -1;
    p.walkT += dt * 9;
  }
  p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, p.y));

  // camera
  state.camX = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
  state.camY = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));

  // swing / attack
  if (p.swingT > 0) p.swingT -= dt;
  const wantSwing = input.wasPressed("KeyJ") || input.clicked;
  if (wantSwing && p.swingT <= 0) {
    p.swingT = SWING_SECONDS;
    p.swingHitDone = false;
    playChop();
  }
  if (p.swingT > 0 && !p.swingHitDone && p.swingT < SWING_SECONDS * 0.7) {
    p.swingHitDone = true;
    for (const c of state.creatures) {
      const dx = c.x - p.x;
      if (Math.sign(dx || p.face) === p.face && dist(p.x, p.y, c.x, c.y) < SWING_RANGE) {
        c.hp -= SWING_DAMAGE;
        c.flashT = 0.15;
        c.x += p.face * 26;
        c.y += (c.y - p.y) * 0.2;
        addParticles(state, c.x, c.y, "#e8d9a0", 5, 80);
        playHit();
      }
    }
  }

  // gather
  const node = nearestNode(state);
  if (input.isDown("KeyE") && node) {
    p.gatherNode = node;
    const need = state.inv.machete ? GATHER_SECONDS / 2 : GATHER_SECONDS;
    p.gatherT += dt;
    if (p.gatherT >= need) {
      p.gatherT = 0;
      node.yields -= 1;
      const name = nodeYieldName(node.kind);
      if (node.kind === "kapok") state.inv.wood += 1;
      else if (node.kind === "stone") state.inv.stone += 1;
      else state.inv.food += 1;
      addFloater(state, node.x, node.y - 52, "+1 " + name, "#d8ffb0");
      addParticles(state, node.x, node.y - 10, node.kind === "banana" ? "#f2d24b" : "#7ec850", 6, 60);
      playPickup();
      if (node.yields <= 0 && node.kind === "banana") node.regrowT = BANANA_REGROW_SECONDS;
    }
  } else {
    p.gatherT = 0;
    p.gatherNode = node;
  }

  // banana regrow
  for (const n of state.nodes) {
    if (n.kind === "banana" && n.yields <= 0 && n.regrowT > 0) {
      n.regrowT -= dt;
      if (n.regrowT <= 0) n.yields = n.maxYields;
    }
  }

  // build + eat keys
  if (input.wasPressed("Digit1")) tryBuild(state, "fire");
  if (input.wasPressed("Digit2")) tryBuild(state, "barricade");
  if (input.wasPressed("Digit3")) tryBuild(state, "platform");
  if (input.wasPressed("Digit4")) tryBuild(state, "machete");
  if (input.wasPressed("KeyQ")) tryEat(state);

  // night spawns
  if (night) {
    state.spawnT -= dt;
    const cap = 2 + state.day;
    if (state.spawnT <= 0 && state.creatures.length < cap) {
      spawnThornback(state);
      state.spawnT = 6;
    }
  }

  // creatures
  for (const c of state.creatures) {
    c.walkT += dt * 7;
    if (c.flashT > 0) c.flashT -= dt;
    if (c.hitT > 0) c.hitT -= dt;
    const d = dist(c.x, c.y, p.x, p.y);
    let tx = c.x, ty = c.y;
    if (d < THORN_SEEK_RANGE) { tx = p.x; ty = p.y; }
    // avoidances: shade by day, fire light, platforms
    let avoid = false;
    if (!night && insideShade(state, c.x, c.y)) avoid = true;
    if (fireAt(state, c.x, c.y, FIRE_LIGHT_RADIUS + FIRE_KEEP_AWAY)) avoid = true;
    if (avoid) { tx = c.x + (c.x - p.x); ty = c.y + (c.y - p.y); }
    const dx = tx - c.x, dy = ty - c.y;
    const dl = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = c.x + (dx / dl) * THORN_SPEED * dt;
    const ny = c.y + (dy / dl) * THORN_SPEED * dt;
    if (!blockedByStructure(state, nx, ny) || d > 200) { c.x = nx; c.y = ny; }
    if (dx !== 0) c.face = dx > 0 ? 1 : -1;
    c.x = Math.max(20, Math.min(WORLD_W - 20, c.x));
    c.y = Math.max(20, Math.min(WORLD_H - 20, c.y));
    // contact damage
    if (d < 40 && c.hitT <= 0) {
      c.hitT = THORN_HIT_EVERY;
      p.hp -= THORN_DAMAGE;
      p.hurtT = 0.25;
      playSting();
      addFloater(state, p.x, p.y - 40, "-" + THORN_DAMAGE + " HP", "#ff9a8a");
    }
  }
  // creature deaths -> drops
  for (let i = state.creatures.length - 1; i >= 0; i--) {
    if (state.creatures[i].hp <= 0) {
      const c = state.creatures[i];
      const n = 2 + (i % 2);
      for (let k = 0; k < n; k++) state.drops.push({ x: c.x + k * 14 - 10, y: c.y + (k % 2) * 10, kind: "food" });
      addParticles(state, c.x, c.y, "#b06a2e", 10, 90);
      state.creatures.splice(i, 1);
    }
  }
  if (!night && state.creatures.length) {
    // thornbacks slink away at dawn
    for (let i = state.creatures.length - 1; i >= 0; i--) {
      const c = state.creatures[i];
      if (dist(c.x, c.y, p.x, p.y) > 700) state.creatures.splice(i, 1);
    }
  }

  // pickups
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const dr = state.drops[i];
    if (dist(p.x, p.y, dr.x, dr.y) < 26) {
      state.inv.food += 1;
      addFloater(state, p.x, p.y - 34, "+1 Bananas", "#d8ffb0");
      playPickup();
      state.drops.splice(i, 1);
    }
  }

  // hunger / health
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SECOND * dt);
  if (p.hunger <= 0) p.hp -= STARVE_HP_PER_SECOND * dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  const nearFire = fireAt(state, p.x, p.y, FIRE_HEAL_RADIUS);
  if (nearFire && p.hunger > 50) p.hp = Math.min(100, p.hp + 1 * dt);
  for (const s of state.structures) s.t += dt;

  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.daysSurvived = state.day - 1 + (cyclePhase(state).name === "day" ? 0 : 0);
    state.daysSurvived = Math.max(0, state.day - 1);
  }

  // particles + floaters
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 140 * dt;
    if (pt.t >= pt.life) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.t += dt;
    f.y -= 26 * dt;
    if (f.t >= f.life) state.floaters.splice(i, 1);
  }
  void rainIntensity;
}
