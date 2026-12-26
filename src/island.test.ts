import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("the cover and HUD follow the island and restore both insets in portrait", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const script = html.split('<script id="island">')[1]?.split("</script>")[0];
  assert.ok(script);
  const dataset: { island?: string } = {}, events: Record<string, () => void> = {};
  const window: { orientation?: number } = { orientation: 90 }, screen = { orientation: { angle: 270 } };
  runInNewContext(script, { window, screen, document: { documentElement: { dataset } }, addEventListener: (name: string, fn: () => void) => { events[name] = fn; } });
  assert.equal(dataset.island, "left");
  window.orientation = -90;
  events.orientationchange();
  assert.equal(dataset.island, "right");
  window.orientation = 0;
  events.resize();
  assert.equal(dataset.island, undefined);
  delete window.orientation;
  for (const [angle, side] of [[270, "right"], [90, "left"], [180, undefined], [45, undefined]] as const) {
    screen.orientation.angle = angle;
    events.resize();
    assert.equal(dataset.island, side);
  }
});
