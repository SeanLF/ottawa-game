import { z } from "zod";
import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Mount } from "../player/current-vehicle.ts";
import type { Vehicle } from "../player/move.ts";
import { nothingStolen, refusal } from "./protected-places.ts";
import raw from "./rides.json" with { type: "json" };
import type { Prize } from "./theft-types.ts";

const at = z.record(
  z.string(),
  z.strictObject({ turn: z.number(), out: z.number(), side: z.number(), nose: z.number().optional() }),
);
export const rides = z
  .strictObject({
    reach: z.number().positive(),
    kerb: z.number().positive(),
    leaps: z.number().positive(),
    aside: z.number().positive(),
    stands: z.strictObject({
      share: z.number().min(0).max(1),
      room: z.number().positive(),
      most: z.number().int(),
      shared: z.strictObject({ model: z.string(), paint: z.string() }),
      motors: z.strictObject({
        model: z.string(),
        share: z.number().min(0).max(1),
        long: z.number().positive(),
        paints: z.record(z.string(), z.number().positive()),
        at,
      }),
      at,
    }),
    takes: z.record(
      z.string(),
      z.strictObject({
        ride: z.string(),
        says: z.string().min(1),
        deed: z.enum(["ambulance", "firetruck"]).optional(),
        seat: z.strictObject({ x: z.number(), z: z.number(), floor: z.number() }).optional(),
      }),
    ),
  })
  .parse(raw);
export interface Spot {
  x: number;
  y: number;
  reach?: number;
}

const HOLDS = 1.3,
  CLOSE = 1.3,
  BEHIND = -0.2,
  TURNED = 0.9,
  FACES = 0.6;
const faces = ({ x, y, look }: Spot & { look: number }, o: Spot): number => {
  const far = Math.hypot(o.x - x, o.y - y);
  return far < 0.01 ? 1 : ((o.x - x) * Math.cos(look) + (o.y - y) * Math.sin(look)) / far;
};
export const meant = <T extends Spot>(
  { x, y, look }: Spot & { look: number },
  all: Iterable<T>,
  reach: number,
  had: T | null,
): T | null => {
  let best: T | null = null,
    least = Infinity;
  for (const o of all) {
    const far = Math.hypot(o.x - x, o.y - y),
      front = faces({ x, y, look }, o),
      holds = o === had ? HOLDS : 1;
    if (far > (o.reach ?? reach) * holds || (far > reach * holds && front < FACES) || (front < BEHIND && far > CLOSE))
      continue;
    const worth = far - TURNED * front - (o === had ? 0.4 : 0);
    if (worth < least) {
      least = worth;
      best = o;
    }
  }
  return best;
};
export const upset = <P extends { lasts: number }>(
  phases: readonly P[],
  since: number,
  t: number,
): (P & { since: number }) | null => {
  let from = since;
  for (const p of phases) {
    if (t < from + p.lasts) return { ...p, since: from };
    from += p.lasts;
  }
  return null;
};
export const landing = (
  { x, y, face }: Spot & { face: number },
  by: Spot,
  far: number,
  free: (x: number, y: number) => boolean,
): Spot => {
  const left = (by.x - x) * -Math.sin(face) + (by.y - y) * Math.cos(face) >= 0 ? 1 : -1,
    spots = [
      [left, 0],
      [-left, 0],
      [left, -1],
      [-left, -1],
      [0, -1.6],
    ].map(([side, back]) => ({
      x: x + far * (-Math.sin(face) * side + Math.cos(face) * back),
      y: y + far * (Math.cos(face) * side + Math.sin(face) * back),
    }));
  return spots.find((s) => free(s.x, s.y)) ?? { x, y };
};
const ROAD = 9;
export const headway = ({ x, y, face }: Spot & { face: number }, free: (x: number, y: number) => boolean): number => {
  const run = (turn: number): number => {
    for (let d = 1; d <= ROAD; d += 0.5) if (!free(x + Math.cos(turn) * d, y + Math.sin(turn) * d)) return d;
    return ROAD;
  };
  let best = face,
    far = run(face);
  for (const turn of [Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const open = run(face + turn);
    if (far < ROAD && open > far) {
      far = open;
      best = face + turn;
    }
  }
  return best;
};
export const beside = (
  { x, y }: Spot,
  dx: number,
  dy: number,
  { front, rear, wide }: { front: number; rear: number; wide: number },
  by: Spot,
): Spot => {
  const along = Math.max(rear, Math.min(front, (by.x - x) * dx + (by.y - y) * dy)),
    off = Math.max(-wide / 2, Math.min(wide / 2, (by.y - y) * dx - (by.x - x) * dy));
  return { x: x + dx * along - dy * off, y: y + dy * along + dx * off };
};

export const minded = (): boolean => {
  const { mounties, crime, game } = world.get();
  return mounties && crime && game === "none";
};

export const refuses = (): boolean => {
  note({ symbol: "", says: refusal(nothingStolen(me) ? "theft" : "outfit", world.get().who.costume) }, 3600);
  return true;
};

export const modelOf = ({ bus, ride, stands, small }: Prize): string =>
  bus ? bus.model : ((ride ?? stands)?.model ?? small?.fleet ?? "horse");

export const mountOf = (p: Prize): Mount => {
  const model = modelOf(p);
  return {
    ride: rides.takes[model].ride as Vehicle,
    model,
    joint: p.stands?.joint,
    paint: p.ride ? `#${p.ride.paint.getHexString()}` : (p.stands?.paint ?? (p.bus ? "#ededec" : "")),
    harm: p.ride?.harm ?? p.stands?.car?.harm,
    team: p.ride?.team,
    bare: p.stands?.bare,
  };
};

export const thing = ({ bus, ride, stands, rider, loose, small }: Prize): object | undefined =>
  bus?.key ?? ride ?? stands ?? small ?? rider ?? loose;

export const empty = ({ ride }: Prize): boolean => ride?.team !== undefined && !ride.team.sits.length;
