import { standsFor } from "../../../base/replay/stand-in.ts";
import type { Dog, Folk, Order, Person, PetOrder } from "../../../life/people/person.ts";

export type Walker = Person & { name: string; told?: Order | null };
export type Hound = Dog & { told?: PetOrder | null };
interface Part {
  shown: string;
  habit: string;
  lead?: Person;
}
interface Rule {
  begin: (people: Person[], dt: number) => void;
  of: (p: Person) => Order | null;
  pet: (d: Dog) => PetOrder | null;
  least: number;
}
type Free = (x: number, y: number) => boolean;

export const folk = (free: Free) => {
  const people: Walker[] = [],
    hounds: Hound[] = [],
    parts = new Map<Person, Part>();
  let rule: Rule | null = null,
    made = 0;
  const alight = (name: string, at: Pick<Person, "x" | "y" | "z" | "face">, habit = "walker"): Walker => {
    made += 1;
    const p: Walker = {
      name,
      kind: made % 8,
      x: at.x,
      y: at.y,
      z: at.z,
      face: at.face,
      size: name.startsWith("Child") ? 0.8 : 1,
      pace: 0,
      way: 0,
      forth: true,
      s: 0,
      side: 0,
      act: [],
      own: made + 0.137 * made,
    };
    people.push(p);
    parts.set(p, { shown: "walks", habit });
    return p;
  };
  const fetches = (x: number, y: number): Hound => {
    made += 1;
    const d: Hound = { x, y, z: 0, face: 0, breed: made % 3, own: made + 0.271 * made, size: 1, act: "stand" };
    hounds.push(d);
    return d;
  };
  const moves = (one: { x: number; y: number; face: number }, order: Order | PetOrder, dt: number): void => {
    if (!order.to) return;
    const way = Math.atan2(order.to[1], order.to[0]),
      pace = order.pace ?? 0,
      x = one.x + Math.cos(way) * pace * dt,
      y = one.y + Math.sin(way) * pace * dt;
    one.face = way;
    if (free(x, y) || ("into" in order && order.into)) {
      one.x = x;
      one.y = y;
    }
  };
  const obeys = <T extends { x: number; y: number; face: number; told?: unknown }>(
    all: T[],
    one: T,
    order: Order | PetOrder | null,
    dt: number,
  ): void => {
    one.told = order;
    if (order) moves(one, order, dt);
    if (order?.gone) all.splice(all.indexOf(one), 1);
  };
  const crowd = {
    people,
    parts,
    alight,
    dogs: () => hounds,
    nameOf: (p: Walker) => p.name,
    child: (p: Walker) => p.name.startsWith("Child"),
    spared: (p: Walker) => p.name.startsWith("Child_Male"),
    learn: async () => {},
    rule: (to: Rule | null) => {
      rule = to;
    },
  };
  return {
    crowd: standsFor<Folk>(crowd),
    people,
    hounds,
    parts,
    alight,
    fetches,
    least: () => rule?.least ?? null,
    step: (dt: number): void => {
      rule?.begin(people, dt);
      for (const p of [...people]) obeys(people, p, rule?.of(p) ?? null, dt);
      for (const d of [...hounds]) obeys(hounds, d, rule?.pet(d) ?? null, dt);
    },
  };
};
export type Company = ReturnType<typeof folk>;
