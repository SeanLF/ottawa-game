import { hush, note, see, show } from "../chrome/view";
import { input } from "../controls";
import { me } from "../core";
import { answers } from "../emotes/answers";
import type { Folk, Person } from "../folk";
import type { Inside } from "../inside";
import { cities, kindOf } from "../inside/premises.ts";
import { opens } from "../inside/street";
import { past } from "../past";
import { purse } from "../purse";
import { offered } from "../seats/places.ts";
import { world } from "../world";
import { counter, type Pour, type Shop } from "./counter.ts";
import type { Sign } from "../signs";
import { doorAt } from "./doors.ts";
import { kit } from "./kit.ts";
import { menuOf, never } from "./menus.ts";
import { type Place, porch, type Spot } from "./porch.ts";
import { clerkSays, owned, table, tradeOf, used, type Ware } from "./rules.ts";

const /** Metres to whoever he gives something to. */ ARM = 4, LINE = 4000, LOOKS = 0.25, SHOW = 1600, AGAIN = 1, SHOP = "Shop", MENU = "Menu", WAITS = 20, /** So long after he came in he is offered the menu or the goods wherever he stands: the counter is up to 14 m from the door, often behind tables. */ WELCOME = 8;
interface City {
  mall: () => Inside | null;
  /** The house he is in or next to: the Rideau Centre, or a shop on the street. */
  room: () => Inside | null;
  /** The shops in houses that nobody can go into. */
  silent: () => Iterable<Sign>;
  /** The people in the street. */
  crowd: () => Folk | null;
  officer: (p: Person) => boolean;
  /** What the bar pours for him. */
  pours: () => Pour;
  eye: () => number | null;
  free: (x: number, y: number) => boolean;
  /** Puts a car there that is his own; false where the streets are not there yet. */
  brings: (what: Place & { model: string; paint: string }) => boolean;
}
/** A bar shows its menu only where it pours beer; in the other cities it has its own drink, and offers that. */
export const serves = ({ kind, name }: { kind: string; name: string }): boolean => (kind !== "bar" || world.get().style === "today") && menuOf(name) !== null;
/** Offers him the shop at whose counter he stands, and that of a shop on the street as soon as he comes in, and brings the cars he bought to the door through which he leaves. */
export const shopping = ({ mall, room, silent, crowd, officer: serving, pours, eye, free, brings }: City): { step: (dt: number) => void } => {
  let since = 0, said = 0, here: Shop | null = null, was = false, left = Infinity, spoken = "", glad = 0, /** For how long he has been in this house, and -1 outside. */ inn = -1;
  const mine = (): boolean => see("told") && (see("notice").says === SHOP || see("notice").says === MENU);
  const may = (): boolean => { const { game, camera, ride } = world.get(); return see("ready") && game === "none" && camera !== "photo" && ride === "walk" && see("hand") === "empty" && !offered.seated && !offered.now && input.layers.every((l) => l === "thumb"); };
  const look = (): Shop | null => {
    const z = eye(), house = z === null || !may() ? null : room(), near = house?.till(z ?? 0) ?? null, at = near ?? (inn < WELCOME ? house?.till(z ?? 0, true) ?? null : null);
    if (!at || never(at.name)) return null;
    const menu = serves(at) ? menuOf(at.name) : null, trade = tradeOf(at.kind, at.name);
    return menu || trade ? { name: at.name, trade, menu, pours } : null;
  };
  /** The line of a clerk who has nothing to sell, while he stands before him. */
  const chats = (): string => { const z = eye(), at = z === null || !may() ? null : room()?.till(z) ?? null; return at && at.kind !== "bar" && !never(at.name) && !serves(at) && !tradeOf(at.kind, at.name) ? clerkSays(at.kind) : ""; };
  /** The nearest grown-up on the street gets it, and is glad. */
  const gives = (w: Ware): void => {
    const folk = me.indoors === null ? crowd() : null, far = (p: { x: number; y: number }): number => Math.hypot(p.x - me.x, p.y - me.y), who = folk?.people.filter((p) => far(p) < ARM && !folk.child(p) && !folk.spared(p)).sort((a, b) => far(a) - far(b))[0], { says, officer, nobody } = table.thanks;
    show("sheet", "none");
    input.layer("sheet", false);
    if (!folk || !who) { note({ symbol: w.symbol, says: nobody.says }, LINE); return; }
    if (!purse.trade(used(w))) return;
    answers.thanks(who, folk);
    glad += 1;
    note({ symbol: "bubble.left.fill", says: serving(who) ? officer.says : says[glad % says.length] }, LINE);
  };
  kit.given(gives);
  /** Before a shop without a room he is offered its menu on the pavement, while it is open. */
  const before = (): Shop | null => {
    const front = may() && me.indoors === null && me.lift < 1 && cities.includes(world.get().style) ? doorAt(silent(), me.x, me.y) : null, kind = front && kindOf(front[6], front[7]);
    if (!front || !kind || never(front[6]) || !opens({ kind })) return null;
    const at = { name: front[6], kind: kind.trade || kind.id };
    return serves(at) ? { name: at.name, trade: null, menu: menuOf(at.name), pours } : null;
  }, offers = (): Shop | null => (room()?.holds() ? look() : before());
  input.on("shop", () => { const at = offers(); if (!at) return false; hush(); counter.open(at); return true; });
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
    here = offers();
    if (!here) {
      if (mine() && !offered.now) hush();
      const line = chats();
      if (line && line !== spoken) note({ symbol: "bubble.left.fill", says: line }, LINE);
      spoken = line;
      return;
    }
    if (mine() && said < AGAIN) return;
    said = 0;
    note({ symbol: "", says: here.menu ? MENU : SHOP, action: "arms" }, SHOW);
  } };
};
