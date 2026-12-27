import assert from "node:assert/strict";
import { test } from "node:test";
import { CUTS, plagued, sewn, tailored } from "./clothes.ts";

const HORSE = CUTS.indexOf("hide"),
  COAT = CUTS.indexOf("sack");
const made = (cut: number) => {
  const s = { vertexShader: "", fragmentShader: "flat varying float vIll; uniform float uCut;" },
    m = { needsUpdate: false };
  tailored(s, cut, m);
  return { s, m };
};
test("a horse keeps its program when a plague begins, and always reads how dark its legs are; a person's is made anew", () => {
  const horse = made(HORSE),
    man = made(COAT),
    before = [sewn(HORSE), sewn(COAT)];
  assert.match(horse.s.fragmentShader, /flat varying float vIll;/);
  assert.match(man.s.fragmentShader, /const float vIll = 0\.0;/);
  plagued();
  assert.equal(sewn(HORSE), before[0]);
  assert.notEqual(sewn(COAT), before[1]);
  assert.deepEqual([horse.m.needsUpdate, man.m.needsUpdate], [false, true]);
});
