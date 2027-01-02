import assert from "node:assert/strict";
import { test } from "node:test";
import { rideFooting } from "./ride-footing.ts";

const ice = (present: boolean) => ({
  ice: present,
  dry: false,
  deck: false,
  paved: () => assert.fail("ice skates do not check paving"),
});

test("skates need more than a tenth of a second on ice and more than three tenths away from it", () => {
  const footing = rideFooting();
  footing.step("skates", 0.1, () => ice(true));
  assert.equal(footing.now, null);
  footing.step("skates", 0.01, () => ice(true));
  assert.equal(footing.now, "ice");
  footing.step("skates", 0.3, () => ice(false));
  assert.equal(footing.now, "ice");
  footing.step("skates", 0.01, () => ice(false));
  assert.equal(footing.now, null);
});

test("unloaded paving holds the pending change until the surface is known", () => {
  const footing = rideFooting(),
    rough = () => ({ ice: false, dry: true, deck: false, paved: () => "rough" as const });
  footing.step("inline", 0.06, rough);
  footing.step("inline", 1, () => ({ ...rough(), paved: () => undefined }));
  assert.equal(footing.now, null);
  footing.step("inline", 0.05, rough);
  assert.equal(footing.now, "rough");
});

test("walking clears the footing without sampling a surface", () => {
  const footing = rideFooting();
  footing.step("skates", 1, () => ice(true));
  assert.equal(footing.now, "ice");
  footing.step("walk", 0.1, () => assert.fail("walking does not check the skate surface"));
  assert.equal(footing.now, null);
});
