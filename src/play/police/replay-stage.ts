import { input } from "../../base/core/controls.ts";
import { drain, me, uni } from "../../base/core/runtime-globals.ts";
import { hush, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { settle, time } from "../../base/replay/fixed-page.ts";
import { ring, ringAll } from "../../base/replay/timers.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { staged as streets } from "../../life/traffic/replay-stage.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import { leaving } from "../player/dismount-request.ts";
import { shelf } from "./garage-storage.ts";
import { taking } from "./index.ts";
import "./officers.ts";
import { standIn } from "./replay-crowd.ts";
import { beacons } from "./replay-page.ts";
import { nothing, siteOf, upright } from "./replay-site.ts";

type Spot = { x: number; y: number };

const DT = 1 / 20;
const HOME = { x: -152, y: 333 };
export interface Opening {
  style?: "today" | "old" | "nordic";
  age?: NonNullable<Parameters<typeof world.set>[0]["who"]>["age"];
  at?: Spot;
  month?: number;
  snow?: number;
  settings?: Parameters<typeof world.set>[0];
}
const listening = <T>(make: () => T): [T, () => void] => {
  const add = Set.prototype.add,
    heard: [Set<unknown>, unknown][] = [];
  Set.prototype.add = function (this: Set<unknown>, value: unknown) {
    if (typeof value === "function") heard.push([this, value]);
    add.call(this, value);
    return this;
  };
  try {
    const made = make();
    return [
      made,
      () => {
        for (const [set, value] of heard) set.delete(value);
      },
    ];
  } finally {
    Set.prototype.add = add;
  }
};
const loads = (): Promise<void> => settle(() => drain(64, 1e12));

const forget = (): void => {
  ringAll();
  hush();
  show("notice", { symbol: "", says: "" });
  show("game", null);
  taken.now = taken.near = null;
  Object.assign(worn, { now: 0, harm: undefined, flat: false });
  Object.assign(jet, { now: null, left: [], blasts: [], soots: [], flames: [] });
  Object.assign(offered, { carried: false, ride: false, prize: false, fare: null, off: false });
  Object.assign(shelf, { asks: null, lends: null });
  leaving.brake = leaving.then = null;
  Object.assign(beacons, { now: [], ring: null });
  input.layer("verdict", false);
  input.layer("died", false);
};

export const staged = async ({ style = "today", age = "adult", at = HOME, month = 6, snow = 0, settings }: Opening) => {
  forget();
  world.set({
    ride: "walk",
    style,
    month,
    hour: 12,
    game: "none",
    crime: true,
    mounties: true,
    who: { ...world.get().who, age },
    ...settings,
  });
  uni.uSeason.value.x = snow;
  uni.uT.value = 100;
  Object.assign(me, { x: at.x, y: at.y, look: 2.36, lift: 0, dream: 0, indoors: null });
  const town = await streets(),
    folk = standIn(),
    wants = nothing(),
    log: unknown[] = [],
    body = upright();
  town.ground.walkers = folk.people;
  const { site, boats, ride } = siteOf({ town, folk, wants, body, log });
  const [takes, deafen] = listening(() => taking(site, () => wants.buses, boats));
  town.t.step(DT);
  for (let k = 0; !town.t.ready("sedan") || !town.t.ready("citybus"); k += 1) {
    if (k > 2000) throw new Error("the vehicles never arrived");
    await loads();
  }
  const stage = {
    takes,
    town,
    folk,
    wants,
    body,
    log,
    close: deafen,
    loads,
    note: (what: string, value: unknown): void => {
      log.push([what, value]);
    },
    run: async (): Promise<void> => {
      time.ms += DT * 1000;
      uni.uT.value += DT;
      ring();
      if (ride() !== null && body.speed) {
        me.x += Math.cos(body.face) * body.speed * DT;
        me.y += Math.sin(body.face) * body.speed * DT;
      }
      town.t.step(DT);
      folk.step(DT);
      takes.step(DT, true);
      await new Promise((go) => {
        setImmediate(go);
      });
    },
  };
  return stage;
};
export type Stage = Awaited<ReturnType<typeof staged>>;
