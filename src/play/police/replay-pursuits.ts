import { me } from "../../base/core/runtime-globals.ts";
import { glass } from "../drinking/drink-state.ts";
import { shelf } from "./garage-storage.ts";
import {
  ahead,
  all,
  asks,
  crowd,
  did,
  drives,
  happens,
  horseBy,
  moves,
  parks,
  press,
  type Scene,
  standsBy,
  walker,
} from "./replay-script.ts";

const takesACar = (second: number): Scene["acts"] => ({
  0: parks("sedan", 1, 2),
  [second]: press("take"),
});
const flees = all(
  asks("fled far", ({ body }) => {
    body.speed = 0;
    Object.assign(me, { x: me.x + 420, y: me.y - 300 });
    return [me.x, me.y];
  }),
);
const borrows = (model: string | null, lends?: { model: string; paint: string }) =>
  asks("shelf", () => {
    shelf.asks = model;
    shelf.lends = lends ?? null;
    return model;
  });

export const FLEEING: readonly Scene[] = [
  {
    name: "wanted up to five, then hidden until they give up",
    seconds: 36,
    acts: {
      0: all(crowd(4, 14), crowd(8, 44), did("sign", true)),
      3: did("ran", true),
      6: did("killed", true),
      9: did("killed", true),
      16: drives(12, 0),
      20: drives(0),
      22: flees,
      26: asks("eased", ({ takes }) => takes.law.eases(2)),
      30: asks("eased", ({ takes }) => takes.law.eases(9)),
    },
  },
  {
    name: "arrest on foot and an apology",
    seconds: 36,
    acts: {
      0: all(crowd(3, 5), crowd(6, 42), did("killed", true)),
      31: press("sorry"),
      34: walker(3),
    },
  },
  {
    name: "arrest in a stolen car and jail",
    seconds: 36,
    acts: {
      ...takesACar(1),
      2: all(crowd(6, 42), did("killed", true)),
      31: press("jail"),
      33: press("jail"),
    },
  },
  {
    name: "the old city, mounted officers, and one of their horses",
    style: "old",
    seconds: 30,
    acts: {
      0: all(crowd(8, 12), did("horse", true), did("killed", true)),
      11: all(moves(-100, 360), drives(0)),
      14: press("take"),
      18: drives(8),
      22: drives(0),
      24: press("take"),
      27: asks("unhorsed", ({ takes }) => {
        const rider = takes.law.riders()[0];
        if (rider) Object.assign(me, { x: rider.x + 1, y: rider.y });
        return takes.law.riders().length;
      }),
      28: press("take"),
    },
  },
  {
    name: "ramming a crowd, horses and riders",
    seconds: 22,
    acts: {
      ...takesACar(1),
      3: all(crowd(9, 6), horseBy(22, 1), walker(30, 0, "Child-walker"), walker(34, 0, "Male-sits", "sits")),
      4: drives(12),
      8: all(drives(4), crowd(3, 3)),
      11: all(
        drives(0),
        standsBy((r) => r.fleet === "bikes" && !!r.rider, 2),
      ),
      12: asks("at the cyclist", ({ body }) => {
        const way = body.face;
        Object.assign(me, { x: me.x - Math.cos(way) * 2, y: me.y - Math.sin(way) * 2 });
        body.speed = 6;
        return way;
      }),
      15: all(drives(16), crowd(6, 8)),
      20: drives(0),
    },
  },
  {
    name: "a wreck burns",
    seconds: 26,
    acts: {
      ...takesACar(1),
      3: happens("hurt", "shot", 5),
      4: happens("hurt", "crash", 20),
      5: happens("hurt", "crash", 30),
      6: happens("hurt", "crash", 40),
      7: all(walker(6), walker(9)),
      14: asks("by the fire", ({ takes }) => takes.help && me.x),
    },
  },
  {
    name: "what the crowd and the street ask of him",
    seconds: 16,
    acts: {
      0: crowd(3, 10),
      1: walker(2),
      3: asks("rolled", ({ takes, folk }) => {
        const p = folk.people.at(-1);
        return p && [takes.rolled(p, { x: p.x - 1, y: p.y }, 1.2, 6, 0), takes.high(p), takes.rises(p)];
      }),
      4: parks("sedan", 1, 2, { driver: 2 }),
      5: press("take"),
      7: asks("spills", ({ takes }) => takes.spills(3, 1, 2)),
      8: asks("thrown", ({ takes }) => takes.thrownOut(3, 1, 8)),
      9: asks("tipped", ({ takes, town }) => {
        const r = town.t.rides.find((o) => o.rider);
        return r && [takes.tipped(r, 4, 0), takes.drives(r), takes.tipped({}, 1, 1)];
      }),
      11: asks("his", ({ takes }) => [
        takes.his({ model: "motorcycle", paint: "#303133", ...ahead({ body: { face: 0 } }, 3), face: 0 }),
        takes.body("car"),
        takes.body(null),
        takes.enlist,
      ]),
    },
  },
  {
    name: "rides brought from the wheel",
    seconds: 14,
    acts: {
      1: borrows("sedan", { model: "sedan", paint: "#7d1f1d" }),
      3: press("take"),
      5: borrows("motorcycle", { model: "motorcycle", paint: "#303133" }),
      7: borrows("canoe", { model: "canoe", paint: "" }),
      8: borrows("sedan", { model: "sedan", paint: "#24456b" }),
      10: borrows("helicopter", { model: "helicopter", paint: "" }),
      12: press("take"),
    },
  },
  {
    name: "a drink too many behind the wheel",
    seconds: 20,
    acts: {
      ...takesACar(1),
      2: asks("drinks", () => glass.set({ ...glass.get(), had: 4 })),
      4: drives(8),
      8: drives(24),
      13: drives(0),
      15: asks("sobers", () => glass.set({ ...glass.get(), had: 0 })),
      16: press("take"),
    },
  },
  {
    name: "a toddler lifts a car",
    age: "toddler",
    seconds: 10,
    acts: {
      0: parks("sedan", 2, 0),
      2: press("take"),
      5: drives(0),
      6: press("take"),
      8: press("take"),
    },
  },
  {
    name: "shooting back at officers",
    seconds: 30,
    acts: {
      0: all(crowd(8, 10), did("killed", true), did("shot", true)),
      4: press("draw"),
      6: press("fire"),
      12: press("fire"),
      18: press("fire"),
    },
  },
];
