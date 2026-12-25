import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core";
import type { Drawer } from "../player/cycle";
import { type Act, dark, dress, figure } from "../player/figure";
import { helmet } from "../player/helmet";
import type { Wheels } from "../player/move.ts";
import { GRIP, PEG, SEAT } from "./astride.ts";
import { nodded } from "./knock.ts";
import { hull, rod, soft, tinted } from "./parts";
import { away, type Loose, loose } from "./runaway.ts";

interface About { id: string; poses: string; bones: number; frames: number; head: number; acts: Record<"rides" | "stands" | "falls", Act> }
type Three = readonly [x: number, y: number, z: number];
const R = 0.325, REAR = -0.66, FRONT = 0.76, HEAD: Three = [0.43, 0.93, 0], RAKE = Math.atan2(FRONT - HEAD[0] - 0.045, HEAD[1] - R), GREEN = 0x1f4a3b, CREAM = 0xe6dabd, CHROME = 0xc6cbcd, STEEL = 0x8f979a, BLACK = 0x1c1e1f, RUBBER = 0x17181a, LEATHER = 0x5a3823, ALLOY = 0xa9afb0, SPOKES = 36, BLEND = 0.12, REBOUND = 5, REAR_UP = 0.24, SIDES = [-1, 1];
const pipe = (at: readonly Three[], r: number, tone: number, bits = 28) => tinted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map((p) => new THREE.Vector3(...p)), false, "centripetal"), bits, r, 12), tone);
const disc = (x: number, y: number, z: number, r: number, wide: number, tone: number, bits = 28) => tinted(new THREE.CylinderGeometry(r, r, wide, bits).rotateX(Math.PI / 2).translate(x, y, z), tone);
/** A strip of sheet round a wheel, from one angle to another, counted from ahead and over the top. */
const guard = (x: number, y: number, r: number, wide: number, from: number, to: number, tone: number): THREE.BufferGeometry => {
  const bits = 22, across = 6, at: number[] = [], index: number[] = [];
  for (let k = 0; k <= bits; k += 1) for (let q = 0; q <= across; q += 1) { const a = from + (to - from) * k / bits, z = (q / across - 0.5) * wide, d = r - 0.03 * (2 * q / across - 1) ** 2; at.push(x + Math.cos(a) * d, y + Math.sin(a) * d, z); }
  for (let k = 0; k < bits; k += 1) for (let q = 0; q < across; q += 1) { const a = k * (across + 1) + q, b = a + across + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
  g.computeVertexNormals();
  return tinted(g, tone);
};
/** Around its axle: tyre, rim, hub with its drum, and steel spokes that cross. */
const wheel = (tyre: number): { dull: THREE.BufferGeometry; bright: THREE.BufferGeometry } => {
  const rim = R - tyre * 1.75, spokes = Array.from({ length: SPOKES }, (_, k) => { const a = k / SPOKES * Math.PI * 2, s = k % 2 ? 1 : -1, b = a + (k % 4 < 2 ? 0.55 : -0.55); return rod([Math.cos(b) * 0.055, Math.sin(b) * 0.055, s * 0.045], [Math.cos(a) * rim, Math.sin(a) * rim, s * 0.008], 0.0022, CHROME); });
  const tread = Array.from({ length: 48 }, (_, k) => { const a = k / 48 * Math.PI * 2; return tinted(new THREE.BoxGeometry(0.006, 0.011, tyre * 1.25).rotateY(k % 2 ? 0.5 : -0.5).translate(0, R - 0.002, 0).rotateZ(a), 0x0f1011); });
  return { dull: mergeGeometries([tinted(new THREE.TorusGeometry(R - tyre, tyre, 14, 48), RUBBER), ...tread]), bright: mergeGeometries([tinted(new THREE.TorusGeometry(rim, 0.017, 8, 48).scale(1, 1, 1.5), CHROME), disc(0, 0, 0, 0.062, 0.12, ALLOY), disc(0, 0, 0.045, 0.085, 0.035, ALLOY), disc(0, 0, 0, 0.012, 0.21, CHROME, 12), ...spokes]) };
};
/** Two upright cylinders with cooling fins, a crankcase, and two pipes that sweep down and back. */
const engine = (): { dull: THREE.BufferGeometry[]; bright: THREE.BufferGeometry[] } => {
  const tilt = (g: THREE.BufferGeometry) => g.rotateZ(-0.06).translate(0.045, 0.5, 0), dull = [tinted(soft(0.4, 0.2, 0.24, 0.05).translate(0.02, 0.36, 0), STEEL), ...SIDES.map((s) => tilt(tinted(soft(0.12, 0.2, 0.1, 0.02).translate(0, 0.06, s * 0.062), BLACK)))], bright: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 9; k += 1) for (const s of SIDES) dull.push(tilt(tinted(soft(0.185 - (k > 6 ? 0.012 : 0), 0.007, 0.118, 0.003).translate(0, -0.025 + k * 0.021, s * 0.062), ALLOY)));
  bright.push(tilt(tinted(soft(0.15, 0.055, 0.23, 0.02).translate(0, 0.19, 0), ALLOY)));
  for (const s of SIDES) {
    bright.push(disc(0.09, 0.37, s * 0.125, 0.088, 0.04, ALLOY), disc(-0.1, 0.35, s * 0.125, 0.074, 0.036, ALLOY), disc(0.09, 0.37, s * 0.148, 0.045, 0.012, CHROME));
    bright.push(pipe([[0.13, 0.63, s * 0.065], [0.24, 0.6, s * 0.085], [0.285, 0.47, s * 0.11], [0.23, 0.31, s * 0.14], [0.08, 0.255, s * 0.16], [-0.2, 0.26, s * 0.17]], 0.019, CHROME));
    bright.push(hull([[-0.16, 0.24, 0.285, 0.022], [-0.26, 0.222, 0.312, 0.044], [-0.7, 0.25, 0.345, 0.047], [-0.9, 0.292, 0.338, 0.022]], CHROME).translate(0, 0, s * 0.178));
    dull.push(tinted(new THREE.CylinderGeometry(0.03, 0.034, 0.1, 14).rotateZ(Math.PI / 2 - 0.2).translate(-0.1, 0.565, s * 0.055), BLACK));
  }
  return { dull, bright };
};
const frame = (): { dull: THREE.BufferGeometry[]; bright: THREE.BufferGeometry[] } => {
  const down: Three = [0.3, 0.3, 0], dull: THREE.BufferGeometry[] = [rod(HEAD, [HEAD[0] + 0.045, HEAD[1] - 0.13, 0], 0.032, BLACK), rod([HEAD[0] + 0.02, HEAD[1] - 0.08, 0], down, 0.019, BLACK), rod([HEAD[0], HEAD[1] - 0.03, 0], [-0.2, 0.73, 0], 0.021, BLACK)], bright: THREE.BufferGeometry[] = [];
  for (const s of SIDES) {
    dull.push(pipe([[0.3, 0.32, 0], [0.24, 0.235, s * 0.1], [-0.12, 0.225, s * 0.115], [-0.26, 0.32, s * 0.115], [-0.26, 0.7, s * 0.09]], 0.015, BLACK), rod([-0.2, 0.71, s * 0.09], [-0.78, 0.735, s * 0.1], 0.014, BLACK), rod([-0.25, 0.4, s * 0.1], [-0.56, 0.72, s * 0.1], 0.012, BLACK), rod([-0.22, 0.33, s * 0.1], [REAR, R, s * 0.105], 0.018, BLACK));
    bright.push(rod([REAR + 0.02, R + 0.03, s * 0.128], [-0.56, 0.69, s * 0.128], 0.013, CHROME));
    for (let k = 0; k < 9; k += 1) bright.push(tinted(new THREE.TorusGeometry(0.026, 0.005, 6, 16).rotateX(Math.PI / 2).rotateZ(0.24).translate(REAR + 0.045 + k * 0.0075, R + 0.12 + k * 0.026, s * 0.128), CHROME));
    dull.push(rod([PEG[0], PEG[1], s * 0.12], [PEG[0], PEG[1], s * (PEG[2] + 0.07)], 0.014, RUBBER));
    bright.push(tinted(new THREE.SphereGeometry(0.03, 14, 10).translate(-0.75, 0.66, s * 0.17), CHROME), rod([-0.75, 0.68, s * 0.08], [-0.75, 0.66, s * 0.17], 0.007, CHROME));
    dull.push(tinted(soft(0.22, 0.17, 0.03, 0.012).translate(-0.27, 0.59, s * 0.115), GREEN), tinted(soft(0.13, 0.012, 0.034, 0.004).translate(-0.27, 0.6, s * 0.116), CREAM));
  }
  dull.push(tinted(soft(0.42, 0.018, 0.012, 0.004).rotateZ(-0.01).translate(-0.4, R + 0.045, 0.095), BLACK), tinted(soft(0.42, 0.018, 0.012, 0.004).translate(-0.4, R - 0.05, 0.095), BLACK), disc(REAR, R, 0.095, 0.075, 0.012, STEEL), rod([-0.12, 0.26, -0.1], [-0.05, 0.09, -0.23], 0.011, BLACK));
  return { dull, bright };
};
const coat = (): THREE.BufferGeometry => mergeGeometries([
  hull([[0.37, 0.86, 0.92, 0.05, 0.8], [0.34, 0.8, 0.965, 0.115, 0.8], [0.2, 0.765, 0.99, 0.142, 0.75], [0.02, 0.755, 0.965, 0.128, 0.75], [-0.1, 0.76, 0.9, 0.085, 0.75], [-0.14, 0.78, 0.86, 0.05, 0.8]], GREEN),
  ...SIDES.map((s) => hull([[0.3, 0.87, 0.9, 0.006], [0.2, 0.855, 0.905, 0.01], [0.0, 0.85, 0.885, 0.01], [-0.08, 0.853, 0.863, 0.005]], CREAM).translate(0, 0, s * 0.137)),
  guard(REAR, R, R + 0.045, 0.17, Math.PI * 0.28, Math.PI * 0.98, GREEN),
]);
const seat = (): THREE.BufferGeometry => mergeGeometries([
  hull([[-0.08, 0.755, 0.8, 0.07], [-0.14, 0.735, SEAT[1] + 0.012, 0.11], [-0.32, 0.73, SEAT[1] + 0.004, 0.128], [-0.5, 0.735, SEAT[1] + 0.028, 0.122], [-0.72, 0.745, SEAT[1] + 0.034, 0.105], [-0.78, 0.76, SEAT[1] + 0.016, 0.06]], LEATHER),
  ...[-0.24, -0.34, -0.44, -0.54, -0.64].map((x) => tinted(new THREE.TorusGeometry(0.1, 0.005, 6, 20, Math.PI).rotateY(Math.PI / 2).scale(1, 0.24, 1).translate(x, SEAT[1] - 0.022 + (x < -0.42 ? 0.025 : x < -0.3 ? 0.006 : 0.002), 0), 0x3f2617)),
]);
/** What turns with the bar, seen from the head of the frame: fork, front guard, lamp, clocks, bar and mirrors. */
const steered = (): { dull: THREE.BufferGeometry[]; bright: THREE.BufferGeometry[] } => {
  const dull: THREE.BufferGeometry[] = [], bright: THREE.BufferGeometry[] = [], axle: Three = [FRONT, R, 0], top: Three = [HEAD[0] + 0.045 - 0.02, HEAD[1] + 0.04, 0], on = (k: number, z: number): Three => [axle[0] + (top[0] - axle[0]) * k, axle[1] + (top[1] - axle[1]) * k, z];
  for (const s of SIDES) {
    bright.push(rod(on(0.42, s * 0.098), on(1.02, s * 0.098), 0.017, CHROME), rod(on(-0.02, s * 0.098), on(0.46, s * 0.098), 0.025, ALLOY));
    for (let k = 0; k < 7; k += 1) dull.push(tinted(new THREE.TorusGeometry(0.024, 0.009, 8, 16).rotateX(Math.PI / 2).rotateZ(RAKE).translate(...on(0.47 + k * 0.022, s * 0.098)), RUBBER));
    bright.push(pipe([[top[0] - 0.01, top[1] + 0.03, 0], [top[0] - 0.02, top[1] + 0.05, s * 0.09], [GRIP[0] + 0.12, GRIP[1] + 0.025, s * 0.2], [GRIP[0] + 0.03, GRIP[1] + 0.006, s * 0.3], [GRIP[0] - 0.02, GRIP[1], s * 0.4]], 0.0115, CHROME));
    dull.push(rod([GRIP[0] + 0.024, GRIP[1] + 0.005, s * 0.285], [GRIP[0] - 0.022, GRIP[1], s * 0.41], 0.0185, RUBBER));
    bright.push(pipe([[GRIP[0] + 0.07, GRIP[1] + 0.01, s * 0.27], [GRIP[0] + 0.1, GRIP[1] + 0.004, s * 0.32], [GRIP[0] + 0.05, GRIP[1] - 0.004, s * 0.41]], 0.0055, CHROME, 10), rod([GRIP[0] + 0.05, GRIP[1] + 0.01, s * 0.26], [GRIP[0] + 0.07, GRIP[1] + 0.17, s * 0.36], 0.005, CHROME));
    dull.push(tinted(new THREE.CylinderGeometry(0.052, 0.045, 0.014, 24).rotateZ(Math.PI / 2 - 0.1).translate(GRIP[0] + 0.07, GRIP[1] + 0.19, s * 0.37), BLACK));
    bright.push(tinted(new THREE.CylinderGeometry(0.043, 0.04, 0.05, 24).rotateZ(-0.45).translate(top[0] + 0.03, top[1] + 0.065, s * 0.055), CHROME), rod(on(0.86, s * 0.098), [HEAD[0] + 0.19, HEAD[1] - 0.03, s * 0.085], 0.009, CHROME));
    dull.push(tinted(new THREE.CylinderGeometry(0.037, 0.037, 0.004, 24).rotateZ(-0.45).translate(top[0] + 0.03 - Math.sin(-0.45) * 0.026, top[1] + 0.065 + Math.cos(0.45) * 0.026, s * 0.055), CREAM), rod(on(0.3, s * 0.098), [FRONT - 0.02, R + 0.37, s * 0.05], 0.006, BLACK));
  }
  for (const k of [0.84, 1]) dull.push(tinted(soft(0.07, 0.03, 0.25, 0.012).rotateZ(RAKE).translate(...on(k, 0)), BLACK));
  bright.push(tinted(new THREE.SphereGeometry(0.094, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2).scale(1.15, 1, 1).translate(HEAD[0] + 0.19, HEAD[1] - 0.03, 0), CHROME), tinted(new THREE.TorusGeometry(0.093, 0.008, 8, 32).rotateY(Math.PI / 2).translate(HEAD[0] + 0.19, HEAD[1] - 0.03, 0), CHROME), guard(FRONT, R, R + 0.035, 0.13, Math.PI * 0.12, Math.PI * 0.82, CHROME));
  return { dull, bright };
};
const BEAM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, uniforms: { uNight: uni.uNight }, vertexShader: "varying vec2 p; void main() { p = vec2(uv.y, uv.x - 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uNight; varying vec2 p; void main() { float side = abs(p.y) * 2.0, a = smoothstep(0.0, 0.3, p.x) * pow(1.0 - p.x, 1.2) * smoothstep(1.0, 0.05, side / (0.35 + 0.65 * p.x)); gl_FragColor = vec4(vec3(1.0, 0.9, 0.74) * a * 0.75 * uNight, 1.0); }" });
/** An upright roadster of no make: he leans it over, it lifts its front on full gas, and a hard wall throws him off it. */
export const motorcycle = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { limit } = row;
  if (!limit) throw new Error(`${row.label} has no limit`);
  const { id, poses, bones, frames, head, acts }: About = await fetch("/models/folk/me-motorcycle-1.json").then((r) => { if (!r.ok) throw new Error(`me-motorcycle-1.json ${r.status}`); return r.json(); }), floor = { value: 0 }, more = { uFloor: floor }, me = await figure(id, bones, frames, floor, poses, true);
  const skin = (roughness: number, metalness: number) => dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide }), false, more, false), dull = skin(0.62, 0.1), bright = skin(0.22, 0.75), gloss = skin(0.24, 0.1), cast = dress(dark(), true, more, false), cap = await helmet(me, head, "bowl", [CREAM], [gloss, cast]);
  const put = (g: THREE.BufferGeometry, m: THREE.Material, into: THREE.Object3D): void => { for (const one of [m, cast]) { const mesh = new THREE.Mesh(g, one); mesh.receiveShadow = true; mesh.frustumCulled = false; into.add(mesh); } };
  const all = new THREE.Group(), rider = new THREE.Group(), bike = new THREE.Group(), held = new THREE.Group(), steer = new THREE.Group(), fork = new THREE.Group(), wheels = [new THREE.Group(), new THREE.Group()], tyres = [wheel(0.047), wheel(0.058)], motor = engine(), tubes = frame(), front = steered();
  put(mergeGeometries([...motor.dull, ...tubes.dull]), dull, bike);
  put(mergeGeometries([...motor.bright, ...tubes.bright]), bright, bike);
  put(coat(), gloss, bike);
  put(seat(), dull, bike);
  put(mergeGeometries(front.dull), dull, fork);
  put(mergeGeometries(front.bright), bright, fork);
  wheels.forEach((w, k) => { put(tyres[k].dull, dull, w); put(tyres[k].bright, bright, w); w.position.set(k ? REAR : FRONT, R, 0); });
  const lens = new THREE.MeshBasicMaterial({ color: 0xfff4dc }), tail = new THREE.MeshBasicMaterial({ color: 0x7a1510 }), plate = new THREE.Mesh(tinted(new THREE.BoxGeometry(0.008, 0.1, 0.17).rotateZ(-0.35).translate(-0.98, 0.535, 0), 0xf0efe8), dull), beam = new THREE.Mesh(new THREE.PlaneGeometry(7, 26).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(FRONT + 12.8, 0.03, 0), BEAM);
  fork.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.3, 1, 1).translate(HEAD[0] + 0.19, HEAD[1] - 0.03, 0), lens), wheels[0]);
  bike.add(new THREE.Mesh(new THREE.SphereGeometry(0.046, 18, 12).scale(0.6, 0.85, 1.25).translate(-0.9, 0.628, 0), tail), plate, wheels[1], steer);
  fork.position.set(-HEAD[0], -HEAD[1], 0);
  steer.position.set(HEAD[0], HEAD[1], 0);
  steer.add(fork);
  beam.frustumCulled = false;
  beam.renderOrder = 12;
  me.whole.rotation.y = Math.PI / 2;
  held.position.x = REAR;
  bike.position.x = -REAR;
  rider.position.x = -REAR;
  rider.add(me.whole);
  held.add(bike, rider);
  all.name = "motorcycle";
  all.visible = false;
  all.add(held, beam);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0), ahead = new THREE.Vector3(1, 0, 0), across = new THREE.Vector3(0, 0, 1), axis = new THREE.Vector3(-Math.sin(RAKE), Math.cos(RAKE), 0), way = new THREE.Quaternion(), dive = new THREE.Quaternion(), roll = new THREE.Quaternion();
  let rush = 0, was = 0, slope = 0, rears = 0, low = 0, foot = 1, bent = 0, own: Loose | null = null;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) { own = null; return; }
    const speed = Math.abs(p.ahead), c = Math.cos(p.face), s = Math.sin(p.face), ease = (rate: number) => (dt ? 1 - Math.exp(-rate * dt) : 1), rise = THREE.MathUtils.clamp((p.under(p.x + c * 0.7, p.y + s * 0.7) - p.under(p.x - c * 0.7, p.y - s * 0.7)) / 1.4, -0.5, 0.5), since = p.down ? limit.down - p.down : 0;
    if (dt) { rush += ((p.ahead - was) / dt - rush) * ease(8); was = p.ahead; }
    slope += (rise - slope) * ease(10);
    rears += (Number(!p.down && rush > row.push * 0.72 && p.ahead > 1.5 && p.ahead < 15) * REAR_UP * (1 - speed / 20) - rears) * ease(rears > 0.02 ? 4 : 3);
    low += (THREE.MathUtils.clamp((speed - 6) / 26, 0, 1) - low) * ease(3);
    foot += (Number(speed < 0.6) - foot) * ease(9);
    bent += (THREE.MathUtils.clamp(p.lean / row.lean, -1, 1) - bent) * ease(9);
    if (!p.down) own = null; else if (!own) own = loose(p.x, p.y, c * (p.jolt ? -REBOUND : speed), s * (p.jolt ? -REBOUND : speed));
    if (own && dt) away(own, since, p, dt);
    const { tip, lift } = nodded(row.knock, p.nod), thrown = own ? Math.min(1, since / 0.35, p.down / 0.5) : 0, ox = own ? own.x - p.x : 0, oy = own ? own.y - p.y : 0;
    floor.value = p.z;
    all.position.set(p.x, p.z, -p.y);
    way.setFromAxisAngle(up, p.face);
    all.quaternion.copy(way).multiply(dive.setFromAxisAngle(across, Math.atan(slope)));
    held.quaternion.setFromAxisAngle(ahead, own ? 0 : p.lean + foot * -0.07).multiply(roll.setFromAxisAngle(across, own ? 0 : rears - tip - THREE.MathUtils.clamp(-rush / row.brake, 0, 1) * 0.035));
    held.position.y = own ? 0 : lift;
    bike.position.set(-REAR + ox * c + oy * s, thrown * 0.16, ox * s - oy * c);
    bike.rotation.set(thrown * 1.32, thrown * 0.5, 0);
    steer.quaternion.setFromAxisAngle(axis, own ? 0.5 : -bent * 0.42 / Math.max(1, speed * 0.45));
    wheels[0].rotation.z -= p.ahead * dt / R * (rears > 0.06 ? 0.9 : 1);
    wheels[1].rotation.z -= p.ahead * dt / R;
    tail.color.setHex(rush < -2 || speed < 0.3 ? 0xff3a24 : 0x7a1510);
    beam.visible = uni.uNight.value > 0.05 && !own;
    if (own) { const mix = Math.min(1, since / BLEND, p.down / BLEND); me.play(acts.rides, 0, acts.falls, Math.min(acts.falls[1] - 1.001, since * acts.falls[2]), mix); }
    else me.play(acts.rides, low * (acts.rides[1] - 1.001), acts.stands, 0, foot * foot * (3 - 2 * foot));
    cap.sit(0);
  };
};
