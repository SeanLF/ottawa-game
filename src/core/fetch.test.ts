import assert from "node:assert/strict";
import { test } from "node:test";
import { json, response } from "./fetch.ts";

test("a json answer is read as is", async (t) => {
  const asked: unknown[][] = [];
  t.mock.method(globalThis, "fetch", async (...args: unknown[]) => {
    asked.push(args);
    return Response.json({ ok: 1 });
  });
  assert.deepEqual(await json<{ ok: number }>("/data/a.json"), { ok: 1 });
  assert.deepEqual(asked, [["/data/a.json", undefined]]);
});
test("a missing json file throws with its address", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  await assert.rejects(json("/data/missing.json"), /\/data\/missing\.json.*404/);
});
test("broken json is not swallowed", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("{", { status: 200 }));
  await assert.rejects(json("/data/broken.json"), SyntaxError);
});
test("the cache option and abort signal are passed on", async (t) => {
  const asked: unknown[][] = [];
  t.mock.method(globalThis, "fetch", async (...args: unknown[]) => {
    asked.push(args);
    return Response.json({ ok: 1 });
  });
  const signal = AbortSignal.timeout(100),
    init = { cache: "no-cache" as const, signal };
  await json("/data/a.json", init);
  await response("/data/a.json", init);
  assert.deepEqual(asked, [
    ["/data/a.json", init],
    ["/data/a.json", init],
  ]);
});
test("a response keeps its body and a missing one throws with its address", async (t) => {
  t.mock.method(globalThis, "fetch", async (path: string) =>
    path === "/there" ? new Response("rows", { status: 200 }) : new Response(null, { status: 404 }),
  );
  assert.equal(await (await response("/there")).text(), "rows");
  await assert.rejects(response("/gone"), /\/gone.*404/);
});
