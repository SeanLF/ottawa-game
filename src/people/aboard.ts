import rules from "./aboard.json" with { type: "json" };

/** Somebody in a bus or a train: a number nobody else has, how far he is from the eyes of the player, whether it is the player's own bus, and whether he drives it. */
export interface Near {
  seed: number;
  far: number;
  mine: boolean;
  drives: boolean;
}
/** So many in full, so many after them with the plain face and the plain body of the people across the street, and how far the finer of the two baked cuts goes. */
export const MOST = rules.most,
  MORE = rules.more,
  CUT = rules["far cut"];
/** Who reads his phone leans forward, so he sits further back in the seat. */
export const backOf = (pose: string): number => (rules.back as Record<string, number>)[pose] ?? 0;
/** Whether he is close enough to be drawn as the people on the street are. Who is already stays so a little longer, or he would flicker at the edge. */
export const nigh = ({ seed, far, mine }: Near, full: ReadonlySet<number>): boolean =>
  far < (mine ? rules.own : rules.eyes) + (full.has(seed) ? rules.stays : 0);
/** Puts whoever is drawn in full first and says how many these are: the driver of his own bus, whom he sees from every seat, then the nearest, and no more than a few new ones in one frame, because the first look at somebody costs time. */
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
