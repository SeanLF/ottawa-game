import * as THREE from "three";
import { company } from "../bodies";
import { lots, me, uni } from "../core";
import type { Row } from "../placed/rows";
import { past } from "../old/shader";
import { layers, world } from "../world";
import { all, type Event, open, type Style, stands } from "./on";
import { shows } from "./shows";

interface Laid { pieces: [model: string, x: number, y: number, turn: number, size: Row["size"]][]; people: [x: number, y: number, face: number, does: string, lift?: number, sway?: number][]; lights: [x: number, y: number, turn: number, long: number, wide: number, power: number][] }
interface Placed { put: (row: Row) => void; drop: (id: string) => void }
interface Person { x: number; y: number; z: number | null; face: number; kind: number; act: number[]; size: number; seed: number; lift: number; sway: number }
interface Up { event: Event; ids: string[]; people: Person[]; light: THREE.Mesh | null; laid: Laid; mid: number[] }
const REACH = 750, PEOPLE = 95, HIGH = 90, BEAT = 5.2, STEP = 2, WAIT = 0.5, ABOVE = 0.07;
const style = (): Style => (me.dream ? "solarpunk" : "today");
/** The light of an event on the ground: one mesh that follows the street, brightest in the middle of every lamp's ground. */
const glow = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uNight: uni.uNight, uSeason: uni.uSeason },
  vertexShader: "attribute vec4 spot; varying vec4 p; void main() { p = spot; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform float uNight; uniform vec4 uSeason; varying vec4 p; void main() { vec2 inside = (1.0 - abs(p.xy)) * p.zw; float edge = min(p.z, p.w), a = smoothstep(0.0, edge, inside.x) * smoothstep(0.0, edge, inside.y); gl_FragColor = vec4(vec3(1.0, 0.60, 0.27) * a * uNight * mix(0.3, 0.15, smoothstep(0.0, 0.3, uSeason.x)), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
});
const spread = (lights: Laid["lights"], height: (x: number, y: number) => number | null): THREE.BufferGeometry | null => {
  const at: number[] = [], spot: number[] = [], index: number[] = [];
  for (const [x, y, turn, long, wide, power] of lights) {
    const n = Math.max(3, Math.round(long / STEP)), m = Math.max(3, Math.round(wide / STEP)), c = Math.cos(turn), s = Math.sin(turn), o = at.length / 3, share = Math.sqrt(power);
    for (let a = 0; a <= n; a += 1) for (let b = 0; b <= m; b += 1) {
      const u = a / n * 2 - 1, v = b / m * 2 - 1, px = x + (c * u * long - s * v * wide) / 2, py = y + (s * u * long + c * v * wide) / 2, z = height(px, py);
      if (z === null) return null;
      at.push(px, z + ABOVE, -py); spot.push(u, v, long / 2 * share, wide / 2 * share);
      if (a < n && b < m) { const k = o + a * (m + 1) + b; index.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); }
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("spot", new THREE.Float32BufferAttribute(spot, 4)).setIndex(index);
};
export const events = async (scene: THREE.Scene, { put, drop }: Placed, height: (x: number, y: number) => number | null) => {
  const folk = await company(scene), sky = shows(scene), shine = glow(), chance = lots(1620), up = new Map<string, Up>();
  let plans: Record<string, Laid> | null = null, looked = -WAIT, asked = false;
  const person = ([x, y, face, does, lift = 0, sway = 0]: Laid["people"][number]): Person => { const kind = Math.floor(chance() * folk.grown), [first, count, fps] = folk.list[kind].acts[does] ?? folk.list[kind].acts.stand; return { x, y, z: null, face, kind, act: [first, count, fps, chance() * count], size: 0.94 + chance() * 0.1, seed: Math.floor(chance() * 4096), lift, sway }; };
  const raise = (event: Event, laid: Laid): void => {
    const ids = laid.pieces.map(([model, x, y, turn, size], k) => { const id = `event-${event.id}-${k + 1}`; put({ id, model, x, y, turn, size, world: event.city }); return id; }), [[ax, ay], [bx, by]] = event.line;
    up.set(event.id, { event, ids, laid, people: laid.people.map(person), light: null, mid: [(ax + bx) / 2, (ay + by) / 2] });
  };
  const clear = ({ event, ids, light }: Up): void => { ids.forEach(drop); if (light) { scene.remove(light); light.geometry.dispose(); } up.delete(event.id); };
  const look = (): void => {
    const { month } = world.get(), near = (e: Event) => Math.hypot((e.line[0][0] + e.line[1][0]) / 2 - me.x, (e.line[0][1] + e.line[1][1]) / 2 - me.y) < REACH, due = past() ? [] : all.filter((e) => stands(e, month, style()) && near(e));
    for (const u of [...up.values()]) if (!due.includes(u.event)) clear(u);
    if (due.length && !plans && !asked) { asked = true; import("./laid.json").then((got) => { plans = got.default as unknown as Record<string, Laid>; }, (e) => { asked = false; console.warn("no events", String(e)); }); }
    if (plans) for (const e of due) if (!up.has(e.id)) raise(e, plans[e.id]);
    for (const u of up.values()) {
      if (!u.light) { const shape = spread(u.laid.lights, height); if (shape) { u.light = Object.assign(new THREE.Mesh(shape, shine), { renderOrder: 12, name: `event ${u.event.id}` }); scene.add(u.light); } }
      if (u.light) u.light.visible = uni.uNight.value > 0.03;
    }
  };
  return (now: number): void => {
    sky();
    if (now - looked >= WAIT || now < looked) { looked = now; look(); }
    if (!up.size || me.lift >= HIGH || !layers().people) return;
    const { hour } = world.get();
    folk.begin();
    for (const { event, people } of up.values()) if (open(event, hour)) for (const p of people) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > PEOPLE) continue;
      p.z ??= height(p.x, p.y);
      if (p.z === null) continue;
      const swing = p.sway * Math.sin(now * BEAT / 2 + p.seed % 7 * 0.2), aside = p.sway * 0.3 * Math.sin(now * BEAT / 2 + p.seed % 5 * 0.3);
      folk.put(p.kind, p.x - Math.sin(p.face) * aside, p.y + Math.cos(p.face) * aside, p.z + 0.02 + p.lift, p.face + swing, p.size, p.act, p.seed);
    }
  };
};
