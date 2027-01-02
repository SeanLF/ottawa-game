export interface Range {
  view: unknown;
  hit: (body: Target, part: string, blow: unknown) => void;
  others: () => Target[];
  past: (from: readonly number[], way: readonly number[], reach: number) => void;
  town: { ground: (x: number, y: number) => number; street: () => unknown };
  spare: number;
  wild: boolean;
}
export interface Target {
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  wide?: number;
  head?: readonly number[];
  b: { own: number };
}
export type Shot = (range: Range, targets: readonly Target[]) => void;
export interface Held {
  up: boolean;
  aim: number;
  rounds: number | null;
  hits: number;
  spare?: number;
  id?: string;
}
const seen = ({ b, x, y, size, wide, head }: Target) => [b.own, x, y, size, wide, head];

export const standIns = () => {
  const arms = {
    log: [] as unknown[],
    say: (what: unknown): void => {
      arms.log.push(what);
    },
    held: { id: "pistol", up: true, aim: 0, rounds: 12, hits: 0, spare: 60 } as Held | null,
    left: { pistol: [72, 12] } as Record<string, [number, number]>,
    takes: true,
    shots: [] as Shot[],
    beacons: null as unknown,
    lights: { now: [] as unknown[], ring: null, close: false },
    gifts: [] as { x: number; y: number; gift: string }[],
    place: null as { x: number; y: number } | null,
    stock: { meal: [] as unknown[], mends: [] as unknown[], rounds: [] as unknown[] },
    kit: {
      meal: () => arms.stock.meal.shift() ?? null,
      mends: () => arms.stock.mends.shift() ?? null,
      rounds: () => arms.stock.rounds.shift() ?? null,
    },
    tins: () => ({
      most: 12,
      show: (all: { x: number; y: number; gift: string }[], t: number): void => {
        arms.gifts = all.map((one) => ({ ...one }));
        arms.say(["tins", t, arms.gifts]);
      },
      stow: () => arms.say("tins stowed"),
    }),
    marker: () => ({
      show: (at: { x: number; y: number } | null): void => {
        arms.place = at;
      },
      stop: () => arms.say("marker stops"),
    }),
    rack: (range: Range) => {
      arms.say(["rack", range.spare, range.wild, range.town.ground(1, 2), range.town.street()]);
      return {
        fetch: (id: string) => arms.say(["fetch", id]),
        state: () => arms.held && { ...arms.held },
        step: (dt: number, on: boolean, targets: readonly Target[], which: string) => {
          arms.say(["rack steps", dt, on, which, targets.map(seen), range.others().map(seen)]);
          const shot = on ? arms.shots.shift() : undefined;
          shot?.(range, targets);
          return { bang: shot !== undefined };
        },
        takes: () => arms.takes,
        gives: () => arms.say("rack is given rounds"),
        left: () => arms.left,
        stow: () => arms.say("rack stows"),
      };
    },
  };
  return arms;
};
export type StandIns = ReturnType<typeof standIns>;
