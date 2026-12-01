import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, PALETTE, NAMES,
  DAY_SECONDS, DUSK_SECONDS, FIRE_LIGHT_RADIUS, GATHER_SECONDS,
} from "./config.js";
import { cyclePhase, dist } from "./world.js";
import { rainIntensity, drawRain } from "./weather.js";
import { isMuted } from "./audio.js";

function lerp(a, b, f) { return a + (b - a) * f; }

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixColor(h1, h2, f) {
  const a = hexRgb(h1), b = hexRgb(h2);
  return "rgb(" + Math.round(lerp(a[0], b[0], f)) + "," + Math.round(lerp(a[1], b[1], f)) + "," + Math.round(lerp(a[2], b[2], f)) + ")";
}

export function skyColors(state) {
  const ph = cyclePhase(state);
  if (ph.name === "day") return { top: PALETTE.skyDay, bottom: "#cfe8bd" };
  if (ph.name === "dusk") {
    const f = ph.f;
    return { top: mixColor(PALETTE.skyDusk, PALETTE.skyNight, f), bottom: mixColor("#8a7a4a", PALETTE.skyNight, f) };
  }
  return { top: PALETTE.skyNight, bottom: "#0d1f12" };
}

export function darknessAmount(state) {
  const ph = cyclePhase(state);
  if (ph.name === "day") return 0;
  if (ph.name === "dusk") return ph.f * 0.82;
  return 0.88;
}

function drawKapok(ctx, n, sx, sy) {
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(sx - 7, sy - 86, 14, 86);
  ctx.fillStyle = "#4a3826";
  ctx.fillRect(sx - 7, sy - 86, 4, 86);
  // roots
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 5, sy - 6); ctx.lineTo(sx - 20, sy + 2);
  ctx.moveTo(sx + 5, sy - 6); ctx.lineTo(sx + 20, sy + 2);
  ctx.stroke();
  // wide flat canopy
  ctx.fillStyle = PALETTE.canopy;
  ctx.beginPath();
  ctx.ellipse(sx, sy - 104, n.big ? 96 : 72, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.canopyLight;
  ctx.beginPath();
  ctx.ellipse(sx - 14, sy - 110, n.big ? 62 : 44, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  if (n.yields <= 0) {
    ctx.fillStyle = "rgba(20,40,22,0.5)";
    ctx.beginPath(); ctx.ellipse(sx, sy - 104, 60, 20, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStoneNode(ctx, n, sx, sy) {
  ctx.fillStyle = PALETTE.stoneDark;
  ctx.beginPath(); ctx.ellipse(sx + 12, sy + 2, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.stone;
  ctx.beginPath(); ctx.ellipse(sx - 6, sy, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c3ccc5";
  ctx.beginPath(); ctx.ellipse(sx - 12, sy - 5, 10, 5, -0.4, 0, Math.PI * 2); ctx.fill();
  if (n.yields <= 0) {
    ctx.fillStyle = "rgba(40,50,42,0.45)";
    ctx.beginPath(); ctx.ellipse(sx, sy, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBananaClump(ctx, n, sx, sy) {
  ctx.strokeStyle = "#4c7a3a";
  ctx.lineWidth = 5;
  for (const off of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(sx + off, sy + 4);
    ctx.quadraticCurveTo(sx + off * 1.4, sy - 26, sx + off * 1.8, sy - 44);
    ctx.stroke();
  }
  // leaf fans
  ctx.strokeStyle = PALETTE.leaf;
  ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const a = -2.6 + i * 0.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 44);
    ctx.quadraticCurveTo(sx + Math.cos(a) * 22, sy - 44 + Math.sin(a) * 16, sx + Math.cos(a) * 40, sy - 40 + Math.sin(a) * 26);
    ctx.stroke();
  }
  if (n.yields > 0) {
    ctx.fillStyle = PALETTE.banana;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(sx + 8 + (i % 2) * 6, sy - 30 + Math.floor(i / 2) * 7, 7, 3.4, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFireRing(ctx, s, sx, sy, t) {
  const flick = 1 + Math.sin(t * 11 + s.x) * 0.12;
  const glow = ctx.createRadialGradient(sx, sy, 6, sx, sy, 90 * flick);
  glow.addColorStop(0, "rgba(255,179,71,0.5)");
  glow.addColorStop(1, "rgba(255,179,71,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, 90 * flick, 0, Math.PI * 2); ctx.fill();
  // stone circle
  ctx.fillStyle = PALETTE.stone;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * 24, sy + Math.sin(a) * 11, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#3a2c1c";
  ctx.fillRect(sx - 14, sy - 3, 28, 5);
  // flame
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(sx - 11, sy);
  ctx.quadraticCurveTo(sx - 8, sy - 22 * flick, sx, sy - 30 * flick);
  ctx.quadraticCurveTo(sx + 8, sy - 22 * flick, sx + 11, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(sx - 5, sy);
  ctx.quadraticCurveTo(sx, sy - 16 * flick, sx + 5, sy);
  ctx.closePath(); ctx.fill();
  // smoke
  ctx.fillStyle = "rgba(200,200,200,0.35)";
  const rise = (t * 14 + s.x) % 30;
  ctx.beginPath(); ctx.arc(sx + 4, sy - 34 - rise, 5 + rise * 0.2, 0, Math.PI * 2); ctx.fill();
}

function drawBarricade(ctx, s, sx, sy) {
  // ground shadow so the barrier sits in the scene
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(sx, sy + 10, 38, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#6b4f2e";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sx - 34, sy + 10); ctx.lineTo(sx + 34, sy - 18);
  ctx.moveTo(sx - 34, sy - 18); ctx.lineTo(sx + 34, sy + 10);
  ctx.moveTo(sx - 32, sy - 3); ctx.lineTo(sx + 32, sy - 3);
  ctx.moveTo(sx - 30, sy + 6); ctx.lineTo(sx + 30, sy - 12);
  ctx.stroke();
  // thorns
  ctx.strokeStyle = "#e6dca6";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 9; i++) {
    const x = sx - 28 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, sy - 10); ctx.lineTo(x + 2, sy - 21);
    ctx.moveTo(x + 3, sy + 6); ctx.lineTo(x + 6, sy - 5);
    ctx.stroke();
  }
  void s;
}

function drawPlatform(ctx, s, sx, sy) {
  // stilts
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(sx - 52, sy - 44, 8, 52);
  ctx.fillRect(sx + 44, sy - 44, 8, 52);
  ctx.fillRect(sx - 6, sy - 44, 7, 52);
  // deck
  ctx.fillStyle = "#8a6b42";
  ctx.fillRect(sx - 64, sy - 54, 128, 12);
  ctx.fillStyle = "#6f5634";
  for (let i = 0; i < 5; i++) ctx.fillRect(sx - 64 + i * 26, sy - 54, 2, 12);
  // leaf roof
  ctx.fillStyle = PALETTE.canopy;
  ctx.beginPath();
  ctx.moveTo(sx - 74, sy - 56);
  ctx.quadraticCurveTo(sx, sy - 104, sx + 74, sy - 56);
  ctx.quadraticCurveTo(sx, sy - 76, sx - 74, sy - 56);
  ctx.fill();
  ctx.fillStyle = PALETTE.canopyLight;
  ctx.beginPath();
  ctx.moveTo(sx - 50, sy - 60);
  ctx.quadraticCurveTo(sx - 6, sy - 90, sx + 40, sy - 62);
  ctx.quadraticCurveTo(sx - 4, sy - 74, sx - 50, sy - 60);
  ctx.fill();
  // ladder
  ctx.strokeStyle = "#5a4630";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + 26, sy - 44); ctx.lineTo(sx + 26, sy + 8);
  ctx.moveTo(sx + 38, sy - 44); ctx.lineTo(sx + 38, sy + 8);
  for (let i = 0; i < 4; i++) { ctx.moveTo(sx + 26, sy - 34 + i * 12); ctx.lineTo(sx + 38, sy - 34 + i * 12); }
  ctx.stroke();
  void s;
}

function drawThornback(ctx, c, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(c.face, 1);
  const bob = Math.sin(c.walkT) * 2;
  // tail
  ctx.strokeStyle = "#b06a2e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-30, -6 + bob);
  ctx.quadraticCurveTo(-48, -14 + bob, -54, 2);
  ctx.stroke();
  // legs
  ctx.fillStyle = "#8a5225";
  for (const lx of [-20, -8, 14, 26]) ctx.fillRect(lx, 4 + (Math.abs(lx) % 3), 6, 14);
  // body
  ctx.fillStyle = c.flashT > 0 ? "#f2e3c8" : "#b06a2e";
  ctx.beginPath();
  ctx.ellipse(0, -6 + bob, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // stripes
  ctx.strokeStyle = "#3a2415";
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const x = -18 + i * 11;
    ctx.beginPath();
    ctx.moveTo(x, -19 + bob);
    ctx.lineTo(x + 3, -2 + bob);
    ctx.stroke();
  }
  // thorn ridge
  ctx.fillStyle = "#2e1c0e";
  for (let i = 0; i < 6; i++) {
    const x = -24 + i * 9;
    ctx.beginPath();
    ctx.moveTo(x, -18 + bob);
    ctx.lineTo(x + 4, -30 + bob);
    ctx.lineTo(x + 8, -17 + bob);
    ctx.closePath(); ctx.fill();
  }
  // head
  ctx.fillStyle = c.flashT > 0 ? "#f2e3c8" : "#b06a2e";
  ctx.beginPath(); ctx.ellipse(36, -10 + bob, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -18 + bob); ctx.lineTo(31, -27 + bob); ctx.lineTo(35, -19 + bob);
  ctx.moveTo(38, -19 + bob); ctx.lineTo(42, -27 + bob); ctx.lineTo(45, -17 + bob);
  ctx.fill();
  // glowing amber eyes
  ctx.fillStyle = "#ffcf4d";
  ctx.beginPath(); ctx.arc(40, -12 + bob, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff6c8";
  ctx.beginPath(); ctx.arc(40, -12 + bob, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // hp bar
  if (c.hp < 45) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(sx - 26, sy - 48, 52, 6);
    ctx.fillStyle = "#e05252";
    ctx.fillRect(sx - 25, sy - 47, 50 * Math.max(0, c.hp / 45), 4);
  }
}

function drawPlayer(ctx, p, sx, sy) {
  const bob = Math.sin(p.walkT) * 2.2;
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(0, 16, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  // legs
  ctx.fillStyle = "#3d3226";
  const step = Math.sin(p.walkT) * 5;
  ctx.fillRect(-8 + step * 0.5, 4, 6, 12);
  ctx.fillRect(3 - step * 0.5, 4, 6, 12);
  // poncho
  ctx.fillStyle = p.hurtT > 0 ? "#d96a5a" : PALETTE.poncho;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(15, 6);
  ctx.lineTo(6, 9);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 9);
  ctx.lineTo(-15, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.ponchoDark;
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(15, 6); ctx.lineTo(7, 6); ctx.lineTo(2, -14);
  ctx.closePath(); ctx.fill();
  // head + hood
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath(); ctx.arc(0, -30, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ponchoDark;
  ctx.beginPath(); ctx.arc(0, -33, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-9, -34, 18, 3);
  // eyes face direction
  ctx.fillStyle = "#1d1408";
  ctx.beginPath(); ctx.arc(3 * p.face, -29, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // swing arc / machete
  if (p.swingT > 0) {
    const f = 1 - p.swingT / 0.28;
    const a = -1.2 + f * 2.0;
    ctx.save();
    ctx.translate(sx, sy - 8);
    ctx.scale(p.face, 1);
    ctx.rotate(a);
    ctx.strokeStyle = "#cfd6d2";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(40, -6);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, 46, -0.5, 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawScene(ctx, state) {
  const camX = state.camX, camY = state.camY;
  const sky = skyColors(state);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const dark = darknessAmount(state);

  // ground
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const pt of state.patches) {
    const sx = pt.x - camX, sy = pt.y - camY;
    if (sx < -140 || sy < -140 || sx > VIEW_W + 140 || sy > VIEW_H + 140) continue;
    ctx.fillStyle = PALETTE.undergrowth;
    ctx.beginPath(); ctx.ellipse(sx, sy, pt.r, pt.r * 0.55, pt.s * 2, 0, Math.PI * 2); ctx.fill();
  }
  // fallen-leaf speckles
  ctx.fillStyle = "#6d8a3f";
  for (const sp of state.speckles) {
    const sx = sp.x - camX, sy = sp.y - camY;
    if (sx < -10 || sy < -10 || sx > VIEW_W + 10 || sy > VIEW_H + 10) continue;
    ctx.fillRect(sx, sy, 4, 2);
  }
  // world border canopy wall
  ctx.fillStyle = PALETTE.canopy;
  ctx.fillRect(0 - camX - 40, 0 - camY - 40, WORLD_W + 80, 44);
  ctx.fillRect(0 - camX - 40, WORLD_H - camY - 4, WORLD_W + 80, 44);
  ctx.fillRect(0 - camX - 40, 0 - camY - 40, 44, WORLD_H + 80);
  ctx.fillRect(WORLD_W - camX - 4, 0 - camY - 40, 44, WORLD_H + 80);

  // shade zones (soft dark ellipses)
  for (const z of state.shadeZones) {
    const sx = z.x - camX, sy = z.y + 40 - camY;
    if (sx < -160 || sy < -160 || sx > VIEW_W + 160 || sy > VIEW_H + 160) continue;
    ctx.fillStyle = PALETTE.shade;
    ctx.beginPath(); ctx.ellipse(sx, sy, z.r, z.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  // drops
  for (const d of state.drops) {
    const sx = d.x - camX, sy = d.y - camY;
    ctx.fillStyle = PALETTE.banana;
    ctx.beginPath(); ctx.ellipse(sx, sy, 8, 4, 0.6, 0, Math.PI * 2); ctx.fill();
  }

  // structures behind entities first: platforms
  const drawables = [];
  for (const s of state.structures) drawables.push({ y: s.y, kind: "s", obj: s });
  for (const n of state.nodes) drawables.push({ y: n.y, kind: "n", obj: n });
  for (const c of state.creatures) drawables.push({ y: c.y, kind: "c", obj: c });
  drawables.push({ y: state.player.y, kind: "p", obj: state.player });
  drawables.sort((a, b) => a.y - b.y);

  for (const d of drawables) {
    const o = d.obj;
    const sx = o.x - camX, sy = o.y - camY;
    if (sx < -180 || sy < -220 || sx > VIEW_W + 180 || sy > VIEW_H + 220) continue;
    if (d.kind === "n") {
      if (o.kind === "kapok") drawKapok(ctx, o, sx, sy);
      else if (o.kind === "stone") drawStoneNode(ctx, o, sx, sy);
      else drawBananaClump(ctx, o, sx, sy);
    } else if (d.kind === "s") {
      if (o.kind === "fire") drawFireRing(ctx, o, sx, sy, state.time);
      else if (o.kind === "barricade") drawBarricade(ctx, o, sx, sy);
      else drawPlatform(ctx, o, sx, sy);
    } else if (d.kind === "c") {
      drawThornback(ctx, o, sx, sy);
    } else {
      drawPlayer(ctx, o, sx, sy);
    }
  }

  // gather progress ring
  const p = state.player;
  if (p.gatherNode && p.gatherT > 0) {
    const need = state.inv.machete ? GATHER_SECONDS / 2 : GATHER_SECONDS;
    const sx = p.x - camX, sy = p.y - camY - 52;
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(sx, sy, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(sx, sy, 13, -Math.PI / 2, -Math.PI / 2 + (p.gatherT / need) * Math.PI * 2); ctx.stroke();
  }
  // gather hint
  if (p.gatherNode && p.gatherT === 0) {
    const n = p.gatherNode;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    const label = "Hold E: gather";
    ctx.fillRect(n.x - camX - 52, n.y - camY - 78, 104, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, n.x - camX, n.y - camY - 64);
  }

  // particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - camX - pt.size / 2, pt.y - camY - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // rain streaks + dimming
  const inten = rainIntensity(state);
  if (inten > 0.02) {
    ctx.fillStyle = "rgba(20,40,50," + (0.18 * inten).toFixed(3) + ")";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawRain(ctx, state, camX, camY);

  // night darkness with light cut-outs (offscreen mask so overlapping lights merge)
  if (dark > 0.03) {
    if (!drawScene.mask) {
      drawScene.mask = document.createElement("canvas");
      drawScene.mask.width = VIEW_W;
      drawScene.mask.height = VIEW_H;
    }
    const mctx = drawScene.mask.getContext("2d");
    mctx.clearRect(0, 0, VIEW_W, VIEW_H);
    mctx.globalCompositeOperation = "source-over";
    mctx.fillStyle = "rgba(4,10,6," + dark.toFixed(3) + ")";
    mctx.fillRect(0, 0, VIEW_W, VIEW_H);
    mctx.globalCompositeOperation = "destination-out";
    const cut = (x, y, r) => {
      const g = mctx.createRadialGradient(x, y, r * 0.25, x, y, r);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.75, "rgba(0,0,0,0.9)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      mctx.fillStyle = g;
      mctx.beginPath(); mctx.arc(x, y, r, 0, Math.PI * 2); mctx.fill();
    };
    cut(p.x - camX, p.y - camY, 105);
    for (const s of state.structures) {
      if (s.kind === "fire") cut(s.x - camX, s.y - camY, FIRE_LIGHT_RADIUS);
    }
    ctx.drawImage(drawScene.mask, 0, 0);
    // warm fire glow tint
    for (const s of state.structures) {
      if (s.kind !== "fire") continue;
      const g = ctx.createRadialGradient(s.x - camX, s.y - camY, 8, s.x - camX, s.y - camY, FIRE_LIGHT_RADIUS);
      g.addColorStop(0, "rgba(255,179,71,0.20)");
      g.addColorStop(1, "rgba(255,179,71,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s.x - camX, s.y - camY, FIRE_LIGHT_RADIUS, 0, Math.PI * 2); ctx.fill();
    }
    // moonlight pass: creature silhouettes + glowing eyes stay readable in the dark
    if (dark > 0.4) {
      for (const c of state.creatures) {
        const sx = c.x - camX, sy = c.y - camY;
        if (sx < -80 || sy < -80 || sx > VIEW_W + 80 || sy > VIEW_H + 80) continue;
        ctx.globalAlpha = 0.5;
        drawThornback(ctx, c, sx, sy);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#ffcf4d";
        ctx.beginPath(); ctx.arc(sx + 40 * c.face, sy - 12 + Math.sin(c.walkT) * 2, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff6c8";
        ctx.beginPath(); ctx.arc(sx + 40 * c.face, sy - 12 + Math.sin(c.walkT) * 2, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      // moon + stars through canopy gaps
      ctx.fillStyle = "rgba(255,255,240,0.75)";
      for (let i = 0; i < 36; i++) {
        const sx = (i * 173 + 41) % VIEW_W, sy = (i * 97 + 23) % 200;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.fillStyle = "#eef2d8";
      ctx.beginPath(); ctx.arc(1050, 84, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0a1810";
      ctx.beginPath(); ctx.arc(1040, 76, 20, 0, Math.PI * 2); ctx.fill();
    }
  }

  // floaters
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillText(f.text, f.x - camX + 1, f.y - camY + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - camX, f.y - camY);
  }
  ctx.globalAlpha = 1;

  if (p.hurtT > 0) {
    ctx.fillStyle = "rgba(200,40,30," + (p.hurtT * 0.9).toFixed(2) + ")";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  void dist; void DAY_SECONDS; void DUSK_SECONDS;
}

function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x - 4, y - 4, w + 8, 30);
  ctx.fillStyle = "#2b2b2b";
  ctx.fillRect(x, y + 8, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 8, w * Math.max(0, Math.min(1, frac)), 12);
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label + " " + value, x, y + 6);
}

export function drawHud(ctx, state) {
  const p = state.player;
  bar(ctx, 18, 16, 210, p.hp / 100, "#e05252", "HEALTH", Math.ceil(p.hp));
  bar(ctx, 18, 52, 210, p.hunger / 100, "#f08c2e", "HUNGER", Math.ceil(p.hunger));

  // day disc top-right
  const cx = VIEW_W - 52, cy = 52;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.fill();
  const ph = cyclePhase(state);
  ctx.fillStyle = ph.name === "night" ? "#dfe8c8" : ph.name === "dusk" ? "#f2a65a" : "#ffe97a";
  ctx.beginPath(); ctx.arc(cx, cy - 4, 15, 0, Math.PI * 2); ctx.fill();
  if (ph.name === "night") {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath(); ctx.arc(cx + 7, cy - 9, 12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Day " + state.day, cx, cy + 30);
  if (rainIntensity(state) > 0.1) {
    ctx.font = "bold 12px sans-serif";
    ctx.fillStyle = "#bfe3f2";
    ctx.fillText("RAIN", cx, cy + 46);
  }

  // inventory slots bottom-center
  const slots = [
    { label: NAMES.wood, count: state.inv.wood, color: "#a97c50", key: "" },
    { label: NAMES.stone, count: state.inv.stone, color: "#9aa39c", key: "" },
    { label: NAMES.food, count: state.inv.food, color: "#f2d24b", key: "Q eat" },
    { label: "Fire Ring", count: null, color: PALETTE.fire, key: "1" },
    { label: "Barricade", count: null, color: "#8a6b42", key: "2" },
    { label: state.inv.machete ? "Machete" : "Platform", count: null, color: "#cfd6d2", key: "3/4" },
  ];
  const sw = 86, gap = 8, total = slots.length * sw + (slots.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  const y = VIEW_H - 76;
  ctx.textAlign = "center";
  for (const s of slots) {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x, y, sw, 62);
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, sw - 1, 61);
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(x + sw / 2, y + 20, 10, 0, Math.PI * 2); ctx.fill();
    ctx.font = "bold 12px sans-serif";
    ctx.fillStyle = "#ffffff";
    const text = s.count === null ? s.label : s.label + " x" + s.count;
    ctx.fillText(text, x + sw / 2, y + 46);
    if (s.key) {
      ctx.font = "10px sans-serif";
      ctx.fillStyle = "#cfd8cc";
      ctx.fillText(s.key, x + sw / 2, y + 58);
    }
    x += sw + gap;
  }

  // controls hint bottom-left
  ctx.font = "12px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(10, VIEW_H - 108, 300, 30);
  ctx.fillStyle = "#e6f0e2";
  ctx.fillText("WASD move - E gather - J/click attack - M mute" + (isMuted() ? " (muted)" : ""), 16, VIEW_H - 88);
}

export function drawTitle(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = "rgba(4,14,7,0.62)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#d8ffb0";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText(NAMES.title, VIEW_W / 2, 250);
  ctx.fillStyle = "#ffffff";
  ctx.font = "22px sans-serif";
  ctx.fillText("Ilya the trail-keeper must survive the deep rainforest.", VIEW_W / 2, 300);
  ctx.font = "18px sans-serif";
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("Gather hardwood, stone and bananas. Build a fire before dark.", VIEW_W / 2, 336);
  ctx.fillText("Thornbacks stalk at night - firelight, platforms and deep shade keep you safe.", VIEW_W / 2, 366);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("Press Enter or click to start", VIEW_W / 2, 440);
  ctx.font = "15px sans-serif";
  ctx.fillStyle = "#cfd8cc";
  ctx.fillText("WASD move - E gather - Q eat bananas - J attack - 1 Fire - 2 Barricade - 3 Platform - 4 Machete", VIEW_W / 2, 480);
}

export function drawGameOver(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = "rgba(10,4,4,0.7)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff9a8a";
  ctx.font = "bold 58px sans-serif";
  ctx.fillText("The Thornwood Claims Another", VIEW_W / 2, 280);
  ctx.fillStyle = "#ffffff";
  ctx.font = "24px sans-serif";
  ctx.fillText("Days survived: " + state.daysSurvived, VIEW_W / 2, 340);
  ctx.font = "bold 20px sans-serif";
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("Press Enter to try again", VIEW_W / 2, 410);
}
