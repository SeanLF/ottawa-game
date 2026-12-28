import { liftRule } from "./lift.ts";
import type { Edge } from "./along.ts";
import type { Mesh, Shape } from "./kerbs.worker.ts";

type Height = (x: number, y: number) => number;
type Spot = [x: number, y: number];
interface Heights {
  base: Height;
  top: Height;
}

const TURN = 0.5236,
  RAISED = 0.004,
  OUT = 0.15;

interface Fields {
  road: Height;
  walk: Height;
}

const facing = (mesh: Mesh, a: number, b: number, other: number) => {
  const left =
      (mesh.x[b] - mesh.x[a]) * (mesh.y[other] - mesh.y[a]) - (mesh.y[b] - mesh.y[a]) * (mesh.x[other] - mesh.x[a]),
    [p, q] = left >= 0 ? [a, b] : [b, a],
    from: Spot = [mesh.x[p], mesh.y[p]],
    to: Spot = [mesh.x[q], mesh.y[q]],
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    inward: Spot = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
  return { from, to, long, inward };
};

export const stoneShape = (mesh: Mesh, { road, walk }: Fields, { base, top }: Heights) => {
  const at: number[] = [],
    kerbs: Edge[] = [],
    uv: number[] = [],
    cos = Math.cos(TURN),
    sin = Math.sin(TURN),
    push = (...corners: [Spot, number][]) => {
      for (const [[x, y], h] of corners) {
        at.push(x, h, -y);
        uv.push((x * cos + y * sin) / 1.5, (y * cos - x * sin) / 1.5);
      }
    },
    quad = (a: [Spot, number], b: [Spot, number], c: [Spot, number], d: [Spot, number]) => push(a, b, c, a, c, d);
  for (const edge of mesh.edges.values()) {
    if (edge.count !== 1) continue;
    const { from, to, long, inward } = facing(mesh, edge.a, edge.b, edge.other);
    if (!(long > 1e-4)) continue;
    const moved = ([x, y]: Spot, by: number): Spot => [x + inward[0] * by, y + inward[1] * by],
      up = (p: Spot): [Spot, number] => [p, top(...p) + RAISED],
      down = (p: Spot): [Spot, number] => [p, base(...p) - liftRule.under];
    const beyond: Spot = [(from[0] + to[0]) / 2 - inward[0] * OUT, (from[1] + to[1]) / 2 - inward[1] * OUT];
    if (road(...beyond) > 0) {
      kerbs.push([...from, ...to]);
      quad(up(from), up(to), up(moved(to, liftRule.wide)), up(moved(from, liftRule.wide)));
      quad(down(from), down(to), up(to), up(from));
    } else if (walk(...beyond) < 0) {
      const low = (p: Spot): [Spot, number] => [moved(p, -liftRule.fall), base(...moved(p, -liftRule.fall)) + RAISED];
      quad(low(from), low(to), [to, top(...to)], [from, top(...from)]);
    }
  }
  const shape: Shape | null = at.length ? { positions: new Float32Array(at), uvs: new Float32Array(uv) } : null;
  return { shape, kerbs };
};
