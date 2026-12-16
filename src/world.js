export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function random(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const bank = (z) =>
  12 + 3.7 * Math.sin(z * 0.047) + 1.7 * Math.sin(z * 0.125);
export const width = (z) => 33 + 5 * Math.cos(z * 0.052);
export function shore(x, z) {
  const a = x - bank(z);
  return Math.max(-a, a - width(z));
}
export function ground(x, z, seed = 0) {
  const d = shore(x, z);
  const t = seed % 971;
  const dunes =
    4 * Math.sin(x * 0.064 + t) * Math.cos(z * 0.046) +
    2.5 * Math.sin((x + z) * 0.12) +
    1.4 * Math.cos((x - 2 * z) * 0.078);
  const high = clamp((d - 51) / 49);
  return (
    Math.max(-2.2, Math.min(1.25, d * 0.36)) +
    clamp(d * 0.65) *
      (0.043 * Math.sin(x * 1.3 + z * 0.4) +
        0.046 * Math.cos(z * 0.84 + x * 0.2) +
        0.12 * Math.sin((x + z) * 0.37)) +
    high * (9 + dunes)
  );
}
export const points = [
  { name: "Market of dates", x: 0, z: -13 },
  { name: "Reed landing", x: 10, z: -4 },
  { name: "Temple of dawn", x: -3, z: -43 },
  { name: "Palm gardens", x: -19, z: 21 },
  { name: "The west pyramid", x: -61, z: -138 },
];
export const starts = {
  Rooftops: [0, 2.35],
  Market: [0, -8],
  Riverbank: [9, -3],
  "Palm gardens": [-19, 21],
};
export const species = {
  cat: {
    name: "Nile cat",
    speed: 3.2,
    run: 6.7,
    jump: 5.22,
    height: 0.47,
    view: 2.34,
    skill: "Scale walls and stalk rats. Hold Space against a wall to climb.",
  },
  hound: {
    name: "Desert hound",
    speed: 4.1,
    run: 10.5,
    jump: 4.18,
    height: 0.81,
    view: 3.5,
    skill: "Sprint after prey and pick up scents from farther away.",
  },
  falcon: {
    name: "Peregrine falcon",
    speed: 7,
    run: 16,
    jump: 4,
    height: 0.35,
    view: 3.6,
    skill: "Hold Space to climb into the sky. Hold C to dive or land.",
  },
};
export const scenarios = [
  {
    name: "The sun road",
    text: "Visit the market, the reed landing and the temple of dawn. Follow the gold marker.",
  },
  {
    name: "Silent paws",
    text: "Catch three rats. Use your sense key to track them, stalk with C and press E at close range.",
  },
];
export const presets = ["Low", "Medium", "High", "Ultra", "Cinematic"];
export const weather = ["Clear", "Haze", "Rain", "Sandstorm"];
export const defaults = {
  mode: "Free Roam",
  animal: "cat",
  place: "Rooftops",
  scenario: 0,
  hour: 6.76,
  weather: "Clear",
  seed: 2417,
  density: 1,
  difficulty: 1,
  season: "Harvest",
  cycle: 1,
  people: true,
};
export function settlement(seed) {
  const r = random(seed),
    blocks = [];
  function add(x, z, w, d, y, type = "house") {
    blocks.push({ x, z, w, d, y, type });
  }
  add(0, 4, 6.2, 6, 5.8);
  add(-6.5, 3, 5.1, 6, 4.9);
  add(-5.7, -3, 4.4, 4.6, 4.45);
  add(5.8, 3.4, 4, 5.5, 4.6);
  for (let i = -6; i < 5; i++)
    for (let j = -5; j <= 0; j++) {
      const x = j * 7.65 + 1.2 * r(),
        z = i * 7.35 + r();
      if (
        (x > -12 && z > -7 && z < 9) ||
        (j === 0 && i <= 0) ||
        (z > 11 && x < -11) ||
        (i <= -5 && x > -17) ||
        r() < 0.13
      )
        continue;
      add(x, z, 4.5 + r() * 2, 4.9 + r() * 1.5, 3.9 + r() * 2.7);
    }
  for (const z of [-6, -13, -20, -27]) {
    add(-3.6, z, 2.9, 4.2, 3.55, "stall");
    add(3.5, z - 1, 2.8, 4.3, 3.6, "stall");
  }
  for (const x of [-9, 3]) add(x, -47, 8.5, 5, 13, "pylon");
  add(-3, -62, 17, 9, 10, "pylon");
  for (const z of [-54, -58, -38, -32])
    for (const x of [-7, 1]) add(x, z, 1.23, 1.23, 8, "pillar");
  for (const [x, z, h] of [
    [-61, -138, 38],
    [-113, -151, 50],
    [-170, -150, 28],
    [104, -201, 45],
    [164, -187, 31],
  ])
    add(x, z, h * 1.57, h * 1.57, h, "pyramid");
  return blocks;
}
export function surface(w, x, z, level = 10000, pad = 0.08) {
  let top = ground(x, z, w.seed);
  for (const o of w.blocks) {
    const a = Math.abs(x - o.x) - pad,
      b = Math.abs(z - o.z) - pad;
    if (
      a > o.w / 2 ||
      b > o.d / 2 ||
      (o.type === "stall" && level < o.y - 0.28)
    )
      continue;
    const h =
      o.type === "pyramid" ? o.y * (1 - (2 * Math.max(a, b)) / o.w) : o.y;
    top = Math.max(h, top);
  }
  return top;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function newWorld(config = {}) {
  const opt = { ...defaults, ...config };
  const [x, z] = starts[opt.place];
  const w = {
    ...opt,
    version: 1,
    id: crypto.randomUUID(),
    blocks: settlement(opt.seed),
    time: 0,
    found: [],
    caught: 0,
    drinks: 0,
    progress: 0,
    complete: false,
    fauna: [],
    eaten: {},
    changes: 0,
  };
  w.p = {
    x,
    z,
    y: surface(w, x, z),
    yaw: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    hp: 100,
    food: 85,
    water: 80,
    energy: 100,
    grounded: true,
  };
  return w;
}
export function serialize(w) {
  const { blocks, ...data } = w;
  return JSON.stringify({ ...data, saved: Date.now() });
}
export function restore(data) {
  const w = JSON.parse(data);
  const finite = (x, limit = 1e6) => Number.isFinite(x) && Math.abs(x) < limit;
  if (
    w?.version !== 1 ||
    typeof w.animal !== "string" ||
    typeof w.place !== "string" ||
    !Object.hasOwn(species, w.animal) ||
    !Object.hasOwn(starts, w.place) ||
    !weather.includes(w.weather) ||
    !["Free Roam", "Survival", "Scenarios"].includes(w.mode) ||
    !["Harvest", "Inundation"].includes(w.season) ||
    ![0, 1].includes(w.scenario) ||
    ![0.5, 1, 1.5].includes(w.density) ||
    ![0, 1, 3].includes(w.cycle) ||
    ![0.7, 1, 1.4].includes(w.difficulty) ||
    !finite(w.hour) ||
    !finite(w.seed, 1e10) ||
    !finite(w.time, 1e10) ||
    !finite(w.caught) ||
    !finite(w.p?.landing ?? 0, 2) ||
    !finite(w.p?.splash ?? 0, 2) ||
    !Number.isInteger(w.progress) ||
    w.progress < 0 ||
    w.progress > 3 ||
    (w.track != null && (!Number.isInteger(w.track) || !points[w.track])) ||
    typeof w.people !== "boolean" ||
    !Number.isInteger(w.seed) ||
    w.seed < 0 ||
    w.hour < 0 ||
    w.hour >= 24 ||
    w.time < 0 ||
    w.caught < 0 ||
    w.changes < 0 ||
    !finite(w.drinks) ||
    !finite(w.changes) ||
    !finite(w.saved, 1e14) ||
    typeof w.id !== "string" ||
    !/^[-0-9a-f]{36}$/.test(w.id) ||
    !Array.isArray(w.fauna) ||
    w.fauna.length > 150 ||
    !Array.isArray(w.found) ||
    !w.found.every((n) => points.some((p) => p.name === n)) ||
    !w.eaten ||
    typeof w.eaten !== "object" ||
    ![
      "x",
      "y",
      "z",
      "yaw",
      "vy",
      "vx",
      "vz",
      "hp",
      "food",
      "water",
      "energy",
    ].every((k) => finite(w.p?.[k], 1e8))
  )
    throw Error("Invalid WILD save");
  for (const a of w.fauna)
    if (
      !["rat", "hound", "croc", "falcon", "human"].includes(a.kind) ||
      ![
        "x",
        "y",
        "z",
        "yaw",
        "timer",
        "fear",
        "speed",
        "hunger",
        "bold",
        "homeX",
        "homeZ",
        "rest",
        "memory",
      ].every((k) => finite(a[k], 1e8))
    )
      throw Error("Invalid wildlife");
  if (
    w.fruit !== undefined &&
    (!Array.isArray(w.fruit) ||
      w.fruit.length > 32 ||
      w.fruit.some(
        (f) =>
          !["x", "y", "z", "vx", "vy", "vz", "rx", "rz"].every((k) =>
            finite(f?.[k], 1e8),
          ),
      ))
  )
    throw Error("Invalid fruit");
  // Earlier saves have no encounter data. populate() supplies their defaults.
  const k = w.kit,
    r = w.race;
  if (
    k !== undefined &&
    (!k ||
      w.mode !== "Free Roam" ||
      w.animal === "falcon" ||
      ![0, 1, 2, 3].includes(k.stage) ||
      (k.meal !== undefined && !["fish", "rat"].includes(k.meal)) ||
      !["x", "y", "z", "yaw"].every((a) => finite(k[a], 1e8)) ||
      !finite(k.hunt ?? 0, 10) ||
      !finite(k.eating ?? 0, 10))
  )
    throw Error("Invalid companion");
  if (
    r !== undefined &&
    (!r ||
      w.mode !== "Free Roam" ||
      w.animal !== "falcon" ||
      !Number.isInteger(r.gate) ||
      r.gate < 0 ||
      r.gate > 8 ||
      (r.active && r.gate === 8) ||
      typeof r.active !== "boolean" ||
      !finite(r.elapsed, 1e10) ||
      r.elapsed < 0 ||
      !finite(r.best, 1e10) ||
      r.best < 0)
  )
    throw Error("Invalid flight trial");
  if (w.callUntil !== undefined && !finite(w.callUntil, 1e10))
    throw Error("Invalid call");
  delete w.shared;
  w.complete = w.progress === 3;
  w.blocks = settlement(w.seed);
  return w;
}
