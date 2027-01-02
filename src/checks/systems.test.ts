import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { assembly, type Port } from "../base/core/system.ts";

const STUBS: Record<string, string> = {
  "../../place/street/daily-schedule/index.ts": "export const lure = () => null, nooks = () => null;",
  "../../place/sport/rinks/pool-layouts.ts": "export const inPool = () => false;",
};
registerHooks({
  resolve: (specifier, context, next) =>
    STUBS[specifier]
      ? { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, format: "module", shortCircuit: true }
      : next(specifier, context),
});
const [{ peopling }, { motoring }, { bussing }, people, traffic, city] = await Promise.all([
  import("../life/people/system.ts"),
  import("../life/traffic/system.ts"),
  import("../life/public-transport/system.ts"),
  import("../life/people/port.ts"),
  import("../life/traffic/system-ports.ts"),
  import("../place/ground/city-blocks/port.ts"),
]);

type World = Record<string, (...to: unknown[]) => unknown>;
const NAMES = ["crowd", "wheels", "buses"] as const;

const built = (give = true) => {
  const arrive = new Map<string, () => Promise<void>>(),
    worlds = new Map<string, World>(),
    stepped: string[] = [];
  const systems = assembly(<M>(name: string, _: number, make: () => Promise<M>) => {
    const it: { now: M | null } = { now: null };
    arrive.set(name, async () => {
      it.now = await make();
    });
    return it;
  });
  const empty = () => [],
    outside = <T>(to: Port<T>, it: unknown): void => {
      systems.give(to, it as T);
    };
  outside(city.ground, { at: () => null });
  if (give) outside(people.still, empty);
  outside(people.loads, empty);
  outside(people.signed, empty);
  outside(traffic.birds, empty);
  outside(traffic.others, empty);
  outside(traffic.loose, empty);
  outside(people.riding, () => null);
  outside(people.chill, () => 0);
  outside(people.uncovered, () => true);
  outside(traffic.takers, {});
  outside(traffic.driven, {});
  outside(traffic.swept, () => {});
  const made = (name: string, it: object) => (_: unknown, world: unknown) => {
    worlds.set(name, world as World);
    const step = () => stepped.push(name);
    return Promise.resolve({ step, ...it });
  };
  const list = [
    systems.add(peopling(made("crowd", { people: [], herd: [], alight: () => null }) as never, null as never)),
    systems.add(
      motoring(
        made("wheels", {
          rides: [],
          parked: [],
          stands: empty,
          posts: empty,
          lights: null,
          limit: () => null,
          dims: () => {},
        }) as never,
        null as never,
      ),
    ),
    systems.add(bussing(made("buses", { rides: [], posts: empty, offers: empty }) as never, null as never)),
  ] as const;
  return { systems, list, arrive, worlds, stepped };
};

const CALLS: Record<string, [string, unknown[]][]> = {
  crowd: [
    ["posts", [0, 0]],
    ["at", [0, 0]],
  ],
  wheels: [
    ["people", []],
    ["buses", []],
  ],
  buses: [
    ["crowd", []],
    ["cars", []],
    ["lights", []],
  ],
};

test("every need has a giver, and two givers of one thing are refused", () => {
  assert.doesNotThrow(() => built().systems.sealed());
  assert.throws(() => built(false).systems.sealed(), /which nobody gives/);
  assert.throws(() => built().systems.give(people.chill, () => 1), /two givers of chill/);
});

test("the streets, the people and the buses may arrive in any order and a frame still runs", async () => {
  for (let there = 0; there < 1 << NAMES.length; there += 1) {
    const { list, arrive, worlds, stepped } = built(),
      here = NAMES.filter((_, k) => there & (1 << k));
    for (const name of here) await arrive.get(name)?.();
    for (const { steps } of list) for (const step of steps) step.step({ calm: 0.016 } as never);
    assert.deepEqual(stepped.sort(), [...here].sort());
    for (const name of here)
      for (const [call, to] of CALLS[name])
        assert.doesNotThrow(() => worlds.get(name)?.[call](...to), `${name}.${call}`);
    const [crowd, wheels, buses] = list;
    assert.doesNotThrow(() => {
      crowd.port.people();
      crowd.port.herd();
      crowd.port.alight("a", { x: 0, y: 0, z: 0, face: 0 });
      wheels.port.rides();
      wheels.port.posts(0, 0);
      wheels.port.limit(0, 0);
      wheels.port.dims([]);
      buses.port.offers(0, 0);
    });
  }
});
