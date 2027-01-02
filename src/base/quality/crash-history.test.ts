import assert from "node:assert/strict";
import { test } from "node:test";
import { blinded, endings, falling, watched } from "./crash-history.ts";

test("a killed page and lost graphics are told apart, and a page he closed leaves nothing", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 1e12 });
  const kept = new Map<string, string>(),
    on = new Map<string, (() => void)[]>(),
    hears = (name: string, fn: () => void): void => {
      on.set(name, [...(on.get(name) ?? []), fn]);
    };
  Object.assign(globalThis, {
    localStorage: {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => {
        kept.set(k, v);
      },
      removeItem: (k: string) => {
        kept.delete(k);
      },
    },
    document: { visibilityState: "visible", addEventListener: hears },
    addEventListener: hears,
  });
  assert.equal(watched(true), false);
  t.mock.timers.tick(10_000);
  on.get("orientationchange")?.forEach((fn) => {
    fn();
  });
  t.mock.timers.tick(4000);
  assert.equal(watched(true), true);
  assert.deepEqual(
    endings().map(({ why, up, turned }) => [why, up, turned]),
    [["page", 14, 4]],
  );
  blinded();
  assert.equal(endings()[1].why, "graphics");
  on.get("pagehide")?.forEach((fn) => {
    fn();
  });
  watched(true);
  assert.equal(endings().length, 2);
  kept.set("endings", "broken");
  assert.deepEqual(endings(), []);
});

test("graphics lost once start the page again, lost twice within three minutes do not", () => {
  const lost = (at: number) => ({ why: "graphics" as const, at, up: 9, turned: null });
  assert.equal(falling([lost(1e6)], 1e6), false);
  assert.equal(falling([lost(1e6), lost(1e6 + 60_000)], 1e6 + 60_000), true);
  assert.equal(falling([lost(1e6), lost(1e6 + 400_000)], 1e6 + 400_000), false);
  assert.equal(falling([lost(1e6), { ...lost(1e6), why: "update" }], 1e6), false);
});
