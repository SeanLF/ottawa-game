import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { z } from "zod";
import { GRAVE } from "../../../play/police/war-memorial.ts";
import band from "../../parades/band.json" with { type: "json" };
import shows from "../firework-shows.json" with { type: "json" };
import plan from "./crowd-areas.json" with { type: "json" };
import { areas, inCrowd, offCrowd, rim, shutToday, thronged, today } from "./crowd-areas.ts";
import { aside, BODIES, DYES, LEAST, muchAt, packed, ROOM, shareAt, stepOf, unpacked, WORN, wornBy } from "./look.ts";

const point = z.tuple([z.number(), z.number()]),
  share = z.number().min(0).max(1);
test("every area is an outline or a street, and its hours rise from the opening to midnight", () => {
  z.strictObject({
    why: z.string(),
    days: z.array(point),
    memorial: z.number().min(25),
    lane: z.strictObject({ way: z.enum(Object.keys(band.ways) as [string]), half: z.number() }),
    areas: z.array(
      z
        .strictObject({
          id: z.string(),
          shut: z.boolean().optional(),
          outline: z.array(point).min(3).optional(),
          line: z.array(point).min(2).optional(),
          half: z.number().optional(),
          many: z.number().max(3),
          faces: point,
          mingles: share,
          hours: z.array(z.tuple([z.number(), share])).min(2),
        })
        .refine((a) => (a.outline === undefined) !== (a.line === undefined && a.half === undefined)),
    ),
  }).parse(plan);
  for (const { id, hours } of areas) {
    assert.ok(
      hours.every(([h], k) => !k || h > hours[k - 1][0]),
      id,
    );
    assert.deepEqual(
      [Math.round(hours[0][0]), hours.at(-1)![0]],
      [id === "hill" || id === "wellington" ? 11 : 10, 24],
      id,
    );
  }
});
test("the crowd is there from eleven, when the guard has left the lawn, to midnight and fullest at one o'clock on the Hill and at ten in the evening at LeBreton", () => {
  const at = (id: string, hour: number) => muchAt(areas.find((a) => a.id === id)!.hours, hour);
  assert.deepEqual([at("hill", 9.9), at("hill", 24.1)], [0, 0]);
  assert.equal(at("hill", 10.5), 0);
  for (let h = 11; h < 24; h += 0.25) {
    assert.ok(at("hill", h) > 0, `${h}`);
    assert.ok(at("hill", h) <= at("hill", 13));
    assert.ok(at("lebreton", h) <= at("lebreton", 22));
  }
});
test("whoever comes for the day, the jets or the fireworks stands in the middle of it, and only on that day", () => {
  Object.assign(today, { month: 7, day: 1 });
  for (const {
    name,
    see: [x, y],
  } of shows.found.filter(({ id }) => ["canada-day-hill", "snowbirds", "fireworks", "fireworks-point"].includes(id)))
    assert.ok(
      inCrowd(x, y) && [0, 1, 2, 3].every((k) => inCrowd(x + Math.cos(k * 1.57) * 12, y + Math.sin(k * 1.57) * 12)),
      name,
    );
  assert.ok(shutToday(-285, 200) && !shutToday(-1663, -523) && !inCrowd(GRAVE.x, GRAVE.y));
  assert.ok(!thronged(-160, 348), "nobody is in the way before they come");
  Object.assign(today, { out: true });
  assert.ok(thronged(-160, 348) && !thronged(GRAVE.x, GRAVE.y));
  Object.assign(today, { month: 7, day: 2, out: false });
  assert.ok(!inCrowd(-160, 348) && !shutToday(-285, 200));
  assert.equal(offCrowd(areas[0], -160, 348), 0);
});
test("four of five come in red or white, and the table keeps what somebody looks like", () => {
  const plain = DYES.filter((c) => {
    const [r, g, b] = [16, 8, 0].map((s) => (c >> s) & 255);
    return (r > 150 && g < 60 && b < 60) || Math.min(r, g, b) > 200;
  });
  assert.ok(plain.length / DYES.length >= 0.8);
  for (let k = 0; k < 300; k += 1) {
    const guest = {
        face: (((k * 7) % 64) / 64) * Math.PI * 2,
        dye: k % 16,
        leafed: k % 2 === 0,
        flag: k % 3 === 0,
        painted: k % 5 === 0,
        worn: k % WORN.length,
      },
      back = unpacked(packed(guest));
    assert.ok(packed(guest) < 65536);
    assert.ok(Math.abs(back.face - guest.face) < 1e-9);
    assert.deepEqual({ ...back, face: 0 }, { ...guest, face: 0 });
  }
  assert.ok(BODIES.length === 8);
});
test("nobody stands in his way, and they part without passing each other", () => {
  let last = 0;
  for (let far = 0.02; far < 4; far += 0.02) {
    const [x, y] = aside(10 + far, 5, { x: 10, y: 5 }),
      now = Math.hypot(x - 10, y - 5);
    assert.ok(now >= Math.min(LEAST, far) && now > last, `${far}`);
    assert.ok(far < ROOM || Math.abs(now - far) < 1e-9);
    last = now;
  }
});
test("nothing on wheels gets into the crowd: whoever drives in from anywhere meets the edge", () => {
  const edge = rim(),
    meets = (ax: number, ay: number, bx: number, by: number): boolean =>
      edge.some(([cx, cy, dx, dy]) => {
        const side = (px: number, py: number, qx: number, qy: number, x: number, y: number) =>
          Math.sign((qx - px) * (y - py) - (qy - py) * (x - px));
        return (
          side(ax, ay, bx, by, cx, cy) !== side(ax, ay, bx, by, dx, dy) &&
          side(cx, cy, dx, dy, ax, ay) !== side(cx, cy, dx, dy, bx, by)
        );
      });
  for (const [x, y] of [
    [-160, 348],
    [-285, 200],
    [-530, 57],
    [147, 350],
    [230, 142],
    [-1663, -523],
    [-88, 722],
    [215, 508],
  ]) {
    let open = 0;
    for (let k = 0; k < 72; k += 1) {
      const a = (k / 72) * Math.PI * 2;
      if (!meets(x + Math.cos(a) * 3000, y + Math.sin(a) * 3000, x, y)) open += 1;
    }
    assert.ok(open <= 1, `${x},${y}: ${open} ways in`);
  }
});
test("hats and flags are red and white, and three of five wear something", () => {
  assert.equal(
    WORN.reduce((n, w) => n + w.share, 0),
    100,
  );
  assert.ok(Array.from({ length: 1000 }, (_, k) => wornBy(k / 1000)).filter((w) => w > 0).length >= 600);
});
test("on a phone the far crowd is drawn by fewer, never by none, and does not flicker at an edge", () => {
  assert.equal(shareAt(60, 80), 1);
  assert.equal(stepOf(60, 80, 0.4), 1);
  let was = 1;
  for (let far = 0; far < 1500; far += 1) {
    const now = stepOf(far, 80, was);
    assert.ok(now >= 0.2 && now <= was, String(far));
    was = now;
  }
  assert.equal(was, 0.2);
  const at = stepOf(200, 80),
    back = stepOf(196, 80, at),
    again = stepOf(204, 80, back);
  assert.deepEqual([back, again], [at, at]);
  assert.equal(stepOf(1500, 1e9), 1);
});
test("every pose of the crowd that comes in millimetres is read through the one place that makes it metres", () => {
  const text = readFileSync(new URL("distant-crowd.ts", import.meta.url), "utf8");
  for (const pose of ["one", "two", "claps", "both", "films"]) {
    assert.ok(text.includes(`limbs("${pose}")`), pose);
    assert.ok(!text.includes(`>("${pose}"`), pose);
  }
});
