import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const WHOLE = "width=device-width, viewport-fit=cover";
const left = (page: { by: number; scale?: number; heeds?: "scroll" | "line" }) => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8"),
    script = html.split('<script id="side">')[1]?.split("</script>")[0];
  assert.ok(script);
  const told = { scrolls: 0, lines: 0 },
    later: (() => void)[] = [],
    visualViewport = { scale: page.scale ?? 1, offsetLeft: page.by };
  let now = WHOLE,
    beat = (): void => {};
  const around = {
    navigator: { maxTouchPoints: 5 },
    visualViewport,
    scrollX: page.by,
    scrollY: 7,
    scrollTo: (x: number, y: number) => {
      assert.deepEqual([x, y], [0, 7]);
      told.scrolls += 1;
      if (page.heeds === "scroll") around.scrollX = visualViewport.offsetLeft = 0;
    },
    setInterval: (fn: () => void) => {
      beat = fn;
    },
    setTimeout: (fn: () => void) => later.push(fn),
    document: {
      querySelector: () => ({
        get content() {
          return now;
        },
        set content(to: string) {
          if (to !== WHOLE) {
            told.lines += 1;
            if (page.heeds === "line") around.scrollX = visualViewport.offsetLeft = 0;
          }
          now = to;
        },
      }),
    },
  };
  runInNewContext(script, around);
  for (let k = 0; k < 20; k += 1) {
    beat();
    for (const fn of later.splice(0)) fn();
  }
  assert.equal(now, WHOLE);
  return { ...told, by: around.scrollX };
};
test("a page that Safari left pushed to one side comes back, to the left as to the right", () => {
  assert.deepEqual(left({ by: 228, heeds: "scroll" }), { scrolls: 1, lines: 0, by: 0 });
  assert.deepEqual(left({ by: -59, heeds: "scroll" }), { scrolls: 1, lines: 0, by: 0 });
});
test("where scrolling back does nothing, Safari measures the page again once", () => {
  assert.deepEqual(left({ by: -59, heeds: "line" }), { scrolls: 3, lines: 1, by: 0 });
  assert.deepEqual(left({ by: 228 }), { scrolls: 3, lines: 1, by: 228 });
});
test("a page in its place, or one he made larger with two fingers, is left alone", () => {
  assert.deepEqual(left({ by: 0 }), { scrolls: 0, lines: 0, by: 0 });
  assert.deepEqual(left({ by: 120, scale: 1.5 }), { scrolls: 0, lines: 0, by: 120 });
});
