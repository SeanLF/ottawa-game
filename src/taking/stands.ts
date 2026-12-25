import { chosen } from "../people/chosen.ts";
import street from "../traffic.json" with { type: "json" };
import { rides, type Spot } from "./taking.ts";

/** A bike stand of the city: a ring, a hoop, a comb. */
export interface Stand extends Spot { kind: string; face: number; seed: number }
export interface Waiting extends Spot { key: string; face: number; model: string; paint: string }

const { at, share, room, most, shared } = rides.stands, KEEPS = 1.3;
const part = (seed: number, salt: number): number => (((seed + 1) * salt) % 1 + 1) % 1;
/** The kinds of stand a bike can lean on. */
export const KINDS: readonly string[] = Object.keys(at);
/** The bikes that stand there: always the same ones at the same stand, the nearest first. In Solarpunk they are everybody's and look alike. */
export const waiting = (stands: readonly Stand[], me: Spot, dream: boolean): Waiting[] => stands.filter((s) => (s.kind === "rack_way" || s.kind === "cargo") === dream)
  .map((s) => ({ s, far: Math.hypot(s.x - me.x, s.y - me.y) }))
  .filter(({ s, far }) => far < room * KEEPS && s.kind in at && (s.kind === "cargo" || part(s.seed, 0.61803) < share))
  .sort((a, b) => a.far - b.far).slice(0, most)
  .map(({ s }) => {
    const { turn, out, side } = at[s.kind], sign = part(s.seed, 0.7549) < 0.5 ? 1 : -1, c = Math.cos(s.face), n = Math.sin(s.face);
    return { key: `${s.x} ${s.y}`, x: s.x + c * out - n * side * sign, y: s.y + n * out + c * side * sign, face: s.face + turn + (part(s.seed, 0.5698) < 0.5 ? Math.PI : 0), ...(s.kind === "cargo" ? { model: "bike-cargo", paint: shared.paint } : dream ? shared : { model: chosen(street.bikes.kinds, part(s.seed, 0.3247)), paint: chosen(street.bikes.paints, part(s.seed, 0.4142)) }) };
  });
/** What to put there and what to take away when he has moved on. */
export const changes = (now: ReadonlyMap<string, unknown>, want: readonly Waiting[], gone: ReadonlySet<string>): { put: Waiting[]; away: string[] } => {
  const keys = new Set(want.map((w) => w.key));
  return { put: want.filter((w) => !now.has(w.key) && !gone.has(w.key)), away: [...now.keys()].filter((k) => !keys.has(k)) };
};
