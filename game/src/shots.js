import { DAY_SECONDS, DUSK_SECONDS, VIEW_W, VIEW_H, WORLD_W, WORLD_H } from "./config.js";
import { addFloater, addParticles } from "./world.js";
import { forceRainBurst, forceRainCalm } from "./weather.js";

function setCamera(state) {
  state.camX = Math.max(0, Math.min(WORLD_W - VIEW_W, state.player.x - VIEW_W / 2));
  state.camY = Math.max(0, Math.min(WORLD_H - VIEW_H, state.player.y - VIEW_H / 2));
}

function findNode(state, kind, used) {
  for (const n of state.nodes) {
    if (n.kind === kind && !used.has(n)) { used.add(n); return n; }
  }
  return null;
}

function placeCluster(state) {
  const used = new Set();
  const p = state.player;
  const kapok = findNode(state, "kapok", used);
  if (kapok) { kapok.x = p.x - 120; kapok.y = p.y + 26; kapok.big = true; kapok.yields = 4; }
  const stone = findNode(state, "stone", used);
  if (stone) { stone.x = p.x + 130; stone.y = p.y + 44; stone.yields = 4; }
  const banana = findNode(state, "banana", used);
  if (banana) { banana.x = p.x + 84; banana.y = p.y - 66; banana.yields = 4; }
  state.shadeZones.push({ x: p.x - 120, y: p.y - 8, r: 120 });
  return { kapok, stone, banana };
}

function setStats(state, hp, hunger, wood, stone, food) {
  state.player.hp = hp;
  state.player.hunger = hunger;
  state.inv.wood = wood;
  state.inv.stone = stone;
  state.inv.food = food;
}

export function stageShot(name, state) {
  const p = state.player;
  p.x = WORLD_W / 2;
  p.y = WORLD_H / 2;
  p.face = 1;
  state.day = 1;
  state.started = true;

  if (name === "cover") {
    state.cycleT = DAY_SECONDS * 0.3;
    forceRainCalm(state);
    placeCluster(state);
    setStats(state, 96, 78, 6, 2, 3);
  } else if (name === "gather") {
    state.cycleT = DAY_SECONDS * 0.68;
    forceRainBurst(state);
    const { banana } = placeCluster(state);
    if (banana) { banana.x = p.x + 52; banana.y = p.y + 6; }
    p.face = 1;
    p.swingT = 0.16;
    p.gatherT = 0.3;
    p.gatherNode = banana;
    addParticles(state, p.x + 52, p.y - 6, "#f2d24b", 3, 55);
    addParticles(state, p.x + 52, p.y - 6, "#3f8a46", 3, 55);
    // freeze particles mid-flight for the still
    for (const pt of state.particles) { pt.t = 0.18; pt.x += pt.vx * 0.18; pt.y += pt.vy * 0.18; }
    addFloater(state, p.x + 52, p.y - 64, "+1 Bananas", "#d8ffb0");
    setStats(state, 92, 66, 9, 3, 4);
    state.inv.machete = false;
  } else if (name === "built") {
    state.cycleT = DAY_SECONDS + DUSK_SECONDS * 0.55;
    forceRainCalm(state);
    placeCluster(state);
    state.structures.push({ kind: "fire", x: p.x + 78, y: p.y + 30, t: 3 });
    state.structures.push({ kind: "platform", x: p.x - 190, y: p.y + 58, t: 3 });
    state.structures.push({ kind: "barricade", x: p.x + 190, y: p.y + 66, t: 3 });
    state.structures.push({ kind: "barricade", x: p.x + 150, y: p.y - 78, t: 3 });
    addFloater(state, p.x + 78, p.y - 30, "Built: Fire Ring", "#ffe9a8");
    setStats(state, 88, 54, 3, 1, 5);
  } else if (name === "night") {
    state.cycleT = DAY_SECONDS + DUSK_SECONDS + 55;
    forceRainCalm(state);
    placeCluster(state);
    state.structures.push({ kind: "fire", x: p.x + 55, y: p.y + 30, t: 5 });
    state.creatures.push({ x: p.x + 250, y: p.y + 6, hp: 45, face: -1, hitT: 0, flashT: 0, walkT: 1.2 });
    state.creatures.push({ x: p.x + 470, y: p.y - 130, hp: 45, face: -1, hitT: 0, flashT: 0, walkT: 2.6 });
    setStats(state, 57, 31, 2, 0, 2);
  }
  setCamera(state);
  return state;
}
