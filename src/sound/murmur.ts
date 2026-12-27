import { alarm } from "../traffic/alarm.ts";
import { me } from "../core/core";
import { sounds } from "../games/sounds.ts";
import { type Heard, recorded } from "./recorded.ts";

interface Body {
  x: number;
  y: number;
  pace: number;
}
const EACH = 0.3,
  HEARS = 45,
  HALF = 12,
  WALKS = 0.35,
  NEAR = 25,
  FEW = 3,
  APART = 5,
  SOON = 0.35;
/** From how many talking people on each recording is right: nothing, full, full, gone. Nobody may be understood in one, or he hears the same sentence every half minute; a few people make no sound. */
const SIZES: readonly (readonly [Heard, number, number, number, number])[] = [["crowd", 9, 30, 1e9, 1e9]];
const GASPS = { shot: 1, blast: 1, glass: 0.5, weapon: 0.6, blade: 0.5, zombie: 0.8, scream: 0 };
/** How much of a recording belongs to `n` people. */
const share = (n: number, [none, full, still, gone]: readonly [number, number, number, number]): number =>
  Math.max(0, Math.min(1, (n - none) / (full - none), gone > still ? (gone - n) / (gone - still) : 1));
/** The talk of the people round him, by how many there are, and the breath they all take when something frightens them. */
export const murmur = () => {
  const own = sounds(),
    kept = recorded(own),
    runs = SIZES.map(([event, ...on]) => ({ on, run: kept.runs(event) }));
  let wait = 0,
    close = 0,
    side = 0,
    last = -APART;
  kept.wants("gasps");
  alarm.on(({ kind, t }) => {
    const much = GASPS[kind];
    if (!much || close < FEW || t - last < APART) return;
    last = t;
    kept.say("gasps", { left: side, far: 6 }, { much, after: SOON });
  });
  /** `beside`: how many more talk round him in a great crowd that is not made of people of the street. */
  return (dt: number, people: readonly Body[], beside = 0): void => {
    if ((wait -= dt) > 0 || document.hidden) return;
    wait = EACH;
    let talk = beside,
      pull = 0;
    close = 0;
    for (const p of people) {
      const dx = p.x - me.x,
        dy = p.y - me.y,
        far = Math.hypot(dx, dy);
      if (far > HEARS) continue;
      const much = (p.pace > 0 ? WALKS : 1) / (1 + (far / HALF) ** 2);
      talk += much;
      pull += much * Math.sin(Math.atan2(dy, dx) - me.look);
      if (far < NEAR) close += 1;
    }
    side = talk ? (0.6 * pull) / talk : 0;
    for (const { on, run } of runs) run(share(talk, on), { left: side, far: me.lift });
  };
};
