import { Vector3 } from "three";
import { caster, PIECE, slimmed } from "../people/tailor.ts";
import { frame } from "./fit.ts";
import rows from "./parts.json" with { type: "json" };

/** A piece of him as plain numbers: metres, the place on his sheet, four bones a corner and their shares. `to` is what a corner goes by: for eyes and mouth a spot of the face, for the neck how far down it is. */
export interface Shape {
  at: Float32Array;
  up: Float32Array;
  uv: Float32Array;
  joints: Float32Array;
  shares: Float32Array;
  index: ArrayLike<number>;
  to?: Float32Array;
  garb?: Float32Array;
  puff?: Float32Array;
}
/** Against the middle of all heads of that body: where each spot of the skin lies and which way it looks, on a grid over the picture of a head. */
interface Lie {
  at: Float32Array;
  way: Float32Array;
}
const PIECES = ["hair", "loose", "neck", "top", "arms", "trousers"] as const;
export type Person = Record<(typeof PIECES)[number], Shape> & {
  strands?: Shape;
  legs?: Shape /** Her dress as it is under her own scarf, which hides its shoulders. */;
  open?: Shape /** The back of the neck under long hair, which another has lent. */;
  nape?: Shape;
  map: Lie;
};
export interface Parts {
  face: Person;
  hair: Person;
  top: Person;
  trousers: Person;
}

const { head: HEAD, neck: NECK } = rows.cells,
  [HIGH, LOW] = rows.neck,
  GRID = rows.grid,
  AROUND = 40,
  STEP = 0.015,
  MIDDLE = 0.015,
  INSIDE = 0.007,
  TURN = Math.PI * 2,
  /** Left of this in the picture of a head are gums, teeth and tongue; in metres, how far back they go. */ MOUTH = 0.19,
  DEEP = 0.005;
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Further out than this are arms. */
export const WIDE = 0.26;
/** Below this no neck reaches on its strip of the sheet: that rim is dark, for his glasses. */
export const GAP = 0.9;
/** How much of a spot of the head belongs to the face, which can be another's than the hair. The same oval is in paint.ts. */
export const OVAL = [0.5, 0.355, 0.165, 0.185] as const;
export const faced = (u: number, v: number): number =>
  1 - smooth(0.72, 1, Math.hypot((u - OVAL[0]) / OVAL[2], (v - OVAL[1]) / OVAL[3]));
/** Three numbers of a grid between its points. */
const read = (g: Float32Array, u: number, v: number, into: number[]): number[] => {
  const x = Math.min(Math.max(u, 0) * (GRID - 1), GRID - 1.001),
    y = Math.min(Math.max(v, 0) * (GRID - 1), GRID - 1.001),
    i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j,
    k = (j * GRID + i) * 3;
  for (let q = 0; q < 3; q += 1)
    into[q] =
      (g[k + q] * (1 - a) + g[k + 3 + q] * a) * (1 - b) +
      (g[k + GRID * 3 + q] * (1 - a) + g[k + GRID * 3 + 3 + q] * a) * b;
  return into;
};
const p = [0, 0, 0],
  q = [0, 0, 0];
/** Moves the skin of one head to where it lies on another, as far as `share` says. */
const moved = (
  s: Shape,
  from: Lie,
  onto: Lie,
  share: (k: number, u: number, v: number) => readonly [number, number, number],
): Shape => {
  const at = s.at.slice(),
    up = s.up.slice();
  for (let k = 0; k < at.length / 3; k += 1) {
    const [much, u, v] = share(k, s.uv[k * 2], s.uv[k * 2 + 1]);
    if (much <= 0) continue;
    read(onto.at, u, v, p);
    read(from.at, u, v, q);
    for (let d = 0; d < 3; d += 1) at[k * 3 + d] += (p[d] - q[d]) * much;
    read(onto.way, u, v, p);
    read(from.way, u, v, q);
    let long = 0;
    for (let d = 0; d < 3; d += 1) {
      up[k * 3 + d] += (p[d] - q[d]) * much;
      long += up[k * 3 + d] ** 2;
    }
    for (let d = 0; d < 3; d += 1) up[k * 3 + d] /= Math.sqrt(long) || 1;
  }
  return { ...s, at, up };
};
/** Gums and teeth lie a little deeper under another's lips, which are not as full everywhere. */
const deeper = (s: Shape): Shape => {
  for (let k = 0; k < s.at.length / 3; k += 1)
    if ((s.to?.[k * 2] ?? 0) > 0 && (s.uv[k * 2] - HEAD[0]) / HEAD[1] < MOUTH && s.uv[k * 2 + 1] * 2 > 0.6)
      s.at[k * 3 + 2] -= DEEP;
  return s;
};
/** Another's face on this head, with the eyes and the mouth in it. */
export const masked = ({ hair, loose, map }: Person, face: Person): Shape[] =>
  face.map === map
    ? [hair, loose]
    : [
        moved(hair, map, face.map, (_, x, y) => {
          const u = (x - HEAD[0]) / HEAD[1],
            v = y * 2;
          return [faced(u, v), u, v];
        }),
        deeper(
          moved(loose, map, face.map, (k) => {
            const u = loose.to?.[k * 2] ?? 0,
              v = loose.to?.[k * 2 + 1] ?? 0;
            return [u > 0 ? 1 : 0, u, v];
          }),
        ),
      ];
/** The neck of the body that the top comes from, bent at its upper end to meet the head. */
export const collared = ({ neck, map }: Person, head: Person): Shape =>
  head.map === map
    ? neck
    : moved(neck, map, head.map, (k, x, y) => [
        1 - smooth(0, 1, neck.to?.[k * 2] ?? 1),
        y,
        HIGH + ((x - NECK[0]) / NECK[1]) * (LOW - HIGH),
      ]);

/** Spots all over the triangles that `takes` lets through, each with the corner it is nearest to. */
const spread = (
  { at, index }: Pick<Shape, "at" | "index">,
  N: number,
  takes: (x: number, y: number) => boolean,
  each: (x: number, y: number, z: number, corner: number) => void,
): void => {
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3,
      b = index[t + 1] * 3,
      c = index[t + 2] * 3;
    if (!takes(Math.abs(at[a] + at[b] + at[c]) / 3, (at[a + 1] + at[b + 1] + at[c + 1]) / 3)) continue;
    for (let x = 0; x <= N; x += 1)
      for (let y = 0; y <= N - x; y += 1) {
        const i = x / N,
          j = y / N,
          k = 1 - i - j;
        each(
          at[a] * i + at[b] * j + at[c] * k,
          at[a + 1] * i + at[b + 1] * j + at[c + 1] * k,
          at[a + 2] * i + at[b + 2] * j + at[c + 2] * k,
          index[t + (i >= j && i >= k ? 0 : j >= k ? 1 : 2)],
        );
      }
  }
};
/** How far out the inner side of a top is, by height and angle, and where it ends below. */
export const hollow = (top: Shape): { low: number; high: number; hem: number[]; room: Float32Array } => {
  const spots: number[] = [];
  spread(
    top,
    5,
    (x, y) => x < WIDE && y < 1.25,
    (x, y, z) => {
      spots.push(x, y, z);
    },
  );
  let low = Infinity;
  for (let k = 1; k < spots.length; k += 3) low = Math.min(low, spots[k]);
  const high = Math.max(1, Math.floor((Math.min(low + 0.4, 1.24) - low) / STEP) + 1),
    room = new Float32Array(high * AROUND).fill(Infinity);
  for (let k = 0; k < spots.length; k += 3) {
    const row = Math.floor((spots[k + 1] - low) / STEP);
    if (row >= high) continue;
    const z = spots[k + 2] - MIDDLE,
      cell = row * AROUND + (Math.floor(((Math.atan2(spots[k], z) + Math.PI) / TURN) * AROUND) % AROUND);
    room[cell] = Math.min(room[cell], Math.hypot(spots[k], z));
  }
  const hem = Array.from({ length: AROUND }, (_, x) => {
    for (let y = 0; y < high; y += 1) if (room[y * AROUND + x] < Infinity) return low + STEP * y;
    return low;
  });
  for (let n = 0; n < 3; n += 1)
    for (let y = 0; y < high; y += 1)
      for (let x = 0; x < AROUND; x += 1)
        if (room[y * AROUND + x] === Infinity)
          room[y * AROUND + x] = Math.min(
            room[y * AROUND + ((x + 1) % AROUND)],
            room[y * AROUND + ((x + AROUND - 1) % AROUND)],
            y > 0 ? room[(y - 1) * AROUND + x] : Infinity,
            y + 1 < high ? room[(y + 1) * AROUND + x] : Infinity,
          );
  return { low, high, hem, room };
};
/** How far above its hem a top still has the trousers under it: higher up nobody sees them, and they would come through when he sits. */
export const UP = 0.08;
/** The trousers of one under the top of another: they go on up under it, narrower than it is, with a band of their own cloth where they are too low to reach it. */
export const tucked = (top: Shape, own: Shape): Shape => {
  const { low, high, hem, room } = hollow(top),
    at = own.at.slice(),
    count = at.length / 3,
    turn = (k: number): number => ((Math.atan2(at[k * 3], at[k * 3 + 2] - MIDDLE) + Math.PI) / TURN) * AROUND,
    roomAt = (y: number, x: number): number =>
      room[Math.min(high - 1, Math.max(0, Math.floor((y - low) / STEP))) * AROUND + ((x + AROUND) % AROUND)];
  const edge = new Float32Array(count);
  for (let k = 0; k < count; k += 1) {
    const a = turn(k) - 0.5,
      i = Math.floor(a),
      f = a - i,
      y = at[k * 3 + 1];
    edge[k] = hem[(i + AROUND) % AROUND] * (1 - f) + hem[(i + 1) % AROUND] * f;
    if (Math.abs(at[k * 3]) >= WIDE || y <= low - 0.06) continue;
    const z = at[k * 3 + 2] - MIDDLE,
      r = Math.hypot(at[k * 3], z),
      much = smooth(-0.03, 0, y - edge[k]),
      free = Math.min(roomAt(y, i), roomAt(y, i + 1)) - INSIDE,
      by = r > 1e-5 ? (r * (1 - much) + Math.min(r, Math.max(0.02, free)) * much) / r : 1;
    at[k * 3] *= by;
    at[k * 3 + 2] = z * by + MIDDLE;
  }
  const index: number[] = [];
  for (let t = 0; t < own.index.length; t += 3) {
    const tri = [own.index[t], own.index[t + 1], own.index[t + 2]];
    if (!tri.every((k) => Math.abs(at[k * 3]) < WIDE && at[k * 3 + 1] > edge[k] + UP)) index.push(...tri);
  }
  /** The rim of the trousers by angle: how high they reach there, how far out that is, and the corner nearest to it. */
  const rim = Array.from({ length: AROUND }, () => ({ y: -1, r: 0, k: -1 }));
  spread(
    { at, index: own.index },
    8,
    (x, y) => x < WIDE && y > low - 0.25,
    (x, y, z, k) => {
      const one = rim[Math.floor(((Math.atan2(x, z - MIDDLE) + Math.PI) / TURN) * AROUND) % AROUND];
      if (y > one.y) {
        one.y = y;
        one.r = Math.hypot(x, z - MIDDLE);
        one.k = k;
      }
    },
  );
  if (rim.every(({ k }) => k < 0)) return { ...own, at, index };
  const nearest = (x: number): (typeof rim)[number] => {
      for (let d = 0; ; d += 1)
        for (const s of [1, -1]) {
          const one = rim[(x + d * s + AROUND) % AROUND];
          if (one.k >= 0) return one;
        }
    },
    source = rim.map((_, x) => nearest(x));
  const from = source.map(
      ({ y }, x) => Math.min(y, source[(x + 1) % AROUND].y, source[(x + AROUND - 1) % AROUND].y) - 0.004,
    ),
    to = hem.map((y) => y + 0.022),
    base = count;
  if (from.every((y, x) => y >= to[x])) return { ...own, at, index };
  /** One spot of the cloth at his side for the whole band: seen round the waist the pictures of belt and pockets would be stripes. */
  const plain = source[Math.round(AROUND * 0.75)].k;
  const spots: number[] = [],
    ups: number[] = [],
    uvs: number[] = [],
    joints: number[] = [],
    shares: number[] = [];
  for (const upper of [false, true])
    for (let x = 0; x < AROUND; x += 1) {
      const { k, r: far } = source[x],
        a = ((x + 0.5) / AROUND) * TURN - Math.PI,
        r0 = far - 0.0015,
        y = upper ? Math.max(to[x], from[x]) : from[x],
        free = roomAt(to[x], x) - INSIDE,
        r = upper ? Math.min(Number.isFinite(free) ? free : r0, r0 + 0.03) : r0;
      spots.push(Math.sin(a) * r, y, Math.cos(a) * r + MIDDLE);
      ups.push(Math.sin(a), 0, Math.cos(a));
      uvs.push(own.uv[plain * 2], own.uv[plain * 2 + 1]);
      for (let d = 0; d < 4; d += 1) {
        joints.push(own.joints[k * 4 + d]);
        shares.push(own.shares[k * 4 + d]);
      }
    }
  for (let x = 0; x < AROUND; x += 1) {
    const n = (x + 1) % AROUND;
    if (from[x] < to[x] || from[n] < to[n])
      index.push(base + x, base + n, base + AROUND + x, base + n, base + AROUND + n, base + AROUND + x);
  }
  const both = (a: Float32Array, b: readonly number[]): Float32Array => {
    const out = new Float32Array(a.length + b.length);
    out.set(a);
    out.set(b, a.length);
    return out;
  };
  return {
    at: both(at, spots),
    up: both(own.up, ups),
    uv: both(own.uv, uvs),
    joints: both(own.joints, joints),
    shares: both(own.shares, shares),
    index,
  };
};
/** All pieces as one. */
export const merged = (
  all: readonly Shape[],
): Required<Omit<Shape, "to" | "index">> & { index: Uint32Array<ArrayBuffer> } => {
  const count = all.reduce((n, s) => n + s.at.length / 3, 0),
    out = {
      at: new Float32Array(count * 3),
      up: new Float32Array(count * 3),
      uv: new Float32Array(count * 2),
      joints: new Float32Array(count * 4),
      shares: new Float32Array(count * 4),
      garb: new Float32Array(count),
      puff: new Float32Array(count),
      index: new Uint32Array(all.reduce((n, s) => n + s.index.length, 0)),
    };
  let base = 0,
    from = 0;
  for (const s of all) {
    out.at.set(s.at, base * 3);
    out.up.set(s.up, base * 3);
    out.uv.set(s.uv, base * 2);
    out.joints.set(s.joints, base * 4);
    out.shares.set(s.shares, base * 4);
    if (s.garb) out.garb.set(s.garb, base);
    if (s.puff) out.puff.set(s.puff, base);
    for (let k = 0; k < s.index.length; k += 1) out.index[from + k] = s.index[k] + base;
    base += s.at.length / 3;
    from += s.index.length;
  }
  return out;
};
export type Joined = ReturnType<typeof merged>;
const there = (list: readonly (Shape | undefined)[]): Shape[] => list.filter((s): s is Shape => s !== undefined);
/** Where the bridge of the nose of this face lies, against the middle of all of them. */
export const bridgeOf = ({ map }: Person): readonly number[] => read(map.at, 0.5, 0.33, [0, 0, 0]);
/** Cloth where others have loose hair, see clothes.ts. */
const fringe = (s: Shape): Shape => ({ ...s, garb: new Float32Array(s.at.length / 3).fill(-1) });
/** Head and neck, whatever he wears. */
const headed = ({ face, hair, top }: Parts, covered: Coat["covered"] = null): Shape[] =>
  there([
    ...masked(hair, face),
    hair.strands && covered ? fringe(hair.strands) : hair.strands,
    hair.nape,
    collared(top, hair),
  ]);
/** How far the cloth of a scarf stays off what it lies on, and how thick that can be. */
const OFF = 0.007,
  THICK = 0.1,
  /** Into how many parts an edge of it is cut to look for them. */ SPOTS = 3,
  /** How far around a spot the cloth goes with it. */ WITH = 0.025,
  /** The inner side of a fold stays so much behind the outer one. */ LINED = 0.003;
/** A scarf over clothes that it was not made for: wherever they come through it is lifted the way that it looks itself, and what is next to it goes along, or there would be dents. Eyes and mouth, which come in the same piece, stay. The fringe is `led` by the scarf. */
export const draped = (
  scarf: Shape,
  onto: readonly Shape[],
  led?: { at: Float32Array; by: Float32Array },
): { shape: Shape; by: Float32Array } => {
  const count = scarf.at.length / 3,
    at = scarf.at.slice(),
    by = new Float32Array(count * 3),
    casts = onto.map((s) => caster(s.at, Array.from(s.index))),
    high =
      onto.reduce((n, s) => {
        for (let k = 1; k < s.at.length; k += 3) n = Math.max(n, s.at[k]);
        return n;
      }, 0) + 0.03,
    moves = (k: number): boolean => at[k * 3 + 1] < high && !(scarf.to && scarf.to[k * 2] > 0),
    known = new Map<string, number>(),
    same = new Int32Array(count),
    from = new Vector3(),
    way = new Vector3(),
    own = new Vector3();
  let up: Float32Array = new Float32Array(count * 3);
  for (let k = 0; k < count; k += 1) {
    const key = `${Math.round(at[k * 3] * 2000)} ${Math.round(at[k * 3 + 1] * 2000)} ${Math.round(at[k * 3 + 2] * 2000)}`;
    same[k] = known.get(key) ?? k;
    known.set(key, same[k]);
    for (let q = 0; q < 3; q += 1) up[same[k] * 3 + q] += scarf.up[k * 3 + q];
  }
  const ones = Array.from(same.keys()).filter((k) => same[k] === k && moves(k)),
    outer = (k: number): boolean => up[k * 3] * at[k * 3] + up[k * 3 + 2] * (at[k * 3 + 2] + 0.03) > 0;
  /** Three numbers of every spot, evened with those of the spots around it. */
  const around = (of: Float32Array, reach: number, takes = (_: number): boolean => true): Float32Array => {
    const out = new Float32Array(count * 3),
      from1 = ones.filter(takes);
    for (const k of ones) {
      let all = 1e-9;
      for (const j of from1) {
        const d =
          (at[k * 3] - at[j * 3]) ** 2 + (at[k * 3 + 1] - at[j * 3 + 1]) ** 2 + (at[k * 3 + 2] - at[j * 3 + 2]) ** 2;
        if (d > 9 * reach * reach) continue;
        const w = Math.exp(-d / 2 / reach / reach);
        all += w;
        for (let q = 0; q < 3; q += 1) out[k * 3 + q] += of[j * 3 + q] * w;
      }
      for (let q = 0; q < 3; q += 1) out[k * 3 + q] /= all;
    }
    return out;
  };
  for (const k of ones)
    own
      .fromArray(up, k * 3)
      .normalize()
      .toArray(up, k * 3);
  const inner = new Set(ones.filter((k) => !outer(k)));
  up = around(up, 2 * WITH, outer);
  for (const k of ones)
    own
      .fromArray(up, k * 3)
      .normalize()
      .toArray(up, k * 3);
  if (led)
    for (let k = 0; k < count; k += 1)
      if (same[k] === k && moves(k)) {
        let near = -1,
          far = 0.05 ** 2;
        for (let q = 0; q < led.at.length; q += 3) {
          const d =
            (at[k * 3] - led.at[q]) ** 2 + (at[k * 3 + 1] - led.at[q + 1]) ** 2 + (at[k * 3 + 2] - led.at[q + 2]) ** 2;
          if (d < far) {
            far = d;
            near = q;
          }
        }
        if (near >= 0) by.set(led.by.subarray(near, near + 3), k * 3);
      }
  const lift = new Float32Array(count);
  for (let t = 0; t < scarf.index.length; t += 3) {
    const tri = [0, 1, 2].map((i) => same[scarf.index[t + i]]);
    if (!tri.every(moves)) continue;
    for (let x = 0; x <= SPOTS; x += 1)
      for (let y = 0; y <= SPOTS - x; y += 1) {
        from.set(0, 0, 0);
        way.set(0, 0, 0);
        [x, y, SPOTS - x - y].forEach((s, i) => {
          from.addScaledVector(own.fromArray(at, tri[i] * 3), s / SPOTS);
          way.addScaledVector(own.fromArray(up, tri[i] * 3), s);
        });
        way.normalize();
        from.addScaledVector(way, -OFF);
        const far = Math.max(0, ...casts.map((c) => c(from, way, THICK) ?? 0));
        for (const k of tri) lift[k] = Math.max(lift[k], far);
      }
  }
  for (let k = 0; k < count; k += 1)
    if (lift[k] > Math.hypot(by[k * 3], by[k * 3 + 1], by[k * 3 + 2]))
      own
        .fromArray(up, k * 3)
        .multiplyScalar(lift[k])
        .toArray(by, k * 3);
  /** Every spot goes as those around it do, whichever layer they are of, but far enough itself. */
  for (let n = 0; n < 3; n += 1) {
    const mean = around(by, WITH);
    for (const k of ones) {
      from.fromArray(mean, k * 3);
      own.fromArray(up, k * 3);
      from
        .addScaledVector(
          own,
          inner.has(k) ? -LINED * Math.min(1, from.length() / OFF) : Math.max(0, lift[k] - from.dot(own)),
        )
        .toArray(by, k * 3);
    }
  }
  for (let k = 0; k < count; k += 1)
    for (let q = 0; q < 3; q += 1) {
      if (same[k] !== k) by[k * 3 + q] = by[same[k] * 3 + q];
      at[k * 3 + q] += by[k * 3 + q];
    }
  return { shape: { ...scarf, at }, by };
};
/** The head and what is wound round it, laid over the clothes that he has on. */
const scarfed = (parts: Parts, onto: readonly Shape[]): Shape[] => {
  const [skin, loose] = masked(parts.hair, parts.face),
    over = draped(loose, onto),
    { strands } = parts.hair;
  return there([skin, over.shape, strands && fringe(draped(strands, onto, { at: loose.at, by: over.by }).shape)]);
};
/** He himself in his own clothes: a head with a face, a neck, a top with hands, trousers with feet. */
export const joined = (parts: Parts, more: readonly Shape[] = [], covered: Coat["covered"] = null): Joined => {
  const { hair, top, trousers } = parts,
    wound = covered === "all",
    own = wound && hair.map === top.map ? top.open : undefined;
  return merged(
    there([
      ...(wound ? [...scarfed(parts, own ? [] : [top.top]), collared(top, hair)] : headed(parts, covered)),
      ...more,
      own ?? top.top,
      top.arms,
      trousers.map === top.map ? trousers.trousers : tucked(top.top, trousers.trousers),
      trousers.legs,
    ]),
  );
};

export interface Skull {
  at: readonly number[];
  size: readonly number[];
}
/** A coat, or the clothes of the 1890s, of somebody in the library, and whose hat it has. */
export interface Coat {
  shape: Shape;
  old: boolean /** The head that the hat was made for, and the one it goes on now. */;
  was: Skull;
  now: Skull /** How low the hat comes on a head of size one, from its back to its front. */;
  rim: (
    z: number,
  ) => number /** The coat of the person whose bare legs he has: they are covered in winter as hers are. */;
  legs?: Shape /** The coat of the person whose boots he has under his own trousers. */;
  boots?: Shape /** It has gloves of its own, so nothing is seen of his hands. */;
  gloved?: boolean /** Its collar is so thick that long hair goes into it. */;
  tucks?: boolean /** What he has on his head already: then this coat has no hat and no shawl, and a scarf lies over it. */;
  covered?: "all" | "crown" | null;
}
const {
    coat: COAT,
    hood: HOOD,
    fur: FUR,
    hat: HAT,
    pom: POM,
    glove: GLOVE,
    boot: BOOT,
    leg: LEG,
    shoe: SHOE,
    under: UNDER,
    scarf: SCARF,
  } = PIECE,
  NECK_AT = 0.03,
  WRIST = 0.03,
  /** Long hair goes into the collar of a winter coat: this much above the foot of the neck it ends. */ TUCKED = 0.04;
const bone = (n: string): number => frame.bones.indexOf(n),
  HANDS = [bone("hand_l"), bone("hand_r")],
  CLOTHED = new Set(frame.bones.flatMap((n, k) => (/^(spine|clavicle|neck|upperarm|lowerarm)/.test(n) ? [k] : []))),
  HIPS = new Set(frame.bones.flatMap((n, k) => (/^(pelvis|thigh|calf)/.test(n) ? [k] : [])));
/** The bone that a corner follows most. */
const mainOf = ({ joints, shares }: Shape, k: number): number => {
  let best = 0;
  for (let d = 1; d < 4; d += 1) if (shares[k * 4 + d] > shares[k * 4 + best]) best = d;
  return joints[k * 4 + best];
};
/** A shape without the triangles whose three corners are all covered. */
const without = (s: Shape, gone: (k: number) => boolean): Shape => {
  const index: number[] = [];
  for (let t = 0; t < s.index.length; t += 3)
    if (!(gone(s.index[t]) && gone(s.index[t + 1]) && gone(s.index[t + 2])))
      index.push(s.index[t], s.index[t + 1], s.index[t + 2]);
  return { ...s, index };
};
/** Hair and forehead pressed in under a hat; `puff` is how far they come out again when he takes it off, and what stands above it is hidden. As in people/coats.mjs. */
const pressed = (s: Shape, { at: mid, size }: Skull, rim: Coat["rim"]): Shape[] => {
  const at = s.at.slice(),
    count = at.length / 3,
    puff = new Float32Array(count),
    under = new Uint8Array(count);
  for (let k = 0; k < count; k += 1) {
    if (mainOf(s, k) < bone("head")) continue;
    const x = (at[k * 3] - mid[0]) / size[0],
      y = (at[k * 3 + 1] - mid[1]) / size[1],
      z = (at[k * 3 + 2] - mid[2]) / size[2],
      low = rim(Math.max(-1, Math.min(1, z))),
      out = Math.hypot(x / 1.06, y / 1.19, z / 1.04);
    if (y > low + 0.08) under[k] = 1;
    if (y > low - 0.18 && out > 0.97) {
      const by = 0.97 / out;
      for (let d = 0; d < 3; d += 1) at[k * 3 + d] = mid[d] + (at[k * 3 + d] - mid[d]) * by;
      puff[k] = Math.min(1, (1 / by - 1) / 1.5);
    }
  }
  const hidden = (t: number): boolean => under[s.index[t]] + under[s.index[t + 1]] + under[s.index[t + 2]] === 3,
    over: number[] = [],
    below: number[] = [];
  for (let t = 0; t < s.index.length; t += 3)
    (hidden(t) ? below : over).push(s.index[t], s.index[t + 1], s.index[t + 2]);
  const part = { ...s, at, puff };
  return [
    { ...part, index: over },
    { ...part, index: below, garb: new Float32Array(count).fill(UNDER) },
  ];
};
/** He in a coat, or in the clothes of the 1890s: the pieces of that coat, his own head, neck and hands, and under a winter coat his own trousers and shoes. */
export const wrapped = (
  parts: Parts,
  { shape, old, was, now, rim, legs, boots, gloved, tucks = !old, covered }: Coat,
  more: readonly Shape[] = [],
  hers = false,
): Joined => {
  const { top, trousers } = parts,
    rest = (hers ? frame.hers : frame.his).rest,
    garb = shape.garb ?? new Float32Array(shape.at.length / 3),
    at = shape.at.slice();
  let hem = Infinity;
  for (let k = 0; k < garb.length; k += 1) {
    if (garb[k] === COAT) hem = Math.min(hem, at[k * 3 + 1]);
    if (garb[k] === HAT || garb[k] === POM)
      for (let d = 0; d < 3; d += 1)
        at[k * 3 + d] = now.at[d] + ((at[k * 3 + d] - was.at[d]) * now.size[d]) / was.size[d];
  }
  const cloth = without(
    { ...shape, at },
    (k) =>
      garb[k] === 0 ||
      (garb[k] === GLOVE && !gloved) ||
      garb[k] === SHOE ||
      garb[k] === UNDER ||
      (!old && garb[k] === BOOT) ||
      (covered != null && (garb[k] === HAT || garb[k] === POM || garb[k] === SCARF)) ||
      (covered === "all" &&
        ((!old && (garb[k] === HOOD || garb[k] === FUR)) ||
          (at[k * 3 + 1] > rest[bone("neck_01")][1] &&
            Math.hypot(at[k * 3], at[k * 3 + 2] - rest[bone("neck_01")][2]) < 0.12))),
  );
  const chest = rest[bone("neck_01")][1] - NECK_AT,
    [skin, ...others] = headed(parts, covered),
    collar = rest[bone("neck_01")][1] + TUCKED,
    long = (s: Shape): Shape => (!tucks ? s : without(s, (k) => s.at[k * 3 + 1] < collar && s.at[k * 3 + 2] < 0.02)),
    heads = covered
      ? [...(covered === "all" ? scarfed(parts, [cloth]) : [skin, ...others.slice(0, -1)]), ...more]
      : [skin, ...others.slice(0, -1).map(long), ...more].flatMap((s) => pressed(s, now, rim)),
    throat = without(others[others.length - 1], (k) => others[others.length - 1].at[k * 3 + 1] < chest);
  const arms = without(
      top.arms,
      (k) =>
        CLOTHED.has(mainOf(top.arms, k)) &&
        !HANDS.some(
          (h) =>
            Math.hypot(
              top.arms.at[k * 3] - rest[h][0],
              top.arms.at[k * 3 + 1] - rest[h][1],
              top.arms.at[k * 3 + 2] - rest[h][2],
            ) < WRIST,
        ),
    ),
    hands = {
      ...arms,
      garb: Float32Array.from({ length: arms.at.length / 3 }, (_, k) => (HANDS.includes(mainOf(arms, k)) ? GLOVE : 0)),
    };
  const lines = (["l", "r"] as const).map(
      (s) => ["thigh", "calf"].map((n) => new Vector3(...rest[bone(`${n}_${s}`)])) as [Vector3, Vector3],
    ),
    p = new Vector3();
  const under = (s: Shape | undefined): Shape | undefined => {
    if (!s) return s;
    const thin = s.at.slice();
    for (let k = 0; k < thin.length; k += 3)
      if (HIPS.has(mainOf(s, k / 3))) slimmed(p.fromArray(thin, k), hem, lines[thin[k] < 0 ? 1 : 0]).toArray(thin, k);
    return without({ ...s, at: thin }, (k) => HIPS.has(mainOf(s, k)) && s.at[k * 3 + 1] > hem + 0.05);
  };
  return merged(
    there([
      ...heads,
      throat,
      gloved ? undefined : hands,
      cloth,
      ...(old
        ? []
        : legs
          ? [lower(legs)]
          : [under(trousers.trousers), boots ? without(boots, (k) => boots.garb?.[k] !== BOOT) : under(trousers.legs)]),
    ]),
  );
};
/** What a coat of the library has below the hips, at the place that trousers have on his sheet. */
const lower = (s: Shape): Shape => {
  const garb = s.garb ?? new Float32Array(s.at.length / 3),
    uv = s.uv.slice(),
    {
      trousers: [x, w],
    } = rows.cells,
    own = (k: number): boolean => garb[k] === 0 || garb[k] === SHOE;
  for (let k = 0; k < garb.length; k += 1) if (own(k)) uv[k * 2] = x + uv[k * 2] * 1.5 * w;
  return without(
    { ...s, uv },
    (k) => !(garb[k] === LEG || garb[k] === BOOT || (own(k) && Math.abs(s.at[k * 3]) < 0.4 && s.at[k * 3 + 1] < 1)),
  );
};
