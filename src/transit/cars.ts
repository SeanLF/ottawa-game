import kinds from "./kinds.json" with { type: "json" };
import rules from "./rules.json" with { type: "json" };
import { type Path, rail, type Spot, spot, TUNNEL } from "./timetable.ts";

const train = kinds.train as unknown as {
  cars: number;
  each: number;
  long: number;
  wide: number;
  parts: [id: string, head: number, tail: number][];
};
const { cars, each } = train;
export const { long, wide, parts } = train;
const { deep } = rules.train;
export interface Place {
  id: string;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  rise: number;
  hidden: boolean /** It is in a tunnel, near its mouth or deep inside. */;
  under: boolean;
}
const a: Spot = { x: 0, y: 0, dx: 0, dy: 0, kind: 0 },
  b = { ...a },
  deeper = { ...a };
export const places = (path: Path, s: number, out: Place[] = []): Place[] => {
  for (let c = 0, k = 0; c < cars; c += 1)
    for (const [id, head, tail] of parts) {
      const tip = s + long / 2 - c * each,
        nose = tip - head;
      spot(path, nose, a);
      spot(path, tip - tail, b);
      const z = rail(path, nose),
        l = Math.hypot(a.x - b.x, a.y - b.y) || 1,
        hidden =
          a.kind === TUNNEL &&
          spot(path, nose - deep, deeper).kind === TUNNEL &&
          spot(path, nose + deep, deeper).kind === TUNNEL;
      const one = (out[k] ??= { id, x: 0, y: 0, z: 0, dx: 0, dy: 0, rise: 0, hidden, under: false });
      one.id = id;
      one.x = a.x;
      one.y = a.y;
      one.z = z;
      one.dx = (a.x - b.x) / l;
      one.dy = (a.y - b.y) / l;
      one.rise = (z - rail(path, tip - tail)) / l;
      one.hidden = hidden;
      one.under = a.kind === TUNNEL;
      k += 1;
    }
  return out;
};
