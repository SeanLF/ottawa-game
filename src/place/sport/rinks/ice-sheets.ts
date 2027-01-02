import { iceForms, rinkFrost } from "../../../base/contracts/surfaces.ts";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { uSeason } from "../../../base/core/shared-uniforms.ts";
import { type SolidSegment, segmentPost } from "../../../base/core/solid-volume.ts";
import type { Point } from "./loop-paths.ts";
import rules from "./rinks.json" with { type: "json" };

interface Barriers {
  box: [number, number, number, number];
  posts?: Topped<Post>[];
  solids?: SolidSegment[];
}
export interface Sheet extends Barriers {
  ring: Point[];
  level: number;
  frost: number;
}
export const sheets = new Set<Sheet>();
export const kept = new Map<string, Barriers & { when?: () => boolean }>();
export const frozen: { canal: (x: number, y: number) => number | null } = { canal: () => null };
export const holds = (ring: Point[], x: number, y: number): boolean => {
  let on = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const [ax, ay] = ring[j],
      [bx, by] = ring[k];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
};
export const boxOf = (ring: Point[]): Sheet["box"] => {
  const xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
export const frostOf = (kind: keyof typeof rules.kinds): number => rinkFrost(rules.kinds[kind].frost);
export const iceAt = (x: number, y: number): number | null => {
  const snow = uSeason.value.x;
  for (const {
    ring,
    level,
    box: [ax, ay, bx, by],
    frost,
  } of sheets)
    if (snow >= frost && x > ax && x < bx && y > ay && y < by && holds(ring, x, y)) return level;
  return iceForms(snow) ? frozen.canal(x, y) : null;
};
export const barred = (x: number, y: number, room: number): Topped<Post>[] => {
  const snow = uSeason.value.x,
    out: Topped<Post>[] = [],
    more = room + rules.round,
    near = ({ posts, solids, box: [ax, ay, bx, by] }: Barriers) => {
      if (!(x > ax - more && x < bx + more && y > ay - more && y < by + more)) return;
      out.push(...(posts?.filter((p) => Math.abs(p.x - x) < room && Math.abs(p.y - y) < room) ?? []));
      for (const solid of solids ?? []) {
        const post = segmentPost(solid, x, y, room);
        if (post) out.push(post);
      }
    };
  for (const s of sheets) if (snow >= s.frost) near(s);
  for (const p of kept.values()) if (p.when?.() ?? true) near(p);
  return out;
};
