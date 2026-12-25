import { lights } from "../chrome/lights";
import { me, uni } from "../core";
import { happen } from "../happens.ts";
import type { Order, Person } from "../folk";
import type { Board } from "../games/board";
import { patience } from "./chase.ts";
import { dims, type End, ended, hint, outlook, release, says } from "./end.ts";
import { ahead, CLEAN, did, fades, pass, reason, tally, witnessed } from "./leaves.ts";
import { comes, gives, rules } from "./law.ts";
import type { officers } from "./officers.ts";
import type { Site } from ".";
import type { whistle } from "./whistle.ts";

const FRESH = 7, FAR = 140, SETTLED = 0.6;
/** The maple leaves he has, and the Mounties who come for them. They are loaded with the first leaf. */
export const wanted = (site: Site, sound: ReturnType<typeof whistle>, caught: () => string, fallen: (p: Person) => boolean) => {
  let law = CLEAN, touched: ReadonlyMap<Person, number> = new Map(), passed: ReadonlyMap<Person, number> = new Map(), board: Board | null = null, end: End = null, rose = -99, known = 0, top = 0, chase: Awaited<ReturnType<typeof officers>> | null = null, asked = false;
  const grown = (): Person[] => { const crowd = site.crowd(); return crowd ? crowd.people.filter((p) => !crowd.child(p)) : []; };
  const call = (): void => {
    const crowd = site.crowd();
    if (asked || !crowd) return;
    asked = true;
    import("./officers.ts").then((m) => m.officers({ ...site, fallen, crowd: () => crowd }, rules, comes, sound)).then((now) => { chase = now; }).catch((e) => { asked = false; console.warn("no officers", String(e)); });
  };
  const freed = (): void => {
    const to = release(grown(), me, FAR, (p) => outlook(p, site.free));
    law = CLEAN;
    chase?.leave();
    if (!to) return;
    me.x = to.x;
    me.y = to.y;
    site.turn(to.face);
  };
  return {
    leaves: (): number => law.leaves,
    /** What stands on the screen about it. */
    board: (): Board | null => board,
    did: (what: keyof typeof gives, sure: boolean, ride = ""): void => {
      law = did(law, gives[what], sure || witnessed(grown(), me, rules), uni.uT.value, rules, ride);
      if (law.leaves) call();
    },
    /** A game has begun or he does not want them: they go their way, and nothing is left of it. */
    drop: (dt: number): void => {
      chase?.step(dt, 0, true, 0);
      if (!law.leaves && !end) return;
      law = CLEAN;
      end = null;
      known = top = 0;
      lights.ring = 0;
      board = null;
    },
    step: (dt: number, { here, speed, riding, robbed }: { here: boolean; speed: number; riding: boolean; robbed: readonly Person[] }): void => {
      const t = uni.uT.value, before = law.leaves, was = end?.kind, off = (p: Person): number => Math.hypot(p.x - me.x, p.y - me.y);
      if (before || end) {
        const close = before && speed > rules.brisk ? grown().filter((p) => off(p) < rules.passes && !robbed.includes(p)) : [];
        const bumps = tally(touched, close.filter((p) => off(p) < rules.touch), t, { many: rules.bumps, within: rules.within }), passes = tally(passed, riding && speed > rules.swift ? close : [], t, { many: rules.crowd, within: rules.within });
        touched = bumps.now;
        passed = passes.now;
        if (bumps.full) law = did(law, gives.bump, true, t, rules);
        if (passes.full) law = did(law, gives.crowd, true, t, rules);
      }
      const { seen, held, arrows } = chase?.step(dt, law.leaves, here, speed) ?? { seen: false, held: null, arrows: [] };
      if (!law.leaves && !end) { known = 0; return; }
      const hidden = !seen && !robbed.some((p) => off(p) < rules.far);
      law = pass(law, !hidden, t, rules);
      if (law.leaves > known) {
        rose = t;
        happen("wanted", "", law.leaves);
      }
      if (law.leaves) top = Math.max(top, law.leaves);
      known = law.leaves;
      end = ended(end, { t, held, grips: patience(speed, rules, riding), fell: before > 0 && law.leaves === 0 });
      if (end?.kind === "lost" && was !== "lost") happen("lost", "", top);
      if (end?.kind === "caught" && was !== "caught") {
        happen("caught", "", top);
        end = { kind: "caught", since: t, ride: caught() };
      }
      if (!law.leaves) top = 0;
      if (end?.kind === "free" && was === "caught") freed();
      lights.ring = hidden && law.leaves && t - law.hidden > SETTLED ? ahead(law, t, rules) : 0;
      board = !law.leaves && !end ? null : { leaves: { now: law.leaves, of: rules.most, fades: Math.round(fades(law, t, rules) * 20) / 20, why: end ? "" : reason(law, t, rules) || hint({ leaves: law.leaves, hidden: hidden && t - law.since > rules.tells, fresh: t - rose < FRESH }) }, arrows: arrows.map((a) => Math.round(a * 20) / 20), counts: [], sight: "off", hits: 0, hurts: 0, line: says(end), again: false, dims: dims(end, t) };
    },
    held: (): boolean => end?.kind === "caught",
    order: (p: Person): Order | null => chase?.order(p) ?? null,
    riders: (): Person[] => chase?.riders() ?? [],
    unhorse: (p: Person, to: { x: number; y: number }): void => chase?.unhorse(p, to),
    down: (p: Person): void => chase?.down(p),
    is: (p: Person): boolean => chase?.is(p) ?? false,
    horse: (): number | null => chase?.horse ?? null,
  };
};
