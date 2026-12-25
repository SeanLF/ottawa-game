import { hush, note, see } from "../chrome/view";
import { input } from "../controls";
import { me } from "../core";
import type { Inside } from "../inside";
import { past } from "../past";
import { purse } from "../purse";
import { offered } from "../seats/places.ts";
import { world } from "../world";
import { counter } from "./counter.ts";
import { type Place, porch, type Spot } from "./porch.ts";
import { owned, tradeOf } from "./rules.ts";

const LOOKS = 0.25, SHOW = 1600, AGAIN = 1, SAYS = "Shop", WAITS = 20;
interface City {
  mall: () => Inside | null;
  /** The house he is in or next to: the Rideau Centre, or a shop on the street. */
  room: () => Inside | null;
  eye: () => number | null;
  free: (x: number, y: number) => boolean;
  /** Puts a car there that is his own; false where the streets are not there yet. */
  brings: (what: Place & { model: string; paint: string }) => boolean;
}
/** Offers him the shop at whose till he stands, and brings the cars he bought to the door through which he leaves. */
export const shopping = ({ mall, room, eye, free, brings }: City): { step: (dt: number) => void } => {
  let since = 0, said = 0, here: ReturnType<Inside["till"]> = null, was = false, left = Infinity;
  const mine = (): boolean => see("told") && see("notice").says === SAYS;
  const may = (): boolean => { const { game, camera, ride } = world.get(); return see("ready") && game === "none" && camera !== "photo" && ride === "walk" && see("hand") === "empty" && !offered.seated && !offered.now && input.layers.every((l) => l === "thumb"); };
  const look = (): ReturnType<Inside["till"]> => { const z = eye(), at = z === null || !may() ? null : room()?.till(z) ?? null; return at && tradeOf(at.kind) ? at : null; };
  input.on("shop", () => { const at = look(), trade = at && tradeOf(at.kind); if (!trade) return false; hush(); counter.open({ name: at.name, trade }); return true; });
  const cars = (): boolean => {
    const own = owned(purse.get().goods).flatMap((w) => w.gives.ride ?? []), hall = mall();
    if (!own.length || !hall || past() || me.dream > 0) return true;
    const { door: { at: [x, y], out } } = hall.nearest(me.x, me.y), from: Spot = { x, y };
    const spots = porch(from, out, own.length, free);
    return spots.every((p, k) => brings({ ...p, ...own[k] }));
  };
  return { step: (dt) => {
    const within = mall()?.holds() ?? false;
    if (was && !within) left = 0;
    if (within) left = Infinity;
    was = within;
    if ((since += dt) < LOOKS) return;
    said += since;
    if (left < WAITS) left = cars() ? Infinity : left + since;
    since = 0;
    here = room()?.holds() ? look() : null;
    if (!here) { if (mine() && !offered.now) hush(); return; }
    if (mine() && said < AGAIN) return;
    said = 0;
    note({ symbol: "", says: SAYS, action: "arms" }, SHOW);
  } };
};
