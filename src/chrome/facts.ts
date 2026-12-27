import { isGun, guns } from "../games/zombies/guns.ts";
import { blades, isBlade } from "../melee/blades.ts";
import flyers from "../fly/flyers.json" with { type: "json" };
import rides from "../player/rides.json" with { type: "json" };
import type { Slot } from "../wheel/slots.ts";

/** One bar in the menu: its name, how full it is from 0 to 1, and the number beside it. */
export interface Fact {
  says: string;
  share: number;
  text: string;
}
const KMH = 3.6,
  arms = Object.values(guns),
  swung = Object.values(blades),
  most = (all: number[]) => Math.max(...all);
const ridden = Object.entries(rides).flatMap(([id, r]) =>
    "hurry" in r && !("found" in r)
      ? [
          {
            id,
            top: r.hurry,
            push: "push" in r ? Number(r.push) : (r.gain ?? 0),
            tight: "tight" in r ? Number(r.tight) : 1,
          },
        ]
      : [],
  ),
  flown = Object.entries(flyers);
const bar = (says: string, value: number, top: number, text = "", bends = 1): Fact => ({
  says,
  share: Math.min(1, value / top) ** bends,
  text,
});
/** What a thing can do, read from the same numbers the game uses, so the menu cannot tell a lie. */
export const factsOf = ({ hand, set }: Pick<Slot, "hand" | "set">): Fact[] => {
  if (hand && isGun(hand)) {
    const g = guns[hand];
    return [
      bar("Power", g.blow * g.pellets, most(arms.map((a) => a.blow * a.pellets)), "", 0.6),
      bar("Range", g.reaches, most(arms.map((a) => a.reaches)), `${g.reaches} m`, 0.5),
      bar(
        "Speed",
        1 / g.every,
        most(arms.map((a) => 1 / a.every)),
        g.every < 1 ? `${Math.round(1 / g.every)} a second` : "1 a second",
        0.6,
      ),
      bar("Rounds", g.rounds, most(arms.map((a) => a.rounds)), String(g.rounds), 0.6),
    ];
  }
  if (hand && isBlade(hand)) {
    const b = blades[hand];
    return [
      bar("Push", b.push, most(swung.map((a) => a.push))),
      bar("Reach", b.reaches, most(swung.map((a) => a.reaches)), `${b.reaches} m`),
      bar("Speed", 1 / b.next, most(swung.map((a) => 1 / a.next)), `${Math.round(1 / b.next)} a second`),
      bar("At once", b.most, most(swung.map((a) => a.most)), `${b.most} people`),
    ];
  }
  const r = ridden.find((one) => one.id === set?.ride);
  if (r)
    return [
      bar("Top speed", r.top, most(ridden.map((a) => a.top)), `${Math.round(r.top * KMH)} km/h`, 0.7),
      bar("Pick-up", r.push, most(ridden.map((a) => a.push))),
      bar("Turning", 1 / Math.max(r.tight, 0.5), most(ridden.map((a) => 1 / Math.max(a.tight, 0.5)))),
    ];
  const f = flown.find(([id]) => id === set?.fly)?.[1];
  return f
    ? [
        bar("Speed", f.pace, most(flown.map(([, a]) => a.pace))),
        bar("Pick-up", f.gain, most(flown.map(([, a]) => a.gain))),
        bar("Stops", f.ease, most(flown.map(([, a]) => a.ease))),
      ]
    : [];
};
