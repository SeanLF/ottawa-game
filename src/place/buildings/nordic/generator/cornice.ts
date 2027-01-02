import type { Site } from "./build-site.ts";
import { hexOf, shaded, tintOf, trimSlot } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import type { Roof } from "./roof.ts";
import { COPING, eavesDrop } from "./roof.ts";
import { BRACKET, DENTILS } from "./trim-pieces.ts";

const RICH = 0.2;
const MANSARD = 0.32;
const PITCH = 0.7;
const END = 0.12;
const SOFFIT = 0.07;
const FRIEZE = 0.74;
const SHORT_FRIEZE = 0.36;
const neighbours = (side: number) => [(side + 1) % 4, (side + 3) % 4];
function trimOf({ b }: Site) {
  const slot = trimSlot(b.colours.trim);
  return { slot, tint: tintOf(slot, b.colours.trim) };
}
export const crownOf = (o: number): Spot[] =>
  o > RICH
    ? [
        [0, 0],
        [o - SOFFIT, 0],
        [o - SOFFIT, 0.08],
        [o, 0.19],
        [o, COPING],
      ]
    : [
        [0, 0],
        [o, 0],
        [o, COPING],
      ];
function ends(site: Site, level: (side: number) => boolean) {
  const [low, high] = neighbours(site.side).map(level);
  return { mitre: [low ? 1 : 0, high ? 1 : 0] as Spot, caps: `${low ? "" : "l"}${high ? "" : "r"}` };
}
function frieze(site: Site, y: number, tall: number, joined: (side: number) => boolean) {
  const { b, side, mesh, frame } = site;
  const { slot, tint } = trimOf(site);
  const { mitre, caps } = ends(site, joined);
  const foot: Spot[] =
    tall > 0.5
      ? [
          [0, y - tall],
          [0.05, y - tall + 0.03],
          [0.05, y - tall + 0.11],
          [0.025, y - tall + 0.13],
        ]
      : [
          [0, y - tall],
          [0.025, y - tall + 0.02],
        ];
  const profile: Spot[] = [...foot, [0.025, y - 0.08], [0.1, y], [0, y]];
  mesh.extrude(slot, tint, frame, profile, [0, b.sides[side].width], caps, mitre);
}
function ornaments(site: Site, y: number, reach: number) {
  const { b, side, kit, put } = site;
  const { slot, tint } = trimOf(site);
  const paint = hexOf(shaded(tint, 0.92));
  const { width } = b.sides[side];
  if (b.detail.cap === "dentils") {
    const run = DENTILS.count * DENTILS.pitch;
    const count = Math.max(1, Math.round(width / run));
    for (let k = 0; k < count; k++)
      put(kit.dentils(slot), [((k + 0.5) * width) / count, y, 0], paint, { scale: [width / count / run, 1, 1] });
  }
  if (b.detail.cap !== "brackets") return;
  const deep = (reach - SOFFIT - 0.03) / BRACKET;
  if (deep < 0.3) return;
  const count = Math.max(1, Math.round((width - 2 * END) / PITCH));
  for (let k = 0; k <= count; k++)
    put(kit.bracket(slot, false), [END + (k * (width - 2 * END)) / count, y, 0], paint, { scale: [1, 1, deep] });
}
function flat(site: Site, over: number[]) {
  const { b, side, mesh, frame, wallAt } = site;
  const o = over[side];
  const { width, face } = b.sides[side];
  const { slot, tint } = trimOf(site);
  const { mitre, caps } = ends(site, (s) => over[s] > 0);
  const profile = crownOf(o).map(([out, y]): Spot => [out, b.eaves + y]);
  mesh.extrude(slot, tint, frame, profile, [0, width], "", mitre);
  if (o > 0.02) {
    const closed: Spot[] = [...profile, [0, b.eaves + COPING]];
    if (caps.includes("l")) mesh.cap(slot, tint, frame, closed, 0, -1);
    if (caps.includes("r")) mesh.cap(slot, tint, frame, closed, width, 1);
  }
  if (face !== "front") return;
  const joined = (s: number) => b.sides[s].face === "front";
  if (o > RICH) {
    frieze(site, b.eaves, FRIEZE, joined);
    ornaments(site, b.eaves, o);
  } else if (b.detail.cap === "bands") {
    const wall = wallAt(b.eaves);
    const run = ends(site, joined);
    const y = b.eaves;
    for (const band of [
      [
        [0, y - 0.6],
        [0.035, y - 0.6],
        [0.035, y - 0.52],
        [0, y - 0.52],
      ],
      [
        [0, y - 0.24],
        [0.035, y - 0.24],
        [0.035, y - 0.12],
        [0.07, y - 0.12],
        [0.07, y],
        [0, y],
      ],
    ] as Spot[][])
      mesh.extrude(wall.slot, wall.tint, frame, band, [0, width], run.caps, run.mitre);
  }
}
function eaves(site: Site, roof: Roof) {
  const { b, side, mesh, frame } = site;
  const { width, face } = b.sides[side];
  const mansard = b.roof.kind === "mansard";
  const o = mansard ? MANSARD : roof.over[side];
  const soffit = b.eaves - (mansard ? 0 : eavesDrop(roof, side));
  const wood = "painted_wood";
  const paint = tintOf(wood, b.colours.trim);
  const round = (s: number) => roof.slopes.includes(s);
  const { mitre, caps } = ends(site, round);
  if (mansard) {
    const { slot, tint } = trimOf(site);
    const profile = [...crownOf(o).slice(0, -1), [o, 0.22], [0, 0.3]].map(([out, y]): Spot => [out, soffit + y]);
    mesh.extrude(slot, tint, frame, profile, [0, width], caps, mitre);
  } else {
    mesh.extrude(
      wood,
      shaded(paint, 0.85),
      frame,
      [
        [0, soffit],
        [o, soffit],
      ],
      [0, width],
      "",
      mitre,
    );
    const end: Spot[] = [
      [0, soffit],
      [o, soffit],
      [0, b.eaves],
    ];
    if (caps.includes("l")) mesh.cap(wood, paint, frame, end, 0, -1);
    if (caps.includes("r")) mesh.cap(wood, paint, frame, end, width, 1);
  }
  if (face !== "front") return;
  if (!mansard) {
    const y = soffit + 0.03;
    const spread = neighbours(side).map((s) => (round(s) ? 0 : roof.over[s]));
    mesh.extrude(
      wood,
      shaded(paint, 0.9),
      frame,
      [
        [o, y],
        [o + 0.07, y],
        [o + 0.11, y + 0.05],
        [o + 0.11, y + 0.1],
        [o, y + 0.1],
      ],
      [-spread[0], width + spread[1]],
      caps,
      mitre,
    );
  }
  frieze(site, soffit, mansard ? FRIEZE : SHORT_FRIEZE, (s) => round(s) && b.sides[s].face === "front");
  ornaments(site, soffit, o);
}
export function addCornice(site: Site, roof: Roof) {
  if (site.b.roof.kind === "saw") return;
  if (!roof.slopes.length) flat(site, roof.over);
  else if (roof.slopes.includes(site.side)) eaves(site, roof);
}
export function underCornice({ b, side }: Site, roof: Roof) {
  const mansard = b.roof.kind === "mansard";
  if (roof.slopes.includes(side)) return b.eaves - (mansard ? FRIEZE : eavesDrop(roof, side) + SHORT_FRIEZE);
  if (roof.slopes.length)
    return b.eaves - (mansard ? MANSARD : Math.max(...roof.slopes.map((s) => eavesDrop(roof, s))));
  return b.eaves - (roof.over[side] > RICH ? FRIEZE : b.detail.cap === "bands" ? 0.62 : 0.02);
}
