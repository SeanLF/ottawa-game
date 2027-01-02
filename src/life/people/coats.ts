import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import { BufferAttribute, BufferGeometry, Vector2, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { type Extra, writer } from "../../../tools/models/glb.ts";
import { chance } from "../../base/core/hash-noise.ts";
import { bodyOf, keptOf, skullOf } from "./body.ts";
import { gearOf } from "./gear.ts";
import { io } from "./gltf-source.ts";
import { hose, kilt, kiltRadius, sash, sporran } from "./highland.ts";
import { bonnetRim, cloak, figured, gown, headwear, helmetRim, puffs } from "./period.ts";
import {
  band,
  caster,
  closest,
  cloth,
  evened,
  mixed,
  outline,
  PIECE,
  patches,
  type Shares,
  type Spot,
  skirt,
  slimmed,
} from "./tailor.ts";
import table from "./wardrobe.json" with { type: "json" };

interface Cut {
  hem: number;
  thick: number;
  old?: boolean;
  flare?: number;
  fold?: number;
}
interface CoatRow {
  cut: string;
  light?: boolean;
  pom?: boolean;
  fur?: boolean;
  bare?: boolean;
  spared?: boolean;
  cold?: string;
  hat?: string | boolean;
  scarf?: boolean;
  shawl?: boolean;
  shawled?: boolean;
  gown?: number;
  trousers?: boolean;
  boots?: boolean;
  tights?: number[];
  shaft?: boolean | number;
  sash?: boolean;
  kilt?: number;
  belt?: boolean;
  mitts?: number;
  pads?: number[];
  puffed?: number;
  knee?: number;
  sleeve?: number;
}
type Raw = Float32Array | Uint32Array | Uint8Array;
const CUTS: Record<string, Cut> = table.cuts,
  PEOPLE_ROWS: Record<string, CoatRow> = table.people,
  [from, to, ...only] = process.argv.slice(2),
  write = writer(io, true),
  CUT = "coat-3",
  AROUND = 40,
  TURN = Math.PI * 2,
  UP = new Vector3(0, 1, 0),
  SIDES: [string, number][] = [
    ["l", 1],
    ["r", -1],
  ];
await MeshoptSimplifier.ready;
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z),
  round = (n: number) => Array.from({ length: n + 1 }, (_, k) => k),
  steps = (a: number, b: number, d: number): number[] => {
    const n = Math.max(2, Math.ceil(Math.abs(b - a) / d));
    return Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
  };
const smoothed = (at: ArrayLike<number>, index: number[]): Float32Array => {
  const g = new BufferGeometry()
      .setAttribute("position", new BufferAttribute(new Float32Array(at), 3))
      .setIndex([...index]),
    one = mergeVertices(g, 1e-4);
  one.computeVertexNormals();
  const N = one.attributes.normal,
    P = one.attributes.position,
    key = (x: number, y: number, z: number) => [x, y, z].map((q) => Math.round(q * 1e4)).join(),
    known = new Map<string, number>();
  for (let k = 0; k < P.count; k += 1) known.set(key(P.getX(k), P.getY(k), P.getZ(k)), k);
  const up = new Float32Array(at.length);
  for (let k = 0; k < at.length / 3; k += 1) {
    const q = known.get(key(at[k * 3], at[k * 3 + 1], at[k * 3 + 2]));
    up.set(q === undefined ? [0, 1, 0] : [N.getX(q), N.getY(q), N.getZ(q)], k * 3);
  }
  return up;
};
export const winter = (id: string, row: CoatRow = PEOPLE_ROWS[id]) => {
  const raw = <T extends Raw>(k: string, T: { new (buffer: ArrayBufferLike): T }): T => {
    const b = readFileSync(`${from}/${id}.${k}`);
    return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
  const at = raw("v", Float32Array),
    up = raw("n", Float32Array),
    uv = raw("uv", Float32Array),
    tri = raw("t", Uint32Array),
    joint = raw("b", Uint8Array),
    share = raw("w", Float32Array),
    n = at.length / 3,
    cut = CUTS[row.cut],
    serge = row.cut === "serge",
    robe = row.cut === "robe",
    duty = row.cut === "duty" || row.cut === "hill",
    old = cut.old === true,
    tailored = old || serge || duty || ["guard", "dress", "band"].includes(row.cut);
  const body = bodyOf(id),
    names = keptOf(body.names),
    of = (name: string) => names.indexOf(name),
    rest = (name: string) => body.rest[body.names.indexOf(name)].clone(),
    tall = rest("head").y / 1.57,
    hem = cut.hem * tall,
    lowest = row.kilt ? row.kilt * tall : hem,
    skull = skullOf(id, body);
  const main = Array.from(
      { length: n },
      (_, k) => names[joint[k * 3 + [1, 2].reduce((a, q) => (share[k * 3 + q] > share[k * 3 + a] ? q : a), 0)]],
    ),
    part = Array.from({ length: n }, (_, k) =>
      uv[k * 2] < 2 / 3 - 1e-4 ? "body" : uv[k * 2 + 1] < 0.5 ? "head" : "hair",
    ),
    spot = (k: number) => v3(at[k * 3], at[k * 3 + 1], at[k * 3 + 2]);
  const some = (want: (k: number) => boolean): number[] => {
      const out: number[] = [];
      for (let k = 0; k < tri.length; k += 3)
        if (want(tri[k]) && want(tri[k + 1]) && want(tri[k + 2])) out.push(tri[k], tri[k + 1], tri[k + 2]);
      return out;
    },
    sharesOf = (k: number): Shares =>
      [0, 1, 2].map((q): [number, number] => [joint[k * 3 + q], share[k * 3 + q]]).filter(([, s]) => s > 0.01),
    all = Array.from({ length: n }, (_, k) => k);
  const trunk = /^(pelvis|spine|clavicle|neck|thigh)/,
    shoulder = rest("upperarm_l"),
    neck = rest("neck_01"),
    c = cloth(),
    weighTorso = closest(
      at,
      all.filter((k) => part[k] !== "hair" && trunk.test(main[k])),
      sharesOf,
    ),
    hip = rest("thigh_l").y,
    thighs: [number, number, number] = [of("pelvis"), of("thigh_l"), of("thigh_r")];
  const spine = ["pelvis", "spine_02", "spine_04", "neck_01", "head"].map(rest),
    middle = (y: number): number => {
      let k = 0;
      while (k < spine.length - 2 && spine[k + 1].y < y) k += 1;
      const a = spine[k],
        b = spine[k + 1],
        t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
      return a.z + (b.z - a.z) * t;
    };
  const torso = caster(
      at,
      some(
        (k) =>
          part[k] !== "hair" &&
          (trunk.test(main[k]) || (/^upperarm/.test(main[k]) && Math.abs(at[k * 3]) < shoulder.x)) &&
          !/^(head|hand)/.test(main[k]),
      ),
    ),
    top = neck.y + 0.055 * tall;
  const waist = rest("spine_02").y - (duty ? 0.035 * tall : 0),
    tagOf = (y: number): number =>
      !tailored
        ? y
        : !duty
          ? y / tall
          : y < waist
            ? 1.06 - (waist - y) / tall
            : 1.06 + (0.44 * (y - waist)) / (neck.y - waist);
  const build = { hip, waist, neck: neck.y, shoulder: shoulder.x, floor: 0 },
    sized = old ? figured({ gown: row.gown && row.gown * tall }, build) : null;
  const heights = [...steps(hem, shoulder.y - 0.06, 0.03), ...steps(shoulder.y - 0.06, top, 0.014).slice(1)],
    way = (a: number) => v3(Math.sin(a), 0, Math.cos(a));
  let last: number[] = Array(AROUND).fill(0.15);
  const rows = evened(
    heights.map((y) => {
      const from3 = v3(0, y, middle(y)),
        line = outline(Array.from({ length: AROUND }, (_, k) => torso(from3, way((k / AROUND) * TURN), 0.36)));
      if (line) last = line;
      return last.map(
        (r, k) =>
          (cut.fold ?? 0) * Math.cos((k / AROUND) * TURN * 7 + y * 9) +
          (sized
            ? sized(y, (k / AROUND) * TURN, Math.max(y > neck.y ? 0.058 : 0.08, r))
            : Math.max(
                y > neck.y ? 0.058 : 0.09,
                robe && y < hip ? 0.18 * tall * (1 + 0.16 * Math.abs(Math.sin((k / AROUND) * TURN))) : 0,
                r,
              )) +
          ((serge || row.cut === "guard") && y > neck.y - 0.02 ? 0.007 : 0) +
          cut.thick * (y > shoulder.y ? 0.62 : 1) +
          (y < hip ? (hip - y) * (cut.flare ?? 0.06) : 0),
      );
    }),
    3,
  );
  const radius = (y: number, a: number): number => {
    const past = heights.findIndex((h) => h >= y),
      k = past < 0 ? heights.length - 2 : Math.max(0, past - 1),
      t = Math.min(1, Math.max(0, (y - heights[k]) / (heights[k + 1] - heights[k]))),
      s = ((((a / TURN) % 1) + 1) % 1) * AROUND,
      i = Math.floor(s),
      f = s - i,
      on = (r: number) => rows[r][i % AROUND] * (1 - f) + rows[r][(i + 1) % AROUND] * f;
    return on(k) * (1 - t) + on(k + 1) * t;
  };
  const face = (y: number, a: number, more = 0): Vector3 =>
      way(a)
        .multiplyScalar(radius(y, a) + more)
        .add(v3(0, y, middle(y))),
    ring = (y: number, more: number, tag: number = tagOf(y)): Spot[] =>
      round(AROUND).map((k) => {
        const a = (k / AROUND) * TURN - Math.PI;
        return { p: face(y, a, more), u: k / AROUND, v: tag / 2 };
      });
  c.sheet(
    [
      ring(hem + 0.03, -0.014, duty ? tagOf(hem) : hem),
      ring(hem, -0.004, duty ? tagOf(hem) : hem),
      ...heights.map((y) => ring(y, 0)),
      ring(top, -0.012),
      ring(top - 0.05, -0.016),
    ],
    PIECE.coat,
    (p) =>
      row.gown || robe ? gown.shares(p, build, weighTorso(p), thighs) : skirt(p, hip, lowest, weighTorso(p), thighs),
  );
  if (row.kilt) {
    const own = kiltRadius(radius, { edge: hem, hem: lowest }),
      cut2 = { edge: hem, hem: lowest, middle, tall },
      hangs = (p: Vector3): Shares => skirt(p, hip, lowest, weighTorso(p), thighs);
    c.sheet(kilt(own, cut2), PIECE.fur, hangs);
    c.sheet(sporran(own, cut2), PIECE.fur, hangs);
  }
  if (row.sash)
    for (const side of sash(radius, { waist, shoulder: shoulder.y, tall, middle }))
      c.sheet(side, PIECE.scarf, weighTorso);
  const cuffs = new Map<string, { shoulder: Vector3; along: Vector3; end: number }>();
  for (const [s, sign] of SIDES) {
    const joints = [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`].map(rest),
      long = [joints[0].distanceTo(joints[1]), joints[1].distanceTo(joints[2])],
      all2 = long[0] + long[1],
      line = (d: number) =>
        d < long[0]
          ? joints[0].clone().lerp(joints[1], d / long[0])
          : joints[1].clone().lerp(joints[2], (d - long[0]) / long[1]),
      heading = (d: number) =>
        line(d + 0.05)
          .sub(line(Math.max(0, d - 0.05)))
          .normalize();
    const arm = caster(
        at,
        some((k) => part[k] === "body" && new RegExp(`^(upperarm|lowerarm|clavicle|hand)_${s}`).test(main[k])),
      ),
      weigh = closest(
        at,
        all.filter(
          (k) =>
            part[k] === "body" &&
            new RegExp(`^(upperarm|lowerarm|hand|clavicle)_${s}`).test(main[k]) &&
            Math.abs(at[k * 3]) > shoulder.x * 0.75,
        ),
        sharesOf,
      ),
      end = row.sleeve ? long[0] * row.sleeve : all2 + (serge ? -0.015 : tailored ? 0.008 : 0.034),
      along = steps(0.0, end, 0.03),
      M = 18;
    if (row.sleeve) cuffs.set(s, { shoulder: joints[0], along: joints[1].clone().sub(joints[0]).normalize(), end });
    let old = Array(M).fill(0.05);
    const slim2 = (t: number) => (sized ? ((0.074 - 0.034 * t) * shoulder.x) / (row.gown ? 0.17 : 0.21) : 1);
    const sides = (d: number) => {
      const z = heading(d),
        x = v3(0, 0, 1).addScaledVector(z, -z.z).normalize();
      return [x, z.clone().cross(x), z];
    };
    const girth = evened(
      along.map((d) => {
        const [x, y] = sides(d),
          o = line(d),
          found = outline(
            Array.from({ length: M }, (_, k) =>
              arm(
                o,
                x
                  .clone()
                  .multiplyScalar(Math.cos((k / M) * TURN))
                  .addScaledVector(y, Math.sin((k / M) * TURN)),
                0.115,
              ),
            ),
          );
        if (found) old = found;
        return old.map(
          (r, k) =>
            (robe ? 0.022 * (d / end) ** 1.4 + 0.006 * Math.cos((k / M) * TURN * 5) : 0) +
            Math.min(slim2(d / all2), Math.max(0.036, r)) +
            cut.thick * 0.72 * (d > all2 - 0.04 ? 0.6 : 1) +
            (row.puffed ? puffs(d / all2) * row.puffed : 0),
        );
      }),
      2,
    );
    const hoop = (d: number, scale: number, q: number) => {
      const [x, y] = sides(Math.max(0, d)),
        o = d < 0 ? line(0).addScaledVector(heading(0), d) : line(d);
      return round(M).map((k) => ({
        p: o
          .clone()
          .addScaledVector(x, Math.cos((k / M) * TURN) * girth[q][k % M] * scale)
          .addScaledVector(y, Math.sin((k / M) * TURN) * girth[q][k % M] * scale),
        u: duty && sign < 0 ? 1 - k / M : k / M,
        v: Math.max(0, d) / (tailored && !serge ? all2 : 1) / 2,
      }));
    };
    const hoops = [
      hoop(-0.06, 0.45, 0),
      hoop(-0.035, 0.82, 0),
      ...along.map((d, q) => hoop(d, 1, q)),
      hoop(end, 0.86, along.length - 1),
      hoop(row.sleeve ? end - 0.012 : all2 - 0.05, 0.75, along.length - 1),
    ];
    c.sheet(sign > 0 ? hoops.map((h) => h.reverse()) : hoops.map((h) => h.reverse()), PIECE.sleeve, weigh);
    if (serge || row.mitts)
      c.sheet(
        [
          [0.012, 0.98],
          [-0.02, 1.06],
          [-0.055, 1.24],
          [-0.1, 1.42],
        ].map(([d, scale]) => hoop(all2 + d, scale, along.length - 1).reverse()),
        PIECE.glove,
        weigh,
      );
  }
  if (tailored && (!old || row.belt)) {
    const high = duty ? 0.029 : 0.027,
      strap = (back: boolean) =>
        [-0.014, 0, 0.014].map((off) =>
          steps(0, 1, 0.05).map((t) => {
            const y = shoulder.y + 0.035 + (waist - shoulder.y - 0.035) * t,
              x = (back ? -1 : 1) * (-0.105 + 0.225 * t) * tall + off;
            let a = 0;
            for (let k = 0; k < 6; k += 1)
              a = Math.asin(Math.max(-1, Math.min(1, x / radius(y, back ? Math.PI - a : a))));
            return { p: face(y, back ? Math.PI - a : a, off ? 0.005 : 0.007), u: 0.5 + off * 10, v: t };
          }),
        );
    c.sheet(
      [
        [-high, 0.001],
        [-high, 0.008],
        [high, 0.008],
        [high, 0.001],
      ].map(([d, more]) => ring(waist + d, more, d + 1)),
      PIECE.hood,
      weighTorso,
    );
    if (serge)
      for (const back of [false, true])
        c.sheet(
          strap(back).map((s) => (back ? s.map((q) => ({ ...q, u: 0 })) : s)),
          PIECE.hood,
          weighTorso,
        );
    if (duty) gearOf({ c, face, radius, waist, shoulder, tall, weigh: weighTorso, rich: row.cut === "duty" });
  }
  const loop = (
    points: [Vector3, number, number][],
    thick: number,
    code: number,
    weigh: (p: Vector3) => Shares,
    tags: (t: number) => number,
  ) => {
    const M = 10,
      P = points.map(([p]) => p),
      rings = P.map((p, k) => {
        const z = P[Math.min(P.length - 1, k + 1)]
            .clone()
            .sub(P[Math.max(0, k - 1)])
            .normalize(),
          x = UP.clone().addScaledVector(z, -z.y).normalize(),
          y = z.clone().cross(x),
          [, high, deep] = points[k];
        return round(M).map((q) => ({
          p: p
            .clone()
            .addScaledVector(x, Math.cos((q / M) * TURN) * high * thick)
            .addScaledVector(y, Math.sin((q / M) * TURN) * deep * thick),
          u: q / M,
          v: tags(k / (P.length - 1)),
        }));
      });
    c.sheet(rings, code, weigh, true);
  };
  const collar = (_p: Vector3): Shares => [
    [of("spine_05"), 0.6],
    [of("neck_01"), 0.4],
  ];
  if (row.cut === "parka") {
    const y = neck.y + 0.012,
      arc = (more: number, high: number, from2: number, to2: number): [Vector3, number, number][] =>
        round(18).map((k): [Vector3, number, number] => {
          const a = from2 + ((to2 - from2) * k) / 18,
            back = Math.max(0, -Math.cos(a)) ** 0.7;
          return [face(y - back * 0.045 + high, a, more + back * 0.028), 0.55 + back * 1.35, 0.5 + back * 0.75];
        });
    loop(arc(0.01, 0, 0.9, TURN - 0.9), 0.04, PIECE.hood, collar, (t) => t);
    if (row.fur) loop(arc(0.028, 0.046, 1.0, TURN - 1.0), 0.02, PIECE.fur, collar, (t) => t);
  }
  if (row.shawled)
    c.sheet(
      cloak({
        y: neck.y,
        tall,
        reach: caster(
          at,
          some((k) => part[k] === "body" && /^(pelvis|spine|clavicle|neck|upperarm)/.test(main[k])),
        ),
        middle,
      }),
      PIECE.scarf,
      closest(
        at,
        all.filter((k) => part[k] === "body" && /^(spine|clavicle|neck|upperarm)/.test(main[k])),
        sharesOf,
      ),
    );
  else if (row.scarf !== false) {
    const y = neck.y + 0.045 * tall;
    loop(
      round(28).map((k): [Vector3, number, number] => {
        const a = (k / 28) * TURN + 0.4;
        return [
          face(y - Math.max(0, Math.cos(a)) * 0.022 + Math.sin(a * 2) * 0.004, a, 0.012),
          1.25 + 0.12 * Math.sin(a * 5),
          0.72,
        ];
      }),
      0.031,
      PIECE.scarf,
      collar,
      (t) => t,
    );
    const drop = steps(0, 0.24 * tall, 0.03),
      lie = (t: number, x: number, more: number): Vector3 => {
        const yy = y - 0.03 - t,
          r = radius(yy, 0.2) + 0.1,
          a = Math.atan2(x + 0.05 + t * 0.12, r);
        return face(yy, a, more);
      };
    const strips: [number, boolean][] = [
      [0.02, false],
      [0.006, true],
    ];
    for (const [more, flip] of strips) {
      const strip = drop.map((t) =>
        [0.0, 0.05, 0.1, 0.15, 0.195].map((x, q) => ({
          p: lie(t, x, more + (q === 0 || q === 4 ? -0.006 : 0)),
          u: q / 4,
          v: t / 0.6,
        })),
      );
      c.sheet(flip ? strip.map((s) => s.reverse()) : strip, PIECE.scarf, weighTorso);
    }
  }
  const crown = rest("head").add(v3(skull.at[0], skull.at[1], skull.at[2])),
    [wide, high, deep] = skull.size,
    rim = (z: number): number =>
      row.hat === "bonnet"
        ? bonnetRim(z)
        : row.hat === "helmet"
          ? helmetRim(z)
          : typeof row.hat === "string"
            ? 0.06
            : 0.02 - 0.92 * (0.5 - z / 2),
    head = (): Shares => [[of("head"), 1]],
    held = (p: Vector3) => v3((p.x - crown.x) / wide, (p.y - crown.y) / high, (p.z - crown.z) / deep);
  const made = headwear(row.hat, { crown, wide, high, deep });
  if (made) for (const { rings, trim } of made) c.sheet(rings, trim ? PIECE.pom : PIECE.hat, head);
  else if (row.hat === "felt") {
    const N = 40,
      low = 0.04 * high,
      tip = Math.max(high * 1.16, low + 0.118),
      oval = (x: number, z: number, y: number, v: number) =>
        round(N).map((k) => {
          const a = (k / N) * TURN - Math.PI,
            s = Math.sin(a),
            q = Math.cos(a);
          return {
            p: crown
              .clone()
              .add(v3(s * x, y + 0.012 * (s * s - q * q) * Math.min(1, Math.max(0, (x - wide * 1.2) / 0.05)), q * z)),
            u: k / N,
            v,
          };
        });
    const wall = (t: number) =>
      round(N).map((k) => {
        const a = (k / N) * TURN - Math.PI,
          dent = 0.4 * t ** 1.5 * Math.max(0, -Math.cos(4 * a)),
          slim = (1 - 0.3 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)) * (1 - dent);
        return {
          p: crown
            .clone()
            .add(v3(Math.sin(a) * wide * 1.13 * slim, low + (tip - low) * t, Math.cos(a) * deep * 1.13 * slim)),
          u: k / N,
          v: 0.3 + 0.7 * t,
        };
      });
    c.sheet(
      [
        oval(wide * 1.08, deep * 1.08, low - 0.004, 0.02),
        oval(wide + 0.088, deep + 0.098, low - 0.004, 0.1),
        oval(wide + 0.092, deep + 0.102, low, 0.12),
        oval(wide + 0.088, deep + 0.098, low + 0.004, 0.14),
        oval(wide * 1.13, deep * 1.13, low + 0.004, 0.28),
        ...[0, 0.12, 0.3, 0.5, 0.65, 0.76, 0.85, 0.92, 0.97, 0.995].map(wall),
      ],
      PIECE.hat,
      head,
    );
  } else if (row.hat === "forage") {
    const N = 36,
      low = 0.03 * high,
      band = low + 0.042,
      ring = (y: number, out: number, v: number, tip = 0) =>
        round(N).map((k) => {
          const a = (k / N) * TURN - Math.PI,
            z = Math.cos(a);
          return {
            p: crown
              .clone()
              .add(v3(Math.sin(a) * (wide * 1.1 + out), y + tip * z, z * (deep * 1.1 + out) - out * 0.12)),
            u: k / N,
            v,
          };
        });
    c.sheet(
      [
        ring(low, -0.012, 0.2),
        ring(low, 0, 0.2),
        ring(band, 0.003, 0.3),
        ring(band, 0.003, 0.4),
        ring(band + 0.02, 0.022, 0.5, 0.008),
        ring(band + 0.036, 0.038, 0.6, 0.014),
        ring(band + 0.043, 0.036, 0.64, 0.016),
        ring(band + 0.05, 0.012, 0.7, 0.018),
        ring(band + 0.052, -0.05, 0.8, 0.01),
        ring(band + 0.052, -Math.min(wide, deep) * 1.09, 0.9, 0),
      ],
      PIECE.hat,
      head,
    );
    const peak = (out: number, drop: number) =>
      round(16).map((k) => {
        const a = (k / 16 - 0.5) * 2.1,
          push = out * Math.cos(a * 0.74) ** 0.7;
        return {
          p: crown
            .clone()
            .add(
              v3(
                Math.sin(a) * (wide * 1.1 + push * 0.2),
                low + 0.004 - drop * Math.cos(a * 0.7),
                Math.cos(a) * deep * 1.1 + push,
              ),
            ),
          u: k / 16,
          v: 0.05,
        };
      });
    c.sheet([peak(0, 0), peak(0.026, 0.012), peak(0.05, 0.03)], PIECE.hat, head);
    c.sheet(
      [peak(0, 0.003), peak(0.026, 0.015), peak(0.05, 0.033)].map((r) => r.reverse()),
      PIECE.hat,
      head,
    );
  } else if (row.hat === "cap") {
    const N = 28,
      low = 0.02 * high,
      ring = (y: number, out: number) =>
        round(N).map((k) => {
          const a = (k / N) * TURN - Math.PI;
          return { p: crown.clone().add(v3(Math.sin(a) * wide * out, y, Math.cos(a) * deep * out)), u: k / N, v: 0.5 };
        });
    c.sheet(
      [
        ring(low, 0.98),
        ring(low, 1.09),
        ring(low + 0.045, 1.12),
        ring(low + 0.078, 1.13),
        ...[0.25, 0.5, 0.72, 0.88, 0.97, 1].map((t) =>
          ring(
            low + 0.078 + (high * 1.2 - low - 0.078) * Math.sin((t * Math.PI) / 2),
            1.13 * Math.sqrt(Math.max(0.0004, 1 - t * t)),
          ),
        ),
      ],
      PIECE.hat,
      head,
    );
    const peak = (out: number, drop: number) =>
      round(14).map((k) => {
        const a = (k / 14 - 0.5) * 2.3,
          push = out * Math.cos(a * 0.68) ** 0.8;
        return {
          p: crown
            .clone()
            .add(
              v3(
                Math.sin(a) * (wide * 1.08 + push * 0.25),
                low + 0.012 - drop * Math.cos(a * 0.7),
                Math.cos(a) * deep * 1.08 + push,
              ),
            ),
          u: k / 14,
          v: 0.5,
        };
      });
    c.sheet([peak(0, 0), peak(0.04, 0.008), peak(0.078, 0.022)], PIECE.hat, head);
    c.sheet(
      [peak(0, 0.004), peak(0.04, 0.012), peak(0.078, 0.026)].map((r) => r.reverse()),
      PIECE.hat,
      head,
    );
  } else if (row.hat === "bearskin") {
    const N = 40,
      tuft = (k: number, q: number) => (chance(k % N, q) - 0.5) * 0.011;
    const ring = (t: number, q: number, scale = 1) =>
      round(N).map((k) => {
        const a = (k / N) * TURN - Math.PI,
          swell = Math.sin((Math.min(1, t / 0.6) * Math.PI) / 2),
          dome = Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (t - 0.58) / 0.42) ** 2.4)) * scale,
          low = -0.022 - 0.035 * Math.max(0, -Math.cos(a)),
          rough = t > 0 ? tuft(k, q) : 0;
        return {
          p: crown
            .clone()
            .add(
              v3(
                Math.sin(a) * ((wide * 1.12 + 0.06 * swell) * dome + rough),
                low + (0.345 - low) * t + rough,
                Math.cos(a) * ((deep * 1.12 + 0.05 * swell) * dome + rough),
              ),
            ),
          u: k / N,
          v: t,
        };
      });
    c.sheet(
      [
        ring(0, 0, 0.92),
        ...[0, 0.05, 0.12, 0.2, 0.29, 0.38, 0.47, 0.56, 0.65, 0.73, 0.8, 0.86, 0.91, 0.95, 0.98, 1].map((t, q) =>
          ring(t, q),
        ),
      ],
      PIECE.hat,
      head,
    );
    const skin = caster(
        at,
        some((k) => part[k] === "head"),
      ),
      brow = crown.y - 0.024,
      chin =
        Math.min(
          ...all
            .filter((k) => part[k] === "head" && Math.abs(at[k * 3]) < 0.012 && at[k * 3 + 2] > crown.z + deep * 0.72)
            .map((k) => at[k * 3 + 1]),
        ) + 0.02,
      LINKS = 36;
    const link = (k: number) => {
        const s = (k / LINKS) * 2 - 1,
          a = s * 1.42,
          y = chin + (brow - chin) * Math.abs(s) ** 1.35,
          from2 = v3(0, y, crown.z);
        return { from2, a, r: skin(from2, way(a), 0.2) ?? deep };
      },
      reach = round(LINKS).map(link),
      eased = reach.map((one, k) => {
        const near2 = reach.slice(Math.max(0, k - 2), k + 3).map((q) => q.r);
        return Math.max(one.r, near2.reduce((x, r) => x + r, 0) / near2.length);
      });
    c.sheet(
      [
        [-0.0065, 0.0005],
        [0, 0.0055],
        [0.0065, 0.0005],
      ].map(([rise, out]) =>
        reach.map(({ from2, a }, k) => ({
          p: from2
            .clone()
            .addScaledVector(way(a), eased[k] + 0.0015 + out)
            .add(v3(0, rise, 0)),
          u: k / LINKS,
          v: 0.5 + rise * 40,
        })),
      ),
      PIECE.pom,
      head,
    );
  } else if (row.hat === "beret") {
    const N = 32,
      low = 0.16 * high,
      band = low + 0.024,
      tip = high * 1.27,
      ring = (y: number, out: number, lean = 0) =>
        round(N).map((k) => {
          const a = (k / N) * TURN - Math.PI,
            x = Math.sin(a) * wide * out;
          return {
            p: crown.clone().add(v3(x - 0.02 * lean, y + (x < 0 ? 0.24 : 0.06) * x * lean, Math.cos(a) * deep * out)),
            u: k / N,
            v: lean ? 0.5 + lean / 2 : 0.2,
          };
        });
    c.sheet(
      [
        ring(low, 1),
        ring(low, 1.1),
        ring(band, 1.12),
        ...[0.15, 0.32, 0.5, 0.66, 0.8, 0.9, 0.96, 1].map((t) =>
          ring(
            band + (tip - band) * t,
            1.12 + 0.2 * Math.sin((Math.min(1, t / 0.5) * Math.PI) / 2) - 1.3 * Math.max(0, (t - 0.5) / 0.5) ** 3,
            t,
          ),
        ),
      ],
      PIECE.hat,
      head,
    );
  } else if (row.hat !== false) {
    const N = 28,
      cap = (low: number, grow: number) =>
        round(N).map((k) => {
          const a = (k / N) * TURN - Math.PI,
            x = Math.sin(a),
            z = Math.cos(a),
            edge = rim(Math.cos(a)),
            y = edge + (1 - edge) * Math.sin(low),
            side = y < 0 ? 1 : Math.sqrt(Math.max(0, 1 - y * y));
          return {
            p: crown.clone().add(v3(x * side * wide * 1.1 * grow, y * high * 1.24, z * side * deep * 1.08 * grow)),
            u: k / N,
            v: (low / Math.PI) * 2,
          };
        });
    c.sheet(
      [
        cap(0.02, 0.95),
        cap(0, 1.05),
        cap(0.1, 1.09),
        cap(0.24, 1.09),
        cap(0.3, 1.03),
        ...steps(0.42, Math.PI / 2 - 0.02, 0.16).map((l) => cap(l, 1)),
      ],
      PIECE.hat,
      head,
      false,
    );
    if (row.pom) {
      const o = crown.clone().add(v3(0, high * 1.24 + 0.022, -0.006));
      c.sheet(
        steps(-1.45, 1.45, 0.42).map((l) =>
          round(12).map((k) => ({
            p: o
              .clone()
              .add(
                v3(
                  Math.sin((k / 12) * TURN) * Math.cos(l),
                  Math.sin(l),
                  Math.cos((k / 12) * TURN) * Math.cos(l),
                ).multiplyScalar(0.034 + 0.003 * Math.sin(k * 5 + l * 9)),
              ),
            u: k / 12,
            v: l / 4 + 0.5,
          })),
        ),
        PIECE.pom,
        head,
      );
    }
  }
  if (row.gown)
    c.sheet(gown.rings({ ...build, tall, hem: row.gown * tall, middle: middle(hip) }), PIECE.fur, (p) =>
      gown.shares(p, build, weighTorso(p), thighs),
    );
  const limbs: ((y: number, k: number) => Vector3)[] = [],
    bodyOnly = caster(
      at,
      some((k) => part[k] === "body" && /^(pelvis|thigh)/.test(main[k])),
    ),
    forks = [-0.05, -0.02, 0.01, 0.04]
      .map((z) => bodyOnly(v3(0, hip + 0.02, z), v3(0, -1, 0), 0.27 * tall))
      .filter((d) => d !== null),
    fork = forks.length ? hip + 0.02 - Math.max(...forks) : hip - 0.09 * tall,
    bridged = !row.gown,
    suited = serge || row.trousers,
    easing = (a: number, b: number, y: number): number => {
      const t = Math.min(1, Math.max(0, (y - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  const hung = (p: Vector3): Shares => skirt(p, hip, lowest, weighTorso(p), thighs);
  const shaft = serge ? 0.44 * tall : row.shaft ? (row.shaft === true ? 0.3 : row.shaft) * tall : 0;
  for (const [s, sign] of SIDES) {
    const foot = [...new Set(some((k) => part[k] === "body" && main[k] === `foot_${s}`))],
      own = some((k) => part[k] === "body" && main[k] === `foot_${s}`);
    if (row.boots !== false) {
      const welded = smoothed(at, own),
        base = c.at.length / 3,
        spots = new Map(foot.map((k, q) => [k, base + q]));
      for (const k of foot) {
        const p = spot(k).add(v3(welded[k * 3], welded[k * 3 + 1], welded[k * 3 + 2]).multiplyScalar(0.009));
        c.at.push(p.x, Math.max(0.001, p.y), p.z);
        c.uv.push(0.5, Math.max(0, p.y) / 2);
        c.piece.push(PIECE.boot);
        c.shares.push(sharesOf(k));
      }
      for (const k of own) {
        const spot = spots.get(k);
        if (spot === undefined) throw new Error("no spot");
        c.index.push(spot);
      }
    }
    const joints = [`thigh_${s}`, `calf_${s}`, `foot_${s}`].map(rest),
      line = (y: number) => {
        const [a, b, d] = joints;
        return y > b.y
          ? b.clone().lerp(a, (y - b.y) / (a.y - b.y))
          : d.clone().lerp(b, Math.max(0, (y - d.y) / (b.y - d.y)));
      },
      leg = caster(
        at,
        some((k) => part[k] === "body" && new RegExp(`^(thigh|calf|foot)_${s}`).test(main[k])),
      ),
      weigh = closest(
        at,
        all.filter((k) => part[k] === "body" && new RegExp(`^(thigh|calf|foot|pelvis)(_${s})?$`).test(main[k])),
        sharesOf,
      );
    const inside = (p: Vector3): Shares => mixed(weigh(p), hung(p), easing(hem - 0.04, hem + 0.03, p.y)),
      reach = suited ? Math.max(Math.min(hip, hem) + 0.05, fork + 0.05) : fork + 0.05;
    const tube = (
      levels: number[],
      more: number | ((y: number, a: number) => number),
      code: number,
      near: boolean,
      held2: (p: Vector3) => Shares = weigh,
    ) => {
      let old: number[] = Array(18).fill(0.06);
      const wide2 = evened(
        levels.map((y) => {
          const o = line(y).setY(y),
            got = outline(
              Array.from({ length: 18 }, (_, k) => {
                const w = way((k / 18) * TURN),
                  found = leg(o, w, 0.16, near),
                  inward = -sign * w.x;
                if (near || y < fork - 0.1 || inward < 0.05) return found;
                const half = Math.min(0.15, (Math.abs(o.x) - 0.004) / inward);
                return Math.max(found ?? 0, (y > fork && inward > 0.2 ? half : bodyOnly(o, w, half)) ?? 0) || null;
              }),
            );
          if (got) old = got;
          const slim = row.kilt ? hose(y / tall) : null;
          if (slim !== null) return Array(18).fill(slim * tall + (near ? 0.006 + 0.02 * Math.max(0, 1 - y / 0.12) : 0));
          return old.map((r, k) =>
            Math.max(
              r + (typeof more === "function" ? more(y, (k / 18) * TURN) : more),
              y < joints[1].y && !near ? 0.076 : 0,
            ),
          );
        }),
        2,
      );
      c.sheet(
        levels.map((y, q) =>
          round(18).map((k) => ({
            p: line(y)
              .setY(y)
              .add(way((k / 18) * TURN).multiplyScalar(wide2[q][k % 18])),
            u: tailored && sign < 0 ? 1 - k / 18 : k / 18,
            v: y / 2,
          })),
        ),
        code,
        held2,
      );
      return (y: number, k: number) => {
        const q = Math.min(levels.length - 1, Math.max(0, Math.round((y - levels[0]) / (levels[1] - levels[0]))));
        return line(y)
          .setY(y)
          .add(way((k / 18) * TURN).multiplyScalar(wide2[q][k % 18]));
      };
    };
    if (serge)
      limbs.push(
        tube(
          steps(shaft - 0.012, reach, 0.03),
          (y, a) => {
            const t = (y / tall - 0.66) / 0.16;
            return 0.008 + 0.05 * Math.exp(-t * t) * Math.max(0, sign * Math.sin(a)) ** 1.5;
          },
          PIECE.leg,
          false,
          inside,
        ),
      );
    else if (row.trousers) {
      const pads = row.pads,
        ankle = row.cut === "captain" ? shaft - 0.035 : 0.05;
      limbs.push(
        tube(
          steps(row.knee ? row.knee * tall : ankle, reach, pads ? 0.024 : 0.035),
          pads
            ? (y: number) =>
                pads[1] + (pads[2] - pads[1]) * (1 - easing(pads[0] * tall - 0.012, pads[0] * tall + 0.012, y))
            : row.knee
              ? 0.022
              : 0.013,
          PIECE.leg,
          false,
          inside,
        ),
      );
    } else if (bridged) limbs.push(tube(steps(Math.min(hem, fork) + 0.03, reach, 0.035), 0, PIECE.leg, false, inside));
    if (row.boots !== false && shaft)
      tube(
        steps(row.kilt ? 0.062 : 0.045, shaft, 0.025),
        row.cut === "captain"
          ? 0.024
          : old
            ? 0.007
            : serge
              ? (y: number) => 0.011 + 0.014 * Math.max(0, 1 - y / 0.18)
              : 0.014,
        PIECE.boot,
        true,
      );
  }
  const sewn = c.at.length / 3;
  if (bridged) {
    const low = suited ? fork - 0.03 * tall : Math.max(fork, hem + 0.02),
      high = Math.max(hem + 0.05, low + 0.08),
      natural = closest(
        at,
        all.filter((k) => part[k] === "body" && /^(pelvis|thigh)/.test(main[k])),
        sharesOf,
      );
    const hoop2 = (y: number, scale: number): Spot[] => {
      const z = middle(y),
        all3 = round(AROUND - 1).flatMap((k) => {
          const w = way((k / AROUND) * TURN),
            d = y > fork + 0.02 ? bodyOnly(v3(0, y, z), w, 0.3) : null;
          return d === null ? [] : [new Vector2(w.z * d, w.x * d)];
        }),
        made = band(
          [
            ...all3,
            ...limbs.flatMap((limb) =>
              round(17).map((k) => {
                const p = limb(y, k);
                return new Vector2(p.z - z, p.x);
              }),
            ),
          ],
          AROUND,
        );
      if (!made) throw new Error("no band");
      const r = made;
      return round(AROUND).map((k) => {
        const a = (k / AROUND) * TURN - Math.PI,
          wide3 = Math.min(
            r[(k + AROUND / 2) % AROUND] - 0.005,
            radius(Math.max(y, hem), a) - 0.014 - 0.016 * easing(hem, hem + 0.1, y),
          );
        return {
          p: way(a)
            .multiplyScalar(wide3 * scale)
            .add(v3(0, y, z)),
          u: 0.75,
          v: y / 2,
        };
      });
    };
    c.sheet(
      [[low, 0.02], [low, 0.6], [low + 0.006, 0.9], ...steps(low + 0.025, high, 0.03).map((y) => [y, 1])].map(
        ([y, scale]) => hoop2(y, scale),
      ),
      PIECE.leg,
      (p) => mixed(natural(p), hung(p), easing(hem, hem + 0.05, p.y)),
    );
  }
  const bareArm = (k: number): boolean => {
    const m = main[k];
    if (!row.sleeve || part[k] !== "body") return false;
    if (/^(lowerarm|hand)/.test(m)) return true;
    const cuff = cuffs.get(m.slice(-1));
    return m.startsWith("upperarm") && !!cuff && spot(k).sub(cuff.shoulder).dot(cuff.along) >= cuff.end - 0.02;
  };
  const cover = (k: number): boolean => {
    const y = at[k * 3 + 1],
      m = main[k];
    if (row.gown && /^(pelvis|thigh|calf)/.test(m) && (y > 0.12 || part[k] !== "body")) return true;
    if (old && part[k] === "hair" && !row.shawl && y < neck.y + 0.02) return true;
    if (part[k] === "hair" && !row.shawl) {
      const z = at[k * 3 + 2] - middle(y);
      return (
        y < top + 0.01 &&
        Math.hypot(at[k * 3], z) < radius(y, Math.atan2(at[k * 3], z)) + (row.cut === "parka" ? 0.06 : 0.03)
      );
    }
    if (part[k] === "hair") return Boolean(row.shawl && /^(spine|clavicle|upperarm)/.test(m));
    if (part[k] === "head") return /^(spine|clavicle|neck|upperarm)/.test(m) && y < neck.y + (row.shawl ? 0.02 : -0.03);
    if (row.shawl && /^upperarm/.test(m)) return true;
    if (/^(spine|clavicle|neck|upperarm|lowerarm)/.test(m)) return !bareArm(k);
    if (/^pelvis/.test(m)) return row.trousers || y > hem + 0.05;
    if (row.kilt && (/^(thigh|calf)/.test(m) || (/^foot/.test(m) && y > 0.07))) return true;
    if (/^(thigh|calf)/.test(m)) return y > hem + 0.05 || Boolean(row.trousers && y > 0.09);
    return false;
  };
  const shoes = new Set(
    patches(tri, n)
      .filter((ks) => ks.every((k) => part[k] === "body" && /^foot/.test(main[k])))
      .flat(),
  );
  const tights = row.tights,
    legs = new Set(
      tights
        ? patches(tri, n)
            .filter((ks) =>
              ks.every(
                (k) =>
                  part[k] === "body" &&
                  at[k * 3 + 1] >= tights[0] &&
                  at[k * 3 + 1] <= tights[1] &&
                  Math.abs(at[k * 3]) > 0.02,
              ),
            )
            .flat()
        : [],
    );
  const wrist = (k: number) =>
      /^lowerarm/.test(main[k]) && ["l", "r"].some((s) => spot(k).distanceTo(rest(`hand_${s}`)) < 0.03),
    skirts = new Set(
      legs.size && tights
        ? patches(tri, n)
            .filter((ks) => ks.some((k) => at[k * 3 + 1] > hem) || ks.every((k) => at[k * 3 + 1] > tights[0]))
            .flat()
        : [],
    ),
    socks = (k: number) =>
      serge && part[k] === "body" && /^foot/.test(main[k]) && !shoes.has(k) && at[k * 3 + 1] > 0.05,
    skirted = (k: number) =>
      skirts.has(k) && part[k] === "body" && !legs.has(k) && /^(pelvis|thigh|calf)/.test(main[k]),
    gone = (k: number) => (cover(k) || skirted(k) || socks(k)) && !wrist(k),
    kept: number[] = [];
  for (let k = 0; k < tri.length; k += 3)
    if (!(gone(tri[k]) && gone(tri[k + 1]) && gone(tri[k + 2]))) kept.push(tri[k], tri[k + 1], tri[k + 2]);
  const own = Float32Array.from(at),
    puff = new Uint8Array(n),
    code = new Uint8Array(n),
    under = new Uint8Array(n);
  for (let k = 0; k < n; k += 1) {
    const p = spot(k),
      q = held(p),
      out = Math.hypot(q.x / 1.06, q.y / 1.19, q.z / 1.04);
    if (
      row.hat !== false &&
      part[k] !== "body" &&
      /^(head|lid)/.test(main[k]) &&
      q.y > rim(Math.max(-1, Math.min(1, q.z))) + 0.08
    )
      under[k] = 1;
    if (
      row.hat !== false &&
      part[k] !== "body" &&
      /^(head|lid)/.test(main[k]) &&
      q.y > rim(Math.max(-1, Math.min(1, q.z))) - 0.18 &&
      out > 0.97
    ) {
      const r = 0.97 / out;
      own.set(p.clone().sub(crown).multiplyScalar(r).add(crown).toArray(), k * 3);
      puff[k] = Math.min(255, Math.round(((1 / r - 1) / 1.5) * 255));
    }
    if (part[k] === "hair" && /^(spine|neck|clavicle)/.test(main[k]) && p.y < top) {
      const a = Math.atan2(p.x, p.z - middle(p.y)),
        need = radius(p.y, a) + 0.02,
        now = Math.hypot(p.x, p.z - middle(p.y));
      if (now < need) own.set(face(p.y, a, 0.02).toArray(), k * 3);
    }
    if (bareArm(k)) code[k] = PIECE.forearm;
    else if (part[k] === "body" && /^hand/.test(main[k])) {
      code[k] = PIECE.glove;
      if (row.mitts)
        own.set(p.addScaledVector(v3(up[k * 3], up[k * 3 + 1], up[k * 3 + 2]).normalize(), row.mitts).toArray(), k * 3);
    }
    if (legs.has(k)) code[k] = PIECE.leg;
    if (row.boots !== false && shoes.has(k)) code[k] = PIECE.shoe;
  }
  const base = n,
    index = Uint32Array.from([...kept, ...c.index.map((k) => k + base)]),
    total = n + c.at.length / 3,
    AT = new Float32Array([...own, ...c.at]),
    UVS = new Float32Array([...uv, ...c.uv]),
    UPS = new Float32Array([...up, ...smoothed(c.at, c.index)]),
    GARB = new Uint8Array([...code, ...c.piece]),
    PUFF = new Uint8Array(total),
    J = new Uint8Array(total * 4),
    W = new Float32Array(total * 4);
  PUFF.set(puff);
  if (row.gown)
    for (let k = n; k < total; k += 1)
      if (GARB[k] === PIECE.fur) PUFF[k] = Math.round(255 * gown.lap(AT[k * 3 + 1], rest("calf_l").y));
  for (let k = 0; k < total; k += 1)
    if (k < n ? part[k] === "body" && /^(thigh|calf|pelvis)/.test(main[k]) : GARB[k] === PIECE.leg && k - n < sewn) {
      const p = v3(AT[k * 3], AT[k * 3 + 1], AT[k * 3 + 2]),
        s = p.x < 0 ? "r" : "l";
      AT.set(slimmed(p, lowest, [rest(`thigh_${s}`), rest(`calf_${s}`)], fork).toArray(), k * 3);
    }
  for (let k = 0; k < total; k += 1) {
    const s = k < n ? sharesOf(k) : c.shares[k - n],
      sum = s.reduce((a, [, w]) => a + w, 0);
    s.slice(0, 3).forEach(([b, w], q) => {
      J[k * 4 + q] = b;
      W[k * 4 + q] = w / sum;
    });
  }
  const extra: Extra = {
    TEXCOORD_0: ["VEC2", 2, Float32Array, UVS, false],
    JOINTS_0: ["VEC4", 4, Uint8Array, J, false],
    WEIGHTS_0: ["VEC4", 4, Float32Array, W, false],
    _GARB: ["SCALAR", 1, Uint8Array, GARB, false],
    _PUFF: ["SCALAR", 1, Uint8Array, PUFF, true],
  };
  return {
    at: AT,
    up: UPS,
    index,
    total,
    skull: crown.toArray().map((q) => +q.toFixed(4)),
    extra,
    garb: GARB,
    fine: row.hat === "bearskin" ? PIECE.pom : null,
    uv: UVS,
    under,
    made: c.index.length / 3,
    kept: kept.length / 3,
  };
};
export const lighter = (
  {
    at,
    up,
    index,
    total,
    garb,
    uv,
    fine = null,
  }: {
    at: Float32Array;
    up: Float32Array;
    index: Uint32Array;
    total: number;
    garb: ArrayLike<number>;
    uv: Float32Array;
    fine?: number | null;
  },
  goal: number,
  error: number,
  loose: boolean,
) => {
  const attr = new Float32Array(total * 5),
    lock = new Uint8Array(total),
    spots = new Map<string, Set<string>>();
  for (let k = 0; k < total; k += 1)
    attr.set([up[k * 3], up[k * 3 + 1], up[k * 3 + 2], uv[k * 2], uv[k * 2 + 1]], k * 5);
  if (fine !== null && !loose) for (let k = 0; k < total; k += 1) if (garb[k] === fine) lock[k] = 1;
  if (loose) {
    const key = (k: number) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]].map((v) => Math.round(v * 1e4)).join(),
      ink = (k: number) => `${garb[k]},${Math.round(uv[k * 2] * 400)},${Math.round(uv[k * 2 + 1] * 400)}`;
    for (const k of new Set(index)) spots.set(key(k), (spots.get(key(k)) ?? new Set()).add(ink(k)));
    for (const k of new Set(index)) {
      const spot = spots.get(key(k));
      if (spot && spot.size > 1) lock[k] = 2;
    }
  }
  return new Uint32Array(
    MeshoptSimplifier.simplifyWithAttributes(
      index,
      at,
      3,
      attr,
      5,
      [0.3, 0.3, 0.3, 1.5, 1.5],
      lock,
      Math.min(index.length, goal * 3),
      error,
      loose ? ["Prune", "Permissive"] : ["Prune"],
    )[0],
  );
};
if (import.meta.main) {
  if (existsSync(`${to}/${CUT}.json`))
    throw new Error(
      `${CUT} is there already and the page may read it: choose a new name here and in instanced-people.ts`,
    );
  let bytes = 0;
  const skulls: Record<string, { skull: number[] }> = {};
  for (const id of only.length ? only : Object.keys(PEOPLE_ROWS)) {
    const m = winter(id),
      told: string[] = [];
    skulls[id] = { skull: m.skull };
    const levels: [string, number, number, boolean][] = [
      ["near", 6400, 0.012, false],
      ["far", 1500, 0.2, true],
    ];
    for (const [level, goal, error, loose] of levels) {
      const path = `${to}/${id}-${CUT}-${level}.glb`,
        count = await write(path, m.at, m.up, m.extra, lighter(m, goal, error, loose)),
        size = statSync(path).size;
      bytes += size;
      told.push(`${level} ${count} tris ${(size / 1e3).toFixed(0)} KB`);
    }
    console.log(
      id,
      PEOPLE_ROWS[id].cut,
      `body ${m.kept} + clothes ${m.made}`,
      told.join("; "),
      "skull",
      m.skull.join(),
    );
  }
  if (!only.length) writeFileSync(`${to}/${CUT}.json`, JSON.stringify(skulls));
  console.log((bytes / 1e6).toFixed(2), "MB");
}
