import { croucher, type Sheet } from "./croucher.ts";
import type { Jumped, Moved } from "./jumper.ts";

/** What little.mjs wrote: sitting on the ground, and walking by the hand. */
type Table = Omit<Sheet, "acts"> & Record<"sits" | "led", Sheet["acts"]>;
const NAME = "me-little-1", TAKES = 7;
/** Lays what only a child does over what his body does anyway. */
export const smallBody = ({ sits, led, ...rest }: Table, cells: Uint16Array) => {
  const down = croucher({ ...rest, acts: sits }, cells), hand = croucher({ ...rest, acts: led }, cells);
  let much = 0;
  return (dt: number, base: Moved, tall: number, { sat, led: by }: { sat: number; led: { pace: number } | null }): Jumped | null => {
    much += ((by ? 1 : 0) - much) * (1 - Math.exp(-TAKES * dt));
    const with2 = much > 0.01 ? hand.step(dt, base, { much, lies: 0, slides: 0, since: 0, speed: by ? by.pace / tall : 0, back: false }) : null;
    return sat > 0 ? down.step(dt, with2 ?? base, { much: sat, lies: 0, slides: 0, since: 0, speed: 0, back: false }) : with2;
  };
};
export type SmallBody = ReturnType<typeof smallBody>;
export const loadSmall = async (get: (file: string) => Promise<Response>, half: (file: string) => Promise<Uint16Array>): Promise<SmallBody> => { const [table, cells] = await Promise.all([get(`${NAME}.json`).then((r) => r.json() as Promise<Table>), half(`${NAME}.bones`)]); return smallBody(table, cells); };
