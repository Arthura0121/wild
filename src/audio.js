import { clamp, shore, distance } from "./world.js";
let ctx,
  master,
  wind,
  filter,
  buffer,
  next = 0,
  foot = 0;
export function sound(on) {
  if (!on && !ctx) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    filter = ctx.createBiquadFilter();
    filter.frequency.value = 380;
    wind = ctx.createGain();
    wind.gain.value = 0.082;
    source.connect(filter).connect(wind).connect(master);
    source.start();
  }
  if (on) ctx.resume().catch(() => {});
  master.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.03);
}
function note(freq, end, vol, length, pan, delay = 0) {
  const a = freq ? ctx.createOscillator() : ctx.createBufferSource(),
    g = ctx.createGain(),
    stereo = ctx.createStereoPanner(),
    start = ctx.currentTime + delay;
  if (freq) {
    a.frequency.value = freq;
    a.frequency.exponentialRampToValueAtTime(end, start + length);
  } else a.buffer = buffer;
  a.connect(g).connect(stereo).connect(master);
  stereo.pan.value = pan;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  a.start(start);
  a.stop(start + length + 0.01);
}
let cry = 0,
  lastCall,
  lastGate,
  lastStage,
  lastWorld;
function voice(pitch, level, pan) {
  for (let i = 1; i <= 4; i++) {
    const start = ctx.currentTime + 0.02,
      g = ctx.createGain(),
      v = ctx.createOscillator(),
      dir = ctx.createStereoPanner();
    dir.pan.value = pan;
    v.frequency.setValueAtTime(pitch * i * 0.72, start);
    v.frequency.exponentialRampToValueAtTime(pitch * i * 1.09, start + 0.107);
    v.frequency.exponentialRampToValueAtTime(pitch * i * 0.74, start + 0.46);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(level / i, start + 0.073);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.49);
    v.connect(g).connect(dir).connect(master);
    v.start(start);
    v.stop(start + 0.5);
  }
}
export function audio(w, dt, yaw = 0) {
  if (!ctx) return;
  const p = w.p,
    speed = Math.hypot(p.vx, p.vz),
    d = shore(p.x, p.z);
  if (w !== lastWorld) {
    lastWorld = w;
    lastGate = w.race?.gate;
    lastCall = w.callUntil;
    lastStage = w.kit?.stage;
    cry = 1.3;
  }
  if (lastCall !== w.callUntil) {
    lastCall = w.callUntil;
    voice(w.animal === "hound" ? 178 : 519, 0.049, 0);
    cry = 0.58;
  }
  if (w.kit) {
    const k = w.kit;
    cry -= dt;
    const d = distance(p, k);
    if (cry <= 0 && d < 15 && (k.stage !== 3 || k.hunt > 3)) {
      const pan = Math.sin(Math.atan2(k.x - p.x, p.z - k.z) - yaw);
      voice(769, 0.05 * clamp(1 - d / 18), pan);
      cry = 8 + Math.random() * 4;
    }
    if (k.stage !== lastStage) {
      lastStage = k.stage;
      for (const [i, f] of [440, 660, 880].entries())
        note(f, f, 0.055, 0.54, 0, i * 0.116);
    }
  }
  if (w.race && w.race.gate !== lastGate) {
    lastGate = w.race.gate;
    const f = 330 * 2 ** (lastGate / 8);
    note(f, f, 0.083, 0.68, 0);
    note(f * 1.5, f * 1.5, 0.057, 0.48, 0, 0.08);
  }
  const river = clamp(1 - Math.abs(d) * 0.1);
  filter.frequency.setTargetAtTime(
    (w.weather === "Rain" ? 2800 : 310) +
      1800 * river +
      78 * Math.sin(w.time * 0.75),
    ctx.currentTime,
    0.16,
  );
  wind.gain.setTargetAtTime(
    (w.weather === "Sandstorm" ? 0.36 : 0.09) + 0.035 * Math.sin(w.time),
    ctx.currentTime,
    0.15,
  );
  foot -= dt;
  next -= dt;
  if (p.swimming && foot <= 0) {
    foot = 0.36;
    note(0, 0, 0.048, 0.41, 0);
  }
  if (p.grounded && speed > 0.8 && foot <= 0) {
    foot = 0.42 / (1 + speed * 0.31);
    note(0, 0, d < 0 ? 0.07 : 0.021, d < 0 ? 0.27 : 0.088, 0);
  }
  if (next <= 0) {
    next = 4 + Math.random() * 9;
    const f = w.hour < 6 || w.hour > 18 ? 3600 : 1800,
      pan = Math.random() * 2 - 1;
    for (let i = 0; i < 3; i++)
      note(
        f * (1 + Math.random() * 0.22),
        f * (1.4 + Math.random() * 0.4),
        0.037,
        0.19,
        pan,
        i * 0.17,
      );
  }
}

export function flutter() {
  if (!ctx) return;
  for (let i = 0; i < 9; i++)
    note(0, 0, 0.032 * (1 - i / 11), 0.142, i % 2 ? -0.5 : 0.5, i * 0.071);
}
