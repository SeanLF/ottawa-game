import { me, uni } from "../../base/core/runtime-globals.ts";
import type { carriedGoodsAndDogs } from "./carried-goods-and-dogs.ts";
import { ALONG } from "./crowd-limits.ts";
import type { CrowdState } from "./crowd-state.ts";
import { halts } from "./gait.ts";
import { gaze, sight } from "./gaze.ts";
import { SLOWED } from "./habits.ts";
import type { Company } from "./instanced-people.ts";
import type { ordersToPeople } from "./orders-to-people.ts";
import type { Order, Part, Person } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import { isLow } from "./unhoused.ts";
import type { walkingAnimations } from "./walking-animations.ts";

const SHARED = [1, 2, 3, 5, 6, 7] as const;

type Walking = ReturnType<typeof walkingAnimations>;

interface Needs {
  draw: Company;
  goods: Pick<ReturnType<typeof carriedGoodsAndDogs>, "carry" | "hangs" | "hears" | "heel">;
  loose: ReturnType<typeof ordersToPeople>["loose"];
  walking: Pick<Walking, "legs" | "rides">;
}

export const personDrawing = (state: CrowdState, needs: Needs) => {
  const { draw, goods, loose, walking } = needs;
  const { all } = draw;
  const { carry, hangs, hears, heel } = goods;
  const { legs, rides } = walking;
  const trod = [0, 1, 0, 0, 0, 1, 0, 0] as Person["act"];
  const feelsPace = ({ p, order, tied, wasX, wasY, dt }: Turn, g: Part["gait"]): number => {
    const far = dt > 0 ? Math.hypot(p.x - wasX, p.y - wasY) / dt : 0;
    g.vx = dt > 0 ? (p.x - wasX) / dt : 0;
    g.vy = dt > 0 ? (p.y - wasY) / dt : 0;
    if (order?.ill !== undefined || order?.backs || tied) g.v += (far - g.v) * Math.min(1, dt * 9);
    return far;
  };
  const animates = (turn: Turn): void => {
    const { p, part, order, lead, holds } = turn;
    if (!part) return;
    const g = part.gait;
    if (!lead && (holds || (!order && !p.pace))) halts(g);
    const far = feelsPace(turn, g);
    if (order?.mount) rides(p, part, far < g.v ? far : g.v);
    else if (order?.since === undefined) legs(p, part, g.v);
  };
  const noticed = (p: Person, part: Part): ReturnType<typeof sight> | null => {
    if (part.seen) return sight(p, part.seen);
    return p.shy ? sight(p, p.shy) : null;
  };
  const glances = (p: Person, part: Part): number =>
    part.shown === "phone" || part.shown === "sleeps"
      ? 0
      : gaze(
          uni.uT.value,
          p.own,
          me.lift < 3 ? sight(p, me) : null,
          part.mate ? sight(p, part.mate) : null,
          noticed(p, part),
        );
  const looksAround = (p: Person, part: Part, dt: number): void => {
    part.look += (glances(p, part) - part.look) * Math.min(1, dt * 5);
  };
  const showsGoods = (part: Part, order: Order | null): boolean =>
    !order || part.shown === "pram" || isLow(part.shown) || Boolean(SLOWED[part.shown]) || order.act === "films";
  const letsDogGo = (part: Part, order: Order | null): unknown =>
    (order && (order.ill !== undefined || !order.pace)) || (part.dog && state.rule?.pet?.(part.dog));
  const carries = ({ p, part, order, wasX, wasY, dt }: Turn): void => {
    if (!part) return;
    part.rolled += Math.hypot(p.x - wasX, p.y - wasY);
    looksAround(p, part, dt);
    if (part.stood) carry(part.stood.at, { ...part, shown: part.stood.what });
    if (showsGoods(part, order)) carry(p, part);
    if (letsDogGo(part, order)) loose(part, p);
    else heel(p, part, dt);
  };
  const drawsMount = (p: Person, part: Part, kind: number, face: number): void => {
    const { acts } = all[kind];
    if (!part.hoofs) return;
    const { now, was } = part.hoofs;
    trod[0] = acts[now][0];
    trod[4] = acts[was][0];
    for (const k of SHARED) trod[k] = p.act[k] ?? (k === 5 ? 1 : 0);
    draw.put(kind, p.x, p.y, p.z, face, p.size, trod);
  };
  const addsGear = (p: Person, part: Part, order: Order | null, face: number): void => {
    if (part.does.pack) hangs(p, order?.high ?? 0, face);
    if (part.does.ears && !order?.ill) hears(p, order?.high ?? 0, face, order && !order.from ? 0 : part.look);
    if (order?.mount) drawsMount(p, part, order.mount.kind, face);
  };
  const draws = ({ p, part, order }: Turn): void => {
    const face = order?.mount ? p.face - ALONG : p.face;
    p.drawn = draw.put(
      p.kind,
      p.x,
      p.y,
      p.z + (order?.high ?? 0),
      face,
      p.size,
      p.act,
      p.own,
      order && !order.from ? 0 : part?.look,
      order?.ill,
      part?.does.as === "old",
    );
    if (part) addsGear(p, part, order, face);
  };
  return { animates, carries, draws };
};
