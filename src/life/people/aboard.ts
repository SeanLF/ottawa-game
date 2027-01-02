import rules from "./aboard.json" with { type: "json" };

export interface Near {
  seed: number;
  far: number;
  mine: boolean;
  drives: boolean;
}
export const MOST = rules.most,
  MORE = rules.more,
  CUT = rules["far cut"];
export const backOf = (pose: string): number => (rules.back as Record<string, number>)[pose] ?? 0;
export const nigh = ({ seed, far, mine }: Near, full: ReadonlySet<number>): boolean =>
  far < (mine ? rules.own : rules.eyes) + (full.has(seed) ? rules.stays : 0);
export const picked = (near: Near[], full: ReadonlySet<number>): number => {
  const rank = (p: Near): number =>
    p.far - (full.has(p.seed) ? rules.stays : 0) - (p.mine && p.drives ? rules.driver : 0);
  near.sort((a, b) => rank(a) - rank(b));
  let fresh = rules["a frame"],
    count = 0;
  for (let k = 0; k < near.length && count < MOST; k += 1) {
    const p = near[k];
    if (!full.has(p.seed) && (fresh -= 1) < 0) continue;
    near[k] = near[count];
    near[count] = p;
    count += 1;
  }
  return count;
};
