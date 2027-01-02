import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Parked } from "../../life/traffic/ride.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { sky } from "../flying/balloon-controls.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import { leaving } from "../player/dismount-request.ts";
import { chooseOut, coasts } from "../player/getout.ts";
import { rows, type Vehicle } from "../player/move.ts";
import type { Sort } from "./despawn-rules.ts";
import type { wanted } from "./law-enforcement.ts";
import { WRECK } from "./ram.ts";
import { BESIDE } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Left, Loose, Site } from "./theft-types.ts";
import { landing, rides, type Spot } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  motorOf: (model: string) => ReturnType<NonNullable<ReturnType<Site["street"]>>["make"]> | null;
}

const NEXT = 0.6;

export const stay = (
  state: TheftState,
  thing: Spot,
  says: string,
  there: () => boolean,
  clear: () => void,
  as: Sort,
): void => {
  state.left.push({ sort: as, since: uni.uT.value, thing, says, there, clear, held: 0, told: false });
};
export const parks = (
  state: TheftState,
  site: Site,
  at: Omit<Parked, "kind" | "draw" | "yard">,
  as: Sort,
): Parked | null => {
  const street = site.street(),
    one = street?.park(at, as !== "lies") ?? null;
  if (street && one)
    stay(
      state,
      one,
      as === "lies" ? "" : (rides.takes[one.model]?.says ?? "car"),
      () => street.parked.includes(one),
      () => {
        street.unpark(one);
      },
      as,
    );
  return one;
};
export const clears = (state: TheftState, s: Left): void => {
  state.left.splice(state.left.indexOf(s), 1);
  s.clear();
};
export const known = (state: TheftState, o: object | undefined): Left | undefined =>
  state.left.find((s) => s.thing === o);
export const parkedOwn = (state: TheftState, site: Site, w: { model: string; paint: string }): Left | undefined =>
  state.left.find(({ sort: as, thing: one }) => {
    const p = site.street()?.parked.find((q) => q === one),
      m = site.machines().find((q) => q === one);
    return as !== "lies" && (p ? p.model === w.model && p.paint === w.paint : m?.fleet === w.model);
  });

export const leavingVehicles = (state: TheftState, needs: Needs) => {
  const { site, law, motorOf } = needs;
  const keep = (thing: Spot, says: string, there: () => boolean, clear: () => void, as: Sort): void => {
    stay(state, thing, says, there, clear, as);
  };
  const park = (at: Omit<Parked, "kind" | "draw" | "yard">, as: Sort): Parked | null => parks(state, site, at, as);
  const leave = (roll?: { vx: number; vy: number }): void => {
    const own = taken.now,
      street = site.street(),
      crowd = site.crowd(),
      horse = state.steed ?? law.horse(),
      as = state.sort;
    taken.now = null;
    state.steed = null;
    state.sort = "took";
    if (!own) return;
    const beside2 = (x: number, y: number): boolean =>
      site.free(x, y) && !crowd?.people.some((p) => Math.abs(p.x - x) < NEXT && Math.abs(p.y - y) < NEXT);
    const { x, y, z, face } = state.last,
      side = [1, -1]
        .map((s) => ({ x: x + Math.sin(face) * BESIDE * s, y: y - Math.cos(face) * BESIDE * s }))
        .find((p) => site.free(p.x, p.y)) ?? { x, y };
    if (state.his) {
      const m = state.his;
      state.his = null;
      Object.assign(m, { his: "stands" });
      keep(
        m,
        rides.takes[m.fleet].says,
        () => site.machines().includes(m),
        () => {
          m.his = "goes";
        },
        as === "own" ? "own" : "took",
      );
      const out = landing(
        { x, y, face },
        { x: x - Math.sin(face), y: y + Math.cos(face) },
        m.wide / 2 + BESIDE,
        beside2,
      );
      me.x = out.x;
      me.y = out.y;
      worn.now = 0;
      return;
    }
    if (state.wagon) {
      const w = state.wagon,
        out = landing({ x, y, face }, { x: x - Math.sin(face), y: y + Math.cos(face) }, w.wide / 2 + BESIDE, beside2);
      state.wagon = null;
      if (street?.returns(w, { x, y, z, face }))
        keep(
          w,
          rides.takes[own.model].says,
          () => street.rides.includes(w),
          () => {
            street.clears(w);
          },
          "took",
        );
      me.x = out.x;
      me.y = out.y;
      worn.now = 0;
      return;
    }
    if (own.ride === "horse") {
      if (crowd && horse !== null) {
        const b: Loose = { kind: horse, ...side, z, face, home: side };
        crowd.herd.push(b);
        keep(
          b,
          "",
          () => crowd.herd.includes(b),
          () => {
            crowd.herd.splice(crowd.herd.indexOf(b), 1);
          },
          "took",
        );
      }
      return;
    }
    const motor = motorOf(own.model),
      one = park(
        {
          model: own.model,
          paint: own.paint,
          harm: worn.harm,
          joint: own.joint,
          bare: own.bare,
          ...(motor || roll ? { x, y } : side),
          z,
          face,
        },
        as,
      );
    if (roll && one) state.rolling.push({ one, ride: own.ride, vx: roll.vx, vy: roll.vy });
    if (motor) {
      const out = landing(
        { x, y, face },
        { x: x - Math.sin(face), y: y + Math.cos(face) },
        motor.wide / 2 + BESIDE,
        beside2,
      );
      me.x = out.x;
      me.y = out.y;
    }
    if (one && worn.flat) state.flats.add(one);
    if (one) {
      if (worn.now >= WRECK) state.wrecks.set(one, uni.uT.value);
      else state.suffered.set(one, worn.now);
    }
    worn.now = 0;
  };
  const askOut = (force = false, then?: () => void): boolean => {
    const pose = site.pose(),
      ride = pose.ride;
    if (!ride || ride === "walk" || pose.sits || offered.carried) return false;
    const row = rows[ride as Vehicle];
    if (!row) return false;
    const was = leaving.brake === ride,
      water = ride === "boat" || row.kind === "boat";
    const finish = (): void => {
      leaving.brake = null;
      leaving.then = null;
      if (taken.now) leave();
      world.set({ ride: "walk" });
      then?.();
    };
    if (force) {
      finish();
      return true;
    }
    const choice = chooseOut(row.kind, Math.abs(pose.speed), was, water, sky.up);
    if (choice === "as now" || choice === "steps out") {
      finish();
      return true;
    }
    if (choice === "brakes") {
      leaving.brake = ride;
      leaving.gas = true;
      leaving.then = then ?? null;
      return true;
    }
    leaving.brake = null;
    leaving.then = null;
    const { face } = pose,
      speed = Math.abs(pose.speed),
      c = Math.cos(face),
      s = Math.sin(face),
      side = row.arms === "window" ? 1 : -1,
      vx = c * speed - s * side * speed * 0.6,
      vy = s * speed + c * side * speed * 0.6;
    if (taken.now) leave({ vx, vy });
    world.set({ ride: "walk" });
    site.thrownOut?.(vx, vy, speed);
    then?.();
    return true;
  };
  leaving.ask = askOut;
  const rollEmpty = (dt: number): void => {
    const street = site.street();
    if (!street) return;
    for (let k = state.rolling.length - 1; k >= 0; k -= 1)
      if (!street.parked.includes(state.rolling[k].one)) state.rolling.splice(k, 1);
    for (const r of state.rolling) {
      const v = Math.hypot(r.vx, r.vy);
      if (v <= 0) continue;
      const ux = r.vx / v,
        uy = r.vy / v,
        nv = coasts(v, rows[r.ride], dt),
        nx = r.one.x + ux * nv * dt,
        ny = r.one.y + uy * nv * dt,
        hit = [...street.rides, ...street.parked].some((o) => o !== r.one && Math.hypot(o.x - nx, o.y - ny) < 1.5);
      if (nv === 0 || !site.free(nx, ny) || site.ground(nx, ny) === null || hit) {
        r.vx = r.vy = 0;
        continue;
      }
      r.vx = ux * nv;
      r.vy = uy * nv;
      street.moves(r.one, nx, ny, r.one.face);
    }
  };
  return {
    stay: (thing: Spot, says: string, there: () => boolean, clear: () => void, as: Sort): void =>
      stay(state, thing, says, there, clear, as),
    parks: (at: Omit<Parked, "kind" | "draw" | "yard">, as: Sort): Parked | null => parks(state, site, at, as),
    clears: (s: Left): void => clears(state, s),
    known: (o: object | undefined): Left | undefined => known(state, o),
    parkedOwn: (w: { model: string; paint: string }): Left | undefined => parkedOwn(state, site, w),
    leave,
    askOut,
    rollEmpty,
  };
};
