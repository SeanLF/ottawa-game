import * as THREE from "three";
import { FORGET, me } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { begins } from "../fly/stage.ts";
import { EVERYWHERE, uNear } from "../draw/nearby";
import { farFrom, type Spot } from "../draw/reach";
import { uSeason } from "../winter/season";
import { covering, type Node, WORLD } from "./cover";
import { files } from "./files";
import type { Afar } from "../old/afar";
import { bygone } from "../old/bygone";
import { oldWave, past } from "../core/past";
import { homes, stayed } from "./homes";
import { looks, ROW, uCells, uSprout, uThin } from "./look";
import { GROUND, type Index, type Piece, pieces, standing } from "./pieces";
import { plan, REGION } from "./plan";
import { surface, watered, wild } from "./wet";

interface Drawn {
  i: number;
  j: number;
}
type Ready = (i: number, j: number) => boolean | number;
const GRID = 8,
  CELLS = 128,
  MOST = 6000,
  STRIDE = 12,
  OPENING = 2.5,
  SOWN = 0.25,
  CLEAR = 27000,
  SNOWY = 11000,
  PIXEL = 0.0011,
  STREET = 12,
  WOODS = 12288,
  REACH = spare ? tablet.farReach : 11000,
  CLOSE = spare ? tablet.farClose : 4300,
  TURN = 0.1,
  ORIGIN = 1024,
  CROWN = [
    [-0.36, -0.12],
    [0.36, -0.12],
    [0.5, 0.42],
    [0.32, 0.84],
    [0, 1],
    [-0.32, 0.86],
    [-0.5, 0.4],
  ];
const patchOf = (): THREE.InstancedBufferGeometry => {
  const at: number[] = [],
    index: number[] = [],
    n = GRID + 1,
    rim: number[] = [];
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) at.push(x / GRID, y / GRID, 0);
  for (let y = 0; y < GRID; y += 1)
    for (let x = 0; x < GRID; x += 1) {
      const o = y * n + x;
      index.push(o, o + 1, o + n, o + 1, o + n + 1, o + n);
    }
  for (let k = 0; k < GRID; k += 1) rim.push(k);
  for (let k = 0; k < GRID; k += 1) rim.push(k * n + GRID);
  for (let k = GRID; k > 0; k -= 1) rim.push(GRID * n + k);
  for (let k = GRID; k > 0; k -= 1) rim.push(k * n);
  const low = at.length / 3;
  for (const o of rim) at.push(at[o * 3], at[o * 3 + 1], 1);
  rim.forEach((a, k) => {
    const m = (k + 1) % rim.length;
    index.push(a, low + k, low + m, a, low + m, rim[m]);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(index);
  return g;
};
const clumpsOf = (): THREE.InstancedBufferGeometry => {
  const at: number[] = [],
    spot: number[] = [],
    index: number[] = [];
  for (let y = 0; y < ROW; y += 1)
    for (let x = 0; x < ROW; x += 1) {
      const o = at.length / 3;
      for (const [u, v] of CROWN) {
        at.push(u, v, 0);
        spot.push(x, y);
      }
      for (let k = 1; k < CROWN.length - 1; k += 1) index.push(o, o + k, o + k + 1);
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("spot", new THREE.Float32BufferAttribute(spot, 2));
  g.setIndex(index);
  return g;
};
/** Two walls that turn towards him and a roof of six triangles. Each triangle of the roof has a corner of its own, which carries the direction it faces: the one the graphics card reads, the `first` since main.ts asks for that, the last where it cannot. */
const homeOf = (first: boolean): THREE.BufferGeometry => {
  const wall = (x: number, z: number): number[][] =>
    [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1],
    ].map(([a, y]) => (x ? [0.5, y, -a, 1, 0, 0] : [a, y, 0.5, 0, 0, z]));
  const roof = [
      [-0.5, 2, 0.5, 0, 0, 1],
      [0.5, 2, 0.5, 0, 0, 1],
      [0.5, 2, -0.5, 0, 0, -1],
      [-0.5, 2, -0.5, 0, 0, -1],
      [-0.5, 3, 0, -1, 0, 0],
      [0.5, 3, 0, 1, 0, 0],
    ],
    all = [...wall(0, 1), ...wall(1, 0), ...roof],
    g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      all.flatMap((v) => v.slice(0, 3)),
      3,
    ),
  );
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      all.flatMap((v) => v.slice(3)),
      3,
    ),
  );
  const [a, b, c, d, p, q] = [8, 9, 10, 11, 12, 13];
  const faces = [
    [q, a, b],
    [q, p, a],
    [p, c, d],
    [p, q, c],
    [b, c, q],
    [d, a, p],
  ].flatMap(([u, v, own]) => (first ? [own, u, v] : [u, v, own]));
  return g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, ...faces]);
};
export const far = async (scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer) => {
  const early: Piece[] = [];
  let take = (p: Piece): void => {
      early.push(p);
    },
    leave = (_: Piece): void => {},
    thinned = false,
    old = past();
  /** The ground under him is asked for together with everything else, so that the page does not open later because of it. */
  const index = fetch("/models/far/pieces-5.json").then((r) => r.json() as Promise<Index>),
    near = pieces(
      "near",
      index.then((i) => i.near),
      CLOSE,
      (p) => take(p),
      (p) => leave(p),
    ),
    wide = pieces(
      "wide",
      index.then((i) => i.wide),
      REACH,
      (p) => take(p),
      (p) => leave(p),
    ),
    there = (x: number, y: number): boolean => near.there(x, y) && wide.there(x, y);
  const his = Promise.all([near.known, wide.known]).then(async () => {
    for (let k = 0; k < 600 && !there(me.x, me.y); k += 1) {
      if (!near.there(me.x, me.y)) near.step(me.x, me.y);
      if (!wide.there(me.x, me.y)) wide.step(me.x, me.y);
      await new Promise((go) => {
        setTimeout(go, 8);
      });
    }
  });
  const [got, { rows }] = await Promise.all([files(), index]),
    drawn = plan(renderer, got.heights[0]),
    town = homes(renderer, rows, homeOf(renderer.getContext().getExtension("WEBGL_provoking_vertex") !== null)),
    group = new THREE.Group(),
    { ground, tree, house } = looks(got, { ...drawn.uniforms, homes: { value: town.table } }),
    cover = covering(FORGET),
    state = new Uint8Array(CELLS * CELLS * 4),
    cells = new THREE.DataTexture(state, CELLS, CELLS);
  /** The far ring as it was: other ground for the pieces it has, and other streets. The pieces change one a frame. */
  let then: Afar | null = null,
    survey: Afar | null = null;
  const aged = new Map<Piece, Float32Array>(),
    checked = new Set<Piece>(),
    raw = (x: number, y: number): number | null => heightIn(x, y, (p) => p.high);
  const older = (p: Piece): boolean => !!survey && past((p.a + 0.5) * p.side, (p.b + 0.5) * p.side);
  const soilOf = (p: Piece): Float32Array => {
    const old = p.kind === "near" && older(p);
    if (old) checked.add(p);
    else checked.delete(p);
    const soil = old ? survey!.soil(p.a * p.side, p.b * p.side, p.high, raw) : null;
    if (soil) aged.set(p, soil);
    else aged.delete(p);
    return soil ?? p.high;
  };
  const turn = (): void => {
    survey = bygone.afar;
    const to = past(REGION.x + REGION.w / 2, REGION.y + REGION.h / 2) ? survey : null;
    if (to !== then) {
      then = to;
      drawn.turn(to);
    }
    for (const p of near.all.values()) {
      if (older(p) === checked.has(p)) continue;
      const had = aged.has(p),
        high = soilOf(p);
      if (had || aged.has(p)) drawn.lay(p, high);
      break;
    }
  };
  take = (p) => {
    drawn.add(p, soilOf(p));
    town.take(p);
    thinned = false;
  };
  leave = (p) => {
    aged.delete(p);
    checked.delete(p);
    drawn.drop(p);
    thinned = false;
  };
  for (const c of [...got.heights, got.canopy, ...got.photos]) renderer.initTexture(c.map);
  cells.needsUpdate = true;
  uCells.value = cells;
  const node = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage),
    sheet = patchOf(),
    land = new THREE.Mesh(sheet, ground),
    crowns = clumpsOf(),
    woods = new THREE.Mesh(crowns, tree),
    houses = new THREE.Mesh(town.shape, house);
  sheet.setAttribute("node", node);
  crowns.setAttribute("node", node);
  land.frustumCulled = woods.frustumCulled = houses.frustumCulled = false;
  land.receiveShadow = true;
  group.add(land, woods, houses);
  /** The ground comes last: what houses and trees hide need not be painted. */
  [houses, woods, land].forEach((m, k) => {
    m.renderOrder = 7 + k / 10;
  });
  early.forEach(take);
  await his;
  group.visible = false;
  scene.add(group);
  let nodes: Node[] = [],
    seen = { x: 1e9, y: 1e9, up: 1e9 },
    open = 0,
    clock = 0,
    shown = 0;
  const frustum = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  /** Cells where real trees stand near him: the simple ones make room, by share from 0 to 255. */
  const bare = new Map<number, number>();
  const hide = (i: number, j: number, share: number): void => {
    const at = ((((j % CELLS) + CELLS) % CELLS) * CELLS + (((i % CELLS) + CELLS) % CELLS)) * 4;
    if (share > 0) bare.set(at, Math.round(share * 255));
    else bare.delete(at);
    state[at + 2] = Math.round(share * 255);
    cells.needsUpdate = true;
  };
  const mask = (): void => {
    state.fill(0);
    for (const c of cover.cells.values()) {
      const x = ((c.i % CELLS) + CELLS) % CELLS,
        y = ((c.j % CELLS) + CELLS) % CELLS;
      state[(y * CELLS + x) * 4] = Math.round(c.share * 255);
      state[(y * CELLS + x) * 4 + 1] = 255;
    }
    for (const [at, share] of bare) state[at + 2] = share;
    cells.needsUpdate = true;
  };
  const show = (): void => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    const ox = Math.round(me.x / ORIGIN) * ORIGIN,
      oy = Math.round(me.y / ORIGIN) * ORIGIN;
    land.position.set(ox, 0, -oy);
    woods.position.copy(land.position);
    houses.position.copy(land.position);
    for (const wooded of [true, false]) {
      for (const { x, y, size } of nodes) {
        if (Math.max(Math.abs(x + size / 2 - me.x), Math.abs(y + size / 2 - me.y)) < WOODS + size / 2 !== wooded)
          continue;
        ball.center.set(x + size / 2, 100, -(y + size / 2));
        ball.radius = size * 0.71 + (size > 1024 ? 360 : 120);
        if (n < MOST && frustum.intersectsSphere(ball)) {
          node.setXYZ(n, x - ox, y - oy, size);
          n += 1;
        }
      }
      if (wooded) crowns.instanceCount = n;
    }
    sheet.instanceCount = n;
    node.clearUpdateRanges();
    node.addUpdateRange(0, n * 3);
    node.needsUpdate = true;
  };
  const gaze = new THREE.Vector3(),
    held = new THREE.Vector3(),
    all = function* (): Iterable<Piece> {
      yield* near.all.values();
      yield* wide.all.values();
    };
  /** The houses worth drawing change when he has walked a few steps or turned his head. */
  const thin = (moved: boolean): void => {
    uThin.value = PIXEL * (2 - Math.min(1, me.lift / STREET));
    camera.getWorldDirection(gaze);
    if (!moved && thinned && !oldWave() && old === past() && gaze.distanceTo(held) < TURN) return;
    old = past();
    town.list(all(), me.x, me.y, uThin.value, camera, past);
    held.copy(gaze);
    thinned = true;
  };
  const step = (dt: number, blocks: Iterable<Drawn>, goal: Spot | null, ready: Ready, visible = true): void => {
    clock += dt;
    if (visible) shown += dt;
    if (uSprout.value < EVERYWHERE)
      uSprout.value = shown < SOWN ? 0 : Math.min(EVERYWHERE, uSprout.value + dt * (180 + uSprout.value * 2.6));
    open = Math.min(1, open + dt / OPENING);
    group.visible = true;
    const eye = { x: me.x, y: me.y, up: me.lift },
      changed = cover.step(
        dt,
        clock,
        eye,
        (x, y) => farFrom(x, y, me, goal),
        [...blocks].map((b) => ({ i: b.i, j: b.j, ready: Number(ready(b.i, b.j)) === 1 })),
        uNear.value.z < EVERYWHERE,
      );
    if (changed) mask();
    if ((visible || !there(me.x, me.y)) && !near.step(me.x, me.y)) wide.step(me.x, me.y);
    turn();
    drawn.step(me.x, me.y, clock);
    const moved = changed || Math.hypot(eye.x - seen.x, eye.y - seen.y, eye.up - seen.up) > STRIDE;
    if (moved) {
      nodes = cover.nodes(eye);
      seen = eye;
    }
    thin(moved);
    const close = begins(me.lift),
      snow = uSeason.value.x;
    if (Math.abs(camera.near - close) > 0.02 || camera.far !== WORLD * 1.6) {
      camera.near = close;
      camera.far = WORLD * 1.6;
      camera.updateProjectionMatrix();
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = (260 - 120 * snow) * (1 - open);
      scene.fog.far = (1050 - 264 * snow) ** (1 - open) * (CLEAR - SNOWY * snow) ** open;
    }
    show();
  };
  function heightIn(x: number, y: number, of: (p: Piece) => Float32Array): number | null {
    const here = near.at(x, y),
      c = got.heights[0];
    if (here) {
      const u = Math.max(0, Math.min(GROUND - 1.001, (x - here.a * here.side) / 16 - 0.5)),
        v = Math.max(0, Math.min(GROUND - 1.001, (y - here.b * here.side) / 16 - 0.5)),
        a = Math.floor(u),
        b = Math.floor(v),
        s = u - a,
        t = v - b,
        o = b * GROUND + a,
        H = of(here);
      return (H[o] * (1 - s) + H[o + 1] * s) * (1 - t) + (H[o + GROUND] * (1 - s) + H[o + GROUND + 1] * s) * t;
    }
    if (Math.max(Math.abs(x), Math.abs(y)) > c.half) return null;
    const { data, width: n } = c.map.image as { data: Uint16Array; width: number },
      u = Math.max(0, Math.min(n - 1.001, (x / (2 * c.half) + 0.5) * n - 0.5)),
      v = Math.max(0, Math.min(n - 1.001, (y / (2 * c.half) + 0.5) * n - 0.5)),
      a = Math.floor(u),
      b = Math.floor(v),
      p = u - a,
      q = v - b,
      z = (i: number, j: number) => THREE.DataUtils.fromHalfFloat(data[j * n + i]);
    return (z(a, b) * (1 - p) + z(a + 1, b) * p) * (1 - q) + (z(a, b + 1) * (1 - p) + z(a + 1, b + 1) * p) * q;
  }
  const height = (x: number, y: number): number | null => heightIn(x, y, (p) => aged.get(p) ?? p.high);
  const gone = (p: Piece, k: number): boolean => past((p.a + 0.5) * p.side, (p.b + 0.5) * p.side) && !stayed(p, k),
    small = standing(near.at, gone),
    large = standing(wide.at, gone),
    at = surface(near.at),
    wet = watered(at),
    country = wild(at);
  return {
    step,
    group,
    cover,
    height,
    /** The height of the water, or null on dry land. */ wet: (x: number, y: number): number | null =>
      wet(x, y) ? height(x, y) : null,
    /** Whether it is open country there, grass or wood. */ country,
    hide,
    near: near.at,
    roof: (x: number, y: number) => Math.max(small(x, y), large(x, y)),
    there: (x: number, y: number) => there(x, y) && drawn.settled(),
  };
};
