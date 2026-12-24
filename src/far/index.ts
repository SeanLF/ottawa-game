import * as THREE from "three";
import { FORGET, me } from "../core";
import { EVERYWHERE, uNear } from "../nearby";
import { farFrom, type Spot } from "../reach";
import { uSeason } from "../season";
import { covering, type Node, WORLD } from "./cover";
import { FIELDS, files, type Sector } from "./files";
import { looks, ROW, uCells, uSprout, uThin } from "./look";

interface Drawn { i: number; j: number }
type Ready = (i: number, j: number) => boolean | number;
const GRID = 8, CELLS = 128, MOST = 6000, STRIDE = 12, OPENING = 2.5, SOWN = 0.25, CLEAR = 27000, SNOWY = 11000, PIXEL = 0.0011, STREET = 12, STEPS = [3, 6, 12, 24], WOODS = 12288, CROWN = [[-0.36, -0.12], [0.36, -0.12], [0.5, 0.42], [0.32, 0.84], [0, 1], [-0.32, 0.86], [-0.5, 0.4]];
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
const boxOf = (): THREE.BufferGeometry => {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), { position, normal } = box.attributes, seen = [...Array(position.count).keys()].filter((k) => normal.getX(k) + normal.getY(k) + normal.getZ(k) > 0.5), out = new THREE.BufferGeometry();
  for (const [name, a] of [["position", position], ["normal", normal]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(seen.flatMap((k) => [a.getX(k), a.getY(k), a.getZ(k)]), 3));
  return out.setIndex([0, 4, 8].flatMap((o) => [o, o + 2, o + 1, o + 2, o + 3, o + 1]));
};
const sectorOf = ([x0, y0, x1, y1, z0, z1, start, count]: Sector, all: Float32Array, box: THREE.BufferGeometry): THREE.InstancedBufferGeometry => {
  const g = new THREE.InstancedBufferGeometry(), data = new THREE.InstancedInterleavedBuffer(all.slice(start * FIELDS, (start + count) * FIELDS), FIELDS);
  for (const name of ["position", "normal"]) g.setAttribute(name, box.attributes[name]);
  g.setIndex(box.index);
  ["spot", "tall", "turn"].forEach((name, k) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 4, k * 4)));
  g.instanceCount = count;
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, z0, -y1), new THREE.Vector3(x1, z1, -y0));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
};

export const far = async (scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer) => {
  const got = await files(), { ground, house, tree } = looks(got), cover = covering(FORGET), state = new Uint8Array(CELLS * CELLS * 4), cells = new THREE.DataTexture(state, CELLS, CELLS);
  for (const c of [...got.heights, got.canopy, got.ways, ...got.photos]) renderer.initTexture(c.map);
  cells.needsUpdate = true;
  uCells.value = cells;
  const node = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage), sheet = patchOf(), land = new THREE.Mesh(sheet, ground), crowns = clumpsOf(), woods = new THREE.Mesh(crowns, tree), group = new THREE.Group(), box = boxOf();
  sheet.setAttribute("node", node);
  crowns.setAttribute("node", node);
  land.frustumCulled = woods.frustumCulled = false;
  const towns = got.sectors.map((s) => ({ s, mesh: new THREE.Mesh(sectorOf(s, got.houses, box), house) }));
  group.add(land, woods, ...towns.map((t) => t.mesh));
  for (const m of group.children) m.renderOrder = 7;
  group.visible = false;
  scene.add(group);
  let nodes: Node[] = [], seen = { x: 1e9, y: 1e9, up: 1e9 }, open = 0, clock = 0, shown = 0;
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), ball = new THREE.Sphere();
  const mask = (): void => {
    state.fill(0);
    for (const c of cover.cells.values()) {
      const x = c.i + CELLS / 2, y = c.j + CELLS / 2;
      if (x < 0 || y < 0 || x >= CELLS || y >= CELLS) continue;
      state[(y * CELLS + x) * 4] = Math.round(c.share * 255);
      state[(y * CELLS + x) * 4 + 1] = 255;
    }
    cells.needsUpdate = true;
  };
  const show = (): void => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    for (const wooded of [true, false]) {
      for (const { x, y, size } of nodes) {
        if ((Math.max(Math.abs(x + size / 2), Math.abs(y + size / 2)) < WOODS + size / 2) !== wooded) continue;
        ball.center.set(x + size / 2, 100, -(y + size / 2));
        ball.radius = size * 0.71 + (size > 1024 ? 360 : 120);
        if (n < MOST && frustum.intersectsSphere(ball)) { node.setXYZ(n, x, y, size); n += 1; }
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
    for (const { s: [x0, y0, x1, y1, , , , count, over], mesh } of towns) {
      const away = Math.hypot(Math.max(x0 - me.x, 0, me.x - x1), Math.max(y0 - me.y, 0, me.y - y1)), k = STEPS.findLastIndex((v) => v < away * uThin.value), n = k < 0 ? count : over[k];
      (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      mesh.visible = n > 0;
    }
  };
  const step = (dt: number, blocks: Iterable<Drawn>, goal: Spot | null, ready: Ready, visible = true): void => {
    clock += dt;
    if (visible) shown += dt;
    if (uSprout.value < EVERYWHERE) uSprout.value = shown < SOWN ? 0 : Math.min(EVERYWHERE, uSprout.value + dt * (180 + uSprout.value * 2.6));
    open = Math.min(1, open + dt / OPENING);
    group.visible = true;
    const eye = { x: me.x, y: me.y, up: me.lift }, changed = cover.step(dt, clock, eye, (x, y) => farFrom(x, y, me, goal), [...blocks].map((b) => ({ i: b.i, j: b.j, ready: Number(ready(b.i, b.j)) === 1 })), uNear.value.z < EVERYWHERE);
    if (changed) mask();
    if (changed || Math.hypot(eye.x - seen.x, eye.y - seen.y, eye.up - seen.up) > STRIDE) { nodes = cover.nodes(eye); seen = eye; thin(); }
    const close = Math.min(2.5, 0.12 + me.lift * 0.012), snow = uSeason.value.x;
    if (Math.abs(camera.near - close) > 0.02 || camera.far !== WORLD * 1.6) { camera.near = close; camera.far = WORLD * 1.6; camera.updateProjectionMatrix(); }
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = (260 - 120 * snow) * (1 - open); scene.fog.far = (1050 - 264 * snow) ** (1 - open) * (CLEAR - SNOWY * snow) ** open; }
    show();
  };
  const height = (x: number, y: number): number | null => {
    const c = got.heights.find(({ half }) => Math.abs(x) < half && Math.abs(y) < half);
    if (!c) return null;
    const { data, width: n } = c.map.image as { data: Uint16Array; width: number }, u = Math.max(0, Math.min(n - 1.001, (x / (2 * c.half) + 0.5) * n - 0.5)), v = Math.max(0, Math.min(n - 1.001, (y / (2 * c.half) + 0.5) * n - 0.5)), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, z = (i: number, j: number) => THREE.DataUtils.fromHalfFloat(data[j * n + i]);
    return (z(a, b) * (1 - p) + z(a + 1, b) * p) * (1 - q) + (z(a, b + 1) * (1 - p) + z(a + 1, b + 1) * p) * q;
  };
  return { step, group, cover, height };
};
