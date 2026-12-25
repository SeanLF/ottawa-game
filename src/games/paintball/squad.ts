export interface Spot { x: number; y: number }
export interface Post extends Spot { r: number }
export type Does = "runs" | "hides" | "aims" | "out";
export interface Mind { does: Does; since: number; until: number; peeks: number; goal: Spot | null; safe: number }
export interface Sense { t: number; sees: boolean; there: boolean; stuck: boolean; hit: boolean; roll: number }
export interface Ways { out: number; safe: number; hides: number[]; aims: number[]; peeks: number; runs: number }
const between = ([a, b]: number[], roll: number) => a + (b - a) * roll;
export const fresh = (t: number): Mind => ({ does: "runs", since: t, until: Infinity, peeks: 0, goal: null, safe: t });
/** What a player does next: runs to cover, hides, looks out and shoots, and after a few looks goes on to the next cover. Whoever is hit walks off with both hands up. */
export const next = (m: Mind, { t, sees, there, stuck, hit, roll }: Sense, ways: Ways): Mind => {
  const to = (does: Does, lasts: number, more: Partial<Mind> = {}): Mind => ({ ...m, does, since: t, until: t + lasts, ...more });
  if (hit && m.does !== "out" && t >= m.safe) return to("out", ways.out, { goal: null, peeks: 0 });
  if (m.does === "out") return t < m.until ? m : to("runs", ways.runs, { safe: t + ways.safe, goal: null });
  if (m.does === "runs") return there ? to("hides", between(ways.hides, roll) * 0.5) : stuck || t > m.until ? to("aims", between(ways.aims, roll), { goal: null }) : m;
  if (t < m.until && !(m.does === "aims" && !sees && t - m.since > ways.aims[0])) return m;
  if (m.does === "hides") return to("aims", between(ways.aims, roll), { peeks: m.peeks + 1 });
  return m.peeks >= ways.peeks || !sees || !m.goal ? to("runs", ways.runs, { goal: null, peeks: 0 }) : to("hides", between(ways.hides, roll));
};
const ROOM = 0.6;
/** The best place to stand behind something: hidden from the others, at a good distance from them, not far to walk and not taken. */
export const cover = (me: Spot, foe: Spot, posts: readonly Post[], taken: readonly Spot[], [near, far]: number[], open: (x: number, y: number) => boolean): Spot | null => {
  let best: Spot | null = null, least = Infinity;
  for (const p of posts) {
    const dx = p.x - foe.x, dy = p.y - foe.y, away = Math.hypot(dx, dy);
    if (p.r < 0.18 || away < near || away > far) continue;
    const x = p.x + dx / away * (p.r + ROOM), y = p.y + dy / away * (p.r + ROOM), walk = Math.hypot(x - me.x, y - me.y);
    if (walk < 1.5 || taken.some((q) => Math.hypot(q.x - x, q.y - y) < 2.2) || !open(x, y)) continue;
    const price = walk + Math.abs(away - (near + far) * 0.45) * 0.5 - Math.min(1.2, p.r) * 5;
    if (price < least) { least = price; best = { x, y }; }
  }
  return best;
};
/** Whether nothing stands between two spots. */
export const clear = (a: Spot, b: Spot, wall: (x: number, y: number) => boolean, step = 0.8): boolean => { const far = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(far / step)); for (let k = 1; k < n; k += 1) if (wall(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false; return true; };
/** Who is ahead, and when the round ends. */
export const ends = ([ours, theirs]: readonly number[], goal: number): "won" | "lost" | null => (ours >= goal ? "won" : theirs >= goal ? "lost" : null);
