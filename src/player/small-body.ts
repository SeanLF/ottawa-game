import { type Croucher, croucher, type Sheet } from "./croucher.ts";
import type { Jumped, Moved } from "./jumper.ts";

/** What little.mjs wrote: sitting on the ground, and walking by the hand. */
type Table = Omit<Sheet, "acts"> & Record<"sits" | "led", Sheet["acts"]>;
/** And what it wrote for a toddler. */
type Tiny = Omit<Sheet, "acts"> & Record<"walks" | "runs" | "led" | "holds" | "giggles" | "ah" | "choo", Sheet["acts"]>;
/** What a toddler does with its powers: whether it floats and holds a car, and how far into a sneeze it is. */
interface Power {
  floats: boolean;
  holds: boolean;
  ah: number;
  choo: number;
}
const NAME = "me-little-1",
  TINY = "me-tiny-1",
  TAKES = 7,
  /** From here on, in m/s for legs as long as his, it runs. */ RUNS = [3.2, 4.2] as const;
/** Lays what only a child does over what his body does anyway. */
const smallBody = ({ sits, led, ...rest }: Table, cells: Uint16Array) => {
  const down = croucher({ ...rest, acts: sits }, cells),
    hand = croucher({ ...rest, acts: led }, cells);
  let much = 0;
  return (
    dt: number,
    base: Moved,
    tall: number,
    { sat, led: by }: { sat: number; led: { pace: number } | null },
  ): Jumped | null => {
    much += ((by ? 1 : 0) - much) * (1 - Math.exp(-TAKES * dt));
    const with2 =
      much > 0.01
        ? hand.step(dt, base, { much, lies: 0, slides: 0, since: 0, speed: by ? by.pace / tall : 0, back: false })
        : null;
    return sat > 0
      ? down.step(dt, with2 ?? base, { much: sat, lies: 0, slides: 0, since: 0, speed: 0, back: false })
      : with2;
  };
};
/** A toddler waddles instead of walking, whatever his body did before, and its powers come over that. */
const tinyBody = (
  { walks, runs, led, holds, giggles, ah, choo, ...rest }: Tiny,
  cells: Uint16Array,
  sits: SmallBody,
) => {
  const over = (acts: Sheet["acts"], most?: number): Croucher => croucher({ ...rest, acts }, cells, most),
    step = {
      walks: over(walks, 9),
      runs: over(runs, 9),
      led: over(led, 9),
      holds: over(holds, 9),
      giggles: over(giggles),
      ah: over(ah),
      choo: over(choo),
    },
    much = { runs: 0, led: 0, holds: 0, giggles: 0 };
  return (
    dt: number,
    base: Moved,
    tall: number,
    speed: number,
    back: boolean,
    air: boolean,
    p: { sat: number; led: { pace: number } | null; power: Power },
  ): Jumped => {
    const quick = p.led ? p.led.pace / tall : speed / tall,
      soft = 1 - Math.exp(-TAKES * dt),
      to = {
        runs: Math.min(1, Math.max(0, (quick - RUNS[0]) / (RUNS[1] - RUNS[0]))),
        led: p.led ? 1 : 0,
        holds: p.power.holds ? 1 : 0,
        giggles: p.power.floats ? 1 : 0,
      };
    for (const k of ["runs", "led", "holds", "giggles"] as const) much[k] += (to[k] - much[k]) * soft;
    const lay = (one: Croucher, on: Moved, share: number): Moved =>
      share > 0.01 ? one.step(dt, on, { much: share, lies: 0, slides: 0, since: 0, speed: quick, back }) : on;
    let now = lay(step.walks, base, air && !p.power.floats ? 0.35 : 1);
    now = lay(step.runs, now, air ? 0 : much.runs);
    now = lay(step.led, now, much.led);
    now = lay(step.holds, now, much.holds);
    now = lay(step.giggles, now, much.giggles);
    now = lay(step.ah, now, p.power.ah * (1 - p.power.choo));
    now = lay(step.choo, now, p.power.choo);
    return sits(dt, now, tall, { sat: p.sat, led: null }) ?? (now as Jumped);
  };
};
export type SmallBody = ReturnType<typeof smallBody>;
export type TinyBody = ReturnType<typeof tinyBody>;
export const loadSmall = async (
  get: (file: string) => Promise<Response>,
  half: (file: string) => Promise<Uint16Array>,
): Promise<SmallBody> => {
  const [table, cells] = await Promise.all([
    get(`${NAME}.json`).then((r) => r.json() as Promise<Table>),
    half(`${NAME}.bones`),
  ]);
  return smallBody(table, cells);
};
export const loadTiny = async (
  get: (file: string) => Promise<Response>,
  half: (file: string) => Promise<Uint16Array>,
): Promise<TinyBody> => {
  const [table, cells, sits] = await Promise.all([
    get(`${TINY}.json`).then((r) => r.json() as Promise<Tiny>),
    half(`${TINY}.bones`),
    loadSmall(get, half),
  ]);
  return tinyBody(table, cells, sits);
};
