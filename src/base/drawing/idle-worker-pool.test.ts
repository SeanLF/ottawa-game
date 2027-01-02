import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { resting } from "./idle-worker-pool.ts";

const pages: (() => void)[] = [];
globalThis.addEventListener = ((_: string, f: () => void) => {
  pages.push(f);
}) as typeof globalThis.addEventListener;

class Fake extends EventTarget {
  got: unknown[] = [];
  onerror = null;
  onmessage = null;
  onmessageerror = null;
  ended = false;
  onEnd = (): void => {};
  postMessage(what: unknown): void {
    this.got.push(what);
  }
  terminate(): void {
    this.ended = true;
    this.onEnd();
  }
  answer(data: unknown): void {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
  fail(message: string): void {
    this.dispatchEvent(Object.assign(new Event("error"), { message }));
  }
}
const turn = () => new Promise((yes) => setImmediate(yes));
const line = (workers = 1) => {
  const hired: Fake[] = [],
    ask = resting(
      workers,
      () => {
        const w = new Fake();
        hired.push(w);
        return w as Worker;
      },
      1000,
      (message) => message ?? "lost",
    );
  return { hired, ask };
};
const timed = async (run: () => Promise<void>) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    await run();
  } finally {
    mock.timers.reset();
  }
};

test("a worker starts on the first job, ends after the rest and starts again", () =>
  timed(async () => {
    const { hired, ask } = line();
    assert.equal(hired.length, 0);
    const first = ask("a");
    hired[0].answer("A");
    assert.equal(await first, "A");
    mock.timers.tick(999);
    assert.equal(hired[0].ended, false);
    mock.timers.tick(1);
    assert.equal(hired[0].ended, true);
    const second = ask("b");
    assert.deepEqual(hired[1].got, ["b"]);
    hired[1].answer("B");
    assert.equal(await second, "B");
  }));

test("a worker with a job under way is not ended and answers keep their order", () =>
  timed(async () => {
    const { hired, ask } = line(),
      heard: unknown[] = [],
      both = ["a", "b"].map((job) => ask(job).then((said) => heard.push(said)));
    hired[0].answer("A");
    await turn();
    mock.timers.tick(5000);
    assert.equal(hired[0].ended, false);
    hired[0].answer("B");
    await Promise.all(both);
    assert.deepEqual(heard, ["A", "B"]);
    assert.deepEqual(hired[0].got, ["a", "b"]);
  }));

test("a job that arrives while the worker is being ended goes to a new one", () =>
  timed(async () => {
    const { hired, ask } = line(),
      first = ask("a");
    let late: Promise<unknown> | undefined;
    hired[0].answer("A");
    await first;
    hired[0].onEnd = () => {
      late = ask("b");
    };
    mock.timers.tick(1000);
    assert.deepEqual(hired[1].got, ["b"]);
    hired[1].answer("B");
    assert.equal(await late, "B");
  }));

test("a worker that fails says why, and the next job hires another", () =>
  timed(async () => {
    const { hired, ask } = line(),
      first = ask("a");
    hired[0].fail("no such script");
    assert.equal(await first, "no such script");
    assert.equal(hired[0].ended, true);
    void ask("b");
    assert.equal(hired.length, 2);
  }));

test("leaving the page ends the worker and answers nothing to the jobs under way", () =>
  timed(async () => {
    pages.length = 0;
    const { hired, ask } = line(),
      first = ask("a");
    for (const leave of pages) leave();
    assert.equal(await first, null);
    assert.equal(hired[0].ended, true);
    void ask("b");
    assert.deepEqual(hired[1].got, ["b"]);
  }));
