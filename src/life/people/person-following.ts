import { uni, wrap } from "../../base/core/runtime-globals.ts";
import type { keepingDistance } from "./keeping-distance.ts";
import type { Part, Person, World } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { backwards, facesHim, retreats } from "./reporter-animations.ts";
import { isHeld } from "./unhoused.ts";
import { may } from "./walkability.ts";
import { beside, keeps, keepUp, slides, tucks } from "./walking-together.ts";

interface Needs {
  follows: ReturnType<typeof keepingDistance>["follows"];
  planted: (x: number, y: number) => boolean;
  settle: (p: { x: number; y: number; z: number; face: number }, dt: number) => void;
  world: World;
}

export const personFollowing = (needs: Needs) => {
  const { follows, planted, settle, world } = needs;
  const reports = (p: Person, part: Part, lead: Person, dt: number): void => {
    const s = (part.asks ??= { ahead: true, goes: wrap(p.face + Math.PI) }),
      { face } = p;
    p.face = s.goes;
    follows(p, part, lead, dt);
    s.goes = p.face;
    const way = part.keeps?.course ?? lead.face;
    p.face = facesHim(
      s,
      face,
      (p.x - lead.x) * Math.cos(way) + (p.y - lead.y) * Math.sin(way),
      Math.atan2(lead.y - p.y, lead.x - p.x),
      dt,
    );
    const shown = retreats(s, p.face) ? part.does.act : "umbrella";
    if (shown !== part.shown) {
      part.shown = shown;
      part.plays = "";
    }
  };
  const trails = (p: Person, part: Part, lead: Person, dt: number): void => {
    if (backwards(part.does.act)) reports(p, part, lead, dt);
    else follows(p, part, lead, dt);
  };
  const keepsBeside = (p: Person, part: Part, lead: Person, dt: number): void => {
    const k = (part.keeps ??= keeps()),
      [a, b] = beside(lead, part.does.side, part.does.back);
    tucks(
      k,
      !world.solid(a, b) && !planted(a, b) && !world.track?.(a, b, 0.25) && may(world, a, b, p.z, p),
      uni.uT.value,
      dt,
    );
    const [side, back] = isHeld(part.does.act)
        ? [part.does.side, part.does.back]
        : slides(k, part.does.side, part.does.back, dt),
      { x, y, face } = keepUp(p, lead, side, back, dt, () => true);
    p.x = x;
    p.y = y;
    p.face = face;
    settle(p, dt);
  };
  const keepsCompany = ({ p, part, lead, tied, dt }: Turn): boolean => {
    if (!part || !lead) return false;
    if (tied) keepsBeside(p, part, lead, dt);
    else trails(p, part, lead, dt);
    return true;
  };
  return { keepsCompany };
};
