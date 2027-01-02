import { among, cityOf } from "../../base/city-styles/city.ts";
import { input } from "../../base/core/controls.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { hush, note, see, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Person } from "../../life/people/person.ts";
import { utters } from "../../life/people/speech.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { cities, kindOf } from "../../place/buildings/interiors/premises.ts";
import { opens } from "../../place/buildings/interiors/street-shops.ts";
import { table as hours } from "../../place/street/daily-schedule/schedule-schema.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { answers } from "../emotes/crowd-replies.ts";
import { purse } from "../money/index.ts";
import { slotOf } from "../police/garage.ts";
import { shelf } from "../police/garage-storage.ts";
import { counter, type Pour, type Shop } from "./checkout.ts";
import { menuOf, never } from "./menus.ts";
import { kit } from "./owned-items.ts";
import { clerkSays, deskAt, doorTrade, owned, table, tradeOf, used, type Ware } from "./rules.ts";
import { doorAt, wayOut } from "./shop-doors.ts";
import { type Place, porch, type Spot } from "./shopfront-spot.ts";

const ARM = 4,
  LINE = 4000,
  LOOKS = 0.25,
  SHOW = 1600,
  AGAIN = 1,
  SHOP = "Shop",
  MENU = "Menu",
  WORDS = new Set([SHOP, MENU, ...table.trades.flatMap((t) => t.door?.says ?? [])]),
  DESK = 4,
  WAITS = 20,
  WELCOME = 8;
interface City {
  mall: () => Inside | null;
  room: () => Inside | null;
  blocks: () => Iterable<{ signs: Sign[]; silent: Sign[] }>;
  crowd: () => Folk | null;
  officer: (p: Person) => boolean;
  pours: () => Pour;
  eye: () => number | null;
  free: (x: number, y: number) => boolean;
  brings: (what: Place & { model: string; paint: string }) => boolean;
}
export const serves = ({ kind, name }: { kind: string; name: string }): boolean =>
  (kind !== "bar" || cityOf(world.get().style).open) && menuOf(name) !== null;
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
    inn = -1;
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
  const chats = (): string => {
    const z = eye(),
      at = z === null || !may() ? null : (room()?.till(z) ?? null);
    return at && at.kind !== "bar" && !never(at.name) && !serves(at) && !tradeOf(at.kind, at.name)
      ? clerkSays(at.kind)
      : "";
  };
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
