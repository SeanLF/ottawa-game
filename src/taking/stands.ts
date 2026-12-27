import { chosen } from "../people/chosen.ts";
import street from "../traffic/traffic.json" with { type: "json" };
import { rides, type Spot } from "./taking.ts";

/** A bike stand of the city: a ring, a hoop, a comb. */
export interface Stand extends Spot {
  kind: string;
  face: number;
  seed: number;
}
export interface Waiting extends Spot {
  key: string;
  face: number;
  model: string;
  paint: string;
}

const { share, room, most, shared, motors } = rides.stands,
  KEEPS = 1.3,
  LONG = 0.85,
  CLOSE = 0.2;
const part = (seed: number, salt: number): number => ((((seed + 1) * salt) % 1) + 1) % 1;
/** How a bike stands at each kind: turned, beside it, and with its front wheel in it when it has a nose. */
const at: Record<string, { turn: number; out: number; side: number; nose?: number }> = rides.stands.at;
/** Some stands without a bike have a motorcycle beside them, on its own stand. */
const motored = (s: Stand, dream: boolean): boolean => {
  const k = part(s.seed, 0.61803);
  return !dream && s.kind in motors.at && k >= share && k < share + motors.share;
};
/** The kinds of stand a bike can lean on. */
export const KINDS: readonly string[] = Object.keys(at);
/** The bikes that stand there: always the same ones at the same stand, the nearest first. In Solarpunk they are everybody's and look alike. */
export const waiting = (stands: readonly Stand[], me: Spot, dream: boolean): Waiting[] =>
  stands
    .filter((s) => (s.kind === "rack_way" || s.kind === "cargo") === dream)
    .map((s) => ({ s, far: Math.hypot(s.x - me.x, s.y - me.y) }))
    .filter(
      ({ s, far }) =>
        far < room * KEEPS &&
        s.kind in at &&
        (s.kind === "cargo" || part(s.seed, 0.61803) < share || motored(s, dream)),
    )
    .sort((a, b) => a.far - b.far)
    .slice(0, most)
    .map(({ s }) => {
      const motor = motored(s, dream),
        { turn, out, side, nose = 0 } = (motor ? motors.at : at)[s.kind],
        sign = part(s.seed, 0.7549) < 0.5 ? 1 : -1,
        c = Math.cos(s.face),
        n = Math.sin(s.face),
        face = s.face + turn + (part(s.seed, 0.5698) < 0.5 ? Math.PI : 0);
      return {
        key: `${s.x} ${s.y}`,
        x: s.x + c * out - n * side * sign - Math.cos(face) * nose,
        y: s.y + n * out + c * side * sign - Math.sin(face) * nose,
        face,
        ...(motor
          ? { model: motors.model, paint: chosen(motors.paints, part(s.seed, 0.4142)) }
          : s.kind === "cargo"
            ? { model: "bike-cargo", paint: shared.paint }
            : dream
              ? shared
              : {
                  model: chosen(street.bikes.kinds, part(s.seed, 0.3247)),
                  paint: chosen(street.bikes.paints, part(s.seed, 0.4142)),
                }),
      };
    });
/** Whether a bike has room from its back wheel to its front wheel: no house and no fence. The stand it leans on is no hindrance. */
export const fits = (
  { x, y, face, model }: Spot & { face: number; model?: string },
  free: (x: number, y: number) => boolean,
  posts: (x: number, y: number, room: number) => readonly { fence?: boolean }[],
): boolean =>
  [-1, -0.5, 0, 0.5, 1].every((t) => {
    const long = model === motors.model ? motors.long : LONG,
      a = x + Math.cos(face) * long * t,
      b = y + Math.sin(face) * long * t;
    return free(a, b) && !posts(a, b, CLOSE).some((p) => p.fence);
  });
/** What to put there and what to take away when he has moved on. */
export const changes = (
  now: ReadonlyMap<string, unknown>,
  want: readonly Waiting[],
  gone: ReadonlySet<string>,
): { put: Waiting[]; away: string[] } => {
  const keys = new Set(want.map((w) => w.key));
  return {
    put: want.filter((w) => !now.has(w.key) && !gone.has(w.key)),
    away: [...now.keys()].filter((k) => !keys.has(k)),
  };
};
