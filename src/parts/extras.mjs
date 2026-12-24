/** What a row in buildings.json can add to the mapped parts: traced boxes, dormers, battlements, panels and masts. */
import { covers, edges, topAt } from "./shape.mjs";

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a, b) => a.map((v, k) => v - b[k]), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
const spun = ([u, v], turn) => { const t = (turn * Math.PI) / 180; return [+(u * Math.cos(t) - v * Math.sin(t)).toFixed(2), +(u * Math.sin(t) + v * Math.cos(t)).toFixed(2)]; };
/** Buildings stand at an angle to north. A row can give its frame in degrees; then uv is a point and span a box [u0, u1, v0, v1] along the walls, and a face counts from there too. */
export const framed = (frame, { uv, span, ...rest }) => ({
  ...rest, ...(uv && { at: spun(uv, frame) }), ...(rest.face !== undefined && { face: rest.face + frame }), ...((uv || span) && { turn: (rest.turn ?? 0) + frame }),
  ...(span && { ring: [[0, 2], [1, 2], [1, 3], [0, 3]].map(([a, b]) => spun([span[a], span[b]], frame)) }),
});
/** A traced part: a ring as it is, a round one, or a box by its middle, its two sides and the direction of the long one in degrees. */
export const traced = ({ at, long, wide, turn = 0, round = 0, sides = 24, ring = undefined, ...rest }) => {
  const t = (turn * Math.PI) / 180, put = (u, v) => [+(at[0] + u * Math.cos(t) - v * Math.sin(t)).toFixed(2), +(at[1] + u * Math.sin(t) + v * Math.cos(t)).toFixed(2)];
  return { holes: [], measured: [0, rest.height ?? 0, 0], ...rest, ring: ring ?? (round ? Array.from({ length: sides }, (_, k) => { const a = ((k + 0.5) / sides) * Math.PI * 2; return put(Math.cos(a) * round, Math.sin(a) * round); }) : [put(-long / 2, -wide / 2), put(long / 2, -wide / 2), put(long / 2, wide / 2), put(-long / 2, wide / 2)]) };
};
/** The lower edges of steep roofs, where dormers stand: a to b with the outside on the right, and how steep the slope behind it is. */
export const eaves = (parts, part, least) => edges(part.roof).rim.flatMap(({ a, b, n }) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [(b[1] - a[1]) / long, (a[0] - b[0]) / long], x = (a[0] + b[0]) / 2 + out[0] * 0.5, y = (a[1] + b[1]) / 2 + out[1] * 0.5;
  const low = Math.min(...part.roof.flat().map((p) => p[2])), steep = Math.hypot(n[0], n[1]) / Math.max(n[2], 0.01);
  if (long < least || steep < 0.8 || steep > 8 || Math.abs(a[2] - b[2]) > 0.05 || a[2] > low + 0.05 || n[0] * out[0] + n[1] * out[1] < 0.3) return [];
  return parts.some((o) => o !== part && covers(o, x, y) && (topAt(o.roof, x, y) ?? 0) > a[2] + 0.4) ? [] : [{ a, b, long, out, steep }];
});
const face = (s, points, look, tone, away, flat) => { const n = unit(cross(minus(points[1], points[0]), minus(points[2], points[0]))), sign = n[0] * away[0] + n[1] * away[1] + n[2] * away[2] < 0 ? -1 : 1; s.put("solid", points, n.map((v) => v * sign), flat ?? points.map(() => [0, 1, 0.5, 1]), look, tone); };
export const dormers = (s, eave, { every, wide, high, inset = 0.5 }, look, tones) => {
  const { a, b, long, out, steep } = eave, count = Math.max(1, Math.round(long / every)), way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], peak = wide * 0.62;
  for (let k = 0; k < count; k += 1) {
    const u = ((k + 0.5) * long) / count, at = (side, deep, up) => [a[0] + way[0] * (u + side) - out[0] * deep, a[1] + way[1] * (u + side) - out[1] * deep, a[2] + up], foot = inset * steep, top = foot + high, w = wide / 2, front = [...out, 0];
    face(s, [at(-w, inset, foot - 0.2), at(w, inset, foot - 0.2), at(w, inset, top), at(0, inset, top + peak), at(-w, inset, top)], look.wall, tones.wall, front);
    face(s, [at(-w * 0.62, inset - 0.05, foot + 0.35), at(w * 0.62, inset - 0.05, foot + 0.35), at(w * 0.62, inset - 0.05, top - 0.1), at(-w * 0.62, inset - 0.05, top - 0.1)], "pane", tones.wall, front, [[0, 0, wide * 0.62, high - 0.45], [wide * 0.62, 0, wide * 0.62, high - 0.45], [wide * 0.62, high - 0.45, wide * 0.62, high - 0.45], [0, high - 0.45, wide * 0.62, high - 0.45]]);
    for (const e of [-1, 1]) {
      face(s, [at(w * e, inset, foot), at(w * e, inset, top), at(w * e, top / steep, top)], look.roof, tones.roof, [way[0] * e, way[1] * e, 0]);
      face(s, [at((w + 0.15) * e, inset - 0.2, top - 0.12), at(0, inset - 0.2, top + peak + 0.03), at(0, (top + peak) / steep, top + peak + 0.03), at((w + 0.15) * e, top / steep, top - 0.12)], look.roof, tones.roof, [way[0] * e * 0.5, way[1] * e * 0.5, 1]);
    }
  }
};
export const battlements = (s, { a, b, n }, { every, wide, high }, look, tone) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), count = Math.floor((long + every - wide) / every);
  if (long < wide || Math.abs(a[2] - b[2]) > 0.05) return;
  for (let k = 0; k < count; k += 1) { const u = (long - (count - 1) * every) / 2 + k * every, x = a[0] + ((b[0] - a[0]) * u) / long - n[0] * 0.2, y = a[1] + ((b[1] - a[1]) * u) / long - n[1] * 0.2; s.bar([x, y, a[2] - 0.05], [x, y, a[2] + high], wide, look, [...n, 0], 0.4, tone); }
};
/** A flat panel on a wall: its middle, the way it looks in degrees, its width, from and to which height. */
export const panel = (s, { at: [x, y], face: way, wide, from, to, look, tone, out = 0.08 }) => {
  const t = (way * Math.PI) / 180, n = [Math.cos(t), Math.sin(t), 0], at = (u, z) => [x + n[0] * out - n[1] * u, y + n[1] * out + n[0] * u, z], high = to - from;
  s.put(look === "glass" ? "glass" : "solid", [at(-wide / 2, from), at(wide / 2, from), at(wide / 2, to), at(-wide / 2, to)], n, [[0, 0, wide, high], [wide, 0, wide, high], [wide, high, wide, high], [0, high, wide, high]], look === "glass" ? 1 : look, tone);
};
export const mast = (s, { at: [x, y], wide, high, turn = 0, each = 3, tone }) => {
  const t = (turn * Math.PI) / 180, h = wide / 2, c = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([u, v]) => [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t)]), rows = Math.round(high / each), side = [Math.cos(t), Math.sin(t), 0];
  c.forEach((p, k) => {
    const q = c[(k + 1) % 4];
    s.bar([...p, -1], [...p, high], 0.32, "steel", side, 0.32, tone);
    for (let r = 1; r <= rows; r += 1) { const z = (r * high) / rows, low = ((r - 1) * high) / rows; s.bar([...p, z], [...q, z], 0.2, "steel", [0, 0, 1], 0.2, tone); s.bar(r % 2 ? [...p, low] : [...q, low], r % 2 ? [...q, z] : [...p, z], 0.14, "steel", [0, 0, 1], 0.14, tone); }
  });
};
