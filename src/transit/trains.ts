import * as THREE from "three";
import { me } from "../core";
import { flow } from "../world";
import { type Coach, coach, leaf, type Look, type Section } from "./coach";
import type { blinds } from "./blinds";
import { long, parts, type Place, places, wide } from "./cars";
import kinds from "./kinds.json" with { type: "json" };
import rules from "./rules.json" with { type: "json" };
import { type Plan, queue } from "./queue";
import type { Box } from "./sight";
import { at, type Moment, open, type Path, type Raw, running, spot, TRAIN, type Trip, TUNNEL } from "./timetable";
import { type Station, track } from "./track";

export interface Rails extends Pick<Raw, "routes" | "signs" | "stops" | "paths" | "runs" | "trips"> { edges: number[]; stations: Station[] }
interface Train { trip: Trip; path: Path; now: Moment; roll: number; brake: number; seen: number; seed: number; load: number; boxes: Box[] }
const { train: how } = rules, { tyre } = kinds.train;
const PLACES: Place[] = [], SPREAD = 0.61803, platform = (raw: Rails, doors: Map<string, number[]>): Plan => ({
  each: how.each, line: 40, people: how.people, inside: true, dream: true,
  place: (path, s, k, stop) => { if (spot(path, s).kind === TUNNEL) return null; const p = spot(path, s + (((k * SPREAD + stop * 0.37) % 1) - 0.5) * 56), edge = raw.edges[stop], off = edge + Math.sign(edge) * (0.95 + ((k * 0.7548) % 1) * 1.1), face = Math.atan2(p.dx * Math.sign(edge), -p.dy * Math.sign(edge)); return { x: p.x + p.dy * off, y: p.y - p.dx * off, face }; },
  door: ({ boxes }, x, y, stop) => { const side = Math.sign(raw.edges[stop]) * 0.95; let best: [number, number] = [x, y], far = Infinity; for (const b of boxes) for (const d of doors.get(b.id ?? "") ?? []) { const at: [number, number] = [b.x + b.dx * d + b.dy * side, b.y + b.dy * d - b.dx * side], l = Math.hypot(at[0] - x, at[1] - y); if (l < far) { far = l; best = at; } } return best; },
});
export const trains = async (scene: THREE.Scene, raw: Rails, sections: Section[], blind: ReturnType<typeof blinds>, cells: Map<string, number[]>, land: Parameters<typeof queue>[2]) => {
  const book = open(raw, TRAIN), way = track(scene, book, raw.stations, raw.edges), models = new Map<string, Coach>(), fleet = new Map<Trip, Train>(), rides: Box[] = [];
  await Promise.all([...new Set(parts.map(([id]) => id))].map(async (id) => { const section = sections.find((s) => s.id === id); if (!section) throw new Error(`no model ${id}`); models.set(id, await coach(scene, section, blind, [id === "rail-front" ? section.front : 20, long], how.most * (id === "rail-mid" ? 2 : 1))); }));
  const waiting = await queue(book, fleet, land, platform(raw, new Map(sections.map((s) => [s.id, s.doors]))));
  const place = new THREE.Matrix4(), ahead = new THREE.Vector3(), up = new THREE.Vector3(), left = new THREE.Vector3();
  let listed = -1e9;
  const step = (clock: number, dt: number, on: boolean): void => {
    rides.length = 0;
    way.step();
    leaf.value = me.dream;
    if (!on) fleet.clear();
    else {
      if (Math.abs(clock - listed) > 1) { for (const trip of running(book.trips, clock)) if (!fleet.has(trip)) { const seed = ((trip.id * 0.61803) % 1 + 1) % 1; fleet.set(trip, { trip, path: book.path(trip.path), now: at(trip, book.path(trip.path), clock), roll: seed, brake: 0, seen: listed < 0 || Math.abs(clock - listed) > 5 ? 1 : 0, seed, load: Math.min(0.9, 0.1 + 0.6 * flow("people") * (0.5 + seed)), boxes: [] }); } listed = clock; }
      for (const [trip, t] of fleet) {
        const was = t.now, gone = clock > trip.to || clock < trip.from;
        t.now = at(trip, t.path, clock);
        t.seen = Math.max(0, Math.min(1, t.seen + (gone ? -dt : dt) / 0.8));
        if (gone && !t.seen || Math.abs(t.now.s - was.s) > 400 && gone) { fleet.delete(trip); continue; }
        t.roll = (t.roll + Math.max(0, t.now.s - was.s) / tyre) % (Math.PI * 2);
        t.brake = t.now.v < 0.15 || (was.v - t.now.v) / Math.max(dt, 1e-3) > 0.4 ? Math.min(1, t.brake + dt * 9) : Math.max(0, t.brake - dt * 5);
        t.boxes.length = 0;
        const p = spot(t.path, t.now.s), away = Math.hypot(p.x - me.x, p.y - me.y);
        if (away > how.see + long) continue;
        const side = Math.sign(raw.edges[t.now.stop] ?? 1) || 1, cell = cells.get(`${raw.routes[trip.route]} ${raw.signs[trip.sign]}`)?.[0] ?? 0, look: Look = { roll: t.roll, steer: 0, door: t.now.stop < 0 ? 0 : t.now.door * (Math.sign(raw.edges[trip.stops[t.now.stop]]) || side), bend: 0, brake: t.brake, sign: cell, turn: 0, seen: t.seen, seed: t.seed, load: t.load };
        for (const f of places(t.path, t.now.s, PLACES)) {
          const m = models.get(f.id);
          if (!m || f.hidden) continue;
          const far = Math.hypot(f.x - me.x, f.y - me.y);
          t.boxes.push({ id: f.id, x: f.x, y: f.y, z: f.z, dx: f.dx, dy: f.dy, front: m.section.front, rear: m.section.rear, wide, v: t.now.v, door: Math.abs(look.door) });
          ahead.set(f.dx, f.rise, -f.dy).normalize();
          left.set(-f.dy, 0, -f.dx);
          up.crossVectors(ahead, left).normalize();
          m.put(place.makeBasis(left, up, ahead).setPosition(f.x, f.z, -f.y), look, far + me.lift * 0.6);
        }
        if (away < rules.watch) rides.push(...t.boxes);
      }
    }
    waiting.step(clock, dt);
  };
  return { step, models: [...models.values()], rides, fleet, book, stations: raw.stations, edges: raw.edges, pieces: way.pieces, waiting: waiting.here };
};
export type Trains = Awaited<ReturnType<typeof trains>>;
