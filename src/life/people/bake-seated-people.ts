import { readFileSync, statSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { Vector3 } from "three";
import { writer } from "../../../tools/models/glb.ts";
import { bodyOf, half, keptOf } from "./body.ts";
import { CUTS } from "./clothes.ts";
import { winter } from "./coats.ts";
import { io } from "./gltf-source.ts";
import { type Body, cell } from "./pose.ts";
import { PLACES, type Place, phoneIn, sitter } from "./sitting.ts";
import { PIECE } from "./tailor.ts";
import wardrobe from "./wardrobe.json" with { type: "json" };

interface Mesh {
  at: Float32Array;
  up: Float32Array;
  uv: Float32Array;
  index: Uint32Array;
  J: Uint8Array;
  W: Float32Array;
  garb: Uint8Array;
  puff: Float32Array;
  under?: ArrayLike<number>;
}
interface CoatMesh extends Mesh {
  skull: number[];
}
interface Vectors {
  at: Float32Array | number[];
  up: Float32Array | number[];
  uv: Float32Array | number[];
}
interface Phone extends Vectors {
  index: number[];
}
interface Table {
  at: number[];
  up: number[];
  uv: number[];
  joint: number[];
  share: number[];
  garb: number[];
  puff: number[];
  tile: number[];
  index: number[];
}
const wardrobePeople: Record<string, { cut: string }> = wardrobe.people;
const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  GOALS: Record<string, number> = { near: 620, far: 130 },
  TILE: [number, number] = [288, 192],
  ACROSS = 5,
  SAME = 0.004,
  ROOMY: Record<string, number> = { near: 1.05, far: 1.08 };
await MeshoptSimplifier.ready;
const index: { id: string }[] = JSON.parse(readFileSync(`${to}/folk/index.json`, "utf8")),
  people = index.map((p) => p.id),
  poses: [Place, number][] = Object.entries(PLACES).flatMap(([place, many]) =>
    Array.from({ length: many }, (_, k): [Place, number] => [place as Place, k]),
  ),
  first: Record<string, [number, number]> = {},
  tables: number[][] = [],
  all: Table = { at: [], up: [], uv: [], joint: [], share: [], garb: [], puff: [], tile: [], index: [] },
  shapes: [number, number][] = [],
  rows: number[] = [],
  skulls: number[][] = [],
  cuts: number[] = [];
poses.forEach(([place], k) => {
  first[place] ??= [k, PLACES[place]];
});
const raw = <T extends Float32Array | Uint8Array | Uint32Array>(
  id: string,
  k: string,
  Kind: { new (buffer: ArrayBufferLike): T },
): T => {
  const b = readFileSync(`${from}/${id}.${k}`);
  return new Kind(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const summer = (id: string): Mesh => {
  const at = raw(id, "v", Float32Array),
    n = at.length / 3,
    b = raw(id, "b", Uint8Array),
    w = raw(id, "w", Float32Array),
    J = new Uint8Array(n * 4),
    W = new Float32Array(n * 4);
  for (let k = 0; k < n; k += 1)
    for (let q = 0; q < 3; q += 1) {
      J[k * 4 + q] = b[k * 3 + q];
      W[k * 4 + q] = w[k * 3 + q];
    }
  return {
    at,
    up: raw(id, "n", Float32Array),
    uv: raw(id, "uv", Float32Array),
    index: raw(id, "t", Uint32Array),
    J,
    W,
    garb: new Uint8Array(n),
    puff: new Float32Array(n),
  };
};
const coat = (id: string): CoatMesh => {
  const m = winter(id),
    J = m.extra.JOINTS_0[3],
    W = m.extra.WEIGHTS_0[3],
    puff = m.extra._PUFF[3];
  if (
    !(J instanceof Uint8Array) ||
    !(W instanceof Float32Array) ||
    !(puff instanceof Uint8Array || puff instanceof Float32Array)
  )
    throw new Error("a coat has its weights in another shape");
  return {
    skull: m.skull,
    at: m.at,
    up: m.up,
    uv: m.uv,
    index: m.index,
    J,
    W,
    garb: m.garb,
    under: m.under,
    puff: Float32Array.from(puff, (v) => v / 255),
  };
};
const lean = (
  { at, up, uv, index, J, W, garb, under }: Mesh,
  cells: number[],
  names: string[],
  goal: number,
  prune: boolean,
  middle: Record<string, Vector3>,
): Uint32Array => {
  const n = at.length / 3,
    warp = new Float32Array(n * 3),
    attr = new Float32Array(n * 6),
    lock = new Uint8Array(n),
    spots = new Map<string, Set<string>>(),
    head = names.indexOf("head"),
    centre = new Vector3(cells[head * 12 + 3], cells[head * 12 + 7], cells[head * 12 + 11]);
  const hands: Record<string, number[]> = Object.fromEntries(
    ["hand_l", "hand_r"].map((name) => {
      const c = names.indexOf(name) * 12,
        at0 = middle[name];
      return [
        name,
        [0, 1, 2].map(
          (r) =>
            cells[c + r * 4] * at0.x +
            cells[c + r * 4 + 1] * at0.y +
            cells[c + r * 4 + 2] * at0.z +
            cells[c + r * 4 + 3],
        ),
      ];
    }),
  );
  for (let k = 0; k < n; k += 1) {
    const p = [0, 0, 0];
    let main = 0;
    for (let q = 0; q < 3; q += 1) {
      const s = W[k * 4 + q],
        c = J[k * 4 + q] * 12;
      if (s > W[k * 4 + main]) main = q;
      for (let r = 0; r < 3; r += 1)
        p[r] +=
          s *
          (cells[c + r * 4] * at[k * 3] +
            cells[c + r * 4 + 1] * at[k * 3 + 1] +
            cells[c + r * 4 + 2] * at[k * 3 + 2] +
            cells[c + r * 4 + 3]);
    }
    const bone = names[J[k * 4 + main]],
      skull = /^(head|lid)/.test(bone),
      scale = skull ? 2.1 : /^hand/.test(bone) ? 1.7 : /^(thigh|calf|foot|pelvis)/.test(bone) ? 0.6 : 1,
      o = skull ? centre.toArray() : scale > 1 ? hands[bone] : [0, 0, 0];
    for (let r = 0; r < 3; r += 1) warp[k * 3 + r] = o[r] + (p[r] - o[r]) * scale;
    attr.set([up[k * 3], up[k * 3 + 1], up[k * 3 + 2], uv[k * 2], uv[k * 2 + 1], under?.[k] ? 1 : 0], k * 6);
  }
  const key = (k: number) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]].map((v) => Math.round(v * 1e4)).join(),
    ink = (k: number) => `${garb[k]},${Math.round(uv[k * 2] * 400)},${Math.round(uv[k * 2 + 1] * 400)}`,
    used = new Set(index);
  for (const k of used) spots.set(key(k), (spots.get(key(k)) ?? new Set<string>()).add(ink(k)));
  for (const k of used) {
    const spot = spots.get(key(k));
    if (spot && spot.size > 1) lock[k] = 2;
  }
  const [out] = MeshoptSimplifier.simplifyWithAttributes(
    index,
    warp,
    3,
    attr,
    6,
    [0.15, 0.15, 0.15, 1.2, 1.2, 3],
    lock,
    Math.min(index.length, goal * 3),
    prune ? 0.1 : 1,
    prune ? ["Prune", "Permissive"] : ["Permissive"],
  );
  return out.length <= goal * 3.6 ? out : MeshoptSimplifier.simplifySloppy(index, warp, 3, null, goal * 3, 1)[0];
};
const phone = (body: Body): Phone => {
  const { pose, of } = sitter(body),
    { at, turn } = pose("phone", 0),
    h = of("hand_r"),
    hold = phoneIn(0),
    back = hold.palm.clone().normalize().negate(),
    tall = hold.fingers.clone().addScaledVector(back, -hold.fingers.dot(back)).normalize(),
    wide = tall.clone().cross(back),
    centre = hold.spot.clone().addScaledVector(back, -0.012),
    rest = (p: Vector3) => p.sub(at[h]).applyQuaternion(turn[h].clone().invert()).add(body.rest[h]),
    way = (d: Vector3) => d.clone().applyQuaternion(turn[h].clone().invert()),
    out: { at: number[]; up: number[]; uv: number[]; index: number[] } = { at: [], up: [], uv: [], index: [] };
  const faces: [Vector3, Vector3, Vector3, [number, number, number]][] = [
    [back.clone().negate(), wide, tall, [0.0045, 0.037, 0.078]],
    [back, tall, wide, [0.0045, 0.078, 0.037]],
    [wide, tall, back, [0.037, 0.078, 0.0045]],
    [wide.clone().negate(), back, tall, [0.037, 0.0045, 0.078]],
  ];
  for (const [n, a, b, size] of faces) {
    const base = out.at.length / 3;
    const corners: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [s, t] of corners) {
      out.at.push(
        ...rest(
          centre
            .clone()
            .addScaledVector(n, size[0])
            .addScaledVector(a, s * size[1])
            .addScaledVector(b, t * size[2]),
        ).toArray(),
      );
      out.up.push(...way(n).toArray());
      out.uv.push((s + 1) / 2, (t + 1) / 2);
    }
    out.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return out;
};
for (const [who, id] of people.entries()) {
  const m0 = coat(id),
    body = bodyOf(id),
    names = keptOf(body.names),
    { pose } = sitter(body),
    table = poses.flatMap(([place, k]) => {
      const p = pose(place, k);
      return names.flatMap((name) => cell(body, p, body.names.indexOf(name)));
    }),
    told: string[] = [];
  let own = tables.findIndex((t) => t.every((v, k) => Math.abs(v - table[k]) < SAME));
  if (own < 0) own = tables.push(table) - 1;
  rows.push(own * poses.length);
  skulls.push(m0.skull);
  cuts.push(CUTS.findIndex((c) => c === wardrobePeople[id].cut));
  const hand = names.indexOf("hand_r"),
    thing = phone(body);
  const dresses: [string, Mesh][] = [
    ["light", summer(id)],
    ["warm", m0],
  ];
  for (const [dress, m] of dresses) {
    let left = m.index;
    for (const [level, goal] of Object.entries(GOALS)) {
      const index = lean({ ...m, index: left }, table, names, goal, level === "near", {
          hand_l: body.rest[body.names.indexOf("hand_l")],
          hand_r: body.rest[body.names.indexOf("hand_r")],
        }),
        known = new Map<string, number>(),
        start = all.index.length;
      const add = (k: number, src: Vectors) => {
        const hat = src === m && (m.garb[k] === PIECE.hat || m.garb[k] === PIECE.pom);
        all.at.push(
          ...[0, 1, 2].map((r) => {
            const v = src.at[k * 3 + r];
            return hat ? m0.skull[r] + (v - m0.skull[r]) * ROOMY[level] : v;
          }),
        );
        all.up.push(...src.up.slice(k * 3, k * 3 + 3));
        all.uv.push(src.uv[k * 2], src.uv[k * 2 + 1]);
        all.tile.push(who);
      };
      index.forEach((k, q) => {
        const at = q - (q % 3),
          code =
            m.under && m.under[index[at]] && m.under[index[at + 1]] && m.under[index[at + 2]] ? PIECE.under : m.garb[k],
          tag = `${k},${code}`;
        if (!known.has(tag)) {
          known.set(tag, all.at.length / 3);
          add(k, m);
          all.joint.push(...m.J.slice(k * 4, k * 4 + 4));
          all.share.push(...m.W.slice(k * 4, k * 4 + 4));
          all.garb.push(code);
          all.puff.push(Math.round(m.puff[k] * 255));
        }
        all.index.push(known.get(tag)!);
      });
      if (level === "near") {
        const base = all.at.length / 3;
        for (let k = 0; k < thing.at.length / 3; k += 1) {
          add(k, thing);
          all.joint.push(hand, 0, 0, 0);
          all.share.push(1, 0, 0, 0);
          all.garb.push(k < 4 ? PIECE.screen : PIECE.phone);
          all.puff.push(0);
        }
        for (const k of thing.index) all.index.push(base + k);
      }
      shapes.push([start, all.index.length - start]);
      left = index;
      told.push(`${dress} ${level} ${(all.index.length - start) / 3}`);
    }
  }
  console.log(id, told.join(", "), "tris");
}
const T = <A extends Float32Array | Uint8Array | Uint32Array>(
    Kind: new (list: ArrayLike<number>) => A,
    list: ArrayLike<number>,
  ): A => new Kind(list),
  count = all.at.length / 3,
  path = `${to}/folk/seated.glb`;
console.log(count, "points");
if (count > 65535) throw new Error(`${count} points do not fit one index`);
await write(
  path,
  T(Float32Array, all.at),
  T(Float32Array, all.up),
  {
    TEXCOORD_0: ["VEC2", 2, Float32Array, T(Float32Array, all.uv), false],
    JOINTS_0: ["VEC4", 4, Uint8Array, T(Uint8Array, all.joint), false],
    WEIGHTS_0: ["VEC4", 4, Float32Array, T(Float32Array, all.share), false],
    _GARB: ["SCALAR", 1, Uint8Array, T(Uint8Array, all.garb), false],
    _PUFF: ["SCALAR", 1, Uint8Array, T(Uint8Array, all.puff), true],
    _TILE: ["SCALAR", 1, Uint8Array, T(Uint8Array, all.tile), false],
  },
  T(Uint32Array, all.index),
);
writeFileSync(`${to}/folk/seated.pose`, new Uint16Array(tables.flat().map(half)));
const tiles = await Promise.all(
  people.map(async (id, k) => ({
    input: await sharp(`${to}/folk/${id}.webp`)
      .resize(...TILE)
      .png()
      .toBuffer(),
    left: (k % ACROSS) * TILE[0],
    top: Math.floor(k / ACROSS) * TILE[1],
  })),
);
await sharp({
  create: {
    width: ACROSS * TILE[0],
    height: Math.ceil(people.length / ACROSS) * TILE[1],
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(tiles)
  .webp({ quality: 78, alphaQuality: 80 })
  .toFile(`${to}/folk/seated.webp`);
writeFileSync(
  `${to}/folk/seated.json`,
  JSON.stringify({
    people,
    bones: tables[0].length / 12 / poses.length,
    poses: first,
    rows,
    skulls,
    cuts,
    grid: [ACROSS, Math.ceil(people.length / ACROSS)],
    shapes,
  }),
);
for (const f of ["glb", "pose", "webp", "json"])
  console.log(f, (statSync(`${to}/folk/seated.${f}`).size / 1e3).toFixed(0), "KB");
