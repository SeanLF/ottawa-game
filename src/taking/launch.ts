import * as THREE from "three";
import { clear } from "../air/hunter.ts";
import { note } from "../chrome/view";
import { me, uni } from "../core";
import type { Body } from "../games/zombies/gun.ts";
import { sounds } from "../games/sounds";
import { WORN } from "../people/clothes.ts";
import { sirens } from "../player/calls";
import { offered } from "../seats/places.ts";
import { ear } from "../sound/ear.ts";
import { out as door } from "../sound/out.ts";
import { recorded } from "../sound/recorded";
import { signals } from "../street/signals";
import { box, coat, hull, quad, type Shape, solid, type Tone } from "../water/boats";
import { flooding } from "../water/flood.ts";
import type { waterside } from "../water/life";
import { world } from "../world";
import { aside } from "./chase.ts";
import { table } from "./drivers.ts";
import { LEAF } from "./livery.ts";
import { allowed, type Him, NONE, type Patrol, patrol, patrols, struck } from "./patrol.ts";
import type { Site } from ".";

const ID = -7201, SAYS = 5200, HALF = 0.5, DEEP = 0.2, SEAT = 0.46, AFLOAT = 1.6, REACH = 60, FRONT = 0.35, RED = "#d52b1e", HELD = 9, BROAD = 4.2, HUMS = 0.16;
const NAVY: Tone = [0.012, 0.03, 0.095], YELLOW: Tone = [0.72, 0.4, 0.02], GREY: Tone = [0.2, 0.21, 0.23], COAL: Tone = [0.02, 0.022, 0.026], GLASS: Tone = [0.12, 0.17, 0.2], LAMPS: [number, number, number][] = [[-1.95, 2.02, -0.32], [-1.95, 2.02, 0.32]], SIDES = 8, ROUND = 0.27, SEATS: readonly [ahead: number, high: number][] = [[-0.78, 0.7], [1.05, 0.6]];
/** One inflated side, from the stern to the bow, with a yellow stripe under the letters. */
const tube = (h: Shape, side: number): void => {
  const line = [-2.75, -1.5, -0.25, ...Array.from({ length: 10 }, (_, k) => k)].map((v, n): [number, number, number] => { if (n < 3) return [v, side * 0.83, 0.42]; const a = (v / 9) * (Math.PI / 2), t = Math.sin(a) ** 0.85; return [1 + 1.85 * t, side * 0.83 * Math.cos(a), 0.42 + 0.3 * t ** 2]; });
  const rings = line.map(([x, y, z], k) => { const [ax, ay] = line[Math.max(0, k - 1)], [bx, by] = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(bx - ax, by - ay) || 1, bow = k === line.length - 1, nx = bow ? 1 : -(by - ay) / l * side, ny = bow ? 0 : (bx - ax) / l * side, r = k === 0 ? ROUND * 0.7 : ROUND; return Array.from({ length: SIDES }, (_, j): [number, number, number] => { const a = ((j - 0.5) / SIDES) * 2 * Math.PI; return [x + nx * Math.cos(a) * r, y + ny * Math.cos(a) * r, z + Math.sin(a) * r]; }); });
  for (let k = 1; k < rings.length; k += 1) for (let j = 0; j < SIDES; j += 1) quad(h, [rings[k - 1][j], rings[k][j], rings[k][(j + 1) % SIDES], rings[k - 1][(j + 1) % SIDES]], j === SIDES - 1 ? YELLOW : NAVY);
  quad(h, rings[0], NAVY);
};
const shape = (h: Shape): void => {
  hull(h, { long: 5.3, wide: 1.6, deep: 0.38, lift: 0.22, blunt: 0.8, full: 3 }, COAL, GREY, COAL);
  tube(h, 1);
  tube(h, -1);
  box(h, [-2.6, -0.62, 0.2], [1.7, 0.62, 0.25], GREY);
  box(h, [-0.12, -0.36, 0.25], [0.3, 0.36, 1.02], NAVY);
  quad(h, [[0.28, -0.36, 1.02], [0.28, 0.36, 1.02], [0.1, 0.32, 1.42], [0.1, -0.32, 1.42]], GLASS);
  box(h, [-1.02, -0.24, 0.25], [-0.56, 0.24, SEATS[0][1]], COAL);
  box(h, [0.86, -0.4, 0.25], [1.22, 0.4, SEATS[1][1]], COAL);
  for (const s of [-1, 1]) box(h, [-1.99, s * 0.72 - 0.03, 0.4], [-1.93, s * 0.72 + 0.03, 1.92], COAL);
  box(h, [-2.03, -0.75, 1.88], [-1.89, 0.75, 1.95], COAL);
  box(h, [-2.02, -0.46, 1.95], [-1.9, -0.16, 2.06], [0.03, 0.07, 0.6]);
  box(h, [-2.02, 0.16, 1.95], [-1.9, 0.46, 2.06], [0.6, 0.02, 0.02]);
  box(h, [-3.15, -0.19, 0.55], [-2.68, 0.19, 1.12], COAL);
  box(h, [-3.02, -0.07, -0.3], [-2.84, 0.07, 0.55], COAL);
};
/** The word and a plain maple leaf, for both sides. */
const letters = (): THREE.Mesh => {
  const c = document.createElement("canvas"), g = c.getContext("2d"), high = 96, long = 640;
  c.width = long;
  c.height = high;
  if (g) {
    const s = 78 / 19, half = LEAF.map(([a, b]) => [a * s, (11.5 - b) * s] as const), path = new Path2D();
    [...half, ...[...half].reverse().map(([a, b]) => [-a, b] as const)].forEach(([a, b], k) => { if (k) path.lineTo(a + 52, b + high / 2); else path.moveTo(a + 52, b + high / 2); });
    g.fillStyle = "#d8232a";
    g.fill(path);
    g.fillStyle = "#ffffff";
    g.font = "700 88px system-ui, sans-serif";
    g.textBaseline = "middle";
    g.letterSpacing = "14px";
    g.fillText("POLICE", 122, high / 2 + 5);
  }
  const map = new THREE.CanvasTexture(c), wide = 1.42, tall = (wide * high) / long, y = 0.83 + ROUND * Math.cos(Math.PI / SIDES) + 0.006, all = new THREE.PlaneGeometry(wide, tall).translate(-0.7, 0.42, y).toNonIndexed(), other = new THREE.PlaneGeometry(wide, tall).rotateY(Math.PI).translate(-0.7, 0.42, -y).toNonIndexed(), both = new THREE.BufferGeometry();
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  for (const name of ["position", "normal", "uv"]) both.setAttribute(name, new THREE.Float32BufferAttribute([...all.getAttribute(name).array, ...other.getAttribute(name).array], name === "uv" ? 2 : 3));
  return new THREE.Mesh(both, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
};
/** The hum of the small motor. */
const motor = () => {
  let gain: GainNode | null = null, tone: OscillatorNode | null = null;
  return (far: number, v: number): void => {
    const c = ear(), much = document.hidden || !Number.isFinite(far) ? 0 : HUMS / (1 + (far / 16) ** 2);
    if (!c || (!gain && much < 0.002)) return;
    if (!gain || !tone) { const low = new BiquadFilterNode(c, { type: "lowpass", frequency: 520 }); gain = new GainNode(c, { gain: 0 }); tone = new OscillatorNode(c, { type: "sawtooth", frequency: 60 }); tone.connect(low).connect(gain).connect(door(c)); tone.start(); }
    gain.gain.setTargetAtTime(much, c.currentTime, 0.2);
    tone.frequency.setTargetAtTime(52 + 11 * Math.abs(v), c.currentTime, 0.25);
  };
};
export interface Afloat { seen: boolean; held: number | null; arrows: number[]; spots: { x: number; y: number; face: number; tone: string }[]; /** He sits in a boat: they follow him along the bank as well. */ his: boolean }
const QUIET: Afloat = { seen: false, held: null, arrows: [], spots: [], his: false };
/** The police on the water: they come where he is afloat, lie beside him and have him. */
export const launches = (site: Site, canal: () => Awaited<ReturnType<typeof waterside>> | null) => {
  const scene = site.view?.scene, { say, wants } = recorded(sounds()), { sound: siren, each } = sirens["police-suv"], hums = motor(), place = new THREE.Matrix4(), at3 = new THREE.Vector3(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), crew: { kind: number; act: number[] }[] = [];
  let now: Patrol = NONE, look: { whole: THREE.Group; lamps: ReturnType<typeof signals> } | null = null, asked = false, wailed = -99, flood: ReturnType<typeof flooding> | null = null;
  const load = (folk: NonNullable<ReturnType<typeof canal>>["folk"]): void => {
    asked = true;
    wants(siren);
    const { bodies, suit, cut, coat: cloth, second, leather } = table.clothes.officer, hex = (c: string): number => Number.parseInt(c.slice(1), 16);
    Promise.all(bodies.slice(0, 2).map((b) => folk.hire(b, suit, { cut, wear: [hex(cloth), hex(second), hex(leather), WORN.hat + WORN.boots] }))).then((ids) => { for (const id of ids) { const kind = folk.all.findIndex((k) => k.id === id), [first, count, fps] = folk.all[kind].acts.sit; crew.push({ kind, act: [first, count, fps, crew.length * 17] }); } }).catch((e: unknown) => { console.warn("nobody on the police boat", String(e)); });
    if (!scene) return;
    const whole = new THREE.Group(), body = new THREE.Mesh(solid(shape), coat), words = letters(), lamps = signals(scene), made = { whole, lamps };
    body.castShadow = body.receiveShadow = true;
    whole.add(body, words);
    whole.name = "police boat";
    whole.visible = false;
    scene.add(whole);
    (site.view?.warm([whole]) ?? Promise.resolve()).then(() => { look = made; }, () => { look = made; });
  };
  const draws = (water: NonNullable<ReturnType<typeof canal>>, t: number): void => {
    if (!look) return;
    const l = now.launch;
    look.whole.visible = l !== null;
    look.lamps.begin();
    if (l) {
      const { x, y, z, face, v } = l.at, c = Math.cos(face), s = Math.sin(face), bob = Math.sin(t * 1.7) * 0.02, fast = Math.max(0, v) / patrol.boat.pace;
      look.whole.position.set(x, z - DEEP + bob + fast * 0.05, -y);
      look.whole.rotation.set(0, face, fast * 0.06, "YZX");
      if (l.does !== "drifts") look.lamps.siren(place.compose(at3.set(x, z - DEEP + bob, -y), turn.setFromAxisAngle(up, face), one), LAMPS);
      crew.forEach(({ kind, act }, k) => { const [ahead, high] = SEATS[k]; water.folk.put(kind, x + c * ahead, y + s * ahead, z - DEEP + bob + high - SEAT + ahead * fast * 0.06, face, 1, act, k); });
      water.wake?.(x, y, z, face, v, patrol.boat.long);
    }
    look.lamps.end();
  };
  return {
    id: ID,
    /** `leaves` is 0 where nobody comes for him. `child`: it is only brought to the bank. */
    step: (dt: number, { leaves, z, face, child }: { leaves: number; z: number; face: number; child: boolean }): Afloat => {
      const water = canal(), t = uni.uT.value;
      if (!water || (!now.launch && !leaves)) { if (now.since !== null) now = { ...now, since: null }; hums(Infinity, 0); return QUIET; }
      const mine = water.his(), boat = mine?.now(), open = water.openWater(), level = open ? water.water(me.x, me.y) : null, afloat = mine !== null || (level !== null && z - level < AFLOAT && !offered.carried);
      if (!open || world.get().style === "old") { now = NONE; draws(water, t); hums(Infinity, 0); return { ...QUIET, his: mine !== null }; }
      if (!now.launch && !afloat) { now = { ...now, since: null }; return QUIET; }
      if (!asked) load(water.folk);
      const allows = allowed(water.water);
      flood ??= flooding(allows, patrol.flood);
      flood.step(me, t);
      const him: Him = { x: boat?.x ?? me.x, y: boat?.y ?? me.y, z: boat?.z ?? z, face: boat?.face ?? face, v: boat?.v ?? 0, long: mine ? water.sizes[mine.model].long : 0, wide: mine ? water.sizes[mine.model].wide : 0, heavy: mine ? patrol.weighs[mine.model] : 80, afloat, leaves }, top = site.above?.top ?? site.ground;
      const next = patrols(now, him, { water: allows, flood: flood.field, clear: (a, b) => clear(a, b, top), inView: (p) => { const x = p.x - me.x, y = p.y - me.y, far = Math.hypot(x, y); return far < REACH || (x * Math.cos(me.look) + y * Math.sin(me.look) > far * FRONT && clear({ ...p, z: him.z + 1 }, him, top)); } }, t, dt, Math.random);
      now = next.patrol;
      if (next.push) mine?.shoves(next.push.x, next.push.y, next.push.spin);
      if (next.came) note({ symbol: "", says: child ? "Back to the bank, please." : "A police boat. Get to the bank" }, SAYS);
      if (next.has && child) offered.off = true;
      draws(water, t);
      const l = now.launch, runs = l !== null && l.does !== "drifts", far = l ? Math.hypot(l.at.x - me.x, l.at.y - me.y) : Infinity, left = l ? Math.sin(Math.atan2(l.at.y - me.y, l.at.x - me.x) - me.look) : 0;
      hums(runs ? far : Infinity, l?.at.v ?? 0);
      if (runs && l.does === "comes" && t - wailed > each) { wailed = t; say(siren, { left, far }); }
      return { seen: next.sees && !child, held: next.has && !child ? t - HELD : null, arrows: runs && next.sees ? [aside(me, me.look, l.at, HALF)].filter((a) => a !== null) : [], spots: runs ? [{ x: l.at.x, y: l.at.y, face: l.at.face, tone: RED }] : [], his: mine !== null };
    },
    /** What a shot can meet: the motor and the hull, not those who sit in it. */
    bodies: (): (Body & { flyer: number })[] => { const l = now.launch; return l && l.does !== "drifts" ? [{ flyer: ID, x: l.at.x, y: l.at.y, z: l.at.z - 0.5, face: l.at.face, size: 1, wide: BROAD }] : []; },
    /** It is hit. Says whether that stopped its motor. */
    down: (): boolean => { const was = now.launch?.does; now = struck(now, uni.uT.value); say("dent", { left: 0, far: now.launch ? Math.hypot(now.launch.at.x - me.x, now.launch.at.y - me.y) : 40 }); return now.launch?.does === "drifts" && was !== "drifts"; },
    now: (): Patrol => now,
  };
};
