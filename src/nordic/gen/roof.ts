import type { House } from './style.ts';
import type { Layout } from './js/facade.js';
import { isShaped, gableLine, addGable } from './gable.ts';
import type { Frame, Point, Spot, Mesh } from './mesh.ts';
import type { Dormer } from './dormers.ts';
import type { Skin } from './site.ts';
import { trimSlot, shaded, ROOF_SLOT, tintOf, WHITE, STONE } from './slots.ts';
import type { Colour, Slot } from './slots.ts';
import { inFrame } from './mesh.ts';
import { partySkin } from './walls.ts';

export type Flat = readonly [x: number, z: number];
type Knot = readonly [reach: number, height: number];
export type Roof = { slopes: number[]; knots: Knot[]; over: number[]; thick: number };
export type Facet = { side: number; shape: Flat[]; from: Knot; to: Knot };
const PARAPET = 0.3;
const BARE = 0.4;
const BED = 0.07;
export const COPING = 0.26;
const THICK = 0.16;
const BEHIND = -0.2;
const LOFT = 0.1;
const LAP = 0.015;
const TAR: Colour = [0.045, 0.045, 0.047];
const ALLOY: Colour = [0.36, 0.37, 0.38];
const PARTING = { high: 0.36, wide: 0.2 };
const PANE = { sill: 0.4, room: 1.35, wide: 1.6, pitch: 2 };
const FALLS: Partial<Record<Layout['roof']['kind'], number[]>> = {
  gable: [0, 2],
  facing: [1, 3],
  hip: [0, 1, 2, 3],
  mansard: [0, 1, 2, 3],
  bellcast: [0, 1, 2, 3],
};
export const sideFrame = ({ width: w, depth: d }: Layout, side: number): Frame =>
  [
    { at: [w / 2, 0, -d / 2], u: [-1, 0, 0], out: [0, 0, -1] } as const,
    { at: [w / 2, 0, d / 2], u: [0, 0, -1], out: [1, 0, 0] } as const,
    { at: [-w / 2, 0, d / 2], u: [1, 0, 0], out: [0, 0, 1] } as const,
    { at: [-w / 2, 0, -d / 2], u: [0, 0, 1], out: [-1, 0, 0] } as const,
  ][side];
export const inward = ({ width: w, depth: d }: Layout, side: number, [x, z]: Flat) =>
  [z + d / 2, w / 2 - x, d / 2 - z, x + w / 2][side];
function cut(shape: Flat[], keep: (p: Flat) => number): Flat[] {
  return shape.flatMap((from, k) => {
    const to = shape[(k + 1) % shape.length];
    const [a, b] = [keep(from), keep(to)];
    const out: Flat[] = a >= -1e-9 ? [from] : [];
    if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > 1e-9) {
      const t = a / (a - b);
      out.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
    }
    return out;
  });
}
function areaOf(shape: Flat[]) {
  return Math.abs(
    shape.reduce((sum, [x, z], k) => {
      const [nx, nz] = shape[(k + 1) % shape.length];
      return sum + x * nz - nx * z;
    }, 0) / 2,
  );
}
export function roofOf(b: House): Roof {
  const { kind, rise, overhang, lean } = b.roof;
  const open = (s: number) => b.sides[s].face !== 'party';
  const crowned = (s: number) => (kind === 'flat' ? b.sides[s].face === 'front' : open(s));
  const falling = FALLS[kind] ?? [];
  const over = [0, 1, 2, 3].map((s) => (isShaped(b, s, falling) ? BEHIND : crowned(s) ? overhang : 0));
  if (kind === 'shed') {
    const low = lean > 0 ? 0 : 2;
    return {
      slopes: [low],
      knots: [
        [0, 0],
        [b.depth, rise],
      ],
      over,
      thick: THICK,
    };
  }
  const round = falling.length === 4;
  const slopes = round ? falling.filter(open) : falling;
  const half = Math.min(...[0, 1].map((k) => reachOf(b, slopes, k)));
  const knots: Knot[] = [[0, 0]];
  if (kind === 'mansard') knots.push([Math.min(half * 0.45, rise * 0.32), rise * 0.86]);
  if (kind === 'bellcast') knots.push([half * 0.3, rise * 0.2], [half * 0.6, rise]);
  knots.push([half, rise]);
  return { slopes, knots, over: kind === 'mansard' ? [0, 0, 0, 0] : over, thick: THICK };
}
function reachOf(b: Layout, slopes: number[], axis: number) {
  const pair = slopes.filter((s) => s % 2 === axis).length;
  const span = axis ? b.width : b.depth;
  return pair ? span / pair : Number.POSITIVE_INFINITY;
}
const deckOf = ({ eaves, ground, floors, storey, roof }: Layout) =>
  Math.max(eaves - roof.rise, ground + (floors - 1) * storey + LOFT);
export function floorOf(b: Layout) {
  const planted = b.roof.roofing === 'garden';
  return { planted, inset: PARAPET + (planted ? BARE : 0), y: deckOf(b) + (planted ? BED : 0) };
}
export function eavesDrop({ over, knots }: Roof, side: number) {
  return knots.length > 1 ? (over[side] * knots[1][1]) / knots[1][0] : 0;
}
export function reachAt({ knots, thick }: Roof, high: number) {
  const y = high - thick;
  const k = Math.max(
    1,
    knots.findIndex(([, h]) => h >= y),
  );
  const [[r0, h0], [r1, h1]] = [knots[k - 1], knots[k]];
  return r0 + ((y - h0) / (h1 - h0)) * (r1 - r0);
}
function rise(knots: Knot[], reach: number) {
  const k = Math.max(
    1,
    knots.findIndex(([at]) => at >= reach - 1e-9),
  );
  const last = knots.length - 1;
  if (reach >= knots[last][0]) return knots[last][1];
  const [[r0, h0], [r1, h1]] = [knots[k - 1], knots[k]];
  return h0 + ((reach - r0) / (r1 - r0)) * (h1 - h0);
}
export function wallTop(b: House, roof: Roof, side: number): Spot[] {
  if (isShaped(b, side, roof.slopes)) return gableLine(b, side);
  const { width } = b.sides[side];
  const { at, u } = sideFrame(b, side);
  const height = (along: number) => {
    const spot: Flat = [at[0] + u[0] * along, at[2] + u[2] * along];
    return rise(roof.knots, Math.min(...roof.slopes.map((s) => Math.max(0, inward(b, s, spot)))));
  };
  if (b.roof.kind === 'saw') return sawLine(b, side);
  if (!roof.slopes.length || roof.slopes.includes(side))
    return [
      [0, b.eaves],
      [width, b.eaves],
    ];
  const bends = roof.knots.flatMap(([reach]) => [reach, width - reach]).filter((v) => v > 1e-3 && v < width - 1e-3);
  const spots = [0, ...new Set([...bends, width / 2].map((v) => Math.round(v * 1e4) / 1e4)), width].sort(
    (p, q) => p - q,
  );
  const line = spots.map((v): Spot => [v, b.eaves + height(v)]);
  return line.filter(([v, y], k) => {
    if (!k || k === line.length - 1) return true;
    const [[u0, y0], [u1, y1]] = [line[k - 1], line[k + 1]];
    return Math.abs(y0 + ((v - u0) / (u1 - u0)) * (y1 - y0) - y) > 1e-4;
  });
}
function sawLine({ width: w, eaves, roof: { rise: high, teeth }, sides }: Layout, side: number): Spot[] {
  if (side % 2) return [0, sides[side].width].map((u): Spot => [u, eaves + (side === 1 ? high : 0)]);
  const wide = w / teeth;
  const line = Array.from({ length: teeth }, (_, k): Spot[] => [
    [k * wide, eaves + high],
    [(k + 1) * wide, eaves],
  ]).flat();
  return side ? line.map(([u, y]): Spot => [w - u, y]).toReversed() : line;
}
type Light = { u: number; y: number; out: number; width: number; height: number };
export function sawLights(b: Layout): Light[] {
  const { kind, rise: high, teeth } = b.roof;
  if (kind !== 'saw') return [];
  const count = Math.max(1, Math.floor((b.depth - 0.6) / PANE.pitch));
  const height = Math.floor((high * (1 - (PANE.room * teeth) / b.width) - PANE.sill) * 10) / 10;
  if (height < 0.4) return [];
  return Array.from({ length: teeth - 1 }, (_, k) =>
    Array.from({ length: count }, (_, n) => ({
      u: (b.depth * (n + 0.5)) / count,
      y: b.eaves + PANE.sill,
      out: (-(k + 1) * b.width) / teeth,
      width: PANE.wide,
      height,
    })),
  ).flat();
}
function sawtooth(b: Layout, mesh: Mesh, skin: Skin, trim: Colour) {
  const { rise: high, teeth, roofing } = b.roof;
  const slot = ROOF_SLOT[roofing];
  const [w, d, wide] = [b.width / 2, b.depth / 2, b.width / teeth];
  const right = sideFrame(b, 1);
  const lights = sawLights(b);
  for (let k = 0; k < teeth; k++) {
    const x = w - k * wide;
    const [low, top] = [b.eaves, b.eaves + high];
    mesh.face(slot, tintOf(slot, b.colours.roof), [
      [x - wide, low, d],
      [x, top, d],
      [x, top, -d],
      [x - wide, low, -d],
    ]);
    const out = (-k * b.width) / teeth;
    const rim = { ...right, at: inFrame(right, 0, 0, out) };
    mesh.box('painted_wood', trim, rim, [0, b.depth], [top - 0.12, top + 0.05], [-0.05, 0.08], 'flrtdb');
    if (!k) continue;
    const holes = lights.filter((light) => light.out === out);
    mesh.sheet(
      skin.slot,
      skin.tint,
      rim,
      [
        [0, low],
        [b.depth, low],
        [b.depth, top],
        [0, top],
      ],
      holes.map(({ u, y, width, height }) => [
        [u - width / 2, y],
        [u - width / 2, y + height],
        [u + width / 2, y + height],
        [u + width / 2, y],
      ]),
    );
  }
}
function parting(b: Layout, roof: Roof, mesh: Mesh, side: number, skin: Skin) {
  const { width } = b.sides[side];
  const frame = sideFrame(b, side);
  const { high, wide } = PARTING;
  const [low, far] = [(side + 1) % 4, (side + 3) % 4].map((s) => ({
    out: roof.slopes.includes(s) && b.sides[s].face === 'front' ? roof.over[s] : 0,
    foot: b.eaves - eavesDrop(roof, s) - 0.04,
  }));
  const wall = wallTop(b, roof, side);
  const line: Spot[] = [
    ...(low.out ? [[-low.out, low.foot + 0.04] as Spot] : []),
    ...wall,
    ...(far.out ? [[width + far.out, far.foot + 0.04] as Spot] : []),
  ];
  const stone = tintOf('cut_stone', STONE);
  const put = mesh.quad.bind(mesh, skin.slot, skin.tint, frame);
  const cap = mesh.quad.bind(mesh, 'cut_stone', stone, frame);
  for (let k = 1; k < line.length; k++) {
    const [[u0, y0], [u1, y1]] = [line[k - 1], line[k]];
    const beyond = u1 <= 0 ? low : u0 >= width ? far : null;
    const [f0, f1] = beyond ? [beyond.foot, beyond.foot] : [y0, y1];
    put([u0, f0, 0], [u1, f1, 0], [u1, y1 + high, 0], [u0, y0 + high, 0]);
    put([u1, y1, -wide], [u0, y0, -wide], [u0, y0 + high, -wide], [u1, y1 + high, -wide]);
    cap([u0, y0 + high, 0], [u1, y1 + high, 0], [u1, y1 + high, -wide], [u0, y0 + high, -wide]);
    if (beyond) put([u0, f0, -wide], [u1, f1, -wide], [u1, f1, 0], [u0, f0, 0]);
  }
  const [first, last] = [line[0], line[line.length - 1]];
  put(
    [first[0], low.foot, -wide],
    [first[0], low.foot, 0],
    [first[0], first[1] + high, 0],
    [first[0], first[1] + high, -wide],
  );
  put(
    [last[0], far.foot, 0],
    [last[0], far.foot, -wide],
    [last[0], last[1] + high, -wide],
    [last[0], last[1] + high, 0],
  );
}
export function facetsOf(b: Layout, { slopes, knots, over }: Roof): Facet[] {
  const [w, d] = [b.width / 2, b.depth / 2];
  const whole: Flat[] = [
    [-w - over[3], -d - over[0]],
    [-w - over[3], d + over[2]],
    [w + over[1], d + over[2]],
    [w + over[1], -d - over[0]],
  ];
  return slopes.flatMap((side) => {
    const mine = slopes
      .filter((o) => o !== side)
      .reduce((shape, o) => cut(shape, (p) => inward(b, o, p) - inward(b, side, p)), whole);
    return knots.slice(1).flatMap((to, k): Facet[] => {
      const from = knots[k];
      if (to[0] - from[0] < 1e-3) return [];
      const above = k ? cut(mine, (p) => inward(b, side, p) - from[0]) : mine;
      const shape = k < knots.length - 2 ? cut(above, (p) => to[0] - inward(b, side, p)) : above;
      return shape.length < 3 || areaOf(shape) < 1e-3 ? [] : [{ side, shape, from, to }];
    });
  });
}
export function planeOf(b: Layout, { thick }: Roof, { side, from: [r0, h0], to: [r1, h1] }: Omit<Facet, 'shape'>) {
  const slope = (h1 - h0) / (r1 - r0);
  const { out } = sideFrame(b, side);
  const long = Math.hypot(slope, 1);
  return {
    slope,
    normal: [(out[0] * slope) / long, 1 / long, (out[2] * slope) / long] as Point,
    at: ([x, z]: Flat, lift = thick): Point => [x, b.eaves + h0 + (inward(b, side, [x, z]) - r0) * slope + lift, z],
  };
}
function ridges(b: Layout, roof: Roof, mesh: Mesh, facets: Facet[], slot: Slot, tint: Colour) {
  const last = roof.knots.length - 1;
  for (const facet of facets) {
    const { side, shape } = facet;
    for (const [n, p] of shape.entries()) {
      const q = shape[(n + 1) % shape.length];
      const level = (o: number, v: Flat) => Math.abs(inward(b, o, v) - inward(b, side, v)) < 1e-6;
      const other = roof.slopes.find((o) => o > side && level(o, p) && level(o, q));
      if (other === undefined || Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3) continue;
      const planes = [facet, { ...facet, side: other }].map((one) => planeOf(b, roof, one));
      mesh.saddle(slot, tint, [p, q].map((v) => planes[0].at(v)) as [Point, Point], [
        planes[0].normal,
        planes[1].normal,
      ]);
    }
  }
  if (b.roof.kind !== 'mansard' || last < 2) return;
  const [reach, high] = roof.knots[1];
  const y = b.eaves + high + roof.thick;
  for (const side of roof.slopes) {
    const beside = [(side + 1) % 4, (side + 3) % 4].map((o) => roof.slopes.includes(o));
    const mould = [
      [0.02, y - 0.16],
      [0.05, y - 0.13],
      [0.05, y - 0.05],
      [0.1, y],
      [0.1, y + 0.035],
      [-0.12, y + 0.05],
    ].map(([o, v]): Spot => [o - reach, v]);
    const frame = sideFrame(b, side);
    const caps = `${beside[0] ? '' : 'l'}${beside[1] ? '' : 'r'}`;
    const run: Spot = [beside[0] ? 0 : -LAP, b.sides[side].width + (beside[1] ? 0 : LAP)];
    mesh.extrude(slot, tint, frame, mould, run, caps, beside.map(Number) as [number, number]);
  }
}
function pitched(b: House, roof: Roof, mesh: Mesh, dormers: Dormer[], trim: Colour, bare: boolean) {
  const { slopes, over, thick } = roof;
  const slot = ROOF_SLOT[b.roof.roofing];
  const tint = tintOf(slot, b.colours.roof);
  const reach = (s: number, p: Flat) => inward(b, s, p);
  const facets = facetsOf(b, roof);
  const walled = (o: number) => b.roof.kind === 'gable' && b.sides[o].face === 'party';
  for (const facet of facets) {
    const { side: s, shape, from, to } = facet;
    const { at } = planeOf(b, roof, facet);
    const frame = sideFrame(b, s);
    const along = ([x, z]: Flat) => (x - frame.at[0]) * frame.u[0] + (z - frame.at[2]) * frame.u[2];
    const spot = ([u, r]: Spot): Flat => {
      const [x, , z] = inFrame(frame, u, 0, -r);
      return [x, z];
    };
    const holes = dormers.filter(({ side, reach: [low] }) => side === s && low >= from[0] - 1e-6 && low < to[0]);
    if (holes.length)
      mesh.plate(
        slot,
        tint,
        shape.map((p) => [along(p), reach(s, p)]),
        holes.map(({ u: [u0, u1], reach: [low, high] }) => [
          [u0, low],
          [u0, high],
          [u1, high],
          [u1, low],
        ]),
        (p) => at(spot(p)),
      );
    else
      mesh.face(
        slot,
        tint,
        shape.map((p) => at(p)),
      );
    shape.forEach((p, n) => {
      const q = shape[(n + 1) % shape.length];
      const edge = [0, 1, 2, 3].some((o) => !walled(o) && [p, q].every((v) => Math.abs(reach(o, v) + over[o]) < 1e-6));
      if (edge) mesh.face('painted_wood', trim, [at(p, thick), at(p, 0), at(q, 0), at(q, thick)]);
    });
    let left = shape;
    for (const o of [0, 1, 2, 3]) {
      if (over[o] < 0.01 || slopes.includes(o)) continue;
      const under = cut(left, (p) => -reach(o, p));
      left = cut(left, (p) => reach(o, p));
      if (under.length > 2 && areaOf(under) > 1e-4)
        mesh.face('painted_wood', shaded(trim, 0.8), under.map((p) => at(p, 0)).reverse());
      if (left.length < 3) break;
    }
  }
  if (!bare) ridges(b, roof, mesh, facets, slot, shaded(tint, 0.86));
}
function level(b: Layout, over: number[], mesh: Mesh, skin: Skin, trim: Skin, bare: boolean) {
  const top = b.eaves + COPING;
  const deck = deckOf(b);
  const slot = ROOF_SLOT[b.roof.roofing];
  const { planted, inset, y } = floorOf(b);
  const [w, d] = [b.width / 2 - inset, b.depth / 2 - inset];
  mesh.face(slot, planted ? WHITE : tintOf(slot, b.colours.roof), [
    [-w, y, -d],
    [-w, y, d],
    [w, y, d],
    [w, y, -d],
  ]);
  for (const s of [0, 1, 2, 3]) {
    const { width } = b.sides[s];
    const frame = sideFrame(b, s);
    const [u0, u1] = [-over[(s + 1) % 4], width + over[(s + 3) % 4]];
    const [i0, i1] = [PARAPET, width - PARAPET];
    const cap = mesh.quad.bind(mesh, trim.slot, trim.tint, frame);
    cap([u0, top, over[s]], [u1, top, over[s]], [i1, top, -PARAPET], [i0, top, -PARAPET]);
    const wall = mesh.quad.bind(mesh, skin.slot, skin.tint, frame);
    wall([i1, deck, -PARAPET], [i0, deck, -PARAPET], [i0, top, -PARAPET], [i1, top, -PARAPET]);
    if (planted) {
      const [j0, j1] = [i0 + BARE, i1 - BARE];
      mesh.quad(
        'gravel_roof',
        WHITE,
        frame,
        [i0, deck, -PARAPET],
        [i1, deck, -PARAPET],
        [j1, deck, -inset],
        [j0, deck, -inset],
      );
      mesh.quad(
        'painted_metal',
        ALLOY,
        frame,
        [j0, deck, -inset],
        [j1, deck, -inset],
        [j1, y, -inset],
        [j0, y, -inset],
      );
    }
    if (bare) continue;
    const [lap, tar] = [-PARAPET - 0.01, mesh.quad.bind(mesh, 'painted_metal', TAR, frame)];
    const high = deck + Math.min(0.24, (top - deck) * 0.6);
    tar([i1, deck, lap], [i0, deck, lap], [i0, high, lap], [i1, high, lap]);
  }
}
export function addRoof(b: House, roof: Roof, mesh: Mesh, dormers: Dormer[], skin: Skin, bare: boolean) {
  const slot = trimSlot(b.colours.trim);
  const inner = { slot: skin.slot, tint: shaded(skin.tint, 0.75) };
  if (b.roof.kind === 'saw') sawtooth(b, mesh, skin, tintOf('painted_wood', b.colours.trim));
  else if (!roof.slopes.length) level(b, roof.over, mesh, inner, { slot, tint: tintOf(slot, b.colours.trim) }, bare);
  else {
    pitched(b, roof, mesh, dormers, tintOf('painted_wood', b.colours.trim), bare);
    for (const [side, { face }] of b.sides.entries())
      if (face === 'party' && b.roof.kind === 'gable') parting(b, roof, mesh, side, partySkin(b, inner));
      else if (isShaped(b, side, roof.slopes)) addGable(b, mesh, side, inner, b.colours.trim);
  }
}
export function heightAt(b: Layout, roof: Roof, x: number, z: number) {
  if (!roof.slopes.length) return floorOf(b).y;
  return b.eaves + rise(roof.knots, Math.min(...roof.slopes.map((s) => Math.max(0, inward(b, s, [x, z])))));
}
