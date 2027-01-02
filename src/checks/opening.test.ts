import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { build, type Plugin, type Rolldown } from "vite";
import config from "./opening.json" with { type: "json" };
import { before, type Chunk, judged, reached } from "./opening.ts";

const root = join(import.meta.dirname, "..", ".."),
  chunk = (file: string, bytes: number, imports: string[] = []): Chunk => ({
    file,
    bytes,
    imports,
    holds: [`/game/${file}`],
  });

test("what is asked counts once with all it imports, and what nobody asks does not count", () => {
  const all = [chunk("a", 1, ["c"]), chunk("b", 10, ["c", "a"]), chunk("c", 100, ["a"]), chunk("late", 1000)];
  assert.deepEqual(before(all, ["a", "b"]), { bytes: 111, missing: [], holds: ["/game/b", "/game/a", "/game/c"] });
  assert.deepEqual(before(all, ["a", "gone"]), { bytes: 101, missing: ["gone"], holds: ["/game/a", "/game/c"] });
});
test("what is reached follows every import once, circles included", () => {
  const imports: Record<string, string[]> = { page: ["a", "b"], a: ["b"], b: ["a"], late: ["a"] };
  assert.deepEqual([...reached(["page"], (id) => imports[id] ?? [])].sort(), ["a", "b", "page"]);
});
test("more bytes than before is wrong, and far fewer asks for a lower number", () => {
  assert.deepEqual([judged("page", 100, 100, 10), judged("page", 90, 100, 10)], [[], []]);
  assert.equal(judged("page", 101, 100, 10).length, 1);
  assert.match(judged("page", 89, 100, 10)[0], /lower it/);
});
test("the game opens with no more script than before, on the page and in its workers", async () => {
  const importsOf = new Map<string, readonly string[]>();
  const graph: Plugin = {
    name: "graph",
    buildEnd() {
      for (const id of this.getModuleIds()) importsOf.set(id, this.getModuleInfo(id)?.importedIds ?? []);
    },
  };
  const made = (await build({
      root,
      logLevel: "error",
      build: { write: false },
      plugins: [graph],
    })) as Rolldown.RolldownOutput,
    chunks = made.output.flatMap((c): Chunk[] =>
      c.type === "chunk"
        ? [{ file: c.fileName, bytes: Buffer.byteLength(c.code), holds: c.moduleIds, imports: c.imports }]
        : [],
    ),
    { bytes, missing, holds } = before(chunks, config.asked);
  assert.deepEqual(missing, []);
  const needed = reached(
    [...importsOf.keys()].filter((id) => config.asked.some((path) => id.endsWith(`/${path}`))),
    (id) => importsOf.get(id) ?? [],
  );
  assert.deepEqual(
    holds.filter((id) => !id.startsWith("\0") && !needed.has(id)),
    [],
    "the page reads these before the game opens and nothing there asks for them: see vite.chunks.ts",
  );
  const workers = Object.entries(config.workers).flatMap(([name, most]) => {
    const own = made.output.filter(
      (c) => c.fileName.startsWith(`assets/${name}.worker-`) && c.fileName.endsWith(".js"),
    );
    assert.equal(own.length, 1, name);
    return own.flatMap((c) =>
      judged(name, Buffer.byteLength(c.type === "chunk" ? c.code : c.source), most, config.slack),
    );
  });
  assert.deepEqual([...judged("page", bytes, config.most, config.slack), ...workers], []);
});
