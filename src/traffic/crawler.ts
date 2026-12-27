/** How far the running gear of a snow machine has come: metres of belt on the left and on the right, the brush in radians, the blade from 0 (on the ground) to 1 (up), the chute from 0 (throws to the right) to 1 (to the left), and how much snow flies. */
export interface Gear {
  left: number;
  right: number;
  brush: number;
  lift: number;
  chute: number;
  flow: number;
}
export const still = (): Gear => ({ left: 0, right: 0, brush: 0, lift: 1, chute: 0, flow: 0 });
export const LIFTS = 0.9;
const SPIN = 5,
  TURNS = 1.6;
const toward = (now: number, goal: number, most: number): number => now + Math.max(-most, Math.min(most, goal - now));
/** One step of a machine that goes `ahead` metres and turns by `turn` (to the left is positive). Each side runs as far as the ground passes under it, so in a curve the outer side runs further. The brush and the blade follow the work. */
export const geared = (
  g: Gear,
  {
    ahead,
    turn,
    gauge,
    works,
    dt,
    aim = 0,
    clear = true,
  }: { ahead: number; turn: number; gauge: number; works: boolean; dt: number; aim?: number; clear?: boolean },
): Gear => ({
  left: g.left + ahead - (turn * gauge) / 2,
  right: g.right + ahead + (turn * gauge) / 2,
  brush: (g.brush + (works ? SPIN * dt : 0)) % (Math.PI * 2),
  lift: toward(g.lift, works ? 0 : 1, dt / LIFTS),
  chute: toward(g.chute, aim, dt / TURNS),
  flow: toward(g.flow, works && clear && Math.abs(g.chute - aim) < 0.2 ? 1 : 0, dt * 2),
});
/** What lies on the right and on the left of a blower where its snow would land. */
export interface Landing {
  shut: boolean;
  people: boolean;
  road: boolean;
}
/** The side to throw to, 0 right or 1 left: never against a wall or at somebody, then towards the road, else where it already points. `clear` is false when both sides are taken: it waits. */
export const throwTo = (sides: [Landing, Landing], now: number): { aim: number; clear: boolean } => {
  const worth = sides.map((s, k) => (s.shut ? -4 : 0) + (s.people ? -2 : 0) + (s.road ? 1 : 0) + (k === now ? 0.5 : 0)),
    aim = worth[1] > worth[0] ? 1 : 0;
  return { aim, clear: !sides[aim].people && !sides[aim].shut };
};
/** Brake lamp, blade and chute in one number, as the shader of src/traffic/wheels.ts reads them. */
export const lever = (brakes: boolean, lift: number, chute = 0): number =>
  (brakes ? 1 : 0) + Math.round(lift * 100) * 10 + Math.round(chute * 100) * 2000;
/** The trembling of an engine: three small angles, more under load than at rest. */
export const tremble = (t: number, load: number): [number, number, number] => {
  const k = 0.0016 + 0.0022 * load;
  return [Math.sin(t * 61) * k, Math.sin(t * 47 + 1) * k * 0.6, Math.sin(t * 73 + 2) * k * 1.3];
};
/** Seconds until something thrown up so fast from so high comes down. */
export const flight = (high: number, up: number, fall = 9.8): number =>
  (up + Math.sqrt(Math.max(0, up * up + 2 * fall * high))) / fall;
