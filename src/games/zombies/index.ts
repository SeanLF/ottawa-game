import { z } from "zod";
import { uni } from "../../core";
import type { Order, Person } from "../../folk";
import type { Module, Spot } from "..";
import { quietAt } from "../quiet";
import { CALM, long, next, pallor, posed, type Soul } from "./soul";
import { headingTo } from "./steer";

const amount = z.number().positive(), numbers = z.strictObject({ zombies: amount, away: amount, least: amount, sight: amount, hears: amount, calms: amount, freezes: amount, runs: amount, walks: amount, sprints: amount, sprinters: amount, smells: amount, reach: amount, turns: amount, longer: amount, lies: amount });
interface Mind { soul: Soul; think: number; prey: Person | "player" | null; heading: number; pace: number; lunge: number; threat: Spot | null; fear: boolean; bite: boolean; shot: boolean; stuck: number; at: Spot; spared: boolean; quiet: boolean }
const THINK = 0.25, BITES = 0.42, RESTS = 1.6, DASH = 4, FREES = 5, CLOSE = 0.8, FROZEN = 1.05;
export const start: Module["start"] = async (stage, row) => {
  const rules = numbers.parse(row.numbers), minds = new WeakMap<Person, Mind>(), roll = (p: Person, salt: number): number => (p.own * salt) % 1, crowd = stage.crowd();
  await crowd.learn("undead-1");
  let owed = rules.zombies, bites = 0, bitten = 0, stopped = false;
  const free = (x: number, y: number): boolean => stage.free(x, y) && !quietAt(x, y);
  const mindOf = (p: Person): Mind => { let m = minds.get(p); if (!m) { m = { soul: CALM, think: roll(p, 0.77) * THINK, prey: null, heading: p.face, pace: rules.walks * (0.8 + 0.4 * roll(p, 0.618)), lunge: -9, threat: null, fear: false, bite: false, shot: false, stuck: 0, at: { x: p.x, y: p.y }, spared: crowd.spared(p), quiet: quietAt(p.x, p.y) !== null }; minds.set(p, m); } return m; };
  const spotOf = (prey: Person | "player"): Spot | null => (prey === "player" ? stage.player() : prey);
  const hunted = (prey: Person | "player"): boolean => { if (prey === "player") { const me = stage.player(); return !!me && !quietAt(me.x, me.y); } const m = minds.get(prey); return !!m && !m.spared && !m.quiet && (m.soul.state === "calm" || m.soul.state === "flees"); };
  const hunt = (p: Person, m: Mind, prey: Person[], t: number, dt: number): void => {
    if (t - m.lunge < long("lunge")) {
      const had = m.prey && spotOf(m.prey);
      if (had) m.heading = Math.atan2(had.y - p.y, had.x - p.x);
      if (t - m.lunge >= BITES && t - m.lunge - dt < BITES && m.prey && had && hunted(m.prey) && Math.hypot(had.x - p.x, had.y - p.y) < rules.reach * 1.35) { bites += 1; if (m.prey === "player") bitten += 1; else mindOf(m.prey).bite = true; }
      return;
    }
    if ((m.think -= dt) < 0) {
      m.think = THINK * 2;
      let best = rules.smells;
      m.prey = null;
      const me = stage.player();
      if (me && hunted("player")) { best = Math.min(best, Math.hypot(me.x - p.x, me.y - p.y) * 0.9); if (best < rules.smells) m.prey = "player"; }
      for (const o of prey) { const far = Math.hypot(o.x - p.x, o.y - p.y); if (far < best) { best = far; m.prey = o; } }
      m.stuck = Math.hypot(p.x - m.at.x, p.y - m.at.y) < 0.12 ? m.stuck + THINK * 2 : m.stuck > 3 ? m.stuck - THINK : 0;
      m.at = { x: p.x, y: p.y };
    }
    const goal = m.prey && spotOf(m.prey);
    if (goal && Math.hypot(goal.x - p.x, goal.y - p.y) < rules.reach && t - m.lunge > RESTS) { m.lunge = t; m.stuck = 0; }
  };
  const begin = (people: Person[], dt: number): void => {
    const t = uni.uT.value, all = people.map((p) => [p, mindOf(p)] as const), undead = all.filter(([, m]) => m.soul.state === "zombie"), prey = all.filter(([p]) => hunted(p)).map(([p]) => p), running = all.filter(([, m]) => m.soul.state === "flees" && t - m.soul.since > 0.4), me = stage.player();
    if (owed > 0 && me) {
      const fit = prey.filter((p) => Math.abs(Math.hypot(p.x - me.x, p.y - me.y) - rules.away) < 18 && !quietAt(p.x, p.y)).sort((a, b) => Math.abs(Math.hypot(a.x - me.x, a.y - me.y) - rules.away) - Math.abs(Math.hypot(b.x - me.x, b.y - me.y) - rules.away));
      for (const p of fit.slice(0, owed)) { const m = mindOf(p); m.soul = { state: "zombie", since: t - long("rise"), until: Infinity }; m.pace = rules.walks * (0.85 + 0.3 * roll(p, 0.618)); owed -= 1; }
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
        for (const [q] of undead) { const dx = q.x - p.x, dy = q.y - p.y, far = Math.hypot(dx, dy), seen = Math.cos(Math.atan2(dy, dx) - p.face) > -0.2 || state === "flees" || m.spared ? far : far * 2.2; if (seen < best) { best = seen; m.threat = { x: q.x, y: q.y }; } }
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
  return {
    step: () => {},
    stop: () => { if (stopped) return; stopped = true; crowd.rule(null); },
  };
};
