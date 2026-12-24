import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bodies, type Kind } from "./bodies";
import { beacons, TURN } from "./beacons";
import { lots, me, sunWay, uni } from "./core";
import { berth, due, hold, type Machine } from "./plough";
import { beside, drives, trimmed } from "./roads";
import * as steer from "./steer";
import rules from "./traffic.json";
import type { Box } from "./transit/sight";
import { flow, layers } from "./world";

interface Way { ends: [number, number]; lanes: [forth: number, back: number]; wide: number; pace: number; rank: number; up: boolean; bike: number; at: number[]; far: number[]; long: number }
type Fleet = "cars" | "bikes" | "buses" | "ploughs";
interface Rule { accelerate: number; brake: number; gap: number; headway: number; pace?: number; turn?: number }
interface Yard { list: Machine[]; cars: THREE.BatchedMesh; shade: THREE.BatchedMesh; shapeAt: number[]; shadeAt: number[]; slots: number[] }
interface Crew { route: [way: number, forth: boolean][]; gang: Ride[] }
interface Path { at: number[]; up: number[]; far: number[]; pace: number[] }
export interface Ride { fleet: Fleet; kind: number; path: Path; s: number; v: number; way: number; forth: boolean; lane: number; paint: THREE.Color; front: number; rear: number; wide: number; gap: number; lead: number; wait: number; brave: number; x: number; y: number; z: number; dx: number; dy: number; pedal: number; draw: number; look: number; yard: Yard | null; crew: Crew | null; leg: number; file: number; off: number; goal: number }
interface Ground { solid: (x: number, y: number) => boolean; posts: (x: number, y: number, room: number) => { x: number; y: number; r: number }[]; height: (x: number, y: number) => number | null; deck: (x: number, y: number) => number | null; people: () => { x: number; y: number }[]; buses?: () => Box[]; swept?: (who: object, x: number, y: number, dx: number, dy: number, wide: number, when: number) => void }
const REACH = 300, NEAR = 55, GRID = 64, CELL = 5, MOST = 180, AHEAD = 42;
const lane = (w: Way, forth: boolean, n: number, bike: boolean) => { const [f, b] = w.lanes, total = (f + b) * w.wide, [mine, other] = forth ? [f, b] : [b, f]; return bike ? (w.bike === 2 ? w.wide / 2 : total / 2 - 0.75) : (Math.min(n, mine - 1) + 0.5 + other) * w.wide - total / 2; };
const paintwork = (own: boolean, lit: boolean) => {
  const m = own ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }) : new THREE.ShadowMaterial({ color: 0x0b1420, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  m.customProgramCacheKey = () => `ride${own}${lit}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uT: uni.uT, uSun: { value: sunWay } });
    if (own) {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vBrake;").replace("#include <color_vertex>", "vColor = color; vec4 mine = getBatchingColor(getIndirectIndex(gl_DrawID)); if (abs(color.a - 0.5) < 0.1) vColor.rgb *= mine.rgb; vBrake = mine.a;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vBrake;").replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb; float kind = vColor.a; ploughed = 0.72;")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = abs(kind - 0.25) < 0.1 ? 0.06 : abs(kind - 0.5) < 0.1 ? 0.3 : 0.7;")
        .replace("#include <emissivemap_fragment>", "if (kind > 0.95) totalEmissiveRadiance += vec3(1.0, 0.03, 0.02) * (0.25 * uNight + 1.3 * vBrake); else if (kind > 0.68) totalEmissiveRadiance += vec3(1.0, 0.92, 0.78) * (0.15 + 2.6 * uNight);");
      if (lit) s.fragmentShader = s.fragmentShader.replace("varying float vBrake;", `varying float vBrake; uniform float uT; ${TURN}`).replace("if (kind > 0.95)", "if (abs(kind - 0.376) < 0.02) totalEmissiveRadiance += vec3(1.0, 0.36, 0.01) * (0.5 + 1.6 * pow(0.5 + 0.5 * sin(turnAt(1.0)), 4.0)); else if (kind > 0.95)");
    } else {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uSun;").replace("#include <begin_vertex>", "vec3 transformed = vec3(position); { mat3 own = mat3(getBatchingMatrix(getIndirectIndex(gl_DrawID))); vec3 low = transpose(own) * uSun; float up = max(0.0, transformed.y); transformed.xz -= low.xz / max(low.y, 0.08) * up; transformed.y = 0.03; }");
      s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
    }
  };
  return m;
};
const chosen = <T extends string>(table: Record<T, number>, toss: number): T => { const all = Object.entries(table) as [T, number][]; let left = toss * all.reduce((a, [, n]) => a + n, 0); for (const [k, n] of all) { left -= n; if (left <= 0) return k; } return all[0][0]; };

export const traffic = async (scene: THREE.Scene, world: Ground) => {
  const json = <T>(url: string) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json() as Promise<T>; });
  const [net, list, riders] = await Promise.all([drives(), json<Machine[]>("/models/rides/index.json?2"), json<Kind[]>("/models/folk/riders.json")]);
  const chance = lots(Math.floor(Math.random() * 1e9) + 3), arms = new Map<number, number[]>(), near = new Map<string, Set<number>>(), signs = new Map<string, number[]>();
  const ways: Way[] = net.ways.map(([a, b, f, back, wide, kmh, rank, up, bike, ...at], me2) => {
    const far = [0];
    for (let k = 2; k < at.length; k += 2) far.push(far[far.length - 1] + Math.hypot(at[k] - at[k - 2], at[k + 1] - at[k - 1]));
    for (const e of [a, b]) arms.set(e, [...(arms.get(e) ?? []), me2]);
    for (let k = 1; k < far.length; k += 1) for (let s = far[k - 1]; s <= far[k]; s += 24) { const t = (s - far[k - 1]) / (far[k] - far[k - 1] || 1), cell = `${Math.floor((at[k * 2 - 2] + (at[k * 2] - at[k * 2 - 2]) * t) / GRID)},${Math.floor((at[k * 2 - 1] + (at[k * 2 + 1] - at[k * 2 - 1]) * t) / GRID)}`; near.set(cell, (near.get(cell) ?? new Set()).add(me2)); }
    return { ends: [a, b], lanes: [f, back], wide, pace: kmh / 3.6, rank, up: up === 1, bike, at, far, long: far[far.length - 1] };
  });
  net.lights.forEach(([x, y, r], k) => { for (let i = Math.floor((x - r) / GRID); i <= Math.floor((x + r) / GRID); i += 1) for (let j = Math.floor((y - r) / GRID); j <= Math.floor((y + r) / GRID); j += 1) signs.set(`${i},${j}`, [...(signs.get(`${i},${j}`) ?? []), k]); });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), garage = async (all: Machine[], most: number, lit: boolean): Promise<Yard> => {
    const shapes = await Promise.all(all.flatMap((c) => ["near", "far"].map((t) => loader.loadAsync(`/models/rides/${c.id}-${t}.glb?2`)))), geometry = shapes.map(({ scene: s }) => { let g = new THREE.BufferGeometry(), at = new THREE.Matrix4(); s.updateMatrixWorld(true); s.traverse((o) => { if (o instanceof THREE.Mesh) { g = o.geometry; at = o.matrixWorld; } }); return { g, at }; });
    const plain = geometry.map(({ g, at }) => { const out = new THREE.BufferGeometry(); for (const name of ["position", "normal", "color"]) { const a = g.getAttribute(name), size = name === "color" ? 4 : 3, own = new Float32Array(a.count * size); for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) own[k * size + q] = a.getComponent(k, q); out.setAttribute(name, new THREE.BufferAttribute(own, size)); } out.setIndex(g.getIndex()); return out.applyMatrix4(at); });
    const total = (pick: (g: THREE.BufferGeometry) => number) => plain.reduce((a, g) => a + pick(g), 0), bed = (own: boolean) => { const m = new THREE.BatchedMesh(most, total((g) => g.attributes.position.count), total((g) => g.getIndex()?.count ?? 0), paintwork(own, lit)); m.sortObjects = false; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; };
    const cars = bed(true), shade = bed(false), shapeAt = plain.map((g) => cars.addGeometry(g)), shadeAt = plain.map((g) => shade.addGeometry(g)), slots: number[] = [];
    shade.renderOrder = 3;
    for (let k = 0; k < most; k += 1) { cars.addInstance(shapeAt[0]); shade.addInstance(shadeAt[1]); cars.setVisibleAt(k, false); shade.setVisibleAt(k, false); cars.setColorAt(k, new THREE.Vector4(1, 1, 1, 0) as unknown as THREE.Color); slots.push(k); }
    return { list: all, cars, shade, shapeAt, shadeAt, slots };
  };
  const street = await garage(list, MOST, false), flashes = beacons(scene);
  let depot: Yard | null = null, asked = false, fresh = 160;
  const beam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, uniforms: { uNight: uni.uNight }, vertexShader: "varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uNight; varying vec2 p; void main() { float along = p.y + 0.5, side = abs(p.x) * 2.0; float a = smoothstep(0.0, 0.12, along) * pow(1.0 - along, 1.6) * smoothstep(1.0, 0.1, side / (0.45 + 0.55 * along)); gl_FragColor = vec4(vec3(1.0, 0.88, 0.70) * a * 0.42 * uNight, 1.0); }" }), MOST);
  beam.frustumCulled = false;
  beam.renderOrder = 12;
  scene.add(beam);
  const riding = bodies(scene, riders), rides: Ride[] = [], discs = new Map<number, number[]>(), store: { x: number; y: number; r: number; who: Ride | Box | null }[] = [];
  const key = (i: number, j: number) => ((i + 4096) << 13) | (j + 4096);
  const lay = (x: number, y: number, r: number, who: Ride | Box | null) => { const k = key(Math.floor(x / CELL), Math.floor(y / CELL)), old = discs.get(k); if (old) old.push(store.length); else discs.set(k, [store.length]); store.push({ x, y, r, who }); };
  const push = (p: Path, x: number, y: number, up: number, pace: number) => { const n = p.far.length; if (n) { const d = Math.hypot(x - p.at[n * 2 - 2], y - p.at[n * 2 - 1]); if (d < 0.05) return; p.far.push(p.far[n - 1] + d); } else p.far.push(0); p.at.push(x, y); p.up.push(up); p.pace.push(pace); };
  const track = (w: Way, forth: boolean, n: number, bike: boolean) => { const line: number[] = []; if (forth) line.push(...w.at); else for (let k = w.at.length - 2; k >= 0; k -= 2) line.push(w.at[k], w.at[k + 1]); const ends = forth ? w.ends : [w.ends[1], w.ends[0]]; return trimmed(beside(line, lane(w, forth, n, bike)), net.trim[ends[0]], net.trim[ends[1]]); };
  const join = (p: Path, line: number[], w: Way, { pace: top = Infinity, turn: bendy = top }: Rule) => {
    const n = p.far.length, pace = Math.min(w.pace, top), up = w.up ? 1 : 0;
    if (n > 1) {
      const ax = p.at[n * 2 - 2], ay = p.at[n * 2 - 1], bx = line[0], by = line[1], ux = ax - p.at[n * 2 - 4], uy = ay - p.at[n * 2 - 3], vx = line[2] - bx, vy = line[3] - by, lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1, bend = (ux * vy - uy * vx) / lu / lv, gap = Math.hypot(bx - ax, by - ay);
      if (gap > 0.6) {
        const t = Math.abs(bend) > 0.2 ? ((bx - ax) * vy - (by - ay) * vx) / (ux * vy - uy * vx) : -1, cx = t > 0 && t * lu < gap * 1.6 ? ax + ux * t : (ax + bx) / 2, cy = t > 0 && t * lu < gap * 1.6 ? ay + uy * t : (ay + by) / 2, steps = Math.max(2, Math.ceil(gap / 1.6)), turn = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / lu / lv))), slow = turn > 0.35 ? bendy : pace;
        for (let k = 1; k < steps; k += 1) { const f = k / steps, g = 1 - f; push(p, g * g * ax + 2 * g * f * cx + f * f * bx, g * g * ay + 2 * g * f * cy + f * f * by, up, slow); }
      }
    }
    for (let k = 0; k < line.length; k += 2) push(p, line[k], line[k + 1], up, pace);
  };
  const extend = (r: Ride): boolean => {
    const w = ways[r.way], bike = r.fleet === "bikes", node = w.ends[r.forth ? 1 : 0], n = r.path.far.length, hx = r.path.at[n * 2 - 2] - r.path.at[n * 2 - 4], hy = r.path.at[n * 2 - 1] - r.path.at[n * 2 - 3], lh = Math.hypot(hx, hy) || 1;
    let best = -9, to = -1, forth = true;
    const set = r.crew?.route[r.leg + 1];
    if (set) [to, forth] = set; else for (const k of arms.get(node) ?? []) {
      const o = ways[k];
      if (k === r.way || (bike ? !o.bike : o.rank < 0)) continue;
      const out = o.ends[0] === node;
      if (!o.lanes[out ? 0 : 1]) continue;
      const m = o.at.length, ex = out ? o.at[2] - o.at[0] : o.at[m - 4] - o.at[m - 2], ey = out ? o.at[3] - o.at[1] : o.at[m - 3] - o.at[m - 1], straight = (hx * ex + hy * ey) / lh / (Math.hypot(ex, ey) || 1);
      if (straight < -0.75) continue;
      const worth = straight * 1.5 + chance() * 1.1 + (bike ? (o.bike === 2 ? 0.9 : -0.1 * o.rank) : o.rank * 0.22) - (r.crew && o.rank < rules.ploughs.rank ? 2 : 0);
      if (worth > best) { best = worth; to = k; forth = out; }
    }
    if (to < 0) return false;
    if (r.crew) { if (!set) r.crew.route.push([to, forth]); r.leg += 1; }
    r.way = to;
    r.forth = forth;
    r.lane = r.crew ? berth(ways[to].lanes[forth ? 0 : 1], r.file) : Math.min(r.lane, Math.max(0, ways[to].lanes[forth ? 0 : 1] - 1));
    join(r.path, track(ways[to], forth, r.lane, bike), ways[to], rules[r.fleet]);
    return true;
  };
  const spot = (p: Path, s: number, from = 1) => { let k = from; while (k < p.far.length - 1 && p.far[k] < s) k += 1; const l = p.far[k] - p.far[k - 1] || 1, t = (s - p.far[k - 1]) / l; return { k, x: p.at[k * 2 - 2] + (p.at[k * 2] - p.at[k * 2 - 2]) * t, y: p.at[k * 2 - 1] + (p.at[k * 2 + 1] - p.at[k * 2 - 1]) * t, dx: (p.at[k * 2] - p.at[k * 2 - 2]) / l, dy: (p.at[k * 2 + 1] - p.at[k * 2 - 1]) / l, up: p.up[k] === 1, pace: p.pace[k] }; };
  const height = (x: number, y: number, up: boolean) => (up ? world.deck(x, y) : null) ?? world.height(x, y);
  const free = (x: number, y: number, r: number) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j += 1) for (const k of discs.get(key(i, j)) ?? []) if (Math.hypot(store[k].x - x, store[k].y - y) < r + store[k].r) return false; return true; };
  const arrive = (fleet: "cars" | "bikes" | "ploughs", early: boolean) => {
    const bike = fleet === "bikes", rule = rules[fleet], yard = bike ? null : fleet === "ploughs" ? depot : street, reach = bike ? 190 : REACH, crews = fleet === "ploughs" ? rules.ploughs : null;
    for (let tries = 0; tries < 10; tries += 1) {
      const a = chance() * Math.PI * 2, r = early ? 10 + chance() * (crews?.first ?? reach) : reach * (0.72 + chance() * 0.26), here = near.get(`${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`);
      if (!here?.size) continue;
      const way = [...here][Math.floor(chance() * here.size)], w = ways[way], forth = w.lanes[1] ? chance() < 0.5 : true;
      if ((bike ? !w.bike || (w.bike === 1 && chance() < 0.5) : crews ? w.rank < crews.rank : w.rank < 0 || chance() > 0.25 + w.rank * 0.2) || w.long < 14) continue;
      const count = w.lanes[forth ? 0 : 1], size = crews ? Math.min(count, Number(chosen(crews.teams, chance()))) : 1, crew: Crew | null = crews && { route: [[way, forth]], gang: [] }, along = chance() * 0.9, made: Ride[] = [];
      const id = chosen(rule.kinds as Record<string, number>, chance()), kind = bike ? riders.findIndex((q) => q.id === id) : yard?.list.findIndex((q) => q.id === id) ?? -1, car = yard?.list[kind], paint = new THREE.Color("paints" in rule ? chosen(rule.paints as Record<string, number>, chance()) : "#ffffff");
      if (kind < 0 || (yard && yard.slots.length < size)) return;
      for (let q = 0; q < size; q += 1) {
        const file = size - 1 - q, n = crew ? berth(count, file) : Math.floor(chance() * count), path: Path = { at: [], up: [], far: [], pace: [] };
        join(path, track(w, forth, n, bike), w, rule);
        const s = path.far.length < 2 ? -1 : along * path.far[path.far.length - 1] - q * (crews?.stagger ?? 0);
        if (s < 0) break;
        const p = spot(path, s), far = Math.hypot(p.x - me.x, p.y - me.y), z = height(p.x, p.y, p.up);
        if (z === null || far > reach || (far < 14 && me.lift < 20) || !free(p.x, p.y, bike ? 3 : 8)) break;
        made.push({ fleet, kind, path, s, v: p.pace * 0.7, way, forth, lane: n, paint, front: car?.front ?? 1, rear: car?.rear ?? -1, wide: car ? Math.min(car.wide, 2.75) - 0.3 : 0.6, gap: 99, lead: 0, wait: 0, brave: 0, x: p.x, y: p.y, z, dx: p.dx, dy: p.dy, pedal: chance() * 20, draw: -1, look: Math.floor(chance() * 4), yard, crew, leg: 0, file, off: 0, goal: 0 });
      }
      if (made.length < size) continue;
      crew?.gang.push(...made);
      for (const one of made) { if (yard) one.draw = yard.slots.pop() ?? -1; rides.push(one); lay(one.x, one.y, 2, one); if (crew) for (let d = 0; d < one.s; d += 2) { const q = spot(one.path, d); clear2(one, q.x, q.y, q.dx, q.dy, (one.s - d) / 6); } }
      return;
    }
  };
  const green = (k: number, dx: number, dy: number, t: number) => { const [, , , axis] = net.lights[k], { main, cross, clear } = rules.lights, on = (t + k * 17.3) % (main + cross + clear * 2); return Math.abs(dx * Math.cos(axis) + dy * Math.sin(axis)) > 0.7 ? on < main : on > main + clear && on < main + clear + cross; };
  const see = (r: Ride, t: number) => {
    const p = r.path, from = r.s + r.front, end = Math.min(AHEAD, 7 + r.v * 2.6), inside = new Set<number>(), nose = spot(p, from);
    r.gap = 99;
    r.lead = 0;
    for (const k of signs.get(`${Math.floor(nose.x / GRID)},${Math.floor(nose.y / GRID)}`) ?? []) { const [x, y, q] = net.lights[k]; if (Math.hypot(nose.x - x, nose.y - y) < q) inside.add(k); }
    for (let d = 0.8, k = nose.k; d <= end; d += 1.7) {
      const at = spot(p, from + d, k);
      k = at.k;
      for (const l of signs.get(`${Math.floor(at.x / GRID)},${Math.floor(at.y / GRID)}`) ?? []) { const [x, y, q] = net.lights[l]; if (!inside.has(l) && Math.hypot(at.x - x, at.y - y) < q) { inside.add(l); if (!green(l, nose.dx, nose.dy, t) && d > r.v * r.v / 9) { r.gap = Math.max(0.1, d - 0.8); return; } } }
      for (let i = -1; i < 2; i += 1) for (let j = -1; j < 2; j += 1) for (const q of discs.get(key(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j)) ?? []) {
        const o = store[q];
        const mate = o.who && "crew" in o.who ? o.who : null;
        if (o.who === r || (mate && r.crew && mate.crew === r.crew && r.crew.gang.indexOf(mate) > r.crew.gang.indexOf(r))) continue;
        const ex = o.x - at.x, ey = o.y - at.y, side = Math.abs(ex * at.dy - ey * at.dx), along = ex * at.dx + ey * at.dy;
        if (Math.abs(along) > 1.7 || side > o.r + r.wide / 2 + (o.who ? 0.15 : 0.5)) continue;
        const same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
        const past = o.who ? (o.who.x - r.x) * r.dx + (o.who.y - r.y) * r.dy : 1;
        if (o.who && ((same < 0.5 && r.brave > 0) || (same < -0.3 && side > 0.9) || (same > 0.5 && (past < 0 || (past === 0 && mate && rides.indexOf(mate) > rides.indexOf(r)))))) continue;
        r.gap = Math.max(0.05, d + along - o.r);
        r.lead = o.who && same > 0.3 ? o.who.v * same : 0;
        return;
      }
    }
  };
  const weave = (r: Ride, t: number) => {
    const p = r.path, from = r.s + r.front, nose = spot(p, from), seen: (steer.Seen & { lead: number })[] = [], met = new Set<unknown>();
    let halt = 99;
    for (let d = 0.6, k = nose.k; d <= Math.min(12, 6 + r.v * 1.6); d += 1.2) {
      const at = spot(p, from + d, k);
      k = at.k;
      if (halt === 99 && !me.dream) for (const l of signs.get(`${Math.floor(at.x / GRID)},${Math.floor(at.y / GRID)}`) ?? []) { const [x, y, q] = net.lights[l]; if (Math.hypot(nose.x - x, nose.y - y) >= q && Math.hypot(at.x - x, at.y - y) < q && !green(l, nose.dx, nose.dy, t) && d > r.v * r.v / 9) halt = Math.max(0.1, d - 0.8); }
      const put = (who: unknown, x: number, y: number, need: number, gain = 0, lead = 0) => { const ex = x - at.x, ey = y - at.y, along = ex * at.dx + ey * at.dy; if (met.has(who) || Math.abs(along) > 0.9) return; met.add(who); seen.push({ lateral: ey * at.dx - ex * at.dy, need, gap: Math.max(0.05, d + along - need * 0.6 + gain), lead }); };
      for (const off of steer.LINES) if (off && world.solid(at.x - at.dy * off, at.y + at.dx * off)) seen.push({ lateral: off, need: 0.3, gap: d, lead: 0 });
      for (const q of world.posts(at.x, at.y, 3)) put(q, q.x, q.y, q.r + 0.5);
      for (let i = -1; i < 2; i += 1) for (let j = -1; j < 2; j += 1) for (const q of discs.get(key(Math.floor(at.x / CELL) + i, Math.floor(at.y / CELL) + j)) ?? []) {
        const o = store[q], same = o.who ? o.who.dx * at.dx + o.who.dy * at.dy : 0;
        if (o.who !== r) put(o, o.x, o.y, o.r + 0.3 + (o.who ? 0.2 : 0.3), Math.max(0, (o.who?.v ?? 0) * same) * 1.4, o.who && same > 0.3 ? o.who.v * same : 0);
      }
    }
    const gaps = steer.free(seen);
    r.goal = halt < 99 ? steer.nearest(r.off) : steer.line(gaps, r.off);
    r.gap = Math.min(halt, steer.room(gaps, r.off, r.goal));
    r.lead = seen.find((o) => o.gap === r.gap)?.lead ?? 0;
  };
  const place = new THREE.Matrix4(), ahead = new THREE.Vector3(), up = new THREE.Vector3(), left = new THREE.Vector3(), tone = new THREE.Vector4(), ray = new THREE.Matrix4();
  let frame = 0, dream = me.dream, eager = 160, clock = 0;
  const gone = (k: number) => { const r = rides[k]; if (r.yard && r.draw >= 0) { r.yard.cars.setVisibleAt(r.draw, false); r.yard.shade.setVisibleAt(r.draw, false); r.yard.slots.push(r.draw); } r.crew?.gang.splice(r.crew.gang.indexOf(r), 1); rides.splice(k, 1); };
  const one = (r: Ride) => (r.crew && r.crew.gang[0] !== r ? 0 : 1);
  const lead = (r: Ride, o: Ride): number => { const far = Math.hypot(o.x - r.x, o.y - r.y); if (far > 36) return far; let least = 1e9, at = far; for (let d = -12; d <= 40; d += 2) { const q = spot(r.path, Math.max(0, r.s + d)), ex = o.x - q.x, ey = o.y - q.y, e = Math.hypot(ex, ey); if (e < least) { least = e; at = d + Math.max(-2, Math.min(2, ex * q.dx + ey * q.dy)); } } return at; };
  const pack = (r: Ride) => { const gang = r.crew?.gang ?? [], file = gang.indexOf(r), { stagger, apart } = rules.ploughs; if (file > 0) return hold(Math.min(...gang.slice(0, file).map((o) => lead(r, o))), stagger, apart); return gang.length > 1 && Math.hypot(gang[1].x - r.x, gang[1].y - r.y) > stagger * 3 ? 0.5 : 1; };
  const clear2 = (r: Ride, x: number, y: number, dx: number, dy: number, ago: number) => { const { blade, reachOut } = rules.ploughs; world.swept?.(r, x + dx * reachOut, y + dy * reachOut, dx, dy, blade, uni.uT.value - ago); };
  const step = (dt: number) => {
    clock += dt;
    frame += 1;
    if (dream !== me.dream) { dream = me.dream; eager = fresh = 160; }
    const on = layers(), high = me.lift > 150, want = { cars: on.cars && !high ? Math.round(rules.cars.most * flow("cars")) : 0, bikes: on.bikes && me.lift < 90 ? Math.round(rules.bikes.most * flow("bikes") * (me.dream ? 1.6 : 1)) : 0, buses: 0, ploughs: due(rules.ploughs, uni.uSeason.value.x, on.cars && !high && !me.dream) }, have = { cars: 0, bikes: 0, buses: 0, ploughs: 0 };
    if (want.ploughs && !asked) { asked = true; json<Machine[]>("/models/rides/machines.json").then((l) => garage(l, rules.ploughs.gangs * 6, true)).then((y) => { depot = y; }).catch((e) => { console.warn("no ploughs", String(e)); }); }
    discs.clear();
    store.length = 0;
    for (const r of rides) { have[r.fleet] += one(r); for (let d = r.rear + 1; d <= r.front - 0.6; d += 1.9) lay(r.x + r.dx * d, r.y + r.dy * d, r.wide / 2, r); if (r.fleet === "bikes") lay(r.x, r.y, 0.45, r); }
    for (const b of world.buses?.() ?? []) for (let d = b.rear + 1.1; d < b.front - 0.6; d += 1.9) lay(b.x + b.dx * d, b.y + b.dy * d, b.wide / 2, b);
    for (const p of world.people()) lay(p.x, p.y, 0.35, null);
    if (me.lift < 2.5) lay(me.x, me.y, 0.8, null);
    for (const f of ["cars", "bikes"] as const) for (let k = 0; k < (eager > 0 ? 5 : 1) && have[f] + k < want[f]; k += 1) arrive(f, eager > 0);
    if (eager > 0) eager -= 1;
    if (depot) { depot.cars.visible = depot.shade.visible = have.ploughs > 0; if (have.ploughs < want.ploughs) arrive("ploughs", fresh > 0 && !have.ploughs); if (fresh > 0) fresh -= 1; }
    flashes.begin();
    riding.begin();
    let beams = 0;
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const r = rides[k], bike = r.fleet === "bikes", rule: Rule = rules[r.fleet], p = r.path, far = Math.hypot(r.x - me.x, r.y - me.y);
      let open = true;
      while (open && p.far[p.far.length - 1] - r.s < AHEAD + 20) open = extend(r);
      const left2 = p.far[p.far.length - 1] - r.s;
      if (far > (bike ? 220 : REACH * 1.12) || left2 < r.front + 0.5 || !want[r.fleet] || (have[r.fleet] > want[r.fleet] * 1.2 && far > 90)) { have[r.fleet] -= one(r); gone(k); continue; }
      if (r.s > 160) { const cut = spot(p, r.s - 40).k - 1, base = p.far[cut]; p.at.splice(0, cut * 2); p.up.splice(0, cut); p.pace.splice(0, cut); p.far = p.far.slice(cut).map((v) => v - base); r.s -= base; }
      const at = spot(p, r.s + r.front * 0.5);
      if ((frame + r.look) % (bike ? 6 : 3) === 0) { if (bike) weave(r, clock); else see(r, clock); }
      const wish = Math.max(0.01, Math.max(2, Math.min(at.pace, spot(p, r.s + r.front + r.v * 1.1).pace)) * (r.crew ? pack(r) : uni.uSeason.value.x > 0.5 ? 0.8 : 1)), dv = r.v - r.lead, brake = rule.gap + Math.max(0, r.v * rule.headway + r.v * dv / (2 * Math.sqrt(rule.accelerate * rule.brake))), pull = Math.max(-7, rule.accelerate * (1 - (r.v / wish) ** 4 - (brake / Math.max(r.gap, 0.3)) ** 2));
      r.v = Math.max(0, r.v + pull * dt);
      if (r.gap < rule.gap * 0.8 && r.lead < 0.3) r.v = Math.min(r.v, r.gap * 0.5);
      r.gap -= Math.max(0, r.v - r.lead) * dt;
      r.wait = r.v < 0.25 ? r.wait + dt : 0;
      r.brave = r.wait > 5 + r.look ? 2.5 : r.brave - dt;
      r.s += r.v * dt;
      const was = r.off, a = spot(p, Math.max(0, r.s + r.rear * 0.62)), b = spot(p, r.s + r.front * 0.62);
      if (bike) { r.off = steer.drift(r.off, steer.LINES[r.goal], r.v, dt); for (const q of [a, b]) { q.x -= q.dy * r.off; q.y += q.dx * r.off; } }
      const lx = b.x - a.x, ly = b.y - a.y, l = Math.hypot(lx, ly) || 1, za = height(a.x, a.y, a.up), zb = height(b.x, b.y, b.up), t = -r.rear / (r.front - r.rear);
      if (za === null || zb === null) { gone(k); continue; }
      r.dx = lx / l; r.dy = ly / l; r.x = a.x + lx * t; r.y = a.y + ly * t; r.z = za + (zb - za) * t;
      if (r.crew) clear2(r, r.x, r.y, r.dx, r.dy, 0);
      if (!r.yard) { r.pedal += dt * 24 * Math.min(1.15, r.v / 4.4); riding.put(r.kind, r.x, r.y, r.z, Math.atan2(r.dy, r.dx) + Math.atan2((r.off - was) / Math.max(dt, 1e-4), Math.max(1.2, r.v)), 1, [0, riders[r.kind].frames, 0, r.pedal]); continue; }
      ahead.set(lx, zb - za, -ly).normalize();
      left.set(-ly / l, 0, -lx / l);
      up.crossVectors(ahead, left).normalize();
      if (up.y < 0) up.negate();
      left.crossVectors(up, ahead);
      place.makeBasis(left, up, ahead).setPosition(r.x, r.z + 0.02, -r.y);
      const { cars, shade, shapeAt, shadeAt, list: kinds } = r.yard, lamps = kinds[r.kind].lamps;
      if (lamps && far < 260) flashes.put(place, lamps);
      const slot = r.draw, shape = r.kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1);
      cars.setGeometryIdAt(slot, shapeAt[shape]).setMatrixAt(slot, place);
      shade.setGeometryIdAt(slot, shadeAt[r.kind * 2 + 1]).setMatrixAt(slot, place);
      cars.setVisibleAt(slot, true);
      shade.setVisibleAt(slot, far < 140 && uni.uNight.value < 0.8);
      tone.set(r.paint.r, r.paint.g, r.paint.b, pull < -0.9 || r.v < 0.2 ? 1 : 0);
      cars.setColorAt(slot, tone as unknown as THREE.Color);
      if (uni.uNight.value > 0.05 && far < 200) { ray.makeBasis(left.multiplyScalar(5.5), up, ahead.multiplyScalar(17)).setPosition(r.x + r.dx * (r.front + 8.4), r.z + (zb - za) / l * (r.front + 8.4) + 0.12, -(r.y + r.dy * (r.front + 8.4))); beam.setMatrixAt(beams, ray); beams += 1; }
    }
    riding.end();
    flashes.end();
    beam.count = beams;
    beam.visible = beams > 0;
    if (beams) beam.instanceMatrix.needsUpdate = true;
  };
  const lights = { at: (x: number, y: number) => (signs.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? []).filter((k) => Math.hypot(x - net.lights[k][0], y - net.lights[k][1]) < net.lights[k][2]), green: (k: number, dx: number, dy: number) => green(k, dx, dy, clock) };
  return { step, rides, net, lights };
};
