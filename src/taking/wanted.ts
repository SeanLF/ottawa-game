import { lights } from "../chrome/lights";
import { me, uni } from "../core";
import type { Order, Person } from "../folk";
import type { Board } from "../games/board";
import { quietAt } from "../games/quiet";
import { patience } from "./chase.ts";
import { dims, type End, ended, release, says } from "./end.ts";
import { ahead, CLEAN, did, fades, pass, reason, tally, witnessed } from "./leaves.ts";
import { comes, gives, rules } from "./law.ts";
import type { officers } from "./officers.ts";
import type { Site } from ".";
import { landing } from "./taking.ts";
import type { whistle } from "./whistle.ts";

const FRESH = 7, FAR = 140, CLEAR = 1.6, SETTLED = 0.6;
/** The maple leaves he has, and the Mounties who come for them. They are loaded with the first leaf. */
export const wanted = (site: Site, sound: ReturnType<typeof whistle>, { board, caught }: { board: (now: Board | null) => void; caught: () => string }) => {
  let law = CLEAN, touched: ReadonlyMap<Person, number> = new Map(), passed: ReadonlyMap<Person, number> = new Map(), told = "", end: End = null, rose = -99, known = 0, chase: Awaited<ReturnType<typeof officers>> | null = null, asked = false;
  const grown = (): Person[] => { const crowd = site.crowd(); return crowd ? crowd.people.filter((p) => !crowd.child(p)) : []; };
  const call = (): void => {
    const crowd = site.crowd();
    if (asked || !crowd) return;
    asked = true;
    import("./officers.ts").then((m) => m.officers({ ...site, crowd: () => crowd }, rules, comes, sound)).then((now) => { chase = now; }).catch((e) => { asked = false; console.warn("no officers", String(e)); });
  };
  const freed = (): void => {
    const to = release(grown().filter((p) => quietAt(p.x, p.y) === null), me, FAR, site.free);
    law = CLEAN;
    chase?.leave();
    if (!to) return;
    const { x, y } = landing({ x: to.x, y: to.y, face: to.face }, me, CLEAR, site.free);
    me.x = x;
    me.y = y;
    site.turn(to.face);
  };
  const tells = (now: Board | null): void => { const next = JSON.stringify(now); if (next !== told) { told = next; board(now); } };
  return {
    did: (what: keyof typeof gives, sure: boolean, ride = ""): void => {
      law = did(law, gives[what], sure || witnessed(grown(), me, rules), uni.uT.value, rules, ride);
      if (law.leaves) call();
    },
    /** A game has begun or he does not want them: they go their way, and nothing is left of it. */
    drop: (dt: number, shows: boolean): void => {
      chase?.step(dt, 0, true);
      if (!law.leaves && !end) return;
      law = CLEAN;
      end = null;
      known = 0;
      lights.ring = 0;
      told = "null";
      if (shows) board(null);
    },
    step: (dt: number, { here, speed, riding, robbed }: { here: boolean; speed: number; riding: boolean; robbed: readonly Person[] }): void => {
      const t = uni.uT.value, before = law.leaves, was = end?.kind, quiet = quietAt(me.x, me.y) !== null, off = (p: Person): number => Math.hypot(p.x - me.x, p.y - me.y);
      if (before || end) {
        const close = before && speed > rules.brisk && !quiet ? grown().filter((p) => off(p) < rules.passes && !robbed.includes(p)) : [];
        const bumps = tally(touched, close.filter((p) => off(p) < rules.touch), t, { many: rules.bumps, within: rules.within }), passes = tally(passed, riding && speed > rules.swift ? close : [], t, { many: rules.crowd, within: rules.within });
        touched = bumps.now;
        passed = passes.now;
        if (bumps.full) law = did(law, gives.bump, true, t, rules);
        if (passes.full) law = did(law, gives.crowd, true, t, rules);
      }
      const { seen, held, arrows } = chase?.step(dt, law.leaves, here && !quiet) ?? { seen: false, held: null, arrows: [] };
      if (!law.leaves && !end) { known = 0; return; }
      const hidden = !seen && !robbed.some((p) => off(p) < rules.far);
      law = pass(law, !hidden, t, rules);
      if (law.leaves > known) rose = t;
      known = law.leaves;
      end = ended(end, { t, held, grips: patience(speed, rules), fell: before > 0 && law.leaves === 0 });
      if (end?.kind === "caught" && was !== "caught") end = { kind: "caught", since: t, ride: caught() };
      if (end?.kind === "free" && was === "caught") freed();
      lights.ring = hidden && law.leaves && t - law.hidden > SETTLED ? ahead(law, t, rules) : 0;
      if (!law.leaves && !end) return tells(null);
      tells({ leaves: { now: law.leaves, of: rules.most, fades: Math.round(fades(law, t, rules) * 20) / 20, why: reason(law, t, rules) }, arrows: arrows.map((a) => Math.round(a * 20) / 20), counts: [], sight: "off", hits: 0, hurts: 0, line: says(end, { leaves: law.leaves, hidden: hidden && t - law.since > rules.tells, fresh: t - rose < FRESH }), again: false, dims: dims(end, t) });
    },
    held: (): boolean => end?.kind === "caught",
    order: (p: Person): Order | null => chase?.order(p) ?? null,
    riders: (): Person[] => chase?.riders() ?? [],
    unhorse: (p: Person, to: { x: number; y: number }): void => chase?.unhorse(p, to),
    is: (p: Person): boolean => chase?.is(p) ?? false,
    horse: (): number | null => chase?.horse ?? null,
  };
};
