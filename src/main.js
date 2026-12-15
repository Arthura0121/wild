import { objective } from "./encounters.js";
import "./theme.css";
import {
  menu,
  settings,
  save,
  tell,
  $,
  escapeMenu,
  loading,
  dismiss,
} from "./menu.js";
import { populate, step, nearby, concealed } from "./simulation.js";
import { points, clamp, distance, bank, width, surface } from "./world.js";
import { sound, audio } from "./audio.js";
let w,
  view,
  client,
  paused = true,
  hidden = false,
  frame = 0,
  last = 0,
  elapsed = 0,
  count = 0,
  fps = 0,
  nextSave = 0,
  intro = 0,
  lost = false;
const keys = new Set(),
  pressed = new Set(),
  touch = { x: 0, z: 0 },
  empty = new Map();
function clearKeys() {
  keys.clear();
  pressed.clear();
  touch.x = touch.z = 0;
  $("pad").firstChild.style.transform = "";
}
function resume() {
  dismiss();
  clearKeys();
  paused = false;
  last = performance.now();
  $("hud").hidden = hidden;
  view.resize();
  if (client) tell("Pause to copy your invite link.");
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(loop);
}
function exit() {
  clearKeys();
  paused = true;
  cancelAnimationFrame(frame);
  view?.dispose();
  client?.close();
  client = w = view = null;
  dismiss();
  $("game").hidden = $("hud").hidden = true;
  $("cover").hidden = false;
  $("note").hidden = true;
  lost = false;
}
function pause() {
  if (!w || paused) return;
  paused = true;
  clearKeys();
  cancelAnimationFrame(frame);
  ui.pause();
}
async function rebuild() {
  loading();
  view?.dispose();
  view = null;
  try {
    const { createView } = await import("./renderer.js");
    view = await createView(w, $("game"), settings);
    view.frame(0, client?.peers || empty);
  } catch (e) {
    console.error(e);
    exit();
    tell("World failed to load. Check your connection and WebGL 2 support.");
  }
}
async function start(world, room = null) {
  sound(settings.sound);
  client = room;
  w = world;
  if (client) w.shared = true;
  populate(w);
  $("call").hidden = !!client || w.mode !== "Free Roam";
  hidden = false;
  intro = world.time + 11;
  nextSave = world.time + 30;
  elapsed = 0;
  fps = count = 0;
  lost = false;
  await rebuild();
  if (!view) return;
  $("cover").hidden = true;
  $("game").hidden = false;
  resume();
}
const ui = menu({
  start,
  world: () => w,
  client: () => client,
  resume,
  exit,
  rebuild,
  lost() {
    lost = true;
    tell("Connection lost. You can keep exploring locally.");
  },
});
$("pause").onclick = pause;
const active = () => view && !paused && w;
const down = (k) => keys.has(k);
function controls(dt) {
  const az = settings.layout === "ZQSD",
    sense = az ? "KeyA" : "KeyQ";
  const right =
    +down("KeyD") -
    down(az ? "KeyQ" : "KeyA") +
    down("ArrowRight") -
    down("ArrowLeft");
  const forward =
    +down(az ? "KeyZ" : "KeyW") -
    down("KeyS") +
    down("ArrowUp") -
    down("ArrowDown");
  view.yaw += (+down("KeyL") - down("KeyJ")) * dt * 1.9;
  return {
    x: right + touch.x,
    z: forward + touch.z,
    yaw: view.yaw,
    jump: pressed.has("Space"),
    up: down("Space"),
    down: down("KeyC"),
    act: pressed.has("KeyE"),
    skill: pressed.has("KeyF"),
    sense: down(sense),
    fast:
      down("ShiftLeft") ||
      down("ShiftRight") ||
      Math.hypot(touch.x, touch.z) > 0.88,
  };
}
function press(k) {
  if (!keys.has(k)) pressed.add(k);
  keys.add(k);
}
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !e.repeat) {
    if (active()) pause();
    else escapeMenu();
    return;
  }
  if (!active()) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (e.repeat) return;
  if (e.code === "KeyM") {
    pause();
    ui.map();
    return;
  }
  if (e.code === "KeyH") {
    $("hud").hidden = hidden = !hidden;
    if (hidden) $("note").hidden = true;
  }
  if (e.code === "KeyV") view.first = !view.first;
  if (e.code === "KeyK" && !client && save(w)) tell("World saved");
  press(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("resize", () => view?.resize());
addEventListener("blur", clearKeys);
const auto = () => {
  if (w && view && !client && w.p.hp > 0) save(w);
};
addEventListener("pagehide", auto);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    auto();
    if (active() && !client) pause();
  }
});
let drag;
const canvas = $("game");
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = e;
};
canvas.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.pointerId || !active()) return;
  view.yaw += (e.clientX - drag.clientX) * 0.005 * settings.sensitivity;
  view.pitch = clamp(
    view.pitch + (e.clientY - drag.clientY) * 0.0035 * settings.sensitivity,
    -0.48,
    1.24,
  );
  drag = e;
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onwheel = (e) => {
  if (active()) view.zoom = clamp(view.zoom + e.deltaY * 0.002, 0.27, 3);
};
const pad = $("pad");
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  pad.onpointermove(e);
};
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  const rect = pad.getBoundingClientRect(),
    x = e.clientX - rect.x - rect.width * 0.5,
    z = rect.y + rect.height * 0.5 - e.clientY,
    s = Math.max(45, Math.hypot(x, z));
  touch.x = x / s;
  touch.z = z / s;
  pad.firstChild.style.transform = `translate(${touch.x * 38}px,${-touch.z * 38}px)`;
};
pad.onlostpointercapture = () => {
  touch.x = touch.z = 0;
  pad.firstChild.style.transform = "";
};
for (const b of $("touch").children) {
  const code = () =>
    b.dataset.key === "KeyQ" && settings.layout === "ZQSD"
      ? "KeyA"
      : b.dataset.key;
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(code());
  };
  b.onlostpointercapture = () => keys.delete(code());
}
function text(el, s) {
  if (el.textContent !== s) el.textContent = s;
}
function hud(sense) {
  const p = w.p,
    minutes = Math.floor(w.hour * 60),
    action = nearby(w);
  text(
    $("time"),
    String(Math.floor(minutes / 60)).padStart(2, "0") +
      ":" +
      String(minutes % 60).padStart(2, "0"),
  );
  text(
    $("conditions"),
    (p.swimming ? "Swimming" : w.weather) +
      (settings.stats ? "  ·  " + fps + " FPS" : ""),
  );
  text(
    $("action"),
    action
      ? "E   " + action.label
      : concealed(w)
        ? "Hidden"
        : p.climb
          ? "Climbing"
          : "",
  );
  text(
    $("help"),
    w.time < intro && w.mode !== "Survival"
      ? `${settings.layout}  Move   ·   Drag  Look   ·   Space  ${w.animal === "falcon" ? "Fly" : "Jump"}   ·   ${settings.layout === "ZQSD" ? "A" : "Q"}  Sense   ·   Esc  Menu`
      : "",
  );
  let message = "",
    markers = "";
  function guide(a, label) {
    const xy = view.project(a),
      d = Math.round(distance(p, a));
    if (xy && xy[0] > 3 && xy[0] < 97 && xy[1] > 5 && xy[1] < 99)
      markers += `<span style="left:${xy[0]}%;top:${xy[1]}%">${label} ${d} m ◇</span>`;
  }
  const event = objective(w, sense);
  let target = points[w.track] || event.target;
  if (event.message) message = event.message;
  if (w.mode === "Scenarios" && !target) {
    if (w.complete) message = "Journey complete";
    else if (w.scenario)
      message = "Silent paws  ·  Catch rats  " + w.caught + "/3";
    else target = points[w.progress];
  }
  if (target) {
    const angle = Math.atan2(target.x - p.x, p.z - target.z) - view.yaw;
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
    message =
      (delta < -0.44 ? "← " : delta > 0.44 ? "→ " : "↑ ") +
      target.name +
      "  ·  " +
      Math.round(distance(p, target)) +
      " m";
    if (
      (!event.target ||
        target !== event.target ||
        sense ||
        distance(p, target) < 6) &&
      !action?.kit
    )
      guide(
        { ...target, y: target.y ?? surface(w, target.x, target.z) + 1 },
        "",
      );
  }
  if (sense) {
    const radius = w.animal === "hound" ? 48 : w.animal === "falcon" ? 68 : 24;
    for (const a of w.fauna)
      if (
        ["rat", "croc", "hound"].includes(a.kind) &&
        a.rest <= 0 &&
        distance(p, a) < radius
      )
        guide(a, a.kind);
    const left = bank(p.z),
      right = left + width(p.z);
    guide(
      {
        x: Math.abs(p.x - left) < Math.abs(p.x - right) ? left : right,
        z: p.z,
        y: 0.6,
      },
      "Water",
    );
  }
  if (client && !target)
    message = lost
      ? "Disconnected  ·  Local play"
      : "Private room  ·  " + (client.peers.size + 1) + "/8";
  text($("objective"), message);
  if ($("markers").innerHTML !== markers) $("markers").innerHTML = markers;
  const v =
    w.mode === "Survival"
      ? ["Health", "Food", "Water", "Stamina"]
          .map(
            (s, i) =>
              `<div>${s}<meter min="0" low="28" max="100" value="${Math.ceil([p.hp, p.food, p.water, p.energy][i])}"></meter></div>`,
          )
          .join("")
      : "";
  if ($("vitals").innerHTML !== v) $("vitals").innerHTML = v;
}
function loop(now) {
  if (!active()) return;
  const duration = Math.max(0.001, (now - last) / 1000);
  last = now;
  const dt = Math.min(0.12, duration);
  const input = controls(dt);
  if (input.skill && w.race && !w.race.active) {
    input.yaw = view.yaw = 0;
    view.pitch = 0.09;
    w.track = null;
  }
  const steps = Math.ceil(dt * 60);
  for (let k = 0; k < steps; k++) {
    step(w, input, dt / steps, hidden ? () => {} : tell);
    input.jump = input.act = input.skill = false;
  }
  pressed.clear();
  audio(w, dt, view.yaw);
  if (client) {
    client.send(w.p);
    if (!lost) w.hour = (6.76 + client.seconds / 135) % 24;
  } else if (w.time >= nextSave) {
    auto();
    nextSave = w.time + 30;
  }
  view.frame(dt, client?.peers || empty);
  elapsed += duration;
  count++;
  if (elapsed >= 1) {
    fps = Math.round(count / elapsed);
    elapsed = count = 0;
    view.adapt(fps);
  }
  if (!hidden) hud(input.sense);
  if (w.p.hp <= 0) {
    paused = true;
    ui.died();
    return;
  }
  frame = requestAnimationFrame(loop);
}
