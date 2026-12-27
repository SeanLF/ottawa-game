import type { WebGLRenderer } from "three";
import { lean, me } from "../core/core";
import { felt } from "../player/feel";
import { PUBLIC } from "../core/ways.ts";

interface Timer {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}
const EVERY = 5000;
/** What the page fetched until it opened, and when: the number of files, their size on the way, the last one, the opening, in seconds. */
const fetched = (): { files: number; mb: number; last: number; opened: number } | undefined => {
  const [open] = performance.getEntriesByName("open");
  if (!open) return undefined;
  const all = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter(
      (r) => r.responseEnd > 0 && r.responseEnd <= open.startTime,
    ),
    s = (ms: number) => +(ms / 1000).toFixed(1);
  return {
    files: all.length,
    mb: +(all.reduce((sum, r) => sum + (r.transferSize || 0), 0) / 1e6).toFixed(1),
    last: s(Math.max(0, ...all.map((r) => r.responseEnd))),
    opened: s(open.startTime),
  };
};
performance.setResourceTimingBufferSize(3000);
export const report = (
  renderer: WebGLRenderer,
  still: boolean,
  build: string,
  probed: () => Record<string, [number, number]> | undefined,
) => {
  const gl = renderer.getContext() as WebGL2RenderingContext,
    timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") as Timer | null,
    waiting: WebGLQuery[] = [],
    spent = new Map<string, [sum: number, most: number]>(),
    frames: number[] = [],
    chips: number[] = [],
    slow: { ms: number; most: string; at: number }[] = [];
  let last = performance.now(),
    since = last,
    begun = last,
    now = new Map<string, number>(),
    asked: WebGLQuery | null = null,
    turn = 0,
    shadows = 0,
    net: ReturnType<typeof fetched>;
  const pick = (list: number[], share: number) => {
    const s = [...list].sort((a, b) => a - b);
    return +(s[Math.min(s.length - 1, Math.floor(s.length * share))] ?? 0).toFixed(1);
  };
  const clear = (t: number): void => {
    spent.clear();
    frames.length = chips.length = slow.length = shadows = 0;
    since = t;
  };
  const send = (t: number) => {
    if (PUBLIC) {
      /** Sent to nobody: tools/phone.py reads it from the page of a phone on a cable. */
      document.body.dataset.parts = JSON.stringify({
        frames: frames.length,
        shadows,
        parts: Object.fromEntries(
          [...spent].map(([k, [sum, most]]) => [k, [+(sum / Math.max(1, frames.length)).toFixed(2), +most.toFixed(0)]]),
        ),
        slow: slow.slice(-12),
      });
      clear(t);
      return;
    }
    const body = {
      at: new Date().toISOString(),
      build,
      still,
      driven: navigator.webdriver === true,
      browser: /Chrome/.test(navigator.userAgent) ? "chromium" : "safari",
      touch: navigator.maxTouchPoints > 1,
      lean,
      open: document.documentElement.dataset.open !== undefined,
      programs: renderer.info.programs?.length ?? 0,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      size: `${renderer.domElement.width}x${renderer.domElement.height}`,
      sharp: renderer.getPixelRatio(),
      x: Math.round(me.x),
      y: Math.round(me.y),
      lift: Math.round(me.lift),
      dream: me.dream,
      felt: felt.map(({ at, ...f }) => ({ ...f, ago: +((t - at) / 1000).toFixed(1) })),
      fps: +((frames.length * 1000) / (t - since)).toFixed(1),
      frame: { mid: pick(frames, 0.5), slow5: pick(frames, 0.95), slow1: pick(frames, 0.99) },
      script: Object.fromEntries(
        [...spent].map(([k, [sum, most]]) => [k, [+(sum / frames.length).toFixed(2), +most.toFixed(1)]]),
      ),
      chip: chips.length ? { mid: pick(chips, 0.5), slow5: pick(chips, 0.95) } : null,
      shadows,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      probe: probed(),
      net: net ? undefined : (net = fetched()),
      slow: slow.sort((a, b) => b.ms - a.ms).slice(0, 4),
    };
    navigator.sendBeacon("/perf", JSON.stringify(body));
    clear(t);
  };
  return {
    begin: () => {
      const t = performance.now(),
        ms = t - last;
      if (ms < 1000) {
        frames.push(ms);
        if (ms > 25)
          slow.push({
            ms: +ms.toFixed(1),
            most: [...now]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 2)
              .map(([k, v]) => `${k} ${v.toFixed(1)}`)
              .join(", "),
            at: Math.round(t),
          });
      }
      now = new Map();
      last = begun = t;
      while (timer && waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = waiting.shift() as WebGLQuery;
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) chips.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(q);
      }
      turn += 1;
      if (t - since > EVERY && !document.hidden) send(t);
    },
    part: (name: string) => {
      const t = performance.now(),
        ms = t - begun,
        had = spent.get(name) ?? [0, 0];
      spent.set(name, [had[0] + ms, Math.max(had[1], ms)]);
      now.set(name, (now.get(name) ?? 0) + ms);
      begun = t;
    },
    draw: (work: () => void) => {
      if (renderer.shadowMap.needsUpdate) shadows += 1;
      if (timer && turn % 6 === 0 && waiting.length < 4) {
        asked = gl.createQuery();
        if (asked) gl.beginQuery(timer.TIME_ELAPSED_EXT, asked);
      }
      work();
      if (timer && asked) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        waiting.push(asked);
        asked = null;
      }
    },
  };
};
