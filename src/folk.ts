import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { image, lots, me, sunWay, uni } from "./core";

interface Kind { id: string; bones: number; frames: number; acts: Record<string, [first: number, count: number, fps: number, speed: number]>; tall: number }
interface Way { kind: number; ends: [number, number]; at: Float32Array; far: Float32Array; long: number; open?: boolean }
interface Person { kind: number; x: number; y: number; z: number; face: number; size: number; pace: number; way: number; forth: boolean; s: number; side: number; act: number[] }
interface World { height: (x: number, y: number) => number | null; deck: (x: number, y: number) => number | null; solid: (x: number, y: number) => unknown }
const REACH = 150, NEAR = 26, ROOM = 40, GRID = 64;
const skin = `
attribute vec4 act; attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform float uT;
mat4 boneAt(float b, float row) { ivec2 o = ivec2(int(b + 0.5) * 3, int(row + 0.5)); return transpose(mat4(texelFetch(uBones, o, 0), texelFetch(uBones, o + ivec2(1, 0), 0), texelFetch(uBones, o + ivec2(2, 0), 0), vec4(0.0, 0.0, 0.0, 1.0))); }
mat4 poseAt(float row) { return boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; }
mat4 posed() { float f = uT * act.z + act.w, i = floor(f); return poseAt(act.x + mod(i, act.y)) * (1.0 - f + i) + poseAt(act.x + mod(i + 1.0, act.y)) * (f - i); }`;
const dress = <M extends THREE.Material>(material: M, bones: THREE.Texture, flat: boolean): M => {
  material.customProgramCacheKey = () => `folk${flat}`;
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nploughed = 1.0;");
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uT: uni.uT, uBones: { value: bones }, uSun: { value: sunWay } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${skin}\nuniform vec3 uSun;`).replace("#include <beginnormal_vertex>", "mat4 pose = posed(); vec3 objectNormal = mat3(pose) * normal;")
      .replace("#include <begin_vertex>", `vec3 transformed = (pose * vec4(position, 1.0)).xyz;${flat ? "vec4 there = instanceMatrix * vec4(transformed, 1.0); float up = max(0.0, there.y - instanceMatrix[3].y); there.xz -= uSun.xz / uSun.y * up; there.y = instanceMatrix[3].y + 0.035; transformed = (inverse(instanceMatrix) * there).xyz;" : ""}`);
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
export const folk = async (scene: THREE.Scene, world: World) => {
  const [list, raw] = await Promise.all([fetch("/models/folk/index.json").then((r) => r.json() as Promise<Kind[]>), fetch("/walks").then((r) => r.json() as Promise<number[][]>)]);
  const ways: Way[] = [], meets = new Map<number, number[]>(), near = new Map<string, Set<number>>(), chance = lots(Math.floor(Math.random() * 1e9) + 7), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const [kind, a, b, ...xy] of raw) {
    const n = xy.length / 2, far = new Float32Array(n), me2 = ways.length;
    for (let k = 1; k < n; k += 1) far[k] = far[k - 1] + Math.hypot(xy[k * 2] - xy[k * 2 - 2], xy[k * 2 + 1] - xy[k * 2 - 1]);
    for (const e of [a, b]) meets.set(e, [...(meets.get(e) ?? []), me2]);
    for (let s = 0; s <= far[n - 1] + 12; s += 24) { const k = Math.min(n - 1, far.findIndex((f) => f >= s) < 0 ? n - 1 : far.findIndex((f) => f >= s)), cell = `${Math.floor(xy[k * 2] / GRID)},${Math.floor(xy[k * 2 + 1] / GRID)}`; near.set(cell, (near.get(cell) ?? new Set()).add(me2)); }
    ways.push({ kind, ends: [a, b], at: new Float32Array(xy), far, long: far[n - 1] });
  }
  const spot = (w: Way, s: number): [x: number, y: number, dx: number, dy: number] => {
    let k = 1;
    while (k < w.far.length - 1 && w.far[k] < s) k += 1;
    const ax = w.at[k * 2 - 2], ay = w.at[k * 2 - 1], l = w.far[k] - w.far[k - 1] || 1, dx = (w.at[k * 2] - ax) / l, dy = (w.at[k * 2 + 1] - ay) / l, t = Math.max(0, Math.min(l, s - w.far[k - 1]));
    return [ax + dx * t, ay + dy * t, dx, dy];
  };
  const clear = (w: Way) => {
    if (w.kind === 3 && !me.dream) return false;
    if (w.open !== undefined) return w.open;
    let bad = 0, n = 0;
    for (let s = 0; s <= w.long; s += 2) { const [x, y] = spot(w, s); if (world.height(x, y) === null) return false; n += 1; if (world.solid(x, y)) bad += 1; }
    return (w.open = bad / n < 0.15);
  };
  const looks = list.map(() => null as null | { near: THREE.InstancedMesh; far: THREE.InstancedMesh; shade: THREE.InstancedMesh });
  const dressed = async (kind: Kind, k: number) => {
    const [map, bones, ...shapes] = await Promise.all([image(`/models/folk/${kind.id}.webp`, true) as Promise<THREE.Texture>, fetch(`/models/folk/${kind.id}.bones`).then((r) => r.arrayBuffer()), loader.loadAsync(`/models/folk/${kind.id}-near.glb`), loader.loadAsync(`/models/folk/${kind.id}-far.glb`)]);
    map.flipY = false;
    map.needsUpdate = true;
    const table = new THREE.DataTexture(new Uint16Array(bones), kind.bones * 3, kind.frames, THREE.RGBAFormat, THREE.HalfFloatType);
    table.needsUpdate = true;
    const body = dress(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.86, side: THREE.DoubleSide }), table, false), dark = dress(new THREE.ShadowMaterial({ color: 0x0b1420, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }), table, true);
    const [close, away] = shapes.map(({ scene: s }) => {
      let g = new THREE.BufferGeometry();
      s.traverse((o) => { if (o instanceof THREE.Mesh) g = o.geometry; });
      g.setAttribute("joints", g.getAttribute("skinIndex"));
      g.setAttribute("shares", g.getAttribute("skinWeight"));
      g.deleteAttribute("skinIndex");
      g.deleteAttribute("skinWeight");
      return g;
    });
    const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const own = g.clone(), mesh = new THREE.InstancedMesh(own, m, ROOM);
      own.setAttribute("act", new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    looks[k] = { near: many(close, body), far: many(away, body), shade: many(away, dark) };
  };
  list.forEach((kind, k) => { setTimeout(() => { dressed(kind, k).catch((e) => { console.warn("no person", kind.id, String(e)); }); }, k * 60); });
  const people: Person[] = [], act = (kind: number, name: string, pace = 0): number[] => { const [first, count, fps, speed] = list[kind].acts[name]; return [first, count, speed ? fps * pace / speed : fps * (0.9 + chance() * 0.2), chance() * count]; };
  const find = (close: boolean): Way | null => {
    for (let k = 0; k < 24; k += 1) {
      const a = chance() * Math.PI * 2, r = close ? 6 + chance() * REACH * 0.9 : REACH * (0.6 + chance() * 0.38), here = near.get(`${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`);
      if (!here?.size) continue;
      const w = ways[[...here][Math.floor(chance() * here.size)]];
      if (w.long > 1 && w.kind !== 2 && clear(w)) return w;
    }
    return null;
  };
  const arrive = (close: boolean) => {
    const w = find(close), kind = Math.floor(chance() * list.length);
    if (!w) return;
    const s = chance() * w.long, [x, y, dx, dy] = spot(w, s), z = world.deck(x, y) ?? world.height(x, y), far = Math.hypot(x - me.x, y - me.y);
    if (z === null || far > REACH || far < 5 || world.solid(x, y)) return;
    const size = 0.94 + chance() * 0.1, way = ways.indexOf(w), wide = w.kind === 3 ? 3.2 : w.kind === 1 ? 2 : 0.55;
    if (chance() < (me.dream ? 0.34 : 0.16) && w.long > 5) {
      const many = 1 + Math.floor(chance() * 2.6), off = (chance() < 0.5 ? -1 : 1) * (wide + 0.5), cx = x - dy * off, cy = y + dx * off, turn = chance() * 6.28;
      for (let k = 0; k < many; k += 1) {
        const a = turn + k * 6.28 / many, r = many === 1 ? 0 : 0.42 + many * 0.09, px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r, other = (kind + k * 7) % list.length;
        if (!world.solid(px, py)) people.push({ kind: other, x: px, y: py, z: world.deck(px, py) ?? world.height(px, py) ?? z, face: a + Math.PI + (chance() - 0.5) * 0.3, size, pace: 0, way, forth: true, s, side: 0, act: act(other, many === 1 ? (chance() < 0.6 ? "phone" : "stand") : k === 0 ? "talk" : "hear") });
      }
      return;
    }
    const pace = (0.95 + chance() * 0.5) * size, forth = chance() < 0.5, one: Person = { kind, x, y, z, face: Math.atan2(dy, dx) + (forth ? 0 : Math.PI), size, pace, way, forth, s: forth ? s : w.long - s, side: (0.15 + chance() * 0.85) * wide, act: act(kind, "walk", pace / size) };
    people.push(one);
    if (chance() < 0.3) { const mate = (kind + 5) % list.length; people.push({ ...one, kind: mate, side: one.side - 0.75, act: act(mate, "walk", pace / size) }); }
  };
  const next = (p: Person) => {
    const w = ways[p.way], end = w.ends[p.forth ? 1 : 0], [, , dx, dy] = spot(w, p.forth ? w.long : 0), sign = p.forth ? 1 : -1;
    let best = -9, to = p.way, forth = !p.forth;
    for (const k of meets.get(end) ?? []) {
      const o = ways[k];
      if (k === p.way || o.kind === 2 || !clear(o)) continue;
      const out = o.ends[0] === end, [, , ex, ey] = spot(o, out ? 0 : o.long), straight = (ex * dx + ey * dy) * sign * (out ? 1 : -1), worth = straight + chance() * 1.7;
      if (worth > best) { best = worth; to = k; forth = out; }
    }
    p.s = Math.max(0, p.s - w.long);
    p.way = to;
    p.forth = forth;
  };
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let filled = 0, dream = me.dream;
  const step = (dt: number) => {
    if (dream !== me.dream) { dream = me.dream; filled = 0; }
    const want = me.lift > 90 ? 0 : me.dream ? 210 : 95;
    for (let k = people.length - 1; k >= 0; k -= 1) { const p = people[k], far = Math.hypot(p.x - me.x, p.y - me.y); if (far > REACH * 1.12 || (people.length > want * 1.15 && far > 45) || (!me.dream && ways[p.way].kind === 3)) people.splice(k, 1); }
    for (let k = 0; k < 6 && people.length < want; k += 1) arrive(filled < want * 1.5);
    if (filled < want * 1.5) filled += 6;
    const heads = Math.cos(me.look), sides = Math.sin(me.look);
    for (const l of looks) if (l) l.near.count = l.far.count = l.shade.count = 0;
    for (const p of people) {
      if (p.pace) {
        let w = ways[p.way], gx = 0, gy = 0;
        for (let tries = 0; tries < 12; tries += 1) {
          const [x, y, dx, dy] = spot(w, p.forth ? p.s : w.long - p.s), sign = p.forth ? 1 : -1;
          gx = x + dy * sign * p.side - p.x;
          gy = y - dx * sign * p.side - p.y;
          if (gx * gx + gy * gy > 1.1) break;
          p.s += 0.35;
          if (p.s > w.long) { next(p); w = ways[p.way]; }
        }
        const far = Math.hypot(gx, gy) || 1;
        gx /= far;
        gy /= far;
        const push = (x: number, y: number, room: number, force: number) => { const a = p.x - x, b = p.y - y, d = Math.hypot(a, b); if (d > 0.01 && d < room) { const f = (room - d) / room * force; gx += (a / d) * f - (b / d) * f * 0.5; gy += (b / d) * f + (a / d) * f * 0.5; } };
        if (me.lift < 3) push(me.x, me.y, 1.7, 2.4);
        for (const o of people) if (o !== p && Math.abs(o.x - p.x) < 0.9 && Math.abs(o.y - p.y) < 0.9) push(o.x, o.y, o.pace ? 0.65 : 0.9, 1.3);
        const goal = Math.atan2(gy, gx), left = Math.atan2(Math.sin(goal - p.face), Math.cos(goal - p.face));
        p.face += Math.max(-2.8 * dt, Math.min(2.8 * dt, left));
        const go = p.pace * dt * (Math.abs(left) > 1.2 ? 0.35 : 1);
        p.x += Math.cos(p.face) * go;
        p.y += Math.sin(p.face) * go;
        const ground = world.height(p.x, p.y), deck = world.deck(p.x, p.y), z = deck !== null && (ground === null || Math.abs(deck - p.z) < Math.abs(ground - p.z)) ? deck : ground;
        if (z !== null) p.z += (z - p.z) * Math.min(1, dt * 10);
      }
      const look = looks[p.kind], ex = p.x - me.x, ey = p.y - me.y, far = Math.hypot(ex, ey);
      if (!look || (far > 6 && (ex * heads + ey * sides) / far < 0.25)) continue;
      place.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
      for (const m of [far + me.lift < NEAR ? look.near : look.far, far < 70 ? look.shade : null]) if (m && m.count < ROOM) { m.setMatrixAt(m.count, place); m.geometry.attributes.act.setXYZW(m.count, p.act[0], p.act[1], p.act[2], p.act[3]); m.count += 1; }
    }
    for (const l of looks) if (l) for (const m of [l.near, l.far, l.shade]) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.act.needsUpdate = true; } }
  };
  return { step, people };
};
