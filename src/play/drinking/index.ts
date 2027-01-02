import { pick, versionOf } from "../../base/city-styles/city.ts";
import { input } from "../../base/core/controls.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { hush, note, see } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { useOf } from "../../place/street/daily-schedule/door-traffic.ts";
import { banks, offered, type Seat } from "../../place/street/sitting/seat-registry.ts";
import { young } from "../character/current-character.ts";
import { purse } from "../money/index.ts";
import { money } from "../money/rules.ts";
import type { Player } from "../player/player.ts";
import type { Fade } from "../player/screen-fade.ts";
import { byGrave } from "../police/war-memorial.ts";
import { kit } from "../shops/owned-items.ts";
import { engined, glass } from "./drink-state.ts";
import { before, drinks, filled, oldBar, pours, SOBER, stumbles, table } from "./rules.ts";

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
  counter: () => boolean;
  signs: () => Iterable<{ signs?: Sign[] }>;
  ground: (x: number, y: number) => number | null;
  free: (x: number, y: number) => boolean;
  fade: Fade;
  leaves: () => number;
}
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
  const here = (): boolean => {
    const { hour, style } = world.get();
    if (!may() || !(versionOf(style)?.open || pours(hour)) || byGrave(me, table.memorial)) return false;
    if (walker.indoors()) return true;
    for (const { signs: all } of signs())
      for (const s of all ?? [])
        if (before(s, me) < Infinity && (past() ? oldBar(s[6], s[7]) : useOf(s[7]) === "night")) return true;
    return false;
  };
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
