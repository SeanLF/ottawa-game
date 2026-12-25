import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { plate, toned, turned } from "../../melee/shapes.ts";
import type { GunId } from "./guns.ts";

/** Guns that no pack had, made in code: metres, the grip at the middle, the muzzle along +z. `uv.x` says how much of a corner is metal, `uv.y` which moving part it belongs to: 1 slides back, 2 turns on its pin, 3 is the drum. */
const DULL = 0x565b5e, DARK = 0x3a3e41, BORE = 0x060606, BRIGHT = 0x868c90, WALNUT = 0x5b3822;
const part = (g: THREE.BufferGeometry, is = 0): THREE.BufferGeometry => { const uv = g.getAttribute("uv"); for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getY(k), is); return g; };
const all = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list);
/** A tube along the gun with an open mouth. */
const tube = (r: number, from: number, to: number, y: number, tone = DULL, bore = 0): THREE.BufferGeometry => all([
  turned([[r, from], [r, to]], tone, 18, 1), turned([[r, to], [bore, to]], tone, 18, 1), turned([[0, from], [r, from]], tone, 18, 1),
  ...(bore ? [turned([[bore, to], [bore, to - 0.02]], BORE, 14), turned([[bore, to - 0.02], [0, to - 0.02]], BORE, 14)] : []),
]).rotateX(Math.PI / 2).translate(0, y, 0);
/** A thin bow of steel under the gun, such as the one round a trigger. */
const bow = (line: [ahead: number, high: number][], thick: number, tone = DULL): THREE.BufferGeometry => toned(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(([z, y]) => new THREE.Vector3(0, y, z))), line.length * 5, thick, 6), tone, 1);
const trigger = (z: number, y: number): THREE.BufferGeometry => plate([[z, y], [z + 0.006, y], [z + 0.004, y - 0.012], [z + 0.001, y - 0.023], [z - 0.002, y - 0.022], [z - 0.001, y - 0.011]], 0.004, DARK, { shine: 1, edge: 0.0008 });

/** Six rounds in a drum, one hammer that has to be drawn back for each of them, and a plain walnut grip. */
const revolver = (): THREE.BufferGeometry => {
  const AXIS = 0.064, FAR = 0.0135, ring = Array.from({ length: 90 }, (_, k) => { const a = (k / 90) * Math.PI * 2, r = 0.0215 - 0.0042 * Math.max(0, Math.cos(a * 6)) ** 4; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const drum = toned(new THREE.ExtrudeGeometry(new THREE.Shape(ring), { depth: 0.038, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelOffset: -0.0015, bevelSegments: 1 }).translate(0, AXIS, 0.0185), DULL, 1);
  const mouths = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 2 + (k * Math.PI) / 3; return toned(new THREE.CircleGeometry(0.0052, 12).translate(Math.cos(a) * FAR, AXIS + Math.sin(a) * FAR, 0.0584), BORE); });
  return all([
    part(plate([[0.004, 0.066], [0.022, 0.036], [0.019, 0.01], [0.008, -0.018], [0.004, -0.04], [-0.006, -0.05], [-0.028, -0.047], [-0.034, -0.036], [-0.028, -0.008], [-0.02, 0.02], [-0.014, 0.046]], 0.031, WALNUT, { edge: 0.009, round: true })),
    ...[plate([[-0.01, 0.044], [-0.004, 0.068], [0.002, 0.092], [0.016, 0.092], [0.016, 0.03], [0, 0.03]], 0.022, DULL, { shine: 1 }), plate([[0.012, 0.03], [0.08, 0.03], [0.08, 0.042], [0.012, 0.042]], 0.021, DULL, { shine: 1 }), plate([[0.012, 0.0865], [0.08, 0.0865], [0.08, 0.0925], [0.012, 0.0925]], 0.013, DULL, { shine: 1 }), plate([[0.061, 0.03], [0.08, 0.03], [0.08, 0.0925], [0.061, 0.0925]], 0.02, DULL, { shine: 1 }), tube(0.0215, 0.005, 0.0165, AXIS), tube(0.0088, 0.078, 0.235, 0.0775, DULL, 0.0055), tube(0.0046, 0.078, 0.196, 0.0615).translate(-0.006, 0, 0), plate([[0.219, 0.084], [0.231, 0.084], [0.229, 0.0985], [0.224, 0.0985]], 0.0032, BRIGHT, { shine: 1, edge: 0.0008 }), bow([[0.022, 0.031], [0.024, 0.012], [0.04, 0.003], [0.057, 0.01], [0.063, 0.031]], 0.0024), trigger(0.041, 0.033)].map((g) => part(g)),
    part(plate([[-0.004, 0.062], [0.006, 0.062], [0.007, 0.084], [0.003, 0.092], [-0.012, 0.1], [-0.016, 0.097], [-0.006, 0.084]], 0.008, DARK, { shine: 1, edge: 0.0015 }), 2),
    part(drum, 3), ...mouths.map((g) => part(g, 3)),
  ]);
};
/** A rifle that is loaded by the bow under its grip, with the rounds one behind the other in a tube under the barrel. */
const lever = (): THREE.BufferGeometry => all([
  ...[plate([[0.014, 0.056], [-0.03, 0.043], [-0.09, 0.022], [-0.18, 0.01], [-0.318, 0.002], [-0.326, -0.04], [-0.322, -0.118], [-0.3, -0.12], [-0.18, -0.072], [-0.08, -0.034], [-0.025, -0.012], [0.016, -0.003]], 0.034, WALNUT, { edge: 0.011, round: true }), plate([[0.17, 0.026], [0.41, 0.03], [0.412, 0.056], [0.17, 0.062]], 0.036, WALNUT, { edge: 0.01 })].map((g) => part(g)),
  ...[plate([[-0.333, 0.002], [-0.32, 0.004], [-0.314, -0.12], [-0.326, -0.121]], 0.035, DARK, { shine: 1 }), plate([[0, 0.018], [0.175, 0.02], [0.175, 0.074], [0.06, 0.081], [0.012, 0.074], [0, 0.056]], 0.03, DULL, { shine: 1, edge: 0.003 }), plate([[0.07, 0.034], [0.118, 0.034], [0.124, 0.043], [0.118, 0.052], [0.07, 0.052], [0.064, 0.043]], 0.0022, BRIGHT, { shine: 1, edge: 0.0006 }).translate(-0.0152, 0, 0), plate([[0.055, 0.076], [0.15, 0.074], [0.15, 0.08], [0.055, 0.084]], 0.014, BRIGHT, { shine: 1 }), tube(0.0098, 0.17, 0.7, 0.062, DULL, 0.0045), tube(0.0085, 0.4, 0.655, 0.0415), ...[0.408, 0.63].map((z) => plate([[z - 0.007, 0.03], [z + 0.007, 0.03], [z + 0.007, 0.074], [z - 0.007, 0.074]], 0.024, DARK, { shine: 1 })), plate([[0.67, 0.069], [0.688, 0.069], [0.684, 0.0865], [0.678, 0.0865]], 0.003, BRIGHT, { shine: 1, edge: 0.0007 }), ...[-1, 1].map((s) => plate([[0.205, 0.068], [0.222, 0.068], [0.219, 0.084], [0.214, 0.084]], 0.004, DARK, { shine: 1, edge: 0.0008 }).translate(s * 0.0055, 0, 0)), plate([[0.012, 0.07], [0.024, 0.07], [0.018, 0.086], [0.004, 0.096], [-0.002, 0.094], [0.008, 0.083]], 0.009, DARK, { shine: 1, edge: 0.0015 }), trigger(0.05, 0.02)].map((g) => part(g)),
  part(bow([[0.098, 0.019], [0.082, 0.004], [0.062, -0.012], [0.04, -0.012], [0.026, 0], [0.014, -0.022], [-0.004, -0.038], [-0.04, -0.05], [-0.07, -0.056], [-0.082, -0.048], [-0.07, -0.036], [-0.036, -0.026], [0, -0.012], [0.028, 0.012]], 0.0032), 2),
]);
/** A forked branch, two bands of rubber and a leather pouch with a stone in it. The pouch and its ends of the bands are the part that goes ahead. */
const sling = (): THREE.BufferGeometry => {
  const BARK = 0x7a5534, HIDE = 0x4a2f20, RUBBER = 0x23211f, wood = (line: [number, number, number][], thick: number): THREE.BufferGeometry => toned(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p))), line.length * 5, thick, 9), BARK), ball = (x: number, y: number, z: number, r: number, tone: number): THREE.BufferGeometry => toned(new THREE.SphereGeometry(r, 10, 7).translate(x, y, z), tone);
  const POUCH = -0.115, band = (s: number): THREE.BufferGeometry => { const g = toned(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(s * 0.046, 0.122, -0.004), new THREE.Vector3(s * 0.013, 0.111, POUCH)), 1, 0.0026, 6), RUBBER), at = g.getAttribute("position"), uv = g.getAttribute("uv"); for (let k = 0; k < at.count; k += 1) uv.setXY(k, 0, at.getZ(k) < POUCH / 2 ? 1 : 0); return g; };
  return all([
    ...[wood([[0, -0.062, -0.02], [0, -0.02, -0.007], [0, 0.028, 0.003], [0, 0.052, 0.004]], 0.0142), ball(0, -0.062, -0.02, 0.0142, BARK), ball(0, 0.05, 0.004, 0.0148, BARK)].map((g) => part(g)),
    ...[-1, 1].flatMap((s) => [wood([[0, 0.046, 0.004], [s * 0.024, 0.066, 0.004], [s * 0.043, 0.094, 0.002], [s * 0.046, 0.128, 0]], 0.0094), ball(s * 0.046, 0.129, 0, 0.0096, BARK), turned([[0.0098, 0.115], [0.0114, 0.117], [0.0114, 0.126], [0.0098, 0.128]], RUBBER, 12).translate(s * 0.046, 0, 0)].map((g) => part(g))),
    ...[-0.03, -0.014, 0.002].map((y) => part(turned([[0.0145, -0.008], [0.0156, -0.006], [0.0156, 0.006], [0.0145, 0.008]], HIDE, 14).rotateX(0.25).translate(0, y, -0.0105 + (y + 0.03) * 0.28))),
    band(1), band(-1),
    part(toned(new THREE.SphereGeometry(1, 12, 8).scale(0.0165, 0.0115, 0.0055).translate(0, 0.111, POUCH), HIDE), 1), part(ball(0, 0.111, POUCH + 0.005, 0.0072, 0x8b8f8c), 1),
  ]);
};
/** It blows seeds out of a brass horn: a tin of them on top, a wooden sleeve under it that pumps the air. */
const seeder = (): THREE.BufferGeometry => {
  const BRASS = 0xa98443, TIN = 0x7f9a86, SEED = 0x6b4a2a, horn = (line: [r: number, z: number][], tone: number, metal = 1): THREE.BufferGeometry => turned(line, tone, 24, metal).rotateX(Math.PI / 2).translate(0, 0.07, 0);
  return all([
    ...[plate([[0.014, 0.056], [-0.03, 0.043], [-0.09, 0.022], [-0.18, 0.01], [-0.318, 0.002], [-0.326, -0.04], [-0.322, -0.118], [-0.3, -0.12], [-0.18, -0.072], [-0.08, -0.034], [-0.025, -0.012], [0.016, -0.003]], 0.034, WALNUT, { edge: 0.011, round: true }), plate([[0, 0.018], [0.18, 0.02], [0.18, 0.062], [0.012, 0.074], [0, 0.056]], 0.034, WALNUT, { edge: 0.005 }), trigger(0.05, 0.02), bow([[0.1, 0.019], [0.092, -0.008], [0.06, -0.016], [0.03, -0.01], [0.018, 0.012]], 0.0026, BRASS)].map((g) => part(g)),
    part(horn([[0.0165, 0.12], [0.0165, 0.44], [0.0195, 0.5], [0.028, 0.56], [0.043, 0.612], [0.0475, 0.62], [0.0455, 0.624], [0.04, 0.612], [0.024, 0.55], [0.014, 0.49], [0, 0.48]], BRASS)), ...[0.14, 0.43].map((z) => part(horn([[0.0165, z - 0.006], [0.0192, z - 0.004], [0.0192, z + 0.004], [0.0165, z + 0.006]], BRASS))),
    part(horn([[0.0168, 0.2], [0.034, 0.204], [0.038, 0.24], [0.0355, 0.3], [0.038, 0.36], [0.034, 0.396], [0.0168, 0.4]], WALNUT, 0), 1),
    ...[turned([[0, 0.078], [0.014, 0.08], [0.031, 0.098], [0.033, 0.104], [0.033, 0.14], [0.0345, 0.142], [0.0345, 0.146], [0.031, 0.146], [0.031, 0.139]], TIN, 22, 0.6), turned([[0.031, 0.139], [0.02, 0.143], [0, 0.1445]], SEED, 22)].map((g) => part(g.translate(0, -0.013, 0.085))),
  ]);
};
export const made: Partial<Record<GunId, () => THREE.BufferGeometry>> = { revolver, lever, sling, seeder };
/** Wood and steel of a made gun, told apart by `uv.x`. */
export const metal = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
