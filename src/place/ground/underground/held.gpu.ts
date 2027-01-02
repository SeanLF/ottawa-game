import { expect, test } from "vitest";
import { world } from "../../../base/core/world-settings.ts";
import { dig, held, part } from "./index.ts";

test("tunnel wall rows stay shared until builders add a tunnel or cut a doorway", () => {
  const sheet = { v: [], t: [] },
    wall = [0, 0, 0, 1, 64.2, 66, 4, 0, 0, 1, 64.2, 66, 8, 0, 0, 1, 64.2, 66],
    noStep = () => null;
  world.set({ style: "today" });
  const empty = held();
  dig({ passages: [{ ids: [], floor: sheet, roof: sheet, walls: [[2, wall]], gates: [], ways: [] }], ground: {} });
  const first = held();
  expect(first).not.toBe(empty);
  expect(first).toHaveLength(16);
  expect(held()).toBe(first);

  part(noStep, (x) => (x > 3 && x < 5 ? 64.5 : null));
  const open = held();
  expect(open).not.toBe(first);
  expect([open[2], open[8]]).toEqual([3, 5]);
  expect(held()).toBe(open);

  world.set({ style: "old" });
  expect(held()).toEqual([]);
  world.set({ style: "today" });
  expect(held()).toBe(open);
});
