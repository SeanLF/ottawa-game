import { me } from "../../../base/core/runtime-globals.ts";
import type { Person } from "../../../life/people/person.ts";
import type { Spot } from "..";
import type { Kind } from "../game-table.ts";
import { solemn } from "../protected-places.ts";
import { reunites } from "./game-over.ts";
import { isOfficer } from "./police-targets.ts";
import type { RoundState } from "./round-state.ts";
import { type Recorded, TAKES } from "./zombie-animations.ts";
import { type Being, isDog, type Mind, newMind, roll, type Target } from "./zombie-mind.ts";
import type { Setting } from "./zombie-row.ts";
import { paceOf, walkOf } from "./zombie-sorts.ts";

const SMALL = 0.82,
  LOW = 0.45,
  DRAWN = 4;

const beings = ({ crowd, rules, who, sorts, plain }: Setting) => {
  const minds = new WeakMap<Being, Mind>();
  const kindOf = (b: Being): Kind => (isDog(b) ? who.dogs : crowd.child(b) ? who.children : who.adults);
  const walk = (sort: string, lot: number) => walkOf(sorts[sort], lot);
  const pace = (b: Being, kind: Kind, sort: string): number =>
    paceOf(kind.pace, isDog(b) ? rules.walks : sorts[sort].pace, roll(b, 0.618));
  const officerOf = (b: Being): boolean => !isDog(b) && isOfficer(crowd.parts.get(b)?.habit),
    safe = (b: Being, kind: Kind): boolean =>
      !kind.bitten || (!isDog(b) && ((crowd.spared(b) && !officerOf(b)) || crowd.parts.get(b)?.shown === "pram"));
  const mindOf = (b: Being): Mind => {
    let m = minds.get(b);
    if (!m) {
      const kind = kindOf(b);
      m = newMind(b, {
        kind,
        pace: pace(b, kind, plain),
        safe: safe(b, kind),
        sort: plain,
        walk: walk(plain, roll(b, 0.271)),
      });
      minds.set(b, m);
    }
    return m;
  };
  const known = (b: Being): Mind | undefined => minds.get(b);
  return { mindOf, known, walk, pace, safe };
};

export const zombieMinds = (state: RoundState, setting: Setting) => {
  const { stage, crowd } = setting,
    own = beings(setting),
    { mindOf, known } = own;
  const isWell = (b: Being): boolean => {
    const now = known(b)?.soul.state;
    return now === "calm" || now === "flees";
  };
  const spotOf = (prey: Being | "player"): Spot | null => (prey === "player" ? stage.player() : prey);
  const hunted = (prey: Being | "player"): boolean => {
    if (prey === "player") return !state.over && !!stage.player() && !solemn(me);
    const m = known(prey);
    return (
      !solemn(prey) && !!m && !m.safe && !m.healed && m.inside === Infinity && (isWell(prey) || m.soul.state === "hurt")
    );
  };
  const reunite = (people: Person[]): void => {
    for (const b of people) {
      const part = crowd.parts.get(b),
        m = known(b);
      if (!part || part.lead || !m?.parent) continue;
      const parent = reunites(m.parent, people, (one) => known(one)?.soul.state === "zombie");
      if (parent) part.lead = parent;
    }
  };
  const draws = (x: number, y: number, far: number, t: number): void => {
    for (const b of state.undead) {
      const m = mindOf(b);
      if (Math.hypot(b.x - x, b.y - y) < far) {
        if (!m.his) m.quick = t + DRAWN;
        m.his = true;
      }
    }
  };
  const ill = (b: Being): boolean => mindOf(b).soul.state === "zombie";
  const target = (b: Being): Target => ({
    x: b.x,
    y: b.y,
    z: b.z,
    face: b.face,
    size: b.size * (isDog(b) ? LOW : crowd.child(b) ? SMALL : 1),
    wide: isDog(b) ? 2 : 1,
    ...(!isDog(b) && ill(b) && { head: TAKES[mindOf(b).walk as Recorded].head }),
    b,
  });
  const free = (x: number, y: number): boolean => stage.free(x, y) && !solemn({ x, y });
  return { ...own, isWell, spotOf, hunted, reunite, draws, target, free };
};
export type Minds = ReturnType<typeof zombieMinds>;
