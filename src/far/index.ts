import * as THREE from "three";
import { FORGET, me } from "../core";
import { EVERYWHERE, uNear } from "../nearby";
import { farFrom, type Spot } from "../reach";
import { uSeason } from "../season";
import { covering, type Node, WORLD } from "./cover";
import { files } from "./files";
import { looks, ROW, uCells, uSprout, uThin } from "./look";
import { plan } from "./plan";
import { GROUND, SIDE, type Square, squares, standing } from "./squares";

interface Drawn { i: number; j: number }
type Ready = (i: number, j: number) => boolean | number;
const GRID = 8, CELLS = 128, MOST = 6000, STRIDE = 12, OPENING = 2.5, SOWN = 0.25, CLEAR = 27000, SNOWY = 11000, PIXEL = 0.0011, STREET = 12, STEPS = [3, 6, 12, 24], WOODS = 12288, REACH = 11000, ORIGIN = 1024, CROWN = [[-0.36, -0.12], [0.36, -0.12], [0.5, 0.42], [0.32, 0.84], [0, 1], [-0.32, 0.86], [-0.5, 0.4]];
const patchOf = (): THREE.InstancedBufferGeometry => {
  const at: number[] = [], index: number[] = [], n = GRID + 1, rim: number[] = [];
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) at.push(x / GRID, y / GRID, 0);
  for (let y = 0; y < GRID; y += 1) for (let x = 0; x < GRID; x += 1) { const o = y * n + x; index.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
  for (let k = 0; k < GRID; k += 1) rim.push(k);
  for (let k = 0; k < GRID; k += 1) rim.push(k * n + GRID);
  for (let k = GRID; k > 0; k -= 1) rim.push(GRID * n + k);
  for (let k = GRID; k > 0; k -= 1) rim.push(k * n);
  const low = at.length / 3;
  for (const o of rim) at.push(at[o * 3], at[o * 3 + 1], 1);
  rim.forEach((a, k) => { const m = (k + 1) % rim.length; index.push(a, low + k, low + m, a, low + m, rim[m]); });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
};
const clumpsOf = (): THREE.InstancedBufferGeometry => {
  const at: number[] = [], spot: number[] = [], index: number[] = [];
  for (let y = 0; y < ROW; y += 1) for (let x = 0; x < ROW; x += 1) {
    const o = at.length / 3;
    for (const [u, v] of CROWN) { at.push(u, v, 0); spot.push(x, y); }
    for (let k = 1; k < CROWN.length - 1; k += 1) index.push(o, o + k, o + k + 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("spot", new THREE.Float32BufferAttribute(spot, 2));
  g.setIndex(index);
  return g;
};
/** Two walls that turn towards him and a roof of six triangles. Each triangle of the roof ends in a corner of its own, which carries the direction it faces. */
const homeOf = (): THREE.BufferGeometry => {
  const wall = (x: number, z: number): number[][] => [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([a, y]) => (x ? [0.5, y, -a, 1, 0, 0] : [a, y, 0.5, 0, 0, z]));
  const roof = [[-0.5, 2, 0.5, 0, 0, 1], [0.5, 2, 0.5, 0, 0, 1], [0.5, 2, -0.5, 0, 0, -1], [-0.5, 2, -0.5, 0, 0, -1], [-0.5, 3, 0, -1, 0, 0], [0.5, 3, 0, 1, 0, 0]], all = [...wall(0, 1), ...wall(1, 0), ...roof], g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(all.flatMap((v) => v.slice(0, 3)), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(all.flatMap((v) => v.slice(3)), 3));
  const [a, b, c, d, p, q] = [8, 9, 10, 11, 12, 13];
  return g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, q, a, b, q, p, a, p, c, d, p, q, c, b, c, q, d, a, p]);
};
const housesOf = (s: Square, home: THREE.BufferGeometry): THREE.InstancedBufferGeometry => {
  const g = new THREE.InstancedBufferGeometry(), bodies = new THREE.InstancedInterleavedBuffer(s.bodies, 8), skins = new THREE.InstancedInterleavedBuffer(s.skins, 4);
  for (const name of ["position", "normal"]) g.setAttribute(name, home.attributes[name]);
  g.setIndex(home.index);
  g.setAttribute("body", new THREE.InterleavedBufferAttribute(bodies, 4, 0));
  g.setAttribute("flight", new THREE.InterleavedBufferAttribute(bodies, 4, 4));
  g.setAttribute("skin", new THREE.InterleavedBufferAttribute(skins, 2, 0));
  g.setAttribute("seed", new THREE.InstancedBufferAttribute(s.seeds, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(SIDE, 100, -SIDE), SIDE * 0.75 + s.top);
  return g;
};

export const far = async (scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer) => {
  const early: Square[] = [], towns = new Map<Square, THREE.Mesh>();
  let take = (s: Square): void => { early.push(s); }, leave = (_: Square): void => {}, thinned = false;
  /** His own square is asked for together with everything else, so that the page does not open later because of it. */
  const around = squares(REACH, (s) => take(s), (s) => leave(s)), his = around.known.then(async () => { for (let k = 0; k < 600 && !around.there(me.x, me.y); k += 1) { around.step(me.x, me.y); await new Promise((go) => { setTimeout(go, 8); }); } });
  const got = await files(), drawn = plan(renderer, got.heights[0]), home = homeOf(), group = new THREE.Group(), { ground, tree, house } = looks(got, drawn.uniforms), cover = covering(FORGET), state = new Uint8Array(CELLS * CELLS * 4), cells = new THREE.DataTexture(state, CELLS, CELLS);
  take = (s) => {
    drawn.add(s);
    const mesh = new THREE.Mesh(housesOf(s, home), house);
    mesh.position.set(s.x, 0, -s.y);
    mesh.renderOrder = 7;
    group.add(mesh);
    towns.set(s, mesh);
    thinned = false;
  };
  leave = (s) => { drawn.drop(s); const mesh = towns.get(s); mesh?.removeFromParent(); mesh?.geometry.dispose(); towns.delete(s); };
  for (const c of [...got.heights, got.canopy, ...got.photos]) renderer.initTexture(c.map);
  cells.needsUpdate = true;
  uCells.value = cells;
  const node = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage), sheet = patchOf(), land = new THREE.Mesh(sheet, ground), crowns = clumpsOf(), woods = new THREE.Mesh(crowns, tree);
  sheet.setAttribute("node", node);
  crowns.setAttribute("node", node);
  land.frustumCulled = woods.frustumCulled = false;
  group.add(land, woods);
  land.renderOrder = woods.renderOrder = 7;
  early.forEach(take);
  await his;
  group.visible = false;
  scene.add(group);
  let nodes: Node[] = [], seen = { x: 1e9, y: 1e9, up: 1e9 }, open = 0, clock = 0, shown = 0;
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), ball = new THREE.Sphere();
  const mask = (): void => {
    state.fill(0);
    for (const c of cover.cells.values()) {
      const x = ((c.i % CELLS) + CELLS) % CELLS, y = ((c.j % CELLS) + CELLS) % CELLS;
      state[(y * CELLS + x) * 4] = Math.round(c.share * 255);
      state[(y * CELLS + x) * 4 + 1] = 255;
    }
    cells.needsUpdate = true;
  };
  const show = (): void => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    const ox = Math.round(me.x / ORIGIN) * ORIGIN, oy = Math.round(me.y / ORIGIN) * ORIGIN;
    land.position.set(ox, 0, -oy);
    woods.position.copy(land.position);
    for (const wooded of [true, false]) {
      for (const { x, y, size } of nodes) {
        if ((Math.max(Math.abs(x + size / 2 - me.x), Math.abs(y + size / 2 - me.y)) < WOODS + size / 2) !== wooded) continue;
        ball.center.set(x + size / 2, 100, -(y + size / 2));
        ball.radius = size * 0.71 + (size > 1024 ? 360 : 120);
        if (n < MOST && frustum.intersectsSphere(ball)) { node.setXYZ(n, x - ox, y - oy, size); n += 1; }
      }
      if (wooded) crowns.instanceCount = n;
    }
    sheet.instanceCount = n;
    node.clearUpdateRanges();
    node.addUpdateRange(0, n * 3);
    node.needsUpdate = true;
  };
  const thin = (): void => {
    uThin.value = PIXEL * (2 - Math.min(1, me.lift / STREET));
    for (const [s, mesh] of towns) {
      const x0 = s.x + SIDE / 2, y0 = s.y + SIDE / 2, away = Math.hypot(Math.max(x0 - me.x, 0, me.x - x0 - SIDE), Math.max(y0 - me.y, 0, me.y - y0 - SIDE)), k = STEPS.findLastIndex((v) => v < away * uThin.value), n = k < 0 ? s.seeds.length : s.over[k];
      (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      mesh.visible = n > 0;
    }
    thinned = true;
  };
  const step = (dt: number, blocks: Iterable<Drawn>, goal: Spot | null, ready: Ready, visible = true): void => {
    clock += dt;
    if (visible) shown += dt;
    if (uSprout.value < EVERYWHERE) uSprout.value = shown < SOWN ? 0 : Math.min(EVERYWHERE, uSprout.value + dt * (180 + uSprout.value * 2.6));
    open = Math.min(1, open + dt / OPENING);
    group.visible = true;
    const eye = { x: me.x, y: me.y, up: me.lift }, changed = cover.step(dt, clock, eye, (x, y) => farFrom(x, y, me, goal), [...blocks].map((b) => ({ i: b.i, j: b.j, ready: Number(ready(b.i, b.j)) === 1 })), uNear.value.z < EVERYWHERE);
    if (changed) mask();
    if (visible || !around.there(me.x, me.y)) around.step(me.x, me.y);
    drawn.step(me.x, me.y, clock);
    if (changed || !thinned || Math.hypot(eye.x - seen.x, eye.y - seen.y, eye.up - seen.up) > STRIDE) { nodes = cover.nodes(eye); seen = eye; thin(); }
    const close = Math.min(2.5, 0.12 + me.lift * 0.012), snow = uSeason.value.x;
    if (Math.abs(camera.near - close) > 0.02 || camera.far !== WORLD * 1.6) { camera.near = close; camera.far = WORLD * 1.6; camera.updateProjectionMatrix(); }
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = (260 - 120 * snow) * (1 - open); scene.fog.far = (1050 - 264 * snow) ** (1 - open) * (CLEAR - SNOWY * snow) ** open; }
    show();
  };
  const height = (x: number, y: number): number | null => {
    const s = around.at(x, y), c = got.heights[0];
    if (s) {
      const u = Math.max(0, Math.min(GROUND - 1.001, (x - s.x - SIDE / 2) / 16 - 0.5)), v = Math.max(0, Math.min(GROUND - 1.001, (y - s.y - SIDE / 2) / 16 - 0.5)), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, o = b * GROUND + a, H = s.high;
      return (H[o] * (1 - p) + H[o + 1] * p) * (1 - q) + (H[o + GROUND] * (1 - p) + H[o + GROUND + 1] * p) * q;
    }
    if (Math.max(Math.abs(x), Math.abs(y)) > c.half) return null;
    const { data, width: n } = c.map.image as { data: Uint16Array; width: number }, u = Math.max(0, Math.min(n - 1.001, (x / (2 * c.half) + 0.5) * n - 0.5)), v = Math.max(0, Math.min(n - 1.001, (y / (2 * c.half) + 0.5) * n - 0.5)), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, z = (i: number, j: number) => THREE.DataUtils.fromHalfFloat(data[j * n + i]);
    return (z(a, b) * (1 - p) + z(a + 1, b) * p) * (1 - q) + (z(a, b + 1) * (1 - p) + z(a + 1, b + 1) * p) * q;
  };
  return { step, group, cover, height, roof: standing(around.at), there: (x: number, y: number) => around.there(x, y) && drawn.settled(), squares: around.all };
};
