import * as THREE from "three";
import { along, facet, type Spot } from "../bridge/drape";
import { patch } from "../core/core";
import { marks, type Point } from "./marks";
import rules from "./courts.json";
import { type Court, spot, type Yard } from "./yards";

type Height = (x: number, y: number) => number | null;
export const LIFT = 0.02;
const PAD = 0.2,
  STEP = 2;
const vary = "varying vec3 vTone; varying vec3 vLater; varying vec4 vOn; varying vec2 vAt; varying float vDream;";
export const surface = patch(
  new THREE.MeshStandardMaterial({
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  }),
  "court",
  `attribute vec3 tone; attribute vec3 later; attribute vec4 on1; ${vary}`,
  "vTone = tone; vLater = later; vOn = on1; vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt);",
  vary,
  {
    color_fragment: `
float cloud = fbm(vAt * 0.16 + 5.0), grit = noise2(vAt * 31.0), grain = 1.0 - smoothstep(0.02, 0.10, fwidth(vAt.x) + fwidth(vAt.y)); vec3 c = mix(vTone, vLater, smoothstep(0.2, 0.8, vDream));
c *= 0.90 + 0.20 * cloud + 0.10 * (grit - 0.5) * grain;
float end1 = abs(vOn.x), scuff = vOn.w * exp(-pow((end1 - 11.9) / 1.3, 2.0)) * exp(-pow(vOn.y / 3.2, 2.0)) * smoothstep(0.35, 0.8, noise2(vAt * 2.1) * 0.6 + noise2(vAt * vec2(9.0, 7.0)) * 0.4); c = mix(c, c * 1.35 + 0.02, 0.45 * scuff);
diffuseColor.rgb = c;`,
    emissivemap_fragment:
      "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * uNight * 1.25 * min(vOn.z, 1.2);",
  },
);
export const paint = patch(
  new THREE.MeshStandardMaterial({
    roughness: 0.7,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -8,
    polygonOffsetUnits: -16,
  }),
  "court-line",
  `attribute vec3 tone; attribute vec3 lie; varying vec3 vTone; varying vec3 vLie; varying vec2 vAt;`,
  "vTone = tone; vLie = lie; vAt = vec2(position.x, -position.z);",
  "varying vec3 vTone; varying vec3 vLie; varying vec2 vAt;",
  {
    color_fragment:
      "float px = fwidth(vLie.x) + 0.002, on1 = clamp((vLie.y + 0.5 * px - abs(vLie.x)) / px, 0.0, 1.0) * min(1.0, 2.0 * vLie.y / px + 0.25); diffuseColor.rgb = vTone * (0.92 + 0.12 * noise2(vAt * 9.0)); diffuseColor.a = on1 * (0.80 + 0.14 * noise2(vAt * 3.0)) * (1.0 - smoothstep(0.08, 0.45, uSeason.x));",
    emissivemap_fragment:
      "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * uNight * 1.1 * min(vLie.z, 1.2);",
  },
);
/** A colour of the air photo without the haze of the flight. */
const clean = ([r, g, b]: number[]): THREE.Color => {
  const { colour, light } = rules.vivid,
    m = (r + g + b) / 3;
  return new THREE.Color().setRGB(
    ...([r, g, b].map((v) => Math.max(0, Math.min(1, ((m + (v - m) * colour) * light) / 255))) as [
      number,
      number,
      number,
    ]),
    THREE.SRGBColorSpace,
  );
};
const plain = ([r, g, b]: number[]): THREE.Color =>
  new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
export const flat = (height: Height) => {
  const known = new Map<string, number | null>(),
    at = (i: number, j: number) => {
      const key = `${i},${j}`,
        had = known.get(key);
      if (had !== undefined) return had;
      const z = height(i * STEP + 1e-3, j * STEP + 1e-3);
      known.set(key, z);
      return z;
    };
  return (x: number, y: number, mx: number, my: number): number | null => {
    const i = Math.floor(mx / STEP),
      j = Math.floor(my / STEP),
      four = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    return four.includes(null) ? null : facet(four as number[], 2, x - i * STEP, y - j * STEP);
  };
};
export type Glow = (x: number, y: number) => number;
export interface Sheet {
  at: number[];
  index: number[];
}
/** One flat part of a shape, laid on the ground; false where the ground has not come. */
export const drape = (
  level: ReturnType<typeof flat>,
  part: Spot[],
  to: Sheet,
  up: number,
  each: (x: number, y: number) => void,
): boolean => {
  const mx = part.reduce((s, p) => s + p[0], 0) / part.length,
    my = part.reduce((s, p) => s + p[1], 0) / part.length,
    z = part.map(([x, y]) => level(x, y, mx, my));
  if (z.includes(null)) return false;
  const o = to.at.length / 3,
    turn =
      part.reduce((s, p, k) => {
        const q = part[(k + 1) % part.length];
        return s + p[0] * q[1] - q[0] * p[1];
      }, 0) > 0;
  part.forEach(([x, y], k) => {
    to.at.push(x, (z[k] ?? 0) + up, -y);
    each(x, y);
  });
  for (let k = 2; k < part.length; k += 1) to.index.push(...(turn ? [o, o + k - 1, o + k] : [o, o + k, o + k - 1]));
  return true;
};
/** A painted line through points of a frame that `spot` places in the city. */
export const stripe = (
  level: ReturnType<typeof flat>,
  L: Sheet & { tone: number[]; lie: number[] },
  spot: (u: number, v: number) => Point,
  at: Point[],
  wide: number,
  tone: THREE.Color,
  glow: Glow,
): boolean => {
  const h = wide / 2,
    r = h + PAD;
  let whole = true;
  for (let k = 1; k < at.length; k += 1) {
    const [ax, ay] = at[k - 1],
      [bx, by] = at[k],
      l = Math.hypot(bx - ax, by - ay) || 1,
      ux = ((bx - ax) / l) * h,
      uy = ((by - ay) / l) * h,
      nx = -(by - ay) / l,
      ny = (bx - ax) / l,
      a = spot(ax, ay),
      n = spot(ax + nx, ay + ny),
      side = [n[0] - a[0], n[1] - a[1]];
    for (const piece of along(
      (
        [
          [ax - ux, ay - uy, -r],
          [bx + ux, by + uy, -r],
          [bx + ux, by + uy, r],
          [ax - ux, ay - uy, r],
        ] as const
      ).map(([x, y, s]) => spot(x + nx * s, y + ny * s)),
    ))
      whole =
        drape(level, piece, L, LIFT + 0.006, (x, y) => {
          L.tone.push(...tone.toArray());
          L.lie.push((x - a[0]) * side[0] + (y - a[1]) * side[1], h, glow(x, y));
        }) && whole;
  }
  return whole;
};
export const sheet = (
  from: Sheet,
  extra: [string, number[], number][],
  material: THREE.Material,
  order: number,
): THREE.Mesh => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(from.at, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      from.at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  for (const [name, list, size] of extra) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(from.index);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  m.renderOrder = order;
  return m;
};
export const ground = (yard: Yard, height: Height, glow: Glow): THREE.Mesh[] | null => {
  const level = flat(height),
    S = { at: [] as number[], tone: [] as number[], later: [] as number[], on1: [] as number[], index: [] as number[] },
    L = { at: [] as number[], tone: [] as number[], lie: [] as number[], index: [] as number[] };
  let whole = true;
  const put = (part: Spot[], to: Sheet, up: number, each: (x: number, y: number) => void): void => {
    whole = drape(level, part, to, up, each) && whole;
  };
  const corners = (c: Court): Point[] => {
      const [l, w] = rules.sports[c.sport].size;
      return (
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const
      ).map(([a, b]) => spot(c, (a * l) / 2, (b * w) / 2));
    },
    holes = yard.courts.map(corners),
    sand = plain(rules.tones.sand),
    clay = plain(rules.tones.clay),
    inner = clean(yard.tone),
    outer = clean(yard.apron);
  const V = (p: Point[]) => p.map(([x, y]) => new THREE.Vector2(x, y)),
    all = [...yard.ring, ...holes.flat()];
  const lay = (part: Spot[], tone: THREE.Color, later: THREE.Color, court: Court | null) => {
    for (const piece of along(part))
      put(piece, S, LIFT, (x, y) => {
        S.tone.push(...tone.toArray());
        S.later.push(...later.toArray());
        if (court) {
          const dx = x - court.at[0],
            dy = y - court.at[1],
            c = Math.cos(court.turn),
            s = Math.sin(court.turn);
          S.on1.push(dx * c + dy * s, dy * c - dx * s, glow(x, y), 1);
        } else S.on1.push(0, 0, glow(x, y), 0);
      });
  };
  for (const t of THREE.ShapeUtils.triangulateShape(V(yard.ring), holes.map(V)))
    lay(
      t.map((k) => all[k]),
      outer,
      sand,
      null,
    );
  yard.courts.forEach((court, k) => lay(holes[k], inner, clay, court));
  for (const court of yard.courts)
    for (const { at, wide, second } of marks(court.sport, court.also))
      whole =
        stripe(
          level,
          L,
          (x, y) => spot(court, x, y),
          at,
          wide,
          plain(second ? rules.tones.second : rules.tones.line),
          glow,
        ) && whole;
  if (!whole) return null;
  return [
    sheet(
      S,
      [
        ["tone", S.tone, 3],
        ["later", S.later, 3],
        ["on1", S.on1, 4],
      ],
      surface,
      3,
    ),
    sheet(
      L,
      [
        ["tone", L.tone, 3],
        ["lie", L.lie, 3],
      ],
      paint,
      5,
    ),
  ];
};
