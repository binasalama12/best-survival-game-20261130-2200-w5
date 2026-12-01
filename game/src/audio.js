let ctx = null;
let muted = false;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
  } catch (e) { /* silent */ }
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  try {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch (e) { /* silent */ }
}

export function playChop() { tone(180, 0.09, "square", 0.06, 90); }
export function playPickup() { tone(520, 0.1, "sine", 0.07, 760); }
export function playHit() { tone(120, 0.14, "sawtooth", 0.09, 60); }
export function playEat() { tone(300, 0.16, "sine", 0.07, 420); }
export function playBuild() { tone(240, 0.2, "triangle", 0.09, 360); }
export function playSting() { tone(880, 0.3, "sawtooth", 0.08, 220); }
