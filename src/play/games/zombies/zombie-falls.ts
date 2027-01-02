import { me, uni } from "../../../base/core/runtime-globals.ts";
import { tempo } from "../slow-motion.ts";
import { fallen, lamed } from "./death-animations.ts";
import type { Blow, Part } from "./gun-state.ts";
import { jerkOf, weightOf } from "./hit-weights.ts";
import type { Horde } from "./horde-entries.ts";
import type { RoundState } from "./round-state.ts";
import { ran } from "./zombie-ai.ts";
import { type Being, isDog, type Mind, roll } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const HEAVY = 1.15,
  KICKS = 3.2,
  SAVES = 6,
  LAST = 1.4,
  SLOW = 0.3;

interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
  leaves: (b: Being, big: boolean) => void;
}
interface Wound {
  part: Part;
  blow: Blow;
  t: number;
  flies: number;
  stands: boolean;
  heavy: boolean;
  leg: boolean;
}

const falling = (state: RoundState, { setting: { crowd }, minds, leaves }: Needs) => {
  const lands = (b: Being, m: Mind, { part, blow, flies, stands, heavy }: Wound): void => {
    const back = (d: number): boolean => minds.free(b.x + Math.cos(flies) * d, b.y + Math.sin(flies) * d);
    const f = fallen({
      way: flies,
      face: b.face,
      push: blow.push,
      far: Math.hypot(b.x - me.x, b.y - me.y),
      head: part === "head",
      heavy,
      room: back(0.9) && back(1.8),
      lot: roll(b, 0.5297),
    });
    m.fall = stands ? f.act : "slumps";
    m.turns = stands ? f.face : b.face;
  };
  const counts = (b: Being, m: Mind, part: Part, heavy: boolean): void => {
    state.downs[m.sort] = (state.downs[m.sort] ?? 0) + 1;
    state.wins.downs += 1;
    if (part === "head") state.wins.heads += 1;
    if (!isDog(b)) leaves(b, heavy);
  };
  const saves = (b: Being): void => {
    for (const p of crowd.people)
      if (minds.isWell(p) && (minds.mindOf(b).prey === p || Math.hypot(p.x - b.x, p.y - b.y) < SAVES)) {
        const q = minds.mindOf(p);
        if (q.soul.state === "flees" && !q.saved) {
          q.saved = true;
          state.saved += 1;
          state.wins.saved += 1;
        }
      }
  };
  return (b: Being, m: Mind, wound: Wound, cured: boolean, last: boolean): void => {
    if (!m.shot) lands(b, m, wound);
    if (!m.shot && !cured) counts(b, m, wound.part, wound.heavy);
    m.shot = true;
    saves(b);
    if (state.undead.length === 1 && !state.sick && last) tempo.slow(LAST, SLOW);
  };
};

const staggering =
  ({ setting: { sorts, plain }, minds }: Needs) =>
  (b: Being, m: Mind, { blow: { push, side }, t, flies, stands, heavy, leg }: Wound): void => {
    m.jerk = jerkOf(leg, side);
    if (stands) m.hurt = t;
    if (!heavy) m.kick = { x: Math.cos(flies) * Math.min(KICKS, push), y: Math.sin(flies) * Math.min(KICKS, push) };
    const does = lamed(m.legs);
    if (leg && does === "limps") Object.assign(m, { walk: "limps", pace: Math.min(m.pace, sorts[plain].pace) });
    if (leg && does === "crawls")
      Object.assign(m, {
        walk: "crawls",
        sort: "crawler",
        pace: minds.pace(b, m.kind, "crawler"),
        hits: 0,
        sank: t,
        hurt: -9,
      });
  };

export const zombieFalls = (state: RoundState, needs: Needs) => {
  const fells = falling(state, needs),
    staggers = staggering(needs),
    { sorts } = needs.setting;
  return (b: Being, m: Mind, part: Part, blow: Blow): void => {
    const { push, way } = blow,
      cured = m.kind.hit === "cured",
      { holds, head } = sorts[m.sort],
      now = needs.coming().state();
    if (!cured) state.run = ran(state.run, uni.uT.value);
    const t = uni.uT.value,
      flies = Math.atan2(way.y, way.x),
      stands = m.walk !== "crawls",
      heavy = sorts[m.sort].size > HEAVY,
      leg = part === "leg" && stands && !heavy && !cured,
      wound = { part, blow, t, flies, stands, heavy, leg };
    if (leg) m.legs += push;
    m.hits += weightOf(part, head, push, leg);
    if (cured || m.hits >= holds) fells(b, m, wound, cured, !!now?.seventh && !now.left);
    else staggers(b, m, wound);
    m.lunge = -9;
  };
};
