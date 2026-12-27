import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import { solemn } from "../emotes/answers";
import type { Folk, Order, Person } from "../people/folk";
import { past } from "../core/past";
import { utters } from "../people/tongue.ts";
import { type Costumed, notice, notices, type Outfit, rests } from "./costumes.ts";
import { outfitOf } from "./recipe.ts";
import { chosen } from "./who";

const LESSON = "hails-1",
  FACES = 0.02,
  MOUNTIE = "serge-3",
  /** Whoever has something in his hands goes on with it. */ FREE = new Set(["walk", "stand", "talk", "hear"]);
interface Site {
  crowd: () => Folk | null /** He is in no trouble, on no fast ride and not in a game. */;
  calm: () => boolean;
}
let site: Site | null = null,
  taught: Folk | null = null,
  knows = false,
  next = 0,
  turn = 0,
  was = { t: 0, x: me.x, y: me.y, quick: 0 },
  now: { t: number; id: Costumed | Outfit | null } = { t: -1, id: null };
const all = new WeakMap<Person, { id: Costumed | Outfit; since: number; until: number; act: string }>();
const learns = (crowd: Folk): void => {
  if (taught === crowd) return;
  taught = crowd;
  knows = false;
  crowd
    .learn(LESSON)
    .then(() => {
      knows = true;
    })
    .catch((e: unknown) => {
      console.warn("nobody salutes", String(e));
    });
};
/** Once a frame: which costume they may say something about, or null. */
const shown = (t: number): Costumed | Outfit | null => {
  if (now.t === t) return now.id;
  const dt = t - was.t;
  if (dt > 0.2) was = { t, x: me.x, y: me.y, quick: dt < 1 ? Math.hypot(me.x - was.x, me.y - was.y) / dt : 0 };
  const { costume } = chosen(),
    wears = costume === "none" ? outfitOf(chosen()) : costume;
  now.t = t;
  now.id = wears === null || !site?.calm() || solemn() || was.quick > notices.slow ? null : wears;
  return now.id;
};
/** People near him react to his costume, each of them once. */
export const remarks = {
  begin: (to: Site): void => {
    site = to;
  },
  of: (p: Person, { child, spared, officer }: { child: boolean; spared: boolean; officer: boolean }): Order | null => {
    const t = uni.uT.value,
      id = shown(t),
      had = all.get(p);
    if (!id) return null;
    if (had?.id === id)
      return t < had.until
        ? { act: had.act, ...(had.act !== "stand" && { since: had.since }), pace: FACES, to: [me.x - p.x, me.y - p.y] }
        : null;
    if (Math.abs(p.x - me.x) > notices.salutes.far || Math.abs(p.y - me.y) > notices.salutes.far) return null;
    const crowd = site?.crowd();
    if (!crowd || (!officer && t < next)) return null;
    const mountie = officer && crowd.nameOf(p).endsWith(MOUNTIE);
    if (mountie && id === "mountie") learns(crowd);
    if (!officer && !FREE.has(crowd.parts.get(p)?.shown ?? "")) return null;
    const does = notice(
      id,
      past(),
      me,
      { x: p.x, y: p.y, face: p.face, own: p.own, child, spared, mountie, officer },
      turn,
    );
    if (!does || (does.does === "salutes" && !knows)) return null;
    all.set(p, {
      id,
      since: t,
      until: t + (does.does === "salutes" ? notices.salutes.lasts : notices.lasts),
      act: does.does === "salutes" ? "salutes" : "stand",
    });
    if (does.does === "asks") {
      next = t + rests(turn);
      turn += 1;
      note({ symbol: "bubble.left.fill", says: does.says }, 2200);
      utters(p, does.says, t);
    }
    return null;
  },
};
