import * as THREE from "three";
import { ivec2, screenCoordinate, texture, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial, QuadMesh, type WebGPURenderer } from "three/webgpu";
import { beside, farFromWalls, wallsNear } from "../base/core/body-collision.ts";
import { toLocal } from "../base/core/map-frame.ts";
import { past } from "../base/core/old-city-check.ts";
import { way } from "../base/core/public-paths.ts";
import { CELL, me } from "../base/core/runtime-globals.ts";
import { world } from "../base/core/world-settings.ts";
import { deckAt } from "../place/ground/bridges/bridge-decks.ts";
import type { Terrain } from "../place/ground/city-blocks/terrain.ts";
import { formerly, type Named } from "../place/ground/roads/street-names.ts";
import { DEPTH } from "../place/rendering/depth.ts";
import { nodesOf } from "../place/rendering/standin.ts";
import { type Fault, patches, verdict } from "./verdict.ts";

interface Lab {
  renderer: Parameters<typeof nodesOf>[0];
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  land: Terrain;
  walker: {
    put: (x: number, y: number, more?: { lift?: number }) => void;
    walls: () => Iterable<{ edges?: Float32Array } | undefined>;
  };
  tiles: Map<string, { older: object | null }>;
  homes: { state: (i: number, j: number) => string };
  whole?: boolean;
}
export interface Found {
  fault: Fault | "rail unseen";
  x: number;
  y: number;
  squares: number;
  says: string;
}
const lab = (window as unknown as { lab: Lab }).lab,
  SIDE = CELL * 2,
  FINE = 4,
  PX = SIDE * FINE,
  TOP = 420,
  DEEP = 420,
  WIDE = 11,
  RIM = 10,
  SEEN = 0.5,
  wait = (ms: number) =>
    new Promise((done) => {
      setTimeout(done, ms);
    });
let roads: Named[] = [];
export const prepare = async (): Promise<void> => {
  lab.whole = true;
  const none = { transit: false, cars: false, bikes: false, people: false };
  world.set({ layers: { today: none, solarpunk: none } });
  if (past()) {
    formerly(toLocal);
    while (!formerly(toLocal).length) await wait(50);
    roads = formerly(toLocal);
  } else roads = (await (await fetch(way("/names"))).json()) as Named[];
};
const target = new THREE.RenderTarget(PX, PX, {
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(PX, PX, THREE.FloatType),
  }),
  plain = new THREE.RenderTarget(PX, PX, { type: THREE.FloatType, depthBuffer: false }),
  flat = new MeshBasicNodeMaterial();
flat.colorNode = vec3(texture(target.depthTexture as THREE.DepthTexture).load(ivec2(screenCoordinate.xy)).x, 0, 0);
flat.toneMapped = flat.depthTest = flat.depthWrite = false;
const copy = new QuadMesh(flat),
  PASSES = 3;
type Drawing = WebGPURenderer & { dress: unknown; playing: boolean };
const isFar = (o: THREE.Object3D): boolean => {
  const m = (o as THREE.Mesh).material as THREE.Material | undefined;
  return !!m && !Array.isArray(m) && /^far[A-Z]/.test(m.customProgramCacheKey());
};
export const heights = async (x0: number, y0: number): Promise<Float32Array> => {
  const { scene, camera } = lab,
    renderer = nodesOf(lab.renderer) as Drawing | undefined;
  if (!renderer) throw new Error("no renderer to read heights with");
  const eye = new THREE.OrthographicCamera(-SIDE / 2, SIDE / 2, SIDE / 2, -SIDE / 2, 1, DEEP),
    was = {
      to: renderer.getRenderTarget(),
      mrt: renderer.getMRT(),
      dress: renderer.dress,
      playing: renderer.playing,
    },
    away: [THREE.Object3D, number][] = [];
  eye.up.set(0, 0, -1);
  eye.position.set(x0 + SIDE / 2, TOP, -(y0 + SIDE / 2));
  eye.lookAt(x0 + SIDE / 2, 0, -(y0 + SIDE / 2));
  eye.layers.mask = camera.layers.mask;
  eye.updateMatrixWorld();
  const pass = (to: THREE.RenderTarget, draw: () => void, dress: typeof was.dress): void => {
    renderer.playing = false;
    renderer.dress = dress;
    renderer.setMRT(null);
    renderer.setRenderTarget(to);
    try {
      draw();
    } finally {
      renderer.setRenderTarget(was.to);
      renderer.setMRT(was.mrt);
      renderer.dress = was.dress;
      renderer.playing = was.playing;
    }
  };
  for (let k = 0; k < PASSES; k += 1) {
    scene.traverse((o) => {
      if (!isFar(o)) return;
      away.push([o, o.layers.mask]);
      o.layers.mask = 0;
    });
    pass(target, () => renderer.render(scene, eye), was.dress);
    for (const [o, mask] of away.splice(0)) o.layers.mask = mask;
    pass(plain, () => copy.render(renderer), null);
    await wait(150);
  }
  const out = await renderer.readRenderTargetPixelsAsync(plain, 0, 0, PX, PX);
  return Float32Array.from({ length: PX * PX }, (_, k) => {
    const row = PX - 1 - Math.floor(k / PX),
      far = out[(row * PX + (k % PX)) * 4];
    return TOP - 1 - (DEPTH.reversedDepthBuffer ? 1 - far : far) * (DEEP - 1);
  });
};
const paved = (x0: number, y0: number): Uint8Array => {
  const on = new Uint8Array(SIDE * SIDE);
  for (const [, c] of roads)
    for (let k = 2; k < c.length; k += 2) {
      const [ax, ay, bx, by] = [c[k - 2] - x0, c[k - 1] - y0, c[k] - x0, c[k + 1] - y0];
      if (
        Math.max(ax, bx) < -WIDE ||
        Math.max(ay, by) < -WIDE ||
        Math.min(ax, bx) > SIDE + WIDE ||
        Math.min(ay, by) > SIDE + WIDE
      )
        continue;
      const dx = bx - ax,
        dy = by - ay,
        l = dx * dx + dy * dy || 1;
      for (
        let y = Math.max(0, Math.floor(Math.min(ay, by) - WIDE));
        y < Math.min(SIDE, Math.max(ay, by) + WIDE);
        y += 1
      )
        for (
          let x = Math.max(0, Math.floor(Math.min(ax, bx) - WIDE));
          x < Math.min(SIDE, Math.max(ax, bx) + WIDE);
          x += 1
        ) {
          const u = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / l));
          if (Math.hypot(x + 0.5 - ax - dx * u, y + 0.5 - ay - dy * u) < WIDE) on[y * SIDE + x] = 1;
        }
    }
  return on;
};
const ray = new THREE.Raycaster(),
  shown = (o: THREE.Object3D | null): boolean => {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  };
const meets = (from: THREE.Vector3, way: THREE.Vector3, far: number): { says: string; far: number }[] => {
  ray.set(from, way);
  ray.far = far;
  ray.layers.mask = lab.camera.layers.mask;
  const out: { says: string; far: number }[] = [];
  for (const child of lab.scene.children) {
    if (!child.visible) continue;
    try {
      for (const h of ray.intersectObject(child, true)) {
        const m = (h.object as THREE.Mesh).material as THREE.Material,
          key = m?.customProgramCacheKey?.() ?? "";
        if (Number.isFinite(h.distance) && shown(h.object))
          out.push({
            says: h.object.name || (key.length < 30 ? key : "") || m?.name || h.object.type,
            far: h.distance,
          });
      }
    } catch {
      continue;
    }
  }
  return out.sort((a, b) => a.far - b.far);
};
const DOWN = new THREE.Vector3(0, -1, 0),
  ways = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
const settled = async (i: number, j: number): Promise<number> => {
  const since = performance.now(),
    cells = [
      [i, j],
      [i - 1, j],
      [i, j - 1],
      [i - 1, j - 1],
    ];
  let calm = 0;
  while (performance.now() - since < 9000 && calm < 3) {
    await wait(150);
    calm = cells.every(([a, b]) => {
      const t = lab.tiles.get(`${a},${b}`);
      return (
        (t ? !past() || t.older !== null : !lab.land.coming(a * CELL + 1, b * CELL + 1)) &&
        lab.homes.state(a, b) !== "making"
      );
    })
      ? calm + 1
      : 0;
  }
  await wait(350);
  return Math.round(performance.now() - since);
};
export const scan = async (
  i: number,
  j: number,
): Promise<{ at: [number, number]; ms: number; squares: number; took?: number[]; found: Found[] }> => {
  const x0 = (i - 1) * CELL,
    y0 = (j - 1) * CELL,
    street = paved(x0, y0),
    squares = street.reduce((a, v) => a + v, 0);
  if (!squares) return { at: [i, j], ms: 0, squares, found: [] };
  lab.walker.put(i * CELL + 0.5, j * CELL + 0.5, { lift: 0 });
  const ms = await settled(i, j),
    t0 = performance.now(),
    { land } = lab,
    z = await heights(x0, y0),
    t1 = performance.now(),
    most = new Float32Array(SIDE * SIDE),
    least = new Float32Array(SIDE * SIDE),
    lift = me.lift,
    bad: { x: number; y: number; key: Fault }[] = [],
    walls = [...lab.walker.walls()],
    near: number[] = [],
    found: Found[] = [];
  for (let y = 0; y < SIDE; y += 1)
    for (let x = 0; x < SIDE; x += 1) {
      let a = Infinity,
        b = -Infinity;
      for (let v = 0; v < FINE; v += 1)
        for (let u = 0; u < FINE; u += 1) {
          const h = z[(y * FINE + v) * PX + x * FINE + u];
          a = Math.min(a, h);
          b = Math.max(b, h);
        }
      least[y * SIDE + x] = a;
      most[y * SIDE + x] = b;
    }
  const about = (of: Float32Array, x: number, y: number, by: (...v: number[]) => number, from: number): number => {
    let v = from;
    for (let b = Math.max(0, y - 1); b <= Math.min(SIDE - 1, y + 1); b += 1)
      for (let a = Math.max(0, x - 1); a <= Math.min(SIDE - 1, x + 1); a += 1) v = by(v, of[b * SIDE + a]);
    return v;
  };
  me.lift = 0;
  for (let y = 0; y < SIDE; y += 1)
    for (let x = 0; x < SIDE; x += 1) {
      if (!street[y * SIDE + x]) continue;
      const px = x0 + x + 0.5,
        py = y0 + y + 0.5,
        ground = land.height(px, py);
      if (ground === null) continue;
      const held = Math.min(
        farFromWalls(wallsNear(walls, px, py, ground + 1.6, near), px, py),
        ...land.posts(px, py, 2).map((p) => Math.hypot(p.x - px, p.y - py) - p.r),
      );
      const key = verdict({
        ground,
        top: most[y * SIDE + x],
        least: about(least, x, y, Math.min, Infinity),
        most: about(most, x, y, Math.max, -Infinity),
        house: land.roof(px, py, 0),
        solid: land.solid(px, py),
        deck: deckAt(px, py),
        held,
      });
      if (key) bad.push({ x, y, key });
    }
  const t2 = performance.now();
  for (const p of patches(bad)) {
    if (p.squares < 3) continue;
    const x = x0 + p.x + 0.5,
      y = y0 + p.y + 0.5,
      ground = land.height(x, y) ?? 0,
      top = most[p.y * SIDE + p.x],
      over = meets(new THREE.Vector3(x, top + 2, -y), DOWN, 4)[0]?.says ?? "?",
      mid = new THREE.Vector3(x, ground + 1, -y);
    const beside =
      p.key === "drawn, open"
        ? ways.flatMap((w) => meets(mid.clone().addScaledVector(w, -1), w, 2)).sort((a, b) => a.far - b.far)[0]
        : undefined;
    found.push({
      fault: p.key,
      x,
      y,
      squares: p.squares,
      says:
        p.key === "drawn, open"
          ? `${beside ? `body ${beside.says}` : `over him ${over}`} ${(top - ground).toFixed(1)}`
          : `house ${land.roof(x, y, 0).toFixed(1)} deck ${deckAt(x, y)?.toFixed(1) ?? "-"} drawn ${(top - ground).toFixed(1)}`,
    });
  }
  const t3 = performance.now();
  const high = (x: number, y: number, room: number): number => {
    let v = -Infinity;
    const u0 = Math.round((x - x0) * FINE),
      v0 = Math.round((y - y0) * FINE),
      r = Math.ceil(room * FINE);
    for (let b = Math.max(0, v0 - r); b <= Math.min(PX - 1, v0 + r); b += 1)
      for (let a = Math.max(0, u0 - r); a <= Math.min(PX - 1, u0 + r); a += 1) v = Math.max(v, z[b * PX + a]);
    return v;
  };
  const on = (x: number, y: number): boolean =>
      x > x0 &&
      y > y0 &&
      x < x0 + SIDE &&
      y < y0 + SIDE &&
      street[Math.floor(y - y0) * SIDE + Math.floor(x - x0)] === 1,
    done = new Set<string>();
  for (const { edges: e } of walls.filter((w) => w !== undefined))
    if (e)
      for (let k = 0; k < e.length; k += 8) {
        const long = Math.hypot(e[k + 2] - e[k], e[k + 3] - e[k + 1]),
          n = Math.max(1, Math.round(long / 2)),
          foot = e[k + 6] + e[k + 4];
        let lacks = 0,
          at: [number, number] | null = null;
        for (let q = 0; q < n; q += 1) {
          const u = (q + 0.5) / n,
            x = e[k] + (e[k + 2] - e[k]) * u,
            y = e[k + 1] + (e[k + 3] - e[k + 1]) * u;
          const ground = land.height(x, y);
          if (ground !== null && on(x, y) && beside(e, k, ground + 1.6) && high(x, y, 1) < ground + SEEN) {
            lacks += 1;
            at ??= [x, y];
          }
        }
        const mark = at && `${at.map(Math.round)}`;
        if (at && mark && !done.has(mark)) {
          done.add(mark);
          found.push({
            fault: "rail unseen",
            x: at[0],
            y: at[1],
            squares: lacks * 2,
            says: `${long.toFixed(1)} long, foot ${foot.toFixed(1)}, high ${e[k + 5].toFixed(1)}, kind ${e[k + 7]}`,
          });
        }
      }
  me.lift = lift;
  return {
    at: [i, j],
    ms,
    squares,
    took: [t1 - t0, t2 - t1, t3 - t2, performance.now() - t3].map(Math.round),
    found: found.filter((f) => f.x > x0 + RIM && f.y > y0 + RIM && f.x < x0 + SIDE - RIM && f.y < y0 + SIDE - RIM),
  };
};
