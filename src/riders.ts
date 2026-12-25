import * as THREE from "three";
import { company, type Seat } from "./bodies";
import { me } from "./core";
import { actOf, lean, type Motion, pedal, pickOther, type Rows, standing } from "./people/motion";
import table from "./people/riders.json";
import { chosen } from "./people/chosen";
import { drive, packed, type Vehicle, type Yard } from "./wheels";
import { toss } from "./people/clothes";
import { world as town } from "./world";

interface Child { who: number; own: number; size: number; slot: number; shell: number }
export interface Rider { child?: Child; glance?: number; who: number; own: number; slot: number; shape: number; shell: number }
export interface Cyclist { x: number; y: number; kind: number; v: number; paint: THREE.Color; draw: number; look: number; move: Motion; rider: Rider | null; yard: Yard | null }
export { chosen };
type Style = keyof typeof table.bare;
const RAISED = 0.6, NEAR = 32;
export const riders = async (scene: THREE.Scene) => {
  const { all, list, grown, seats, perched, begin, set, learn } = await company(scene), small = table.child.people.map((id) => all.findIndex((k) => k.id === id)), rows = list.map(({ frames }) => Object.fromEntries(Object.entries(seats.rows).map(([fit, { ride, stop }]) => [fit, { ride: [ride[0] + frames, ride[1]], stop: [stop[0] + frames, stop[1]] } satisfies Rows])));
  const tilt = new THREE.Matrix4(), cap = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), across = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0), bent = new THREE.Quaternion(), tone = new THREE.Vector4(), seated = new THREE.Matrix4(), bowl = (yard: Yard) => yard.list.findIndex((v) => v.id === "helmet-bowl");
  const seatOf = (who: number, bike: Vehicle) => { const seat = seats.people[list[who].id], fit = bike.fit ?? "upright"; return { seat, fit, raise: seat.raise[fit] - RAISED }; };
  let learnt = false;
  const mount = (r: Cyclist, others: Iterable<Cyclist>, chance: () => number): void => {
    if (!r.yard) return;
    const taken = new Set<number>(), style = r.yard.list[r.kind].id.slice(5) as Style, who = (() => { for (const o of others) if (o.rider && Math.hypot(o.x - r.x, o.y - r.y) < table.apart) taken.add(o.rider.who); return pickOther(list.length, taken, chance()); })();
    if (r.yard.list[r.kind].act) {
      if (!learnt) { learnt = true; learn("gliding-1").catch((e) => { console.warn("no standing riders", String(e)); }); }
      r.rider = { who, own: Math.floor(chance() * 4096), slot: -1, shape: -1, shell: 0 };
      return;
    }
    const shape = r.yard.list.findIndex((v) => v.id === `helmet-${chosen(table.helmets[style], chance())}`), slot = chance() < table.bare[style] || shape < 0 || table.covered.includes(list[who].id) ? -1 : r.yard.slots.pop() ?? -1;
    r.rider = { who, own: Math.floor(chance() * 4096), slot, shape, shell: packed(new THREE.Color(chosen(table.shells, chance()))) };
    const { share, hours, size: [least, big] } = table.child, { own } = r.rider, luck = (k: number) => toss(own, 20 + k);
    if (luck(0) < ((share as Record<string, number>)[style] ?? 0) && town.get().hour > hours[0] && town.get().hour < hours[1]) r.rider.child = { who: small[Math.floor(luck(1) * small.length)], own: Math.floor(luck(2) * 4096), size: least + (big - least) * luck(3), slot: r.yard.slots.pop() ?? -1, shell: packed(new THREE.Color(chosen(table.shells, luck(4)))) };
  };
  const part = (r: Cyclist): void => {
    for (const w of [r.rider, r.rider?.child]) {
      if (!w || !r.yard || w.slot < 0) continue;
      r.yard.cars.setVisibleAt(w.slot, false);
      r.yard.shade.setVisibleAt(w.slot, false);
      r.yard.slots.push(w.slot);
      w.slot = -1;
    }
  };
  const step = (r: Cyclist, pull: number, dt: number): void => { if (r.yard && r.rider) r.move = pedal(r.move, r.v, pull, r.yard.list[r.kind].gear ?? 5, seats.stop, dt); };
  const tip = (r: Cyclist, place: THREE.Matrix4): THREE.Matrix4 => place.multiply(tilt.makeRotationZ(-lean(r.move, r.v) - r.move.down * 0.06));
  const wind = (r: Cyclist): number => (r.yard && r.rider && !r.yard.list[r.kind].act ? drive(r.move.crank, seatOf(r.rider.who, r.yard.list[r.kind]).raise) : 0);
  const wear = (r: Cyclist, slot: number, shape: number, shell: number, [x, y, z, nod]: readonly number[], skull: Seat["skull"], place: THREE.Matrix4, glance = 0): void => {
    if (!r.yard) return;
    const { cars, shapeAt } = r.yard;
    turn.setFromAxisAngle(up, glance).multiply(bent.setFromAxisAngle(across, nod));
    cap.compose(at.fromArray(skull.at).applyQuaternion(turn).add(size.set(x, y, z)), turn, size.fromArray(skull.size)).premultiply(place);
    cars.setGeometryIdAt(slot, shapeAt[shape * 2 + (Math.hypot(r.x - me.x, r.y - me.y) + me.lift < NEAR ? 0 : 1)]).setMatrixAt(slot, cap);
    cars.setColorAt(slot, tone.set(shell, 0, 0, 0) as unknown as THREE.Color);
    cars.setVisibleAt(slot, true);
  };
  const show = (r: Cyclist, place: THREE.Matrix4, peek = 0, dt = 1): void => {
    if (!r.rider || !r.yard) return;
    const { who, slot, shape, shell, child } = r.rider, glance = r.rider.glance = (r.rider.glance ?? 0) + (peek - (r.rider.glance ?? 0)) * Math.min(1, dt * 9), { act } = r.yard.list[r.kind];
    if (act) { set(who, r.x, r.y, place, standing(list[who].acts, act, r.v, r.rider.own), r.rider.own, false, glance); return; }
    const { seat, fit } = seatOf(who, r.yard.list[r.kind]);
    set(who, r.x, r.y, place, actOf(r.move, rows[who][fit]), r.rider.own, slot >= 0, glance);
    if (child) {
      const { acts, id } = all[child.who], [first] = acts.perch, { head, skull } = perched[id];
      seated.compose(at.fromArray(table.child.seat), turn.identity(), size.setScalar(child.size)).premultiply(place);
      set(child.who, r.x, r.y, seated, [first, 1, 0, 0], child.own, child.slot >= 0);
      if (child.slot >= 0) wear(r, child.slot, bowl(r.yard), child.shell, head, skull, seated);
    }
    if (slot < 0) return;
    const poses = seat.heads[fit], f = r.move.down * (poses.length - 1), k = Math.min(poses.length - 2, Math.floor(f)), [a, b] = [poses[k], poses[k + 1]];
    wear(r, slot, shape, shell, a.map((from, q) => from + (b[q] - from) * (f - k)), seat.skull, place, glance);
  };
  return { grown, begin, mount, part, step, tip, wind, show, nameOf: ({ who }: Rider): string => list[who].id };
};
