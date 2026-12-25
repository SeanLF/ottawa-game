import type { Module } from "..";
import { me, uni } from "../../core";
import type { Order, Person } from "../../folk";
import { headingTo } from "../../people/steer";
import table from "../../people/wardrobe.json" with { type: "json" };
import { aside, type Chase, duty, type Duty, gripped, post, sees, type Spot } from "./chase.ts";
import { whistle } from "./whistle.ts";

interface Beat { does: Duty; since: number; heading: number; sees: boolean; looks: number }
type Stage = Parameters<Module["start"]>[0];
const SUIT = "serge-1", LOOKS = 0.2, NEXT = 1.4, HALF = 0.7, THERE = 2.5, CALLS = 9;
export const officers = async (stage: Stage, rules: Chase, comes: readonly number[]) => {
  const crowd = stage.crowd(), sound = whistle(), who = await Promise.all(table.officers.map((body) => crowd.hire(body, SUIT)));
  await crowd.learn("officer-1");
  const on = new Map<Person, Beat>(), wall = (x: number, y: number): boolean => !stage.free(x, y);
  let waits = 0, turn = 0, hand: number | null = null, last: Spot = { x: me.x, y: me.y }, called = -99;
  const heard = (p: Spot) => { const dx = p.x - me.x, dy = p.y - me.y; return { left: Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(dx, dy) }; };
  const call = (p: Spot): void => { const t = uni.uT.value; if (t - called < CALLS) return; called = t; sound.call(heard(p)); };
  const send = (): void => {
    const at = post(crowd.people.filter((p) => !crowd.child(p) && !on.has(p)), me, me.look, rules.arrives, [...on.keys()]);
    if (!at) return;
    const face = Math.atan2(me.y - at.y, me.x - at.x), p = crowd.alight(who[turn % who.length], { x: at.x, y: at.y, z: at.z, face }, "officer");
    if (!p) return;
    turn += 1;
    on.set(p, { does: "walks", since: uni.uT.value, heading: face, sees: false, looks: 0 });
    called = -99;
    call(p);
  };
  return {
    /** What the officers see and do now; `held` is since when a hand lies on his shoulder. */
    step: (dt: number, leaves: number, speed: number, here: boolean): { seen: boolean; held: number | null; arrows: number[] } => {
      const t = uni.uT.value, there = new Set(crowd.people);
      for (const p of on.keys()) if (!there.has(p)) on.delete(p);
      if (!leaves || !here) { on.clear(); hand = null; return { seen: false, held: null, arrows: [] }; }
      if (!on.size) last = { x: me.x, y: me.y };
      if ((waits -= dt) < 0 && on.size < comes[Math.min(comes.length, leaves) - 1]) { waits = NEXT; send(); }
      let seen = false, near = false;
      for (const [p, b] of on) {
        const far = Math.hypot(p.x - me.x, p.y - me.y);
        if ((b.looks -= dt) < 0) { b.looks = LOOKS; b.sees = sees(p, me, rules.eyes, wall); }
        const now = duty({ leaves, far, since: b.since, t, sees: b.sees }, rules);
        if (now.does !== b.does && now.does === "hails") call(p);
        if (now.does === "catches" ? b.does !== "catches" : true) b.since = now.since;
        b.does = now.does;
        seen ||= b.sees;
        near ||= now.does === "catches";
      }
      if (seen) last = { x: me.x, y: me.y };
      hand = gripped(hand, near, speed, t, rules);
      return { seen, held: hand, arrows: [...on.keys()].map((p) => aside(me, me.look, p, HALF)).filter((a) => a !== null) };
    },
    order: (p: Person): Order | null => {
      const b = on.get(p);
      if (!b) return null;
      const goal = b.sees ? me : last, dx = goal.x - p.x, dy = goal.y - p.y, straight = Math.atan2(dy, dx), ahead = (): [number, number] => [Math.cos(b.heading), Math.sin(b.heading)];
      if (b.does === "catches" || b.does === "hails") { b.heading = straight; return { act: b.does === "hails" ? "hail" : "catches", since: b.since, pace: 0.02, to: ahead(), keep: true }; }
      if (Math.hypot(dx, dy) < THERE && !b.sees) { last = { x: p.x + Math.cos(b.heading) * 9, y: p.y + Math.sin(b.heading) * 9 }; }
      b.heading = headingTo(p.x, p.y, straight, b.heading, stage.free) ?? b.heading;
      return b.does === "runs" ? { act: "jog", pace: rules.runs, to: ahead(), keep: true } : { act: "walk", pace: rules.walks, to: ahead(), keep: true };
    },
    all: () => [...on.keys()],
    /** They let him go and walk on like everybody else. */
    leave: (): void => { on.clear(); hand = null; },
    stop: (): void => { on.clear(); sound.stop(); },
  };
};
