import { crouched } from "../../player/crouch.ts";
import type { Spot } from "..";
import { long } from "./infection-state.ts";
import type { RoundState } from "./round-state.ts";
import { seems } from "./shot-bystanders.ts";
import { tempts } from "./zombie-ai.ts";
import { type Being, isDog, type Mind, THINK } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const BITES = 0.42,
  ROUNDS = 1.25,
  RESTS = 1.6;

interface Needs {
  setting: Setting;
  minds: Minds;
  wound: (b: Being) => void;
}

const lands = ({ setting: { rules }, minds }: Needs, b: Being, m: Mind, had: Spot | null): had is Spot =>
  !!m.prey && !!had && minds.hunted(m.prey) && Math.hypot(had.x - b.x, had.y - b.y) < rules.reach * m.kind.reach * 1.35;

const biting = (state: RoundState, needs: Needs) => {
  const {
    setting: { rules },
    minds,
    wound,
  } = needs;
  const infects = (prey: Being): void => {
    if (state.occupied >= rules.cap) return;
    const other = minds.mindOf(prey);
    if (!other.bite) state.occupied += 1;
    other.bite = true;
  };
  return (b: Being, m: Mind, t: number, dt: number): void => {
    const had = m.prey && minds.spotOf(m.prey);
    if (had) m.heading = Math.atan2(had.y - b.y, had.x - b.x);
    if (t - m.lunge >= BITES && t - m.lunge - dt < BITES && lands(needs, b, m, had) && m.prey) {
      if (m.prey === "player") wound(b);
      else infects(m.prey);
    }
  };
};

const choosing = ({ setting: { stage, rules }, minds }: Needs) => {
  const playerFirst = (b: Being, m: Mind): number => {
    const you = stage.player();
    if (!you || !minds.hunted("player")) return rules.smells;
    const far = tempts(Math.hypot(you.x - b.x, you.y - b.y) / crouched().seen, m.his);
    if (far >= rules.smells) return rules.smells;
    m.prey = "player";
    return far;
  };
  const nearest = (b: Being, m: Mind, prey: Being[], within: number): void => {
    let best = within;
    for (const o of prey) {
      const lies = minds.mindOf(o).soul.state === "hurt",
        far = seems(Math.hypot(o.x - b.x, o.y - b.y), { dog: isDog(o), lies });
      if (far < best) {
        best = far;
        m.prey = o;
      }
    }
  };
  return (b: Being, m: Mind, prey: Being[]): void => {
    m.think = THINK * 2;
    m.prey = null;
    const best = playerFirst(b, m);
    if (m.prey !== "player" || !m.his) nearest(b, m, prey, best);
    m.stuck = Math.hypot(b.x - m.at.x, b.y - m.at.y) < 0.12 ? m.stuck + THINK * 2 : m.stuck > 3 ? m.stuck - THINK : 0;
    if (m.stuck === 3) m.stuck += ROUNDS;
    m.at = { x: b.x, y: b.y };
  };
};

export const zombieHunt = (state: RoundState, needs: Needs) => {
  const bites = biting(state, needs),
    chooses = choosing(needs),
    {
      setting: { rules },
      minds,
    } = needs;
  const lunges = (b: Being, m: Mind, t: number): void => {
    const goal = m.prey && minds.spotOf(m.prey);
    if (goal && Math.hypot(goal.x - b.x, goal.y - b.y) < rules.reach * m.kind.reach && t - m.lunge > RESTS) {
      m.lunge = t;
      m.stuck = 0;
    }
  };
  return (b: Being, m: Mind, prey: Being[], t: number, dt: number): void => {
    if (t - m.hurt < long(isDog(b) ? "jolt" : m.jerk) || t - m.sank < long("kneels")) return;
    if (t - m.lunge < long(isDog(b) ? "lunge" : "grabs")) {
      bites(b, m, t, dt);
      return;
    }
    if ((m.think -= dt) < 0) chooses(b, m, prey);
    lunges(b, m, t);
  };
};
