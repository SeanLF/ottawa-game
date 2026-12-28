import rules from "./skywalk.json" with { type: "json" };

export interface Span {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  wide: number;
  base: number;
  from: number;
  to: number;
}
export type Role = "steel" | "clear" | "slab" | "light";
export interface Made {
  roles: Record<Role, number[]>;
  posts: number[];
  long: number;
  triangles: number;
  outer: [number, number, number, number, number, number];
}
type Point = [number, number, number];
type Pair = [number, number];
const face = (list: number[], a: Point, b: Point, c: Point, d: Point) => {
  list.push(...a, ...b, ...c, ...a, ...c, ...d);
};
const corner = (span: Span, u: number, v: number, z: number): Point => {
  const l = Math.hypot(span.bx - span.ax, span.by - span.ay) || 1,
    dx = (span.bx - span.ax) / l,
    dy = (span.by - span.ay) / l;
  return [span.ax + dx * u - dy * v, span.ay + dy * u + dx * v, z];
};
const box = (list: number[], span: Span, us: Pair, vs: Pair, zs: Pair) => {
  const p = (u: number, v: number, z: number) => corner(span, u, v, z),
    [a, b, c, d, e, f, g, h] = [
      p(us[0], vs[0], zs[0]),
      p(us[1], vs[0], zs[0]),
      p(us[1], vs[1], zs[0]),
      p(us[0], vs[1], zs[0]),
      p(us[0], vs[0], zs[1]),
      p(us[1], vs[0], zs[1]),
      p(us[1], vs[1], zs[1]),
      p(us[0], vs[1], zs[1]),
    ];
  face(list, e, f, g, h);
  face(list, a, d, c, b);
  face(list, a, b, f, e);
  face(list, b, c, g, f);
  face(list, c, d, h, g);
  face(list, d, a, e, h);
};
export const plain = (ring: readonly (readonly [number, number])[]): boolean =>
  ring.length === 4 &&
  ring.every((p, k) => {
    const q = ring[(k + 1) % 4];
    return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3;
  });
export const posts = (span: Span, every = rules.every): number[] => {
  const l = Math.hypot(span.bx - span.ax, span.by - span.ay),
    margin = rules.post / 2,
    count = Math.max(1, Math.round(l / every)),
    step = (l - margin * 2) / count;
  return Array.from({ length: count + 1 }, (_, k) => margin + k * step);
};
const side = (roles: Record<Role, number[]>, span: Span, s: number) => {
  const long = Math.hypot(span.bx - span.ax, span.by - span.ay),
    far = span.wide / 2,
    { post, beam, slab, bar, glass } = rules,
    z0 = span.base + span.from,
    z1 = span.base + span.to,
    inner0 = z0 + slab,
    inner1 = z1 - beam,
    v0 = s < 0 ? -far : far - beam,
    v1 = s < 0 ? -far + beam : far,
    g = s * (far - glass),
    pv = s < 0 ? -far + beam : far - beam - post,
    bv = s * (far - glass - bar / 2);
  box(roles.steel, span, [0, long], [v0, v1], [z0, inner0]);
  box(roles.steel, span, [0, long], [v0, v1], [inner1, z1]);
  face(
    roles.clear,
    corner(span, 0, g, inner0),
    corner(span, long, g, inner0),
    corner(span, long, g, inner1),
    corner(span, 0, g, inner1),
  );
  for (const u of posts(span))
    box(
      roles.steel,
      span,
      [Math.max(0, u - post / 2), Math.max(0, u - post / 2) + post],
      [pv, pv + post],
      [inner0, inner1],
    );
  const step = posts(span)[1] - posts(span)[0];
  for (let u = post / 2 + step / 2; u < long - post / 2; u += step)
    box(
      roles.steel,
      span,
      [Math.max(0, u - bar / 2), Math.min(long, u + bar / 2)],
      [bv - bar / 2, bv + bar / 2],
      [inner0, inner1],
    );
  const mid = (inner0 + inner1) / 2;
  box(roles.steel, span, [0, long], [bv - bar / 2, bv + bar / 2], [mid - bar / 2, mid + bar / 2]);
};
const bounds = (roles: Record<Role, number[]>): Made["outer"] => {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const list of Object.values(roles))
    for (let k = 0; k < list.length; k += 1) {
      const axis = k % 3;
      min[axis] = Math.min(min[axis], list[k]);
      max[axis] = Math.max(max[axis], list[k]);
    }
  return [min[0], min[1], min[2], max[0], max[1], max[2]];
};
export const skywalk = (span: Span, ring?: readonly (readonly [number, number])[]): Made | null => {
  const long = Math.hypot(span.bx - span.ax, span.by - span.ay),
    high = span.to - span.from,
    far = span.wide / 2;
  if (ring && !plain(ring)) return null;
  if (!(long >= rules.least && high >= rules.least && far > rules.beam)) return null;
  const roles: Record<Role, number[]> = { steel: [], clear: [], slab: [], light: [] },
    { beam, slab, light, lightDrop, lightTall } = rules,
    z0 = span.base + span.from,
    z1 = span.base + span.to,
    inner0 = z0 + slab,
    inner1 = z1 - beam;
  box(roles.slab, span, [0, long], [-far, far], [z0, inner0]);
  side(roles, span, -1);
  side(roles, span, 1);
  for (const u of [
    [0, beam],
    [long - beam, long],
  ])
    for (const z of [
      [z0, inner0],
      [inner1, z1],
    ])
      box(roles.steel, span, u as Pair, [-far + beam, far - beam], z as Pair);
  box(
    roles.light,
    span,
    [beam, long - beam],
    [-light / 2, light / 2],
    [inner1 - lightDrop - lightTall, inner1 - lightDrop],
  );
  return {
    roles,
    posts: posts(span),
    long,
    triangles: Object.values(roles).reduce((n, list) => n + list.length / 9, 0),
    outer: bounds(roles),
  };
};
