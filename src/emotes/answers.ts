import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import type { Folk, Order, Person } from "../people/folk";
import { happen } from "../core/happens.ts";
import { utters } from "../people/tongue.ts";
import type { Ride } from "../traffic/traffic";
import { world } from "../core/world";
import { answer, type Does, honker, long, word } from "./answer.ts";

const LESSON = "manners-1",
  FACES = 0.02,
  /** A driver who had not looked yet sees him now. */ FRESH = { since: -Infinity, last: -Infinity, slow: 0.6 };
/** Round the War Memorial nobody makes a joke of anything. */
const GRAVE = { x: 95, y: 374, far: 42 };
export const solemn = (): boolean => Math.hypot(me.x - GRAVE.x, me.y - GRAVE.y) < GRAVE.far;
interface Said {
  says: "wave" | "rude";
  t: number;
  x: number;
  y: number;
  look: number;
}
interface Reply {
  said: Said;
  does: Does;
  since: number;
  told: boolean;
}

let last: Said | null = null,
  taught: Folk | null = null,
  knows = false,
  greeted: Said | null = null,
  words = 0;
const all = new WeakMap<Person, { said: Said; reply: Reply | null }>();
const learns = (crowd: Folk): void => {
  if (taught === crowd && knows) return;
  taught = crowd;
  crowd
    .learn(LESSON)
    .then(() => {
      knows = true;
    })
    .catch((e: unknown) => {
      taught = null;
      console.warn("nobody answers him", String(e));
    });
};
export const answers = {
  /** They learn it while he lifts his hand. */
  ready: (crowd: Folk | null): void => {
    if (crowd) learns(crowd);
  },
  /** He waves, or shows them a finger. */
  shown: (says: "wave" | "rude", crowd: Folk | null, rides: readonly Ride[]): void => {
    answers.ready(crowd);
    if (says === "rude" && solemn()) {
      last = null;
      return;
    }
    last = { says, t: uni.uT.value, x: me.x, y: me.y, look: me.look };
    const r =
      says === "rude"
        ? honker(
            last,
            rides.filter((r) => r.by && !r.team && !r.left && r.fleet !== "bikes"),
          )
        : null;
    if (r) r.eyes = { ...(r.eyes ?? FRESH), honks: true };
  },
  /** Somebody got a present from him. */
  thanks: (p: Person, crowd: Folk): void => {
    answers.ready(crowd);
    last = { says: "wave", t: uni.uT.value, x: Infinity, y: Infinity, look: 0 };
    if (knows) all.set(p, { said: last, reply: { said: last, does: "greets", since: last.t, told: true } });
  },
  /** What this one does about it now. */
  of: (p: Person, { child, spared, officer }: { child: boolean; spared: boolean; officer: boolean }): Order | null => {
    const t = uni.uT.value;
    if (!last || t - last.t > 6) return null;
    let mine = all.get(p);
    if (mine?.said !== last) {
      const got = knows
        ? answer(last.says, last, { x: p.x, y: p.y, face: p.face, own: p.own, child, spared, officer })
        : null;
      if (!knows) return null;
      mine = {
        said: last,
        reply: got && { said: last, does: got.does, since: Math.max(t, last.t + got.after), told: false },
      };
      all.set(p, mine);
    }
    const { reply } = mine;
    if (!reply || t < reply.since || t > reply.since + long(reply.does)) return null;
    if (!reply.told) {
      reply.told = true;
      if (reply.does === "refuses") happen("gestured", "officer");
      if (reply.does === "greets" && greeted !== last && !solemn()) {
        greeted = last;
        const says = word(world.get().style, p.own, words);
        if (says) {
          words += 1;
          note({ symbol: "bubble.left.fill", says }, 1800);
          utters(p, says, t);
        }
      }
    }
    const to: [number, number] = [me.x - p.x, me.y - p.y];
    return reply.does === "looks"
      ? { act: "stand", pace: FACES, to }
      : { act: reply.does, since: reply.since, pace: FACES, to };
  },
};
