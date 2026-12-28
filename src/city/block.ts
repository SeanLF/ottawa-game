import { cityOf } from "../cities/city";
import { layGrid, laidAt } from "./laid";
import { world } from "../core/world";
import { corrected, huts } from "./shops.ts";
import * as THREE from "three";
import { gather, release } from "../draw/batch";
import { type Beside, roofOf, wallDepth, wallMaterial } from "../buildings/buildings";
import { blank, CELL, floats, HALF, me, mesh, opaque, stands, uni } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { overhead, spanned, unbuilt } from "../bridge/decks";
import { type Taken, taken, without } from "../rinks/clear";
import { trodden } from "./trodden";
import type { Held } from "../draw/batch";
import type { Tile } from "../contracts/answers";
import type { Grove } from "../green/trees";
import { unpack } from "../road/marks";
import { paint } from "../draw/paint";
import { skirtOf } from "../green/kinds";
import { plants, showPlants } from "../green/plants";
import type { Post } from "../core/room";
import { fitted, packed } from "../design/shops";
import { premisesOf } from "../inside/premises";
import { type Fronts, type Sign, signs } from "../buildings/signs";
import { dropFronts, type Fronted, showFronts } from "../design/fronts";
import type { Roof } from "../design/roofplan";
import { outlines } from "../houses/outline";
import { type Lot, lotsOf, standing, wallKind } from "../houses/lot";
import { openingOf, openingsOn, type WallOpening } from "../core/openings.ts";
import { shopAt, used } from "../houses/uses";
import { bends } from "../old/relief";
import { rowOf, stationOf, titleOf } from "../stations/stations.ts";
import { stood } from "../old/stock";
import { oneCopy } from "../draw/onecopy";
import { photo } from "../packed/photo";
import { past } from "../core/past";
import { blobOf } from "../draw/pixels";
import { forgetRoofs, roofs } from "../design/roofs";
import type { Buildings } from "../shell/buildings";
import { ownerAt } from "../shell/owner";
import { boardsOf } from "../shops/doors";
import { street as lanes } from "../road/street";
import { airy, columns, hollow, pierced } from "../through";
import { stairAt } from "../stairs";
import { beneath, lowAt, opening, rampAt } from "../under";
import { isEmpty, recall } from "./emptied";
import { lips } from "../under/brink";
import { flight } from "../draw/reach";
import { cut, upright } from "../under/dig";
import { facet } from "../bridge/drape";
import { pool, type WaterKind, type Wet } from "../player/wet.ts";
import { pondAt, skateway } from "../water/skateway";
import { water } from "../water/water";
import { ASHLAR } from "../water/kinds";
import { built } from "../water/stone";
import { BOTH, face, heap } from "../water/sweep";
import { pieces, SIDES } from "./cut";
import { groundMaterial } from "./look";
import { shelter } from "./shelter";
import { drops } from "./slope";
import { pavingOf } from "../stone/stone";
import { drives } from "../road/roads";
import { type Lane, mains, sideOf } from "./shoulder";
import { way } from "../core/ways.ts";
import limits from "../visit/limits.json";

export interface Block {
  i: number;
  j: number;
  n: number;
  grain: number;
  kerb: number;
  own: number[];
  group: THREE.Group;
  grove: Grove;
  land: THREE.Mesh;
  held: Held[];
  unlaid?: Float32Array;
  ground: Float32Array;
  levels: Float32Array | null;
  solid: Uint8Array;
  tops: Uint8Array;
  edges: Float32Array;
  posts: (Post & { dream: boolean; live?: () => boolean })[];
  tracks?: Float32Array;
  wet?: Wet;
  waterKind?: (x: number, y: number) => WaterKind | null;
  things: Float32Array;
  feet: Float32Array;
  air: { value: THREE.Texture };
  haveAir: { value: number };
  fine: number;
  whole: Float32Array;
  look: string;
  roof?: Roof | null;
  fronts: NonNullable<Fronted["fronts"]>;
  openings: WallOpening[];
  lots: Lot[];
  modern: readonly boolean[];
  signs: Sign[];
  silent: Sign[];
  titles: Sign[];
  sign: THREE.Mesh | null;
  low: THREE.Mesh | null;
  cap: THREE.Mesh | null;
  maps: THREE.Texture[];
  pictures: { mask: Blob; drive: Blob; pave: Blob | null };
  gone?: boolean;
  dug?: THREE.BufferAttribute | null;
  plain?: boolean;
  older: Older | null;
}
export type Older = Block & {
  felled: (x: number, y: number) => boolean;
  fenced: (x: number, y: number, room: number) => Post[];
};
export const SHARED: ReadonlySet<string> = new Set([
  "wall",
  "roof",
  "beam",
  "masonry",
  "water",
  "shore",
  "lane",
  "deck",
  "line",
  "mark",
]);
const LEVELS = [1, 2, 4].map((k) => {
  const n = CELL / 2 + 1,
    list: number[] = [];
  for (let y = 0; y < n - 1; y += k)
    for (let x = 0; x < n - 1; x += k) {
      const o = y * n + x;
      list.push(o, o + k, o + n * k, o + k, o + n * k + k, o + n * k);
    }
  return new THREE.BufferAttribute(new Uint16Array(list), 1);
});
const TRIES = 3,
  PAUSE = 800,
  FAINT = 0.05,
  STEP = 0.1,
  SHARP = 170,
  UNDER = 0.3;
const tried = async <T>(job: () => Promise<T>, left = TRIES): Promise<T> => {
  try {
    return await job();
  } catch (e) {
    if (left <= 1) throw e;
    await new Promise((done) => {
      setTimeout(done, PAUSE);
    });
    return tried(job, left - 1);
  }
};
export const aerial = (tile: Pick<Block, "i" | "j" | "air" | "haveAir" | "fine" | "gone" | "plain">, size: number) => {
  tile.fine = size;
  tried(() => photo(way(`/air/${tile.i}/${tile.j}`), size === 1024 ? 0 : size)).then(
    (t) => {
      const old = tile.air.value;
      if (tile.gone || (tile.fine > size && tile.haveAir.value)) {
        t.dispose();
        return;
      }
      tile.air.value = t;
      tile.haveAir.value ||= tile.plain ? FAINT : 1;
      if (old !== blank) old.dispose();
    },
    (e) => {
      console.warn("no air photo", tile.i, tile.j, size, String(e));
    },
  );
};
const FINE = 255 / 32,
  COARSE = 255 / 16;
const DREAMT = 4;
const LATER = 8;
interface Ways {
  scene: THREE.Scene;
  read: (lot: Lot) => boolean;
  marks: {
    own: ReadonlySet<number>;
    today: ReadonlySet<number>;
    bare: ReadonlySet<number>;
    thin: (trees: Float32Array, sort: Float32Array) => [Float32Array, Float32Array];
  };
  kinds: Record<string, number>;
  books: Buildings;
  at: (i: number, j: number) => Pick<Block, "air" | "haveAir"> | undefined;
}
let mainWays: Lane[] | null = null;
const mainRoads = async (): Promise<Lane[]> => {
  const all = mainWays ?? mains((await drives()).ways);
  mainWays = all;
  return all;
};
const bytes = (code: string) => Uint8Array.fromBase64(code);
export const maskOf = async ({ pictures }: Pick<Block, "pictures">, which: "mask" | "drive"): Promise<Blob> =>
  pictures[which];
type Whose = (own: number) => boolean;
type Kept = (rows: Float32Array, by: number, whose: number) => Float32Array;
const skipIn =
  (own: ReadonlySet<number>, books: Buildings): Whose =>
  (id) =>
    own.has(id) || books.hidden(id) || isEmpty(id);
const keepIn =
  (gone: ReadonlySet<number>): Kept =>
  (rows, by, whose) =>
    gone.size ? rows.filter((_, k) => !gone.has(rows[Math.floor(k / by) * by + whose])) : rows;
const seedIn =
  (mine: readonly number[]) =>
  (b: number): number =>
    (Math.abs(mine[b] * 0.61803) % 1) * 97;
const wetIn =
  (pond: Wet): Wet =>
  (x, y) =>
    pond(x, y) ?? pondAt(x, y);
const seesBeside = (round: Beside, i: number, j: number, at: Ways["at"]) => (): void => {
  for (let k = 1; k < SIDES.length; k += 1) {
    const t = at(i + SIDES[k][0], j + SIDES[k][1]);
    round.photos.value[k - 1] = t?.air.value ?? blank;
    round.have.value[k - 1] = t?.haveAir.value ?? 0;
  }
};
const wallsIn =
  (
    W: Float32Array,
    F: Float32Array,
    mine: readonly number[],
    { seed, skip, openings }: { seed: (b: number) => number; skip: Whose; openings: readonly WallOpening[] },
  ): Block["fronts"]["walls"] =>
  () => {
    const list: ReturnType<Block["fronts"]["walls"]> = [];
    for (let k = 0; k < W.length; k += 8) {
      const [ax, ay, bx, by, from, to, base, b] = W.subarray(k, k + 8);
      if (skip(mine[b])) continue;
      list.push({
        at: k / 8,
        ax,
        ay,
        bx,
        by,
        from,
        to,
        base,
        ground: from ? base : base + F[k / 4],
        seed: seed(b),
        openings: openingsOn([ax, ay, bx, by], openings),
      });
    }
    return list;
  };
const edged = (tile: Block, today: Float32Array, keep: Kept): void => {
  let dreamt: Float32Array | null = null;
  Object.defineProperty(tile, "edges", {
    enumerable: true,
    get: () =>
      tile.older ? tile.older.edges : me.dream && tile.roof ? (dreamt ??= keep(tile.roof.edges, 8, 7)) : today,
  });
};
const spent: Record<string, number> = { blocks: 0 };
const laps = () => {
  let at = performance.now();
  spent.blocks += 1;
  return (step: string): void => {
    const now = performance.now();
    spent[step] = Math.round((spent[step] ?? 0) + now - at);
    at = now;
    document.body.dataset.raised = JSON.stringify(spent);
  };
};
export const raise = async (
  i: number,
  j: number,
  { scene, marks, kinds, books, read, at: beside }: Ways,
  was?: Block,
): Promise<Block> => {
  const lap = laps();
  const [d] = await Promise.all([
      fetch(way(`/tile/${i}/${j}`)).then((r): Promise<Tile> => r.json()),
      skateway.catch(() => null),
    ]),
    mine = d.own;
  lap("fetch");
  const group = new THREE.Group(),
    plot = {
      i,
      j,
      grain: d.grain ?? 0,
      kerb: d.pave ? FINE : COARSE,
      air: { value: blank as THREE.Texture },
      haveAir: { value: 0 },
    },
    things = floats(d.things ?? ""),
    tracks = floats(d.paths ?? "");
  const look = books.look(mine),
    skip = skipIn(marks.own, books),
    gone = new Set(mine.flatMap((own, b) => (books.hidden(own) || isEmpty(own) ? [b] : []))),
    keep = keepIn(gone);
  const born = was ? -99 : uni.uT.value + 0.05,
    {
      walls: W,
      feet: F,
      low: least,
    } = hollow({ walls: floats(d.walls), feet: floats(d.feet), low: d.low ? floats(d.low) : null }, mine),
    R = floats(d.roofs),
    [T0, S0] = marks.thin(floats(d.trees), floats(d.sort ?? "")),
    n = d.n,
    x0 = i * CELL,
    y0 = j * CELL,
    G0 = floats(d.ground),
    G = layGrid(G0, n, x0, y0, world.get().style),
    played = taken(x0, y0, CELL),
    bridged = spanned(x0, y0, CELL),
    rink: Taken = (x, y) =>
      !!laidAt(x, y, world.get().style) ||
      bridged(x, y) ||
      trodden(x, y) ||
      pondAt(x, y) !== null ||
      (played?.(x, y) ?? false),
    T = without(T0, 6, rink),
    S = without(S0, 1, rink, T0, 6);
  recall(mine, W);
  const mids = mine.map(() => [0, 0, 0]);
  for (let k = 0; k < W.length; k += 8) {
    const o = mids[W[k + 7]];
    o[0] += W[k];
    o[1] += W[k + 1];
    o[2] += 1;
  }
  const seed = seedIn(mine);
  const tops = mine.map(() => 0);
  for (let k = 0; k < W.length; k += 8) tops[W[k + 7]] = Math.max(tops[W[k + 7]], W[k + 5]);
  const known = lotsOf(mine, W, kinds).map((plain) => {
      const lot: Lot = { ...plain, used: used(plain.own) },
        station = stationOf(lot.own);
      return station ? { ...lot, row: rowOf(station) } : lot;
    }),
    nameless = (own: number): boolean => marks.bare.has(own) || stationOf(own) !== null,
    told = known.map((lot) => !skip(lot.own) && !pierced(lot.own) && read(lot)),
    late = known.map((lot, b) => told[b] || marks.today.has(lot.own)),
    modern = known.map(({ own }) => !books.hidden(own) && !stood(own));
  const today = keep(W, 8, 7),
    given = corrected(d.signs),
    { signed, silent } =
      gone.size || mine.some(nameless)
        ? boardsOf(given, (x, y) => ownerAt([{ own: mine, edges: today }], x, y), {
            gone: gone.size > 0,
            nameless,
            bare: marks.bare,
          })
        : { signed: given, silent: [] },
    titles = known.flatMap((lot, b): Sign[] => {
      const station = told[b] ? stationOf(lot.own) : null,
        k = station ? W.findIndex((v, q) => q % 8 === 7 && v === b) : -1;
      return station && k >= 0 ? [titleOf(station, W[k - 1])] : [];
    });
  const openings: WallOpening[] = (() => {
      const houses = mine
          .map((own, k) => ({
            own,
            sides: outlines(W, F, k)
              .filter((r) => r.from === 0)
              .flatMap((r) => r.sides),
          }))
          .filter((h) => h.sides.length),
        on = standing(W),
        index = new Map(mine.map((own, k) => [own, k])),
        it = premisesOf({
          fronts: signed,
          houses,
          ground: (x, y) => facet(G, n, x - x0, y - y0),
          shut: (x, y, but) => on(x, y, index.get(but) ?? -1),
        });
      let r = it.next();
      while (!r.done) r = it.next();
      return r.value.map((p) => ({ line: p.line, ...openingOf(p) }));
    })(),
    drawn = (b: number) => books.style(mine[b]) ?? airy(mine[b]),
    kindOf = (b: number) => {
      const set = drawn(b);
      if (set !== null) return set;
      const c = kinds[mine[b]] ?? 0,
        h = tops[b];
      return c > 6
        ? c
        : c === 1 && h < 16
          ? 1
          : c === 5 && h < 45
            ? 5
            : h > 27
              ? c !== 6 && Math.abs(mine[b]) % 5 < 2
                ? 2
                : 3
              : h < 13 && c !== 6
                ? 4
                : 0;
    };
  const at: number[] = [],
    how: number[] = [],
    who: number[] = [],
    mid: number[] = [],
    foot: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  const ground = Array.from({ length: W.length / 8 }, (_, k) => k * 8).filter(
      (k) => !W[k + 4] && !skip(mine[W[k + 7]]),
    ),
    rooms = fitted(
      ground.map((k) => ({ line: W.subarray(k, k + 4), seed: Math.fround(seed(W[k + 7])) })),
      signed,
    ),
    fronts = new Map(ground.map((k, n) => [k, rooms[n]]));
  const sold = new Map(
      ground.map((k) => {
        const b = W[k + 7],
          line = W.subarray(k, k + 4);
        return [
          k,
          (fronts.get(k) ?? []).map((r) => r.signed || (known[b].kind === 6 && shopAt(mine[b], line, r.from, r.to))),
        ];
      }),
    ),
    visited = new Set(ground.filter((k) => sold.get(k)?.includes(true)).map((k) => W[k + 7]));
  const faceOf = (b: number, here: boolean): number =>
    drawn(b) === null ? wallKind(kindOf(b), known[b], here, visited.has(b)) : kindOf(b);
  for (let k = 0; k < W.length; k += 8) {
    if (skip(mine[W[k + 7]])) continue;
    const [ax, ay, bx, by, z0, z1, base, b] = W.subarray(k, k + 8),
      long = Math.hypot(bx - ax, by - ay),
      mm = mids[b],
      deep = Math.min(-3, F[k / 4] - 2, (least?.[k / 8] ?? 0) - 0.5);
    const ops = z0 ? [] : openingsOn([ax, ay, bx, by], openings);
    for (const [n, { from, to, room, plan }] of (
      fronts.get(k) ?? [{ from: 0, to: long, room: 0, plan: 0 }]
    ).entries()) {
      const face = faceOf(b, sold.get(k)?.[n] ?? false),
        near = ops.filter((o) => o.to > from && o.from < to),
        cuts = [...new Set([from, to, ...near.flatMap((o) => [Math.max(from, o.from), Math.min(to, o.to)])])].sort(
          (p, q) => p - q,
        );
      for (let j = 0; j < cuts.length - 1; j += 1) {
        const s0 = cuts[j],
          s1 = cuts[j + 1];
        if (s1 - s0 < 1e-4) continue;
        const middle = (s0 + s1) / 2,
          op = near.find((o) => o.from < middle && o.to > middle),
          bottom = z0 || deep,
          low = op ? Math.max(bottom, op.top - base) : bottom;
        if (z1 - low < 1e-4) continue;
        const o = at.length / 3;
        for (const [s, z] of [
          [s0, low],
          [s1, low],
          [s1, z1],
          [s0, z1],
        ]) {
          at.push(ax + ((bx - ax) * s) / long, base, -(ay + ((by - ay) * s) / long));
          how.push(s, long, z1, z);
          who.push(seed(b), face / 10 + (late[b] ? DREAMT : 0) + (modern[b] ? LATER : 0), born, books.paint(mine[b]));
          mid.push(mm[0] / mm[2], mm[1] / mm[2]);
          foot.push(z0 ? -99 : F[k / 4], packed(F[k / 4 + 1], room, plan));
          normal.push((by - ay) / long, 0, (bx - ax) / long);
        }
        index.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
  }
  if (index.length)
    group.add(
      mesh(
        at,
        index,
        { how: [how, 4], who: [who, 4], mid: [mid, 2], foot: [foot, 2], normal: [normal, 3] },
        wallMaterial,
        wallDepth,
        true,
      ),
    );
  const ra: number[] = [],
    rh: number[] = [],
    rw: number[] = [],
    rm: number[] = [],
    rn: number[] = [];
  for (let k = 0; k < R.length; k += 9) {
    const b = R[k + 8];
    if (skip(mine[b])) continue;
    for (const { side, tris } of pieces(
      [
        [R[k], R[k + 1]],
        [R[k + 2], R[k + 3]],
        [R[k + 4], R[k + 5]],
      ],
      i,
      j,
      CELL,
    ))
      for (const [x, y] of tris.flat()) {
        ra.push(x, R[k + 7], -y);
        rh.push(side, 1, R[k + 6], R[k + 6]);
        rw.push(seed(b), (late[b] ? DREAMT : 0) + (modern[b] ? LATER : 0), born, b);
        rm.push(mids[b][0] / mids[b][2], mids[b][1] / mids[b][2]);
        rn.push(0, 1, 0);
      }
  }
  const round: Beside = {
    photos: { value: SIDES.slice(1).map(() => blank) },
    have: { value: SIDES.slice(1).map(() => 0) },
  };
  const cap = ra.length
    ? mesh(
        ra,
        null,
        { how: [rh, 4], who: [rw, 4], mid: [rm, 2], normal: [rn, 3] },
        roofOf(plot, round),
        wallDepth,
        true,
      )
    : null;
  if (cap) cap.onBeforeRender = seesBeside(round, i, j, beside);
  if (cap) group.add(cap);
  const ga: number[] = [],
    gi: number[] = [],
    tall = drops(G, n),
    shade = shelter(G, n, x0, y0, overhead(x0, y0, CELL));
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) ga.push(x0 + x * 2, G[y * n + x], -(y0 + y * 2));
  for (let y = 0; y < n - 1; y += 1)
    for (let x = 0; x < n - 1; x += 1) {
      const o = y * n + x;
      gi.push(o, o + 1, o + n, o + 1, o + n + 1, o + n);
    }
  lap("walls");
  const [maskFile, driveFile, paveFile] = await Promise.all([
      blobOf(d.mask),
      blobOf(d.drive),
      d.pave ? blobOf(d.pave) : null,
    ]),
    pictures = { mask: maskFile, drive: driveFile, pave: paveFile };
  const [maskMap, driveMap, paveMap] = await Promise.all([
      opaque(maskFile, false, { flip: false }),
      opaque(driveFile, false, { flip: false }),
      paveFile && opaque(paveFile, false, { flip: false, red: true }),
    ]),
    edge = { ...maskMap.image },
    stone = paveMap && { pave: paveMap.image.data, drive: driveMap.image.data, kerb: plot.kerb },
    laid = pavingOf(x0, y0, n, 2),
    hard = sideOf(await mainRoads().catch(() => []), x0, y0, n, 2),
    curb = Array.from(hard);
  lap("pictures");
  const hole = opening(i, j),
    fall = Array.from(tall),
    dark = Array.from(shade),
    whole = LEVELS[0],
    own = hole ? new THREE.BufferAttribute(new Uint16Array(cut(whole.array, n * n, hole)), 1) : null;
  const sides = Array.from(laid.side.side[0]),
    lanes4 = laid.side.side[1],
    zone = Array.from({ length: hole ? lanes4 : 0 }, (_, c) =>
      Float32Array.from({ length: n * n }, (_, k) => sides[k * lanes4 + c]),
    );
  for (let k = 0; hole && k < hole.left.length; k += 2) {
    const x = hole.left[k],
      y = hole.left[k + 1];
    ga.push(x0 + x, facet(G, n, x, y), -(y0 + y));
    fall.push(facet(tall, n, x, y));
    dark.push(facet(shade, n, x, y));
    curb.push(facet(hard, n, x, y));
    sides.push(...zone.map((z) => facet(z, n, x, y)));
  }
  const land = mesh(
    ga,
    gi,
    { drop: [fall, 1], shade: [dark, 1], side: [sides, lanes4], beside: [curb, 1] },
    groundMaterial(plot, maskMap, driveMap, paveMap, laid.uniforms),
    null,
    false,
  );
  if (hole) upright(land.geometry.getAttribute("normal"), n, hole.left);
  const sidesOf = hole
    ? lips(
        hole.left,
        x0,
        y0,
        (x, y) => facet(G, n, x - x0, y - y0),
        (x, y) => stairAt(x, y) ?? rampAt(x, y),
        lowAt,
      )
    : [];
  if (sidesOf.length) {
    const h = heap();
    for (const { a, b, top, foot } of sidesOf) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        deep = [foot[0] - UNDER, foot[1] - UNDER];
      face(
        h,
        [
          [...a, deep[0]],
          [...b, deep[1]],
          [...b, top[1]],
          [...a, top[0]],
        ],
        [
          [0, deep[0]],
          [long, deep[1]],
          [long, top[1]],
          [0, top[0]],
        ],
        ASHLAR,
        deep[0],
        BOTH,
      );
    }
    group.add(built(h));
  }
  const plaza: number[] = [];
  for (let k = 0; k < gi.length; k += 3)
    if (gi.slice(k, k + 3).every((v) => laidAt(ga[v * 3], -ga[v * 3 + 2], world.get().style)?.paved))
      plaza.push(...gi.slice(k, k + 3));
  if (plaza.length) {
    const paving = mesh(
      ga.map((v, k) => (k % 3 === 1 ? v + 0.015 : v)),
      plaza,
      {},
      new THREE.MeshStandardMaterial({ name: "paving flags", color: 0xb8b6ae, roughness: 0.95 }),
      null,
      false,
    );
    paving.onBeforeRender = () => paving.geometry.setDrawRange(0, cityOf(world.get().style).plazas ? Infinity : 0);
    group.add(paving);
  }
  land.renderOrder = 2;
  land.geometry.setIndex(null);
  const unlaid = G !== G0 ? G0 : undefined;
  if (!bends({ i, j, unlaid })) oneCopy(land.geometry);
  land.geometry.setIndex(own ?? whole);
  group.add(land);
  lap("ground");
  const { grove, low } = plants(
    { i, j, n, ground: G, group, shade, tall },
    T,
    floats(d.bush ?? ""),
    flight.far ? -99 : born,
    G[0],
    edge,
    S,
    stone,
    d.shrubs,
    d.scatter,
    ground
      .filter((k) => !late[W[k + 7]] && [1, 5].includes(kindOf(W[k + 7])))
      .map((k) => ({ line: W.subarray(k, k + 4), top: W[k + 5], civic: kindOf(W[k + 7]) === 5 })),
    rink,
  );
  lap("plants");
  const posts: Block["posts"] = [],
    pond = pool(floats(d.pond ?? ""), floats(d.pondIndex ?? ""));
  for (let k = 0; k < T.length; k += 6)
    posts.push({
      x: T[k],
      y: T[k + 1],
      z: T[k + 2],
      r: Math.min(0.45, 0.1 + T[k + 3] * 0.02),
      dream: T[k + 5] > 0.5,
      skirt: skirtOf(grove.type[k / 6], T[k + 3], T[k + 4]),
    });
  posts.push(...columns(x0, y0, CELL));
  const tile: Block = {
    ...plot,
    n,
    own: mine,
    group,
    grove,
    low,
    land,
    dug: own,
    cap,
    held: [],
    posts,
    tracks,
    wet: wetIn(pond),
    waterKind: pond.kind,
    things,
    unlaid,
    ground: G,
    levels: d.levels ? floats(d.levels) : null,
    solid: bytes(d.solid),
    tops: bytes(d.tops),
    feet: F,
    older: null,
    edges: today,
    lots: known.filter((_, b) => told[b]),
    modern,
    signs: signed,
    silent: [...silent, ...huts(d.signs)],
    titles,
    sign: null,
    maps: paveMap ? [maskMap, driveMap, paveMap] : [maskMap, driveMap],
    pictures,
    fine: 0,
    whole: W,
    look,
    fronts: { group: null, walls: wallsIn(W, F, mine, { seed, skip, openings }) },
    openings,
  };
  edged(tile, today, keep);
  lanes(tile, tracks, { ground: G, n, x0, y0, under: beneath, later: unbuilt });
  const lines = paint(unpack(d.marks ?? ""), x0, y0, (x, y) => facet(G, n, x - x0, y - y0));
  if (lines) group.add(lines);
  water(group, d);
  lap("streets");
  tile.held = gather(scene, group, SHARED);
  scene.add(stands(group, true));
  if (was && !was.gone && was.haveAir.value) {
    tile.air.value = was.air.value;
    tile.haveAir.value = 1;
    tile.fine = was.fine;
    was.air.value = blank;
  }
  lap("batches");
  void roofs(scene, tile, { walls: W, roofs: R, links: floats(d.links ?? "") }, seed, skip);
  lap("roofs");
  return tile;
};
export const raze = (tile: Block, scene: THREE.Scene) => {
  scene.remove(tile.group);
  for (const h of tile.held) release(h);
  if (tile.sign) {
    tile.group.remove(tile.sign);
    tile.sign.userData.done();
    tile.sign = null;
  }
  tile.group.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o !== tile.low) o.geometry.dispose();
  });
  tile.gone = true;
  forgetRoofs(tile);
  dropFronts(tile);
  for (const m of [tile.land, tile.cap]) for (const skin of [m?.material ?? []].flat()) skin.dispose();
  for (const t of tile.maps) t.dispose();
  tile.group.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
  if (tile.air.value !== blank) tile.air.value.dispose();
};
type At = (x: number, y: number) => boolean;
export const tend = (
  tile: Block,
  far: number,
  me: { x: number; y: number; lift: number },
  {
    solid,
    covers,
    fronts,
    budget,
    airAhead,
  }: { solid: At; covers: At; fronts: Fronts; budget: { left: number }; airAhead: boolean },
) => {
  const best = spare ? tablet.airMax : 1024;
  if (far < SHARP && tile.fine < best) aerial(tile, best);
  else if (!tile.fine && (far < limits.airNear || airAhead)) aerial(tile, Math.min(512, best));
  if (tile.haveAir.value) tile.haveAir.value = Math.min(1, tile.haveAir.value + STEP);
  const old = past(tile.i * CELL + HALF, tile.j * CELL + HALF);
  const fine = far < 230 ? (!old && tile.dug) || LEVELS[0] : LEVELS[far < 460 ? 1 : 2];
  if (tile.land.geometry.index !== fine) tile.land.geometry.setIndex(fine);
  showPlants(tile, far);
  signs(tile, me.x, me.y, covers, fronts, !old);
  showFronts(tile, me.x, me.y, solid, budget);
};
