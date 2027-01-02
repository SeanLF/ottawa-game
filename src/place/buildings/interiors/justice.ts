import { among, cityOf } from "../../../base/city-styles/city.ts";
import { heightOf, placed, type Style } from "./blueprint.ts";
import { HALLS } from "./halls.ts";

export const calls: { id: string | null; ready: (id: string) => boolean } = { id: null, ready: () => false };
const HIGH = 4,
  LOOK_AGAIN = 100,
  PATIENCE = 15_000,
  OUT = 5;

export const courtFor = ({ leaves, style }: { leaves: number; style: Style }): string => {
  const [ordinary, worse] = cityOf(style).court,
    wants = leaves >= HIGH ? worse : ordinary,
    there = (id: string): boolean => HALLS.some((h) => h.id === id && among(h.cities, style));
  return there(wants) ? wants : "court";
};
export interface Dock {
  x: number;
  y: number;
  z: number;
  level: number;
  look: number;
}
export const dockOf = (id: string): Dock | null => {
  const h = HALLS.find((one) => one.id === id);
  if (!h?.dock) return null;
  const { page, turn } = placed(h),
    [x, y] = page(h.dock.at);
  return { x, y, z: h.street + heightOf(h, h.dock.level), level: h.dock.level, look: turn(h.dock.turn) };
};
export const stepsOf = (id: string): { x: number; y: number; face: number } | null => {
  const h = HALLS.find((one) => one.id === id);
  if (!h) return null;
  const { page, turn } = placed(h),
    [x, y] = page([0, -OUT]);
  return { x, y, face: turn(-90) };
};
export const sits = (id: string, style: Style): boolean =>
  HALLS.some((h) => h.id === id && !!h.dock && among(h.cities, style));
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
