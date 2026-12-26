import { hush, note, see } from "../chrome/view";
import { input } from "../controls";
import { me } from "../core";
import type { Inside } from "../inside";
import { past } from "../past";
import { purse } from "../purse";
import { offered } from "../seats/places.ts";
import { world } from "../world";
import { counter, type Pour, type Shop } from "./counter.ts";
import { menuOf, never } from "./menus.ts";
import { type Place, porch, type Spot } from "./porch.ts";
import { owned, tradeOf } from "./rules.ts";

const LOOKS = 0.25, SHOW = 1600, AGAIN = 1, SHOP = "Shop", MENU = "Menu", WAITS = 20, /** So long after he came in he is offered the menu wherever he stands: the counter is up to 14 m from the door, often behind tables. */ WELCOME = 8;
interface City {
  mall: () => Inside | null;
  /** The house he is in or next to: the Rideau Centre, or a shop on the street. */
  room: () => Inside | null;
  /** What the bar pours for him. */
  pours: () => Pour;
  eye: () => number | null;
  free: (x: number, y: number) => boolean;
  /** Puts a car there that is his own; false where the streets are not there yet. */
  brings: (what: Place & { model: string; paint: string }) => boolean;
}
/** A bar shows its menu only where it pours beer; in the other cities it has its own drink, and offers that. */
export const serves = ({ kind, name }: { kind: string; name: string }): boolean => (kind !== "bar" || world.get().style === "today") && menuOf(name) !== null;
/** Offers him the shop at whose counter he stands, and a menu as soon as he comes in, and brings the cars he bought to the door through which he leaves. */
export const shopping = ({ mall, room, pours, eye, free, brings }: City): { step: (dt: number) => void } => {
  let since = 0, said = 0, here: Shop | null = null, was = false, left = Infinity, /** For how long he has been in this house, and -1 outside. */ inn = -1;
  const mine = (): boolean => see("told") && (see("notice").says === SHOP || see("notice").says === MENU);
  const may = (): boolean => { const { game, camera, ride } = world.get(); return see("ready") && game === "none" && camera !== "photo" && ride === "walk" && see("hand") === "empty" && !offered.seated && !offered.now && input.layers.every((l) => l === "thumb"); };
  const look = (): Shop | null => {
    const z = eye(), house = z === null || !may() ? null : room(), near = house?.till(z ?? 0) ?? null, at = near ?? (inn < WELCOME ? house?.till(z ?? 0, true) ?? null : null);
    if (!at || never(at.name)) return null;
    const menu = serves(at) ? menuOf(at.name) : null, trade = tradeOf(at.kind);
    return menu || (near && trade) ? { name: at.name, trade, menu, pours } : null;
  };
  input.on("shop", () => { const at = look(); if (!at) return false; hush(); counter.open(at); return true; });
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
    const holds = room()?.holds() ?? false;
    inn = !holds ? -1 : inn < 0 ? 0 : inn + since;
    since = 0;
    here = holds ? look() : null;
    if (!here) { if (mine() && !offered.now) hush(); return; }
    if (mine() && said < AGAIN) return;
    said = 0;
    note({ symbol: "", says: here.menu ? MENU : SHOP, action: "arms" }, SHOW);
  } };
};
