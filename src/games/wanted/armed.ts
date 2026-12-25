import type { Module } from "..";
import { input } from "../../controls";
import { me, uni } from "../../core";
import type { Order, Person } from "../../folk";
import { quietAt } from "../quiet";
import { register } from "../register.ts";
import { grazed, mayHit } from "../zombies/bystander.ts";
import type { Body } from "../zombies/gun.ts";
import { noise } from "../zombies/noise.ts";
import { long } from "../zombies/soul.ts";
import { type Fright, PEACE, plight } from "./shots.ts";

type Stage = Parameters<Module["start"]>[0];
interface Target extends Body { p: Person }
const SMALL = 0.82, SCREAMS = 3, PANICS = 45, STARTLES = 30, FLEES = 3.1, LOWERS = 1.5, { kinds } = register.zombies;
/** The pistol in this game: put away at first, and nothing of it is loaded before he takes it out. `did` hears of every shot and of everybody hit. */
export const armed = (stage: Stage, make: { rounds: number; every: number; reloads: number; holds: number; helps: number; reaches: number }, officer: (p: Person) => boolean, did: (what: "bang" | "shot") => void) => {
  const crowd = stage.crowd(), sounds = noise(), hit = new Map<Person, number>(), ducked = new Map<Person, number>();
  let out = false, lowers = -9, asked = false, stopped = false, bang: Fright["bang"] = null, gun: Awaited<ReturnType<typeof import("../zombies/shooter").shooter<Target>>> | null = null;
  const heard = (p: Person): { left: number; far: number } => ({ left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look), far: Math.hypot(p.x - me.x, p.y - me.y) });
  const spared = (p: Person): boolean => officer(p) || crowd.spared(p);
  const others = (): Target[] => crowd.people.filter((p) => !hit.has(p) && mayHit((crowd.child(p) ? kinds?.children : kinds?.adults) ?? { shot: "spared" }, "calm", { safe: spared(p), quiet: quietAt(p.x, p.y) !== null, pram: crowd.parts.get(p)?.shown === "pram" })).map((p) => ({ x: p.x, y: p.y, z: p.z, face: p.face, size: p.size * (crowd.child(p) ? SMALL : 1), p }));
  const strike = ({ p }: Target): void => {
    const t = uni.uT.value;
    hit.set(p, t);
    bang = { x: me.x, y: me.y, t, far: PANICS };
    sounds.cry(heard(p), crowd.nameOf(p).startsWith("Female"));
    crowd.people.filter((q) => !hit.has(q) && !crowd.child(q) && !officer(q)).map(heard).filter(({ far }) => far < PANICS).sort((a, b) => a.far - b.far).slice(0, SCREAMS).forEach((way, k) => sounds.scream(way, 0.35 + k * 0.4));
    did("shot");
  };
  const load = async (): Promise<void> => {
    const { view } = stage;
    if (asked || !view) return;
    asked = true;
    const [{ shooter }] = await Promise.all([import("../zombies/shooter"), crowd.learn("undead-4")]), made = await shooter<Target>(view, make, sounds, strike, others, (from, way, reach) => { for (const p of crowd.people) if (!hit.has(p) && grazed(from, way, p, reach + 2)) ducked.set(p, uni.uT.value); });
    if (stopped) made.stow(); else gun = made;
  };
  const fetch = (): void => { load().catch((e: unknown) => { asked = false; console.warn("no pistol", String(e)); }); };
  input.on("draw", () => { out = !out; if (out) fetch(); });
  return {
    state: () => gun?.state() ?? null,
    step: (dt: number, ready: boolean): void => {
      const t = uni.uT.value;
      if (ready && input.hold("aim") > 0.3) { lowers = t + LOWERS; fetch(); }
      if (!gun?.step(dt, ready && (out || t < lowers), []).bang) return;
      if (bang?.t !== t) bang = { x: me.x, y: me.y, t, far: STARTLES };
      did("bang");
    },
    order: (p: Person): Order | null => {
      const now = plight(p, p, p.own * 0.3247, { hit, ducked, bang }, uni.uT.value, { struck: long("struck"), duck: long("duck") });
      return now?.act === "jog" ? { ...now, pace: FLEES } : now;
    },
    /** He was caught or set free: the pistol goes away and nobody runs any more. */
    calm: (): void => { out = false; lowers = -9; bang = PEACE.bang; ducked.clear(); },
    stop: (): void => { stopped = true; out = false; input.on("draw", () => false); gun?.stow(); sounds.stop(); },
  };
};
