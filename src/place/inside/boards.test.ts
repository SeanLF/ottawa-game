import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { doorsOf } from "./blueprint.ts";
import { blueprint } from "./blueprint.ts";

const DIR = new URL("halls/", import.meta.url),
  halls = readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => blueprint.parse(JSON.parse(readFileSync(new URL(f, DIR), "utf8"))));
test("each sign hangs in a doorway, high enough to walk under, and every chamber has one from the entrance hall", () => {
  for (const h of halls)
    for (const b of h.boards) {
      const way = [...h.ways, ...doorsOf(h).map((d) => ({ ...d, level: h.door.level }))].find(
        ({ box: [x0, y0, x1, y1], level }) =>
          level === b.level && b.at[0] > x0 && b.at[0] < x1 && b.at[1] > y0 && b.at[1] < y1,
      );
      assert.ok(way && b.up - b.wide / 8 > 2.3 && b.up + b.wide / 8 < way.high, `${h.id} ${b.en}`);
    }
  const names = halls
    .find((h) => h.id === "centre")!
    .boards.slice(0, 3)
    .map((b) => b.en);
  assert.deepEqual(names, ["Library of Parliament", "House of Commons", "Senate"]);
});
test("a signpost stands on its post, and each arrow points to the doorway with that name", () => {
  for (const h of halls)
    for (const g of h.guides) {
      assert.ok(
        h.things.some(
          (t) =>
            t.kind === "guidepost" &&
            t.level === g.level &&
            t.at[0] === g.at[0] &&
            t.at[1] === g.at[1] &&
            t.turn === g.turn,
        ),
        h.id,
      );
      const a = ((g.turn + 180) * Math.PI) / 180,
        ahead = [Math.cos(a), Math.sin(a)];
      for (const { en, to } of g.lines) {
        const door =
          h.boards.find((b) => b.en === en) ??
          h.labels.find((b) => b.level === g.level && b.en === en) ??
          (h.lift?.sign.en === en ? h.lift.stops[0] : undefined);
        assert.ok(door, en);
        const [dx, dy] = [door.at[0] - g.at[0], door.at[1] - g.at[1]],
          far = dx * ahead[0] + dy * ahead[1],
          left = dy * ahead[0] - dx * ahead[1];
        assert.equal(
          to,
          Math.abs(left) < far * 0.35
            ? "ahead"
            : left > 0
              ? left < far * 1.2
                ? "aside"
                : "left"
              : -left < far * 1.2
                ? "veer"
                : "right",
          `${h.id} ${en}`,
        );
      }
    }
});
