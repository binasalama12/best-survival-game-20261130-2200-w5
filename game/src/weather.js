import { createRng } from "./rng.js";

export const RAIN_CALM_SECONDS = 24;
export const RAIN_BURST_SECONDS = 16;
export const RAIN_CYCLE_SECONDS = RAIN_CALM_SECONDS + RAIN_BURST_SECONDS;

export function createRain(seed) {
  const rng = createRng(seed * 7919 + 17);
  const drops = [];
  for (let i = 0; i < 90; i++) {
    drops.push({ x: rng() * 1280, y: rng() * 720, speed: 620 + rng() * 260, len: 14 + rng() * 14 });
  }
  return { t: 0, drops, phaseOffset: 0 };
}

export function stepRain(state, dt) {
  state.rain.t += dt;
  const inten = rainIntensity(state);
  if (inten > 0.02) {
    for (const d of state.rain.drops) {
      d.y += d.speed * dt;
      d.x -= 90 * dt;
      if (d.y > 730) { d.y = -20; d.x = (d.x + 137) % 1300; }
    }
  }
}

export function rainIntensity(state) {
  const t = (state.rain.t + state.rain.phaseOffset) % RAIN_CYCLE_SECONDS;
  if (t < RAIN_CALM_SECONDS) return 0;
  const bt = (t - RAIN_CALM_SECONDS) / RAIN_BURST_SECONDS;
  if (bt < 0.15) return bt / 0.15;
  if (bt > 0.85) return (1 - bt) / 0.15;
  return 1;
}

export function forceRainBurst(state) {
  state.rain.phaseOffset = 0;
  state.rain.t = RAIN_CALM_SECONDS + 3;
}

export function forceRainCalm(state) {
  state.rain.phaseOffset = 0;
  state.rain.t = 5;
}

export function drawRain(ctx, state, camX, camY) {
  const inten = rainIntensity(state);
  if (inten <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = "rgba(190,225,235," + (0.55 * inten).toFixed(3) + ")";
  ctx.lineWidth = 2;
  ctx.beginPath();
  const count = Math.floor(state.rain.drops.length * inten);
  for (let i = 0; i < count; i++) {
    const d = state.rain.drops[i];
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + d.len);
  }
  ctx.stroke();
  // puddle sheen on the ground
  ctx.fillStyle = "rgba(170,210,220," + (0.10 * inten).toFixed(3) + ")";
  const puddles = [[180, 520], [620, 300], [1020, 560], [420, 140], [880, 180]];
  for (const [px, py] of puddles) {
    ctx.beginPath();
    ctx.ellipse(px, py, 70, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  void camX; void camY;
}
