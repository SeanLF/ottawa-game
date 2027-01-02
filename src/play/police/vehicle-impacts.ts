import { happen } from "../../base/core/game-events.ts";
import { heard } from "../../base/core/hearing.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { aftermath } from "../../life/people/aftermath.ts";
import { rowOf } from "../../life/people/clothes.ts";
import { deeds } from "../../life/people/harm.ts";
import type { Folk, Person } from "../../life/people/person.ts";
import { blowOf, isLight, isShaped, tumbling } from "../../life/physics/city-physics-bridge.ts";
import { mayBeHit } from "../../life/physics/hit-detection.ts";
import { rearOf } from "../../life/public-transport/articulation.ts";
import type { Parked, Ride } from "../../life/traffic/ride.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import { heft, share, weightOf } from "../../life/traffic/vehicle-weight.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { young } from "../character/current-character.ts";
import { met as onHis } from "../player/bridge-levels.ts";
import { taken } from "../player/current-vehicle.ts";
import { rows, type Vehicle } from "../player/move.ts";
import type { Sort } from "./despawn-rules.ts";
import type { wanted } from "./law-enforcement.ts";
import { misses } from "./near-misses.ts";
import { fair, oath } from "./officer-costume.ts";
import { type Body, leapt, pushed, ram, under } from "./ram.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { halts, jumps, struck } from "./vehicle-hit.ts";
import type { Spot } from "./vehicle-theft.ts";
import { byGrave } from "./war-memorial.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  leave: (roll?: { vx: number; vy: number }) => void;
  motorOf: (model: string) => ReturnType<NonNullable<ReturnType<Site["street"]>>["make"]> | null;
  parks: (at: Omit<Parked, "kind" | "draw" | "yard">, as: Sort) => Parked | null;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
  suffers: (much: number, into?: number) => void;
}

const HORNS = 45,
  STOREY = 2.2;

export const hittable = (crowd: Folk, p: Person, grave = false): boolean =>
  !young() &&
  fair(p) &&
  mayBeHit({ child: crowd.child(p), spared: crowd.spared(p), pram: crowd.parts.get(p)?.shown === "pram", grave });

export const vehicleImpacts = (state: TheftState, needs: Needs) => {
  const close = misses(),
    HIM = { front: 0.3, rear: -0.3, wide: 0.6 };
  const bodyOf = (ride: Vehicle): Body => {
    const own = taken.now && needs.motorOf(taken.now.model),
      { long, wide } = rows[ride];
    return own || { front: long + 0.2, rear: -0.6, wide: Math.min(wide * 2, 0.9) };
  };
  const blows = (ride: Vehicle, speed: number): ReturnType<typeof blowOf> =>
    isLight(weightOf(ride)) || !rows[ride].engine
      ? blowOf(weightOf(ride), Math.cos(state.last.face) * speed, Math.sin(state.last.face) * speed)
      : undefined;
  const unhorsed = (street: Traffic, crowd: Folk, r: Ride, at: Spot & { face: number }, body: Body): Person | null => {
    const got = street.take(r),
      to = got && leapt(at, body, got);
    if (!got || !to) return null;
    needs.parks(
      {
        model: got.model,
        paint: got.paint,
        x: to.x + Math.cos(at.face),
        y: to.y + Math.sin(at.face),
        z: got.z,
        face: got.face + 0.7,
      },
      "lies",
    );
    return crowd.alight(got.rider, { ...to, z: got.z, face: got.face });
  };
  const falls = (p: Person, vx: number, vy: number): void => {
    const v = Math.hypot(vx, vy) || 1,
      speed = Math.min(v, ram.rolls.most),
      harm = needs.law.is(p) ? null : aftermath.ran(p, "car", speed),
      x = (vx / v) * speed,
      y = (vy / v) * speed;
    if (harm !== "stumbles")
      state.gun?.knock(p, x * 0.7, y * 0.7, harm ? harm === "dead" : undefined, () =>
        tumbling.met(p, blowOf(ram.rolls.kilos, x, y)),
      );
    state.sound.thud();
    needs.did(harm ? deeds[harm] : "ran", true);
  };
  const rams = (crowd: Folk, ride: Vehicle, speed: number, dt: number): void => {
    const { face } = state.last,
      front = { x: me.x, y: me.y, face },
      motor = bodyOf(ride),
      joint = taken.now?.joint,
      rear = joint === undefined ? null : rearOf(front, joint),
      street = needs.site.street(),
      riders = needs.law.riders();
    if (speed < ram.swift || !state.gun?.taught()) return;
    for (const [at, body] of [[front, motor] as const, ...(rear ? [[rear, rear] as const] : [])]) {
      for (const p of crowd.people) {
        if (
          (state.alighted.get(p) ?? 0) > uni.uT.value ||
          !onHis(state.last.z, p.z) ||
          state.gun.fallen(p) ||
          aftermath.suffers(p) ||
          Math.abs(p.x - at.x) + Math.abs(p.y - at.y) > 14 ||
          !under(at, body, speed * dt * 2, p)
        )
          continue;
        if (!hittable(crowd, p)) {
          const to = leapt(at, body, p);
          if (needs.site.free(to.x, to.y)) Object.assign(p, to);
          continue;
        }
        if (riders.includes(p)) needs.law.bolts(p, face);
        const harm = needs.law.is(p) ? null : aftermath.ran(p, ride, speed);
        if (harm !== "dead" && !crowd.quiet(p)) happen("ran", needs.law.is(p) ? "officer" : "person", speed);
        if (harm === "stumbles") {
          const to = leapt(at, body, p);
          if (needs.site.free(to.x, to.y)) Object.assign(p, to);
        } else
          state.gun.knock(p, ...pushed(at, p, speed), harm ? harm === "dead" : undefined, () =>
            tumbling.met(p, blows(ride, speed)),
          );
        state.sound.thud();
        needs.did(harm ? deeds[harm] : "ran", true);
        needs.suffers(ram.body);
      }
      for (const b of crowd.herd)
        if (
          !b.bolts &&
          onHis(state.last.z, b.z) &&
          Math.abs(b.x - at.x) + Math.abs(b.y - at.y) < 14 &&
          under(at, body, speed * dt * 2, b, 1)
        ) {
          b.bolts = { since: uni.uT.value, way: face };
          state.sound.thud();
          needs.suffers(ram.body);
        }
      if (!street || young()) return;
      for (const r of [...street.rides]) {
        if (
          !onHis(state.last.z, r.z) ||
          share(weightOf(ride), heft(r)) > 0 ||
          !r.rider ||
          r.rider.child ||
          oath() ||
          rowOf(street.who(r)).spared ||
          Math.abs(r.x - at.x) + Math.abs(r.y - at.y) > 14 ||
          !under(at, body, speed * dt * 2, r, 0.8)
        )
          continue;
        const who = unhorsed(street, crowd, r, at, body);
        const harm = who && aftermath.ran(who, ride, speed);
        if (who && harm !== "dead") happen("ran", "person", speed);
        if (who && harm !== "stumbles")
          state.gun.knock(who, ...pushed(at, who, speed), harm === "dead", () => tumbling.met(who, blows(ride, speed)));
        state.sound.thud();
        needs.did(harm ? deeds[harm] : "ran", true);
        needs.suffers(ram.body);
      }
    }
  };
  const spared = (him: Parameters<typeof struck>[1], z: number): void => {
    for (const b of needs.site.rolling()) {
      if (Math.abs(b.x - me.x) + Math.abs(b.y - me.y) > 30 || Math.abs(b.z - z) > STOREY || !halts(b, him)) continue;
      const v = b.v;
      b.v = 0;
      if (v < ram.struck.least || !struck({ ...b, v }, him)) continue;
      const to = jumps(b, him).find((p) => needs.site.free(p.x, p.y));
      if (to) {
        me.x = to.x;
        me.y = to.y;
      }
    }
  };
  const runsOver = (pose: ReturnType<typeof needs.site.pose>): void => {
    const ride = pose.ride as Vehicle | null,
      street = needs.site.street();
    for (const r of street?.rides ?? [])
      if (r.eyes?.honks) {
        r.eyes.honks = false;
        if (r.fleet !== "bikes" && Math.hypot(r.x - me.x, r.y - me.y) < HORNS) state.sound.horn(heard(r, me));
      }
    if (offered.carried || jet.now || (ride && rows[ride].found)) return;
    const him = { x: me.x, y: me.y, vx: Math.cos(pose.face) * pose.speed, vy: Math.sin(pose.face) * pose.speed };
    if (young()) {
      spared(him, pose.z);
      return;
    }
    for (const b of needs.site.rolling()) {
      if (
        (b as Ride).free ||
        b.v < ram.struck.least ||
        Math.abs(b.x - me.x) + Math.abs(b.y - me.y) > 30 ||
        Math.abs(b.z - pose.z) > STOREY
      )
        continue;
      const blow = struck(b, him);
      if (!blow) continue;
      if (ride) {
        if (taken.now) needs.leave();
        world.set({ ride: "walk" });
      }
      if (!needs.site.throws(blow.vx, blow.vy, blow.up, undefined, isShaped(b))) return;
      const driver = street?.rides.find((r) => r === b);
      if (driver) driver.eyes = { since: 0, last: 0, slow: 0, honks: false };
      state.sound.thud();
      if (blow.speed > 8) state.sound.crash(0.3);
      happen("hurt", "struck", blow.speed);
      close.clear();
      return;
    }
    const drives = ride !== null && !isLight(weightOf(ride)),
      own = drives ? bodyOf(ride) : HIM,
      near = close.step(
        { ...own, x: me.x, y: me.y, z: pose.z, dx: Math.cos(pose.face), dy: Math.sin(pose.face), v: pose.speed },
        needs.site.rolling().filter((b) => !(b as Ride).free),
        drives ? "ride" : "foot",
      );
    if (near !== null && !byGrave(me)) happen("close", drives ? "pass" : "traffic", near);
  };
  return { bodyOf, blows, unhorsed, falls, rams, spared, runsOver };
};
