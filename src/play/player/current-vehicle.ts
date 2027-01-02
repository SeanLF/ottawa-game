import { type Harm, models, splinters, struck } from "../../life/damage/dents-and-panes.ts";
import type { Team } from "../../place/buildings/old-town/horse-teams.ts";
import type { Contact } from "./contact.ts";
import type { Vehicle } from "./move.ts";

export interface Mount {
  ride: Vehicle;
  model: string;
  paint: string;
  joint?: number;
  harm?: Harm;
  team?: Team;
  flat?: boolean;
  bare?: boolean;
}
export const worn: { now: number; harm: Harm | undefined; flat: boolean } = {
  now: 0,
  harm: undefined,
  flat: false,
};
export const taken: { now: Mount | null; near: Mount | null } = { now: null, near: null };
export const nameOf = ({ ride, model }: Mount): string => `${ride} ${model}`;
let wore: Mount | string | null = null;
export const wears = (ride: Vehicle | null): void => {
  const now = taken.now ?? ride;
  if (now === wore) return;
  wore = now;
  worn.harm = taken.now?.harm;
  worn.flat = taken.now?.flat ?? false;
};
export const batter = (model: string, face: number, { cause, into, side }: Contact): void => {
  const own = models.get(model),
    had = worn.harm;
  if (!own) return;
  worn.harm = struck(had, own.shell, own.panes, {
    from: side - face,
    into,
    thin: cause === "post" || cause === "tree",
  });
  splinters(had, worn.harm, null);
};
