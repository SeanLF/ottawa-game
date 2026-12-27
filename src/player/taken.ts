import { type Harm, models, splinters, struck } from "../harm/harm.ts";
import type { Team } from "../old/teams";
import type { Contact } from "./contact.ts";
import type { Vehicle } from "./move.ts";

export interface Mount {
  ride: Vehicle;
  model: string;
  paint: string;
  joint?: number /** What it had suffered when he took it. */;
  harm?: Harm /** The horse before it. */;
  team?: Team /** On flat tires. */;
  flat?: boolean /** Its load is gone. */;
  bare?: boolean;
}
/** How much his ride has suffered, 0 to 100, and what that looks like. */
export const worn: { now: number; harm: Harm | undefined /** Its tires are flat. */; flat: boolean } = {
  now: 0,
  harm: undefined,
  flat: false,
};
/** Somebody else's ride under him now, and the one within reach, so that it is loaded before he takes it. */
export const taken: { now: Mount | null; near: Mount | null } = { now: null, near: null };
export const nameOf = ({ ride, model }: Mount): string => `${ride} ${model}`;
let wore: Mount | string | null = null;
/** Another ride under him has its own dents; one from the wheel is new. */
export const wears = (ride: Vehicle | null): void => {
  const now = taken.now ?? ride;
  if (now === wore) return;
  wore = now;
  worn.harm = taken.now?.harm;
  worn.flat = taken.now?.flat ?? false;
};
/** He drove his car into something. */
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
