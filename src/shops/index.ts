import { among, cityOf } from "../cities/city";
import { hush, note, see, show } from "../chrome/view";
import { input } from "../core/controls";
import { me, uni } from "../core/core";
import { answers } from "../emotes/answers";
import type { Folk, Person } from "../people/folk";
import type { Inside } from "../inside";
import { cities, kindOf } from "../inside/premises.ts";
import { opens } from "../inside/street";
import { past } from "../core/past";
import { utters } from "../people/tongue.ts";
import { purse } from "../purse";
import { offered } from "../seats/places.ts";
import { world } from "../core/world";
import { counter, type Pour, type Shop } from "./counter.ts";
import type { Sign } from "../buildings/signs";
import { doorAt, wayOut } from "./doors.ts";
import { kit } from "./kit.ts";
import { menuOf, never } from "./menus.ts";
import { type Place, porch, type Spot } from "./porch.ts";
import { clerkSays, deskAt, doorTrade, owned, table, tradeOf, used, type Ware } from "./rules.ts";
import { slotOf } from "../taking/garage.ts";
import { shelf } from "../taking/shelf.ts";
import { table as hours } from "../day/shape.ts";

const /** Metres to whoever he gives something to. */ ARM = 4,
  LINE = 4000,
  LOOKS = 0.25,
  SHOW = 1600,
  AGAIN = 1,
  SHOP = "Shop",
  MENU = "Menu",
  WORDS = new Set([SHOP, MENU, ...table.trades.flatMap((t) => t.door?.says ?? [])]),
  /** Metres to a desk in a hall. */ DESK = 4,
  WAITS = 20,
  /** So long after he came in he is offered the menu or the goods wherever he stands: the counter is up to 14 m from the door, often behind tables. */ WELCOME = 8;
interface City {
  mall: () => Inside | null;
  /** The house he is in or next to: the Rideau Centre, or a shop on the street. */
  room: () => Inside | null;
  /** The fronts of the shops around him, and those in houses that nobody can go into. */
  blocks: () => Iterable<{ signs: Sign[]; silent: Sign[] }>;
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
export const serves = ({ kind, name }: { kind: string; name: string }): boolean =>
  (kind !== "bar" || cityOf(world.get().style).open) && menuOf(name) !== null;
/** Offers him the shop at whose counter he stands, and that of a shop on the street as soon as he comes in, and brings the cars he bought to the door through which he leaves. */
export const shopping = ({
  mall,
  room,
  blocks,
  crowd,
  officer: serving,
  pours,
  eye,
  free,
  brings,
}: City): { step: (dt: number) => void } => {
  let since = 0,
    said = 0,
    here: Shop | null = null,
    left = 0,
    spoken = "",
    glad = 0,
    /** For how long he has been in this house, and -1 outside. */ inn = -1;
  const mine = (): boolean => see("told") && WORDS.has(see("notice").says);
  const may = (): boolean => {
    const { game, camera, ride } = world.get();
    return (
      see("ready") &&
      game === "none" &&
      camera !== "photo" &&
      ride === "walk" &&
      see("hand") === "empty" &&
      !offered.seated &&
      !offered.now &&
      input.layers.every((l) => l === "thumb")
    );
  };
  const look = (): Shop | null => {
    const z = eye(),
      house = z === null || !may() ? null : room(),
      near = house?.till(z ?? 0) ?? null,
      at = near ?? (inn < WELCOME ? (house?.till(z ?? 0, true) ?? null) : null);
    if (!at) {
      const desk = house ? deskAt(me.x, me.y, DESK) : null;
      return desk && { ...desk, says: desk.trade.door?.says };
    }
    if (never(at.name)) return null;
    const menu = serves(at) ? menuOf(at.name) : null,
      trade = tradeOf(at.kind, at.name);
    return menu || trade ? { name: at.name, trade, menu, pours } : null;
  };
  /** The line of a clerk who has nothing to sell, while he stands before him. */
  const chats = (): string => {
    const z = eye(),
      at = z === null || !may() ? null : (room()?.till(z) ?? null);
    return at && at.kind !== "bar" && !never(at.name) && !serves(at) && !tradeOf(at.kind, at.name)
      ? clerkSays(at.kind)
      : "";
  };
  /** The nearest grown-up on the street gets it, and is glad. */
  const gives = (w: Ware): void => {
    const folk = me.indoors === null ? crowd() : null,
      far = (p: { x: number; y: number }): number => Math.hypot(p.x - me.x, p.y - me.y),
      who = folk?.people
        .filter((p) => far(p) < ARM && !folk.child(p) && !folk.spared(p))
        .sort((a, b) => far(a) - far(b))[0],
      { says, officer, nobody } = table.thanks;
    show("sheet", "none");
    input.layer("sheet", false);
    if (!folk || !who) {
      note({ symbol: w.symbol, says: nobody.says }, LINE);
      return;
    }
    if (!purse.trade(used(w))) return;
    answers.thanks(who, folk);
    glad += 1;
    const line = serving(who) ? officer.says : says[glad % says.length];
    note({ symbol: "bubble.left.fill", says: line }, LINE);
    utters(who, line, uni.uT.value);
  };
  kit.given(gives);
  for (const {
    gives: { ride },
  } of owned(purse.get().goods))
    if (ride && !shelf.all(slotOf(ride.model) ?? "").length) shelf.gains(ride);
  const steps = new WeakMap<Sign[], Sign[]>(),
    stepsOf = (signs: Sign[]): Sign[] => {
      const had = steps.get(signs) ?? signs.filter((s) => !kindOf(s[6], s[7]) && doorTrade(s[7], s[6]));
      steps.set(signs, had);
      return had;
    };
  const fronts = (): Sign[] => [...blocks()].flatMap((b) => [...b.silent, ...stepsOf(b.signs)]);
  /** Before a shop without a room he is offered its menu or its goods on the pavement, while it is open. */
  const before = (): Shop | null => {
      const front =
          may() && me.indoors === null && me.lift < 1 && among(cities, world.get().style)
            ? doorAt(fronts(), me.x, me.y)
            : null,
        kind = front && kindOf(front[6], front[7]);
      const trade = front && !kind ? doorTrade(front[7], front[6]) : null;
      if (front && trade?.door) {
        const { says, open } = trade.door;
        return !never(front[6]) && opens({ kind: { hours: hours.rooms.find((r) => r.name === open)?.room ?? 0 } })
          ? { name: front[6], trade, says, door: wayOut(front, me.x, me.y) }
          : null;
      }
      if (!front || !kind || never(front[6]) || !opens({ kind })) return null;
      const at = { name: front[6], kind: kind.trade || kind.id };
      return serves(at) ? { name: at.name, trade: null, menu: menuOf(at.name), pours } : null;
    },
    offers = (): Shop | null => (room()?.holds() ? look() : before());
  input.on("shop", () => {
    const at = offers();
    if (!at) return false;
    hush();
    counter.open(at);
    return true;
  });
  const cars = (): boolean => {
    const own = counter.due,
      door = own[0].door ?? mall()?.nearest(me.x, me.y).door;
    if (!door || past() || me.dream > 0) return false;
    const {
        at: [x, y],
        out,
      } = door,
      from: Spot = { x, y };
    const spots = porch(from, out, own.length, free);
    if (!spots.every((p, k) => brings({ ...p, ...own[k].car }))) return false;
    counter.due = [];
    return true;
  };
  return {
    step: (dt) => {
      if ((since += dt) < LOOKS) return;
      said += since;
      const holds = room()?.holds() ?? false;
      /** After a while without room for them they are on the wheel all the same. */
      if (counter.due.length && !holds && see("sheet") !== "shop" && !cars() && (left += since) > WAITS) {
        counter.due = [];
        left = 0;
      }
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
      note({ symbol: "", says: here.says ?? (here.menu ? MENU : SHOP), action: "arms" }, SHOW);
    },
  };
};
