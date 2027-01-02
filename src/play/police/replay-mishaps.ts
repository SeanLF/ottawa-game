import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { leaving } from "../player/dismount-request.ts";
import { shelf } from "./garage-storage.ts";
import {
  type Act,
  ahead,
  all,
  asks,
  crowd,
  drives,
  happens,
  inFrontOf,
  nearest,
  parks,
  press,
  type Scene,
  standsBy,
  walker,
} from "./replay-script.ts";

const car: Parameters<typeof standsBy>[0] = (r) => r.fleet === "cars" && !r.call && !r.team;
const behind: Act = ({ town, body }) => {
  const r = nearest(town.t.rides.filter(car));
  if (!r) return;
  r.v = 0;
  r.halt = { until: uni.uT.value + 8, as: "stopped" };
  Object.assign(me, { x: r.x - r.dx * 3, y: r.y - r.dy * 3 });
  body.face = Math.atan2(r.dy, r.dx);
};
const askOut: Act = asks("ask out", () => leaving.ask?.());
const small: Act = ({ wants, body }) => {
  wants.machines = [
    {
      fleet: "tractor",
      slot: 1,
      ...ahead({ body }, 1.6),
      z: 0,
      face: 0,
      dx: 1,
      dy: 0,
      front: 1.4,
      rear: -1.2,
      wide: 1.5,
    },
  ];
};
const byPolice: Act = ({ town }) => {
  const r = nearest(town.t.rides.filter((o) => o.model.startsWith("police")));
  if (r) Object.assign(me, { x: r.x - r.dy * 4, y: r.y + r.dx * 4 });
};
const brings = (model: string): Act =>
  asks("brings", () => {
    shelf.asks = model;
    return model;
  });
const lends = (model: string, paint: string): Act =>
  asks("lends", () => {
    shelf.lends = { model, paint };
    return model;
  });

export const MISHAPS: readonly Scene[] = [
  {
    name: "a snow tractor",
    snow: 1,
    month: 1,
    seconds: 12,
    acts: {
      0: all(crowd(2, 9), small),
      2: press("take"),
      4: drives(3),
      5: all(drives(0), askOut),
      7: press("take"),
      8: brings("tractor"),
      9: all(drives(9), askOut),
      10: askOut,
    },
  },
  {
    name: "out of a car at speed, and a tow truck",
    seconds: 30,
    acts: {
      1: standsBy(car),
      2: press("take"),
      4: drives(14),
      5: askOut,
      6: askOut,
      8: drives(0),
      10: standsBy(car),
      11: press("take"),
      13: askOut,
      28: asks("style", () => world.set({ style: "old" })),
    },
  },
  {
    name: "crashing with nobody to mind",
    settings: { crime: false },
    at: { x: 250, y: -350 },
    seconds: 20,
    acts: {
      1: standsBy(car),
      2: press("take"),
      3: standsBy(car, 0),
      4: all(behind, drives(8), happens("hurt", "crash", 3)),
      5: all(drives(0), happens("hurt", "crash", 45)),
      6: all(walker(3), walker(5)),
      9: standsBy(car),
      10: press("take"),
      11: all(happens("hurt", "crash", 45), happens("hurt", "shot", 1)),
      13: press("take"),
      14: asks("shot up", () => {
        for (let k = 0; k < 40; k += 1) happen("hurt", "shot", 1);
        return null;
      }),
    },
  },
  {
    name: "on the tram and the train",
    seconds: 8,
    acts: {
      0: crowd(3, 8),
      1: happens("took", "train"),
      2: asks("carried", ({ takes }) => {
        offered.carried = true;
        return takes.law.leaves();
      }),
      3: happens("took", "tram"),
      4: press("take"),
    },
  },
  {
    name: "a child in the road",
    age: "child",
    seconds: 14,
    acts: {
      0: brings("canoe"),
      1: inFrontOf(car, 6),
      5: inFrontOf(car, 4),
      9: inFrontOf(car, 5),
      12: press("take"),
    },
  },
  {
    name: "driving badly past the patrol",
    seconds: 24,
    acts: {
      0: parks("sedan", 1, 2),
      1: press("take"),
      2: all(byPolice, drives(25)),
      6: byPolice,
      8: drives(27, 0),
      10: byPolice,
      12: drives(25, Math.PI),
      14: byPolice,
      18: all(drives(30, 1.6), byPolice),
      22: drives(0),
    },
  },
  {
    name: "what is lent and what is refused",
    seconds: 20,
    acts: {
      0: lends("sedan", "#24456b"),
      2: lends("tractor", "#e8e9ea"),
      4: brings("canoe"),
      5: lends("jet", ""),
      7: press("take"),
      8: brings("sedan"),
      9: press("take"),
      11: press("take"),
      12: asks("sits", ({ body }) => {
        body.sits = {};
        return null;
      }),
      13: brings("sedan"),
      14: asks("rises", ({ body }) => {
        body.sits = null;
        return null;
      }),
      15: lends("helicopter", ""),
      17: press("take"),
      18: walker(2),
    },
  },
];
