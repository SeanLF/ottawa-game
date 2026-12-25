import assert from "node:assert/strict";
import { test } from "node:test";
import { type Hand, inLine } from "./line.ts";

interface Ask { key: string }
interface Made { key: string; by: number }
const office = (act: (key: string, by: number) => "answer" | "break" | "silence") => {
  const clocks = new Set<() => void>(), told: string[] = [];
  let hired = 0;
  const ask = inLine<Ask, Made>({
    silent: 10, tries: 2, tell: (key, why) => told.push(`${key}: ${why}`),
    later: (f) => { clocks.add(f); return () => clocks.delete(f); },
    hire: (says, breaks): Hand<Ask> => {
      const by = hired += 1, desk: string[] = [];
      let open = true, busy = false;
      const next = () => queueMicrotask(() => {
        const key = open && !busy ? desk.shift() : undefined;
        if (key === undefined) return;
        const does = act(key, by);
        if (does === "answer") { says({ key, by }); next(); } else { busy = true; if (does === "break") breaks("broken"); }
      });
      return { give: ({ key }) => { desk.push(key); next(); }, end: () => { open = false; } };
    },
  });
  const settle = async () => { for (let k = 0; k < 20; k += 1) { for (let q = 0; q < 20; q += 1) await null; const [f] = clocks; if (!f) return; clocks.delete(f); f(); } };
  return { ask, settle, told, hired: () => hired };
};

for (const end of ["break", "silence"] as const) {
  test(`a block whose planner ends in ${end} is asked once more with a new worker, and the others get theirs`, async () => {
    const { ask, settle, hired } = office((key, by) => (key === "b" && by === 1 ? end : "answer")), all = Promise.all(["a", "b", "c"].map((key) => ask({ key })));
    await settle();
    assert.deepEqual((await all).map((p) => p?.key), ["a", "b", "c"]);
    assert.equal(hired(), 2);
  });
  test(`a block that always ends in ${end} goes without and holds up nobody`, async () => {
    const { ask, settle, told } = office((key) => (key === "b" ? end : "answer")), all = Promise.all(["a", "b", "c", "d"].map((key) => ask({ key })));
    await settle();
    assert.deepEqual((await all).map((p) => p?.key ?? null), ["a", null, "c", "d"]);
    assert.equal(told.length, 2);
  });
}
