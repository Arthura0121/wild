import { points, distance, bank, width, clamp } from "./world.js";

// World metres are also map coordinates. North is decreasing Z.
export function mapPanel(w) {
  const edge = Array.from({ length: 110 }, (_, i) => i * 2 - 166);
  const river = edge
    .map((z) => [bank(z), z])
    .concat(
      edge
        .slice()
        .reverse()
        .map((z) => [bank(z) + width(z), z]),
    );
  const buildings = w.blocks
    .map(
      ({ x, z, w, d, type }) =>
        `<rect x="${x - w / 2}" y="${z - d / 2}" width="${w}" height="${d}" fill="${type === "stall" ? "#a56232" : "#785637"}" opacity=".76" />`,
    )
    .join("");
  const regions = points
    .map(
      ({ x, z, name }, i) =>
        `<g transform="translate(${x} ${z})"><circle r="5.25" fill="${w.found.includes(name) ? "#315048" : "#392915"}" stroke="#ffdda2" stroke-width=".67"/><text y="2.45" font-size="7.5" font-weight="700" fill="white" text-anchor="middle">${i + 1}</text></g>`,
    )
    .join("");
  const near = w.p.x >= -92 && w.p.x <= 73 && w.p.z >= -160 && w.p.z <= 42;
  const x = clamp(w.p.x, -92, 73),
    z = clamp(w.p.z, -160, 42);
  const orientation = near ? w.p.yaw : Math.atan2(w.p.x - x, z - w.p.z);
  const player = `<path transform="translate(${x} ${z}) rotate(${(orientation * 180) / Math.PI})" d="M0 -6L4 4 0 2 -4 4Z" fill="#fffbeb" stroke="#211605" stroke-width=".67"/>`;
  return `<div class="atlas"><svg viewBox="-96 -165 173 213" aria-label="Nile settlement and player position" role="img">
 <path fill="#668e86" d="M${river.map(([x, y]) => x + "," + y).join(" L")}Z" />
 ${buildings}${regions}${player}
 <text x="-86" y="-65" fill="#51371e" font-size="8">N ↑</text>
 </svg>
 <div>${points.map((a, i) => `<button id="poi${i}" class="line" aria-pressed="${w.track === i}"><span>${i + 1} · ${a.name}${w.found.includes(a.name) ? " ✓" : ""}</span><span>${Math.round(distance(w.p, a))} m</span></button>`).join("")}</div></div>
 <p>${near ? "The white arrow marks your position." : "You are outside the map. The edge arrow shows your direction from the valley."} Choose a landmark to follow it. Select it again to stop tracking.</p>`;
}
