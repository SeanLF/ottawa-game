import * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { hallowed } from "../../life/aircraft/abandoned-aircraft.ts";
import { row as blast, ignites } from "../../life/aircraft/crash-explosions.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Parked } from "../../life/traffic/ride.ts";
import { plume } from "../../life/traffic/water-spray.ts";
import { engined } from "../drinking/drink-state.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import { rows, type Vehicle } from "../player/move.ts";
import type { Sort } from "./despawn-rules.ts";
import type { Fire, medics } from "./medics.ts";
import { ram, WRECK } from "./ram.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { rides } from "./vehicle-theft.ts";

type MotorOf = (model: string) => ReturnType<NonNullable<ReturnType<Site["street"]>>["make"]> | null;

interface Needs {
  site: Site;
  leave: (roll?: { vx: number; vy: number }) => void;
  motorOf: MotorOf;
  help: ReturnType<typeof medics>;
  parks: (at: Omit<Parked, "kind" | "draw" | "yard">, as: Sort) => Parked | null;
  frees: (horse: object, way: number) => boolean;
}

const ROOM = 5;
const BLACK = "#303133",
  HUSH = 250;

export const fires = (state: TheftState, motorOf: MotorOf): Fire[] => [
  ...[...state.wrecks.keys()].map((one) => {
    const front = (motorOf(one.model)?.front ?? 2) * 0.62;
    return {
      of: one,
      x: one.x + Math.cos(one.face) * front,
      y: one.y + Math.sin(one.face) * front,
      z: one.z,
      room: ROOM,
    };
  }),
  ...jet.left.filter((p) => p.wreck).map((p) => ({ of: p, x: p.x, y: p.y, z: p.z, room: ROOM * 2 })),
  ...jet.blasts.filter((b) => b.into !== "water").map((b) => ({ of: b, x: b.x, y: b.y, z: b.floor, room: ROOM * 2 })),
];

export const burningVehicles = (state: TheftState, needs: Needs) => {
  const place = new THREE.Matrix4(),
    turned = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    whole = new THREE.Vector3(1, 1, 1),
    spot3 = new THREE.Vector3();
  let smoke: ReturnType<typeof plume> | null = null;
  const burns = (one: Parked | null | undefined): void => {
    if (!one) return;
    const ahead = (needs.motorOf(one.model)?.front ?? 0) * 0.62;
    state.wrecks.set(one, uni.uT.value);
    jet.flames = [
      ...jet.flames,
      {
        of: one,
        x: one.x + Math.cos(one.face) * ahead,
        y: one.y + Math.sin(one.face) * ahead,
        z: one.z + (ahead ? 0.7 : 0.35),
        t: uni.uT.value,
        size: blast.rides.size * (ahead ? 1 : 0.7),
      },
    ];
  };
  const breaks = (ride: Vehicle, into: number): void => {
    const own = taken.now,
      team = state.wagon?.team,
      says = own ? rides.takes[own.model].says : rows[ride].label.toLowerCase();
    const hot = ignites(into) && engined(ride) && !past() && !hallowed(me, HUSH),
      { x, y, z, face } = state.last,
      had = new Set(state.wrecks.keys());
    if (own) needs.leave();
    else worn.now = 0;
    if (hot)
      burns(
        own
          ? [...state.wrecks.keys()].find((w) => !had.has(w))
          : ride in rides.takes
            ? needs.parks({ model: ride, paint: rows[ride].paint ?? BLACK, harm: worn.harm, x, y, z, face }, "took")
            : null,
      );
    if (team) needs.frees(team, state.last.face);
    world.set({ ride: "walk" });
    note(
      { symbol: "", says: own ? `The ${says} is a wreck` : `The ${says} is broken. There is a new one on the wheel` },
      SHOW * 2,
    );
  };
  const suffers = (much: number, into = 0): void => {
    const { ride } = needs.site.pose();
    if (ride && much > 0) {
      worn.now = Math.min(WRECK, worn.now + much);
      if (worn.now >= WRECK) breaks(ride as Vehicle, into);
    }
  };
  const smokes = (): void => {
    const all: (Omit<Parked, "yard" | "kind" | "draw"> & { much: number })[] = [...state.wrecks]
        .filter(([one]) => !jet.flames.some((f) => f.of === one))
        .map(([one]) => ({ ...one, much: needs.help.burns(one) }))
        .filter(({ much }) => much > 0),
      own = taken.now;
    if (own && rows[own.ride].engine && worn.now > ram.smokes)
      all.push({ ...state.last, model: own.model, paint: "", much: (worn.now - ram.smokes) / (WRECK - ram.smokes) });
    if (!smoke) {
      if (!all.length || !needs.site.view) return;
      smoke = plume(needs.site.view.scene, 6);
    }
    smoke.begin();
    for (const { x, y, z, face, model, much } of all) {
      const body = needs.motorOf(model);
      if (body)
        smoke.put(
          place.compose(spot3.set(x, z, -y), turned.setFromAxisAngle(up, face + Math.PI / 2), whole),
          { at: [0, 0.95, body.front * 0.62], to: [0, 1, 0], fume: true },
          0.35 + 0.65 * much,
          z,
          0,
          0,
        );
    }
    smoke.end();
  };
  return { burns, breaks, suffers, smokes };
};
