import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D } from "three";
import data from "./items.json" with { type: "json" };
import { type Exhibit } from "./items-layout.ts";
import { gather } from "./items-source.ts";
import { sources, sourceNames } from "./items-sources.ts";

const one = (id: string): Exhibit => ({
  id,
  name: id,
  kind: "bench",
  group: "Street furniture",
  source: "furniture",
  radius: 1,
  height: 1,
});

test("a failing source leaves the others standing and names itself", async () => {
  const got = await gather([
    { name: "good", list: async () => [one("good:1")], make: async () => new Object3D() },
    {
      name: "bad",
      list: async () => {
        throw new Error("boom");
      },
      make: async () => new Object3D(),
    },
    {
      name: "thrown",
      list: () => {
        throw new Error("now");
      },
      make: async () => new Object3D(),
    },
  ]);
  assert.deepEqual(
    got.exhibits.map(({ id }) => id),
    ["good:1"],
  );
  assert.deepEqual(got.failed, ["bad", "thrown"]);
});

test("every source has a group of its own in items.json", () => {
  const owned = new Set(data.groups.map((group) => "source" in group && group.source));
  for (const name of sourceNames) assert.ok(owned.has(name), name);
});

test("ids are unique over all sources", async () => {
  const all = (await Promise.all(sources.map((source) => source.list()))).flat();
  assert.ok(all.length > 0);
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
});

test("every listed exhibit has a maker", async () => {
  for (const source of sources) {
    assert.equal(typeof source.make, "function", source.name);
    for (const item of await source.list()) {
      assert.equal(typeof source.make, "function", `${source.name} ${item.id}`);
      assert.ok(item.id.startsWith(`${source.name}:`), `${source.name} ${item.id}`);
    }
  }
});
