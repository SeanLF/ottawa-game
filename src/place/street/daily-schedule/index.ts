import { cityOf, type Id, versionOf } from "../../../base/city-styles/city.ts";
import { climate, ottawaNow } from "../../../base/core/calendar.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { ask, lean } from "../../../base/core/runtime-globals.ts";
import { uLit, uShut } from "../../../base/core/shared-uniforms.ts";
import { world } from "../../../base/core/world-settings.ts";
import { drawsAt, eveningOf, kindAt, type When } from "../../../life/people/crowd-types.ts";
import { type Nook, nooksOf, type Sort } from "../../../life/people/nooks.ts";
import flows from "../../../life/traffic/flow.json" with { type: "json" };
import type { Sign } from "../../buildings/building-models/shop-signs.ts";
import { hatches } from "../../ground/city-blocks/shops.ts";
import { about, type Date3, type Day, move, ordinary, schoolbus } from "./calendar.ts";
import { onCampus, pull, students } from "./campus-hours.ts";
import { lit, margins } from "./closing-times.ts";
import { HOMES, type Mix, wheels } from "./crowd-levels.ts";
import { type Door, doorsOf, lingers } from "./door-traffic.ts";
import { hereNow } from "./headcounts.ts";
import type { Grid } from "./schedule-schema.ts";

export type Who = "people" | "cars" | "bikes";
const NEAR = [0.25, 0.5, 0.25],
  parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
let grid: { cell: number; at: Map<string, readonly number[]> } | null = null,
  schools: Grid["schools"] = [],
  stamp = "",
  today: Day = about({ year: 2026, month: 1, day: 13 }),
  seen: { month: number; now: boolean } | null = null;
let drawn = 0;
const mixes = new Map<string, Mix>(),
  known = new Map<string, number>();
const real = (at: Date): Date3 => {
  const get = Object.fromEntries(parts.formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return { year: get.year, month: get.month, day: get.day };
};
const chosen = (month: number, now: boolean): Date3 => {
  const asked = /^(\d{4})-(\d\d?)-(\d\d?)$/.exec(ask.get("day") ?? ""),
    at = new Date(),
    here = real(at);
  if (asked) return { year: Number(asked[1]), month: Number(asked[2]), day: Number(asked[3]) };
  return now || ottawaNow(at).month === month ? here : ordinary(here.year, month);
};
export const day = (): Day => {
  const { month, now } = world.get();
  if (seen?.month !== month || seen.now !== now) {
    seen = { month, now };
    today = about(chosen(month, now));
  }
  return today;
};
export const goesOn = (days: number): void => {
  today = about(move(day(), days));
};
export const dated = (month: number, date: number): void => {
  today = about({ year: day().year, month, day: date });
};
const mixAt = (i: number, j: number): Mix => {
  const key = `${i},${j}`,
    had = mixes.get(key);
  if (had) return had;
  const sum = HOMES.map(() => 0);
  let any = false;
  if (grid)
    for (let a = -1; a <= 1; a += 1)
      for (let b = -1; b <= 1; b += 1) {
        const row = grid.at.get(`${i + a},${j + b}`);
        if (row) {
          any = true;
          row.forEach((n, k) => {
            sum[k] += n * NEAR[a + 1] * NEAR[b + 1] * 4;
          });
        }
      }
  const mix = any ? sum : HOMES;
  mixes.set(key, mix);
  return mix;
};
const refresh = (): void => {
  const { hour, style } = world.get(),
    own = versionOf(style),
    d = day(),
    now = `${style} ${d.year} ${d.month} ${d.day} ${Math.floor(hour * 12)} ${grid !== null}`;
  if (now === stamp) return;
  stamp = now;
  known.clear();
  drawn = pull(d, hour);
  uShut.value.set(own?.open ? margins(d, hour).map(() => 12) : margins(d, hour));
  uLit.value.set(own?.lit ?? lit(d, hour).map((share, k) => share * (own?.windows?.[k] ?? 1)));
};
const usual = (who: Who, x: number, y: number): number => {
  refresh();
  const cell = grid?.cell ?? 64,
    i = Math.floor(x / cell),
    j = Math.floor(y / cell),
    key = `${who}${i},${j}`,
    had = known.get(key);
  if (had !== undefined) return had;
  const { month, hour } = world.get(),
    mix = mixAt(i, j),
    level = who === "people" ? hereNow(mix, day(), hour) : wheels(who, mix, day(), hour, flows.hours[who]),
    out = Math.min(1, level * flows.seasons[who][climate(month).season]);
  known.set(key, out);
  return out;
};
const FEW = lean ? 0.4 : 1;
const campus = (who: Who, x: number, y: number): number =>
  drawn && who !== "cars" && onCampus(x, y) ? drawn * flows.seasons[who][climate(world.get().month).season] : 0;
export const much = (who: Who, x: number, y: number): number =>
  FEW * Math.min(1, Math.max(usual(who, x, y), campus(who, x, y)));
const asks: When = { month: 1, hour: 12, kind: "work", past: false },
  moment = (): When => {
    const { month, hour, style } = world.get();
    asks.style = style;
    asks.evening = eveningOf(day().weekday, hour);
    asks.month = month;
    asks.hour = hour;
    asks.kind = day().kind;
    asks.past = past();
    return asks;
  };
export const throng = (x: number, y: number): number =>
  FEW * Math.max(usual("people", x, y), campus("people", x, y), drawsAt(x, y, moment()));
export const crew = (x: number, y: number, chance: () => number): string | undefined =>
  onCampus(x, y) && chance() < students(day(), world.get().hour) ? "students" : kindAt(x, y, moment(), chance());
export const lure = (tiles: () => Iterable<{ signs?: Sign[] }>, chill: () => number) => {
  const known = new WeakMap<Sign[], Door[]>(),
    HALF = 0.6,
    FAR = 95;
  return (
    chance: () => number,
    x: number,
    y: number,
    stand: (far: number) => number,
    fit: (x: number, y: number) => boolean,
  ): Door | null => {
    const { hour } = world.get(),
      d = day(),
      cold = chill(),
      stay = { night: lingers("night", d, hour, cold), food: lingers("food", d, hour, cold) },
      near: Door[] = [];
    const share = HALF * Math.max(stay.night, stay.food);
    if (share < 0.03 || stand(FAR) >= share) return null;
    for (const { signs } of tiles()) {
      if (!signs?.length) continue;
      let doors = known.get(signs);
      if (!doors) {
        doors = doorsOf(signs);
        known.set(signs, doors);
      }
      for (const one of doors) {
        const far = Math.hypot(one.x - x, one.y - y);
        if (far < FAR && chance() < stay[one.use] && fit(one.x, one.y)) near.push(one);
      }
    }
    const close = (one: Door): number => one.fame / (12 + Math.hypot(one.x - x, one.y - y));
    let left = chance() * near.reduce((a, one) => a + close(one), 0);
    return near.find((one) => (left -= close(one)) < 0) ?? null;
  };
};
const AT_HATCHES = nooksOf(hatches, "hatch");
export const nooks = (tiles: () => Iterable<{ signs?: Sign[] }>) => {
  const known = new WeakMap<Sign[], Partial<Record<Sort, Nook[]>>>();
  return (x: number, y: number, far: number, sort: Sort): Nook[] =>
    (sort === "hatch"
      ? [AT_HATCHES]
      : [...tiles()].map(({ signs }) => {
          if (!signs?.length) return [];
          let all = known.get(signs);
          if (!all) {
            all = {};
            known.set(signs, all);
          }
          return (all[sort] ??= nooksOf(signs, sort));
        })
    )
      .flat()
      .filter((n) => Math.hypot(n.x - x, n.y - y) < far)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
};
export const buses = (): number => schoolbus(day(), world.get().hour);
export const cabs = (): number => {
  const w = moment();
  return cityOf(w.style as Id).cabs && [4, 5, 6].includes(w.evening ?? 3) && (w.hour >= 22 || w.hour < 3.6) ? 9 : 1;
};
export const tick = (): string => {
  refresh();
  return stamp;
};
export const schoolsNear = (x: number, y: number, reach: number): Grid["schools"] =>
  schools.filter((s) => Math.hypot(s[1] - x, s[2] - y) < reach);
export const days = async (): Promise<{ much: typeof much; day: typeof day; schoolsNear: typeof schoolsNear }> => {
  world.on(refresh);
  refresh();
  const got = await fetch("/models/day-uses-1.json");
  if (!got.ok) throw new Error(`the uses of the houses did not come: ${got.status}`);
  const told = (await got.json()) as Grid;
  grid = { cell: told.cell, at: new Map(told.cells.map(([i, j, ...uses]) => [`${i},${j}`, uses])) };
  schools = told.schools;
  mixes.clear();
  known.clear();
  return { much, day, schoolsNear };
};
