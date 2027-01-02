import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import config from "./shapes.json" with { type: "json" };

const root = join(import.meta.dirname, "..", ".."),
  solid = new RegExp(`new (?:THREE\\.)?(?:${config.solids.join("|")})Geometry\\(`, "g"),
  shared = (path: string): boolean => config.shared.some(({ folder }) => path.startsWith(folder)),
  count = (text: string): number => text.match(solid)?.length ?? 0;

test("a solid is counted in each way it is written", () => {
  assert.equal(count("new THREE.BoxGeometry(1, 1, 1); new RoundedBoxGeometry(1, 1, 1)"), 2);
  assert.equal(count("new THREE.BufferGeometry(); new THREE.PlaneGeometry(1, 1)"), 0);
});
test("objects that build their own solids are only the known ones, which may only shrink", () => {
  const found = Object.fromEntries(
    globSync("src/**/*.{ts,tsx}", { cwd: root })
      .filter((path) => !/\.(test|gpu)\.tsx?$/.test(path) && !shared(path))
      .map((path) => [path, count(readFileSync(join(root, path), "utf8"))] as const)
      .filter(([, solids]) => solids > 0)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
  assert.deepEqual(
    found,
    config.known,
    "compose a new object from rows in src/base/contracts/things.json; after a removal, lower its number in shapes.json",
  );
});
