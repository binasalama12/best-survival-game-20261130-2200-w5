export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const input = {
    held,
    pressed,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    isDown(code) { return held.has(code); },
    wasPressed(code) { return pressed.has(code); },
    endFrame() { pressed.clear(); input.clicked = false; },
  };

  window.addEventListener("keydown", (e) => {
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { held.delete(e.code); });
  window.addEventListener("blur", () => { held.clear(); });

  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener("mousedown", () => { input.clicked = true; pressed.add("Mouse0"); });
  return input;
}
