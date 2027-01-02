import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import reasons from "./items-complete.json" with { type: "json" };

const MESH = /new (THREE\.)?(Mesh|InstancedMesh|SkinnedMesh|BatchedMesh|Points|LineSegments2?|Line2)\(/,
  TYPES = /\b(import|export) type\b[^;]*;|\bimport \{(\s*type [^,}]+,?)+\s*\} from [^;]*;/g,
  IMPORT = /(?:from |import\()\s*"\.\.\/(?:\.\.\/\w+\/)?([\w-]+)\/(?![^"]*\.json")/g,
  PORT = "port, other branch",
  files = (pattern: string): string[] => globSync(pattern).filter((file) => !/\.test\.tsx?$/.test(file)),
  read = (file: string): string => readFileSync(file, "utf8"),
  drawing = new Set(
    files("src/{base,place,life,play,face}/*/**/*.{ts,tsx}")
      .filter((file) => MESH.test(read(file)))
      .map((file) => file.split(/[\\/]/)[2]),
  ),
  listed = new Set(
    files("src/face/shell/items*.{ts,tsx}").flatMap((file) =>
      [...read(file).replace(TYPES, "").matchAll(IMPORT)].map((m) => m[1]),
    ),
  );

test("every folder that draws is on the items page or says why not", () => {
  const missing = [...drawing].filter((folder) => !listed.has(folder) && !Object.hasOwn(reasons, folder));
  assert.deepEqual(missing, []);
});

test("no reason outlives its folder or its listing", () => {
  const stale = Object.entries(reasons)
    .filter(([folder, why]) => !drawing.has(folder) || (why !== PORT && folder !== "shell" && listed.has(folder)))
    .map(([folder]) => folder);
  assert.deepEqual(stale, []);
});
