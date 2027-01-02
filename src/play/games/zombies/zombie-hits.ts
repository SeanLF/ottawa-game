import { happen } from "../../../base/core/game-events.ts";
import { heard } from "../../../base/core/hearing.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { shielded, solemn } from "../protected-places.ts";
import type { Blow, Part } from "./gun-state.ts";
import { headOf } from "./headshot-effects.ts";
import type { Horde } from "./horde-entries.ts";
import type { RoundState } from "./round-state.ts";
import { zombieFalls } from "./zombie-falls.ts";
import { type Being, isDog, type Mind, type Target } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const SCREAMS = 3;

interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
  leaves: (b: Being, big: boolean) => void;
}
export type Strike = (target: Target, part: Part, blow: Blow) => void;

const startling =
  (state: RoundState, { setting: { crowd, sounds, rules }, minds }: Needs) =>
  (b: Being, m: Mind): void => {
    state.wrong = uni.uT.value;
    m.shot = true;
    if (isDog(b)) sounds.bark(heard(b, me));
    else sounds.cry(heard(b, me), crowd.nameOf(b).startsWith("Female"));
    crowd.people
      .filter((p) => p !== b && minds.isWell(p) && !crowd.child(p))
      .map((point) => heard(point, me))
      .filter(({ far }) => far < rules.panics)
      .sort((a, c) => a.far - c.far)
      .slice(0, SCREAMS)
      .forEach((way, k) => sounds.scream(way, 0.35 + k * 0.4));
  };

const shrugs = (minds: Minds, b: Being, m: Mind, soft: Blow["soft"]): boolean => {
  if (soft !== "air") return solemn(b) || (m.soul.state !== "zombie" && shielded(b));
  if (minds.isWell(b)) m.duck = uni.uT.value;
  return true;
};

const marks = ({ crowd }: Setting, b: Being, m: Mind, part: Part, blow: Blow): void => {
  const whose = m.soul.state === "zombie" ? (m.shot ? null : "zombie") : isDog(b) || crowd.child(b) ? null : "person";
  const kind = headOf(part, blow, whose);
  if (kind) happen("head", kind);
};

export const zombieHits = (state: RoundState, needs: Needs): Strike => {
  const startles = startling(state, needs),
    wounds = zombieFalls(state, needs),
    { setting, minds } = needs,
    { crowd } = setting;
  return ({ b }, part, blow) => {
    const m = minds.mindOf(b);
    if (shrugs(minds, b, m, blow.soft)) return;
    if (!isDog(b) && crowd.child(b)) {
      if (m.soul.state === "zombie") m.shot = true;
      return;
    }
    marks(setting, b, m, part, blow);
    if (m.soul.state !== "zombie") startles(b, m);
    else wounds(b, m, part, blow);
  };
};
