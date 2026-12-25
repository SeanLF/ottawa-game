/**
 * The Post Office of Ottawa between Sappers' Bridge and Dufferin Bridge, about 1876 to 1938, and the small stone house at the locks below it.
 * Two tall storeys of pale sandstone, a low third one under a mansard roof, a pavilion at every corner, and in the middle the clock under its gable before a curved slate tower. Shapes after photos of 1877 to 1896 (Topley Studio and others, Wikimedia Commons, public domain), only looked at: how many windows stand in the two fronts away from the water, and what the back looked like, is a guess.
 * Points are [along the front to the north, behind it], from the middle of the front.
 */
import { WALL } from "../old/quay.ts";
import { ground, wallOf } from "./bridges.mjs";
import { frameOf, pen, sidesOf } from "./classic.mjs";
import { pointed, spot, storey } from "./gothic.mjs";
import { crest, hip } from "./wings.mjs";

const TURN = (Math.atan2(-WALL.way[1], -WALL.way[0]) * 180) / Math.PI, FRAME = frameOf(TURN, WALL.at(23.5, -8.5));
const FLOOR = 75, FACE = 13.35;
const STONE = [0.55, 0.50, 0.395], TRIM = [0.61, 0.565, 0.455], SASH = [0.085, 0.07, 0.055], SLATE = [0.115, 0.115, 0.13], LEAD = [0.17, 0.165, 0.17], IRON = [0.05, 0.05, 0.055], OAK = [0.12, 0.07, 0.04], CUT = "masonry:3", STYLE = { look: CUT, tone: STONE, trim: TRIM, red: TRIM, sash: SASH };
const H = 15.5, DEEP = 27, C = 4.6, FOOT = -3, FIRST = 5.2, FRIEZE = 10.3, ATTIC = 11.5, EAVES = 14.2, MID = 4.7;
const OUTLINE = [[-H, 0], [-H + C, 0], [-H + C, 0.5], [-MID, 0.5], [-MID, -0.5], [MID, -0.5], [MID, 0.5], [H - C, 0.5], [H - C, 0], [H, 0], [H, C], [H - 0.5, C], [H - 0.5, DEEP - C], [H, DEEP - C], [H, DEEP], [H - C, DEEP], [H - C, DEEP - 0.5], [-H + C, DEEP - 0.5], [-H + C, DEEP], [-H, DEEP], [-H, DEEP - C], [-H + 0.5, DEEP - C], [-H + 0.5, C], [-H, C]];
const row = (long, n, shape, end = 0) => Array.from({ length: n }, (_, k) => ({ ...shape, mid: end + ((k + 0.5) * (long - 2 * end)) / n }));
const LOW = { half: 0.58, from: 1.1, spring: 3.35, rise: 0.58, rim: 0.2 }, BIG = { half: 0.95, from: 0.9, spring: 3.1, rise: 0.95, rim: 0.34 }, HIGH = { half: 0.56, from: 6.35, spring: 8.5, rise: 0.56, rim: 0.2 }, WIDE = { half: 0.85, from: 6.2, spring: 8.35, rise: 0.85, rim: 0.3 }, DOOR = { half: 1.1, from: -0.02, spring: 3.05, rise: 1.1, rim: 0.36, look: "arch:1", tone: OAK }, SMALL = { half: 0.42, from: 12.15, spring: 13.1, rise: 0.42, rim: 0.16 }, ROUND = { half: 0.72, from: 11.9, spring: 13.0, rise: 0.72, rim: 0.24 };
/** The windows of a piece of wall, by its length: a corner, a range, the middle. */
const holes = (long, front) => {
  if (long < 1.5) return [[], [], []];
  if (long < 5) return [row(long, 1, BIG), row(long, 1, WIDE), row(long, 1, ROUND)];
  if (long < 7) return [row(long, 3, LOW, 0.5), row(long, 3, HIGH, 0.5), row(long, 3, SMALL, 0.5)];
  if (front) return [[...row(long, 3, LOW, 0.9)].map((o, k) => (k === 1 ? { ...o, ...DOOR } : o)), row(long, 3, HIGH, 0.9).map((o, k) => (k === 1 ? { ...o, ...WIDE } : o)), []];
  const n = Math.round(long / 2.9);
  return [row(long, n, LOW, 0.5), row(long, n, HIGH, 0.5), row(long, n, SMALL, 0.5)];
};
const MIDDLE = 1.05;
/** The dial in the gable: the other three of the clock lie inside the stone. */
export const CLOCK = { up: FLOOR + FACE, out: MIDDLE + 0.5 + 0.03, r: 0.92, turn: -(Math.atan2(WALL.way[0], -WALL.way[1])) }, PLACE = FRAME.place([0, MIDDLE]).slice(0, 2);
const place2 = ([u, v]) => FRAME.place([u, v]).slice(0, 2).map((c) => +c.toFixed(2));
export const POST_WALLS = [[[-H, 0], [-MID, 0], [-MID, -0.6], [MID, -0.6], [MID, 0], [H, 0], [H, DEEP], [-H, DEEP]].map(place2)];

/** The gable over the door with the clock, and the block behind it. */
const gable = (d, detail) => {
  const box = [[-MID, -0.5], [MID, -0.5], [MID, 4], [-MID, 4]], [w] = sidesOf(box), L = MID * 2, top = 14.9;
  sidesOf(box).forEach((q) => d.plate(q, 0, q.long, ATTIC, top, 0, CUT, STONE));
  d.belt(box, top - 0.35, top, 0.3, CUT, TRIM); d.lid(box, top, "metal", LEAD);
  const m = MID, ring = [[m - 3.1, top], [m + 3.1, top], [m, 17.5]], out = 0.12;
  for (const t of [[ring[0], ring[1], ring[2]]]) d.face(t.map(([u, z]) => spot(w, u, z, out)), w.n, CUT, STONE);
  for (const e of [-1, 1]) {
    const at = (u, z, q) => d.place(spot(w, m + e * u, z, q));
    d.s.bar(at(3.5, top + 0.02, 0.1), at(0, 17.75, 0.1), 0.55, CUT, [0, 0, 1], 0.32, TRIM);
    d.face([spot(w, m + e * 3.3, top, 0.1), spot(w, m, 17.65, 0.1), spot(w, m, 17.65, -4.4), spot(w, m + e * 3.3, top, -4.4)], [w.way[0] * e * 2.65, w.way[1] * e * 2.65, 3.3], "slate", SLATE, [[0, 0, 9, -9], [0, 4, 9, -9], [4.5, 4, 9, -9], [4.5, 0, 9, -9]]);
    for (const u of detail ? [1.35, 2.6] : [2]) d.block(w, m + e * u - 0.28, m + e * u + 0.28, ATTIC + 0.1, top - 0.35, 0, 0.16, CUT, TRIM);
  }
  const disc = (r, e, look, tone) => { const n = detail ? 24 : 10; d.face(Array.from({ length: n }, (_, k) => { const t = (k / n) * Math.PI * 2; return spot(w, m + Math.cos(t) * r, FACE + Math.sin(t) * r, e); }), w.n, look, tone); };
  disc(1.16, 0.01, CUT, TRIM); disc(0.98, 0.02, "plaster", [0.55, 0.53, 0.46]);
  if (detail) for (let k = 0; k < 24; k += 1) { const t = ((k + 0.5) / 24) * Math.PI * 2, at = (r, q) => d.place(spot(w, m + Math.cos(q) * r, FACE + Math.sin(q) * r, 0.06)); d.s.bar(at(1.08, t - 0.14), at(1.08, t + 0.14), 0.2, CUT, [...FRAME.way(w.n)].slice(0, 2).concat(0), 0.14, TRIM); }
};
/** The slate tower: a stone foot with round windows, a curved mansard, an open lantern and the staff. */
const tower = (d, detail) => {
  const mid = [0, 8], h = 4.5, ring = [[-h, mid[1] - h], [h, mid[1] - h], [h, mid[1] + h], [-h, mid[1] + h]], { turned, s, place } = d;
  sidesOf(ring).forEach((w) => {
    d.plate(w, 0, w.long, EAVES, 18.7, 0, CUT, STONE);
    const n = detail ? 16 : 8, disc = (r, e, look, tone) => d.face(Array.from({ length: n }, (_, k) => { const t = (k / n) * Math.PI * 2; return spot(w, h + Math.cos(t) * r, 17.55 + Math.sin(t) * r, e); }), w.n, look, tone); disc(0.72, 0.03, CUT, TRIM); disc(0.48, 0.05, "flat", SASH);
  });
  d.belt(ring, 18.5, 19.1, 0.35, CUT, TRIM);
  turned(mid, [[4.65, 19.05], [4.2, 19.7], [3.75, 20.6], [3.3, 21.8], [2.9, 23.3], [2.6, 25.0], [2.45, 26.2]].filter((_, k) => detail || k % 2 === 0), 4, "slate", SLATE, false);
  turned(mid, [[2.75, 26.1], [2.75, 26.55], [2.05, 26.6]], 4, CUT, TRIM, false);
  for (const e of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.bar(place([e[0] * 1.6, mid[1] + e[1] * 1.6, 26.5]), place([e[0] * 1.6, mid[1] + e[1] * 1.6, 28.6]), 0.5, CUT, [1, 0, 0], 0.5, TRIM);
  turned(mid, [[1.45, 26.5], [1.45, 28.6]], 4, "slats", OAK.map((v) => v * 1.2), false);
  turned(mid, [[1.95, 28.5], [2.3, 28.75], [2.3, 29.05], [1.3, 29.7], [0.5, 29.95], [0.02, 30]].filter((_, k) => detail || k !== 0 && k !== 4), 4, "metal", LEAD, false);
  s.bar(place([...mid, 29.9]), place([...mid, 41]), 0.16, "plaster", [1, 0, 0], 0.16, [0.55, 0.53, 0.48]);
};
const pavilion = (d, [u, v], detail) => {
  const h = C / 2, ring = [[u - h, v - h], [u + h, v - h], [u + h, v + h], [u - h, v + h]], top = [[u - 1.55, v - 1.55], [u + 1.55, v - 1.55], [u + 1.55, v + 1.55], [u - 1.55, v + 1.55]];
  sidesOf(ring).forEach((w) => d.plate(w, 0, w.long, EAVES - 0.1, 15, 0, CUT, STONE));
  d.belt(ring, 14.75, 15.25, 0.42, CUT, TRIM);
  d.turned([u, v], [[h + 0.1, 15.2], [2.12, 15.9], [1.9, 17.0], [1.75, 18.3], [1.68, 19.5], [1.86, 19.55], [1.86, 19.8], [0.02, 19.85]].filter((_, k) => detail || k % 2 === 0 || k === 7), 4, "slate", SLATE, false);
  sidesOf(top).forEach((w) => crest(d, w.a, w.b, 19.8, 0.7, 0.45, detail));
};

export const office = (s, x, y, detail) => {
  wallOf(s, detail);
  const base = pen(s, FRAME), up = (p) => [p[0], p[1], (p[2] ?? 0) + FLOOR], d = pen(s, { ...FRAME, place: (p) => up(FRAME.place(p)) }); d.s = s;
  /** turned() takes its heights as they are, so it gets them over the sea. */
  d.turned = (p, list, ...more) => base.turned(p, list.map(([r, z]) => [r, z + FLOOR]), ...more);
  sidesOf(OUTLINE).forEach((w, k) => {
    const [low, high, small] = holes(w.long, k === 4), L = w.long;
    storey(d, w, [0, L, FOOT, FIRST], low, STYLE, detail); storey(d, w, [0, L, FIRST, FRIEZE], high, STYLE, detail); d.plate(w, 0, L, FRIEZE, ATTIC, 0, CUT, STONE); if (k !== 4) storey(d, w, [0, L, ATTIC, EAVES], small, STYLE, detail);
    if (!detail || L < 1.5) return;
    /** Flat pillars between the windows, two storeys of them, and small blocks under the great cornice. */
    const cuts = L < 5 ? [0.3, L - 0.3] : Array.from({ length: low.length + 1 }, (_, q) => (q === 0 ? 0.32 : q === low.length ? L - 0.32 : (low[q - 1].mid + low[q].mid) / 2));
    for (const u of cuts) for (const [z0, z1] of [[0.75, FIRST - 0.35], [FIRST + 0.65, FRIEZE - 0.1]]) { d.block(w, u - 0.24, u + 0.24, z0, z1, 0, 0.15, CUT, TRIM); d.block(w, u - 0.32, u + 0.32, z1 - 0.32, z1, 0, 0.24, CUT, TRIM, { under: true }); d.block(w, u - 0.32, u + 0.32, z0 - 0.02, z0 + 0.25, 0, 0.22, CUT, TRIM, { top: true }); }
    const n = Math.max(1, Math.round(L / 0.6)); for (let q = 0; q < n; q += 1) d.block(w, ((q + 0.5) * L) / n - 0.13, ((q + 0.5) * L) / n + 0.13, 10.72, 11.05, 0, 0.5, CUT, TRIM, { under: true });
    if (k === 4) for (const e of [-1, 1]) for (const [z0, z1] of [[0.2, FIRST - 0.2], [FIRST + 0.5, FRIEZE]]) { const p = spot(w, L / 2 + e * 1.62, 0, 0.42).slice(0, 2); d.turned(p, [[0.36, z0], [0.36, z0 + 0.2], [0.25, z0 + 0.35], [0.21, z1 - 0.5], [0.36, z1 - 0.25], [0.36, z1]], 10, "plaster", TRIM); }
  });
  d.belt(OUTLINE, -0.1, 0.7, 0.14, "masonry:0", STONE.map((v) => v * 0.86));
  d.belt(OUTLINE, FIRST - 0.2, FIRST + 0.3, 0.26, CUT, TRIM); d.belt(OUTLINE, FRIEZE, FRIEZE + 0.3, 0.16, CUT, TRIM); d.belt(OUTLINE, 11.05, ATTIC, 0.72, CUT, TRIM); d.belt(OUTLINE, EAVES - 0.35, EAVES + 0.05, 0.4, CUT, TRIM, (k) => k !== 4);
  /** The mansard: steep slate with a flat top, and four stacks of chimneys. */
  hip(d, [-H + 0.9, H - 0.9, 0.9, DEEP - 0.9], EAVES, 18.3, 1.35, 1.35, SLATE);
  const ridge = [[-H + 2.3, 2.3], [H - 2.3, 2.3], [H - 2.3, DEEP - 2.3], [-H + 2.3, DEEP - 2.3]];
  sidesOf(ridge).forEach((w) => crest(d, w.a, w.b, 18.3, 0.55, 0.5, detail));
  for (const [u, v] of [[-10, 6], [10, 6], [-10, 20.5], [10, 20.5], [0, 24.3]]) { const p = (z) => d.place([u, v, z]); s.bar(p(17), p(21.6), 1.0, CUT, [...FRAME.way([1, 0]).slice(0, 2), 0], 1.9, STONE); s.bar(p(21.4), p(21.9), 1.25, CUT, [...FRAME.way([1, 0]).slice(0, 2), 0], 2.15, TRIM); if (detail) for (const e of [-0.5, 0.5]) d.turned([u, v + e], [[0.2, 21.8], [0.16, 22.5], [0.01, 22.5]], 8, "brick", [0.34, 0.17, 0.10]); }
  for (const u of [-H + C / 2, H - C / 2]) for (const v of [C / 2, DEEP - C / 2]) pavilion(d, [u, v], detail);
  gable(d, detail); tower(d, detail);
  const [front] = sidesOf([[-MID, -0.5], [MID, -0.5], [0, 9]]);
  for (let k = 0; k < 6; k += 1) d.block(front, MID - 1.7 - k * 0.12, MID + 1.7 + k * 0.12, -3, -0.02 - k * 0.165, 0, 0.6 + k * 0.32, CUT, TRIM, { top: true });
};

/** The house of the lock masters: one storey of grey stone, a steep roof, a gable towards the canal. */
const LOCK = { turn: 141.5, at: [100.7, 464.2] }, HOUSE = frameOf(LOCK.turn, LOCK.at), U = 5, V = 6.6, GREY = [0.36, 0.335, 0.285], PALE = [0.47, 0.44, 0.37];
export const LOCK_WALLS = [[[-U, 0], [-1.8, 0], [-1.8, -0.7], [1.8, -0.7], [1.8, 0], [U, 0], [U, V], [-U, V]].map((p) => HOUSE.place(p).slice(0, 2).map((c) => +c.toFixed(2)))], LOCK_PLACE = HOUSE.place([0, V / 2]).slice(0, 2).map((c) => +c.toFixed(1));
const LOCK_FLOOR = +ground(...LOCK_PLACE).toFixed(2);
export const lockhouse = (s, x, y, detail) => {
  const base = pen(s, HOUSE), d = pen(s, { ...HOUSE, place: (p) => { const q = HOUSE.place(p); return [q[0], q[1], q[2] + LOCK_FLOOR]; } }), style = { look: "masonry:0", tone: GREY, trim: PALE, red: PALE, sash: SASH, deep: 0.3 }, window = { half: 0.5, from: 1.0, spring: 2.0, rise: 0.5, rim: 0.2 }, door = { half: 0.55, from: 0.1, spring: 2.0, rise: 0.55, rim: 0.22, look: "arch:1", tone: OAK };
  d.s = s; d.turned = (p, list, ...more) => base.turned(p, list.map(([r, z]) => [r, z + LOCK_FLOOR]), ...more);
  const body = [[-U, 0], [U, 0], [U, V], [-U, V]], bay = [[-1.8, -0.7], [1.8, -0.7], [1.8, 2], [-1.8, 2]];
  sidesOf(body).forEach((w, k) => storey(d, w, [0, w.long, -1.5, 3.1], k === 0 ? [1.6, w.long - 1.6].map((mid) => ({ ...window, mid })) : k === 2 ? [{ ...door, mid: 3 }, { ...window, mid: 7.4 }] : [{ ...window, mid: w.long / 2 - 1.4 }, { ...window, mid: w.long / 2 + 1.4 }], style, detail));
  sidesOf(bay).forEach((w, k) => { if (k !== 2) storey(d, w, [0, w.long, -1.5, 3.1], k === 0 ? [{ ...window, mid: 1.8, half: 0.75, rise: 0.75, spring: 2.1 }] : [], style, detail); });
  const [w] = sidesOf(bay), ridge = 6.1;
  d.face([spot(w, 0, 3.1, 0), spot(w, 3.6, 3.1, 0), spot(w, 1.8, ridge - 0.7, 0)], w.n, "masonry:0", GREY);
  if (detail) d.face(pointed({ mid: 1.8, half: 0.28, from: 3.7, spring: 4.1, rise: 0.28 }, 3).map(([u, z]) => spot(w, u, z, 0.03)), w.n, "flat", SASH);
  for (const e of [-1, 1]) {
    d.face([spot(w, 1.8 + e * 2.1, 2.75, 0.25), spot(w, 1.8, ridge - 0.45, 0.25), spot(w, 1.8, ridge - 0.45, -4), spot(w, 1.8 + e * 2.1, 2.75, -4)], [w.way[0] * e * 2.9, w.way[1] * e * 2.9, 2.1], "slate", SLATE, [[0, 0, 9, -9], [0, 3.6, 9, -9], [4.2, 3.6, 9, -9], [4.2, 0, 9, -9]]);
    s.bar(d.place(spot(w, 1.8 + e * 2.15, 2.7, 0.22)), d.place(spot(w, 1.8, ridge - 0.42, 0.22)), 0.2, "boards", [0, 0, 1], 0.24, PALE);
  }
  hip(d, [-U - 0.35, U + 0.35, -0.35, V + 0.35], 2.95, ridge, 2.2, 3.55, SLATE);
  s.bar(d.place([3.1, V / 2, 4.4]), d.place([3.1, V / 2, 7.4]), 0.8, "masonry:0", [...HOUSE.way([1, 0]).slice(0, 2), 0], 1.1, GREY); s.bar(d.place([3.1, V / 2, 7.3]), d.place([3.1, V / 2, 7.6]), 1.0, CUT, [...HOUSE.way([1, 0]).slice(0, 2), 0], 1.3, PALE);
};
