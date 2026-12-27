import { writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { coated, type Point } from "./hides.ts";
import { curl, type Kind, longOf, PART, ROWS, shapes } from "./loft.ts";
import { found, pack } from "./found.ts";
import { poseOf } from "./pose.ts";

/** node src/wild/fit.ts <folder with the originals> public/wild/found-1: cuts bodies that others made into the bones of loft.ts, so that they stand and walk as the lofted ones do. The joints are the ones in shapes.json, the rest is a row of found.json. Changed bodies get a new file name, which goes into found.ts. */
type V3 = [number, number, number];
interface Corner {
  at: V3;
  up: V3;
  uv: [number, number];
}
const NEAR = 8000,
  FAR = 900,
  SIDE = 1024,
  RAD = Math.PI / 180;
const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error("say where the originals are and where the result goes");
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  soft = (a: number, b: number, v: number): number => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const axis = (name: string): V3 =>
    [0, 1, 2].map((k) => ("xyz"[k] === name.at(-1) ? (name.startsWith("-") ? -1 : 1) : 0)) as V3,
  dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spin = (x: number, y: number, a: number): [number, number] => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];
const across = (rows: readonly (readonly number[])[], at: number, column: number): number => {
  const k = rows.findIndex((r) => r[0] <= at);
  if (k < 0) return rows[rows.length - 1][column];
  if (k === 0) return rows[0][column];
  const [a, b] = [rows[k - 1], rows[k]];
  return b[column] + ((a[column] - b[column]) * (at - b[0])) / (a[0] - b[0]);
};
await MeshoptSimplifier.ready;

const thinned = (corners: Corner[], index: Uint32Array, many: number): { corners: Corner[]; index: number[] } => {
  const at = new Float32Array(corners.flatMap((c) => c.at)),
    own = new Float32Array(corners.flatMap((c) => [...c.up, ...c.uv]));
  const [left] =
    index.length / 3 <= many
      ? [index]
      : MeshoptSimplifier.simplifyWithAttributes(
          index,
          at,
          3,
          own,
          5,
          [0.5, 0.5, 0.5, 0.6, 0.6],
          null,
          many * 3,
          1,
          many < 2000 ? ["Permissive"] : [],
        );
  const kept = [...new Set(left)],
    place = new Map(kept.map((v, k) => [v, k]));
  return { corners: kept.map((v) => corners[v]), index: [...left].map((v) => place.get(v)!) };
};
/** The corners of the pieces that hang on nothing, tall ones or small ones: antlers that were only stuck into the head, or eyes. */
const shellsOf = (corners: readonly Corner[], index: ArrayLike<number>, tall: boolean): Set<Corner> => {
  const first = new Map<string, number>(),
    same = corners.map((c, k) => {
      const name = c.at.map((v) => v.toFixed(4)).join();
      if (!first.has(name)) first.set(name, k);
      return first.get(name)!;
    }),
    up = corners.map((_, k) => k),
    root = (k: number): number => {
      let r = k;
      while (up[r] !== r) r = up[r] = up[up[r]];
      return r;
    };
  for (let t = 0; t < index.length; t += 3) for (const j of [1, 2]) up[root(same[index[t]])] = root(same[index[t + j]]);
  const groups = Map.groupBy(corners, (_, k) => root(same[k])),
    most = Math.max(...[...groups.values()].map((g) => g.length));
  return new Set(
    [...groups.values()]
      .filter(
        (g) =>
          g.length < most && Math.max(...g.map((c) => c.at[1])) - Math.min(...g.map((c) => c.at[1])) > 0.2 === tall,
      )
      .flat(),
  );
};
const pictures: Buffer[] = [],
  coats: string[] = [],
  nets: { cells: Float32Array; index: number[] }[] = [];
for (const [name, row] of Object.entries(found)) {
  const kind = name as Kind,
    { neck, legs, tail: brush } = shapes[kind],
    ahead = axis(row.ahead),
    up = axis(row.up),
    side: V3 = [
      ahead[1] * up[2] - ahead[2] * up[1],
      ahead[2] * up[0] - ahead[0] * up[2],
      ahead[0] * up[1] - ahead[1] * up[0],
    ];
  const mesh = (await io.read(`${from}/${row.file}/model.glb`)).getRoot().listMeshes()[0].listPrimitives()[0],
    P = mesh.getAttribute("POSITION")!,
    N = mesh.getAttribute("NORMAL")!,
    U = mesh.getAttribute("TEXCOORD_0")!;
  const corners = Array.from({ length: P.getCount() }, (_, k): Corner => {
    const p = P.getElement(k, []),
      n = N.getElement(k, []),
      l = Math.hypot(...n) || 1;
    return {
      at: [dot(ahead, p) * row.size - row.middle[0], dot(up, p) * row.size - row.middle[1], dot(side, p) * row.size],
      up: [dot(ahead, n) / l, dot(up, n) / l, dot(side, n) / l],
      uv: [...U.getElement(k, [0, 0])] as [number, number],
    };
  });
  const whole = longOf(neck),
    stand = poseOf(kind, "stand"),
    made = {
      neck: row.made?.neck?.map((v) => v * RAD) ?? stand.turns,
      tail: row.made?.tail?.map((v) => v * RAD) ?? stand.tail,
    },
    dock = row.dock ?? 1,
    whip = brush && { ...brush, long: brush.long.map((v) => v / dock) as V3 },
    way = [Math.cos(neck.way * RAD), Math.sin(neck.way * RAD)];
  const face = [row.crown[1] - row.jaw[1], row.jaw[0] - row.crown[0]],
    long = Math.hypot(face[0], face[1]);
  /** The middle of its tail, as its maker bent it. */
  const line = whip
    ? Array.from({ length: 41 }, (_, k) => {
        const s = (longOf(whip) * k) / 40;
        return { ...curl(whip, made.tail, s), s };
      })
    : [];
  const { shells, box, over = 0, from: inner = 0, slope = 0 } = row.horns,
    loose = shells ? shellsOf(corners, mesh.getIndices()!.getArray()!, true) : null;
  if (row.eyes)
    for (const c of shellsOf(corners, mesh.getIndices()!.getArray()!, false)) c.uv = [row.eyes[0], row.eyes[1]];
  const horned = (c: Corner): boolean =>
      loose
        ? loose.has(c)
        : c.at[1] > over + (Math.abs(c.at[2]) - inner) * slope &&
          Math.abs(c.at[2]) > inner &&
          (!box || (c.uv[0] < box[0] && c.uv[1] < box[1])),
    horns = new Set(corners.filter(horned)),
    horn = (c: Corner): boolean => horns.has(c);
  if (row.smooth) {
    const sums = new Map<string, V3>(),
      name = (c: Corner): string => c.at.map((v) => v.toFixed(3)).join();
    for (const c of corners) {
      const n = sums.get(name(c)) ?? [0, 0, 0];
      sums.set(name(c), [n[0] + c.up[0], n[1] + c.up[1], n[2] + c.up[2]]);
    }
    for (const c of corners) {
      const n = sums.get(name(c))!,
        l = Math.hypot(...n) || 1;
      c.up = [n[0] / l, n[1] / l, n[2] / l];
    }
  }
  /** How a corner hangs on the bones. */
  const point = (c: Corner): Point => {
    const [x, y, z] = c.at,
      d = ((x - row.jaw[0]) * face[0] + (y - row.jaw[1]) * face[1]) / long,
      on = (x - neck.at[0]) * way[0] + (y - neck.at[1]) * way[1],
      head = horn(c) ? 1 : on > 0 ? soft(-row.melts, 0.01, d) : 0;
    const s = Math.max(0, Math.min(on, whole - neck.long[2])) * (1 - head) + whole * head,
      pair = x > (legs[0].hip[0] + legs[1].hip[0]) / 2 ? 1 : 0,
      leg = row.legs[pair],
      half = across(leg.line, y, 2),
      near = 1 - soft(half, half + 0.07, Math.abs(x - across(leg.line, y, 1)));
    const legged =
        s > 0 ? 0 : soft(leg.high, leg.low, y) * (y < leg.low - 0.05 ? 1 : near * soft(0, 0.06, Math.abs(z))),
      back =
        brush && x < row.tail[0] + 0.02 && Math.abs(z) < row.tail[1] && y > row.tail[2]
          ? line.reduce((a, b) => (Math.hypot(x - b.x, y - b.y) < Math.hypot(x - a.x, y - a.y) ? b : a)).s
          : 0;
    return { ...c, s, head, horn: horn(c), pair, leg: legged, tail: back };
  };
  const cell = (c: Corner): number[] => {
    const p = point(c),
      [x, y, z] = c.at,
      [a, b, n] = c.up,
      side1 = Math.sign(z) || 1;
    const hung = (bone: typeof neck, turns: readonly number[], s: number, part: number): number[] => {
      const m = curl(bone, turns, s),
        [px, py] = spin(x - m.x, y - m.y, -m.a),
        [nx, ny] = spin(a, b, -m.a);
      return [px, py, z, s, nx, ny, n, part, ...c.uv, side1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    };
    if (p.tail > 0 && brush) return hung(whip!, made.tail, p.tail, PART.tail).map((v, k) => (k < 4 ? v * dock : v));
    if (p.s > 0) return hung(neck, made.neck, p.s, PART.neck);
    if (p.leg < 0.004) return [x, y, z, 0, a, b, n, PART.body, ...c.uv, side1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const { hip, beat, fore } = legs[p.pair],
      ankle = row.legs[p.pair].ankle,
      foot = y < ankle[1];
    return [
      x,
      y,
      z,
      1 - p.leg,
      a,
      b,
      n,
      PART.leg,
      ...c.uv,
      side1,
      0,
      foot ? ankle[0] : x,
      foot ? ankle[1] : y,
      z,
      beat[side1 > 0 ? 0 : 1],
      hip[0],
      hip[1],
      0,
      fore ? 1 : 0,
    ];
  };
  let index: Uint32Array<ArrayBuffer> = new Uint32Array(mesh.getIndices()!.getArray()!);
  const nose = corners.reduce((a, c) => (!horn(c) && c.at[0] > a.at[0] ? c : a)),
    end = curl(neck, made.neck, whole),
    tip = spin(nose.at[0] - end.x, nose.at[1] - end.y, -end.a);
  const all = corners.map(point),
    skin = index;
  if (row.bare) {
    const name = (c: Corner): string => c.at.map((v) => v.toFixed(3)).join(),
      skull = new Map(corners.filter((c) => !horn(c)).map((c) => [name(c), c])),
      rim = new Set<Corner>();
    for (const c of horns) {
      const twin = skull.get(name(c));
      if (twin) {
        rim.add(c);
        c.uv = twin.uv;
        c.up = twin.up;
      }
    }
    for (let t = 0; t < skin.length; t += 3) {
      const three = [0, 1, 2].map((j) => corners[skin[t + j]]);
      if (three.some(horn) && !three.every(horn)) for (const c of three) if (!horn(c)) rim.add(c);
    }
    for (const way1 of [1, -1]) {
      const ring = [...rim].filter((c) => c.at[2] * way1 > 0),
        mid = [0, 1, 2].map((q) => ring.reduce((sum, c) => sum + c.at[q], 0) / ring.length) as V3,
        next = ring.reduce((a, c) =>
          Math.hypot(...c.at.map((v, q) => v - mid[q])) < Math.hypot(...a.at.map((v, q) => v - mid[q])) ? c : a,
        );
      for (const c of horns)
        if (!rim.has(c) && c.at[2] * way1 > 0) Object.assign(c, { at: mid, uv: next.uv, up: next.up });
    }
    index = index.filter((_, k) => {
      const three = [0, 1, 2].map((j) => name(corners[skin[k - (k % 3) + j]]));
      return new Set(three).size === 3;
    });
  }
  if (!coats.includes(row.coat)) {
    coats.push(row.coat);
    pictures.push(
      await coated(row.coat, mesh.getMaterial()?.getBaseColorTexture()?.getImage() ?? null, all, skin, SIDE),
    );
  }
  const lods = [NEAR, FAR].map((many) => {
    const t = thinned(corners, index, many);
    return { cells: new Float32Array(t.corners.flatMap(cell)), index: t.index };
  });
  nets.push(...lods);
  console.log(
    kind,
    lods.map((l) => `${l.index.length / 3} triangles, ${l.cells.length / ROWS / 4} corners`).join(" | "),
    "nose",
    tip.map((v) => +v.toFixed(3)),
    "tall",
    Math.max(...corners.map((c) => c.at[1])).toFixed(2),
    "x",
    Math.min(...corners.map((c) => c.at[0])).toFixed(2),
    Math.max(...corners.map((c) => c.at[0])).toFixed(2),
  );
}
writeFileSync(`${to}.bin`, pack(nets));
await sharp(Buffer.concat(pictures), { raw: { width: SIDE, height: SIDE * pictures.length, channels: 3 } })
  .webp({ quality: 86 })
  .toFile(`${to}.webp`);
console.log("coats", coats.join());
