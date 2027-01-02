import { me } from "../../base/core/runtime-globals.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { aftermath } from "../../life/people/aftermath.ts";
import type { Folk, Person } from "../../life/people/person.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import { hurls } from "../../life/physics/hit-detection.ts";
import type { alarm } from "../../life/traffic/alarm.ts";
import { met as onHis } from "../player/bridge-levels.ts";
import type { wanted } from "./law-enforcement.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { hittable } from "./vehicle-impacts.ts";
import { byGrave } from "./war-memorial.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
}

const spared = (state: TheftState, crowd: Folk, p: Person, z: number, riders: readonly Person[]): boolean =>
  !onHis(z, p.z) ||
  (state.gun?.fallen(p) ?? false) ||
  aftermath.suffers(p) ||
  riders.includes(p) ||
  !hittable(crowd, p, byGrave(p));

const flung = (
  state: TheftState,
  needs: Needs,
  p: Person,
  at: { x: number; y: number; z: number },
  push: number,
): void => {
  const harm = needs.law.is(p) ? "hurt" : aftermath.ran(p, "car", push),
    far = Math.hypot(p.x - at.x, p.y - at.y) || 1;
  if (harm !== "stumbles")
    state.gun?.knock(p, ((p.x - at.x) / far) * push, ((p.y - at.y) / far) * push, harm === "dead", () =>
      tumbling.burst(p, at, push),
    );
};

export const blastVictims =
  (state: TheftState, needs: Needs) =>
  ({ kind, x, y }: Parameters<Parameters<typeof alarm.on>[0]>[0]): void => {
    const { site, law } = needs,
      crowd = site.crowd(),
      size = jet.blasts.at(-1)?.size ?? 1,
      z = site.ground(x, y) ?? me.lift;
    if (kind !== "blast" || !crowd || !state.gun?.taught()) return;
    const riders = law.riders();
    for (const p of crowd.people) {
      const push = hurls(Math.hypot(p.x - x, p.y - y), size);
      if (push && !spared(state, crowd, p, z, riders)) flung(state, needs, p, { x, y, z }, push);
    }
  };
