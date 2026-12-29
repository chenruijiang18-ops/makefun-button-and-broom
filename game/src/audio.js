// Button & Broom — all sound is synthesised live: granite rumble, the
// clack of a take-out, broom swish, crowd swell. No audio files, offline.

let ctx = null;
let muted = false;
let rumble = null;

export function toggleMute() { muted = !muted; if (muted) stopRumble(); return muted; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function playClick() {
  if (muted || !ensure()) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = 660; o.type = "triangle";
  g.gain.setValueAtTime(0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.1);
}

// Granite on pebble: filtered noise whose gain follows the stone's speed.
export function startRumble() {
  if (muted || !ensure() || rumble) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2); src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 320;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  rumble = { src, gain, filter };
}

export function setRumble(speed, sweeping) {
  if (!rumble) return;
  const t = ctx.currentTime;
  rumble.gain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  rumble.filter.frequency.setTargetAtTime(240 + speed * 0.7 + (sweeping ? 500 : 0), t, 0.08);
}

export function stopRumble() {
  if (!rumble) return;
  const { src, gain } = rumble; rumble = null;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 220);
}

export function playClack(force) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.12);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 1900; filter.Q.value = 6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.5, 0.1 + force / 700), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.frequency.value = 240; o.type = "sine";
  og.gain.setValueAtTime(Math.min(0.2, force / 1600), t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
}

export function playCheer(big) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(1.6);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 900; filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(big ? 0.22 : 0.12, t + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export function playWhistle() {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(2200, t);
  o.frequency.linearRampToValueAtTime(2600, t + 0.16);
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22);
}
