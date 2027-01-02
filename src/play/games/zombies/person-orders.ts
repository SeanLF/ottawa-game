import { uni } from "../../../base/core/runtime-globals.ts";
import type { Order, Person } from "../../../life/people/person.ts";
import { nearing, SHUT } from "../doorway-shelter.ts";
import { long, pallor, posed } from "./infection-state.ts";
import { isOfficer } from "./police-targets.ts";
import type { RoundState } from "./round-state.ts";
import { refuge } from "./zombie-ai.ts";
import type { Chased } from "./zombie-chase.ts";
import { type Being, type Mind, roll } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const STILL = 0.02,
  FROZEN = 1.05,
  HIDES = 0.6,
  THERE = 0.9,
  GIVES_UP = 10,
  DOORSTEP = 1.5;

interface Needs {
  setting: Setting;
  minds: Minds;
  chase: (b: Being, m: Mind) => Chased;
}

const stands = ({ setting: { crowd, rules } }: Needs, p: Person, m: Mind, t: number): Order | null => {
  const part = crowd.parts.get(p);
  if (!isOfficer(part?.habit) || !m.threat) return null;
  const to: [number, number] = [m.threat.x - p.x, m.threat.y - p.y],
    hit = t - m.hitting < rules.officerEvery;
  return { act: hit ? "fist" : "stand", ...(hit && { since: m.hitting }), pace: STILL, to, keep: true };
};

const hides = (
  state: RoundState,
  { setting: { stage, rules }, minds }: Needs,
  p: Person,
  m: Mind,
  led: Person,
): Order | null => {
  const pace = rules.runs * (0.85 + 0.3 * roll(p, 0.618));
  const him = !m.door && led === p && m.threat && !state.over ? stage.player() : null,
    near = him !== null && Math.hypot(him.x - p.x, him.y - p.y) < rules.covers * (m.saved ? 2 : 1);
  const cover =
    him && near && m.threat && (m.saved || roll(p, 0.6131) < HIDES) ? refuge(p, m.threat, him, roll(p, 0.2718)) : null;
  if (cover && m.threat && minds.free(cover.x, cover.y))
    return Math.hypot(cover.x - p.x, cover.y - p.y) < THERE
      ? { act: "stand", pace: STILL, to: [m.threat.x - p.x, m.threat.y - p.y] }
      : { act: "jog", pace, to: [cover.x - p.x, cover.y - p.y] };
  return null;
};

const flees = (state: RoundState, needs: Needs, p: Person, m: Mind, led: Person): Order => {
  const t = uni.uT.value,
    { rules } = needs.setting,
    pace = rules.runs * (0.85 + 0.3 * roll(p, 0.618)),
    from = m.threat ?? undefined,
    { door } = m;
  const covered = hides(state, needs, p, m, led);
  if (covered) return covered;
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
};

const sick = ({ setting: { rules }, chase }: Needs, p: Person, m: Mind, t: number): Order => {
  const ill = pallor(m.soul, t),
    held = posed(m.soul, t, m.fall),
    keep = m.soul.state !== "down" && m.soul.state !== "hurt",
    ahead: [number, number] = [Math.cos(m.heading), Math.sin(m.heading)];
  if (held) return { ...held, ill, keep, lies: !keep, gone: m.soul.state === "down" && t - m.soul.since > rules.lies };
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

const ordered = (state: RoundState, needs: Needs, p: Person, led: Person): Order | null => {
  const { rules } = needs.setting,
    m = needs.minds.known(led),
    t = uni.uT.value;
  if (!m) return null;
  if (m.soul.state === "calm") return stands(needs, p, m, t);
  if (m.left) return { act: m.walk, ill: 1, gone: true };
  if (m.soul.upright) return { act: "stand", ill: 0 };
  if (m.soul.state === "flees" && !m.healed && t - m.soul.since < FROZEN && roll(p, 0.3247) < rules.freezes)
    return { act: "startle", since: m.soul.since };
  if (m.soul.state === "flees") return flees(state, needs, p, m, led);
  return sick(needs, p, m, t);
};

export const personOrders = (state: RoundState, needs: Needs) => {
  const {
    setting: { crowd },
    minds,
  } = needs;
  return (p: Person): Order | null => {
    const lead = crowd.parts.get(p)?.lead,
      led = lead && crowd.child(p) && minds.isWell(p) && minds.isWell(lead) ? lead : p,
      own = minds.known(p),
      t = uni.uT.value;
    if (own && minds.isWell(p) && t - own.duck < long("duck")) return { act: "duck", since: own.duck };
    return ordered(state, needs, p, led);
  };
};
