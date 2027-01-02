import { standsFor } from "../../base/replay/stand-in.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Order, Person } from "../../life/people/person.ts";

type Rule = Parameters<Folk["minds"]>[0];
export type Walker = Person & { name: string; habit: string; told?: Order | null };

export const standIn = () => {
  const people: Walker[] = [],
    herd: Folk["herd"] = [],
    parts = new Map<Person, { shown: string; gait: { v: number } }>();
  let rule: Rule | null = null,
    made = 0;
  const alight = (name: string, at: Pick<Person, "x" | "y" | "z" | "face">, habit = "rider"): Walker => {
    made += 1;
    const p: Walker = {
      name,
      habit,
      kind: made % 8,
      x: at.x,
      y: at.y,
      z: at.z,
      face: at.face,
      size: 1,
      pace: 0,
      way: 0,
      forth: true,
      s: 0,
      side: 0,
      act: [],
      own: made,
    };
    people.push(p);
    parts.set(p, { shown: "walks", gait: { v: 0 } });
    return p;
  };
  const moves = (p: Walker, dt: number): void => {
    const order = rule?.of(p) ?? null,
      part = parts.get(p);
    p.told = order;
    const pace = order?.to ? (order.pace ?? 0) : 0;
    if (part) part.gait.v = pace;
    if (order?.to && pace) {
      const way = Math.atan2(order.to[1], order.to[0]);
      p.x += Math.cos(way) * pace * dt;
      p.y += Math.sin(way) * pace * dt;
      p.face = way;
    }
    if (order?.gone) people.splice(people.indexOf(p), 1);
  };
  const crowd = {
    people,
    herd,
    parts,
    alight,
    nameOf: (p: Walker) => p.name ?? "Male",
    child: (p: Walker) => p.name.startsWith("Child"),
    spared: (p: Walker) => p.name.startsWith("Child"),
    quiet: (p: Walker) => p.habit === "sits",
    limps: () => {},
    hire: async (body: string, suit: string) => `${body}-${suit}`,
    beast: async () => 3,
    learn: async () => {},
    minds: (to: Rule) => {
      rule = to;
    },
  };
  return {
    crowd: standsFor<Folk>(crowd),
    people,
    herd,
    alight,
    step: (dt: number): void => {
      for (const p of [...people]) moves(p, dt);
      rule?.placed?.();
    },
  };
};
export type StandIn = ReturnType<typeof standIn>;
