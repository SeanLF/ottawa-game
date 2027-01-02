import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Order, Person } from "../../life/people/person.ts";
import { utters } from "../../life/people/speech.ts";
import type { Ride } from "../../life/traffic/ride.ts";
import { answer, type Does, honker, long, word } from "./reply-rules.ts";

const LESSON = "manners-1",
  FACES = 0.02,
  FRESH = { since: -Infinity, last: -Infinity, slow: 0.6 };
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
  ready: (crowd: Folk | null): void => {
    if (crowd) learns(crowd);
  },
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
  thanks: (p: Person, crowd: Folk): void => {
    answers.ready(crowd);
    last = { says: "wave", t: uni.uT.value, x: Infinity, y: Infinity, look: 0 };
    if (knows) all.set(p, { said: last, reply: { said: last, does: "greets", since: last.t, told: true } });
  },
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
