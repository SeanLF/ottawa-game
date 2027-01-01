import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { build, type Rolldown } from "vite";
import { before, type Chunk, judged } from "./opening.ts";
import config from "./opening.json" with { type: "json" };

const root = join(import.meta.dirname, "..", ".."),
  chunk = (file: string, bytes: number, imports: string[] = []): Chunk => ({
    file,
    bytes,
    imports,
    holds: [`/game/${file}`],
  });

test("what is asked counts once with all it imports, and what nobody asks does not count", () => {
  const all = [chunk("a", 1, ["c"]), chunk("b", 10, ["c", "a"]), chunk("c", 100, ["a"]), chunk("late", 1000)];
  assert.deepEqual(before(all, ["a", "b"]), { bytes: 111, missing: [] });
  assert.deepEqual(before(all, ["a", "gone"]), { bytes: 101, missing: ["gone"] });
});
test("more bytes than before is wrong, and far fewer asks for a lower number", () => {
  assert.deepEqual([judged("page", 100, 100, 10), judged("page", 90, 100, 10)], [[], []]);
  assert.equal(judged("page", 101, 100, 10).length, 1);
  assert.match(judged("page", 89, 100, 10)[0], /lower it/);
});
test("the game opens with no more script than before, on the page and in its workers", async () => {
  const made = (await build({ root, logLevel: "error", build: { write: false } })) as Rolldown.RolldownOutput,
    chunks = made.output.flatMap((c): Chunk[] =>
      c.type === "chunk"
        ? [{ file: c.fileName, bytes: Buffer.byteLength(c.code), holds: c.moduleIds, imports: c.imports }]
        : [],
    ),
    { bytes, missing } = before(chunks, config.asked);
  assert.deepEqual(missing, []);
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
