import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { stepping } from "../../base/core/frame-phases.ts";
import { STEPS, sums } from "../../base/drawing/probe.ts";
import { framed, listed } from "../../checks/steps-named.ts";

const LONG = 123456.78901234567,
  felt = Array.from({ length: 10 }, () => ({ cause: "landing", at: 0, x: -12345, y: -12345, lift: 123, strong: LONG })),
  STUBS: Record<string, string> = {
    "../../base/core/runtime-globals.ts":
      "export const lean = false, me = { x: -12345.6, y: -12345.6, lift: 123.4, dream: 0.123456789 };",
    "../../play/player/haptics.ts": `export const felt = ${JSON.stringify(felt)};`,
  };

test("a speed report with every step filled stays well under what the server takes", async (t) => {
  const hooks = registerHooks({
    resolve: (specifier, context, next) =>
      STUBS[specifier]
        ? {
            url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`,
            format: "module",
            shortCircuit: true,
          }
        : next(specifier, context),
  });
  t.after(() => hooks.deregister());
  let clock = 0,
    sent = "";
  const globals = {
    document: { body: { dataset: {} }, documentElement: { dataset: {} }, hidden: false },
    navigator: {
      userAgent: "Chrome",
      maxTouchPoints: 5,
      webdriver: false,
      sendBeacon: (_: string, body: string) => {
        if (body.length > sent.length) sent = body;
      },
    },
    performance: {
      now: () => clock,
      setResourceTimingBufferSize: () => {},
      getEntriesByName: () => [{ startTime: LONG }],
      getEntriesByType: () => [{ responseEnd: LONG, transferSize: 1e9 }],
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
    });
  }
  const names = [...framed().map(([, name]) => name), ...listed().map((one) => one.replace(" outdoors", ""))];
  let spent = 0;
  const runner = stepping(
    names.map((name) => ({ name, phase: "air" as const, step: () => {} })),
    {
      safe: (_, part) => part(),
      now: () => {
        spent += LONG;
        return spent;
      },
    },
  );
  runner.run("air", {
    dt: 0,
    calm: 0,
    snow: 0,
    snowing: 0,
    rain: 0,
    open: true,
    out: true,
    now: 0,
    raw: 0,
    paged: false,
    clock: 0,
    count: 0,
  });
  const { report } = await import("./performance-report.ts");
  const number = { geometries: 123456, textures: 123456, calls: 123456, triangles: 123456789 },
    log = report(
      {
        info: { programs: { length: 12345 }, memory: number, render: number },
        domElement: { width: 12345, height: 12345 },
        getPixelRatio: () => LONG,
        shadowMap: {},
      } as never,
      false,
      "index-0123456789abcdef.js",
      () => sums(STEPS.map((step) => ({ step, ms: 123456 }))),
      runner.times,
    );
  for (let frame = 0; frame < 12; frame += 1) {
    clock += 900;
    log.begin();
    for (const part of ["load", "move", "pointer", "city", "people", "gate", "draw"]) {
      clock += 13.7;
      log.part(part);
    }
  }
  const most = Number(
      readFileSync(join(import.meta.dirname, "..", "..", "server", "serve.ts"), "utf8").match(/MOST = (\d+)/)?.[1],
    ),
    body = JSON.parse(sent) as { steps: object };
  t.diagnostic(`${sent.length} of ${most} bytes, ${Object.keys(body.steps).length} steps`);
  assert.equal(Object.keys(body.steps).length, names.length);
  assert.ok(sent.length < most * 0.75, `${sent.length} bytes`);
});
