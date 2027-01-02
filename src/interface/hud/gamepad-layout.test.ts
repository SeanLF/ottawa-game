import assert from "node:assert/strict";
import { test } from "node:test";
import type { Family } from "../../base/contracts/controls.ts";
import { type PadKey, padButtons, padSticks } from "../../base/contracts/controls.ts";
import { glyphs, isPadKey } from "../../base/controls/gamepad-types.ts";
import { outlineOf, type Point, padOf, partOf, rim } from "./gamepad-layout.ts";

const families: Family[] = ["playstation", "xbox", "nintendo", "plain"],
  keys = [...Object.keys(padButtons), ...Object.keys(padSticks)].filter(isPadKey);
const inside = ({ points: p }: { points: readonly number[] }, [x, y]: Point): boolean => {
  let is = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) is = !is;
  return is;
};

test("each button of each controller has its place in the picture and one label", () => {
  for (const family of families) {
    const { wide, high, leads } = padOf(family),
      told = leads.flatMap((l) => l.keys);
    for (const k of keys.filter((one) => glyphs[family][one])) {
      const part = partOf(family, k);
      assert.ok(part, `${family} ${k}`);
      assert.ok(part.x > 0 && part.x < wide && part.y < high && (part.behind || part.y > 0), `${family} ${k}`);
      assert.equal(told.filter((one) => one === k).length, 1, `${family} ${k} is told once`);
    }
  }
});
test("a line to one button does not run over another", () => {
  const OUT = 60;
  for (const family of families) {
    const { wide, high, leads } = padOf(family),
      parts = keys.map((k) => [k, partOf(family, k)] as const).filter(([, p]) => p);
    for (const side of ["left", "right"] as const) {
      const all = leads.filter((l) => l.side === side),
        gap = high / all.length;
      all.forEach(({ keys: own, via = [] }, n) => {
        const part = partOf(family, own[0] as PadKey),
          from: Point = [side === "left" ? -OUT : wide + OUT, gap * (n + 0.5)],
          way = [from, ...via],
          line = [...way, rim(outlineOf(family, own), way[way.length - 1])];
        for (const [a, b] of way.map((p, i) => [p, line[i + 1]]))
          for (let t = 0; t <= 0.98; t += 0.01)
            for (const [k, other] of parts) {
              if (
                own.includes(k as never) ||
                !other ||
                other.behind ||
                part?.behind ||
                (part && other.x === part.x && other.y === part.y)
              )
                continue;
              assert.ok(
                !inside(other, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]),
                `${family}: the line to ${own[0]} crosses ${k}`,
              );
            }
      });
    }
  }
});
