import assert from "node:assert/strict";
import { test } from "node:test";
import feats from "../../play/achievements/feats.json" with { type: "json" };
import heckles from "../../play/achievements/heckles.json" with { type: "json" };
import { ram, WRECK, wears } from "../../play/police/ram.ts";
import skills from "../../play/skills/skills.json" with { type: "json" };
import { type Blast, burnt, bursts, ignites, leaves, over, piece, quakes, row, sooted } from "./crash-explosions.ts";

const at = (into: Blast["into"], z = 10): Blast => ({
    x: 0,
    y: 0,
    z,
    floor: 0,
    t: 0,
    face: 0,
    v: 90,
    into,
    size: 1,
    kind: 0,
    coat: 0,
  }),
  all = Array.from({ length: row.pieces }, (_, k) => k);
test("fast it blows up, slowly it only breaks, and a landing that holds does neither", () => {
  assert.ok(bursts(85, true));
  assert.ok(bursts(-30, true));
  assert.ok(!bursts(8, true));
  assert.ok(!bursts(85, false));
});
test("off a wall every piece falls back outside, none goes into the house", () => {
  for (const k of all) {
    const [vx, vy] = leaves(k, at("wall"));
    assert.ok(vx < 0 && Number.isFinite(vy), `${k}: ${vx}`);
  }
});
test("the pieces fly, come down on the ground and stay there", () => {
  for (const into of ["wall", "ground", "water"] as const)
    for (const k of all) {
      let high = 0;
      for (let t = 0; t < 14; t += 0.05) {
        const p = piece(k, at(into), t);
        assert.ok(p.z >= -1e-6, `${into} ${k} at ${t}: ${p.z}`);
        high = Math.max(high, p.z);
      }
      const end = piece(k, at(into), 14),
        later = piece(k, at(into), 40);
      assert.ok(high > 10 && end.lies && end.z < 1e-6 && Math.hypot(end.x, end.y) < 260);
      assert.deepEqual({ ...later }, { ...end });
    }
});
test("near it the picture shakes at once and hard, far away later and hardly", () => {
  assert.ok(quakes(20, 0.1) > 0.9);
  assert.equal(quakes(700, 1), 0);
  assert.ok(quakes(700, 2.1) > 0 && quakes(700, 2.1) < 0.1);
  assert.equal(quakes(20, 5), 0);
});
test("after a while nothing is left of it", () => {
  assert.ok(!over(row.smokes));
  assert.ok(over(row.lies + 1));
});
test("the soot is on the wall he met, faces him, goes on over its pieces and stays inside the house", () => {
  const walls = [20, -30, 20, 2, 20, 6, 20, 2.1, 26, -30, 26, 30, -5, -9, -5, 9],
    from = [{ x: 0, y: 4, z: 30, face: 0 }],
    on = sooted(walls, from, 1, 0, () => 24, 5)!;
  assert.equal(on.x, 20);
  assert.ok(
    on.wide > 12 && on.y + on.wide / 2 <= 6 + 1e-9 && on.z + on.high / 2 <= 24,
    `${on.wide} m at ${on.y}, ${on.z}`,
  );
  assert.ok(on.out![0] < -0.99);
  assert.equal(
    sooted(walls, [{ ...from[0], face: Math.PI / 2 }], 1, 0, () => 24, 5),
    null,
    "he flew along it",
  );
  assert.equal(
    sooted(walls, from, 1, 0, () => 0, 5),
    null,
    "no roof behind it",
  );
});
test("nobody is rewarded or teased for it: no feat, no joke and no skill hears of a plane that blew up", () => {
  const all = JSON.stringify([feats, heckles, skills]);
  for (const event of ["blown", "burst", "singed"]) assert.ok(!all.includes(`"event":"${event}"`), event);
});
test("a car or a motorcycle burns only after a blow that wrecks it at once, never at 50 or 100 km/h", () => {
  for (const kmh of [0, 30, 50, 80, 100, 115]) assert.ok(!ignites(kmh / 3.6), `${kmh}`);
  for (const kmh of [126, 160, 172]) {
    assert.ok(ignites(kmh / 3.6), `${kmh}`);
    assert.ok(wears("motor", kmh / 3.6) >= WRECK, `${kmh} ${ram.worn.motor.each}`);
  }
  assert.ok(!burnt(5) && !burnt(row.burns) && burnt(row.burns + 9));
});
