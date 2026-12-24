import * as THREE from "three";
import { me } from "../core";
import { input } from "../controls";
import type { Hit } from "../cursor";
import { world } from "../world";
import type { Sign } from "../signs";
import { live } from "./live";
import { type Body, bodyAt, nameOf } from "./named.ts";
import { type Walled, ownerAt } from "./owner";
import type { Asked, Wish } from "./records";
import type { Things } from "./things";

type Told = Extract<Asked, { kind: "wish" }>["value"] & object;
type Spot = Pick<Told, "x" | "y" | "z" | "on" | "building" | "thing"> & { what: string };
interface State { open: boolean; pin: Spot | null; busy: boolean; lost: boolean }
interface Ways { canvas: HTMLCanvasElement; camera: THREE.PerspectiveCamera; things: Things; hit: (x: number, y: number) => Hit | null; pointer: () => [number, number] | null; around: () => Iterable<Walled & { signs: Sign[] }>; street: (x: number, y: number) => string; called: (own: number) => string; bodies: () => Body[]; room: (x: number, y: number, z: number) => string | null }
const SKY = 40, WIDE = 1600, GOOD = 0.85, SLACK = 1.5, FAR = 700, CROWD = 300, BEHIND = 0.4, PACE = 420, ears = new Set<() => void>(), marks = new Map<string, HTMLElement>(), hidden = new Set<string>();
let state: State = { open: false, pin: null, busy: false, lost: false }, ways: Ways | null = null, waiting: ((jpeg: Blob | null) => void) | null = null, turn = 0;
const set = (more: Partial<State>): void => { state = { ...state, ...more }; ears.forEach((f) => { f(); }); };
const round = (v: number, by = 100): number => Math.round(v * by) / by;

const readable = (id: string): string => { const model = live.get().thing[id]?.model.split("/").pop()?.replaceAll(/[-_]/g, " ") ?? id; return model.charAt(0).toUpperCase() + model.slice(1); };
const pick = (px: number, py: number): Spot | null => {
  if (!ways) return null;
  const { camera, hit, things, around, street, called, bodies, room } = ways, ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera);
  const h = hit(px, py), over = me.indoors === null ? things.under(ray) : null;
  if (over && (!h || over.far < h.far)) return { x: round(over.at.x), y: round(-over.at.z), z: round(over.at.y), on: "ground", thing: over.id, what: readable(over.id) };
  const body = me.indoors === null ? bodyAt(ray.ray, bodies(), h?.far ?? CROWD) : null;
  if (body) return { x: round(body.at.x), y: round(-body.at.z), z: round(body.at.y), on: "ground", what: body.says };
  if (h) {
    const spot = { x: round(h.x), y: round(h.y), z: round(h.z), on: h.kind, building: h.kind === "ground" || me.indoors !== null ? null : ownerAt(around(), h.x, h.y) }, { x: ahead, z: back } = ray.ray.direction;
    return { ...spot, what: room(h.x + ahead * BEHIND, h.y - back * BEHIND, h.z) ?? nameOf(spot, { signs: [...around()].map((t) => t.signs), called, street }) };
  }
  const at = ray.ray.at(SKY, new THREE.Vector3());
  return { x: round(at.x), y: round(-at.z), z: round(at.y), on: "nothing", what: "" };
};
const onScreen = ({ x, y, z }: Pick<Spot, "x" | "y" | "z">): { x: number; y: number; far: number } | null => {
  if (!ways) return null;
  const at = new THREE.Vector3(x, z, -y), far = at.distanceTo(ways.camera.position), { x: u, y: v, z: deep } = at.project(ways.camera);
  return deep > 1 || Math.abs(u) > 1.1 || Math.abs(v) > 1.1 ? null : { x: ((u + 1) / 2) * innerWidth, y: ((1 - v) / 2) * innerHeight, far };
};
const picture = (): Promise<Blob | null> => new Promise((done) => { waiting = done; });
const copy = (canvas: HTMLCanvasElement, at: { x: number; y: number } | null, done: (jpeg: Blob | null) => void): void => {
  const out = document.createElement("canvas"), k = Math.min(1, WIDE / canvas.width), g = out.getContext("2d");
  out.width = canvas.width * k;
  out.height = canvas.height * k;
  if (!g) { done(null); return; }
  g.drawImage(canvas, 0, 0, out.width, out.height);
  if (at) for (const [colour, wide] of [["#fff", 7], ["#ff9500", 3.5]] as const) { g.beginPath(); g.arc(at.x * (out.width / innerWidth), at.y * (out.height / innerHeight), 26, 0, 7); g.lineWidth = wide; g.strokeStyle = colour; g.stroke(); }
  out.toBlob(done, "image/jpeg", GOOD);
};
const alive = (w: Wish): boolean => w.state !== "seen" && (w.eye.indoors === null) === (me.indoors === null);
const lay = (name: string, spot: Pick<Spot, "x" | "y" | "z">): void => {
  const e = marks.get(name), at = onScreen(spot), show = at !== null && at.far < FAR && !hidden.has(name);
  if (!e) return;
  e.style.visibility = show ? "visible" : "hidden";
  if (at) e.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`;
};
const look = (): void => {
  const all = Object.entries(live.get().wish).filter(([, w]) => alive(w)), [name, spot] = all[turn++ % (all.length || 1)] ?? [];
  if (!name || !spot || !ways) return;
  const at = onScreen(spot), h = at && ways.hit(at.x, at.y);
  if (at && h && h.far < at.far - SLACK - at.far * 0.03) hidden.add(name); else hidden.delete(name);
};

export const PIN = "pin";
export const tell = {
  get: (): State => state,
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
  mark: (name: string) => (e: HTMLElement | null): void => { if (e) marks.set(name, e); else marks.delete(name); },
  alive,
  open: (): void => {
    const [x, y] = (input.device() === "mouse" ? ways?.pointer() : null) ?? [innerWidth / 2, innerHeight / 2];
    set({ open: true, pin: pick(x, y), lost: false });
    input.layer("tell", true);
  },
  close: (): void => { set({ open: false, pin: null, busy: false, lost: false }); input.layer("tell", false); },
  tap: (x: number, y: number): boolean => { if (state.open) set({ pin: pick(x, y) ?? state.pin }); return state.open; },
  nudge: ([x, y]: readonly [number, number], dt: number): void => { const at = state.pin && (x || y) ? onScreen(state.pin) : null, pin = at && pick(at.x + x * PACE * dt, at.y - y * PACE * dt); if (pin) set({ pin }); },
  send: async (text: string): Promise<boolean> => {
    const { pin, busy } = state;
    if (!pin || busy || !text.trim()) return false;
    set({ busy: true, lost: false });
    const id = `w-${Date.now().toString(36)}`, { month, hour } = world.get(), { x, y, look: facing, tilt, lift, indoors } = me;
    const value: Told = { ...pin, text, street: ways?.street(pin.x, pin.y) ?? "", eye: { x: round(x), y: round(y), look: round(facing, 1000), tilt: round(tilt, 1000), lift: round(lift), indoors }, world: me.dream ? "solarpunk" : "today", month, hour: round(hour) };
    try {
      const jpeg = await picture(), shot = jpeg && (await live.picture(id, jpeg)) ? id : null;
      if (!(await live.send({ kind: "wish", id, value: { ...value, shot } }))) throw new Error("refused");
      tell.close();
      return true;
    } catch (e) { console.warn("not sent", String(e)); set({ busy: false, lost: true }); return false; }
  },
  seen: (id: string): void => { const w = live.get().wish[id]; if (w?.state === "done") void live.send({ kind: "wish", id, value: { ...w, state: "seen" } }).catch(() => {}); },
  start: (all: Ways): void => {
    ways = all;
    input.on("tell", tell.open);
    input.on("untell", tell.close);
  },
  look,
  drawn: (): void => {
    if (state.pin) lay(PIN, state.pin);
    for (const [id, w] of Object.entries(live.get().wish)) if (alive(w)) lay(id, w);
    if (waiting && ways) { const done = waiting; waiting = null; copy(ways.canvas, state.pin && onScreen(state.pin), done); }
  },
};
