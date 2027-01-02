import { happen } from "../../../base/core/game-events.ts";
import { wrap } from "../../../base/core/runtime-globals.ts";
import type { Turn } from "./crowd-census.ts";
import { long, next } from "./infection-state.ts";
import { isOfficer, ready, targetOf } from "./police-targets.ts";
import type { RoundState } from "./round-state.ts";
import type { Strike } from "./zombie-hits.ts";
import { type Being, isDog, type Mind, roll } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const SPRAWLS = 0.72,
  TOPPLES = 0.4,
  KICK_ENDS = 9,
  RUNNERS = 0.2;

interface Needs {
  setting: Setting;
  minds: Minds;
  hit: Strike;
}

export const slides = (minds: Minds, { t, dt }: Turn, b: Being, m: Mind): void => {
  if (m.sank > 0 && t - m.sank >= long("kneels")) {
    const x = b.x + Math.cos(b.face) * SPRAWLS,
      y = b.y + Math.sin(b.face) * SPRAWLS;
    if (minds.free(x, y)) {
      b.x = x;
      b.y = y;
    }
    m.sank = -9;
  }
  if (m.soul.state === "down" && !isDog(b) && t - m.soul.since < TOPPLES)
    b.face += wrap(m.turns - b.face) * Math.min(1, dt * 12);
  if (Math.abs(m.kick.x) + Math.abs(m.kick.y) > 0.05) {
    const x = b.x + m.kick.x * dt,
      y = b.y + m.kick.y * dt,
      k = Math.exp(-KICK_ENDS * dt);
    if (minds.free(x, y)) {
      b.x = x;
      b.y = y;
    }
    m.kick = { x: m.kick.x * k, y: m.kick.y * k };
  }
};

const strikes = ({ setting: { crowd, rules }, hit }: Needs, turn: Turn, b: Being, m: Mind): void => {
  const victim = targetOf(b, turn.undeadNow, (q) => !isDog(q) && crowd.child(q), rules.officerReach);
  if (!victim) return;
  m.hitting = turn.t;
  m.threat = { x: victim.x, y: victim.y };
  const dx = victim.x - b.x,
    dy = victim.y - b.y,
    far = Math.hypot(dx, dy) || 1;
  hit(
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
    { way: { x: dx / far, y: dy / far, z: 0.1 }, high: 1.2, side: "middle", push: rules.officerBlow },
  );
};

const leavesParent = ({ setting: { crowd }, minds }: Needs, b: Being, m: Mind): void => {
  if (isDog(b) || !crowd.child(b) || m.safe) return;
  const part = crowd.parts.get(b),
    lead = part?.lead;
  if (!part || !lead || !(m.bite || minds.known(lead)?.soul.state === "zombie")) return;
  if (!m.bite && minds.isWell(b)) {
    m.threat = lead;
    m.fear = true;
  }
  m.parent = lead;
  part.lead = undefined;
};

const turns = (state: RoundState, { setting: { plain }, minds }: Needs, b: Being, m: Mind): void => {
  m.heading = b.face;
  m.sort = state.wave > 0 && roll(b, 0.9241) < RUNNERS ? "runner" : plain;
  m.walk = minds.walk(m.sort, roll(b, 0.271));
  m.pace = minds.pace(b, m.kind, m.sort);
  m.hits = 0;
};

const heals = (b: Being, m: Mind, child: boolean): void => {
  if (m.soul.state !== "cured") return;
  if (!m.healed) happen("cured", isDog(b) ? "dog" : child ? "child" : "adult");
  m.healed = true;
};

export const crowdChanges = (state: RoundState, needs: Needs) => {
  const {
    setting: { crowd, rules },
    minds,
  } = needs;
  return (turn: Turn, b: Being, m: Mind): void => {
    const child = !isDog(b) && crowd.child(b),
      officer = !isDog(b) && isOfficer(crowd.parts.get(b)?.habit),
      { t, stands } = turn;
    leavesParent(needs, b, m);
    const was = m.soul.state;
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
    if (officer && minds.isWell(b) && ready(m.hitting, t, rules.officerEvery)) strikes(needs, turn, b, m);
    if (was === "turning" && m.soul.state === "zombie") turns(state, needs, b, m);
    heals(b, m, child);
    m.bite = m.shot = false;
  };
};
