import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const WHOLE = "width=device-width, viewport-fit=cover";
const resets = (page: { wide: number; inner: number; free: number; outer: number; heals?: boolean }): number => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8"),
    script = html.split('<script id="height">')[1]?.split("</script>")[0];
  assert.ok(script);
  let count = 0,
    now = WHOLE,
    beat = (): void => {};
  const later: (() => void)[] = [],
    around = {
      innerWidth: page.wide,
      innerHeight: page.inner,
      outerHeight: page.outer,
      navigator: { maxTouchPoints: 5 },
      screen: { width: 393, height: 852 },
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
              count += 1;
              if (page.heals) around.innerHeight = page.free;
            }
            now = to;
          },
        }),
        createElement: () => ({ style: {}, offsetHeight: page.free }),
        body: { append: () => {} },
      },
    };
  runInNewContext(script, around);
  for (let k = 0; k < 10; k += 1) {
    beat();
    for (const fn of later.splice(0)) fn();
  }
  assert.equal(now, WHOLE);
  return count;
};
test("a page that Safari left too short under a hidden toolbar is measured again, and at most three times", () => {
  assert.equal(resets({ wide: 852, inner: 336, free: 368, outer: 393, heals: true }), 1);
  assert.equal(resets({ wide: 852, inner: 336, free: 368, outer: 393 }), 3);
});
test("a page of the right height, with its toolbar or upright, is left alone", () => {
  assert.equal(resets({ wide: 852, inner: 368, free: 368, outer: 393 }), 0);
  assert.equal(resets({ wide: 852, inner: 336, free: 393, outer: 393 }), 0);
  assert.equal(resets({ wide: 393, inner: 659, free: 700, outer: 852 }), 0);
});
