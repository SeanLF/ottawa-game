// @ts-nocheck
import * as THREE from "three";
import { gather, release } from "../batch";
import { roofOf, wallDepth, wallMaterial } from "../buildings";
import { blank, CELL, floats, image, me, mesh, uni } from "../core";
import type { Held } from "../batch";
import type { Grove } from "../green/trees";
import { plants, showPlants } from "../plants";
import type { Post } from "../room";
import { signs } from "../signs";
import { showFronts } from "../design/fronts";
import { forgetRoofs, roofs } from "../design/roofs";
import type { Buildings } from "../shell/buildings";
import { ownerAt } from "../shell/owner";
import { showStreet, street as furnish } from "../street";
import { water } from "../water";
import { groundMaterial } from "./look";

export interface Block {
  i: number; j: number; n: number; own: number[]; group: THREE.Group; grove: Grove; land: THREE.Mesh; held: Held[];
  ground: Float32Array; levels: Float32Array | null; solid: Uint8Array; tops: Uint8Array; edges: Float32Array; posts: (Post & { dream: boolean })[]; tracks?: Float32Array;
  drive: string; things: Float32Array;
  air: { value: THREE.Texture }; haveAir: { value: number }; fine: number; whole: Float32Array; look: string; roof?: unknown; fronts?: { group: THREE.Group | null };
}
export const SHARED: ReadonlySet<string> = new Set(["wall", "roof", "beam", "masonry", "water", "lane", "deck", "line"]);
const LEVELS = [1, 2, 4].map((k) => { const n = CELL / 2 + 1, list = []; for (let y = 0; y < n - 1; y += k) for (let x = 0; x < n - 1; x += k) { const o = y * n + x; list.push(o, o + k, o + n * k, o + k, o + n * k + k, o + n * k); } return new THREE.BufferAttribute(new Uint16Array(list), 1); });
export const aerial = (tile, size) => {
  tile.fine = size;
  image(`/air/${tile.i}/${tile.j}`, true, size === 1024 ? 0 : size).then((t) => { const old = tile.air.value; if (tile.gone || tile.fine > size) { t.dispose(); t.image.close?.(); return; } tile.air.value = t; tile.haveAir.value = 1; if (old !== blank) old.dispose(); }, () => {});
};
const BULK = { 0: 0.22, 1: 0.55, 2: 0.4, 3: 0.35, 6: 1.6, 7: 0, 11: 0.55 };
export const raise = async (i: number, j: number, { scene, marks, kinds, height, books }: { scene: THREE.Scene; marks: { own: { has: (id: number) => boolean } }; kinds: Record<string, number>; height: (x: number, y: number) => number | null; books: Buildings }, was?: Block): Promise<Block> => {
  const d = await (await fetch(`/tile/${i}/${j}`)).json();
  const tile = { i, j, air: { value: blank }, haveAir: { value: 0 }, group: new THREE.Group(), own: d.own, n: d.n, drive: d.drive, things: floats(d.things ?? ""), ground: floats(d.ground), levels: d.levels ? floats(d.levels) : null, signs: d.signs, sign: null, solid: Uint8Array.from(atob(d.solid), (c) => c.charCodeAt(0)), tops: Uint8Array.from(atob(d.tops), (c) => c.charCodeAt(0)), get edges() { return (me.dream && tile.roof?.edges) || W; } };
  const look = books.look(d.own), skip = (own) => marks.own.has(own) || books.hidden(own), gone = new Set(d.own.flatMap((own, b) => (books.hidden(own) ? [b] : []))), keep = (rows, by, whose) => (gone.size ? rows.filter((_, k) => !gone.has(rows[Math.floor(k / by) * by + whose])) : rows);
  const born = was ? -99 : uni.uT.value + 0.05, W = floats(d.walls), F = floats(d.feet), R = floats(d.roofs), T = floats(d.trees), G = tile.ground, n = d.n, x0 = i * CELL, y0 = j * CELL;
  const mids = d.own.map(() => [0, 0, 0]);
  for (let k = 0; k < W.length; k += 8) { const o = mids[W[k + 7]]; o[0] += W[k]; o[1] += W[k + 1]; o[2] += 1; }
  const seed = (b) => Math.abs(d.own[b] * 0.61803) % 1 * 97;
  const tops = d.own.map(() => 0);
  for (let k = 0; k < W.length; k += 8) tops[W[k + 7]] = Math.max(tops[W[k + 7]], W[k + 5]);
  Object.assign(tile, { whole: W, look, edges: keep(W, 8, 7) });
  if (gone.size) tile.signs = d.signs.filter(([ax, ay, bx, by]) => ownerAt([{ own: d.own, edges: tile.edges }], (ax + bx) / 2, (ay + by) / 2) !== null);
  const kindOf = (b) => { const set = books.style(d.own[b]); if (set !== null) return set; const c = kinds[d.own[b]] ?? 0, h = tops[b]; return c === 1 && h < 16 ? 1 : c === 5 && h < 45 ? 5 : h > 27 ? (c !== 6 && Math.abs(d.own[b]) % 5 < 2 ? 2 : 3) : h < 13 && c !== 6 ? 4 : 0; };
  const at = [], how = [], who = [], mid = [], foot = [], normal = [], index = [];
  for (let k = 0; k < W.length; k += 8) {
    if (skip(d.own[W[k + 7]])) continue;
    const [ax, ay, bx, by, z0, z1, base, b] = W.subarray(k, k + 8), long = Math.hypot(bx - ax, by - ay), o = at.length / 3, mm = mids[b], deep = Math.min(-3, F[k / 4] - 2);
    for (const [x, y, z, s] of [[ax, ay, z0 || deep, 0], [bx, by, z0 || deep, long], [bx, by, z1, long], [ax, ay, z1, 0]]) {
      at.push(x, base, -y);
      how.push(s, long, z1, z);
      who.push(seed(b), kindOf(b) / 10, born, books.paint(d.own[b]));
      mid.push(mm[0] / mm[2], mm[1] / mm[2]);
      foot.push(z0 ? -99 : F[k / 4], F[k / 4 + 1]);
      normal.push((by - ay) / long, 0, (bx - ax) / long);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  if (index.length) tile.group.add(tile.walls = mesh(at, index, { how: [how, 4], who: [who, 4], mid: [mid, 2], foot: [foot, 2], normal: [normal, 3] }, wallMaterial, wallDepth, true));
  const ra = [], rh = [], rw = [], rm = [], rn = [];
  for (let k = 0; k < R.length; k += 9) for (let q = 0; q < 3; q += 1) {
    const b = R[k + 8];
    if (skip(d.own[b])) continue;
    ra.push(R[k + q * 2], R[k + 7], -R[k + q * 2 + 1]);
    rh.push(0, 1, R[k + 6], R[k + 6]);
    rw.push(seed(b), 0, born, b);
    rm.push(mids[b][0] / mids[b][2], mids[b][1] / mids[b][2]);
    rn.push(0, 1, 0);
  }
  if (ra.length) tile.group.add(tile.roofs = mesh(ra, null, { how: [rh, 4], who: [rw, 4], mid: [rm, 2], normal: [rn, 3] }, roofOf(tile), wallDepth, true));
  const ga = [], gi = [];
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) ga.push(x0 + x * 2, G[y * n + x], -(y0 + y * 2));
  for (let y = 0; y < n - 1; y += 1) for (let x = 0; x < n - 1; x += 1) { const o = y * n + x; gi.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
  const [maskMap, driveMap] = await Promise.all([image(d.mask, false, 0, false), image(d.drive, false, 0, false)]);
  tile.when = performance.now();
  tile.land = mesh(ga, gi, {}, groundMaterial(tile, maskMap, driveMap), null, false);
  tile.land.renderOrder = 2;
  tile.land.geometry.setIndex(LEVELS[0]);
  tile.group.add(tile.land);
  plants(tile, T, floats(d.bush ?? ""), born, G[0], maskMap.image, floats(d.sort ?? ""), d.shrubs, d.scatter);
  tile.posts = [];
  for (let k = 0; k < T.length; k += 6) tile.posts.push({ x: T[k], y: T[k + 1], r: Math.min(0.45, 0.1 + T[k + 3] * 0.02), dream: T[k + 5] > 0.5 });
  { const F2 = floats(d.things ?? ""); for (let k = 0; k < F2.length; k += 7) { const r = BULK[F2[k + 3]]; if (r) tile.posts.push({ x: F2[k], y: F2[k + 1], r, dream: false }); } }
  tile.tracks = floats(d.paths ?? "");
  furnish(tile, floats(d.things ?? ""), tile.tracks, (x, y) => {
    const u = THREE.MathUtils.clamp((x - x0) / 2, 0, n - 1.001), v = THREE.MathUtils.clamp((y - y0) / 2, 0, n - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, o = b * n + a;
    return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + n] * (1 - p) + G[o + n + 1] * p) * q;
  });
  tile.fronts = { group: null, walls: () => {
    const list = [];
    for (let k = 0; k < W.length; k += 8) {
      const [ax, ay, bx, by, from, to, base, b] = W.subarray(k, k + 8);
      if (skip(d.own[b])) continue;
      list.push({ at: k / 8, ax, ay, bx, by, from, to, base, ground: height((ax + bx) / 2, (ay + by) / 2) ?? base, seed: seed(b) });
    }
    return list;
  } };
  water(tile.group, d);
  tile.held = gather(scene, tile.group, SHARED);
  scene.add(tile.group);
  tile.maps = [maskMap, driveMap];
  if (was && !was.gone && was.haveAir.value) { tile.fine = 512; tile.air.value = was.air.value; tile.haveAir.value = 1; was.air.value = blank; } else aerial(tile, 512);
  roofs(scene, tile, { walls: W, roofs: R, links: floats(d.links ?? "") }, seed, skip);
  return tile;
};
export const raze = (tile, scene) => {
  scene.remove(tile.group);
  for (const h of tile.held) { release(h); h.from.geometry.dispose(); }
  if (tile.sign) { tile.group.remove(tile.sign); tile.sign.userData.done(); tile.sign = null; }
  tile.group.traverse((o) => { if (o.geometry && !o.isInstancedMesh && !tile.trees.includes(o)) o.geometry.dispose(); });
  tile.gone = true;
  forgetRoofs(tile);
  for (const m of [tile.land, tile.roofs]) if (m) { m.material.dispose(); }
  for (const t of tile.maps) t.dispose();
  tile.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  if (tile.air.value !== blank) tile.air.value.dispose();
};
export const tend = (tile, far, me, { solid, covers, budget }) => {
  if (far < 170 && tile.fine < 1024) aerial(tile, 1024);
  const fine = LEVELS[far < 230 ? 0 : far < 460 ? 1 : 2];
  if (tile.land.geometry.index !== fine) tile.land.geometry.setIndex(fine);
  showPlants(tile, far);
  showStreet(tile, me.x, me.y);
  signs(tile, me.x, me.y, covers);
  showFronts(tile, me.x, me.y, solid, budget);
};
