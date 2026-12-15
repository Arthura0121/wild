import { clamp, shore } from "./world.js";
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
export function audio(w, dt) {
  if (!ctx) return;
  const p = w.p,
    speed = Math.hypot(p.vx, p.vz),
    d = shore(p.x, p.z);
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
