import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import models from "../placed/models.json" with { type: "json" };
import { carvings } from "./ice/carvings.mjs";
import rows from "./events.json" with { type: "json" };
import kitchens from "./ribs/crews.json" with { type: "json" };
import { cloths, FACE, type Plan } from "./ribs/face.ts";
import laid from "./laid.json" with { type: "json" };
import sky from "./shows.json" with { type: "json" };
import { TEAMS } from "./teams.ts";
import { isHill } from "./slides/hill.ts";
import { isTug } from "./tug/match.ts";
import { all, attends, awaits, covers, named, on, soon, when } from "./on.ts";

const { crews } = kitchens;
const metres = z.number(),
  spot = z.tuple([metres, metres]),
  city = z.enum(["today", "solarpunk", "both"]);
const piece = z.union([
  z.strictObject({
    model: z.enum(["lights", "bunting", "bunting_red"]),
    from: metres,
    to: metres,
    every: z.number().min(3),
    tilt: z.number(),
  }),
  z.strictObject({ model: z.string(), at: spot, face: z.number() }),
  z.strictObject({
    model: z.string(),
    rows: z.array(metres).min(1),
    seats: z.int().min(1),
    every: z.number().min(0.7),
    face: z.number(),
  }),
  z.strictObject({
    crowd: z.int().min(1).max(80),
    between: spot,
    half: metres,
    mingles: z.boolean().optional(),
    leaves: metres.optional(),
    paved: z.boolean().optional(),
    aside: metres.optional(),
    lively: z.boolean().optional(),
  }),
  z.strictObject({ band: spot }),
  z.strictObject({
    group: z.int().min(3).max(14),
    at: spot,
    team: z
      .int()
      .min(0)
      .max(TEAMS.length - 1),
  }),
  z.strictObject({ flags: z.tuple([spot, spot]), every: z.number().min(5) }),
]);
const shape = z.array(
  z.strictObject({
    id: z.string().regex(/^[a-z-]+$/),
    name: z.string().max(48),
    also: z.string(),
    city,
    months: z.array(z.int().min(1).max(12)).min(1),
    days: z
      .array(z.tuple([z.int().min(1).max(12), z.int().min(1).max(31)]))
      .min(1)
      .optional(),
    red: z.boolean().optional(),
    grass: z.boolean().optional(),
    at: z.number().min(0).max(26).optional(),
    shirts: z.int().min(2).max(TEAMS.length).optional(),
    hours: z.tuple([z.number().min(0).max(24), z.number().max(30)]).refine(([a, b]) => b > a, "closes before it opens"),
    line: z.tuple([spot, spot]),
    half: z.number().min(2),
    see: z.tuple([
      metres,
      metres,
      z
        .number()
        .min(-Math.PI)
        .max(2 * Math.PI),
    ]),
    free: z.array(z.tuple([metres, metres, z.number()])),
    carpets: z.array(z.tuple([metres, metres, z.number().min(0).max(1)])),
    pieces: z.array(piece).min(1),
    sources: z.array(z.string().includes("https://")).min(1),
  }),
);
const hangs = (model: string): boolean => /^(lights|bunting)_/.test(model);
const plans = Object.entries(laid) as unknown as [
  string,
  {
    pieces: [string, number, number, number, unknown][];
    people: [number, number, number, string][];
    flags?: [number, number][];
  },
][];
/** The War Memorial with the Tomb of the Unknown Soldier: x, y and the ground around it that stays quiet. */
const QUIET = [
  [95.5, 375.5, 45],
  [102.2, 363.4, 45],
];

test("every event says when and where it is, and who told us", () => {
  shape.parse(rows);
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
});
test("lights on Sparks Street are found while they are on, not at night after closing and not in July", () => {
  const found = on(12, 21, "today").find((e) => e.id === "sparks-lights");
  assert.equal(found?.until, 23);
  assert.ok(!on(12, 23.5, "today").some((e) => e.id === "sparks-lights"));
  assert.ok(!on(7, 21, "today").some((e) => e.id === "sparks-lights"));
});
test("ribs are on Sparks Street until eight in June, and the band plays in the park the same evening", () => {
  assert.deepEqual(
    on(6, 18, "solarpunk").map((e) => [e.id, e.until]),
    [
      ["sparks-ribs", 20],
      ["park-jazz", 24],
    ],
  );
  assert.deepEqual(
    on(6, 22, "today").map((e) => e.id),
    ["park-jazz"],
  );
});
test("something is on in every month that has a festival", () => {
  const evenings: [month: number, id: string][] = [
    [2, "park-ice"],
    [5, "lake-tulips"],
    [5, "sparks-ribs"],
    [6, "park-jazz"],
    [7, "lebreton-blues"],
    [11, "sparks-lights"],
    [12, "sparks-lights"],
  ];
  for (const [month, id] of evenings)
    for (const style of ["today", "solarpunk"] as const)
      assert.ok(
        on(month, 18, style).some((e) => e.id === id),
        `${id} in month ${month}, ${style}`,
      );
});
test("whoever follows the pin stands in front of the event and looks at it", () => {
  for (const e of all) {
    const [x, y, look] = e.see,
      /** A concert on the ground of a festival has its stage from there. */ here = plans.filter(
        ([id]) =>
          id === e.id ||
          all.some((o) => o.id === id && String(o.line) === String(e.line) && String(e.days) !== String(o.days)),
      ),
      ahead = here
        .flatMap(([, plan]) => [
          ...plan.pieces.filter(([model]) => !hangs(model)).map(([, a, b]) => [a, b]),
          ...(plan.flags ?? []),
        ])
        .map(([a, b]) => ({
          far: Math.hypot(a - x, b - y),
          off: Math.abs(
            Math.atan2(Math.sin(Math.atan2(b - y, a - x) - look), Math.cos(Math.atan2(b - y, a - x) - look)),
          ),
        }));
    assert.ok(
      ahead.every((p) => p.far >= 4),
      `${e.id}: a piece stands on the visitor`,
    );
    assert.ok(
      ahead.some((p) => p.far >= 9 && p.far < 40 && p.off < 0.35),
      `${e.id}: nothing to see from the pin`,
    );
  }
});
test("pieces are known models, keep clear of works of art and stay away from the War Memorial", () => {
  for (const [id, { pieces, people, flags = [] }] of plans) {
    const event = rows.find((e) => e.id === id);
    assert.ok(event, `${id} is laid out but not in the table`);
    for (const [model, x, y] of pieces) {
      assert.ok(
        model in models || isHill(model) || isTug(model) || Object.hasOwn(carvings, model.replace("carved_", "")),
        model,
      );
      if (!hangs(model))
        for (const [a, b, r] of event.free)
          assert.ok(Math.hypot(a - x, b - y) >= r, `${id}: ${model} at ${x}, ${y} stands on a work of art`);
      for (const [a, b, r] of QUIET) assert.ok(Math.hypot(a - x, b - y) >= r, `${id}: ${model} at the War Memorial`);
    }
    for (const [x, y] of [...people, ...flags])
      for (const [a, b, r] of QUIET) assert.ok(Math.hypot(a - x, b - y) >= r, `${id}: people at the War Memorial`);
  }
  assert.deepEqual(plans.map(([id]) => id).sort(), rows.map((e) => e.id).sort());
});
test("on 1 July Canada Day has the ground of the Bluesfest, and on 2 July it is gone", () => {
  const ids = (day: number): string[] => on(7, 18, "today", day).map((e) => e.id);
  assert.deepEqual(ids(1), ["canada-day", "hill-canada", "sparks-canada", "george-market"]);
  assert.deepEqual(ids(2), ["lebreton-blues", "george-market"]);
});
test("a rib stand leaves four metres to walk, covers no work of art and has cloths of its own", () => {
  const walls = Object.entries(laid).flatMap(([id, { pieces }]) =>
    pieces.filter(([m]) => String(m).startsWith("ribs_")).map((p) => ({ id, p, crew: String(p[0]).slice(5) })),
  );
  assert.equal(walls.filter((w) => w.id === "sparks-ribs").length, crews.length);
  for (const {
    id,
    p: [, x, y, turn],
    crew,
  } of walls) {
    const of = (a: number, b: number): [number, number] => [
        (a - Number(x)) * Math.cos(Number(turn)) + (b - Number(y)) * Math.sin(Number(turn)),
        (b - Number(y)) * Math.cos(Number(turn)) - (a - Number(x)) * Math.sin(Number(turn)),
      ],
      far = ([ahead, along]: [number, number]): number =>
        Math.hypot(Math.max(0, Math.abs(ahead) - 2.3), Math.max(0, Math.abs(along) - 6));
    assert.ok(
      crews.some((c) => c.id === crew),
      crew,
    );
    for (const [a, b, r] of rows.find((e) => e.id === id)!.free)
      assert.ok(far(of(a, b)) > r / 2, `${crew} stands before a work of art`);
    for (const [m, a, b] of laid[id as keyof typeof laid].pieces)
      if (String(m).startsWith("table_")) {
        const [ahead, along] = of(Number(a), Number(b));
        assert.ok(
          ahead < 0 || Math.abs(along) > 7 || ahead > 2.4 + 4 * 0.9,
          `${crew}: a table ${ahead.toFixed(1)} m ahead`,
        );
      }
  }
  for (const { plan } of crews) {
    const all = cloths(plan as Plan);
    for (const {
      at: [x, y, w, h],
      sort,
    } of all) {
      assert.ok(x >= 0 && y >= 0 && x + w <= FACE.wide + 0.001 && y + h <= FACE.tall + 0.001, `${plan} ${sort}`);
      for (const {
        at: [a, b, p, q],
      } of all)
        assert.ok(
          (a === x && b === y) || a >= x + w - 0.001 || a + p <= x + 0.001 || b >= y + h - 0.001 || b + q <= y + 0.001,
          `${plan}: two cloths over each other`,
        );
    }
  }
});
test("vendors stand beside George Street from May to October by day, not in winter or at night", () => {
  const there = (month: number, hour: number): boolean =>
    on(month, hour, "today").some((e) => e.id === "george-market");
  assert.deepEqual([there(5, 12), there(10, 18), there(7, 20), there(12, 12)], [true, true, false, false]);
  assert.ok(!on(7, 12, "solarpunk").some((e) => e.id === "george-market"));
});
test("the ground of an event is taken in its months only", () => {
  assert.equal(covers(-145, 189, 12, "today")?.id, "sparks-lights");
  assert.equal(covers(-145, 189, 8, "today"), null);
  assert.equal(covers(-145, 260, 12, "today"), null);
});

test("whoever picks a festival comes in its month while it is open", () => {
  for (const e of all)
    for (const month of [1, 4, 7, 10])
      for (const hour of [3, 13, 22]) {
        const to = when(e, month, hour) ?? { month, hour };
        assert.ok(e.months.includes(to.month), `${e.name}: month ${to.month}`);
        assert.ok(
          on(to.month, to.hour, "today", "day" in to ? to.day : null).some((o) => o.id === e.id),
          `${e.name} is shut at ${to.hour}`,
        );
      }
});
test("in every month the search names a festival, this month's first", () => {
  assert.deepEqual(
    soon(7).map((e) => e.name),
    [
      "Canada Day",
      "Snowbirds",
      "Fireworks, Major's Hill Park",
      "Fireworks, LeBreton Flats",
      "Pipe Band",
      "Parliament Light Show",
      "Changing of the Guard",
      "Bluesfest",
      "George Street Market",
    ],
  );
  assert.deepEqual(
    soon(8).map((e) => e.name),
    ["Pipe Band", "Parliament Light Show", "Changing of the Guard", "George Street Market"],
  );
  assert.deepEqual(
    soon(9).map((e) => e.name),
    ["101 Week", "101 Week Concert", "George Street Market"],
  );
  assert.deepEqual(
    soon(10).map((e) => e.name),
    ["George Street Market"],
  );
});
test("whoever picks the Snowbirds in December stands on the Hill on 1 July, a moment after they take off", () => {
  const show = named.find((e) => e.id === "snowbirds"),
    then = show && when(show, 12, 10);
  assert.deepEqual([then?.month, then?.day], [7, 1]);
  assert.ok(then && then.hour >= 13 && then.hour < 13.1);
  assert.equal(covers(-175.4, 328, 7, "today"), null);
});
test("whoever picks Canada Day stands on the Hill's lawn when it is fullest, just before the Snowbirds", () => {
  const day = named.find((e) => e.name === "Canada Day"),
    then = day && when(day, 12, 10);
  assert.deepEqual([then?.month, then?.day, day?.see.slice(0, 2)], [7, 1, [-160, 348]]);
  assert.ok(then && then.hour > 12.9 && then.hour < 13);
});
test("the search takes him to a show in the sky at the moment it begins", () => {
  for (const e of named.filter((f) => f.half === 0 && f.at === undefined && f.days)) {
    const show = Object.entries(sky).find(([id]) => id === e.id.split("-")[0])?.[1] as
      | { days: number[][]; from: number }
      | undefined;
    assert.ok(show, `${e.id} has no show`);
    assert.deepEqual([show.days, show.from], [e.days, e.hours[0]]);
  }
});
test("he is at Canada Day on the Hill at noon on 1 July, and nowhere on the 2nd; at Winterlude only on its ground", () => {
  assert.ok(attends(-180, 330, 7, 13, "today", 1).includes("canada-day-hill"));
  assert.ok(!attends(-180, 330, 7, 13, "today", 2).includes("canada-day-hill"));
  const ice = named.find((e) => e.id === "park-ice");
  assert.ok(ice);
  const [[x, y]] = ice.line;
  assert.ok(attends(x, y, 2, 15, "today").includes("park-ice"));
  assert.ok(!attends(x + 900, y, 2, 15, "today").includes("park-ice"));
  assert.ok(!attends(x, y, 7, 15, "today").includes("park-ice"));
});
test("on the lawn he is told what begins there later that day, and nothing once it is on or over", () => {
  const lawn = (month: number, hour: number, day = 14) => awaits(-160, 350, month, hour, "today", day)?.name ?? null;
  assert.equal(lawn(7, 19), "Parliament Light Show");
  assert.equal(lawn(12, 12), "Winter Lights on Parliament");
  assert.equal(lawn(7, 22.5), null);
  assert.equal(lawn(10, 19), null);
  assert.equal(awaits(2000, -2000, 7, 19, "today", 14), null);
});
