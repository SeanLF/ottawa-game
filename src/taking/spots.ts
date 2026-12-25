import { offers } from "../rides/needs.ts";
import { part, type Stand, there } from "./stands.ts";
import { rides, type Spot } from "./taking.ts";

/** A ride somebody has left near a bench, a table or a stand. */
export interface Left extends Spot { key: string; kind: string; model: string; face: number; long: number }
const KINDS = Object.entries(rides.spots), KEEPS = 1.3, APART = 0.5, SHARES = 0.83929, SALTS = [0.61803, 0.7549, 0.5698, 0.3247, 0.4142, 0.2361, 0.7321];
/** Every kind has one place in each square of its own size, always the same one, so it is never far and never in a row. Squares he has been near are remembered in `known`. A bench belongs to one kind only. */
export const spots = (look: (kinds: readonly string[], x: number, y: number, far: number) => readonly Stand[]) => {
  const known = new Map<string, Left | null>();
  const place = (kind: string, mine: number, i: number, j: number, dream: boolean): Left | null => {
    const { every, by, out, side, turn, long, dream: quiet } = rides.spots[kind], x = (i + 0.5) * every, y = (j + 0.5) * every;
    const all = look(by, x, y, every * Math.SQRT1_2).filter((s) => there(s, dream) && Math.floor(part(s.seed, SHARES) * KINDS.length) === mine && Math.floor(s.x / every) === i && Math.floor(s.y / every) === j);
    if (!all.length) return null;
    const salt = SALTS[mine % SALTS.length];
    const s = all.reduce((a, b) => (part(b.seed, salt) < part(a.seed, salt) ? b : a)), to = part(s.seed, 0.7549) < 0.5 ? 1 : -1, c = Math.cos(s.face), n = Math.sin(s.face);
    return { key: `${kind} ${s.x} ${s.y}`, kind, model: (dream && quiet) || kind, long, x: s.x + c * out - n * side * to, y: s.y + n * out + c * side * to, face: s.face + turn };
  };
  return (me: Spot, snow: number, dream: boolean): Left[] => KINDS.flatMap(([kind, { every, needs }], k) => {
    if (needs && !offers(needs, snow)) return [];
    const far = rides.stands.room * KEEPS, found: Left[] = [], [i0, i1, j0, j1] = [me.x - far, me.x + far, me.y - far, me.y + far].map((v) => Math.floor(v / every));
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) {
      const key = `${kind} ${i} ${j} ${dream}`, one = known.get(key) ?? place(kind, k, i, j, dream);
      if (one) known.set(key, one);
      if (one && Math.hypot(one.x - me.x, one.y - me.y) < far) found.push(one);
    }
    return found;
  }).filter((one, k, all) => !all.slice(0, k).some((o) => Math.hypot(o.x - one.x, o.y - one.y) < (o.long + one.long) / 2 + APART));
};
/** Whether the whole length of it has room there. */
export const roomy = ({ x, y, face, long }: Left, free: (x: number, y: number) => boolean): boolean => [-0.5, 0, 0.5].every((s) => free(x + Math.cos(face) * long * s, y + Math.sin(face) * long * s));
