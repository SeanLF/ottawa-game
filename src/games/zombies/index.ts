import { z } from "zod";
import { input } from "../../controls";
import { me, uni } from "../../core";
import type { Order, Person } from "../../folk";
import type { Module, Spot } from "..";
import { rumble } from "../../player/feel";
import type { Board } from "../board";
import { quietAt } from "../quiet";
import type { Part } from "./gun";
import { noise } from "./noise";
import { shooter } from "./shooter";
import { CALM, long, next, pallor, posed, type Soul } from "./soul";
import { headingTo } from "./steer";

const amount = z.number().positive(), numbers = z.strictObject({ zombies: amount, away: amount, least: amount, sight: amount, hears: amount, calms: amount, freezes: amount, runs: amount, walks: amount, sprints: amount, sprinters: amount, smells: amount, reach: amount, turns: amount, longer: amount, lies: amount, hearts: amount.int(), rounds: amount.int(), every: amount, reloads: amount, holds: amount.int(), helps: amount, reaches: amount, loud: amount });
interface Mind { soul: Soul; think: number; prey: Person | "player" | null; heading: number; pace: number; lunge: number; threat: Spot | null; fear: boolean; bite: boolean; shot: boolean; hits: number; hurt: number; stuck: number; at: Spot; spared: boolean; quiet: boolean }
const THINK = 0.25, BITES = 0.42, RESTS = 1.6, DASH = 4, FREES = 5, CLOSE = 0.8, FROZEN = 1.05, SAFE = 1.6, SHOVE = 3.4, HELLO = 9, STEP_BACK = 6;
const HINT = { mouse: "The right mouse button aims, the left one fires.", touch: "Tap to fire.", pad: "{aim} aims, {fire} fires." } as const;
export const start: Module["start"] = async (stage, row) => {
  const rules = numbers.parse(row.numbers), minds = new WeakMap<Person, Mind>(), roll = (p: Person, salt: number): number => (p.own * salt) % 1, crowd = stage.crowd();
  await crowd.learn("undead-1");
  let owed = rules.zombies, bitten = 0, stopped = false, undead: Person[] = [], well = 0, sick = 0, loud: (Spot & { t: number }) | null = null, safe = 0, begun = -1, over = "", shove = { x: 0, y: 0 }, told = "", groans = 0;
  const sounds = noise();
  const free = (x: number, y: number): boolean => stage.free(x, y) && !quietAt(x, y);
  const mindOf = (p: Person): Mind => { let m = minds.get(p); if (!m) { m = { soul: CALM, think: roll(p, 0.77) * THINK, prey: null, heading: p.face, pace: rules.walks * (0.8 + 0.4 * roll(p, 0.618)), lunge: -9, threat: null, fear: false, bite: false, shot: false, hits: 0, hurt: -9, stuck: 0, at: { x: p.x, y: p.y }, spared: crowd.spared(p), quiet: quietAt(p.x, p.y) !== null }; minds.set(p, m); } return m; };
  const spotOf = (prey: Person | "player"): Spot | null => (prey === "player" ? stage.player() : prey);
  const hunted = (prey: Person | "player"): boolean => { if (prey === "player") { const me = stage.player(); return !over && !!me && !quietAt(me.x, me.y); } const m = minds.get(prey); return !!m && !m.spared && !m.quiet && (m.soul.state === "calm" || m.soul.state === "flees"); };
  const heard = (p: Spot): { left: number; far: number } => { const far = Math.hypot(p.x - me.x, p.y - me.y); return { left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look), far }; };
  const bite = (p: Person): void => {
    const t = uni.uT.value, far = Math.hypot(me.x - p.x, me.y - p.y) || 1;
    if (t < safe || over) return;
    safe = t + SAFE;
    bitten += 1;
    shove = { x: ((me.x - p.x) / far) * SHOVE, y: ((me.y - p.y) / far) * SHOVE };
    sounds.bitten();
    rumble(1, 1, 260);
  };
  const strike = (p: Person, part: Part): void => {
    const m = mindOf(p);
    m.hits += part === "head" ? rules.holds : 1;
    if (m.hits >= rules.holds) m.shot = true; else m.hurt = uni.uT.value;
    m.lunge = -9;
    sounds.thud(heard(p));
  };
  const gun = stage.view && await shooter<Person>(stage.view, rules, sounds, strike);
  const hunt = (p: Person, m: Mind, prey: Person[], t: number, dt: number): void => {
    if (t - m.hurt < long("jolt")) return;
    if (t - m.lunge < long("lunge")) {
      const had = m.prey && spotOf(m.prey);
      if (had) m.heading = Math.atan2(had.y - p.y, had.x - p.x);
      if (t - m.lunge >= BITES && t - m.lunge - dt < BITES && m.prey && had && hunted(m.prey) && Math.hypot(had.x - p.x, had.y - p.y) < rules.reach * 1.35) { if (m.prey === "player") bite(p); else mindOf(m.prey).bite = true; }
      return;
    }
    if ((m.think -= dt) < 0) {
      m.think = THINK * 2;
      let best = rules.smells;
      m.prey = null;
      const you = stage.player();
      if (you && hunted("player")) { best = Math.min(best, Math.hypot(you.x - p.x, you.y - p.y) * 0.9); if (best < rules.smells) m.prey = "player"; }
      for (const o of prey) { const far = Math.hypot(o.x - p.x, o.y - p.y); if (far < best) { best = far; m.prey = o; } }
      m.stuck = Math.hypot(p.x - m.at.x, p.y - m.at.y) < 0.12 ? m.stuck + THINK * 2 : m.stuck > 3 ? m.stuck - THINK : 0;
      m.at = { x: p.x, y: p.y };
    }
    const goal = m.prey && spotOf(m.prey);
    if (goal && Math.hypot(goal.x - p.x, goal.y - p.y) < rules.reach && t - m.lunge > RESTS) { m.lunge = t; m.stuck = 0; }
  };
  const begin = (people: Person[], dt: number): void => {
    const t = uni.uT.value, all = people.map((p) => [p, mindOf(p)] as const), ill = all.filter(([, m]) => m.soul.state === "zombie"), prey = all.filter(([p]) => hunted(p)).map(([p]) => p), running = all.filter(([, m]) => m.soul.state === "flees" && t - m.soul.since > 0.4), you = stage.player();
    undead = ill.map(([p]) => p);
    sick = all.filter(([, m]) => m.soul.state === "bitten" || m.soul.state === "turning").length;
    well = all.filter(([, m]) => m.soul.state === "calm" || m.soul.state === "flees").length;
    if (owed > 0 && you) {
      const fit = prey.filter((p) => Math.abs(Math.hypot(p.x - you.x, p.y - you.y) - rules.away) < 18 && !quietAt(p.x, p.y)).sort((a, b) => Math.abs(Math.hypot(a.x - you.x, a.y - you.y) - rules.away) - Math.abs(Math.hypot(b.x - you.x, b.y - you.y) - rules.away));
      for (const p of fit.slice(0, owed)) { const m = mindOf(p); m.soul = { state: "zombie", since: t - long("rise"), until: Infinity }; m.pace = rules.walks * (0.85 + 0.3 * roll(p, 0.618)); owed -= 1; if (begun < 0) begun = t; }
    }
    for (const [p, m] of all) {
      const { state } = m.soul;
      if (state === "zombie") hunt(p, m, prey, t, dt);
      else if ((state === "calm" || state === "flees") && (m.think -= dt) < 0) {
        m.think = THINK;
        m.spared = crowd.spared(p);
        m.quiet = quietAt(p.x, p.y) !== null;
        m.threat = null;
        let best = state === "flees" ? rules.sight * 1.6 : rules.sight * (0.35 + 0.65 * roll(p, 0.7548));
        for (const [q] of ill) { const dx = q.x - p.x, dy = q.y - p.y, far = Math.hypot(dx, dy), seen = Math.cos(Math.atan2(dy, dx) - p.face) > -0.2 || state === "flees" || m.spared ? far : far * 2.2; if (seen < best) { best = seen; m.threat = { x: q.x, y: q.y }; } }
        if (!m.threat && loud && t - loud.t < 0.7 && Math.hypot(loud.x - p.x, loud.y - p.y) < rules.loud * (0.5 + 0.5 * roll(p, 0.271))) m.threat = { x: loud.x, y: loud.y };
        m.fear = m.threat !== null;
        if (!m.fear && state === "calm") for (const [q, o] of running) if (o.threat && Math.hypot(q.x - p.x, q.y - p.y) < rules.hears && Math.hypot(o.threat.x - p.x, o.threat.y - p.y) < rules.smells && roll(p, 0.5545) < 0.7) { m.fear = true; m.threat = o.threat; break; }
      }
      m.soul = next(m.soul, { t, fear: m.fear, bite: m.bite, shot: m.shot, spared: m.spared, calms: rules.calms * (0.7 + 0.6 * roll(p, 0.33)), turns: rules.turns + rules.longer * roll(p, 0.41) });
      if (state === "turning" && m.soul.state === "zombie") { m.heading = p.face; m.pace = roll(p, 0.9241) < rules.sprinters ? rules.sprints : rules.walks * (0.8 + 0.5 * roll(p, 0.618)); }
      m.bite = m.shot = false;
    }
  };
  const of = (p: Person): Order | null => {
    const lead = crowd.parts.get(p)?.lead, led = lead && crowd.child(p) ? lead : p, m = minds.get(led), t = uni.uT.value;
    if (!m || m.soul.state === "calm") return null;
    if (m.soul.state === "flees" && !m.spared && t - m.soul.since < FROZEN && roll(p, 0.3247) < rules.freezes) return { act: "startle", since: m.soul.since };
    if (m.soul.state === "flees") return { act: "jog", pace: rules.runs * (0.85 + 0.3 * roll(p, 0.618)), from: m.threat ?? undefined };
    const ill = pallor(m.soul, t), held = posed(m.soul, t), keep = m.soul.state !== "down";
    if (held) return { ...held, ill, keep, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
    if (t - m.hurt < long("jolt")) return { act: "jolt", since: m.hurt, ill, keep, pace: 0.02, to: [Math.cos(m.heading), Math.sin(m.heading)] };
    if (t - m.lunge < long("lunge")) return { act: "lunge", since: m.lunge, ill, keep, to: [Math.cos(m.heading), Math.sin(m.heading)], pace: 0.35 };
    const goal = m.prey && m.stuck < 3 ? spotOf(m.prey) : null;
    if (!goal) { if (m.stuck >= 3 + FREES) m.stuck = 0; return { act: "lurch", pace: m.pace, ill, keep }; }
    const far = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (far < CLOSE) { m.heading = Math.atan2(goal.y - p.y, goal.x - p.x); return { act: "lurch", pace: 0.02, ill, keep, to: [Math.cos(m.heading), Math.sin(m.heading)] }; }
    const way = headingTo(p.x, p.y, Math.atan2(goal.y - p.y, goal.x - p.x), m.heading, free);
    if (way === null) { m.stuck += 0.02; return { act: "lurch", pace: m.pace, ill, keep }; }
    m.heading = way;
    return { act: "lurch", pace: far < DASH ? Math.max(m.pace, m.pace * 1.7) : m.pace, ill, keep, to: [Math.cos(way), Math.sin(way)] };
  };
  crowd.rule({ least: rules.least, begin, of });
  const lineOf = (t: number, quiet: string | null): string => over || (quiet ? `The game rests at the ${quiet}.` : begun >= 0 && t - begun < HELLO ? `Zombies are coming. ${HINT[input.device()]}` : "");
  return {
    step: (dt, ready) => {
      const t = uni.uT.value, you = stage.player(), quiet = you && quietAt(you.x, you.y), up = ready && !over && !!you && !you.rides && !quiet;
      if (gun?.step(dt, up, undead).bang) loud = { x: me.x, y: me.y, t };
      if (Math.abs(shove.x) + Math.abs(shove.y) > 0.05) { stage.view?.push(shove.x * dt, shove.y * dt); const k = Math.exp(-STEP_BACK * dt); shove = { x: shove.x * k, y: shove.y * k }; }
      if (undead.length && ready && (groans -= dt) < 0) { groans = 1.4 + Math.random() * 2.6; const near = undead.map(heard).sort((a, b) => a.far - b.far)[0]; if (near.far < 30) sounds.groan(near); }
      if (!over && bitten >= rules.hearts) over = `You were bitten ${rules.hearts} times. ${undead.length} zombies are left.`;
      if (!over && begun >= 0 && owed === 0 && !undead.length && !sick && t - begun > 1) over = `All zombies are down. ${well} people are safe.`;
      const { up: held, aim, rounds, hits } = gun?.state() ?? { up: false, aim: 0, rounds: 0, hits: 0 }, now: Board = { hearts: [Math.max(0, rules.hearts - bitten), rules.hearts], counts: [{ says: "Rounds", value: rounds }, { says: "People", value: well }, { says: "Zombies", value: undead.length + sick }], sight: held ? (aim > 0.5 ? "aim" : "hip") : "off", hits, hurts: bitten, line: lineOf(t, quiet), again: over !== "" }, key = JSON.stringify(now);
      if (key !== told) { told = key; stage.board(now); }
    },
    stop: () => { if (stopped) return; stopped = true; crowd.rule(null); gun?.stow(); sounds.stop(); },
  };
};
