import { z } from "zod";
import type { Board, End } from "../../../base/contracts/board.ts";
import { input } from "../../../base/core/controls.ts";
import { happen } from "../../../base/core/game-events.ts";
import { me, uni, wrap } from "../../../base/core/runtime-globals.ts";
import { note, see } from "../../../base/core/ui-store.ts";
import { world } from "../../../base/core/world-settings.ts";
import { armOf } from "../../../interface/command-wheel/slots.ts";
import { lights } from "../../../interface/hud/beacon-state.ts";
import type { Dog, Order, Person, PetOrder } from "../../../life/people/crowd.ts";
import { headingTo } from "../../../life/people/steer.ts";
import { alarm } from "../../../life/traffic/alarm.ts";
import { clearDanger, endDanger, warnOf } from "../../../place/street/street-life/danger-state.ts";
import { standsGround } from "../../../place/street/street-life/driver-panic.ts";
import { dread } from "../../../place/street/street-life/zombie-alarm.ts";
import { isYoung } from "../../character/age-limits.ts";
import { chosen } from "../../character/current-character.ts";
import { type ArmId, isArm } from "../../melee/blades.ts";
import { crouched } from "../../player/crouch.ts";
import { rumble } from "../../player/haptics.ts";
import { hold } from "../../player/held-item.ts";
import { aside } from "../../police/foot-pursuit.ts";
import { kit } from "../../shops/owned-items.ts";
import type { Module, Spot } from "..";
import { type Door, doorNear, type Nearing, nearing, SHUT } from "../doorway-shelter.ts";
import type { Kind, Sort } from "../game-table.ts";
import { marker } from "../objective-marker.ts";
import { distance, type Place, shielded, solemn, wayOut } from "../protected-places.ts";
import { tempo } from "../slow-motion.ts";
import { bombs } from "./bombs.ts";
import { type Fall, fallen, lamed } from "./death-animations.ts";
import { gives } from "./drops.ts";
import { best, better, ending, falls, reunites, waveOver } from "./game-over.ts";
import { felt, grenades, hidden } from "./grenades.ts";
import type { Blow, Body, Part } from "./gun-state.ts";
import { headOf } from "./headshot-effects.ts";
import { horde } from "./horde.ts";
import { CALM, long, next, pallor, petted, posed, type Soul } from "./infection-state.ts";
import { noise } from "./melee-sounds.ts";
import { isOfficer, ready, targetOf } from "./police-targets.ts";
import { grazed, mayHit, seems } from "./shot-bystanders.ts";
import { type Tin, tins } from "./supply-crates.ts";
import { rack } from "./weapon-rack.ts";
import { fanned, NONE, notices, outOf, ran, refuge, round, runs, tempts } from "./zombie-ai.ts";
import { ACTS, type Act, type Recorded, TAKES } from "./zombie-animations.ts";
import { shoved } from "./zombie-shove.ts";

const amount = z.number().positive(),
  numbers = z.strictObject({
    rest: amount,
    near: amount,
    far: amount,
    lost: amount,
    cap: amount.int(),
    placeNear: amount,
    placeFar: amount,
    arrival: amount,
    stranded: amount,
    growth: amount,
    intervalFactor: amount.max(1),
    intervalMin: amount,
    covers: amount,
    least: amount,
    sight: amount,
    hears: amount,
    calms: amount,
    freezes: amount,
    runs: amount,
    walks: amount,
    smells: amount,
    reach: amount,
    turns: amount,
    longer: amount,
    lies: amount,
    hearts: amount.int(),
    rounds: amount.int(),
    every: amount,
    reloads: amount,
    helps: amount,
    reaches: amount,
    loud: amount,
    panics: amount,
    hides: z.number().min(0).max(1),
    shelter: amount,
    gives: amount,
    stays: amount,
    picks: amount,
    officerReach: amount,
    officerEvery: amount,
    officerBlow: amount,
  });
const kinds = z.strictObject({
  adults: z.custom<Kind>(Boolean),
  children: z.custom<Kind>(Boolean),
  dogs: z.custom<Kind>(Boolean),
});
type Being = Person | Dog;
interface Mind {
  soul: Soul;
  think: number;
  prey: Being | "player" | null;
  heading: number;
  pace: number;
  lunge: number;
  threat: Spot | null;
  fear: boolean;
  hitting: number;
  bite: boolean;
  shot: boolean;
  hits: number;
  hurt: number;
  stuck: number;
  at: Spot;
  kind: Kind;
  parent?: Person;
  safe: boolean;
  healed: boolean;
  door: Door | null;
  nears: Nearing | null;
  shut: number;
  inside: number;
  duck: number;
  sort: string;
  his: boolean;
  quick: number;
  cries: number;
  sent: boolean;
  left: boolean;
  walk: Act;
  legs: number;
  sank: number;
  jerk: Act;
  kick: Spot;
  fall: Fall;
  turns: number;
  saved: boolean;
}
interface Target extends Body {
  b: Being;
}
const SMALL = 0.82,
  GIFT = "#2f9e63",
  FOUND = 2.2,
  LOW = 0.45,
  ROUNDS = 1.25,
  SPARE = 5,
  LOWGIVES = 0.5,
  EYES = 0.7,
  FOLLOWS = 0.9,
  ASKS = 3,
  HEAVY = 1.15,
  LIMB = 0.5,
  KICKS = 3.2,
  KICK_ENDS = 9,
  TOPPLES = 0.4,
  SPRAWLS = 0.72,
  BEATS = 1.6,
  TELLS = 5,
  SCREAMS = 3,
  DOORSTEP = 1.5,
  GIVES_UP = 10,
  THINK = 0.25,
  BITES = 0.42,
  RESTS = 1.6,
  DASH = 4,
  FREES = 5,
  CLOSE = 0.8,
  FROZEN = 1.05,
  SAFE = 2.4,
  WARNS = 11,
  HALF = 0.7,
  MENDS = 9,
  HELLO = 9,
  SAYS = 5,
  STEP_BACK = 6,
  SLOW = 0.3,
  FALLS = 1,
  LAST = 1.4,
  HURRY = 1.5,
  SETS_OUT = 10,
  SURE = 1.1,
  DRAWN = 4,
  CRIES = 9,
  HEARD = 22,
  NEAR = 3,
  SAVES = 6,
  RUNNERS = 0.2,
  STILL = 0.02,
  THERE = 0.9,
  HIDES = 0.6,
  ROW = 3,
  FEW = 3;
const HINT = {
  mouse: "The right mouse button aims, the left one fires, G throws a grenade.",
  touch: "Tap to fire.",
  pad: "{aim} aims, {fire} fires, {throw} throws a grenade.",
} as const;
const address = new URLSearchParams(location.search),
  quietly = address.has("still");
const isDog = (b: Being): b is Dog => "breed" in b;
export const start: Module["start"] = async (stage, row) => {
  const rules = numbers.parse(row.numbers),
    who = kinds.parse(row.kinds),
    sorts: Record<string, Sort> = row.sorts ?? {},
    waves = row.waves ?? [],
    [plain] = Object.keys(sorts),
    minds = new WeakMap<Being, Mind>(),
    roll = (b: Being, salt: number): number => (b.own * salt) % 1,
    crowd = stage.crowd(),
    sounds = noise();
  await Promise.all([crowd.learn("undead-4"), crowd.learn("undead-5")]);
  const first = quietly && address.get("zombieWave") === "3" ? 2 : 0;

  let exit: Place | null = null,
    asked = -9;
  let supply: Place | null = null,
    offered: Place | null = null,
    stockedAt = 0,
    occupied = 0,
    previous = new Set<Being>();
  let bitten = 0,
    extra = 0,
    mends = Infinity,
    stopped = false,
    undead: Being[] = [],
    sick = 0,
    loud: (Spot & { t: number; far: number; sure: boolean }) | null = null,
    wrong = -99,
    unhurt = 0,
    begun = -1,
    over: "" | "bitten" | "won" = "",
    shove = { x: 0, y: 0 },
    told = "",
    groans = 0,
    run = NONE,
    wave = first,
    held = false,
    by = "",
    saved = 0,
    side = 1,
    ends: { since: number; bitten: boolean; end: End } | null = null,
    lay = { x: 0, y: 0 };
  const free = (x: number, y: number): boolean => stage.free(x, y) && !solemn({ x, y });
  const kindOf = (b: Being): Kind => (isDog(b) ? who.dogs : crowd.child(b) ? who.children : who.adults);
  const walkOf = (sort: string, lot: number): Act => {
    const all = Object.entries(sorts[sort].acts);
    let left = lot * all.reduce((a, [, n]) => a + n, 0);
    return (all.find(([, n]) => (left -= n) < 0) ?? all[0])[0] as Act;
  };
  const mark = stage.view && marker(stage.view.scene, "#246647", false);
  const lies = stage.view && tins(stage.view.scene, rules.stays),
    wins = { downs: 0, heads: 0, saved: 0 },
    found = { t: -99, says: "" };
  let gifts: Tin[] = [],
    dry = 0,
    last = { ...wins };
  const leaves = (b: Person, big: boolean): void => {
    const t = uni.uT.value,
      gift = gives(
        {
          grown: true,
          big,
          missing: bitten,
          takes: gun?.takes() ?? false,
          dry,
          row: runs(run, t),
          lot: Math.random(),
          which: Math.random(),
        },
        dryNow(1) ? LOWGIVES : rules.gives,
      ),
      z = stage.ground(b.x, b.y);
    dry = gift ? 0 : dry + 1;
    if (gift && z !== null)
      gifts = [...gifts, { x: b.x, y: b.y, z, since: t, gift, turn: Math.random() * 6.28 }].slice(-(lies?.most ?? 1));
  };
  const picks = (t: number, you: Spot | null): void => {
    gifts = gifts.filter(({ x, y, since, gift }) => {
      if (t - since > rules.stays) return false;
      if (
        !you ||
        over ||
        Math.hypot(x - you.x, y - you.y) > rules.picks ||
        (gift === "heart" ? bitten < 1 : !gun?.takes())
      )
        return true;
      if (gift === "heart") bitten -= 1;
      else {
        gun?.gives();
        carries(1);
      }
      sounds.gains();
      Object.assign(found, { t, says: gift === "heart" ? "You found a heart." : "You found rounds for every gun." });
      return false;
    });
    lies?.show(gifts, t);
  };
  const downs: Record<string, number> = {},
    hit = (): number => Object.values(downs).reduce((a, n) => a + n, 0);
  const paceOf = (b: Being, kind: Kind, sort: string): number =>
    kind.pace * (isDog(b) ? rules.walks : sorts[sort].pace) * (0.85 + 0.3 * roll(b, 0.618));
  const officerOf = (b: Being): boolean => !isDog(b) && isOfficer(crowd.parts.get(b)?.habit),
    safe = (b: Being, kind: Kind): boolean =>
      !kind.bitten || (!isDog(b) && ((crowd.spared(b) && !officerOf(b)) || crowd.parts.get(b)?.shown === "pram"));
  const mindOf = (b: Being): Mind => {
    let m = minds.get(b);
    if (!m) {
      const kind = kindOf(b);
      m = {
        soul: CALM,
        think: roll(b, 0.77) * THINK,
        prey: null,
        heading: b.face,
        pace: paceOf(b, kind, plain),
        lunge: -9,
        threat: null,
        fear: false,
        hitting: -9,
        bite: false,
        shot: false,
        hits: 0,
        hurt: -9,
        stuck: 0,
        at: { x: b.x, y: b.y },
        kind,
        safe: safe(b, kind),
        healed: false,
        door: null,
        nears: null,
        shut: 0,
        inside: Infinity,
        duck: -9,
        sort: plain,
        his: false,
        quick: -9,
        cries: -9,
        sent: false,
        left: false,
        walk: walkOf(plain, roll(b, 0.271)),
        legs: 0,
        sank: -9,
        jerk: "jerks-back",
        kick: { x: 0, y: 0 },
        fall: "backs",
        turns: b.face,
        saved: false,
      };
      minds.set(b, m);
    }
    return m;
  };
  const isWell = (b: Being): boolean => {
    const state = minds.get(b)?.soul.state;
    return state === "calm" || state === "flees";
  };
  const reunite = (people: Person[]): void => {
    for (const b of people) {
      const part = crowd.parts.get(b),
        m = minds.get(b);
      if (!part || part.lead || !m?.parent) continue;
      const parent = reunites(m.parent, people, (one) => minds.get(one)?.soul.state === "zombie");
      if (parent) part.lead = parent;
    }
  };
  const spotOf = (prey: Being | "player"): Spot | null => (prey === "player" ? stage.player() : prey);
  const hunted = (prey: Being | "player"): boolean => {
    if (prey === "player") return !over && !!stage.player() && !solemn(me);
    const m = minds.get(prey);
    return (
      !solemn(prey) && !!m && !m.safe && !m.healed && m.inside === Infinity && (isWell(prey) || m.soul.state === "hurt")
    );
  };
  const heard = (b: Spot): { left: number; far: number } => ({
    left: Math.sin(Math.atan2(b.y - me.y, b.x - me.x) - me.look),
    far: Math.hypot(b.x - me.x, b.y - me.y),
  });
  const hearts = (): number => rules.hearts + extra;
  const wound = (b: Being): void => {
    const t = uni.uT.value;
    if (t < unhurt || over) return;
    unhurt = t + SAFE;
    bitten += 1;
    mends = t + MENDS;
    if (bitten === hearts() - 1) {
      const one = kit.mends();
      if (one) {
        bitten = Math.max(0, bitten - (one.gives.mends ?? 0));
        sounds.gains();
        Object.assign(found, { t, says: `You opened your ${one.says.toLowerCase()}.` });
      }
    }
    const { sort, kind } = mindOf(b),
      { shoves, one } = sorts[sort];
    by = isDog(b) ? "A dog" : kind.hit === "cured" ? "Somebody bitten" : one;
    side = Math.sin(Math.atan2(me.y - b.y, me.x - b.x) - me.look) > 0 ? 1 : -1;
    const way =
      stage.view && shoved(stage.view.wall, me.x, me.y, Math.atan2(me.y - b.y, me.x - b.x), shoves / STEP_BACK);
    shove = way === null ? { x: 0, y: 0 } : { x: Math.cos(way) * shoves, y: Math.sin(way) * shoves };
    sounds.bitten();
    rumble("bite", 1, 1, 260);
  };
  const strike = ({ b }: Target, part: Part, blow: Blow): void => {
    const { push, way, side: at, soft } = blow,
      m = mindOf(b);
    if (soft === "air") {
      if (isWell(b)) m.duck = uni.uT.value;
      return;
    }
    if (solemn(b) || (m.soul.state !== "zombie" && shielded(b))) return;
    if (!isDog(b) && crowd.child(b)) {
      if (m.soul.state === "zombie") m.shot = true;
      return;
    }
    const kind = headOf(
      part,
      blow,
      m.soul.state === "zombie" ? (m.shot ? null : "zombie") : isDog(b) || crowd.child(b) ? null : "person",
    );
    if (kind) happen("head", kind);
    if (m.soul.state !== "zombie") {
      wrong = uni.uT.value;
      m.shot = true;
      if (isDog(b)) sounds.bark(heard(b));
      else sounds.cry(heard(b), crowd.nameOf(b).startsWith("Female"));
      crowd.people
        .filter((p) => p !== b && isWell(p) && !crowd.child(p))
        .map(heard)
        .filter(({ far }) => far < rules.panics)
        .sort((a, c) => a.far - c.far)
        .slice(0, SCREAMS)
        .forEach((way, k) => sounds.scream(way, 0.35 + k * 0.4));
      return;
    }
    const cured = m.kind.hit === "cured",
      { holds, head } = sorts[m.sort],
      now = coming.state();
    if (!cured) run = ran(run, uni.uT.value);
    const t = uni.uT.value,
      flies = Math.atan2(way.y, way.x),
      stands = m.walk !== "crawls",
      heavy = sorts[m.sort].size > HEAVY,
      leg = part === "leg" && stands && !heavy && !cured;
    if (leg) m.legs += push;
    m.hits += part === "head" ? Math.max(head, push) : leg ? push * LIMB : push;
    if (cured || m.hits >= holds) {
      const back = (d: number): boolean => free(b.x + Math.cos(flies) * d, b.y + Math.sin(flies) * d);
      if (!m.shot) {
        const f = fallen({
          way: flies,
          face: b.face,
          push,
          far: Math.hypot(b.x - me.x, b.y - me.y),
          head: part === "head",
          heavy,
          room: back(0.9) && back(1.8),
          lot: roll(b, 0.5297),
        });
        m.fall = stands ? f.act : "slumps";
        m.turns = stands ? f.face : b.face;
      }
      if (!m.shot && !cured) {
        downs[m.sort] = (downs[m.sort] ?? 0) + 1;
        wins.downs += 1;
        if (part === "head") wins.heads += 1;
        if (!isDog(b)) leaves(b, heavy);
      }
      m.shot = true;
      for (const p of crowd.people)
        if (isWell(p) && (m.prey === p || Math.hypot(p.x - b.x, p.y - b.y) < SAVES)) {
          const q = mindOf(p);
          if (q.soul.state === "flees" && !q.saved) {
            q.saved = true;
            saved += 1;
            wins.saved += 1;
          }
        }
      if (undead.length === 1 && !sick && now?.seventh && !now.left) tempo.slow(LAST, SLOW);
    } else {
      m.jerk = leg ? "trips" : at === "left" ? "jerks-left" : at === "right" ? "jerks-right" : "jerks-back";
      if (stands) m.hurt = t;
      if (!heavy) m.kick = { x: Math.cos(flies) * Math.min(KICKS, push), y: Math.sin(flies) * Math.min(KICKS, push) };
      const does = lamed(m.legs);
      if (leg && does === "limps") Object.assign(m, { walk: "limps", pace: Math.min(m.pace, sorts[plain].pace) });
      if (leg && does === "crawls")
        Object.assign(m, {
          walk: "crawls",
          sort: "crawler",
          pace: paceOf(b, m.kind, "crawler"),
          hits: 0,
          sank: t,
          hurt: -9,
        });
    }
    m.lunge = -9;
  };
  const gun =
    stage.view &&
    rack<Target>({
      view: stage.view,
      sounds,
      hit: strike,
      others: () =>
        crowd.people
          .filter((p) => {
            const m = mindOf(p);
            return (
              !shielded(p) &&
              m.inside === Infinity &&
              mayHit(m.kind, m.soul.state, { safe: m.safe, pram: crowd.parts.get(p)?.shown === "pram" })
            );
          })
          .map((p) => ({ ...target(p), lean: 0 })),
      past: (from, way, reach) => {
        for (const b of [...crowd.people, ...crowd.dogs()])
          if (isWell(b) && grazed(from, way, b, reach + 2)) mindOf(b).duck = uni.uT.value;
      },
      town: { ground: stage.ground, street: stage.street, buses: stage.above?.buses },
      spare: SPARE,
      wild: true,
    });
  const dryNow = (magazines = 0): boolean => {
    const s = gun?.state();
    return (
      !!s &&
      gun?.takes() === true &&
      "spare" in s &&
      s.spare !== undefined &&
      (magazines ? s.spare <= (s.rounds ?? 0) * magazines : s.spare + (s.rounds ?? 0) === 0)
    );
  };
  const lowNow = (): boolean => {
    const s = gun?.state(),
      row = s && gun?.left()[s.id];
    return !!row && row[0] <= row[1];
  };
  const weapon = (): ArmId => {
    const id = see("hand");
    return isArm(id) ? id : armOf("pistol", world.get().style, "zombies", chosen().age);
  };
  gun?.fetch(weapon());
  const draws = (x: number, y: number, far: number, t: number): void => {
    for (const b of undead) {
      const m = mindOf(b);
      if (Math.hypot(b.x - x, b.y - y) < far) {
        if (!m.his) m.quick = t + DRAWN;
        m.his = true;
      }
    }
  };
  let pocket = isYoung(chosen().age) ? 0 : grenades.starts;
  const carries = (more: number): void => {
    if (!isYoung(chosen().age)) pocket = Math.min(grenades.holds, pocket + more);
  };
  const lobs =
    stage.view &&
    bombs(
      stage.view,
      (x, y) => stage.ground(x, y) ?? stage.pose().z,
      sounds,
      (at) => {
        const t = uni.uT.value,
          wall = stage.view?.wall ?? (() => false),
          near = (b: Spot): number => Math.hypot(b.x - at.x, b.y - at.y);
        for (const b of undead) {
          const far = near(b),
            push = solemn(b) || hidden(at, b, wall) ? 0 : felt(far);
          if (push > 0)
            strike(target(b), "chest", {
              way: { x: (b.x - at.x) / (far || 1), y: (b.y - at.y) / (far || 1), z: 0.3 },
              high: 1,
              side: "middle",
              push,
            });
        }
        for (const b of [...crowd.people, ...crowd.dogs()])
          if (isWell(b) && near(b) < grenades.reaches * 2) mindOf(b).duck = t;
        draws(at.x, at.y, grenades.far, t);
        alarm.raise({ kind: "shot", x: at.x, y: at.y, by: "player", t });
        const far = near(me);
        rumble("shot", Math.max(0, 1 - far / 25), Math.max(0, 1 - far / 25), 320);
        if (far >= grenades.hurts || over || t < unhurt || hidden(at, me, wall)) return;
        unhurt = t + SAFE;
        bitten += 1;
        mends = t + MENDS;
        by = "Your own grenade";
        shove = { x: ((me.x - at.x) / (far || 1)) * 3, y: ((me.y - at.y) / (far || 1)) * 3 };
      },
    );
  input.on("throw", () => {
    if (stopped || over || pocket < 1 || solemn(me) || !stage.player() || !lobs?.throws()) return false;
    pocket -= 1;
    return true;
  });
  const coming = horde({
    stage,
    crowd,
    rules,
    waves,
    first,
    quiet: quietly && address.get("zombieWave") === "quiet",
    well: () => crowd.people.filter((p) => isWell(p) && hunted(p) && !crowd.child(p)),
    enters: (p, sort) => {
      const m = mindOf(p),
        t = uni.uT.value;
      occupied += 1;
      previous.add(p);
      m.soul = { state: "zombie", since: t - long("rise"), until: Infinity };
      Object.assign(m, {
        sort,
        walk: begun < 0 ? "shuffles" : walkOf(sort, Math.random()),
        his: true,
        sent: true,
        pace: begun < 0 ? sorts[sort].pace * SURE : paceOf(p, m.kind, sort),
        heading: p.face,
        hits: 0,
        quick: begun < 0 ? t + SETS_OUT : -9,
      });
      p.size = sorts[sort].size * (0.96 + 0.08 * roll(p, 0.377));
      if (begun < 0) {
        begun = t;
        const one = kit.meal();
        if (one) {
          extra = one.gives.hearts ?? 0;
          Object.assign(found, { t, says: `${one.says}: you have ${hearts()} hearts now.` });
        }
      }
    },
  });
  const hunt = (b: Being, m: Mind, prey: Being[], t: number, dt: number): void => {
    if (t - m.hurt < long(isDog(b) ? "jolt" : m.jerk) || t - m.sank < long("kneels")) return;
    if (t - m.lunge < long(isDog(b) ? "lunge" : "grabs")) {
      const had = m.prey && spotOf(m.prey);
      if (had) m.heading = Math.atan2(had.y - b.y, had.x - b.x);
      if (
        t - m.lunge >= BITES &&
        t - m.lunge - dt < BITES &&
        m.prey &&
        had &&
        hunted(m.prey) &&
        Math.hypot(had.x - b.x, had.y - b.y) < rules.reach * m.kind.reach * 1.35
      ) {
        if (m.prey === "player") wound(b);
        else if (occupied < rules.cap) {
          const other = mindOf(m.prey);
          if (!other.bite) occupied += 1;
          other.bite = true;
        }
      }
      return;
    }
    if ((m.think -= dt) < 0) {
      m.think = THINK * 2;
      let best = rules.smells;
      m.prey = null;
      const you = stage.player();
      if (you && hunted("player")) {
        const far = tempts(Math.hypot(you.x - b.x, you.y - b.y) / crouched().seen, m.his);
        if (far < best) {
          best = far;
          m.prey = "player";
        }
      }
      if (m.prey !== "player" || !m.his)
        for (const o of prey) {
          const far = seems(Math.hypot(o.x - b.x, o.y - b.y), { dog: isDog(o), lies: mindOf(o).soul.state === "hurt" });
          if (far < best) {
            best = far;
            m.prey = o;
          }
        }
      m.stuck = Math.hypot(b.x - m.at.x, b.y - m.at.y) < 0.12 ? m.stuck + THINK * 2 : m.stuck > 3 ? m.stuck - THINK : 0;
      if (m.stuck === 3) m.stuck += ROUNDS;
      m.at = { x: b.x, y: b.y };
    }
    const goal = m.prey && spotOf(m.prey);
    if (goal && Math.hypot(goal.x - b.x, goal.y - b.y) < rules.reach * m.kind.reach && t - m.lunge > RESTS) {
      m.lunge = t;
      m.stuck = 0;
    }
  };
  const chase = (b: Being, m: Mind): { pace: number; to?: [number, number] } => {
    const goal = m.prey ? spotOf(m.prey) : null,
      facing = (): [number, number] => [Math.cos(m.heading), Math.sin(m.heading)];
    const { speed } = ACTS[m.walk],
      more = uni.uT.value < m.quick ? HURRY : 1,
      pace = (isDog(b) ? m.pace : Math.min(m.pace, speed * BEATS * b.size)) * more;
    const out = outOf(b.x, b.y, free);
    if (out !== null) {
      m.heading = out;
      return { pace, to: facing() };
    }
    if (m.stuck >= 3) {
      if (m.stuck >= 3 + FREES) m.stuck = 0;
      else if (goal) {
        m.heading =
          headingTo(
            b.x,
            b.y,
            round(Math.atan2(goal.y - b.y, goal.x - b.x), uni.uT.value / FREES + b.own),
            m.heading,
            free,
            0.8,
          ) ?? m.heading;
        return { pace, to: facing() };
      }
    }
    if (!goal) return { pace };
    const far = Math.hypot(goal.x - b.x, goal.y - b.y),
      straight = Math.atan2(goal.y - b.y, goal.x - b.x);
    if (far < CLOSE * m.kind.reach) {
      m.heading = straight;
      return { pace: 0.02, to: facing() };
    }
    const leads = m.prey === "player" && far > NEAR ? coming.way(b.x, b.y) : null,
      way = headingTo(
        b.x,
        b.y,
        fanned(leads ?? straight, straight, far, uni.uT.value < m.quick ? 0.5 : roll(b, 0.437)),
        m.heading,
        free,
      );
    if (way === null) {
      m.stuck += 0.02;
      return { pace };
    }
    m.heading = way;
    return { pace: far < DASH ? pace * (isDog(b) ? 1.7 : sorts[m.sort].rushes) : pace, to: facing() };
  };
  const begin = (people: Person[], dt: number): void => {
    const t = uni.uT.value,
      all = [...people, ...crowd.dogs()].map((b) => {
        const m = mindOf(b);
        m.safe = safe(b, m.kind);
        return [b, m] as const;
      }),
      ill = all.filter(([, m]) => m.soul.state === "zombie" && !m.left),
      prey = all.filter(([b]) => hunted(b)).map(([b]) => b),
      running = all.filter(([, m]) => m.soul.state === "flees" && t - m.soul.since > 0.4),
      you = stage.player();
    const present = new Set<Being>(all.map(([b]) => b)),
      undeadNow = ill.map(([b]) => b),
      stands = standsGround("officers");
    for (const b of previous) if (!present.has(b) && mindOf(b).soul.state === "zombie") coming.back();
    previous = new Set(ill.filter(([, m]) => m.sent).map(([b]) => b));
    undead = ill.map(([b]) => b);
    if (!over) warnOf(undead.filter((b) => !solemn(b)));
    sick = all.filter(([, m]) => m.soul.state === "bitten" || m.soul.state === "turning").length;
    occupied = ill.length + sick + all.filter(([, m]) => m.bite).length;
    coming.step(t, you && !over ? you : null, occupied);
    const nextPlace = coming.goal();
    if (nextPlace && nextPlace !== offered) {
      supply = offered = nextPlace;
      stockedAt = t;
    }

    const now = coming.state();
    if (now && now.wave > wave) {
      wave = now.wave;
      carries(grenades.wave);
      last = { ...wins };
      Object.assign(wins, { downs: 0, heads: 0, saved: 0 });
      if (wave === waves.length) {
        held = true;
        if (!first) happen("over", "zombies won", Math.floor(t - begun));
      }
      note({ symbol: "", says: "Quiet for 20 seconds" });
    }
    if (now?.phase === "comes" && now.sent === 1 && t === now.last) keeps(t);
    if (you && now) {
      const late = !now.left && ill.length <= FEW;
      for (const [b, m] of ill) {
        if (late) m.his = true;
        if (coming.lost(b, m.stuck, you)) {
          m.left = true;
          previous.delete(b);
          if (m.sent) coming.back();
          continue;
        }
        const { calls, brings = 0 } = sorts[m.sort],
          far = Math.hypot(b.x - you.x, b.y - you.y);
        if (calls && !isDog(b) && t - m.cries > CRIES && far < HEARD && far > NEAR && t - m.hurt > 1) {
          m.cries = t;
          sounds.screech(heard(b));
          draws(b.x, b.y, calls, t);
          coming.calls(brings);
        }
      }
    }
    for (const [b, m] of all) {
      const { state } = m.soul;
      if (m.sank > 0 && t - m.sank >= long("kneels")) {
        const x = b.x + Math.cos(b.face) * SPRAWLS,
          y = b.y + Math.sin(b.face) * SPRAWLS;
        if (free(x, y)) {
          b.x = x;
          b.y = y;
        }
        m.sank = -9;
      }
      if (state === "down" && !isDog(b) && t - m.soul.since < TOPPLES)
        b.face += wrap(m.turns - b.face) * Math.min(1, dt * 12);
      if (Math.abs(m.kick.x) + Math.abs(m.kick.y) > 0.05) {
        const x = b.x + m.kick.x * dt,
          y = b.y + m.kick.y * dt,
          k = Math.exp(-KICK_ENDS * dt);
        if (free(x, y)) {
          b.x = x;
          b.y = y;
        }
        m.kick = { x: m.kick.x * k, y: m.kick.y * k };
      }
      if (state === "zombie") hunt(b, m, prey, t, dt);
      else if ((state === "calm" || state === "flees") && (m.think -= dt) < 0) {
        m.think = THINK;
        m.threat = null;
        let best = state === "flees" ? rules.sight * 1.6 : rules.sight * (EYES + (1 - EYES) * roll(b, 0.7548));
        for (const [q] of ill) {
          const dx = q.x - b.x,
            dy = q.y - b.y,
            far = Math.hypot(dx, dy),
            seen = notices(far, Math.atan2(dy, dx) - b.face, state === "flees" || m.safe);
          if (seen < best) {
            best = seen;
            m.threat = { x: q.x, y: q.y };
          }
        }
        if (
          !m.threat &&
          loud &&
          t - loud.t < 0.7 &&
          Math.hypot(loud.x - b.x, loud.y - b.y) < loud.far * (loud.sure ? 1 : 0.5 + 0.5 * roll(b, 0.271))
        )
          m.threat = { x: loud.x, y: loud.y };
        m.fear = m.threat !== null;
        if (m.threat && m.inside === Infinity && !isDog(b))
          m.door =
            t > m.shut && (m.saved || roll(b, 0.8191) < rules.hides)
              ? doorNear(b.x, b.y, stage.shops(b.x, b.y), rules.shelter, m.threat)
              : null;
        if (!m.fear && state === "calm")
          for (const [q, o] of running)
            if (
              o.threat &&
              Math.hypot(q.x - b.x, q.y - b.y) < rules.hears &&
              Math.hypot(o.threat.x - b.x, o.threat.y - b.y) < rules.smells &&
              roll(b, 0.5545) < FOLLOWS
            ) {
              m.fear = true;
              m.threat = o.threat;
              break;
            }
      }
      const part = isDog(b) ? undefined : crowd.parts.get(b),
        child = !isDog(b) && crowd.child(b),
        officer = !isDog(b) && isOfficer(part?.habit),
        parent = part?.lead && minds.get(part.lead);
      if (child && part?.lead && !m.safe && (m.bite || parent?.soul.state === "zombie")) {
        if (!m.bite && isWell(b)) {
          m.threat = part.lead;
          m.fear = true;
        }
        m.parent = part.lead;
        part.lead = undefined;
      }
      m.soul = next(m.soul, {
        t,
        fear: m.fear,
        bite: m.bite,
        shot: m.shot,
        cures: m.kind.hit === "cured",
        gentle: child,
        steady: officer && stands,
        spared: m.safe || m.healed,
        calms: rules.calms * (0.7 + 0.6 * roll(b, 0.33)),
        turns: rules.turns + rules.longer * roll(b, 0.41),
      });
      if (officer && isWell(b) && ready(m.hitting, t, rules.officerEvery)) {
        const victim = targetOf(b, undeadNow, (q) => !isDog(q) && crowd.child(q), rules.officerReach);
        if (victim) {
          m.hitting = t;
          m.threat = { x: victim.x, y: victim.y };
          const dx = victim.x - b.x,
            dy = victim.y - b.y,
            far = Math.hypot(dx, dy) || 1;
          strike(
            {
              x: victim.x,
              y: victim.y,
              z: victim.z,
              face: victim.face,
              size: victim.size,
              wide: isDog(victim) ? 2 : 1,
              b: victim,
            },
            "chest",
            {
              way: { x: dx / far, y: dy / far, z: 0.1 },
              high: 1.2,
              side: "middle",
              push: rules.officerBlow,
            },
          );
        }
      }
      if (state === "turning" && m.soul.state === "zombie") {
        m.heading = b.face;
        m.sort = wave > 0 && roll(b, 0.9241) < RUNNERS ? "runner" : plain;
        m.walk = walkOf(m.sort, roll(b, 0.271));
        m.pace = paceOf(b, m.kind, m.sort);
        m.hits = 0;
      }
      if (m.soul.state === "cured") {
        if (!m.healed) happen("cured", isDog(b) ? "dog" : child ? "child" : "adult");
        m.healed = true;
      }
      m.bite = m.shot = false;
    }
    if (over) reunite(people);
  };
  const of = (p: Person): Order | null => {
    const lead = crowd.parts.get(p)?.lead,
      led = lead && crowd.child(p) && isWell(p) && isWell(lead) ? lead : p,
      m = minds.get(led),
      t = uni.uT.value;
    const own = minds.get(p);
    if (own && isWell(p) && t - own.duck < long("duck")) return { act: "duck", since: own.duck };
    if (!m) return null;
    if (m.soul.state === "calm") {
      const part = crowd.parts.get(p);
      if (isOfficer(part?.habit) && m.threat) {
        const to: [number, number] = [m.threat.x - p.x, m.threat.y - p.y],
          hit = t - m.hitting < rules.officerEvery;
        return { act: hit ? "fist" : "stand", ...(hit && { since: m.hitting }), pace: STILL, to, keep: true };
      }
      return null;
    }
    if (m.left) return { act: m.walk, ill: 1, gone: true };
    if (m.soul.upright) return { act: "stand", ill: 0 };
    if (m.soul.state === "flees" && !m.healed && t - m.soul.since < FROZEN && roll(p, 0.3247) < rules.freezes)
      return { act: "startle", since: m.soul.since };
    if (m.soul.state === "flees") {
      const pace = rules.runs * (0.85 + 0.3 * roll(p, 0.618)),
        from = m.threat ?? undefined,
        { door } = m;
      const him = !door && led === p && m.threat && !over ? stage.player() : null,
        near = him !== null && Math.hypot(him.x - p.x, him.y - p.y) < rules.covers * (m.saved ? 2 : 1);
      const cover =
        him && near && m.threat && (m.saved || roll(p, 0.6131) < HIDES)
          ? refuge(p, m.threat, him, roll(p, 0.2718))
          : null;
      if (cover && m.threat && free(cover.x, cover.y))
        return Math.hypot(cover.x - p.x, cover.y - p.y) < THERE
          ? { act: "stand", pace: STILL, to: [m.threat.x - p.x, m.threat.y - p.y] }
          : { act: "jog", pace, to: [cover.x - p.x, cover.y - p.y] };
      if (!door || led !== p) return { act: "jog", pace, from };
      const far = Math.hypot(door.x - p.x, door.y - p.y);
      m.nears = nearing(m.nears, far, t);
      if (m.inside === Infinity && t - m.nears.since > SHUT) {
        m.shut = t + GIVES_UP;
        m.door = m.nears = null;
        return { act: "jog", pace, from };
      }
      if (m.inside === Infinity && far < DOORSTEP) m.inside = t;
      return m.inside === Infinity
        ? { act: "jog", pace, from, to: [door.x - p.x, door.y - p.y] }
        : { act: "jog", pace, to: door.into, into: true, gone: t - m.inside > 0.65 };
    }
    const ill = pallor(m.soul, t),
      held = posed(m.soul, t, m.fall),
      keep = m.soul.state !== "down" && m.soul.state !== "hurt",
      ahead: [number, number] = [Math.cos(m.heading), Math.sin(m.heading)];
    if (held)
      return { ...held, ill, keep, lies: !keep, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
    if (t - m.sank < long("kneels")) return { act: "kneels", since: m.sank, ill, keep };
    if (t - m.hurt < long(m.jerk)) return { act: m.jerk, since: m.hurt, ill, keep, pace: STILL, to: ahead };
    if (t - m.cries < long("yells")) return { act: "yells", since: m.cries, ill, keep, pace: STILL, to: ahead };
    if (t - m.lunge < long("grabs"))
      return {
        act: m.walk === "crawls" ? "crawls" : "grabs",
        ...(m.walk !== "crawls" && { since: m.lunge }),
        ill,
        keep,
        to: ahead,
        pace: 0.35,
      };
    return { act: m.walk, ill, keep, ...chase(p, m) };
  };
  const pet = (d: Dog): PetOrder | null => {
    const m = minds.get(d),
      t = uni.uT.value;
    if (!m || m.soul.state === "calm" || m.soul.state === "flees") return null;
    if (m.left) return { act: "stand", ill: 1, gone: true };
    const ill = pallor(m.soul, t),
      held = petted(m.soul, t),
      ahead: [number, number] = [Math.cos(m.heading), Math.sin(m.heading)];
    if (held) return { ...held, ill, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
    if (t - m.hurt < long("jolt")) return { act: "jolt", since: m.hurt, ill };
    if (t - m.lunge < long("lunge")) return { act: "bite", since: m.lunge, ill, to: ahead, pace: 0.5 };
    const { pace, to } = chase(d, m);
    return { act: pace > 1.4 ? "run" : pace > 0.1 ? "walk" : "stand", ill, pace, to: to ?? ahead };
  };
  crowd.rule({ least: rules.least, begin, of, pet });
  const now = (t: number) => ({
    wave: wave + 1,
    lasts: begun < 0 ? 0 : Math.floor(t - begun),
    hits: hit(),
    run: run.best,
  });
  const keeps = (t: number): void => {
    if (!quietly) best.keep(better(best.read(), now(t)));
  };
  const was = best.read();
  const finish = (t: number): void => {
    const own = now(t);
    over = "bitten";
    endDanger();
    happen("over", "zombies lost", own.lasts);
    keeps(t);
    ends = {
      since: performance.now() / 1000,
      bitten: true,
      end: ending({
        now: own,
        was,
        held: held ? waves.length : 0,
        by,
        saved,
        downs: Object.entries(sorts).map(([id, { says }]) => ({ says, value: downs[id] ?? 0 })),
      }),
    };
    lay = { x: me.x, y: me.y };
    shove = { x: 0, y: 0 };
    hold.down = true;
    tempo.slow(FALLS, SLOW);
    sounds.fall();
    rumble("bite", 1, 1, 700);
  };
  let short = -99,
    wasShort = false;
  const lineOf = (t: number): string => {
    if (over) return "";
    if (t - wrong < TELLS) return "You shot a passer-by. People are running from you.";
    if (t - found.t < FOUND) return found.says;
    const low = dryNow(0) || lowNow();
    if (low && !wasShort) short = t;
    wasShort = low;
    if (dryNow()) return "Out of rounds. Change weapon, or go to a green dot on the map.";
    if (low && t - short < SAYS) return "Low on rounds. Green dots on the map have more.";
    if (solemn(me)) return exit ? `No zombies at the memorial. Go to ${exit.name}.` : "No zombies at the memorial.";
    const at = coming.state();
    if (!at) return "";
    if (at.phase === "rests") return t - at.since > SAYS ? "" : waveOver(at.wave, last);
    return at.wave
      ? t - at.since < SAYS
        ? at.says
        : ""
      : t - at.since < HELLO
        ? `Wave 1. ${HINT[input.device()]}`
        : "";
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
  return {
    step: (dt, ready) => {
      const t = uni.uT.value,
        you = stage.player(),
        up = ready && !over && !!you;
      if (gun?.step(dt, up && !solemn(me), undead.filter((b) => !solemn(b)).map(target), weapon()).bang) {
        loud = { x: me.x, y: me.y, t, far: wrong === t ? rules.panics : rules.loud, sure: wrong === t };
        draws(me.x, me.y, rules.loud, t);
        alarm.raise({ kind: "shot", x: me.x, y: me.y, by: "player", t });
      }
      if (Math.abs(shove.x) + Math.abs(shove.y) > 0.05) {
        stage.view?.push(shove.x * dt, shove.y * dt);
        const k = Math.exp(-STEP_BACK * dt);
        shove = { x: shove.x * k, y: shove.y * k };
      }
      if (up && undead.length && gun && dryNow() && kit.rounds()) {
        gun.gives();
        sounds.gains();
        Object.assign(found, { t, says: "You opened your box of rounds." });
      }
      lobs?.step(dt);
      picks(t, you);
      if (supply && you && !over && distance(supply, you) <= rules.picks) {
        bitten = Math.max(0, bitten - 1);
        gun?.gives();
        carries(2);
        sounds.gains();
        Object.assign(found, { t, says: "You found supplies." });
        supply = null;
      }
      if (supply && !over) {
        const { x, y } = supply,
          z = stage.ground(x, y),
          since = Math.max(stockedAt, t - rules.stays / 2);
        lies?.show([...gifts, { x, y, z, since, gift: "supplies", turn: 0 }], t);
      }
      if (over || !you || !solemn(you)) {
        exit = null;
        asked = -9;
      } else if (!exit && t - asked > ASKS) {
        asked = t;
        exit = wayOut({ ...stage, walks: stage.walks(), names: stage.roads() }, you);
      }
      const place = !over ? (exit ?? coming.goal()) : null;
      mark?.show(place, stage.ground);
      lights.close = !over;
      lights.now = [
        ...undead,
        ...gifts.map(({ x, y }) => ({ x, y, tone: GIFT })),
        ...(place ? [{ ...place, tone: GIFT }] : []),
      ];
      if (undead.length && !over && !solemn(me)) dread(undead, t);
      if (undead.length && ready && (groans -= dt) < 0) {
        groans = 1.4 + Math.random() * 2.6;
        const [near, way] = undead.map((b) => [b, heard(b)] as const).sort((a, b) => a[1].far - b[1].far)[0];
        if (way.far < 30) (isDog(near) ? sounds.bark : sounds.groan)(way);
      }
      if (!over && bitten > 0 && t > mends) {
        bitten -= 1;
        mends = t + MENDS / 2;
      }
      if (!over && bitten >= hearts()) finish(t);
      const age = ends ? performance.now() / 1000 - ends.since : 0,
        card = ends !== null && falls(age).card;
      if (ends?.bitten) {
        me.x = lay.x;
        me.y = lay.y;
      }
      const {
          up: held,
          aim,
          rounds,
          hits,
          spare,
        } = { spare: undefined, ...(gun?.state() ?? { up: false, aim: 0, rounds: 0, hits: 0 }) },
        at = coming.state(),
        row = runs(run, t),
        board: Board = {
          ammo: gun?.left(),
          ...(!over && {
            arrows: undead
              .map((b) => ({ b, far: Math.hypot(b.x - me.x, b.y - me.y) }))
              .filter(({ far }) => far < WARNS)
              .sort((p, q) => p.far - q.far)
              .slice(0, 3)
              .map(({ b }) => aside(me, me.look, b, HALF))
              .filter((turn) => turn !== null)
              .map((turn) => Math.round(turn * 10) / 10),
          }),
          hearts: [Math.max(0, hearts() - bitten), hearts()],
          counts: [
            ...(rounds === null
              ? []
              : [
                  {
                    says: "rounds",
                    value: rounds,
                    ...(dryNow() ? { tone: "#ff3b30" } : lowNow() && { tone: "#ff9500" }),
                    ...(spare !== undefined && { more: spare }),
                  },
                ]),
            ...(pocket ? [{ says: pocket === 1 ? "grenade" : "grenades", value: pocket }] : []),
            at?.phase === "rests" && !undead.length
              ? { says: `s to wave ${at.wave + 1}`, value: Math.max(0, Math.ceil(rules.rest - (t - at.since))) }
              : {
                  says: `left in wave ${at?.phase === "rests" ? at.wave : (at?.wave ?? first) + 1}`,
                  value: (at?.phase === "comes" ? at.left : 0) + undead.length + sick,
                },
            ...(row < ROW ? [] : [{ says: "In a row", value: row }]),
          ],
          sight: held ? (aim > 0.5 ? "aim" : "hip") : "off",
          hits,
          hurts: bitten,
          line: lineOf(t),
          drained: ends?.bitten ?? false,
          end: card ? ends?.end : undefined,
          again: card && over !== "",
        },
        key = JSON.stringify(board);
      if (key !== told) {
        told = key;
        stage.board(board);
      }
    },
    eyes: (camera) => {
      if (!ends?.bitten) return;
      const { high, roll, tilt } = falls(performance.now() / 1000 - ends.since),
        { z } = stage.pose();
      camera.position.y = z + (camera.position.y - z) * high;
      camera.rotateX(tilt);
      camera.rotateZ(roll * side);
      camera.updateMatrixWorld();
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearDanger();
      hold.down = false;
      lights.now = [];
      lights.close = false;
      reunite(crowd.people);
      crowd.rule(null);
      gun?.stow();
      lobs?.stow();
      input.on("throw", () => false);
      mark?.stop();
      lies?.stow();
      sounds.stop();
    },
  };
};
