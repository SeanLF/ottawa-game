import { me, uni } from "../../base/core/runtime-globals.ts";
import { world as town } from "../../base/core/world-settings.ts";
import type { Dogs } from "./dogs.ts";
import type { Dog, Order, Person, Rule } from "./person.ts";
import type { Props } from "./props.ts";
import type { Moment } from "./time-jump.ts";

export interface CrowdState {
  looked: number[];
  dressing: boolean;
  learning: number;
  filled: number;
  turned: boolean;
  gx: number;
  gy: number;
  self: Person | null;
  headed: number;
  frame: number;
  goods: Props | null;
  pack: Dogs | null;
  rule: Rule | null;
  street: Rule | null;
  lays: (p: Person, order: Order | null) => Order | null;
  most: number;
  total: number;
  share: number;
  when: string;
  since: number;
  was: Moment;
  strays: Set<Dog>;
  guests: WeakSet<Person>;
}

export const startState = (): CrowdState => ({
  looked: [1e9, 1e9],
  dressing: false,
  learning: 0,
  filled: 0,
  turned: false,
  gx: 0,
  gy: 0,
  self: null,
  headed: 0,
  frame: 0,
  goods: null,
  pack: null,
  rule: null,
  street: null,
  lays: (_, order) => order,
  most: 1,
  total: 0,
  share: 0,
  when: "",
  since: uni.uT.value,
  was: { x: me.x, y: me.y, hour: town.get().hour, month: town.get().month },
  strays: new Set<Dog>(),
  guests: new WeakSet<Person>(),
});
