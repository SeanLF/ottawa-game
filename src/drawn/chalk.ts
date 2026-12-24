import * as THREE from "three";
import type { Block } from "../city/block";
import { CELL, image, me, patch, uni } from "../core";
import { skies } from "../skies";
import { world } from "../world";
import { children } from "./children";
import { crewOf, type Hand } from "./crew.ts";
import { boxOf, type Drawing, type Group, groupsIn, type Mark, NEAR, spaced, type Spot } from "./places.ts";
import spots from "./spots.json";
import { begin, weathered } from "./weather.ts";

interface Land { height: (x: number, y: number) => number | null; solid: (x: number, y: number) => boolean; track: (x: number, y: number, room: number) => boolean; posts: (x: number, y: number, room: number) => Iterable<{ x: number; y: number; r: number }> }
type Drawn = Group & { hands: Hand[] };
const DAY = [8.5, 18.5], MOST = 160, FAR = 85, AGAIN = 0.4, SHEET = "/models/drawn-chalk-3", LIFT = 0.015;
const paving = async (tile: Block): Promise<(x: number, y: number) => number> => {
  const b = await createImageBitmap(await (await fetch(tile.mask)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }), n = b.width, board = new OffscreenCanvas(n, n).getContext("2d", { willReadFrequently: true });
  if (!board) throw new Error("no canvas");
  board.drawImage(b, 0, 0);
  b.close();
  const { data } = board.getImageData(0, 0, n, n), row = new Uint8Array(n * n);
  for (let k = 0; k < row.length; k += 1) row[k] = data[k * 4];
  return (x, y) => {
    const u = (x / CELL - tile.i) * n - 0.5, v = (y / CELL - tile.j) * n - 0.5, a = Math.floor(u), c = Math.floor(v);
    if (a < 0 || c < 0 || a >= n - 1 || c >= n - 1) return -9;
    const p = u - a, q = v - c, o = c * n + a;
    return (((row[o] * (1 - p) + row[o + 1] * p) * (1 - q) + (row[o + n] * (1 - p) + row[o + n + 1] * p) * q) / 255 - 0.502) * 15.94;
  };
};
export const chalk = async (scene: THREE.Scene, blocks: ReadonlyMap<string, Block>, land: Land) => {
  const [sheet, drawings] = await Promise.all([image(`${SHEET}.webp`, true, 0, true), fetch(`${SHEET}.json`).then((r) => { if (!r.ok) throw new Error(`${SHEET} ${r.status}`); return r.json() as Promise<Drawing[]>; })]);
  const quad = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2), wash = { value: 0 }, cells = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), lifts = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), fresh = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  quad.setAttribute("cell", cells).setAttribute("lifts", lifts).setAttribute("fresh", fresh);
  const stuff = patch(new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), "chalk", "attribute vec4 cell; attribute vec4 lifts; attribute vec2 fresh; varying vec4 vMark;",
    `vMapUv = cell.xy + uv * cell.zw; transformed.y = mix(mix(lifts.x, lifts.y, uv.x), mix(lifts.z, lifts.w, uv.x), uv.y) + ${LIFT}; vMark = vec4((instanceMatrix * vec4(position.x, 0.0, position.z, 1.0)).xz * vec2(1.0, -1.0), fresh);`, "varying vec4 vMark; uniform float uWash;",
    { map_fragment: `float laid = max(0.0, diffuseColor.a - uWash * 1.02) * vMark.z * (1.0 - smoothstep(0.0, 0.12, uSeason.x)) * smoothstep(0.35, 0.65, dreamAt(vMark.xy)) * (1.0 - smoothstep(${(FAR * 0.75).toFixed(1)}, ${FAR.toFixed(1)}, distance(vMark.xy, uMe.xy))); if (laid < 0.01) discard; float most = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), least = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), white = step(0.5, vMark.w) * (1.0 - smoothstep(0.15, 0.4, (most - least) / max(most, 0.01))) * smoothstep(0.45, 0.7, most); diffuseColor = vec4(mix(diffuseColor.rgb, vMark.w < 1.5 ? vec3(0.17, 0.08, 0.46) : vec3(0.86, 0.50, 0.03), white) * 0.86, laid);` }, { uWash: wash });
  const all = new THREE.InstancedMesh(quad, stuff, MOST), known = new Map<string, { tile: Block; round: number; groups: Drawn[] | null }>(), place = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  Object.assign(all, { name: "chalk", frustumCulled: false, receiveShadow: true, renderOrder: 2.5, count: 0, visible: false });
  scene.add(all);
  let state = begin(), since = AGAIN, shown: Mark[] = [], crews: Hand[][] = [], learning = false, play: Awaited<ReturnType<typeof children>> | null = null;
  children(scene, land.height).then((ready) => { play = ready; }, (e) => { console.warn("no children", String(e)); });
  const free = (x: number, y: number, room: number): boolean => { for (let k = 0; k < 8; k += 1) if (land.solid(x + Math.cos(k * Math.PI / 4) * room, y + Math.sin(k * Math.PI / 4) * room)) return false; if (land.track(x, y, room + 0.3)) return false; for (const p of land.posts(x, y, room + 1)) if (Math.hypot(p.x - x, p.y - y) < p.r + room * 0.8) return false; return true; };
  const learn = (key: string, tile: Block): void => {
    const own = { tile, round: state.round, groups: null as Drawn[] | null };
    known.set(key, own);
    paving(tile).then((stone) => { learning = true; own.groups = groupsIn(tile.i, tile.j, CELL, drawings, (spots as Spot[]).filter(([, x, y, r]) => Math.hypot(x - (tile.i + 0.5) * CELL, y - (tile.j + 0.5) * CELL) < r + NEAR + CELL * 0.72), { stone, free }, own.round).map((g) => ({ ...g, hands: crewOf(g, drawings, { stone, free }) })); since = AGAIN; }, (e) => { console.warn("no paving", key, String(e)); }).finally(() => { learning = false; });
  };
  const gather = (): void => {
    for (const key of known.keys()) if (!blocks.has(key)) known.delete(key);
    let asked = false;
    const near: Drawn[] = [];
    shown = [];
    for (const [key, tile] of blocks) {
      if (Math.hypot(Math.max(0, Math.abs(me.x - (tile.i + 0.5) * CELL) - CELL / 2), Math.max(0, Math.abs(me.y - (tile.j + 0.5) * CELL) - CELL / 2)) > FAR) continue;
      const had = known.get(key);
      if (!had || had.tile !== tile || had.round !== state.round) { if (!asked) { asked = true; learn(key, tile); } continue; }
      near.push(...(had.groups ?? []));
    }
    const here = spaced(near);
    crews = here.flatMap(({ hands }) => (hands.length ? [hands] : []));
    for (const { marks } of here) for (const mark of marks) if (shown.length < MOST && Math.hypot(mark.x - me.x, mark.y - me.y) < FAR) shown.push(mark);
    shown.forEach((mark, k) => {
      const { c, s, w, h } = boxOf(mark, drawings), z = land.height(mark.x, mark.y) ?? 0;
      all.setMatrixAt(k, place.compose(at.set(mark.x, z, -mark.y), turn.setFromAxisAngle(up, mark.turn), size.set(w * 2, 1, h * 2)));
      cells.setXYZW(k, ...drawings[mark.which].at);
      const [a, b, d, e] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([p, q]) => (land.height(mark.x + c * p * w - s * q * h, mark.y + s * p * w + c * q * h) ?? z) - z);
      lifts.setXYZW(k, a, b, d, e);
      fresh.setXY(k, mark.fresh, mark.ink);
    });
    all.count = shown.length;
    all.instanceMatrix.needsUpdate = cells.needsUpdate = lifts.needsUpdate = fresh.needsUpdate = true;
  };
  const out = (): boolean => me.dream > 0 && world.get().hour > DAY[0] && world.get().hour < DAY[1] && state.washed < 0.2 && skies().rain < 0.05 && uni.uSeason.value.x < 0.12;
  return {
    marks: () => shown, drawings, crews: () => crews,
    posts: (x: number, y: number, room: number): { x: number; y: number; r: number }[] => (learning || !out() ? [] : crews.flat().filter((h) => Math.hypot(h.x - x, h.y - y) < room + 0.4).map((h) => ({ x: h.x, y: h.y, r: 0.3 }))),
    step: (dt: number): void => {
      state = weathered(state, skies().rain, dt);
      wash.value = state.washed;
      all.visible = me.dream > 0 && me.lift < 60 && all.count > 0 && state.washed < 1 && uni.uSeason.value.x < 0.12;
      if (out()) play?.(crews);
      if (!me.dream || (since += dt) < AGAIN) return;
      since = 0;
      gather();
    },
  };
};
