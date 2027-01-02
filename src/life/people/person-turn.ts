import type { aside } from "../../play/rides/dodge-rules.ts";
import type { Order, Part, Person, Rush } from "./person.ts";

export interface Turn {
  p: Person;
  part: Part | undefined;
  whole: number;
  dt: number;
  rain: number;
  rush: Rush | null;
  wasX: number;
  wasY: number;
  told: Order | null;
  order: Order | null;
  low: boolean;
  tied: boolean;
  lead: Person | undefined;
  flee: false | null | ReturnType<typeof aside>;
  holds: boolean;
}

export const blankTurn = (): Turn => ({
  p: {
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    face: 0,
    size: 1,
    pace: 0,
    way: 0,
    forth: true,
    s: 0,
    side: 0,
    act: [],
    own: 0,
  },
  part: undefined,
  whole: 0,
  dt: 0,
  rain: 0,
  rush: null,
  wasX: 0,
  wasY: 0,
  told: null,
  order: null,
  low: false,
  tied: false,
  lead: undefined,
  flee: false,
  holds: false,
});
