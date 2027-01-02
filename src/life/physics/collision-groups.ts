import type * as Rapier from "@dimforge/rapier3d-compat";

export type Engine = typeof Rapier;
const ALL = 0xffff,
  FLOOR_BIT = 1 << 12,
  RIDE_BIT = 1 << 13,
  THING_BIT = 1 << 14,
  POST_BIT = 1 << 15,
  of = (is: number, meets: number): number => ((is << 16) | (meets & ALL)) >>> 0;
export const THINGS = 60,
  PEOPLE = 12,
  DOLL = (k: number): number => of(1 << (k % PEOPLE), ALL & ~(1 << (k % PEOPLE))),
  FLOOR = of(FLOOR_BIT, ALL & ~FLOOR_BIT),
  WALL = of(FLOOR_BIT | POST_BIT, ALL & ~FLOOR_BIT),
  RIDE = of(RIDE_BIT, ALL & ~FLOOR_BIT & ~RIDE_BIT & ~POST_BIT),
  SKID = of(RIDE_BIT, RIDE_BIT | POST_BIT),
  THING = of(THING_BIT, ALL),
  LOG = of(THING_BIT, ALL & ~FLOOR_BIT),
  SPOT = of(THING_BIT, FLOOR_BIT),
  POST = of(POST_BIT, THING_BIT | RIDE_BIT);
