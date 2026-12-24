import { ShapeUtils, Vector2 } from "three";
import { front } from "./front.ts";
import { inset, type Ring, type Side, sideOf } from "./outline.ts";
import type { Face, Row } from "./shape.ts";
import { box, dim, dyed, flat, type Frame, pane, rect, type Sink, sink, type Tone } from "./sink.ts";

export interface Ask { row: Row; ring: Ring; /** Is there a house at this place? */ beside: (x: number, y: number) => boolean; seed: number; room: number; fine: boolean }
const length = ({ a, b }: Side) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const frameOf = (side: Side, base: number, top: number): Frame => { const long = length(side); return { ax: side.a[0], ay: side.a[1], dx: (side.b[0] - side.a[0]) / long, dy: (side.b[1] - side.a[1]) / long, base, long, top }; };
/** The same house from the side: its wall and its windows, without shops and ornament. */
export const plain = (face: Face): Face => ({
  ...face, on: undefined, span: [0, 1], each: face.each * 1.5, ground: { tall: face.ground.tall, units: [] }, piers: undefined, quoins: undefined, cornice: face.cornice && { ...face.cornice, deep: 0.12, on: "none" },
  floors: face.floors.map((r) => ({ ...r, each: undefined, lights: Math.min(r.lights, 2), w: Math.min(r.w, 0.4), hood: "none", key: false, out: 0, shutters: undefined, balcony: undefined, awning: undefined })),
});
const blocked = (side: Side, beside: Ask["beside"]) => {
  const long = length(side), nx = (side.b[1] - side.a[1]) / long, ny = -(side.b[0] - side.a[0]) / long;
  return [0.2, 0.5, 0.8].filter((t) => beside(side.a[0] + (side.b[0] - side.a[0]) * t + nx * 0.9, side.a[1] + (side.b[1] - side.a[1]) * t + ny * 0.9)).length >= 2;
};
/** What each side shows: the faces read off its picture, the plain wall, or nothing because the neighbour stands there. */
export const roles = ({ row, ring: { sides }, beside }: Pick<Ask, "row" | "ring" | "beside">): (Face[] | "plain" | "blank")[] => {
  const shown = new Map(row.pictures.map((p) => [sideOf(sides, p.line), p.on]));
  return sides.map((side, k) => {
    const on = shown.get(k);
    if (on !== undefined) return [row.faces.filter((f) => f.on === on), row.faces.filter((f) => f.on === undefined), [row.faces[0]]].find((l) => l.length) ?? [];
    return blocked(side, beside) || length(side) < 2.4 ? "blank" : "plain";
  });
};

const DORMER = { round: 1.1, arch: 1.25, gable: 1.35, flat: 1.3 };
const dormer = (s: Sink, f: Frame, u: number, v: number, tall: number, lean: number, shape: keyof typeof DORMER, tone: Tone, seed: number) => {
  const w = DORMER[shape] / 2, low = v + tall * 0.2, high = v + tall * (shape === "round" ? 0.55 : 0.68), out = -0.02, back = -lean * 1.05, frame = dim(tone, 0.9);
  const line: [number, number][] = shape === "round" ? Array.from({ length: 12 }, (_, k) => [u + Math.cos((k / 6) * Math.PI) * w * 0.72, (low + high) / 2 + Math.sin((k / 6) * Math.PI) * w * 0.72]) : [[u - w * 0.68, low + 0.12], [u + w * 0.68, low + 0.12], ...(shape === "arch" ? [0, 1, 2, 3, 4, 5, 6].map((k): [number, number] => [u + Math.cos((k / 6) * Math.PI) * w * 0.68, high - w * 0.68 + Math.sin((k / 6) * Math.PI) * w * 0.68]) : [[u + w * 0.68, high - 0.1], [u - w * 0.68, high - 0.1]] as [number, number][])];
  const top: [number, number][] = shape === "gable" ? [[u + w, high], [u, high + w * 0.8], [u - w, high]] : shape === "flat" ? [[u + w, high], [u - w, high]] : [0, 1, 2, 3, 4, 5, 6].map((k): [number, number] => [u + Math.cos((k / 6) * Math.PI) * w, high - (shape === "round" ? w * 0.35 : w * 0.55) + Math.sin((k / 6) * Math.PI) * w]);
  const around: [number, number][] = [[u - w, low], [u + w, low], ...top];
  flat(s, f, around.map(([x, y]) => [x, y, out] as const), tone);
  around.forEach((p, k) => { if (!k) return; const q = around[(k + 1) % around.length]; flat(s, f, [[p[0], p[1], out], [p[0], p[1], back], [q[0], q[1], back], [q[0], q[1], out]], dim(tone, 0.85)); });
  for (let k = 1; k < top.length; k += 1) { const [a, b] = [top[k], top[k - 1]]; flat(s, f, [[a[0] - (k === top.length - 1 ? 0.1 : 0), a[1], out + 0.14], [b[0] + (k === 1 ? 0.1 : 0), b[1], out + 0.14], [b[0] + (k === 1 ? 0.1 : 0), b[1] + 0.12, out + 0.14], [a[0] - (k === top.length - 1 ? 0.1 : 0), a[1] + 0.12, out + 0.14]], frame); flat(s, f, [[a[0], a[1] + 0.12, out + 0.14], [b[0], b[1] + 0.12, out + 0.14], [b[0], b[1] + 0.12, back], [a[0], a[1] + 0.12, back]], frame); }
  pane(s, f, line, out + 0.02, -1, seed, low);
  if (shape !== "round") { rect(s, f, u - 0.025, u + 0.025, low + 0.12, high - 0.1, out + 0.04, frame); rect(s, f, u - w * 0.68, u + w * 0.68, (low + high) / 2 - 0.03, (low + high) / 2 + 0.03, out + 0.04, frame); }
};
const lid = (s: Sink, f: Frame, spots: readonly (readonly [number, number])[], v: number, tone: Tone) => {
  const here = spots.map(([x, y]) => new Vector2(x, y)), local = ({ x, y }: Vector2) => [(x - f.ax) * f.dx + (y - f.ay) * f.dy, v, (x - f.ax) * f.dy - (y - f.ay) * f.dx] as const;
  for (const t of ShapeUtils.triangulateShape(here, [])) { const [a, b, c] = t.map((k) => here[k]), left = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0; flat(s, f, (left ? [a, b, c] : [a, c, b]).map(local), tone); }
};

/** A whole house from its row and its outline. */
export const house = (ask: Ask): Sink => {
  const { row, ring: { sides, base, top }, seed, fine } = ask, s = sink(), role = roles(ask), roof = row.roof, sloped = roof.form === "mansard" && roof.tall > 0 ? roof.tall : 0, eave = top - sloped;
  const faces = role.map((r) => (r === "blank" ? null : r === "plain" ? [plain(row.faces[0])] : r)), first = row.faces[0], wall = dyed(first.wall.tone, first.wall.made);
  sides.forEach((side, k) => {
    const f = frameOf(side, base, eave), own = faces[k], next = (d: number) => { const j = (k + d + sides.length) % sides.length, [p, q] = d > 0 ? [side, sides[j]] : [sides[j], side]; return role[j] !== "blank" && (p.b[0] - p.a[0]) * (q.b[1] - q.a[1]) - (p.b[1] - p.a[1]) * (q.b[0] - q.a[0]) > 0; };
    if (!own) { rect(s, f, 0, f.long, side.foot - 2.5, eave, 0, wall); return; }
    for (const face of own) {
      const [a, b] = face.span;
      front(s, f, face, { u0: a * f.long, u1: b * f.long, ground: Math.max(0, side.foot), top: eave, seed: seed + k * 11.3 + a * 5, room: ask.room + k, corners: [a === 0 && next(-1), b === 1 && next(1)], fine });
    }
    if (fine) flat(s, f, [[0, side.foot, -0.34], [f.long, side.foot, -0.34], [f.long, eave, -0.34], [0, eave, -0.34]], dim(wall, 0.3));
  });
  const tone = dyed(roof.tone, "metal"), f = frameOf(sides[0], base, top);
  if (!sloped) {
    lid(s, f, sides.map((q) => q.a), eave - 0.3, dyed("#57534e", "concrete"));
    return s;
  }
  const lean = roof.tall * 0.22, into = sides.map((_, k) => (role[k] === "blank" ? 0 : lean)), rim = inset(sides, into);
  sides.forEach((side, k) => {
    const g = frameOf(side, base, top), to = (p: readonly [number, number]) => [(p[0] - g.ax) * g.dx + (p[1] - g.ay) * g.dy, top, (p[0] - g.ax) * g.dy - (p[1] - g.ay) * g.dx] as const, a = to(rim[k]), b = to(rim[(k + 1) % rim.length]);
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.05) return;
    flat(s, g, [[0, eave, 0], [g.long, eave, 0], b, a], role[k] === "blank" ? wall : tone, role[k] !== "blank");
    if (role[k] === "blank") return;
    box(s, g, Math.min(a[0], b[0]) - 0.1, Math.max(a[0], b[0]) + 0.1, top - 0.24, top + 0.06, -lean - 0.1, -lean + 0.2, dim(tone, 0.9));
    if (roof.dormers && role[k] !== "plain") { const n = Math.max(1, Math.round(g.long / roof.dormers.each)), t = roof.dormers.tone ? dyed(roof.dormers.tone, "plaster") : tone; for (let m = 0; m < n; m += 1) dormer(s, g, ((m + 0.5) / n) * g.long, eave, roof.tall, lean, roof.dormers.shape, t, (seed * 3.1 + m * 0.37) % 1); }
  });
  lid(s, f, rim, top, dyed("#57534e", "concrete"));
  return s;
};
