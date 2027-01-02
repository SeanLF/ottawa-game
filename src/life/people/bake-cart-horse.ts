import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { Vector3 } from "three";
import { slim, writer } from "../../../tools/models/glb.ts";
import { io } from "./gltf-source.ts";
import { caster, patches, type Shares } from "./tailor.ts";

interface Mesh {
  at: number[];
  up: number[];
  uv: number[];
  joints: number[];
  shares: number[];
  garb: number[];
  puff: number[];
  index: number[];
}
const [from, folk] = process.argv.slice(2),
  NAME = "cart-horse",
  SHEET = [1536, 1024],
  BOX = { leather: [1040, 256, 224, 224], strap: [1280, 256, 112, 224], iron: [1408, 256, 112, 224] },
  SKIN = 0.667,
  GARB = { coat: 1, hair: 6, tack: 9 },
  NEAR = 6200,
  FAR = 1300,
  TURN = Math.PI * 2;
if (existsSync(`${folk}/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name`);
const raw = <T extends Float32Array | Uint8Array | Uint32Array>(
  k: string,
  Kind: { new (buffer: ArrayBufferLike): T },
): T => {
  const b = readFileSync(`${from}/horse.${k}`);
  return new Kind(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const old = {
    at: raw("v", Float32Array),
    up: raw("n", Float32Array),
    uv: raw("uv", Float32Array),
    tri: raw("t", Uint32Array),
    bone: raw("b", Uint8Array),
    share: raw("w", Float32Array),
  },
  count = old.at.length / 3;
const SPINE = 0,
  PELVIS = 1,
  HEAD = 4,
  LOW = new Map([
    [8, 0.75],
    [9, 1],
    [10, 1],
    [12, 0.45],
    [13, 1],
    [14, 1],
    [16, 0.75],
    [17, 1],
    [18, 1],
    [20, 0.45],
    [21, 1],
    [22, 1],
  ]);
const skin = (k: number) => old.uv[k * 2] < SKIN,
  hair = (k: number) => !skin(k) && old.uv[k * 2 + 1] > 0.484;
const keeps = new Uint8Array(count);
for (const piece of patches(old.tri, count)) {
  const tack = !skin(piece[0]) && !hair(piece[0]),
    low = Math.min(...piece.map((k) => old.at[k * 3]));
  for (const k of piece) keeps[k] = tack && low < 1.3 ? 0 : 1;
}
const body = old.tri.filter((_, q) => skin(old.tri[q - (q % 3)])),
  cast = caster(old.at, Array.from(body)),
  out = (o: Vector3, d: Vector3, most = 0.7) => cast(o, d.normalize(), most);
const mesh = (): Mesh => ({ at: [], up: [], uv: [], joints: [], shares: [], garb: [], puff: [], index: [] });
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const sheet = (m: Mesh, rows: Vector3[][], box: keyof typeof BOX, weigh: (p: Vector3) => Shares, closed = false) => {
  const base = m.at.length / 3,
    wide = rows[0].length,
    [x, y, w, h] = BOX[box],
    n = rows.map((r) => r.map(() => new Vector3())),
    at = (r: number, k: number) => rows[r][closed ? (k + wide) % wide : Math.min(wide - 1, Math.max(0, k))];
  for (let r = 0; r < rows.length; r += 1)
    for (let k = 0; k < wide; k += 1)
      n[r][k] = at(r, k + 1)
        .clone()
        .sub(at(r, k - 1))
        .cross(rows[Math.min(rows.length - 1, r + 1)][k].clone().sub(rows[Math.max(0, r - 1)][k]))
        .normalize();
  const mid = rows
      .flat()
      .reduce((s, p) => s.add(p), new Vector3())
      .divideScalar(rows.length * wide),
    out2 = rows.flat().reduce((s, p, q) => s + p.clone().sub(mid).dot(n.flat()[q]), 0) < 0 ? -1 : 1;
  rows.forEach((row, r) => {
    row.forEach((p, k) => {
      m.at.push(...p);
      m.up.push(...n[r][k].multiplyScalar(out2));
      m.uv.push(
        (x + 4 + (r / Math.max(1, rows.length - 1)) * (w - 8)) / SHEET[0],
        (y + 4 + (k / Math.max(1, wide - 1)) * (h - 8)) / SHEET[1],
      );
      const own = weigh(p);
      m.joints.push(own[0][0], own[1]?.[0] ?? 0, 0, 0);
      const b = Math.round((own[1]?.[1] ?? 0) * 255);
      m.shares.push(255 - b, b, 0, 0);
      m.garb.push(GARB.tack);
      m.puff.push(0);
    });
  });
  for (let r = 0; r + 1 < rows.length; r += 1)
    for (let k = 0; k + (closed ? 0 : 1) < wide; k += 1) {
      const a = base + r * wide + k,
        b = base + r * wide + ((k + 1) % wide),
        c = a + wide,
        d = b + wide;
      m.index.push(...(out2 > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
    }
};
const v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  trunk = (p: Vector3): Shares => {
    const back = smooth(-0.05, -0.45, p.x);
    return back <= 0
      ? [[SPINE, 1]]
      : back >= 1
        ? [[PELVIS, 1]]
        : [
            [SPINE, 1 - back],
            [PELVIS, back],
          ];
  },
  evened = (r: number[]) => r.map((d, k) => (r[(k + r.length - 1) % r.length] + 2 * d + r[(k + 1) % r.length]) / 4);
const band = (
  m: Mesh,
  x: number,
  wide: number,
  a0: number,
  a1: number,
  off: number,
  n: number,
  box: keyof typeof BOX = "strap",
  lean = 0,
) => {
  const rows = [-0.5, 0.5].map((s) => {
    const far = Array.from({ length: n }, (_, k) => {
        const a = ((a0 + ((a1 - a0) * k) / (n - 1)) * Math.PI) / 180,
          o = v(x + s * wide + lean * Math.abs(Math.sin(a)), 1.3, 0),
          d = v(0, Math.cos(a), Math.sin(a));
        return { o, d, far: out(o, d) ?? 0.32 };
      }),
      even = evened(far.map((f) => f.far));
    return far.map((f, k) =>
      f.o.clone().addScaledVector(f.d, (k === 0 || k === n - 1 ? f.far : Math.max(f.far, even[k])) + off),
    );
  });
  sheet(m, rows, box, trunk);
  return rows;
};
const strap = (
  m: Mesh,
  line: Vector3[],
  wide: number,
  weigh: (p: Vector3) => Shares,
  box: keyof typeof BOX = "strap",
  across = v(0, 1, 0),
) =>
  sheet(
    m,
    [-0.5, 0.5].map((s) => line.map((p) => p.clone().addScaledVector(across, s * wide))),
    box,
    weigh,
  );
const tack = (m: Mesh, fine: boolean) => {
  const n = fine ? 28 : 12,
    top = v(0.5, 1.76, 0),
    low = v(0.96, 1.02, 0),
    mid = top.clone().lerp(low, 0.5),
    long = low.clone().sub(top).normalize(),
    side = v(0, 0, 1),
    ahead = v(-long.y, long.x, 0).multiplyScalar(-1).normalize();
  const reach = evened(
      evened(
        Array.from({ length: n }, (_, k) => {
          const a = (k / n) * TURN;
          return (
            out(mid.clone(), long.clone().multiplyScalar(-Math.cos(a)).addScaledVector(side, Math.sin(a)), 0.62) ?? 0.3
          );
        }),
      ),
    ),
    sides = fine ? 7 : 4;
  sheet(
    m,
    Array.from({ length: sides + 1 }, (_, q) => {
      const b = (q / sides) * TURN;
      return reach.map((r, k) => {
        const a = (k / n) * TURN,
          thick = 0.045 + (0.02 * (1 - Math.cos(a))) / 2,
          way = long.clone().multiplyScalar(-Math.cos(a)).addScaledVector(side, Math.sin(a));
        return mid
          .clone()
          .addScaledVector(way, r + 0.028 + Math.cos(b) * thick * 0.72)
          .addScaledVector(ahead, Math.sin(b) * thick * 1.25);
      });
    }),
    "leather",
    () => [
      [SPINE, 0.55],
      [2, 0.45],
    ],
    true,
  );
  band(m, 0.13, 0.13, -46, 46, 0.034, fine ? 15 : 7, "leather");
  band(m, 0.13, 0.07, 46, 314, 0.016, fine ? 25 : 11);
  band(m, -0.52, 0.045, -98, 98, 0.02, fine ? 19 : 9, "strap", -0.02);
  const spine = Array.from({ length: fine ? 9 : 4 }, (_, k) => {
    const x = 0.06 - (0.66 * k) / (fine ? 8 : 3),
      o = v(x, 1.3, 0);
    return o.clone().addScaledVector(v(0, 1, 0), (out(o, v(0, 1, 0)) ?? 0.36) + 0.014);
  });
  strap(m, spine, 0.045, trunk, "strap", side);
  const seat = v(-0.42, 1.12, 0),
    m2 = fine ? 21 : 9,
    round = evened(
      Array.from({ length: m2 }, (_, k) => {
        const a = ((74 + (212 * k) / (m2 - 1)) * Math.PI) / 180;
        return Math.max(0.3, out(seat.clone(), v(Math.cos(a), 0, Math.sin(a)), 0.75) ?? 0.5);
      }),
    );
  strap(
    m,
    round.map((r, k) => {
      const a = ((74 + (212 * k) / (m2 - 1)) * Math.PI) / 180;
      return seat
        .clone()
        .addScaledVector(v(Math.cos(a), 0, Math.sin(a)), (k < 2 || k > m2 - 3 ? Math.max(r, 0.37) : r) + 0.045);
    }),
    0.07,
    trunk,
  );
  for (const s of [1, -1]) {
    strap(
      m,
      [
        v(0.74, 1.27, s * 0.33),
        v(0.45, 1.2, s * 0.39),
        v(0.13, 1.13, s * 0.415),
        v(-0.4, 1.02, s * 0.42),
        v(-0.95, 0.88, s * 0.41),
        v(-1.5, 0.74, s * 0.38),
      ],
      0.042,
      trunk,
    );
    strap(
      m,
      [v(-0.52, 1.36, s * 0.35), v(-0.5, 1.24, s * 0.385), v(-0.47, 1.12, s * 0.4)],
      0.03,
      trunk,
      "strap",
      v(1, 0, 0),
    );
    strap(
      m,
      [v(1.545, 1.85, s * 0.125), v(1.6, 1.83, s * 0.15), v(1.665, 1.79, s * 0.152)],
      0.115,
      () => [[HEAD, 1]],
      "leather",
      v(0.18, 0.98, 0),
    );
    const bit = v(1.81, 1.57, s * 0.075),
      ring = v(0.13, 1.74, s * 0.1),
      u = Array.from({ length: fine ? 13 : 5 }, (_, k) => k / (fine ? 12 : 4));
    strap(
      m,
      u.map((t) =>
        bit
          .clone()
          .lerp(ring, t)
          .add(v(0, -0.05 * Math.sin(Math.PI * t), s * 0.105 * Math.sin(Math.PI * t) ** 0.7)),
      ),
      fine ? 0.018 : 0.026,
      (p) => {
        const t = smooth(1.75, 0.45, p.x);
        return [
          [HEAD, 1 - t],
          [SPINE, t],
        ];
      },
    );
    if (fine)
      for (const [x, y, z] of [
        [0.13, 1.72, 0.1],
        [0.49, 1.83, 0.055],
      ])
        sheet(
          m,
          Array.from({ length: 2 }, (_, r) =>
            Array.from({ length: 7 }, (_, k) => {
              const a = (k / 6) * TURN;
              return v(x + Math.cos(a) * 0.014, y - 0.02 + r * 0.055, s * z + Math.sin(a) * 0.014);
            }),
          ),
          "iron",
          trunk,
        );
  }
};
const drawn = [...old.tri].reduce((list: number[], _: number, q: number) => {
  if (!(q % 3 || !keeps[old.tri[q]])) list.push(q);
  return list;
}, []);
const level = async (name: string, fine: boolean, goal: number) => {
  const m = mesh(),
    place = new Int32Array(count).fill(-1),
    locks = patches(old.tri, count).filter((p) => hair(p[0])),
    thin: Set<number> = new Set(fine ? [] : locks.flatMap((p, k) => (k % 3 ? p : [])));
  const put = (k: number): number => {
    if (place[k] < 0) {
      place[k] = m.at.length / 3;
      m.at.push(...old.at.subarray(k * 3, k * 3 + 3));
      m.up.push(...old.up.subarray(k * 3, k * 3 + 3));
      m.uv.push(...old.uv.subarray(k * 2, k * 2 + 2));
      m.joints.push(...old.bone.subarray(k * 3, k * 3 + 3), 0);
      const b = Math.round(old.share[k * 3 + 1] * 255),
        c = Math.round(old.share[k * 3 + 2] * 255);
      m.shares.push(255 - b - c, b, c, 0);
      m.garb.push(skin(k) ? GARB.coat : hair(k) ? GARB.hair : GARB.tack);
      m.puff.push(
        skin(k) ? [0, 1, 2].reduce((s, q) => s + (LOW.get(old.bone[k * 3 + q]) ?? 0) * old.share[k * 3 + q], 0) : 0,
      );
    }
    return place[k];
  };
  const soft = new Float32Array(count * 8);
  for (let k = 0; k < count; k += 1)
    soft.set(
      [
        old.up[k * 3],
        old.up[k * 3 + 1],
        old.up[k * 3 + 2],
        old.uv[k * 2],
        old.uv[k * 2 + 1],
        old.share[k * 3],
        old.share[k * 3 + 1],
        old.bone[k * 3] / 24,
      ],
      k * 8,
    );
  const coat: Uint32Array = slim(
    new Uint32Array(body),
    old.at,
    soft,
    8,
    fine ? [0.3, 0.3, 0.3, 1.2, 1.2, 0.1, 0.1, 0.05] : [0.2, 0.2, 0.2, 0.4, 0.4, 0.05, 0.05, 0.03],
    goal,
    fine ? 0.02 : 0.08,
  );
  m.index.push(...Array.from(coat, put));
  for (const q of drawn)
    if (!skin(old.tri[q]) && !thin.has(old.tri[q]))
      m.index.push(put(old.tri[q]), put(old.tri[q + 1]), put(old.tri[q + 2]));
  tack(m, fine);
  if (m.at.some((x) => !Number.isFinite(x))) throw new Error("a point of the harness is nowhere");
  const path = `${folk}/${NAME}-${name}.glb`,
    tris = await writer(io)(
      path,
      new Float32Array(m.at),
      new Float32Array(m.up),
      {
        TEXCOORD_0: ["VEC2", 2, Float32Array, new Float32Array(m.uv)],
        JOINTS_0: ["VEC4", 4, Uint8Array, new Uint8Array(m.joints)],
        WEIGHTS_0: ["VEC4", 4, Uint8Array, new Uint8Array(m.shares), true],
        _GARB: ["SCALAR", 1, Uint8Array, new Uint8Array(m.garb)],
        _PUFF: ["SCALAR", 1, Float32Array, new Float32Array(m.puff)],
      },
      new Uint32Array(m.index),
    );
  console.log(name, tris, "triangles, of the coat", coat.length / 3, statSync(path).size, "bytes");
};
await level("near", true, NEAR);
await level("far", false, FAR);
copyFileSync(`${folk}/horse.bones`, `${folk}/${NAME}.bones`);
const { bones, frames, acts } = JSON.parse(readFileSync(`${folk}/horse.json`, "utf8"));
writeFileSync(`${folk}/${NAME}.json`, JSON.stringify({ id: NAME, bones, frames, acts, far: true }));
