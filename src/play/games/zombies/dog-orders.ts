import { uni } from "../../../base/core/runtime-globals.ts";
import type { Dog, PetOrder } from "../../../life/people/person.ts";
import { long, pallor, petted } from "./infection-state.ts";
import type { Chased } from "./zombie-chase.ts";
import type { Being, Mind } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

interface Needs {
  setting: Setting;
  minds: Minds;
  chase: (b: Being, m: Mind) => Chased;
}

const sickDog = ({ setting: { rules }, chase }: Needs, d: Dog, m: Mind, t: number): PetOrder => {
  const ill = pallor(m.soul, t),
    held = petted(m.soul, t),
    ahead: [number, number] = [Math.cos(m.heading), Math.sin(m.heading)];
  if (held) return { ...held, ill, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
  if (t - m.hurt < long("jolt")) return { act: "jolt", since: m.hurt, ill };
  if (t - m.lunge < long("lunge")) return { act: "bite", since: m.lunge, ill, to: ahead, pace: 0.5 };
  const { pace, to } = chase(d, m);
  return { act: pace > 1.4 ? "run" : pace > 0.1 ? "walk" : "stand", ill, pace, to: to ?? ahead };
};

export const dogOrders =
  (needs: Needs) =>
  (d: Dog): PetOrder | null => {
    const m = needs.minds.known(d),
      t = uni.uT.value;
    if (!m || m.soul.state === "calm" || m.soul.state === "flees") return null;
    if (m.left) return { act: "stand", ill: 1, gone: true };
    return sickDog(needs, d, m, t);
  };
