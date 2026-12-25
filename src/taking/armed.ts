import { see, show } from "../chrome/view";
import { input } from "../controls";
import { me, uni } from "../core";
import type { Folk, Order, Person } from "../folk";
import { register } from "../games/register.ts";
import { grazed, mayHit } from "../games/zombies/bystander.ts";
import type { Blow, Body, Part } from "../games/zombies/gun.ts";
import { type GunId, isGun } from "../games/zombies/guns.ts";
import { noise } from "../games/zombies/noise.ts";
import { long } from "../games/zombies/soul.ts";
import type { Rack } from "../games/zombies/rack";
import type { Site } from ".";
import { type Fright, PEACE, plight } from "./shots.ts";

interface Target extends Body { p: Person }
const SMALL = 0.82, SCREAMS = 3, PANICS = 45, STARTLES = 30, FLEES = 3.1, LOWERS = 1.5, LOW = 0.5, /** How much higher a rider sits than he stands. */ SADDLE = 0.95, THROWS = 1.9, SLOWS = 5, { kinds } = register.zombies;
/** The pistol in the city: put away at first, and nothing of it is loaded before he takes it out. `did` hears of every shot and of everybody hit. */
export const armed = (crowd: Folk, view: Site["view"], law: { is: (p: Person) => boolean; riders: () => Person[]; down: (p: Person) => void; hurt: (p: Person, part: Part, much?: number) => boolean }, did: (what: "bang" | "shot" | "mountie") => void, free: Site["free"]) => {
  const sounds = noise(), hit = new Map<Person, number>(), ducked = new Map<Person, number>();
  let last: GunId = "pistol";
  /** Whom a hard blow threw, and how fast he still slides. */
  const flung = new Map<Person, { vx: number; vy: number }>();
  const out = (): boolean => { const id = see("hand"); if (isGun(id)) last = id; return isGun(id); }, hand = (on: boolean): void => { if (on !== out()) show("hand", on ? last : "empty"); };
  let taught: boolean | null = null, lowers = -9, asked = false, rests = false, bang: Fright["bang"] = null, gun: Rack<Target> | null = null;
  const heard = (p: Person): { left: number; far: number } => ({ left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look), far: Math.hypot(p.x - me.x, p.y - me.y) });
  const others = (): Target[] => { const high = new Set(law.riders()); return crowd.people.filter((p) => !hit.has(p) && mayHit((crowd.child(p) ? kinds?.children : kinds?.adults) ?? { shot: "spared" }, "calm", { safe: crowd.spared(p), pram: crowd.parts.get(p)?.shown === "pram" })).map((p) => ({ x: p.x, y: p.y, z: p.z + (high.has(p) ? SADDLE : 0), face: p.face, size: p.size * (crowd.child(p) ? SMALL : 1), p })); };
  const falls = (p: Person, far: number): void => {
    const t = uni.uT.value;
    hit.set(p, t);
    bang = { x: me.x, y: me.y, t, far };
    sounds.cry(heard(p), crowd.nameOf(p).startsWith("Female"));
    crowd.people.filter((q) => !hit.has(q) && !crowd.child(q) && !law.is(q)).map(heard).filter((q) => q.far < far).sort((a, b) => a.far - b.far).slice(0, SCREAMS).forEach((way, k) => sounds.scream(way, 0.35 + k * 0.4));
    if (law.is(p)) law.down(p);
  };
  const strike = ({ p }: Target, part: Part, { way, push }: Blow): void => {
    const mountie = law.is(p), flat = Math.hypot(way.x, way.y) || 1, hard = Math.min(3, push) * THROWS;
    if (push > 1) flung.set(p, { vx: way.x / flat * hard, vy: way.y / flat * hard });
    if (mountie && !law.hurt(p, part, push)) { sounds.cry(heard(p), crowd.nameOf(p).startsWith("Female")); did("bang"); return; }
    falls(p, PANICS);
    did(mountie ? "mountie" : "shot");
  };
  const load = async (): Promise<void> => {
    if (asked || !view) return;
    asked = true;
    const [{ rack }] = await Promise.all([import("../games/zombies/rack"), crowd.learn("undead-4")]), made = rack<Target>({ view, sounds, hit: strike, others, past: (from, way, reach) => { for (const p of crowd.people) if (!hit.has(p) && grazed(from, way, p, reach + 2)) ducked.set(p, uni.uT.value); } });
    if (rests) { made.stow(); asked = false; } else gun = made;
  };
  const fetch = (): void => { load().catch((e: unknown) => { asked = false; console.warn("no pistol", String(e)); }); };
  input.on("draw", () => { if (rests) return false; hand(!out()); lowers = -9; return true; });
  return {
    state: () => gun?.state() ?? null,
    step: (dt: number, ready: boolean): void => {
      const t = uni.uT.value;
      const aims = input.hold("aim") > 0.3 || (input.device() === "pad" && me.lift < LOW && input.hold("sink") > 0.3);
      if (ready && aims) { lowers = t + LOWERS; fetch(); }
      if (ready && out()) fetch();
      const drawn = ready && (out() || t < lowers);
      input.layer("armed", drawn);
      for (const [p, v] of flung) { const x = p.x + v.vx * dt, y = p.y + v.vy * dt, less = Math.exp(-SLOWS * dt); if (free(x, y)) Object.assign(p, { x, y }); v.vx *= less; v.vy *= less; if (Math.hypot(v.vx, v.vy) < 0.15) flung.delete(p); }
      if (!gun?.step(dt, drawn, [], last).bang) return;
      if (bang?.t !== t) bang = { x: me.x, y: me.y, t, far: STARTLES };
      did("bang");
    },
    fallen: (p: Person): boolean => hit.has(p),
    /** Something heavy ran into them. */
    knock: (p: Person): void => { if (taught && !hit.has(p)) falls(p, STARTLES / 2); },
    /** They must know how to fall before that. */
    teach: (): void => { if (taught !== null) return; taught = false; crowd.learn("undead-4").then(() => { taught = true; }).catch((e: unknown) => { taught = null; console.warn("nobody can fall", String(e)); }); },
    taught: (): boolean => taught === true,
    order: (p: Person): Order | null => {
      const now = plight(p, p, p.own * 0.3247, { hit, ducked, bang }, uni.uT.value, { struck: long("struck"), duck: long("duck") });
      return now?.act === "jog" ? { ...now, pace: FLEES } : now;
    },
    /** He gets on a ride: it goes away. */
    away: (): void => { hand(false); lowers = -9; },
    /** He was caught: it goes away and nobody runs any more. */
    calm: (): void => { hand(false); lowers = -9; bang = PEACE.bang; ducked.clear(); },
/** A game brings its own weapon, and the keys of this one with it. */
    rest: (on: boolean): void => { if (on === rests) return; rests = on; hand(false); lowers = -9; if (on) { input.layer("armed", false); gun?.stow(); gun = null; asked = false; } },
  };
};
