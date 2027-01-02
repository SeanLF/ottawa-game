import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { near, type Scene, walks } from "./replay-script.ts";

const HILL = { x: -300, y: 262 },
  MARKET = { x: 262, y: 575 },
  STREET = { x: -240, y: -50 },
  CAMPUS = { x: 1156, y: 221 };

export const STREETS: readonly Scene[] = [
  {
    name: "a summer noon downtown, walking on",
    seconds: 30,
    each: walks(0.18, -0.12),
    acts: {
      8: ({ ground }) => {
        ground.posts.push({ x: me.x + 4, y: me.y + 2, r: 0.6 }, { x: me.x - 3, y: me.y + 5, r: 0.5, slides: true });
        ground.walls.push({ x: me.x + 9, y: me.y - 4, r: 2 });
        ground.rails = { x: me.x - 12, y: me.y, r: 5 };
      },
      14: ({ ground }) => {
        ground.pond = { x: me.x + 14, y: me.y + 8, r: 7 };
        ground.closed = { x: me.x - 10, y: me.y - 12, r: 9 };
      },
      20: () => world.set({ hour: 18 }),
      25: walks(70, 0),
    },
  },
  {
    name: "Friday night in the market",
    seconds: 30,
    at: MARKET,
    month: 6,
    date: 19,
    hour: 23,
    each: walks(-0.1, 0.05),
    acts: {
      18: () => world.set({ hour: 1 }),
      24: () => world.set({ hour: 3 }),
    },
  },
  { name: "the market before dawn", seconds: 12, at: MARKET, date: 16, hour: 3 },
  {
    name: "a working day on the Hill",
    seconds: 30,
    at: HILL,
    month: 5,
    date: 14,
    hour: 12,
    each: walks(0.1, 0.1),
    acts: { 20: () => world.set({ hour: 8 }) },
  },
  {
    name: "between lectures on the campus",
    seconds: 24,
    at: CAMPUS,
    month: 10,
    date: 14,
    hour: 9.9,
    each: walks(-0.1, -0.1),
    acts: { 14: () => world.set({ month: 11 }), 18: () => world.set({ hour: 18.5 }) },
  },
  {
    name: "rain on Bank Street in the evening",
    seconds: 20,
    at: STREET,
    month: 10,
    hour: 17,
    weather: "rain",
    each: walks(0.12, 0.12),
    acts: { 12: () => world.set({ weather: "usual" }) },
  },
  {
    name: "a winter night in the snow",
    seconds: 20,
    month: 1,
    hour: 21,
    weather: "snow",
    each: walks(0.15, -0.1),
    acts: { 12: () => world.set({ month: 4 }) },
  },
  {
    name: "the dream city",
    seconds: 16,
    style: "solarpunk",
    dream: 1,
    each: walks(0.2, 0),
    acts: { 11: () => (me.dream = 0) },
  },
  { name: "the nordic city", seconds: 12, style: "nordic", month: 2, hour: 14, each: walks(-0.2, 0.1) },
  {
    name: "the old city, then today again",
    seconds: 24,
    style: "old",
    hour: 13,
    each: walks(0.1, -0.1),
    acts: { 12: () => world.set({ style: "today" }), 18: () => world.set({ style: "old" }) },
  },
  {
    name: "Canada Day on the Hill",
    seconds: 16,
    at: HILL,
    month: 7,
    date: 1,
    hour: 14,
    event: true,
    each: walks(0.1, 0.05),
  },
  {
    name: "inside a hall, then up on a roof",
    seconds: 20,
    at: { x: 0, y: 0 },
    indoors: true,
    each: walks(0.05, 0),
    acts: {
      10: () => (me.lift = 60),
      13: () => (me.lift = 120),
      16: (stage) => {
        me.lift = 1;
        stage.note(
          "near",
          near(stage, 3).map((p) => stage.crowd.nameOf(p)),
        );
      },
    },
  },
];
