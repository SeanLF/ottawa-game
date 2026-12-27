import { young } from "../you/who";
import { hush, note, see } from "../chrome/view";
import { post } from "../chrome/toasts.ts";
import { input } from "../core/controls";
import { me, uni } from "../core/core";
import { useOf } from "../day/doors.ts";
import { past } from "../core/past";
import { jet } from "../planes/jet";
import type { Fade } from "../player/fade.ts";
import type { Player } from "../player/player";
import { purse } from "../purse";
import { money } from "../purse/rules.ts";
import { banks, offered, type Seat } from "../seats/places.ts";
import { kit } from "../shops/kit.ts";
import type { Sign } from "../buildings/signs";
import { byGrave } from "../taking/grave.ts";
import { pick, versionOf } from "../cities/city";
import { world } from "../core/world";
import { before, drinks, filled, oldBar, pours, SOBER, stumbles, table } from "./rules.ts";
import { engined, glass } from "./state.ts";

const LOOKS = 0.25,
  SHOW = 1600,
  AGAIN = 1,
  STEPS = 0.6,
  BESIDE = 0.55,
  LEVEL = 1.2,
  TRIES = 2.4,
  { says, door, sleeps } = table;
interface City {
  walker: Player;
  /** Does he stand at the bar inside, with somebody behind it? */
  counter: () => boolean;
  /** The boards of the houses around him, as they hang in the city he is in. */
  signs: () => Iterable<{ signs?: Sign[] }>;
  ground: (x: number, y: number) => number | null;
  free: (x: number, y: number) => boolean;
  fade: Fade;
  /** The maple leaves he has. */
  leaves: () => number;
}
/** Offers him a drink at the door of an open bar, and does with him what it does. */
export const drinking = ({
  walker,
  counter,
  signs,
  ground,
  free,
  fade,
  leaves,
}: City): { step: (dt: number) => void; pours: () => { says: string; price: number; take: () => boolean } } => {
  let since = 0,
    said = 0,
    offers = "",
    trips = Infinity,
    carried = false,
    coat = Infinity;
  /** On his way into sleep: when the next thing happens, and the seat he will wake up on. */
  let sleep: { at: number; does: "sinks" | "lies" | "wakes"; seat: Seat | null } | null = null;
  const mine = (): boolean => offers !== "" && see("told") && see("notice").says === offers;
  const may = (): boolean => {
    const { game, camera, ride } = world.get();
    return (
      see("ready") &&
      game === "none" &&
      camera !== "photo" &&
      ride === "walk" &&
      !young() &&
      see("hand") === "empty" &&
      !sleep &&
      !leaves() &&
      me.lift < 0.5 &&
      (!walker.indoors() || counter()) &&
      !walker.trip() &&
      walker.speed() < door.pace &&
      !offered.seated &&
      !offered.now &&
      !offered.prize &&
      input.layers.every((l) => l === "thumb")
    );
  };
  const pour = () => {
    const { says: drink, price } = pick(table.pours, world.get().style)!;
    return { price, says: filled(says.buy, { drink, price: money(price, past()) }) };
  };
  /** Does he stand at a bar that is open? */
  const here = (): boolean => {
    const { hour, style } = world.get();
    if (!may() || !(versionOf(style)?.open || pours(hour)) || byGrave(me, table.memorial)) return false;
    if (walker.indoors()) return true;
    for (const { signs: all } of signs())
      for (const s of all ?? [])
        if (before(s, me) < Infinity && (past() ? oldBar(s[6], s[7]) : useOf(s[7]) === "night")) return true;
    return false;
  };
  /** He pays, and it shows. */
  const served = (): boolean => {
    const { price, says: line } = pour(),
      has = purse.get().money;
    hush();
    if (!purse.trade({ sum: -price, says: line.split(",")[0].replace(/^Buy/, "Bought") })) {
      note({ symbol: "dollarsign", says: filled(says.short, { money: money(price - Math.max(0, has), past()) }) });
      return false;
    }
    const next = drinks(glass.get(), uni.uT.value);
    glass.set(next);
    note({ symbol: "mug.fill", says: says.felt[next.had - 1] });
    said = -2;
    if (next.had === table.most) {
      sleep = { at: uni.uT.value + sleeps.after, does: "sinks", seat: null };
      walker.binds(true);
    }
    return true;
  };
  input.on("drink", () => {
    if (!here()) return false;
    served();
    return true;
  });
  /** The nearest bench where nobody sits and his feet have room. */
  const bench = (): Seat | null => {
    const all = [...banks.values()],
      taken = all.flatMap((b) => [...(b.sat?.() ?? [])]),
      far = (s: Seat): number => Math.hypot(s.x - me.x, s.y - me.y);
    return (
      all
        .flatMap((b) => [...b.near(me.x, me.y, sleeps.far)])
        .filter((s) => {
          const z = ground(s.x, s.y);
          return (
            !s.on &&
            z !== null &&
            Math.abs(s.z - z) < LEVEL &&
            far(s) < sleeps.far &&
            !byGrave(s, table.memorial) &&
            free(s.x + Math.cos(s.face) * BESIDE, s.y + Math.sin(s.face) * BESIDE) &&
            !taken.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < BESIDE)
          );
        })
        .sort((a, b) => far(a) - far(b))[0] ?? null
    );
  };
  const wakes = (t: number): void => {
    const { now, hour } = world.get(),
      seat = bench();
    if (seat) {
      Object.assign(me, {
        x: seat.x + Math.cos(seat.face) * BESIDE,
        y: seat.y + Math.sin(seat.face) * BESIDE,
        lift: 0,
        tilt: 0,
        indoors: null,
      });
      walker.stand(ground(me.x, me.y));
      walker.turn(seat.face);
    }
    walker.rises();
    if (!now) world.set({ hour: (hour + sleeps.hours) % 24 });
    glass.set(SOBER);
    kit.lends(sleeps.coat.suit);
    coat = t + sleeps.coat.lasts;
    sleep = { at: t + TRIES, does: "wakes", seat };
  };
  const dozes = (t: number): void => {
    if (!sleep) return;
    if (world.get().game !== "none") {
      walker.rises();
      walker.binds(false);
      glass.set(SOBER);
      sleep = null;
      return;
    }
    const { face } = walker.pose();
    if (sleep.does === "wakes") {
      const sits = sleep.seat !== null && walker.sit(sleep.seat);
      if (!sits && t < sleep.at) return;
      walker.binds(false);
      post({ title: says.wakes.title, line: sits ? says.wakes.bench : says.wakes.street, symbol: "jacket.fill" });
      sleep = null;
      return;
    }
    if (t < sleep.at) return;
    if (sleep.does === "sinks") {
      walker.throws(Math.cos(face) * STEPS, Math.sin(face) * STEPS, STEPS, Infinity);
      sleep = { at: t + sleeps.lies, does: "lies", seat: null };
      return;
    }
    sleep = { ...sleep, at: Infinity };
    fade.to(
      () => {
        wakes(uni.uT.value);
      },
      () => sleep === null,
    );
  };
  const stumbled = (t: number): void => {
    const { had } = glass.get(),
      { flies, up } = table.stumbles;
    if (glass.off || sleep || had < table.stumbles.from) {
      trips = Infinity;
      return;
    }
    if (trips === Infinity) trips = stumbles(had, t, Math.random());
    if (t < trips || walker.speed() < STEPS || walker.pose().ride || walker.indoors()) return;
    const way = walker.pose().face + (Math.random() - 0.5);
    walker.throws(Math.cos(way) * flies, Math.sin(way) * flies, up);
    trips = stumbles(had, t, Math.random());
  };
  return {
    pours: () => {
      const { says: drink, price } = pick(table.pours, world.get().style)!;
      return { says: drink[0].toUpperCase() + drink.slice(1), price, take: served };
    },
    step: (dt) => {
      const t = uni.uT.value,
        { ride, game } = world.get();
      glass.off = game !== "none";
      dozes(t);
      stumbled(t);
      if (t > coat) {
        coat = Infinity;
        kit.lends(null);
      }
      if (offered.carried !== carried) {
        carried = offered.carried;
        if (carried && glass.had() && !offered.off) note({ symbol: "tram.fill", says: says.home });
      }
      const flies = jet.now !== null,
        no = glass.no();
      if (flies || engined(ride)) glass.drives();
      if (no && !flies && engined(ride)) {
        world.set({ ride: "walk" });
        note({ symbol: "steeringwheel", says: no });
      }
      if ((since += dt) < LOOKS) return;
      said += since;
      since = 0;
      if (!here()) {
        if (mine() && !offered.now) hush();
        offers = "";
        return;
      }
      if (said < 0 || (mine() && said < AGAIN)) return;
      said = 0;
      offers = pour().says;
      note({ symbol: "", says: offers, action: "arms" }, SHOW);
    },
  };
};
