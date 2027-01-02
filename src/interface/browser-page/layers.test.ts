import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");

test("the cover has no layer once the city is open, for an animation in it keeps a hidden one", () => {
  const rules = [...read("hud-mount.css").matchAll(/\[data-open\]:not\(\[data-lost\]\) #cover \{([^}]*)\}/g)].map(
    ([, r]) => r,
  );
  assert.match(rules[0], /display: none;/);
  for (const rule of rules) assert.match(rule, /display [\d.]+s allow-discrete/);
});
test("a page that fills the screen has no shadow, for its layer would grow by what nobody sees", () => {
  for (const path of ["../hud/menu.tsx", "../../play/shops/shop-counter.tsx"]) {
    const [page] = read(path).match(/className="menu inset-0[^"]*"/) ?? [];
    assert.match(page ?? "", / shadow-none! /, path);
  }
});
