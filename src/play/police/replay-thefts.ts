import { me } from "../../base/core/runtime-globals.ts";
import { leaving } from "../player/dismount-request.ts";
import {
  all,
  asks,
  crowd,
  did,
  drives,
  happens,
  horseBy,
  inFrontOf,
  moves,
  parks,
  press,
  type Scene,
  standsBy,
  walker,
} from "./replay-script.ts";
import type { Wants } from "./replay-site.ts";
import type { Stage } from "./replay-stage.ts";

const car: Parameters<typeof standsBy>[0] = (r) => r.fleet === "cars" && !r.call && !r.team,
  bike: Parameters<typeof standsBy>[0] = (r) => r.fleet === "bikes" && !!r.rider,
  wagon: Parameters<typeof standsBy>[0] = (r) => Boolean(r.team);
const askOut = (force = false) => asks("ask out", () => leaving.ask?.(force));
const busAt =
  (by: number) =>
  ({ wants }: Stage): void => {
    const at = { x: me.x + Math.cos(me.look) * by, y: me.y + Math.sin(me.look) * by, z: 0, face: 0 };
    wants.buses = [
      {
        key: {},
        model: "citybus",
        x: at.x,
        y: at.y,
        take: () => {
          wants.buses = [];
          return {
            ...at,
            own: 4,
            door: { x: at.x + 3, y: at.y + 2 },
            passengers: ["Male-rider", "Female-rider", "Male-elder"],
          };
        },
      },
    ];
  };
const canoe =
  (model: Wants["boats"][number]["model"], rent: number | null) =>
  ({ wants }: Stage): void => {
    wants.boats = [
      {
        key: {},
        model,
        rent,
        x: me.x + Math.cos(me.look) * 1.5,
        y: me.y + Math.sin(me.look) * 1.5,
        take: () => ({ shore: { x: me.x + 2, y: me.y }, people: ["Male-rider"], first: true }),
      },
    ];
  };

export const TAKING: readonly Scene[] = [
  {
    name: "a parked car",
    seconds: 14,
    acts: {
      0: all(crowd(4, 12), parks("sedan", 1, 2, { driver: 3 })),
      1: press("take"),
      3: drives(9),
      5: askOut(),
      7: drives(1),
      9: press("take"),
      10: all(drives(3), askOut()),
      12: asks("his", ({ takes }) => takes.his({ model: "sedan", paint: "#7d1f1d", x: me.x + 3, y: me.y, face: 1 })),
    },
  },
  {
    name: "a driven car",
    seconds: 20,
    acts: {
      1: all(crowd(3, 8), standsBy(car)),
      2: press("take"),
      5: drives(14),
      6: askOut(),
      8: all(drives(0), standsBy(car)),
      9: press("take"),
      11: drives(2),
      12: all(askOut(true), drives(0)),
      14: press("take"),
      16: all(drives(20), happens("hurt", "crash", 12)),
      18: happens("hurt", "crash", 40),
    },
  },
  {
    name: "a bike, and a motorcycle off its stand",
    seconds: 16,
    acts: {
      0: ({ wants }) => {
        wants.stands = [
          { kind: "ring", x: me.x + 2, y: me.y, face: 0, seed: 3 },
          { kind: "hoop", x: me.x + 14, y: me.y, face: 0, seed: 11 },
        ];
      },
      1: standsBy(bike, 1),
      2: press("take"),
      4: drives(6),
      7: all(drives(0), askOut(true)),
      9: moves(-150, 333),
      10: press("take"),
      12: drives(5),
      13: askOut(),
      15: press("take"),
    },
  },
  {
    name: "a bus",
    seconds: 14,
    acts: {
      0: crowd(2, 15),
      2: busAt(2),
      4: press("take"),
      7: drives(8),
      9: askOut(),
      11: all(drives(0), askOut(true)),
    },
  },
  {
    name: "wagons and horses of the old city",
    style: "old",
    seconds: 24,
    acts: {
      1: standsBy(wagon),
      2: press("take"),
      4: drives(3),
      6: drives(0),
      10: press("take"),
      11: standsBy(wagon),
      12: press("take"),
      14: askOut(true),
      15: all(moves(-100, 360), horseBy(1.5)),
      16: press("take"),
      18: drives(7),
      21: all(drives(0), askOut()),
      23: press("take"),
    },
  },
  {
    name: "boats, and what a child or a drinker may not",
    age: "child",
    seconds: 10,
    acts: {
      0: parks("sedan", 1, 1),
      1: press("take"),
      3: canoe("canoe", null),
      4: press("take"),
      6: all(parks("motorcycle", -2, 1), press("take")),
      7: did("ride", true, "car"),
    },
  },
  {
    name: "a canoe, rented and then stolen",
    seconds: 12,
    acts: {
      0: canoe("canoe", 25),
      2: press("take"),
      4: canoe("police-boat", null),
      6: press("take"),
      8: happens("took", "canoe"),
      9: all(happens("took", "train"), happens("dropped", "logs", 3)),
      10: all(happens("felled", "lamp"), happens("broke", "window"), happens("honked", "too much")),
      11: walker(2),
    },
  },
  {
    name: "traffic runs him over",
    seconds: 16,
    acts: {
      1: inFrontOf(car, 7),
      6: press("sorry"),
      9: inFrontOf(car, 4),
      12: inFrontOf(bike, 3),
    },
  },
];
