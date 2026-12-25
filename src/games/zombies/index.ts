import { see } from "../../chrome/view";
import { alarm } from "../../alarm.ts";
import { z } from "zod";
import type { Board, End } from "../board";
import type { Module, Spot } from "..";
import { input } from "../../controls";
import { me, uni } from "../../core";
import type { Dog, Order, Person, PetOrder } from "../../folk";
import { happen } from "../../happens.ts";
import { rumble } from "../../player/feel";
import type { Kind } from "../register";
import { type Door, doorNear, type Nearing, nearing, SHUT } from "../shelter";
import type { Blow, Body, Part } from "./gun";
import { noise } from "./noise";
import { type ArmId, isArm } from "../../melee/blades.ts";
import { rack } from "./rack";
import { armOf } from "../../wheel/slots.ts";
import { world } from "../../world";
import { CALM, long, next, pallor, petted, posed, type Soul } from "./soul";
import { headingTo } from "../../people/steer";
import { shoved } from "./shove";
import { arrive, gait, keen, lasts, wanted } from "./tide";
import { lights } from "../../chrome/lights";
import { grazed, mayHit, seems } from "./bystander";
import { best, better, falls, minutes } from "./end";
import { tempo } from "../tempo";
import { hold } from "../../player/hold";

const amount = z.number().positive(), numbers = z.strictObject({ zombies: amount, away: amount, least: amount, sight: amount, hears: amount, calms: amount, freezes: amount, runs: amount, walks: amount, smells: amount, reach: amount, turns: amount, longer: amount, lies: amount, hearts: amount.int(), rounds: amount.int(), every: amount, reloads: amount, holds: amount.int(), helps: amount, reaches: amount, loud: amount, panics: amount, hides: z.number().min(0).max(1), shelter: amount });
const kinds = z.strictObject({ adults: z.custom<Kind>(Boolean), children: z.custom<Kind>(Boolean), dogs: z.custom<Kind>(Boolean) });
type Being = Person | Dog;
interface Mind { soul: Soul; think: number; prey: Being | "player" | null; heading: number; pace: number; lunge: number; threat: Spot | null; fear: boolean; bite: boolean; shot: boolean; hits: number; hurt: number; stuck: number; at: Spot; kind: Kind; safe: boolean; healed: boolean; door: Door | null; nears: Nearing | null; shut: number; inside: number; duck: number }
interface Target extends Body { b: Being }
const SMALL = 0.82, LOW = 0.45, TELLS = 5, SCREAMS = 3, DOORSTEP = 1.5, GIVES_UP = 10, THINK = 0.25, BITES = 0.42, RESTS = 1.6, DASH = 4, FREES = 5, CLOSE = 0.8, FROZEN = 1.05, SAFE = 1.6, SHOVE = 3.4, CALLS = 1.5, SEEN = 0.75, HELLO = 9, STEP_BACK = 6, SLOW = 0.3, FALLS = 1, LAST = 1.4;
const HINT = { mouse: "The right mouse button aims, the left one fires.", touch: "Tap to fire.", pad: "{aim} aims, {fire} fires." } as const;
const quietly = new URLSearchParams(location.search).has("still");
const isDog = (b: Being): b is Dog => "breed" in b;
export const start: Module["start"] = async (stage, row) => {
  const rules = numbers.parse(row.numbers), who = kinds.parse(row.kinds), grows = row.grows ?? [[0, rules.zombies]], gaits = row.gaits ?? [{ share: 1, pace: rules.walks }], minds = new WeakMap<Being, Mind>(), roll = (b: Being, salt: number): number => (b.own * salt) % 1, crowd = stage.crowd(), sounds = noise();
  await crowd.learn("undead-4");
  let owed = rules.zombies, bitten = 0, stopped = false, undead: Being[] = [], well = 0, sick = 0, loud: (Spot & { t: number; far: number; sure: boolean }) | null = null, wrong = -99, unhurt = 0, begun = -1, over: "" | "bitten" | "won" = "", shove = { x: 0, y: 0 }, told = "", groans = 0, ever = 0, haste = 1, calls = 0, hit = 0, side = 1, ends: { since: number; bitten: boolean; end: End } | null = null, lay = { x: 0, y: 0 };
  const free = (x: number, y: number): boolean => stage.free(x, y);
  const kindOf = (b: Being): Kind => (isDog(b) ? who.dogs : crowd.child(b) ? who.children : who.adults);
  const paceOf = (b: Being, kind: Kind): number => kind.pace * (isDog(b) ? rules.walks : gait(gaits, roll(b, 0.9241))) * (0.85 + 0.3 * roll(b, 0.618));
  const mindOf = (b: Being): Mind => {
    let m = minds.get(b);
    if (!m) { const kind = kindOf(b); m = { soul: CALM, think: roll(b, 0.77) * THINK, prey: null, heading: b.face, pace: paceOf(b, kind), lunge: -9, threat: null, fear: false, bite: false, shot: false, hits: 0, hurt: -9, stuck: 0, at: { x: b.x, y: b.y }, kind, safe: !kind.bitten || (!isDog(b) && crowd.spared(b)), healed: false, door: null, nears: null, shut: 0, inside: Infinity, duck: -9 }; minds.set(b, m); }
    return m;
  };
  const isWell = (b: Being): boolean => { const state = minds.get(b)?.soul.state; return state === "calm" || state === "flees"; };
  const spotOf = (prey: Being | "player"): Spot | null => (prey === "player" ? stage.player() : prey);
  const hunted = (prey: Being | "player"): boolean => { if (prey === "player") return !over && !!stage.player(); const m = minds.get(prey); return !!m && !m.safe && !m.healed && m.inside === Infinity && (isWell(prey) || m.soul.state === "hurt"); };
  const heard = (b: Spot): { left: number; far: number } => ({ left: Math.sin(Math.atan2(b.y - me.y, b.x - me.x) - me.look), far: Math.hypot(b.x - me.x, b.y - me.y) });
  const wound = (b: Being): void => {
    const t = uni.uT.value;
    if (t < unhurt || over) return;
    unhurt = t + SAFE;
    bitten += 1;
    side = Math.sin(Math.atan2(me.y - b.y, me.x - b.x) - me.look) > 0 ? 1 : -1;
    const way = stage.view && shoved(stage.view.wall, me.x, me.y, Math.atan2(me.y - b.y, me.x - b.x), SHOVE / STEP_BACK);
    shove = way === null ? { x: 0, y: 0 } : { x: Math.cos(way) * SHOVE, y: Math.sin(way) * SHOVE };
    sounds.bitten();
    rumble("bite", 1, 1, 260);
  };
  const strike = ({ b }: Target, part: Part, { push }: Blow): void => {
    const m = mindOf(b);
    if (m.soul.state !== "zombie") {
      wrong = uni.uT.value;
      m.shot = true;
      if (isDog(b)) sounds.bark(heard(b)); else sounds.cry(heard(b), crowd.nameOf(b).startsWith("Female"));
      crowd.people.filter((p) => p !== b && isWell(p) && !crowd.child(p)).map(heard).filter(({ far }) => far < rules.panics).sort((a, c) => a.far - c.far).slice(0, SCREAMS).forEach((way, k) => sounds.scream(way, 0.35 + k * 0.4));
      return;
    }
    m.hits += part === "head" || m.kind.hit === "cured" ? rules.holds : push;
    if (m.hits >= rules.holds) {
      m.shot = true;
      hit += 1;
      if (undead.length === 1 && !sick && begun >= 0 && uni.uT.value - begun > lasts(grows)) tempo.slow(LAST, SLOW);
    } else m.hurt = uni.uT.value;
    m.lunge = -9;
  };
  const gun = stage.view && rack<Target>({ view: stage.view, sounds, hit: strike, others: () => crowd.people.filter((p) => { const m = mindOf(p); return m.inside === Infinity && mayHit(m.kind, m.soul.state, { safe: m.safe, pram: crowd.parts.get(p)?.shown === "pram" }); }).map((p) => ({ ...target(p), lean: 0 })), past: (from, way, reach) => {
    for (const b of [...crowd.people, ...crowd.dogs()]) if (isWell(b) && grazed(from, way, b, reach + 2)) mindOf(b).duck = uni.uT.value;
  }, town: { ground: stage.ground, street: stage.street } });
  /** What he chose on the wheel; with empty hands he would be lost here. */
  const weapon = (): ArmId => { const id = see("hand"); return isArm(id) ? id : armOf("pistol", world.get().style, "zombies"); };
  gun?.fetch(weapon());
  const hunt = (b: Being, m: Mind, prey: Being[], t: number, dt: number): void => {
    if (t - m.hurt < long("jolt")) return;
    if (t - m.lunge < long("lunge")) {
      const had = m.prey && spotOf(m.prey);
      if (had) m.heading = Math.atan2(had.y - b.y, had.x - b.x);
      if (t - m.lunge >= BITES && t - m.lunge - dt < BITES && m.prey && had && hunted(m.prey) && Math.hypot(had.x - b.x, had.y - b.y) < rules.reach * m.kind.reach * 1.35) { if (m.prey === "player") wound(b); else mindOf(m.prey).bite = true; }
      return;
    }
    if ((m.think -= dt) < 0) {
      m.think = THINK * 2;
      let best = rules.smells;
      m.prey = null;
      const you = stage.player();
      if (you && hunted("player")) { best = Math.min(best, Math.hypot(you.x - b.x, you.y - b.y) * 0.9); if (best < rules.smells) m.prey = "player"; }
      for (const o of prey) { const far = seems(Math.hypot(o.x - b.x, o.y - b.y), { dog: isDog(o), lies: mindOf(o).soul.state === "hurt" }); if (far < best) { best = far; m.prey = o; } }
      m.stuck = Math.hypot(b.x - m.at.x, b.y - m.at.y) < 0.12 ? m.stuck + THINK * 2 : m.stuck > 3 ? m.stuck - THINK : 0;
      m.at = { x: b.x, y: b.y };
    }
    const goal = m.prey && spotOf(m.prey);
    if (goal && Math.hypot(goal.x - b.x, goal.y - b.y) < rules.reach * m.kind.reach && t - m.lunge > RESTS) { m.lunge = t; m.stuck = 0; }
  };
  const chase = (b: Being, m: Mind): { pace: number; to?: [number, number] } => {
    const goal = m.prey && m.stuck < 3 ? spotOf(m.prey) : null, facing = (): [number, number] => [Math.cos(m.heading), Math.sin(m.heading)];
    const pace = m.pace * haste;
    if (!goal) { if (m.stuck >= 3 + FREES) m.stuck = 0; return { pace }; }
    const far = Math.hypot(goal.x - b.x, goal.y - b.y), straight = Math.atan2(goal.y - b.y, goal.x - b.x);
    if (far < CLOSE * m.kind.reach) { m.heading = straight; return { pace: 0.02, to: facing() }; }
    const way = headingTo(b.x, b.y, straight, m.heading, free);
    if (way === null) { m.stuck += 0.02; return { pace }; }
    m.heading = way;
    return { pace: far < DASH ? pace * 1.7 : pace, to: facing() };
  };
  const begin = (people: Person[], dt: number): void => {
    const t = uni.uT.value, all = [...people, ...crowd.dogs()].map((b) => [b, mindOf(b)] as const), ill = all.filter(([, m]) => m.soul.state === "zombie"), prey = all.filter(([b]) => hunted(b)).map(([b]) => b), running = all.filter(([, m]) => m.soul.state === "flees" && t - m.soul.since > 0.4), you = stage.player();
    undead = ill.map(([b]) => b);
    sick = all.filter(([, m]) => m.soul.state === "bitten" || m.soul.state === "turning").length;
    well = people.filter((p) => isWell(p) || minds.get(p)?.healed).length;
    if (begun >= 0) {
      const age = t - begun, want = wanted(grows, age);
      haste = keen(ever, want);
      if (age < lasts(grows) && (calls -= dt) < 0) { calls = CALLS; owed = arrive(ever, want, ill.length + sick); }
    }
    if (owed > 0 && you) {
      const ahead = (b: Being): boolean => begun >= 0 && Math.cos(Math.atan2(b.y - me.y, b.x - me.x) - me.look) > SEEN, off = (b: Being): number => Math.abs(Math.hypot(b.x - me.x, b.y - me.y) - rules.away) + (ahead(b) ? 9 : 0), fit = people.filter((p) => hunted(p) && isWell(p) && !crowd.child(p) && off(p) < 18).sort((a, b) => off(a) - off(b));
      for (const p of fit.slice(0, owed)) { const m = mindOf(p); m.soul = { state: "zombie", since: t - long("rise"), until: Infinity }; m.pace = paceOf(p, m.kind); owed -= 1; ever += 1; if (begun < 0) begun = t; }
    }
    for (const [b, m] of all) {
      const { state } = m.soul;
      if (state === "zombie") hunt(b, m, prey, t, dt);
      else if ((state === "calm" || state === "flees") && (m.think -= dt) < 0) {
        m.think = THINK;
        m.threat = null;
        let best = state === "flees" ? rules.sight * 1.6 : rules.sight * (0.35 + 0.65 * roll(b, 0.7548));
        for (const [q] of ill) { const dx = q.x - b.x, dy = q.y - b.y, far = Math.hypot(dx, dy), seen = Math.cos(Math.atan2(dy, dx) - b.face) > -0.2 || state === "flees" || m.safe ? far : far * 2.2; if (seen < best) { best = seen; m.threat = { x: q.x, y: q.y }; } }
        if (!m.threat && loud && t - loud.t < 0.7 && Math.hypot(loud.x - b.x, loud.y - b.y) < loud.far * (loud.sure ? 1 : 0.5 + 0.5 * roll(b, 0.271))) m.threat = { x: loud.x, y: loud.y };
        m.fear = m.threat !== null;
        if (m.threat && m.inside === Infinity && !isDog(b)) m.door = t > m.shut && roll(b, 0.8191) < rules.hides ? doorNear(b.x, b.y, stage.shops(b.x, b.y), rules.shelter, m.threat) : null;
        if (!m.fear && state === "calm") for (const [q, o] of running) if (o.threat && Math.hypot(q.x - b.x, q.y - b.y) < rules.hears && Math.hypot(o.threat.x - b.x, o.threat.y - b.y) < rules.smells && roll(b, 0.5545) < 0.7) { m.fear = true; m.threat = o.threat; break; }
      }
      m.soul = next(m.soul, { t, fear: m.fear, bite: m.bite, shot: m.shot, cures: m.kind.hit === "cured", spared: m.safe || m.healed, calms: rules.calms * (0.7 + 0.6 * roll(b, 0.33)), turns: rules.turns + rules.longer * roll(b, 0.41) });
      if (m.soul.state === "bitten" && state !== "bitten") ever += 1;
      if (state === "turning" && m.soul.state === "zombie") { m.heading = b.face; m.pace = paceOf(b, m.kind); m.hits = 0; }
      if (m.soul.state === "cured") { if (!m.healed && (isDog(b) || !crowd.child(b))) happen("cured", isDog(b) ? "dog" : "adult"); m.healed = true; }
      m.bite = m.shot = false;
    }
  };
  const of = (p: Person): Order | null => {
    const lead = crowd.parts.get(p)?.lead, led = lead && crowd.child(p) && isWell(p) && isWell(lead) ? lead : p, m = minds.get(led), t = uni.uT.value;
    const own = minds.get(p);
    if (own && isWell(p) && t - own.duck < long("duck")) return { act: "duck", since: own.duck };
    if (!m || m.soul.state === "calm") return null;
    if (m.soul.state === "flees" && !m.healed && t - m.soul.since < FROZEN && roll(p, 0.3247) < rules.freezes) return { act: "startle", since: m.soul.since };
    if (m.soul.state === "flees") {
      const pace = rules.runs * (0.85 + 0.3 * roll(p, 0.618)), from = m.threat ?? undefined, { door } = m;
      if (!door || led !== p) return { act: "jog", pace, from };
      const far = Math.hypot(door.x - p.x, door.y - p.y);
      m.nears = nearing(m.nears, far, t);
      if (m.inside === Infinity && t - m.nears.since > SHUT) { m.shut = t + GIVES_UP; m.door = m.nears = null; return { act: "jog", pace, from }; }
      if (m.inside === Infinity && far < DOORSTEP) m.inside = t;
      return m.inside === Infinity ? { act: "jog", pace, from, to: [door.x - p.x, door.y - p.y] } : { act: "jog", pace, to: door.into, into: true, gone: t - m.inside > 0.65 };
    }
    const ill = pallor(m.soul, t), held = posed(m.soul, t), keep = m.soul.state !== "down" && m.soul.state !== "hurt", ahead: [number, number] = [Math.cos(m.heading), Math.sin(m.heading)];
    if (held) return { ...held, ill, keep, lies: !keep, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
    if (t - m.hurt < long("jolt")) return { act: "jolt", since: m.hurt, ill, keep, pace: 0.02, to: ahead };
    if (t - m.lunge < long("lunge")) return { act: "lunge", since: m.lunge, ill, keep, to: ahead, pace: 0.35 };
    return { act: "lurch", ill, keep, ...chase(p, m) };
  };
  const pet = (d: Dog): PetOrder | null => {
    const m = minds.get(d), t = uni.uT.value;
    if (!m || m.soul.state === "calm" || m.soul.state === "flees") return null;
    const ill = pallor(m.soul, t), held = petted(m.soul, t), ahead: [number, number] = [Math.cos(m.heading), Math.sin(m.heading)];
    if (held) return { ...held, ill, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
    if (t - m.hurt < long("jolt")) return { act: "jolt", since: m.hurt, ill };
    if (t - m.lunge < long("lunge")) return { act: "bite", since: m.lunge, ill, to: ahead, pace: 0.5 };
    const { pace, to } = chase(d, m);
    return { act: pace > 1.4 ? "run" : pace > 0.1 ? "walk" : "stand", ill, pace, to: to ?? ahead };
  };
  crowd.rule({ least: rules.least, begin, of, pet });
  const finish = (bit: boolean, t: number): void => {
    const now = { lasts: begun < 0 ? 0 : Math.floor(t - begun), hits: hit }, was = best.read(), top = better(was, now), fresh = top === now;
    over = bit ? "bitten" : "won";
    happen("over", bit ? "zombies lost" : "zombies won", now.lasts);
    if (!quietly) best.keep(top);
    ends = { since: performance.now() / 1000, bitten: bit, end: {
      title: bit ? `You lasted ${minutes(now.lasts)}` : "All zombies are down",
      facts: [...(bit ? [] : [{ says: "Time", value: minutes(now.lasts) }, { says: "People safe", value: String(well) }]), { says: "Zombies hit", value: String(hit) }, ...(fresh ? [] : [{ says: "Best so far", value: minutes(top.lasts) }])],
      ...(fresh && { note: "Your best so far" }),
    } };
    if (!bit) return;
    lay = { x: me.x, y: me.y };
    shove = { x: 0, y: 0 };
    hold.down = true;
    tempo.slow(FALLS, SLOW);
    sounds.fall();
    rumble("bite", 1, 1, 700);
  };
  const lineOf = (t: number): string => over ? "" : (t - wrong < TELLS ? "You shot a passer-by. People are running from you." : begun >= 0 && t - begun < HELLO ? `Zombies are coming. ${HINT[input.device()]}` : "");
  const target = (b: Being): Target => ({ x: b.x, y: b.y, z: b.z, face: b.face, size: b.size * (isDog(b) ? LOW : crowd.child(b) ? SMALL : 1), wide: isDog(b) ? 2 : 1, b });
  return {
    step: (dt, ready) => {
      const t = uni.uT.value, you = stage.player(), up = ready && !over && !!you && !you.rides;
      if (gun?.step(dt, up, undead.map(target), weapon()).bang) { loud = { x: me.x, y: me.y, t, far: wrong === t ? rules.panics : rules.loud, sure: wrong === t }; alarm.raise({ kind: "shot", x: me.x, y: me.y, by: "player", t }); }
      if (Math.abs(shove.x) + Math.abs(shove.y) > 0.05) { stage.view?.push(shove.x * dt, shove.y * dt); const k = Math.exp(-STEP_BACK * dt); shove = { x: shove.x * k, y: shove.y * k }; }
      lights.now = undead;
      if (undead.length && ready && (groans -= dt) < 0) { groans = 1.4 + Math.random() * 2.6; const [near, way] = undead.map((b) => [b, heard(b)] as const).sort((a, b) => a[1].far - b[1].far)[0]; if (way.far < 30) (isDog(near) ? sounds.bark : sounds.groan)(way); }
      if (!over && bitten >= rules.hearts) finish(true, t);
      if (!over && begun >= 0 && !undead.length && !sick && t - begun > Math.max(1, lasts(grows))) finish(false, t);
      const age = ends ? performance.now() / 1000 - ends.since : 0, card = ends !== null && falls(age).card;
      if (ends?.bitten) { me.x = lay.x; me.y = lay.y; }
      const { up: held, aim, rounds, hits } = gun?.state() ?? { up: false, aim: 0, rounds: 0, hits: 0 }, now: Board = { hearts: [Math.max(0, rules.hearts - bitten), rules.hearts], counts: [...(rounds === null ? [] : [{ says: "Rounds", value: rounds }]), { says: "People", value: well }, { says: "Zombies", value: undead.length + sick }], sight: held ? (aim > 0.5 ? "aim" : "hip") : "off", hits, hurts: bitten, line: lineOf(t), drained: ends?.bitten ?? false, end: card ? ends?.end : undefined, again: card && over !== "" }, key = JSON.stringify(now);
      if (key !== told) { told = key; stage.board(now); }
    },
    eyes: (camera) => {
      if (!ends?.bitten) return;
      const { high, roll, tilt } = falls(performance.now() / 1000 - ends.since), { z } = stage.pose();
      camera.position.y = z + (camera.position.y - z) * high;
      camera.rotateX(tilt);
      camera.rotateZ(roll * side);
      camera.updateMatrixWorld();
    },
    stop: () => { if (stopped) return; stopped = true; hold.down = false; lights.now = []; crowd.rule(null); gun?.stow(); sounds.stop(); },
  };
};
