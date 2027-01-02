import type { Fade } from "./screen-fade.ts";
import rows from "./trip.json" with { type: "json" };

export interface Placement {
  lift?: number;
  face?: number;
  tilt?: number;
  seen?: boolean;
  then?: () => void;
}

interface Ground {
  place: (x: number, y: number, more: Placement) => void;
  settled: (x: number, y: number) => boolean;
  freed: (x: number, y: number, more: Placement) => boolean;
}

const stayedAt = (x: number, y: number, target: { x: number; y: number }): boolean =>
  Math.hypot(x - target.x, y - target.y) < rows.arrival.stays;

export const arrivals = (fade: Pick<Fade, "to">, { place, settled, freed }: Ground) => {
  let cuts = 0,
    landing: { x: number; y: number; more: Placement } | null = null;
  return {
    cut: (x: number, y: number, more: Placement): void => {
      const mine = (cuts += 1);
      fade.to(
        () => {
          if (mine === cuts) place(x, y, { ...more, lift: 0 });
        },
        () => mine !== cuts || (settled(x, y) && !freed(x, y, more)),
      );
    },
    put: (x: number, y: number, more: Placement = {}): void => {
      cuts += 1;
      place(x, y, more);
      landing = { x, y, more };
    },
    clear: (): void => {
      landing = null;
    },
    step: (x: number, y: number, traveling: boolean): void => {
      if (!landing || traveling) {
        landing = null;
        return;
      }
      const { x: toX, y: toY, more } = landing,
        stayed = stayedAt(x, y, landing);
      if (stayed && !settled(toX, toY)) return;
      landing = null;
      if (stayed && !more.lift) freed(toX, toY, more);
      more.then?.();
    },
  };
};
