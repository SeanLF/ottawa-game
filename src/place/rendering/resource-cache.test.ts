import assert from "node:assert/strict";
import test from "node:test";
import { owned } from "./resource-cache.ts";

test("each dropped scene disposes its resources once", () => {
  let made = 0,
    disposed = 0;
  const cache = owned<object, { dispose: () => void }>(),
    make = () => {
      made += 1;
      return {
        dispose: () => {
          disposed += 1;
        },
      };
    };
  const scenes = Array.from({ length: 5 }, () => ({}));
  for (const scene of scenes) assert.equal(cache.get(scene, make), cache.get(scene, make));
  cache.drop({});
  for (const scene of scenes) {
    cache.drop(scene);
    cache.drop(scene);
  }
  assert.deepEqual({ made, disposed }, { made: 5, disposed: 5 });
  cache.get(scenes[0], make);
  cache.drop(scenes[0]);
  assert.deepEqual({ made, disposed }, { made: 6, disposed: 6 });
});
