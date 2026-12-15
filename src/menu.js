import {
  defaults,
  points,
  species,
  starts,
  scenarios,
  weather,
  presets,
  newWorld,
  serialize,
  restore,
} from "./world.js";
import { connect } from "./rooms.js";
import { mapPanel } from "./map.js";
import { icon } from "./icons.js";
import { sound } from "./audio.js";
export const $ = (id) => document.getElementById(id);
const panel = $("panel"),
  overlay = $("overlay");
const read = (k, init) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? init;
  } catch {
    return init;
  }
};
export const settings = {
  graphics: matchMedia("(pointer:coarse)").matches ? "Low" : "High",
  adaptive: true,
  sound: true,
  stats: false,
  sensitivity: 1,
  large: false,
  layout: "WASD",
  ...read("wild.options", {}),
};
let messageTimer, back, opener;
export function tell(msg) {
  $("note").textContent = msg;
  $("note").hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => ($("note").hidden = true), 3300);
}
export const saves = () => read("wild.slots", []);
export function save(world) {
  if (world.p.hp <= 0) return false;
  try {
    const list = saves().filter((x) => x.id !== world.id);
    if (list.length >= 16) {
      tell("Save slots full. Export and delete an older world.");
      return false;
    }
    localStorage.setItem(
      "wild.slots",
      JSON.stringify([JSON.parse(serialize(world)), ...list]),
    );
    return true;
  } catch {
    tell("Storage unavailable. Export this world from the pause menu.");
    return false;
  }
}
function download(w) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([serialize(w)], { type: "application/json" }),
  );
  a.download = "wild-" + w.animal + "-" + w.seed + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function persist() {
  try {
    localStorage.setItem("wild.options", JSON.stringify(settings));
  } catch {}
  $("sound").innerHTML = icon(settings.sound ? "sound" : "mute");
  $("sound").title = settings.sound ? "Mute sound" : "Enable sound";
  $("hud").style.fontSize = settings.large ? "18px" : "14px";
}
const btn = (id, label, main = false) =>
  `<button id="${id}" class="${main ? "primary" : "secondary"}">${label}</button>`;
const select = (label, id, value, options) =>
  `<label>${label}<select id="${id}">${options
    .map((o) => {
      const [v, t] = Array.isArray(o) ? o : [o, o];
      return `<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`;
    })
    .join("")}</select></label>`;
const toggle = (label, id, on) =>
  `<label class="line">${label}<input type="checkbox" id="${id}" ${on ? "checked" : ""}></label>`;
const choose = (animal) =>
  select(
    "Animal",
    "animal",
    animal,
    Object.entries(species).map(([k, v]) => [k, v.name]),
  );
const hours = [
  [6.76, "Dawn"],
  [12, "Midday"],
  [17.2, "Sunset"],
  [22, "Night"],
];
function close() {
  overlay.hidden = true;
  panel.innerHTML = "";
  back = null;
  opener?.focus();
}
function show(title, body, exit = close, heading = "The Nile Valley") {
  if (overlay.hidden) opener = document.activeElement;
  panel.innerHTML = `<button aria-label="Back" class="close" id="back">${icon("close")}</button><small>${heading}</small><h2 id="title">${title}</h2>${body}`;
  back = exit;
  overlay.hidden = false;
  panel.scrollTop = 0;
  $("back").onclick = exit;
  const first = panel.querySelector(".primary") || $("back");
  first.focus({ preventScroll: true });
}
export function escapeMenu() {
  if (back) back();
  return !overlay.hidden;
}
export function loading() {
  show(
    "Entering the valley",
    "<p>Preparing the landscape and wildlife…</p>",
    () => {},
  );
  $("back").hidden = true;
}
export function dismiss() {
  close();
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen)
    document.documentElement
      .requestFullscreen()
      .catch(() => tell("Fullscreen is unavailable in this window."));
  else tell("Use your browser’s fullscreen controls.");
}
export function menu(api) {
  document
    .querySelectorAll("[data-icon]")
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  $("pause").innerHTML = icon("pause");
  $("sunicon").innerHTML = icon("sun");
  persist();
  document.addEventListener("pointerdown", () => sound(settings.sound), {
    once: true,
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !overlay.hidden) {
      const nodes = [
        ...panel.querySelectorAll("button,input,summary,select,a"),
      ].filter((x) => !x.disabled && x.offsetParent);
      if (!nodes.length) return;
      if (e.shiftKey && document.activeElement === nodes[0]) {
        e.preventDefault();
        nodes.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
        e.preventDefault();
        nodes[0].focus();
      }
    }
  });
  $("sound").onclick = () => {
    settings.sound = !settings.sound;
    sound(settings.sound);
    persist();
  };
  $("screen").onclick = fullscreen;
  $("controls").onclick = () => controls(close);
  $("settings").onclick = () => options(close);
  $("multi").onclick = () => multiplayer();
  $("load").onclick = () => library();
  $("play").onclick = () => setup({ ...defaults });
  function setup(cfg) {
    const modes = ["Free Roam", "Survival", "Scenarios"];
    show(
      "New world",
      `<div class="tabs">${modes.map((m) => `<button class="${cfg.mode === m ? "active" : ""}" aria-pressed="${cfg.mode === m}">${m}</button>`).join("")}</div>
 <p>${cfg.mode === "Free Roam" ? "Listen for a kitten in the market, or race above the Nile as a falcon. Hunger and danger are off." : cfg.mode === "Survival" ? "Find food and water. Watch your stamina and keep clear of crocodiles and hounds." : scenarios[cfg.scenario].text}</p>
 ${
   cfg.mode === "Scenarios"
     ? select(
         "Scenario",
         "scenario",
         cfg.scenario,
         scenarios.map((s, i) => [i, s.name]),
       )
     : ""
 }
 <div class="grid">${choose(cfg.animal)}${select("Starting location", "place", cfg.place, Object.keys(starts))}</div>
 <div class="hint" id="skill">${species[cfg.animal].skill}</div>
 <div class="grid">${select("Time of day", "hour", cfg.hour, hours)}${select("Weather", "weather", cfg.weather, weather)}</div>
 <details><summary>World settings</summary><div class="grid"><label>World seed<input id="seed" type="number" min="0" max="999999999" value="${cfg.seed}"></label>
 ${select("Season", "season", cfg.season, ["Harvest", "Inundation"])}
 ${select("Wildlife", "density", cfg.density, [
   [0.5, "Sparse"],
   [1, "Natural"],
   [1.5, "Abundant"],
 ])}
 ${select("Clock speed", "cycle", cfg.cycle, [
   [0, "Fixed"],
   [1, "Normal"],
   [3, "Fast"],
 ])}
 ${
   cfg.mode === "Survival"
     ? select("Difficulty", "difficulty", cfg.difficulty, [
         [0.7, "Gentle"],
         [1, "Natural"],
         [1.4, "Harsh"],
       ])
     : ""
 }</div>
 ${toggle("Village residents", "people", cfg.people)}</details>
 ${btn("start", "Enter world", true)}`,
      close,
      "Ancient Egypt   /   The Nile Valley",
    );
    panel.querySelectorAll(".tabs button").forEach(
      (el) =>
        (el.onclick = () => {
          cfg.mode = el.textContent;
          setup(cfg);
        }),
    );
    panel.querySelectorAll("select,input").forEach(
      (el) =>
        (el.onchange = () => {
          cfg[el.id] =
            el.type === "checkbox"
              ? el.checked
              : typeof defaults[el.id] === "number"
                ? Number(el.value)
                : el.value;
          if (el.id === "animal")
            $("skill").textContent = species[cfg.animal].skill;
          if (el.id === "scenario") setup(cfg);
          if (el.id === "seed")
            cfg.seed = Math.max(
              0,
              Math.min(999999999, Math.round(cfg.seed || 0)),
            );
        }),
    );
    $("start").onclick = () => {
      if (!$("seed").reportValidity()) return;
      api.start(newWorld(cfg));
    };
  }
  function controls(exit) {
    const rows = [
      [settings.layout + " / arrows", "Move relative to camera"],
      ["Drag / J L", "Look around"],
      ["Scroll", "Camera distance"],
      ["Shift", "Sprint"],
      ["Space", "Jump, climb or fly up"],
      ["C", "Stalk, hide or dive"],
      [settings.layout === "ZQSD" ? "A" : "Q", "Track prey & water"],
      ["E", "Interact, catch, eat or drink"],
      ["F", "Free Roam · Call, hunt or toggle flight trial"],
      ["V / H", "Change camera / hide HUD"],
      ["M", "Valley map"],
      ["K / Esc", "Save / pause"],
    ];
    show(
      "Controls",
      rows
        .map(([k, v]) => `<div class="line">${v}<kbd>${k}</kbd></div>`)
        .join("") +
        "<p>On touchscreens, move with the left stick and drag the scene to look around. Hold the up arrow to climb or fly.</p>",
      exit,
      "Field guide",
    );
  }
  function options(exit) {
    const g = settings;
    show(
      "Settings",
      `<div class="grid">${select("Graphics", "graphics", g.graphics, presets)}${select("Movement", "layout", g.layout, ["WASD", "ZQSD"])}
 ${select("Look sensitivity", "sensitivity", g.sensitivity, [
   [0.6, "Slow"],
   [1, "Normal"],
   [1.7, "Fast"],
 ])}</div>
 ${toggle("Adaptive resolution", "adaptive", g.adaptive)}${toggle("Ambient sound", "audio", g.sound)}${toggle("Larger HUD text", "large", g.large)}${toggle("Show frame rate", "stats", g.stats)}
 <div class="bar">${btn("full", "Fullscreen")}${btn("keys", "Controls")}</div>${btn("apply", "Apply settings", true)}`,
      exit,
      "WILD",
    );
    $("full").onclick = fullscreen;
    $("keys").onclick = () => controls(() => options(exit));
    $("apply").onclick = async () => {
      const rebuild = g.graphics !== $("graphics").value;
      Object.assign(g, {
        graphics: $("graphics").value,
        layout: $("layout").value,
        sensitivity: +$("sensitivity").value,
        adaptive: $("adaptive").checked,
        sound: $("audio").checked,
        large: $("large").checked,
        stats: $("stats").checked,
      });
      sound(g.sound);
      persist();
      if (rebuild && api.world()) {
        await api.rebuild();
        if (!api.world()) return;
      }
      exit();
    };
  }
  function library() {
    const list = saves().flatMap((d) => {
      try {
        return [restore(JSON.stringify(d))];
      } catch {
        return [];
      }
    });
    show(
      "Load world",
      `${list.length ? list.map((w, i) => `<div class="save"><div>${species[w.animal].name} · ${w.mode}<time>${new Date(w.saved).toLocaleString()}</time></div>${btn("go" + i, "Load")}${btn("out" + i, "Export")}${btn("del" + i, "Delete")}</div>`).join("") : "<p>Your saved worlds will appear here. Start a new journey or import a WILD save from this device.</p>"}
 <p>Single-player saves are stored in this browser. Export a copy before clearing site data.</p>
 <label>Import world<input type="file" accept=".json" id="file"></label>${btn("create", "New world", true)}`,
      close,
      "Local saves",
    );
    $("create").onclick = () => $("play").click();
    list.forEach((w, i) => {
      $("go" + i).onclick = () => api.start(w);
      $("out" + i).onclick = () => download(w);
      $("del" + i).onclick = () => {
        show(
          "Delete world?",
          `<p>This will remove the ${species[w.animal].name} save from this browser.</p>${btn("confirm", "Delete save", true)}`,
          library,
        );
        $("confirm").onclick = () => {
          localStorage.setItem(
            "wild.slots",
            JSON.stringify(saves().filter((d) => d.id !== w.id)),
          );
          library();
        };
      };
    });
    $("file").onchange = async (e) => {
      try {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 350000) throw Error();
        const w = restore(await file.text());
        w.id = crypto.randomUUID();
        if (save(w)) library();
      } catch {
        tell("This file is not a valid WILD save.");
      }
    };
  }
  function multiplayer(invite = null) {
    const code = invite?.get("room") || "";
    show(
      code ? "Join room" : "Private room",
      `<p>Explore together with up to eight players. You’ll need a running <a href="https://github.com/Arthura0121/wild/blob/main/docs/hosting.md" target="_blank" rel="noopener">WILD room server</a>. Connect only to servers you trust.</p>
 <label>WebSocket server<input type="url" id="address" placeholder="wss://your-server.example" autocomplete="off"></label>
 <div class="grid">${choose("cat")}<label>Room code<input id="code" placeholder="Blank creates a room"></label></div><div class="error" id="error" role="alert"></div>
 ${btn("join", code ? "Join room" : "Create private room", true)}`,
      () => {
        history.replaceState(null, "", location.pathname);
        close();
      },
      "Multiplayer",
    );
    $("address").value = invite?.get("server") || read("wild.server", "");
    $("code").value = code;
    $("code").oninput = () =>
      ($("join").textContent = $("code").value.trim()
        ? "Join room"
        : "Create private room");
    $("join").onclick = async () => {
      const join = $("join"),
        addr = $("address").value.trim(),
        code = $("code").value.trim(),
        animal = $("animal").value;
      if (!addr) {
        $("error").textContent = "Enter the address of a running room server.";
        return;
      }
      join.disabled = true;
      join.textContent = "Connecting…";
      try {
        const client = await connect(addr, code, animal, api.lost);
        if (!join.isConnected) {
          client.close();
          return;
        }
        try {
          localStorage.setItem("wild.server", JSON.stringify(addr));
        } catch {}
        history.replaceState(null, "", location.pathname);
        await api.start(newWorld({ animal, seed: client.seed }), client);
      } catch (e) {
        if (join.isConnected) {
          $("error").textContent = e.message;
          join.disabled = false;
          join.textContent = "Try again";
        }
      }
    };
  }
  const invitation = new URLSearchParams(location.hash.slice(1));
  if (invitation.has("room")) multiplayer(invitation);
  function map() {
    const w = api.world();
    show("Valley map", mapPanel(w), pause, "Landmarks");
    points.forEach(
      (point, i) =>
        ($("poi" + i).onclick = () => {
          w.track = w.track === i ? null : i;
          api.resume();
        }),
    );
  }
  function pause() {
    const w = api.world(),
      client = api.client();
    const exit = () => {
      close();
      api.resume();
    };
    show(
      client ? "Room menu" : "Paused",
      `<p>${species[w.animal].name} · ${w.mode} · ${w.found.length} of ${points.length} landmarks · ${w.caught} rats caught</p>
 ${client ? '<label>Invite link<input readonly id="invite"></label>' + btn("copy", "Copy invitation") : ""}
 ${btn("resume", "Resume", true)}
 <div class="bar">${client ? "" : btn("save", "Save world") + btn("export", "Export")}${btn("options", "Settings")}${btn("guide", "Controls")}</div>
 ${w.mode === "Free Roam" && !client ? `<details><summary>Change conditions</summary><div class="grid">${select("Weather", "weatherEdit", w.weather, weather)}${select("Time of day", "hourEdit", -1, [[-1, "Current"], ...hours])}</div></details>` : ""}
 <div class="bar">${btn("atlas", "Valley map")}${btn("exit", client ? "Leave room" : "Save and exit")}</div>`,
      exit,
      "WILD",
    );
    $("atlas").onclick = map;
    $("resume").onclick = exit;
    $("options").onclick = () => options(pause);
    $("guide").onclick = () => controls(pause);
    if (client) {
      $("invite").value = client.invite;
      $("copy").onclick = async () => {
        try {
          await navigator.clipboard.writeText(client.invite);
          tell("Invitation copied");
        } catch {
          $("invite").select();
          tell("Copy the selected link to invite a friend.");
        }
      };
    } else {
      $("save").onclick = () => {
        if (save(w)) tell("World saved");
      };
      $("export").onclick = () => download(w);
      if ($("weatherEdit")) {
        $("weatherEdit").onchange = (e) => (w.weather = e.target.value);
        $("hourEdit").onchange = (e) => {
          if (+e.target.value >= 0) w.hour = +e.target.value;
        };
      }
    }
    $("exit").onclick = () => {
      if (!client && !save(w)) {
        show(
          "Exit without saving?",
          btn("drop", "Discard changes", true),
          pause,
        );
        $("drop").onclick = () => api.exit();
        return;
      }
      api.exit();
    };
  }
  function died() {
    const w = api.world();
    show(
      "Journey ended",
      `<p>You survived for ${Math.floor(w.time / 60)} minutes and found ${w.found.length} landmarks. Your last local save is still available.</p>${btn("retry", "Start again", true)}<div class="bar">${btn("leave", "Main menu")}</div>`,
      () => api.exit(),
      "Survival",
    );
    $("retry").onclick = () => {
      const cfg = Object.fromEntries(
        Object.keys(defaults).map((k) => [k, w[k]]),
      );
      cfg.hour = 6.76;
      api.exit();
      api.start(newWorld(cfg));
    };
    $("leave").onclick = () => api.exit();
  }
  return { pause, died, map };
}
