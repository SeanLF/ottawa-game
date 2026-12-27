/** Planes around the airport, asked from adsb.lol (ODbL 1.0, no key, 500 requests a day per address). Without an answer the page flies its own timetable. */
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Heard } from "../planes";
import { type Placed, to } from "./place.ts";
import rules from "./planes.json" with { type: "json" };

const FOOT = 0.3048,
  KNOT = 0.514444,
  GEOID = 34,
  DAY = 86400,
  HELD = 90,
  STALE = 60,
  RAD = Math.PI / 180,
  AHEAD = 0.01,
  MOST_TURN = 0.2;
const { lat: LAT, lon: LON, miles } = rules.near;
export const FEED = `https://api.adsb.lol/v2/point/${LAT}/${LON}/${miles}`;
const craft = z.looseObject({
  hex: z.string().nullish(),
  category: z.string().nullish(),
  t: z.string().nullish(),
  alt_baro: z.union([z.number(), z.literal("ground")]).nullish(),
  alt_geom: z.number().nullish(),
  geom_rate: z.number().nullish(),
  baro_rate: z.number().nullish(),
  lat: z.number().nullish(),
  lon: z.number().nullish(),
  seen_pos: z.number().nullish(),
  track: z.number().nullish(),
  true_heading: z.number().nullish(),
  track_rate: z.number().nullish(),
  gs: z.number().nullish(),
});
export const answer = z.object({ ac: z.array(craft).nullish() });
type Craft = z.infer<typeof craft>;
type Row = Heard["planes"][number];
/** Seconds between two questions, so that the free share lasts about four hours a day; null when it is used up. */
export const pace = (used: number): number | null => rules.pace.find(([upto]) => used < upto)?.[1] ?? null;
const kind = (a: Craft): Row[1] | null =>
  (rules.rotor.includes(a.category ?? "")
    ? null
    : rules.props.includes(a.t ?? "")
      ? 1
      : rules.small.includes(a.category ?? "")
        ? 2
        : 0) as Row[1] | null;
/** One row a plane: number, kind, east, north, height above the sea or null on the ground, speed east, speed north, climb, turn in radians a second, seconds since it was heard. */
export const pack = ({ ac }: z.infer<typeof answer>, salt: number, place: Placed): Row[] =>
  (ac ?? []).flatMap((a): Row[] => {
    const k = kind(a),
      { lat, lon, seen_pos: seen } = a,
      air = a.alt_baro === "ground" ? undefined : a.alt_baro;
    if (k === null || lat == null || lon == null || seen == null || seen > STALE) return [];
    const up =
      a.alt_baro === "ground"
        ? null
        : a.alt_geom != null
          ? a.alt_geom * FOOT + GEOID
          : air != null
            ? air * FOOT
            : undefined;
    if (up === undefined) return [];
    const way = (a.track ?? a.true_heading ?? 0) * RAD,
      [x, y] = place([lon, lat]),
      [p, q] = place([lon + (AHEAD * Math.sin(way)) / Math.cos(lat * RAD), lat + AHEAD * Math.cos(way)]),
      far = Math.hypot(p - x, q - y),
      v = (a.gs ?? 0) * KNOT;
    const id =
        createHash("sha256")
          .update(`${salt} ${a.hex ?? ""}`)
          .digest()
          .readUInt32BE() % 1_000_000_007,
      turn = Math.min(MOST_TURN, Math.max(-MOST_TURN, -(a.track_rate ?? 0) * RAD));
    return [
      [
        id,
        k,
        to(x, 1),
        to(y, 1),
        up === null ? null : to(up, 1),
        to(((p - x) / far) * v, 2),
        to(((q - y) / far) * v, 2),
        to(((a.geom_rate ?? a.baro_rate ?? 0) * FOOT) / 60, 2),
        to(turn, 4),
        to(seen, 1),
      ],
    ];
  });
export class Away extends Error {
  again: number;
  constructor(code: number, again = 0) {
    super(`answer ${code}`);
    this.again = again;
  }
}
/** What it has to remember when it is put away between two questions, so that a day stays a day. */
export interface Kept {
  asked: number;
  rest: number;
  day: number;
  used: number;
  at: number;
  rows: Row[];
}
export const planes = (
  ask: () => Promise<unknown>,
  place: Placed,
  clock = () => Date.now() / 1000,
  was?: Kept,
  keeps: (k: Kept) => void = () => {},
) => {
  let { asked, rest, day, used, at, rows }: Kept = was ?? { asked: -1e12, rest: 0, day: -1, used: 0, at: 0, rows: [] },
    going: Promise<void> | null = null;
  const fetchOnce = async (now: number) => {
    asked = now;
    used += 1;
    try {
      rows = pack(answer.parse(await ask()), day, place);
      at = now;
    } catch (e) {
      rest = now + (e instanceof Away ? Math.max(rules.rest, e.again) : 60);
      console.log("no planes", String(e).slice(0, 160));
    }
  };
  return async (): Promise<Heard> => {
    const now = clock(),
      today = Math.floor(now / DAY);
    if (today !== day) {
      day = today;
      used = 0;
    }
    const wait = pace(used);
    if (wait !== null && now >= rest && now - asked >= wait)
      going ??= fetchOnce(now).finally(() => {
        going = null;
        keeps({ asked, rest, day, used, at, rows });
      });
    await going;
    const live = wait !== null && now - at < HELD;
    return { now: to(now, 1), at: to(at, 1), live, next: wait ?? rules.rest, planes: live ? rows : [] };
  };
};
