import { z } from "zod";
import type { Answer } from "../life/public-transport/live-positions.ts";
import { type Placed, to } from "./place.ts";

export const FEED = "https://yowbus.ca/api/vehicles";
const EVERY = 30,
  REACH = 3050;
const feed = z.object({
  vehicles: z.array(
    z.looseObject({
      trip_id: z.string().nullish(),
      lat: z.number().nullish(),
      lon: z.number().nullish(),
      updated_at: z.string().nullish(),
    }),
  ),
});
export const pack = (heard: unknown, place: Placed): Answer["cars"] =>
  feed.parse(heard).vehicles.flatMap(({ trip_id: trip, lat, lon, updated_at: at }): Answer["cars"] => {
    if (!trip || !/^\d+$/.test(trip) || !lat || !lon || !at) return [];
    const [x, y] = place([lon, lat]);
    return Math.hypot(x, y) < REACH ? [[Number(trip), to(x, 1), to(y, 1), Math.floor(Date.parse(at) / 1000)]] : [];
  });
export const buses = (ask: () => Promise<unknown>, place: Placed, clock = () => Date.now() / 1000) => {
  let asked = -Infinity,
    cars: Answer["cars"] = [],
    going: Promise<void> | null = null;
  return async (): Promise<Answer> => {
    if (clock() - asked >= EVERY) {
      asked = clock();
      going = ask()
        .then((a) => {
          cars = pack(a, place);
        })
        .catch((e: unknown) => {
          console.log("no live buses", String(e).slice(0, 160));
        })
        .finally(() => {
          going = null;
        });
    }
    await going;
    return { now: Math.floor(clock()), cars };
  };
};
