import { cityOf, among } from "../cities/city.ts";
import { heightOf, placed, type Style } from "./blueprint.ts";
import { HALLS } from "./halls.ts";

/** The hall that somebody asked for before he is near it. `ready` is answered by the list of houses. */
export const calls: { id: string | null; ready: (id: string) => boolean } = { id: null, ready: () => false };
const HIGH = 4,
  LOOK_AGAIN = 100,
  PATIENCE = 15_000,
  /** Metres before the front door. */ OUT = 5;

/** Which court hears him: the Court House on Elgin Street, or the Supreme Court for what is worse; in the 1890s the court of Carleton County. */
export const courtFor = ({ leaves, style }: { leaves: number; style: Style }): string => {
  const [ordinary, worse] = cityOf(style).court,
    wants = leaves >= HIGH ? worse : ordinary,
    there = (id: string): boolean => HALLS.some((h) => h.id === id && among(h.cities, style));
  return there(wants) ? wants : "court";
};
export interface Dock {
  x: number;
  y: number /** The height of its floor. */;
  z: number;
  level: number;
  look: number;
}
/** Where he stands before the judge of a court, or nothing when that hall has no such place. */
export const dockOf = (id: string): Dock | null => {
  const h = HALLS.find((one) => one.id === id);
  if (!h?.dock) return null;
  const { page, turn } = placed(h),
    [x, y] = page(h.dock.at);
  return { x, y, z: h.street + heightOf(h, h.dock.level), level: h.dock.level, look: turn(h.dock.turn) };
};
/** On the sidewalk before its door, with his back to it. */
export const stepsOf = (id: string): { x: number; y: number; face: number } | null => {
  const h = HALLS.find((one) => one.id === id);
  if (!h) return null;
  const { page, turn } = placed(h),
    [x, y] = page([0, -OUT]);
  return { x, y, face: turn(-90) };
};
/** Whether that court sits in this city. */
export const sits = (id: string, style: Style): boolean =>
  HALLS.some((h) => h.id === id && !!h.dock && among(h.cities, style));
/** Has a hall built, however far away he is, and tells when it can be shown. It stays until another one is asked for. It gives up after a while, so that nobody waits for ever. */
export const ready = (id: string): Promise<void> => {
  calls.id = id;
  const from = performance.now();
  return new Promise((done, fail) => {
    const again = (): void => {
      if (calls.ready(id)) done();
      else if (performance.now() - from > PATIENCE) fail(new Error(`no hall ${id}`));
      else setTimeout(again, LOOK_AGAIN);
    };
    again();
  });
};
