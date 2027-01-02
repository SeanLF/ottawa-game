import { me, uni } from "../../base/core/runtime-globals.ts";
import type { Order, Person } from "./person.ts";
import { type Act, all, near, type Scene, walks } from "./replay-script.ts";
import type { Stage } from "./replay-stage.ts";

const ruled = (stage: Stage): void => {
  stage.crowd.rule({
    least: 40,
    begin: (people, dt) => stage.note("begins", [people.length, dt]),
    of: (p) => stage.orders.get(p) ?? null,
    pet: (d) => stage.pets.get(d) ?? null,
    placed: () => stage.note("ruled", stage.orders.size),
    shut: () => false,
  });
};
const orders =
  (many: number, make: (p: Person, k: number, stage: Stage) => Order | null): Act =>
  (stage) => {
    near(stage, many).forEach((p, k) => {
      const order = make(p, k, stage);
      if (order) stage.orders.set(p, order);
      else stage.orders.delete(p);
    });
  };
const toward = (p: Person): [number, number] => [(me.x - p.x) * 0.2, (me.y - p.y) * 0.2];
const VARIED: ((p: Person, k: number, stage: Stage) => Order)[] = [
  () => ({ act: "stand" }),
  (p) => ({ act: "walk", pace: 1.4, to: toward(p) }),
  () => ({ act: "jog", pace: 3.2, from: { x: me.x, y: me.y } }),
  () => ({ act: "walk", pace: 0.8, backs: true }),
  () => ({ act: "talk", since: uni.uT.value }),
  (p) => ({ act: "jog", pace: 2.8, to: toward(p), into: true }),
  () => ({ act: "lie", since: uni.uT.value, lies: true, ill: 0.6 }),
  () => ({ act: "squat", since: uni.uT.value - 1, keep: 60 }),
  () => ({ act: "stand", row: 3 }),
  () => ({ act: "sit", high: 0.5, keep: true }),
  () => ({ act: "walk", pace: 1.1, ill: 1 }),
  () => ({ act: "nobody taught this" }),
];

const rides = async (stage: Stage): Promise<void> => {
  await stage.crowd.learn("rider-1");
  const horse = await stage.crowd.beast("horse");
  const riders = near(stage, 99)
    .filter((p) => stage.crowd.nameOf(p).startsWith("Male_Adult"))
    .slice(0, 3);
  riders.forEach((p, k) => {
    stage.orders.set(p, { act: "horse", mount: { kind: horse }, keep: true, pace: [0, 1.6, 6][k] });
  });
  const [p] = near(stage, 1);
  stage.crowd.herd.push(
    { kind: horse, x: p.x + 2, y: p.y, z: 0, face: 0, bolts: { since: uni.uT.value, way: 1 } },
    { kind: horse, x: p.x - 3, y: p.y + 2, z: 0, face: 2, home: { x: p.x - 3, y: p.y + 2 } },
  );
};
const paced =
  (pace: number, turn: number): Act =>
  ({ orders: given }) => {
    for (const order of given.values())
      if (order.mount) Object.assign(order, { pace, to: [Math.cos(turn), Math.sin(turn)] });
  };
const petsAre =
  (
    order: (k: number) => { act: "stand" | "run" | "bite"; pace?: number; to?: [number, number]; gone?: boolean },
  ): Act =>
  ({ crowd, pets }) => {
    crowd.dogs().forEach((d, k) => {
      pets.set(d, order(k));
    });
  };

export const ORDERED: readonly Scene[] = [
  {
    name: "orders given and taken back",
    seconds: 26,
    hour: 11,
    date: 20,
    acts: {
      4: all(
        ruled,
        orders(36, (p, k, s) => VARIED[k % VARIED.length](p, k, s)),
      ),
      9: orders(36, (p, k, s) => VARIED[(k + 5) % VARIED.length](p, k, s)),
      13: orders(36, (p, k, s) => (k % 2 ? null : VARIED[(k + 1) % VARIED.length](p, k, s))),
      18: orders(36, (p, k) => (k % 3 ? null : { act: "walk", pace: 1.5, to: toward(p), gone: k % 2 === 0 })),
      22: ({ crowd, orders: given }) => {
        given.clear();
        crowd.rule(null);
      },
    },
  },
  {
    name: "horses, riders and loose ones",
    seconds: 24,
    acts: {
      3: all(ruled, rides),
      7: paced(3.5, 1),
      11: paced(16, 2.5),
      15: paced(0, 0),
      18: ({ ground }) => {
        ground.walls.push({ x: me.x + 2, y: me.y + 2, r: 3 });
      },
      19: paced(5, 4),
    },
  },
  {
    name: "dogs left and fetched back",
    seconds: 24,
    date: 20,
    hour: 10,
    each: walks(0.1, 0.1),
    acts: {
      5: all(ruled, (stage) => {
        const owners = stage.crowd.people.filter((p) => stage.crowd.parts.get(p)?.does.dog);
        stage.note("owners", owners.length);
        for (const p of owners) stage.orders.set(p, { act: "stand" });
      }),
      8: petsAre((k) => (k % 2 ? { act: "run", pace: 4, to: [1, 0] } : { act: "bite" })),
      12: ({ crowd, pets }) => {
        pets.clear();
        crowd.rule(null);
      },
      16: all(
        ruled,
        petsAre((k) => ({ act: "stand", gone: k % 2 === 0 })),
      ),
      19: walks(90, 40),
    },
  },
];
