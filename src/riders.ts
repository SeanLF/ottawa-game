import * as THREE from "three";
import { company } from "./bodies";
import { me } from "./core";
import { actOf, lean, type Motion, pedal, pickOther, type Rows } from "./people/motion";
import table from "./people/riders.json";
import { drive, packed, type Vehicle, type Yard } from "./wheels";

export interface Rider { who: number; own: number; slot: number; shape: number; shell: number }
export interface Cyclist { x: number; y: number; kind: number; v: number; paint: THREE.Color; draw: number; look: number; move: Motion; rider: Rider | null; yard: Yard | null }
type Style = keyof typeof table.bare;
const RAISED = 0.6, NEAR = 32;
const chosen = (of: Record<string, number>, toss: number): string => { const all = Object.entries(of); let left = toss * all.reduce((a, [, n]) => a + n, 0); for (const [k, n] of all) { left -= n; if (left <= 0) return k; } return all[0][0]; };
export const riders = async (scene: THREE.Scene) => {
  const { list, seats, begin, set } = await company(scene), rows = list.map(({ frames }) => Object.fromEntries(Object.entries(seats.rows).map(([fit, { ride, stop }]) => [fit, { ride: [ride[0] + frames, ride[1]], stop: [stop[0] + frames, stop[1]] } satisfies Rows])));
  const tilt = new THREE.Matrix4(), cap = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), across = new THREE.Vector3(1, 0, 0), tone = new THREE.Vector4();
  const seatOf = (who: number, bike: Vehicle) => { const seat = seats.people[list[who].id], fit = bike.fit ?? "upright"; return { seat, fit, raise: seat.raise[fit] - RAISED }; };
  const mount = (r: Cyclist, others: Iterable<Cyclist>, chance: () => number): void => {
    if (!r.yard) return;
    const taken = new Set<number>(), style = r.yard.list[r.kind].id.slice(5) as Style, who = (() => { for (const o of others) if (o.rider && Math.hypot(o.x - r.x, o.y - r.y) < table.apart) taken.add(o.rider.who); return pickOther(list.length, taken, chance()); })();
    const shape = r.yard.list.findIndex((v) => v.id === `helmet-${chosen(table.helmets[style], chance())}`), slot = chance() < table.bare[style] || shape < 0 || table.covered.includes(list[who].id) ? -1 : r.yard.slots.pop() ?? -1;
    r.rider = { who, own: Math.floor(chance() * 4096), slot, shape, shell: packed(new THREE.Color(chosen(table.shells, chance()))) };
  };
  const part = (r: Cyclist): void => {
    if (!r.rider || !r.yard || r.rider.slot < 0) return;
    r.yard.cars.setVisibleAt(r.rider.slot, false);
    r.yard.shade.setVisibleAt(r.rider.slot, false);
    r.yard.slots.push(r.rider.slot);
    r.rider.slot = -1;
  };
  const step = (r: Cyclist, pull: number, dt: number): void => { if (r.yard && r.rider) r.move = pedal(r.move, r.v, pull, r.yard.list[r.kind].gear ?? 5, seats.stop, dt); };
  const tip = (r: Cyclist, place: THREE.Matrix4): THREE.Matrix4 => place.multiply(tilt.makeRotationZ(-lean(r.move, r.v) - r.move.down * 0.06));
  const wind = (r: Cyclist): number => (r.yard && r.rider ? drive(r.move.crank, seatOf(r.rider.who, r.yard.list[r.kind]).raise) : 0);
  const show = (r: Cyclist, place: THREE.Matrix4): void => {
    if (!r.rider || !r.yard) return;
    const { who, slot, shape, shell } = r.rider, { cars, shapeAt } = r.yard, { seat, fit } = seatOf(who, r.yard.list[r.kind]);
    set(who, r.x, r.y, place, actOf(r.move, rows[who][fit]), r.rider.own, slot >= 0);
    if (slot < 0) return;
    const poses = seat.heads[fit], f = r.move.down * (poses.length - 1), k = Math.min(poses.length - 2, Math.floor(f)), [a, b] = [poses[k], poses[k + 1]], mix = (q: number) => a[q] + (b[q] - a[q]) * (f - k), { skull } = seat;
    turn.setFromAxisAngle(across, mix(3));
    cap.compose(at.fromArray(skull.at).applyQuaternion(turn).add(size.set(mix(0), mix(1), mix(2))), turn, size.fromArray(skull.size)).premultiply(place);
    cars.setGeometryIdAt(slot, shapeAt[shape * 2 + (Math.hypot(r.x - me.x, r.y - me.y) + me.lift < NEAR ? 0 : 1)]).setMatrixAt(slot, cap);
    cars.setColorAt(slot, tone.set(shell, 0, 0, 0) as unknown as THREE.Color);
    cars.setVisibleAt(slot, true);
  };
  return { begin, mount, part, step, tip, wind, show };
};
