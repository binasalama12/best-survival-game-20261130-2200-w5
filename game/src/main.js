import { createWorld, stepWorld } from "./world.js";
import { createInput } from "./input.js";
import { drawScene, drawHud, drawTitle, drawGameOver } from "./render.js";
import { stageShot } from "./shots.js";
import { ensureAudio, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const seedParam = parseInt(params.get("seed") || "53", 10);
const shotName = params.get("shot");

const input = createInput(canvas);
let seed = Number.isFinite(seedParam) ? seedParam : 53;
let world = createWorld(seed);
let mode = "title";

if (shotName) {
  stageShot(shotName, world);
  mode = "shot";
  const renderFrozen = () => {
    drawScene(ctx, world);
    drawHud(ctx, world);
    requestAnimationFrame(renderFrozen);
  };
  requestAnimationFrame(renderFrozen);
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;

    if (input.wasPressed("KeyM")) toggleMute();
    if (input.clicked || input.wasPressed("Enter")) ensureAudio();

    if (mode === "title") {
      if (input.wasPressed("Enter") || input.clicked) {
        mode = "play";
        world.started = true;
      }
      drawTitle(ctx, world);
    } else if (mode === "play") {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(world, input, STEP);
        acc -= STEP;
        if (world.over) { mode = "over"; break; }
      }
      drawScene(ctx, world);
      drawHud(ctx, world);
    } else if (mode === "over") {
      if (input.wasPressed("Enter")) {
        seed += 1;
        world = createWorld(seed);
        world.started = true;
        mode = "play";
      }
      drawGameOver(ctx, world);
    }
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
