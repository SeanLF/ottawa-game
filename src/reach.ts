export interface Spot { x: number; y: number }
export interface Eye extends Spot { vx: number; vy: number; look: number }
const SOON = 1.6;
export const MOST = 200;
export const farFrom = (x: number, y: number, me: Spot, goal: Spot | null): number => Math.min(Math.hypot(x - me.x, y - me.y), goal ? Math.hypot(x - goal.x, y - goal.y) : Infinity);
/** The smaller, the sooner a block is fetched. Whoever is at rest also gets what lies beside and behind him, after everything in view, so that a turn finds it there. */
export const worth = (x: number, y: number, me: Eye, goal: Spot | null, reach: number, forget: number, idle = false): number => {
  if (farFrom(x, y, me, goal) > forget - 40) return Infinity;
  const dx = x - (goal ? goal.x : me.x + me.vx * SOON), dy = y - (goal ? goal.y : me.y + me.vy * SOON), far = Math.hypot(dx, dy) || 1, v = far * (1.15 - 0.55 * ((dx * Math.cos(me.look) + dy * Math.sin(me.look)) / far));
  return v < reach ? v : idle ? reach + far : Infinity;
};
export const rim = (far: readonly number[], coming: number, most: number, gap: number): number => (far.length + coming < most ? Infinity : Math.max(...far) - gap);
export const surplus = <B>(all: Iterable<B>, far: (b: B) => number, most: number): B[] => { const list = [...all]; return list.length > most ? list.sort((a, b) => far(b) - far(a)).slice(0, list.length - most) : []; };
