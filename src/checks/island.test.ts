import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("the cover and HUD follow the island and restore both insets in portrait", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const script = html.split('<script id="island">')[1]?.split("</script>")[0];
  assert.ok(script);
  const dataset: { island?: string } = {},
    events: Record<string, () => void> = {},
    turns: (() => void)[] = [];
  const window: { orientation?: number } = { orientation: 90 },
    screen = {
      orientation: {
        angle: 270,
        addEventListener: (_: string, fn: () => void) => {
          turns.push(fn);
        },
      },
    };
  runInNewContext(script, {
    window,
    screen,
    navigator: { maxTouchPoints: 5 },
    setInterval: (fn: () => void) => {
      turns.push(fn);
    },
    document: { documentElement: { dataset } },
    addEventListener: (name: string, fn: () => void) => {
      events[name] = fn;
    },
  });
  assert.equal(dataset.island, "left");
  window.orientation = -90;
  events.orientationchange();
  assert.equal(dataset.island, "right");
  for (const [k, turn] of turns.entries()) {
    window.orientation = k % 2 ? -90 : 90;
    turn();
    assert.equal(dataset.island, k % 2 ? "right" : "left");
  }
  assert.equal(turns.length, 2);
  window.orientation = 0;
  events.resize();
  assert.equal(dataset.island, undefined);
  delete window.orientation;
  for (const [angle, side] of [
    [270, "right"],
    [90, "left"],
    [180, undefined],
    [45, undefined],
  ] as const) {
    screen.orientation.angle = angle;
    events.resize();
    assert.equal(dataset.island, side);
  }
});
