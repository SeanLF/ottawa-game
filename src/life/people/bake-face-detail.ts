import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { Document, type GLTF, Logger, type TypedArray } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix3, Matrix4, Ray, Triangle, Vector3 } from "three";
import { type HitPointInfo, MeshBVH } from "three-mesh-bvh";
import { keptOf } from "./body.ts";
import rules from "./face-detail.json" with { type: "json" };
import { bent, fitted } from "./fitting.ts";
import { io } from "./gltf-source.ts";
import { BALLS, FACE, MARKS, model, SKIN, WHOLE } from "./ict.ts";

const [PEOPLE, ICT, BODIES, TO, ...only] = process.argv.slice(2),
  ict = model(ICT),
  NONE = -1;
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
type Found = { t: number[]; w: number[]; least: number } | null;
const spot = (k: number): number[] => [ict.at[k * 3], ict.at[k * 3 + 1], ict.at[k * 3 + 2]],
  mix = (a: number[], b: number[], t: number): number[] => a.map((v, d) => v + (b[d] - v) * t),
  minus = (a: number[], b: number[]): number[] => a.map((v, d) => v - b[d]),
  long = (a: number[]): number => Math.hypot(...a),
  unit = (a: number[]): number[] => {
    const l = long(a) || 1;
    return a.map((v) => v / l);
  },
  ease = (a: number, b: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  atOf = <T>(map: Map<number, T>, k: number): T => {
    const value = map.get(k);
    if (value === undefined) throw new Error("no value");
    return value;
  };
const cut = (squares: number[][]): number[][] =>
    squares.flatMap(([a, b, c, d]) => [
      [a, b, c],
      [a, c, d],
    ]),
  aroundOf = (squares: number[][], n: number): number[][] => {
    const s: Set<number>[] = Array.from({ length: n }, () => new Set());
    for (const q of squares)
      q.forEach((a, k) => {
        const b = q[(k + 1) % q.length];
        s[a].add(b);
        s[b].add(a);
      });
    return s.map((v) => [...v]);
  };
const rimOf = (squares: number[][]): number[] => {
  const open = new Map<string, number[]>();
  for (const q of squares)
    q.forEach((a, k) => {
      const b = q[(k + 1) % q.length];
      if (!open.delete(`${b},${a}`)) open.set(`${a},${b}`, [a, b]);
    });
  return [...new Set([...open.values()].flat())];
};
const skin = ict.squares.slice(0, WHOLE),
  face = ict.squares.slice(0, FACE),
  used = [...new Set(face.flat())].sort((a, b) => a - b),
  triangles = cut(face),
  nearSkin = aroundOf(skin, SKIN),
  near = aroundOf(face, SKIN);
const nearest = (p: number[]): number =>
  used.reduce<[number, number]>(
    ([b, m], k) => {
      const d = (ict.at[k * 3] - p[0]) ** 2 + (ict.at[k * 3 + 1] - p[1]) ** 2 + (ict.at[k * 3 + 2] - p[2]) ** 2;
      return d < m ? [k, d] : [b, m];
    },
    [NONE, Infinity],
  )[0];
const twins = new Map<number, number>(
  used.map((k) => [k, nearest([-ict.at[k * 3], ict.at[k * 3 + 1], ict.at[k * 3 + 2]])]),
);
const twinOf = (k: number): number => {
    const twin = twins.get(k);
    if (twin === undefined) throw new Error("no twin");
    return twin;
  },
  ringsFrom = (first: number[], count: number): number[][] => {
    const out = [first],
      seen = new Set(first);
    for (let r = 1; r < count; r += 1) {
      const last = out.at(-1);
      if (!last) throw new Error("no ring");
      const next = [...new Set(last.flatMap((k) => near[k]))].filter((k) => !seen.has(k));
      next.forEach((k) => seen.add(k));
      out.push(next);
    }
    return out;
  };
const edge = rimOf(face),
  isEye = (k: number): boolean => {
    const [x, y, z] = spot(k);
    return Math.abs(x) > 1.9 && Math.abs(x) < 4.6 && y > 2.5 && y < 4.5 && z > 8;
  },
  isMouth = (k: number): boolean => {
    const [x, y, z] = spot(k);
    return Math.abs(x) < 2.4 && y > -4.2 && y < -2.5 && z > 9;
  };
const rightEye = ringsFrom(
    edge.filter((k) => isEye(k) && spot(k)[0] < 0),
    3,
  ),
  lips = ringsFrom(edge.filter(isMouth), 6);
const lids = rightEye[2],
  both = (list: number[]): number[] => [...list, ...list.map(twinOf)],
  within = new Set([...both(rightEye.slice(0, 2).flat()), ...lips.flat()]),
  lidded = new Set(both(lids));
const inward = (() => {
  const steps = new Map<number, number>();
  let now = edge.filter((k) => !isEye(k) && !isMouth(k));
  for (let r = 0; now.length; r += 1) {
    now.forEach((k) => steps.set(k, r));
    now = [...new Set(now.flatMap((k) => near[k]))].filter((k) => !steps.has(k));
  }
  return steps;
})();
const solid = (points: ArrayLike<number>, list: number[][]) => {
  const g = new BufferGeometry()
    .setAttribute("position", new BufferAttribute(Float32Array.from(points), 3))
    .setIndex(list.flat());
  return { g, tree: new MeshBVH(g, { indirect: true }) };
};
const hollow = (() => {
  const { g, tree } = solid(ict.at.slice(0, SKIN * 3), triangles),
    ray = new Ray(),
    out = new Set<number>();
  g.computeVertexNormals();
  for (const k of used) {
    const [x, y, z] = spot(k);
    if (Math.abs(x) > 1.95 || y < -1.15 || y > 1.2 || z < 9.3) continue;
    ray.direction.fromBufferAttribute(g.attributes.normal, k);
    ray.origin.set(x, y, z).addScaledVector(ray.direction, 0.02);
    const hit = tree.raycastFirst(ray, DoubleSide);
    if (hit && hit.distance < 1.6) out.add(k);
  }
  return out;
})();

interface HeadPart {
  slot: string;
  v: number[][];
  n: number[][];
  uv: number[][];
  t: number[][];
  bones: number[][];
  weights: number[][];
}
interface HeadFile {
  bones: string[];
  parents: number[];
  parts: HeadPart[];
}
interface Head {
  bones: string[];
  parents: number[];
  at: number[][];
  up: number[][];
  uv: number[][];
  t: number[][];
  own: number[][];
  shares: number[][];
}
const headOf = (id: string): Head => {
  const d: HeadFile = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")),
    h = d.parts.find((p) => p.slot.endsWith("_head")),
    turned = ([x, y, z]: number[]): number[] => [x, z, y];
  if (!h) throw new Error(`no head in ${id}`);
  return {
    bones: d.bones,
    parents: d.parents,
    at: h.v.map(turned),
    up: h.n.map(turned),
    uv: h.uv,
    t: h.t,
    own: h.bones,
    shares: h.weights,
  };
};
const isSkin = ([u, v]: number[]): boolean => !(v > 0.6 && u < 0.36) && v < 0.78,
  CELLS = 128;
const finder = (h: Head) => {
  const cells: number[][] = Array.from({ length: CELLS ** 2 }, () => []),
    cell = (v: number): number => Math.min(CELLS - 1, Math.max(0, Math.floor(v * CELLS)));
  h.t.forEach((t, k) => {
    const p = t.map((i) => h.uv[i]);
    if (!p.every(isSkin)) return;
    for (let y = cell(Math.min(...p.map((q) => q[1]))); y <= cell(Math.max(...p.map((q) => q[1]))); y += 1)
      for (let x = cell(Math.min(...p.map((q) => q[0]))); x <= cell(Math.max(...p.map((q) => q[0]))); x += 1)
        cells[y * CELLS + x].push(k);
  });
  return ([u, v]: number[]): Found => {
    let best: Found = null;
    for (const k of cells[cell(v) * CELLS + cell(u)]) {
      const [a, b, c] = h.t[k].map((i) => h.uv[i]),
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(d) < 1e-12) continue;
      const y = ((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / d,
        z = ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / d,
        w = [1 - y - z, y, z],
        least = Math.min(...w);
      if (!best || least > best.least) best = { t: h.t[k], w, least };
    }
    return best;
  };
};
const taken = ({ t, w }: { t: number[]; w: number[] }, list: number[][]): number[] =>
  [0, 1, 2].map((d) => t.reduce((s, i, q) => s + list[i][d] * w[q], 0));

const laid = (sex: Sex, ids: string[]) => {
  const all = ids.map(headOf),
    find = all.map(finder),
    ref = all[0],
    mine = ref.t.filter((t) => t.every((i) => isSkin(ref.uv[i])));
  const mean: number[][] = ref.at.map((p: number[], k: number): number[] => {
    if (!isSkin(ref.uv[k])) return p;
    const found = all.flatMap((h, q) => {
      const hit = find[q](ref.uv[k]);
      return hit && hit.least > -0.05 ? [taken(hit, h.at)] : [];
    });
    return found.length ? [0, 1, 2].map((d) => found.reduce((s, q) => s + q[d], 0) / found.length) : p;
  });
  const { g, tree } = solid(mean.flat(), mine),
    a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    ways = mine.map((t) => {
      a.fromArray(mean[t[0]]);
      return new Vector3().crossVectors(b.fromArray(mean[t[1]]).sub(a), c.fromArray(mean[t[2]]).sub(a)).normalize();
    });
  const pins = Object.entries(rules.marks[sex]).flatMap(([no, [u, v]]) => {
    const k = MARKS[Number(no)];
    return u < 0.5
      ? [
          { k, uv: [u, v], w: 2 },
          { k: twinOf(k), uv: [1 - u, v], w: 2 },
        ]
      : [{ k, uv: [u, v], w: 2 }];
  });
  const fans = new Map<number, Set<number>>();
  for (const t of ref.t)
    t.forEach((i, k) => {
      let fan = fans.get(i);
      if (!fan) {
        fan = new Set();
        fans.set(i, fan);
      }
      fan.add(t[(k + 1) % 3]).add(t[(k + 2) % 3]);
    });
  const hub = [...fans]
      .filter(([i]) => {
        const [u, v] = ref.uv[i];
        return u > 0.4 && u < 0.46 && v > 0.25 && v < 0.31;
      })
      .reduce((m, e) => (e[1].size > m[1].size ? e : m)),
    rim = [...hub[1]].map((i) => ref.uv[i]),
    ends = [rim.reduce((m, p) => (p[0] < m[0] ? p : m)), rim.reduce((m, p) => (p[0] > m[0] ? p : m))],
    limits = [Math.min(ends[0][1], ends[1][1]) - 0.0003, Math.max(ends[0][1], ends[1][1]) + 0.0003];
  const corners = [
      lids.reduce((m, k) => (spot(k)[0] < spot(m)[0] ? k : m)),
      lids.reduce((m, k) => (spot(k)[0] > spot(m)[0] ? k : m)),
    ],
    above = (k: number): boolean => {
      const [x, y] = spot(k),
        [p, q] = corners.map(spot);
      return y > p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
    };
  const along = (list: number[][]): number[] => {
    const s = [0];
    for (let k = 1; k < list.length; k += 1) s.push(s[k - 1] + long(minus(list[k], list[k - 1])));
    const total = s.at(-1);
    if (total === undefined) throw new Error("no length");
    return s.map((v) => v / total);
  };
  for (const upper of [true, false]) {
    const line = [
        ends[0],
        ...rim
          .filter((p) => !ends.includes(p) && (upper ? p[1] < limits[0] : p[1] > limits[1]))
          .sort((p, q) => p[0] - q[0]),
        ends[1],
      ],
      at = along(line),
      own = [
        corners[0],
        ...lids.filter((k) => !corners.includes(k) && above(k) === upper).sort((p, q) => spot(p)[0] - spot(q)[0]),
        corners[1],
      ],
      far = along(own.map(spot));
    own.forEach((k, q) => {
      let i = 1;
      while (i < at.length - 1 && at[i] < far[q]) i += 1;
      const uv = mix(line[i - 1], line[i], (far[q] - at[i - 1]) / (at[i] - at[i - 1]));
      pins.push({ k, uv, w: 3 }, { k: twinOf(k), uv: [1 - uv[0], uv[1]], w: 3 });
    });
  }
  const marks = pins.map((p) => {
      const found = find[0](p.uv);
      if (!found) throw new Error("no mark");
      return { ...p, p: taken(found, mean) };
    }),
    hit: HitPointInfo = { point: new Vector3(), distance: 0, faceIndex: 0 },
    v = new Vector3();
  const lands = (x: Float64Array | number[], reach: number) => {
    const { g: net } = solid(x.slice(0, SKIN * 3), cut(skin));
    net.computeVertexNormals();
    return used.flatMap((k) => {
      if (within.has(k)) return [];
      const h = tree.closestPointToPoint(v.fromArray(x, k * 3), hit, 0, reach);
      return h && ways[h.faceIndex].dot(a.fromBufferAttribute(net.attributes.normal, k)) > 0.55
        ? [{ k, p: h.point.toArray(), w: 1, t: mine[h.faceIndex] }]
        : [];
    });
  };
  const net = (f: ReturnType<typeof fitted>): Float64Array =>
    Float64Array.from(Array.from({ length: SKIN }, (_, k) => f.corner(k)).flat());
  let fit = fitted(ict, marks, 3),
    at: Float64Array = net(fit);
  for (let n = 0; n < 4; n += 1) {
    fit = fitted(
      ict,
      [...lands(at, 2.5).map((h) => ({ ...h, w: 0.02 })), ...marks.map((m) => ({ ...m, w: m.w * 2 }))],
      2,
    );
    at = net(fit);
  }
  const plain = at;
  for (const [stiff, much] of [
    [240, 20],
    [240, 20],
    [80, 20],
    [80, 30],
    [24, 30],
    [24, 30],
    [8, 30],
    [8, 30],
    [4, 30],
    [4, 30],
  ])
    at = bent(
      plain,
      nearSkin,
      [...lands(at, 1.5).map((h) => ({ ...h, w: 0.4 })), ...marks.map((m) => ({ ...m, w: m.w * much }))],
      stiff,
    );
  const uv = new Map<number, number[]>(),
    bary = new Vector3();
  for (const { k, p, t } of lands(at, 1.5))
    if (!hollow.has(k)) {
      Triangle.getBarycoord(
        v.fromArray(p),
        a.fromArray(mean[t[0]]),
        b.fromArray(mean[t[1]]),
        c.fromArray(mean[t[2]]),
        bary,
      );
      uv.set(
        k,
        [0, 1].map((d) => ref.uv[t[0]][d] * bary.x + ref.uv[t[1]][d] * bary.y + ref.uv[t[2]][d] * bary.z),
      );
    }
  for (const { k, uv: p } of marks) uv.set(k, p);
  const even: Map<number, number[]> = new Map(
    [...uv]
      .filter(([k]) => near[k].length)
      .map(([k, p]) => {
        const q = uv.get(twinOf(k));
        return [k, q ? [(p[0] + 1 - q[0]) / 2, (p[1] + q[1]) / 2] : p];
      }),
  );
  const bare = used.filter((k) => !even.has(k)),
    known = new Set(even.keys());
  for (const k of bare) {
    let now = [k];
    const seen = new Set(now);
    while (!now.some((q) => known.has(q))) now = now.flatMap((q) => near[q]).filter((q) => !seen.has(q) && seen.add(q));
    const at2 = now.filter((q) => known.has(q)).map((q) => atOf(even, q));
    even.set(
      k,
      [0, 1].map((d) => at2.reduce((s, q) => s + q[d], 0) / at2.length),
    );
  }
  for (let n = 0; n < 200; n += 1)
    for (const k of bare)
      if (!within.has(k))
        even.set(
          k,
          [0, 1].map((d) => near[k].reduce((s, q) => s + atOf(even, q)[d], 0) / near[k].length),
        );
  const dark = rules.nostril[sex];
  for (const k of hollow) {
    const left = spot(k)[0] > 0;
    even.set(
      k,
      mix(atOf(even, k), left ? [1 - dark[0], dark[1]] : dark, Math.min(1, Math.max(0, (spot(k)[1] + 0.75) / 0.5))),
    );
  }
  console.log(
    sex,
    ids.length,
    "people, corners without a place of their own",
    bare.length,
    "size",
    fit.size.toFixed(3),
  );
  g.dispose();
  return { uv: even, hidden: new Set(bare) };
};

const moves = Object.entries(rules.moves).map(([name, parts]) => ({ name, by: ict.move(parts) }));
const thin = (() => {
  const n = SKIN,
    wide = moves.length * 3,
    tell = new Float32Array(n * wide),
    at = Float32Array.from(ict.at.slice(0, n * 3)),
    lock = new Uint8Array(n);
  moves.forEach(({ by }, m) => {
    for (let k = 0; k < n; k += 1) for (let d = 0; d < 3; d += 1) tell[k * wide + m * 3 + d] = by[k * 3 + d];
  });
  for (const k of [...lidded, ...edge]) lock[k] = 1;
  const outer = triangles.filter((t) => !t.every((k) => hollow.has(k))),
    inner = triangles.filter((t) => t.every((k) => hollow.has(k)));
  const run = (list: number[][], goal: number) =>
      MeshoptSimplifier.simplifyWithAttributes(
        new Uint32Array(list.flat()),
        at,
        3,
        tell,
        wide,
        Array(wide).fill(0.35),
        lock,
        goal * 3,
        1,
        [],
      )[0],
    index = [...run(outer, rules.triangles - 200), ...run(inner, 200)],
    [order, count] = MeshoptEncoder.reorderMesh(new Uint32Array(index), true, true),
    from: number[] = new Array(count);
  order.forEach((to, k) => {
    if (to !== 0xffffffff) from[to] = k;
  });
  return { from, index: index.map((k) => order[k]) };
})();
const ACROSS = 20,
  DOWN = 16,
  WIDE = 1.12,
  TALL = 0.62,
  cap = (() => {
    const ways = [],
      index = [];
    for (let y = 0; y <= DOWN; y += 1)
      for (let x = 0; x <= ACROSS; x += 1) {
        const a = ((x / ACROSS) * 2 - 1) * WIDE,
          b = ((y / DOWN) * 2 - 1) * TALL;
        ways.push([Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]);
        if (x < ACROSS && y < DOWN) {
          const k = y * (ACROSS + 1) + x;
          index.push([k, k + 1, k + ACROSS + 2], [k, k + ACROSS + 2, k + ACROSS + 1]);
        }
      }
    return { ways, index };
  })();

const normalsOf = (x: Map<number, number[]>, list: number[][]): Map<number, number[]> => {
  const out = new Map<number, number[]>(used.map((k) => [k, [0, 0, 0]]));
  for (const [a, b, c] of list) {
    const u = minus(atOf(x, b), atOf(x, a)),
      v = minus(atOf(x, c), atOf(x, a)),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const k of [a, b, c]) {
      const s = atOf(out, k);
      for (let d = 0; d < 3; d += 1) s[d] += n[d];
    }
  }
  for (const [k, n] of out) out.set(k, unit(n));
  return out;
};
const bonesOf = (h: Head): number[] => {
  const kept = keptOf(h.bones);
  return h.bones.map((_, k) => {
    let q = k;
    while (q >= 0 && (!kept.includes(h.bones[q]) || h.bones[q].startsWith("lid"))) q = h.parents[q];
    return q < 0 ? 0 : kept.indexOf(h.bones[q]);
  });
};
const RAYS = 96,
  AROUND = Array.from({ length: RAYS }, (_, k) => {
    const r = Math.sqrt((k + 0.5) / RAYS),
      a = k * 2.399963;
    return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
  });
const lightAt = (tree: MeshBVH, p: number[], n: number[], reach: number): number => {
  const up = new Vector3(...n),
    side = new Vector3(Math.abs(up.x) > 0.9 ? 0 : 1, Math.abs(up.x) > 0.9 ? 1 : 0, 0).cross(up).normalize(),
    fore = new Vector3().crossVectors(up, side),
    ray = new Ray();
  let open = 0;
  for (const [x, y, z] of AROUND) {
    ray.direction.set(0, 0, 0).addScaledVector(side, x).addScaledVector(fore, y).addScaledVector(up, z);
    ray.origin.set(p[0], p[1], p[2]).addScaledVector(up, 0.03);
    const hit = tree.raycastFirst(ray, DoubleSide);
    open += hit ? Math.min(1, hit.distance / reach) : 1;
  }
  return open / RAYS;
};

const lookOf = async (id: string) => {
  const near = [`${BODIES}/${id}-near.glb`, `${BODIES}/you-1-${id}.glb`].find((f) => existsSync(f));
  if (!near) throw new Error(`no near model for ${id}`);
  const at: number[][] = [],
    way: number[][] = [],
    list: number[][] = [],
    v = new Vector3(),
    hit: HitPointInfo = { point: new Vector3(), distance: 0, faceIndex: 0 },
    w = new Vector3(),
    corner = [new Vector3(), new Vector3(), new Vector3()],
    m = new Matrix4(),
    turn = new Matrix3();
  for (const node of (await io.read(near)).getRoot().listNodes())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const from = at.length,
        pos = p.getAttribute("POSITION"),
        nor = p.getAttribute("NORMAL");
      if (!pos || !nor) throw new Error(`missing attributes in ${id}`);
      m.fromArray(node.getWorldMatrix());
      turn.getNormalMatrix(m);
      for (let k = 0; k < pos.getCount(); k += 1) {
        at.push(v.fromArray(pos.getElement(k, [])).applyMatrix4(m).multiplyScalar(100).toArray());
        way.push(v.fromArray(nor.getElement(k, [])).applyMatrix3(turn).normalize().toArray());
      }
      const index = p.getIndices()?.getArray() ?? Array.from({ length: pos.getCount() }, (_, k) => k);
      for (let k = 0; k < index.length; k += 3) list.push([index[k] + from, index[k + 1] + from, index[k + 2] + from]);
    }
  const { tree } = solid(at.flat(), list);
  return (p: number[], up: number[]): number[] => {
    if (!tree.closestPointToPoint(v.fromArray(p), hit, 0, 1)) return up;
    const t = list[hit.faceIndex];
    t.forEach((k, q) => corner[q].fromArray(at[k]));
    Triangle.getBarycoord(hit.point, corner[0], corner[1], corner[2], w);
    const n = unit([0, 1, 2].map((d) => way[t[0]][d] * w.x + way[t[1]][d] * w.y + way[t[2]][d] * w.z));
    return n[0] * up[0] + n[1] * up[1] + n[2] * up[2] > 0.7 ? n : up;
  };
};
const made = (
  id: string,
  { uv, hidden }: { uv: Map<number, number[]>; hidden: Set<number> },
  looks: (p: number[], up: number[]) => number[],
) => {
  const h = headOf(id),
    find = finder(h),
    own = new Map<number, number[]>(),
    hits = new Map<number, Found>(used.map((k) => [k, find(atOf(uv, k))]));
  for (const k of used) {
    const hit = hits.get(k);
    if (!hidden.has(k) && hit && hit.least > -0.2) own.set(k, taken(hit, h.at));
  }
  const spots = [...own]
    .filter(([k]) => (inward.get(k) ?? NaN) > 5)
    .map(([k, p]) => ({ k, p, w: lidded.has(k) ? 0.4 : 0.02 }));
  let fit = fitted(ict, spots, rules.strict);
  fit = fitted(
    ict,
    spots.map((s) => ({ ...s, w: s.w / (1 + (long(minus(fit.corner(s.k), s.p)) / 0.4) ** 2) })),
    rules.strict,
  );
  const shape = new Map<number, number[]>(used.map((k) => [k, fit.corner(k)])),
    left = new Map<number, number[]>([...own].map(([k, p]) => [k, minus(p, atOf(shape, k))]));
  const soft = (much: number, rounds: number): Map<number, number[]> => {
    const out = new Map<number, number[]>(used.map((k) => [k, left.get(k) ?? [0, 0, 0]]));
    for (let n = 0; n < rounds; n += 1)
      for (const k of used) {
        const w = left.has(k) ? (lidded.has(k) ? 4 : 1) : 0,
          had = left.get(k) ?? [0, 0, 0];
        out.set(
          k,
          [0, 1, 2].map(
            (d) => (w * had[d] + much * near[k].reduce((s, q) => s + atOf(out, q)[d], 0)) / (w + much * near[k].length),
          ),
        );
      }
    return out;
  };
  const wide = soft(rules.smooth, 400),
    close = soft(0.4, 60),
    x = new Map<number, number[]>(
      used.map((k) => {
        const r = mix(atOf(close, k), atOf(wide, k), ease(3, 9, inward.get(k) ?? NaN));
        return [k, atOf(shape, k).map((v, d) => v + r[d])];
      }),
    );
  for (const side of [-1, 1]) {
    const mine = [...hollow].filter((k) => Math.sign(ict.at[k * 3]) === side),
      deep = new Map<number, number>(mine.filter((k) => near[k].some((q) => !hollow.has(q))).map((k) => [k, 0])),
      mid = [0, 1, 2].map((d) => [...deep.keys()].reduce((s, k) => s + atOf(x, k)[d], 0) / deep.size);
    for (let r = 1, now = [...deep.keys()]; now.length; r += 1) {
      now = [...new Set(now.flatMap((k) => near[k]))].filter((k) => hollow.has(k) && !deep.has(k));
      now.forEach((k) => deep.set(k, r));
    }
    for (const k of mine) {
      const t = Math.min(1, (deep.get(k) ?? 9) / 3);
      x.set(k, mix(atOf(x, k), [mid[0], mid[1] + 0.35 * t, mid[2]], t * 0.62));
    }
  }
  const balls = BALLS.map(({ from, to, at, r }, n) => {
    const ring = n ? lids : lids.map(twinOf),
      off = [0, 1, 2].map((d) => {
        let s = 0;
        for (let k = from; k < to; k += 1) s += fit.shaped(k)[d] - ict.at[k * 3 + d];
        return s / (to - from);
      }),
      moved = [0, 1, 2].map((d) => ring.reduce((s, k) => s + atOf(x, k)[d] - atOf(shape, k)[d], 0) / ring.length);
    return { at: fit.out(at.map((v, d) => v + off[d])).map((v, d) => v + moved[d]), r: r * fit.size, ring };
  });
  const clear = (p: number[], gap = 0.03): number[] =>
    balls.reduce((q, { at, r }) => {
      const e = minus(q, at),
        l = long(e);
      return l < r + gap ? at.map((v, d) => v + (e[d] / l) * (r + gap)) : q;
    }, p);
  for (const k of used) x.set(k, clear(atOf(x, k)));
  const up = normalsOf(x, triangles);
  for (const k of used) {
    const e = ease(1, 8, inward.get(k) ?? NaN),
      hit = hits.get(k);
    if (e < 1 && own.has(k) && hit) up.set(k, unit(mix(looks(atOf(x, k), unit(taken(hit, h.up))), atOf(up, k), e)));
  }
  const most = Math.max(
      ...used.map((k) => Math.hypot(moves[0].by[k * 3], moves[0].by[k * 3 + 1], moves[0].by[k * 3 + 2])),
    ),
    lows = balls.map(({ ring }) => {
      const low = ring.filter((k) => Math.abs(moves[0].by[k * 3 + 1]) < most * 0.25);
      return [0, 1, 2].map((d) => low.reduce((s, k) => s + atOf(x, k)[d] - atOf(shape, k)[d], 0) / low.length);
    });
  const goes = moves.map(({ name, by }) => {
    const to = new Map<number, number[]>(
        used.map((k) => {
          const fade = ease(0, 5, inward.get(k) ?? NaN),
            raw = [by[k * 3], by[k * 3 + 1], by[k * 3 + 2]],
            way = fit.out(raw, true).map((v) => v * fade);
          if (name !== "blink") return [k, way];
          const share = Math.min(1, (long(raw) / most) * 1.15),
            low = lows[spot(k)[0] > 0 ? 0 : 1],
            end = atOf(x, k).map((v, d) => v + way[d] + share * (low[d] - (v - atOf(shape, k)[d])));
          return [k, minus(clear(end, 0.04), atOf(x, k))];
        }),
      ),
      then = normalsOf(
        new Map<number, number[]>(used.map((k) => [k, atOf(x, k).map((v, d) => v + atOf(to, k)[d])])),
        triangles,
      ),
      before = normalsOf(x, triangles);
    return { name, to, way: new Map<number, number[]>(used.map((k) => [k, minus(atOf(then, k), atOf(before, k))])) };
  });
  const held = (k: number): number =>
    used
      .filter((q) => hits.get(q))
      .reduce((m, q) => (long(minus(atOf(x, q), atOf(x, k))) < long(minus(atOf(x, m), atOf(x, k))) ? q : m));
  const bones = bonesOf(h),
    bound = (k: number) => {
      const sums = new Map<number, number>();
      const found = hits.get(k) ?? hits.get(held(k));
      if (!found) throw new Error("no boundary");
      const { t, w } = found;
      t.forEach((i, q) =>
        h.own[i].forEach((b, n) => {
          const s = Math.max(0, w[q]) * h.shares[i][n];
          if (s > 0) sums.set(bones[b], (sums.get(bones[b]) ?? 0) + s);
        }),
      );
      const top = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 3),
        all = top.reduce((s, [, v]) => s + v, 0);
      return top.map(([b, v]) => [b, v / all]);
    };
  const n = thin.from.length,
    size = cap.ways.length,
    eyes = balls.flatMap(({ at, r }) => cap.ways.map((w) => ({ p: at.map((v, d) => v + w[d] * r), n: w }))),
    all = [...thin.from.map((k) => atOf(x, k)), ...eyes.map((e) => e.p)],
    faces = [
      ...thin.index.reduce<number[][]>((o, k, i) => {
        if (i % 3) o[o.length - 1].push(k);
        else o.push([k]);
        return o;
      }, []),
      ...[0, 1].flatMap((e) => cap.index.map((t) => t.map((k) => n + e * size + k))),
    ];
  const { tree } = solid(all.flat(), faces),
    open = all.map((p, k) => lightAt(tree, p, k < n ? atOf(up, thin.from[k]) : eyes[k - n].n, k < n ? 1.6 : 1)),
    shade = open.map((v, k) => (k < n ? 1 + (v - 1) * ease(1, 9, inward.get(thin.from[k]) ?? NaN) : v));
  const span = (n: number, by: number): number[] => {
      const at = (n + 0.5) / rules.rows,
        to = 1 - by,
        cross: number[] = [];
      for (const t of triangles)
        t.forEach((a, q) => {
          const [p, r] = [atOf(uv, a), atOf(uv, t[(q + 1) % 3])];
          if (p[by] > at !== r[by] > at) cross.push(p[to] + ((r[to] - p[to]) * (at - p[by])) / (r[by] - p[by]));
        });
      return cross.length ? [Math.min(...cross) + rules.shrink, Math.max(...cross) - rules.shrink] : [0.5, 0.5];
    },
    spans = Array.from({ length: rules.rows }, (_, n) => [...span(n, 1), ...span(n, 0)]);
  const e = [...left]
    .filter(([k]) => (inward.get(k) ?? NaN) > 8)
    .map(([, r]) => long(r) * 10)
    .sort((a, b) => a - b);
  return {
    all,
    faces,
    up: [...thin.from.map((k) => atOf(up, k)), ...eyes.map((q) => q.n)],
    uv: [...thin.from.map((k) => atOf(uv, k)), ...eyes.map(() => [0.263, 0.927])],
    kind: all.map((_, k) => (k < n ? 1 : k < n + size ? 2 : 3)),
    shade,
    bound: [...thin.from.map(bound), ...eyes.map(() => [[bones[h.bones.indexOf("head")], 1]])],
    goes: goes.map(({ name, to, way }) => ({
      name,
      to: all.map((_, k) => (k < n ? atOf(to, thin.from[k]) : [0, 0, 0])),
      way: all.map((_, k) => (k < n ? atOf(way, thin.from[k]) : [0, 0, 0])),
    })),
    balls,
    spans,
    off: e[Math.floor(e.length / 2)],
  };
};

const AT = 2,
  GOES = 0.05,
  whole = (v: number, by: number): number => Math.round(Math.max(-1, Math.min(1, v / by)) * 32767),
  byte = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 127),
  SEXES = ["Male", "Female"] as const;
type Sex = (typeof SEXES)[number];
const people = readdirSync(`${PEOPLE}/bound`)
  .filter((f) => f.includes("_Adult_"))
  .map((f) => f.slice(0, -5))
  .sort();
for (const sex of SEXES) {
  const ids = people.filter((i) => i.startsWith(sex)),
    wanted = ids.filter((i) => !only.length || only.includes(i));
  if (!wanted.length) continue;
  const lay = laid(sex, ids);
  for (const id of wanted) {
    const file = `${TO}/${rules.files}-${id}.glb`;
    if (existsSync(file))
      throw new Error(`${file} is there already and the page may read it: choose a new name in face-detail.json`);
    const f = made(id, lay, await lookOf(id)),
      doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)),
      buffer = doc.createBuffer(),
      acc = (type: GLTF.AccessorType, array: TypedArray, norm = true) =>
        doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
    const p = doc
      .createPrimitive()
      .setIndices(acc("SCALAR", new Uint16Array(f.faces.flat()), false))
      .setAttribute("POSITION", acc("VEC3", new Int16Array(f.all.flatMap((q) => q.map((v) => whole(v / 100, AT))))))
      .setAttribute("NORMAL", acc("VEC3", new Int8Array(f.up.flatMap((q) => q.map(byte)))))
      .setAttribute(
        "TEXCOORD_0",
        acc("VEC2", new Uint16Array(f.uv.flatMap(([u, v]) => [(2 + u) / 3, v / 2].map((q) => Math.round(q * 65535))))),
      )
      .setAttribute(
        "JOINTS_0",
        acc("VEC4", new Uint8Array(f.bound.flatMap((b) => [0, 1, 2, 3].map((q) => b[q]?.[0] ?? 0))), false),
      )
      .setAttribute(
        "WEIGHTS_0",
        acc(
          "VEC4",
          new Uint8Array(
            f.bound.flatMap((b) => {
              const w = [0, 1, 2, 3].map((q) => Math.round((b[q]?.[1] ?? 0) * 255));
              w[0] += 255 - w.reduce((s, v) => s + v, 0);
              return w;
            }),
          ),
        ),
      )
      .setAttribute(
        "_KIND",
        acc("VEC2", new Uint8Array(f.kind.flatMap((k, q) => [k, Math.round(f.shade[q] * 255)])), false),
      );
    f.goes.forEach(({ to, way }, m) => {
      p.setAttribute(
        `_GOES_${m}`,
        acc("VEC3", new Int16Array(to.flatMap((q) => q.map((v) => whole(v / 100, GOES))))),
      ).setAttribute(`_WAY_${m}`, acc("VEC3", new Int8Array(way.flatMap((q) => q.map((v) => byte(v / 2))))));
    });
    doc.createScene().addChild(
      doc
        .createNode("face")
        .setMesh(doc.createMesh().addPrimitive(p))
        .setExtras({
          at: AT,
          goes: GOES,
          moves: f.goes.map((g) => g.name),
          balls: f.balls.map((b) => [...b.at.map((v) => +(v / 100).toFixed(5)), +(b.r / 100).toFixed(5)]),
          spans: f.spans.flat().map((v) => +v.toFixed(4)),
        }),
    );
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    await io.write(file, doc);
    console.log(
      id,
      f.faces.length,
      "triangles",
      f.all.length,
      "corners",
      statSync(file).size,
      "bytes; the shapes alone are off by",
      f.off.toFixed(1),
      "mm",
    );
  }
}
