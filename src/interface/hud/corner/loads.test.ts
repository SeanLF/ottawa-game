import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

const chrome = join(import.meta.dirname, ".."),
  fileOf = (path: string): string | undefined =>
    [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`].find((f) => /\.\w+$/.test(f) && existsSync(f)),
  loads = (from: string): Set<string> => {
    const seen = new Set<string>(),
      todo = [from];
    for (let file = todo.pop(); file; file = todo.pop()) {
      if (seen.has(file)) continue;
      seen.add(file);
      if (!/\.tsx?$/.test(file)) continue;
      for (const [, name] of readFileSync(file, "utf8").matchAll(
        /^(?:import|export)(?! type)[^;]*?from "([^"]+)"|^import "([^"]+)"/gm,
      )) {
        if (!name) continue;
        const next = name.startsWith(".") ? fileOf(join(dirname(file), name)) : name;
        if (next) todo.push(next);
      }
    }
    return seen;
  };
test("the corner map of a phone loads nothing of MapLibre, and the large map does", () => {
  for (const file of ["map.ts", "corner/minimap.ts"]) {
    const all = [...loads(join(chrome, file))];
    assert.ok(all.length > 20, `${file} ${all.length}`);
    assert.deepEqual(
      all.filter((f) => /maplibre|hud\/map-view\.ts/.test(f)),
      [],
      file,
    );
  }
  assert.ok([...loads(join(chrome, "map-view.ts"))].some((f) => f.endsWith("hud/map-view.ts")));
  assert.ok(loads(join(chrome, "map-view.ts")).has("maplibre-gl"));
});
