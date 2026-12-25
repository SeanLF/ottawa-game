import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { me as self, uni } from "../core";
import { tremble } from "../crawler.ts";
import type { Drawer } from "../player/cycle";
import { type Act as Clip, dark, dress, figure } from "../player/figure";
import { helmet } from "../player/helmet";
import type { Wheels } from "../player/move.ts";
import { loop } from "./belt.ts";
import { dust } from "./dust";
import { nodded } from "./knock.ts";
import { soft, tinted } from "./parts";
import { trail } from "./trail";

type Act = "stand" | "curve" | "up";
interface About { id: string; poses: string; bones: number; frames: number; acts: Record<Act, Clip>; head: number }
interface Paint { body: number; line: number; side: number; seat: number; helmet: number }
type Ring = readonly [x: number, low: number, high: number, half: number, square?: number];
const TODAY: Paint = { body: 0x7d2a24, line: 0xe6dcc4, side: 0x2b2f31, seat: 0x1d1f20, helmet: 0xe6dcc4 }, DREAM: Paint = { body: 0x6f8d6b, line: 0xc89a5e, side: 0xb98a56, seat: 0x7a5236, helmet: 0xd9c9a3 };
const RUBBER = 0x17191a, STEEL = 0x6d757a, BLACK = 0x202325, STANCE = 0.47, PIVOT = 1.12, LUGS = 46, BELT = loop([[-1.16, 0.2, 0.17], [0.32, 0.33, 0.1], [0.12, 0.1, 0.075], [-0.92, 0.1, 0.075]]), WIDE = 0.38, FADE = 0.25, STEER = 0.5;
/** A smooth body through rings along x: each has its lowest and highest point, its half width and how square it is. */
const hull = (rings: readonly Ring[], tone: number): THREE.BufferGeometry => {
  const round = 28, at: number[] = [], index: number[] = [];
  for (const [x, low, high, half, square = 0.6] of rings) for (let k = 0; k < round; k += 1) { const a = k / round * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); at.push(x, (low + high) / 2 + (high - low) / 2 * Math.sign(s) * Math.abs(s) ** square, half * Math.sign(c) * Math.abs(c) ** square); }
  for (let r = 0; r < rings.length - 1; r += 1) for (let k = 0; k < round; k += 1) { const a = r * round + k, b = r * round + (k + 1) % round; index.push(a, a + round, b, b, a + round, b + round); }
  for (const [r, flip] of [[0, false], [rings.length - 1, true]] as const) { const o = at.length / 3, [x, low, high] = rings[r]; at.push(x, (low + high) / 2, 0); for (let k = 0; k < round; k += 1) { const a = r * round + k, b = r * round + (k + 1) % round; index.push(o, flip ? b : a, flip ? a : b); } }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
  g.computeVertexNormals();
  return tinted(g, tone);
};
const rod = (a: readonly [number, number, number], b: readonly [number, number, number], r: number, tone: number) => { const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), long = way.length(); return tinted(new THREE.CylinderGeometry(r, r, long, 9).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(long))).translate(...a), tone); };
const chassis = (paint: Paint, electric: boolean): THREE.BufferGeometry => {
  const parts = [
    hull([[1.56, 0.36, 0.42, 0.1], [1.5, 0.29, 0.54, 0.25], [1.34, 0.25, 0.66, 0.35], [1.08, 0.24, 0.78, 0.4], [0.8, 0.25, 0.88, 0.4], [0.56, 0.28, 0.93, 0.34], [0.36, 0.34, 0.86, 0.24], [0.26, 0.4, 0.76, 0.17]], paint.body),
    hull([[1.4, 0.24, 0.4, 0.37, 0.4], [1.1, 0.2, 0.44, 0.43, 0.4], [0.6, 0.2, 0.46, 0.41, 0.4], [0.32, 0.22, 0.42, 0.3, 0.4]], paint.side),
    hull([[0.34, 0.5, 0.8, 0.12], [0.2, 0.46, 0.76, 0.15], [-0.1, 0.44, 0.69, 0.17], [-0.6, 0.44, 0.7, 0.18], [-0.92, 0.46, 0.77, 0.17], [-1.04, 0.5, 0.75, 0.13]], paint.seat),
    tinted(soft(1.62, 0.09, 0.44, 0.02).translate(-0.5, 0.42, 0), paint.side), tinted(soft(0.06, 0.24, 0.42, 0.02).rotateZ(-0.35).translate(-1.4, 0.32, 0), BLACK),
  ];
  for (const s of [-1, 1]) {
    parts.push(tinted(soft(1.3, 0.025, 0.17, 0.01).translate(-0.28, 0.2, s * 0.3), BLACK), tinted(soft(1.5, 0.2, 0.016, 0.006).translate(-0.45, 0.33, s * 0.212), paint.side));
    parts.push(hull([[1.36, 0.5, 0.53, 0.012], [1.1, 0.55, 0.6, 0.012], [0.7, 0.61, 0.665, 0.012], [0.42, 0.63, 0.67, 0.012]], paint.line).translate(0, 0, s * 0.385));
    for (const [y, x] of [[0.3, 1.02], [0.2, 1.2]]) parts.push(rod([x, y + 0.08, s * 0.26], [PIVOT, y, s * STANCE], 0.016, STEEL));
    parts.push(rod([1.02, 0.6, s * 0.33], [PIVOT, 0.2, s * STANCE], 0.028, STEEL), rod([PIVOT, 0.33, s * STANCE], [PIVOT, 0.09, s * STANCE], 0.024, BLACK));
  }
  for (const [x, y, r] of [[-1.16, 0.2, 0.13], [-0.62, 0.12, 0.08], [-0.2, 0.12, 0.08]]) for (const s of [-1, 1]) parts.push(tinted(new THREE.CylinderGeometry(r, r, 0.035, 18).rotateX(Math.PI / 2).translate(x, y, s * 0.11), STEEL));
  if (!electric) parts.push(rod([0.95, 0.22, 0.36], [0.74, 0.2, 0.49], 0.032, STEEL));
  return mergeGeometries(parts);
};
const bar = (): THREE.BufferGeometry => mergeGeometries([rod([0, -0.28, 0], [0, 0, 0], 0.024, BLACK), rod([0, 0, -0.2], [0, 0, 0.2], 0.014, BLACK), ...[-1, 1].flatMap((s) => [rod([0, 0, s * 0.2], [-0.05, 0.02, s * 0.29], 0.014, BLACK), rod([-0.05, 0.02, s * 0.27], [-0.075, 0.02, s * 0.41], 0.019, 0x2a2d2f)]), tinted(soft(0.07, 0.07, 0.2, 0.025), BLACK)]);
/** A runner that turns on its spindle: x ahead, the tip bent up. */
const runner = (paint: Paint): THREE.BufferGeometry => {
  const side = new THREE.Shape(), low = (x: number) => 0.28 * Math.max(0, (x - 0.25) / 0.35) ** 2 + 0.05 * Math.max(0, (-0.4 - x) / 0.12) ** 2, at = (k: number) => 0.6 - 1.12 * k / 24;
  side.moveTo(at(0), low(at(0)));
  for (let k = 1; k <= 24; k += 1) side.lineTo(at(k), low(at(k)));
  for (let k = 24; k >= 0; k -= 1) side.lineTo(at(k), low(at(k)) + 0.022);
  return mergeGeometries([tinted(new THREE.ExtrudeGeometry(side, { depth: 0.15, bevelEnabled: false }).translate(0, 0, -0.075), paint.line), tinted(soft(0.24, 0.07, 0.05, 0.015).translate(0, 0.055, 0), BLACK), rod([0.55, 0.24, 0], [0.1, 0.06, 0], 0.01, STEEL)]);
};
const band = (): THREE.BufferGeometry => {
  const bits = 90, at: number[] = [], index: number[] = [];
  for (let k = 0; k < bits; k += 1) { const p = BELT.at(BELT.length * k / bits); for (const s of [-1, 1]) at.push(p.x, p.y, s * WIDE / 2); }
  for (let k = 0; k < bits; k += 1) { const a = k * 2, b = (k + 1) % bits * 2; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
  g.computeVertexNormals();
  return tinted(g, RUBBER);
};
export const snowmobile = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { id, poses, bones, frames, acts, head }: About = await fetch("/models/folk/me-snowmobile.json").then((r) => { if (!r.ok) throw new Error(`me-snowmobile.json ${r.status}`); return r.json(); });
  const floor = { value: 0 }, me = await figure(id, bones, frames, floor, poses, true), all = new THREE.Group(), body = new THREE.Group(), more = { uFloor: floor }, lit = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }), false, more, false), cast = dress(dark(), true, more, false);
  const cap = await helmet(me, head, "bowl", [TODAY.helmet, DREAM.helmet], [lit, cast]);
  const pair = (g: THREE.BufferGeometry): THREE.Group => { const both = new THREE.Group(); for (const m of [lit, cast]) { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; both.add(mesh); } return both; };
  const kinds = [[TODAY, false], [DREAM, true]].map(([paint, electric]) => { const hold = new THREE.Group(), p = paint as Paint, runners = [-1, 1].map((s) => { const one = pair(runner(p)); one.position.set(PIVOT, 0.012, s * STANCE); return one; }); hold.add(pair(chassis(p, Boolean(electric))), ...runners); return { hold, runners }; });
  const steer = pair(bar()), lugs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.034, WIDE * 0.98), new THREE.MeshStandardMaterial({ color: RUBBER, roughness: 0.9 }), LUGS), lamp = new THREE.MeshBasicMaterial({ color: 0xfff1cf }), rear = new THREE.MeshBasicMaterial({ color: 0xb02318 }), glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.34, 20, 1, true, Math.PI * 0.18, Math.PI * 0.64), new THREE.MeshStandardMaterial({ color: 0x1b2226, roughness: 0.12, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  lugs.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nploughed = 1.0;"); };
  lugs.material.customProgramCacheKey = () => "lugs";
  Object.assign(lugs, { frustumCulled: false, receiveShadow: true });
  glass.rotation.z = 0.42;
  glass.position.set(0.5, 1.0, 0);
  steer.position.set(0.5, 1.0, 0);
  for (const s of [-1, 1]) body.add(new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10).scale(0.35, 0.62, 1.25).rotateY(s * -0.3).translate(1.475, 0.505, s * 0.135), lamp));
  body.add(new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 0.2).translate(-1.055, 0.66, 0), rear), pair(band()), lugs, steer, glass, ...kinds.map((k) => k.hold), me.whole);
  all.name = "snowmobile";
  all.visible = false;
  all.add(body);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0), ahead = new THREE.Vector3(1, 0, 0), across = new THREE.Vector3(0, 0, 1), lean = new THREE.Quaternion(), dive = new THREE.Quaternion(), m = new THREE.Matrix4(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), snow = dust(scene), smoke = dust(scene, 0x8d9096), tread = trail(scene, 1, WIDE, 0.3, "tread", "0.55 + 0.45 * step(0.5, fract(vRun * 7.0))"), tracks = trail(scene, 2, 0.13, 0.4, "runners");
  let belt = 0, was = 0, bent = 0, slope = 0, now: Act = "stand", old: Act = "stand", mix = 0, spray = 0, puffs = 0, load = 0;
  return (dt, p) => {
    all.visible = p !== null;
    for (const one of [snow, smoke, tread, tracks]) one.step();
    if (!p) return;
    const t = uni.uT.value, dream = Boolean(self.dream), speed = Math.abs(p.ahead), c = Math.cos(p.face), s = Math.sin(p.face), ease = (rate: number) => (dt ? 1 - Math.exp(-rate * dt) : 1), rise = THREE.MathUtils.clamp((p.under(p.x + c * 1.1, p.y + s * 1.1) - p.under(p.x - c * 1.1, p.y - s * 1.1)) / 2.2, -0.6, 0.6);
    slope += (rise - slope) * ease(8);
    if (dt) { load += (Math.max(0, Math.min(1, (p.ahead - was) / dt / row.push)) - load) * ease(5); was = p.ahead; }
    bent += (THREE.MathUtils.clamp(p.lean / row.lean, -1, 1) - bent) * ease(9);
    belt = (belt + p.ahead * dt) % BELT.length;
    kinds.forEach(({ hold, runners }, k) => { hold.visible = Boolean(k) === dream; for (const r of runners) r.rotation.y = -bent * STEER * (1 - Math.min(0.75, speed / 24)); });
    steer.rotation.y = -bent * STEER * (1 - Math.min(0.6, speed / 24));
    for (let k = 0; k < LUGS; k += 1) { const q = BELT.at(belt + k * BELT.length / LUGS); lugs.setMatrixAt(k, m.compose(at.set(q.x - Math.sin(q.turn) * 0.012, q.y + Math.cos(q.turn) * 0.012, 0), turn.setFromAxisAngle(across, q.turn), one)); }
    lugs.instanceMatrix.needsUpdate = true;
    const next: Act = speed > 3 && (Math.abs(slope) > 0.13 || p.z - p.under(p.x, p.y) > 0.12) ? "up" : speed > 0.6 ? "curve" : "stand";
    if (next !== now) { old = now; now = next; mix = 1 - mix * 0.5; }
    mix = Math.max(0, mix - dt / FADE);
    const spot = (a: Act) => (a === "stand" ? t * acts.stand[2] % acts.stand[1] : 1 - bent), k = mix * mix * (3 - 2 * mix), { tip, lift } = nodded(row.knock, p.nod), [rx, ry, rz] = dream ? [0, 0, 0] : tremble(t, load);
    me.play(acts[now], spot(now), acts[old], spot(old), k);
    cap.sit(dream ? 1 : 0);
    rear.color.setHex(p.stop > 0.4 ? 0xff3a22 : 0x7a1c14);
    floor.value = p.z;
    all.position.set(p.x, p.z + lift + (speed > 1 ? Math.sin(t * 17) * 0.006 * Math.min(1, speed / 12) : 0), -p.y);
    all.quaternion.setFromAxisAngle(up, p.face).multiply(dive.setFromAxisAngle(across, Math.atan(slope) - tip + load * 0.03)).multiply(lean.setFromAxisAngle(ahead, p.lean * 0.3));
    body.rotation.set(rx, ry, rz);
    const bx = p.x - c * 1.05, by = p.y - s * 1.05, r = Math.random;
    tread.draw(0, bx, by, p.under(bx, by), speed > 0.2);
    [-1, 1].forEach((e, n) => { const x = p.x + c * 0.7 - s * e * STANCE, y = p.y + s * 0.7 + c * e * STANCE; tracks.draw(n, x, y, p.under(x, y), speed > 0.2); });
    spray += dt * Math.min(170, speed > 1 ? speed * 9 + Math.abs(bent) * speed * 5 + (p.stop > 0.4 ? 60 : 0) : load * 60);
    for (; spray >= 1; spray -= 1) { const fast = speed * 0.45, e = (r() - 0.5) * WIDE; snow.throw(bx - c * 0.3 - s * e, by - s * 0.3 + c * e, p.z + 0.05, c * fast - s * (r() - 0.5) * 2.2 + s * bent * speed * 0.12, s * fast + c * (r() - 0.5) * 2.2 - c * bent * speed * 0.12, 0.8 + r() * (1.2 + speed * 0.12), 0.6 + r() * 0.8); }
    puffs += dream ? 0 : dt * (4 + load * 26);
    for (; puffs >= 1; puffs -= 1) smoke.throw(p.x + c * 0.74 + s * 0.52, p.y + s * 0.74 - c * 0.52, p.z + 0.2, c * p.ahead * 0.7 + s * 0.8, s * p.ahead * 0.7 - c * 0.8, 1.5 + r() * 0.6, 0.7 + r() * 0.7);
  };
};
