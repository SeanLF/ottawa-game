import type { Vector3 } from "three";
import type { RawShape } from "./body-packing.ts";
import { armed, clipped, fitted, held, joined, type Round, shirt, softened, v3, weigher } from "./cloth-sewing.ts";

export const closes = (shapes: Record<string, RawShape>, body: Record<string, RawShape>): Record<string, RawShape> => {
  const LOW = 101,
    ARM = 19,
    dress = shapes.top,
    down = (v: number[]): number => armed(true, v[0] < 0 ? -1 : 1).down(v3(v[0], v[1], v[2])),
    sleeve = (v: number[]): boolean => v[1] > 96 && Math.abs(v[0]) > 17.5 + Math.max(0, 118 - v[1]);
  const isle = (u0: number, v0: number, u1: number, v1: number): number[] =>
      dress.uv.map(([u, v], k) => (u > u0 && u < u1 && v > v0 && v < v1 ? k : -1)).filter((k) => k >= 0),
    panel = (list: number[]): ((row: number[]) => number[]) =>
      fitted(
        list.map((k) => [dress.v[k][0], dress.v[k][1], 1]),
        list.map((k) => dress.uv[k]),
      ),
    panels: Record<string, (row: number[]) => number[]> = {
      front: panel(isle(0.36, 0.6, 0.64, 0.98)),
      back: panel(isle(0.37, 0.02, 0.63, 0.42)),
    };
  const print = (part: string, p: Vector3, s: Round | null): number[] => {
    const [u, v] = panels[s ? (Math.abs(s.a) < Math.PI / 2 ? "front" : "back") : part]([
      held(p.x, -16, 16),
      s ? 126 : Math.min(p.y, 138),
      1,
    ]);
    return [held(u, 0.36, 0.64), part === "front" ? Math.max(v, 0.45) : Math.min(v, 0.42)];
  };
  const kept = clipped(dress, (v) => (sleeve(v) ? down(v) - ARM : LOW - v[1])),
    under = joined(body.top, body.neck),
    arms = joined(body.top, body.arms),
    { shape } = shirt({
      hers: true,
      under,
      arms,
      over: dress,
      low: LOW,
      arm: ARM,
      ease: () => 0.9,
      neck: [139.5, 147.2, 148, 1.3],
      print,
      weigh: weigher(joined(under, body.arms)),
    });
  return {
    ...shapes,
    open: dress,
    top: softened(joined(kept, shape), 1.6, (v) =>
      sleeve(v) ? Math.abs(down(v) - ARM) < 4 : Math.abs(v[1] - LOW) < 4,
    ),
  };
};
