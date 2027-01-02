import { doorNear } from "../doorway-shelter.ts";
import type { Turn } from "./crowd-census.ts";
import type { RoundState } from "./round-state.ts";
import { notices } from "./zombie-ai.ts";
import { type Being, isDog, type Mind, roll, THINK } from "./zombie-mind.ts";
import type { Setting } from "./zombie-row.ts";

const EYES = 0.7,
  FOLLOWS = 0.9;

const sees = ({ rules }: Setting, { ill }: Turn, b: Being, m: Mind): void => {
  const flees = m.soul.state === "flees";
  let best = flees ? rules.sight * 1.6 : rules.sight * (EYES + (1 - EYES) * roll(b, 0.7548));
  for (const [q] of ill) {
    const dx = q.x - b.x,
      dy = q.y - b.y,
      far = Math.hypot(dx, dy),
      seen = notices(far, Math.atan2(dy, dx) - b.face, flees || m.safe);
    if (seen < best) {
      best = seen;
      m.threat = { x: q.x, y: q.y };
    }
  }
};

const hears = (state: RoundState, t: number, b: Being, m: Mind): void => {
  const { loud } = state;
  if (
    !m.threat &&
    loud &&
    t - loud.t < 0.7 &&
    Math.hypot(loud.x - b.x, loud.y - b.y) < loud.far * (loud.sure ? 1 : 0.5 + 0.5 * roll(b, 0.271))
  )
    m.threat = { x: loud.x, y: loud.y };
};

const follows = ({ rules }: Setting, { running }: Turn, b: Being, m: Mind): void => {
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
};

export const zombieSenses =
  (state: RoundState, { setting }: { setting: Setting }) =>
  (turn: Turn, b: Being, m: Mind): void => {
    const { stage, rules } = setting,
      { t } = turn;
    m.think = THINK;
    m.threat = null;
    sees(setting, turn, b, m);
    hears(state, t, b, m);
    m.fear = m.threat !== null;
    if (m.threat && m.inside === Infinity && !isDog(b))
      m.door =
        t > m.shut && (m.saved || roll(b, 0.8191) < rules.hides)
          ? doorNear(b.x, b.y, stage.shops(b.x, b.y), rules.shelter, m.threat)
          : null;
    if (!m.fear && m.soul.state === "calm") follows(setting, turn, b, m);
  };
