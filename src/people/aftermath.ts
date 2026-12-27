import { world } from "../core/world.ts";
import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import { solemn } from "../emotes/answers";
import type { Folk, Order, Person } from "./folk";
import { long } from "../games/zombies/soul.ts";
import { isBlade } from "../melee/blades.ts";
import { past } from "../core/past";
import { bygone, cast, type Danger, dangerOf, type Deed, type Does, lastOf, table } from "./bystanders.ts";
import { type Harm, harmOf, mild, rises, suffers } from "./harm.ts";
import { utters } from "./tongue.ts";
import { isHeld, isLow } from "./unhoused.ts";

interface Spot {
  x: number;
  y: number;
}
interface Site {
  crowd: () => Folk | null /** Mounties, guards and sentries do their own work. */;
  serves: (p: Person) => boolean /** Moves him a little. */;
  push: (dx: number, dy: number) => void /** What is big enough to hide behind. */;
  covers: () => Iterable<Spot> /** He stands again and may fall again. */;
  up: (p: Person) => void /** How high he is thrown just now. */;
  high: (p: Person) => number /** He is thrown and has not come to rest: what he does afterwards begins then. */;
  falls: (p: Person) => boolean /** Seconds that he needs to get up, once he has begun. */;
  wakes: (p: Person) => number | null;
}
interface Victim {
  p: Person;
  case: Case;
  harm: Harm;
  since: number;
  helped: number | null;
  up: number | null /** He lies by the rules of src/taking, not by these. */;
  theirs: boolean /** An ambulance is on its way to him, or it has been there for somebody who died. */;
  medics?: "come" | "came";
}
interface Case extends Spot {
  deed: Deed;
  danger: Danger;
  t: number;
  salt: number;
  had: Partial<Record<Does, number>>;
  first: Person;
}
interface Role {
  does: Does;
  case: Case;
  since: number;
  ends: number /** The side of the hurt one he kneels at. */;
  slot: 1 | -1;
  there: number | null;
  hide: Spot | null;
}
const AGAIN = 20,
  TWICE = 2,
  NEAR = 25,
  FACES = 0.02,
  SOON = 0.7,
  CHEST = 0.9,
  BESIDE = 0.62,
  SIDE = 0.4,
  REACH = 2.3,
  HOLDS = 0.95,
  GRIPS = 1.8,
  TOO_FAR = 45,
  HIDES = 22,
  BEHIND = 1.9,
  SAFE = 14,
  GOES = 70,
  SHAKES = 2.6,
  /** How fast they get up: who is hurt takes his time. */ RATES: Partial<Record<Harm, number>> = {
    falls: 1.2,
    hurt: 0.85,
  };
let site: Site | null = null,
  salt = 0;
const victims = new Map<Person, Victim>(),
  roles = new Map<Person, Role>(),
  ran: number[] = [];
const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y),
  to = (p: Spot, q: Spot): [number, number] => [q.x - p.x, q.y - p.y];
/** Where the chest of somebody is who lies on his back: behind his feet. */
const chest = (p: Person): Spot => ({ x: p.x - Math.cos(p.face) * CHEST, y: p.y - Math.sin(p.face) * CHEST });
const teach = (crowd: Folk): void => {
  for (const name of ["street-1", "alarmed-1"])
    crowd.learn(name).catch((e: unknown) => {
      console.warn(`no ${name}`, String(e));
    });
};
const hideout = (p: Person, from: Spot): Spot | null => {
  let best: Spot | null = null,
    least = HIDES;
  for (const c of site?.covers() ?? []) {
    const d = far(c, p),
      away = far(c, from);
    if (d < least && away > 4) {
      least = d;
      best = { x: c.x + ((c.x - from.x) / away) * BEHIND, y: c.y + ((c.y - from.y) / away) * BEHIND };
    }
  }
  return best;
};
/** Whoever is near enough and free to do something gets a part. */
const sees = (one: Case): void => {
  const crowd = site?.crowd();
  if (!crowd) return;
  const t = uni.uT.value,
    free = crowd.people
      .filter((p) => {
        const part = crowd.parts.get(p);
        return (
          part &&
          far(p, one) < table.far[one.danger] &&
          !roles.has(p) &&
          !victims.has(p) &&
          !crowd.child(p) &&
          !crowd.spared(p) &&
          !part.kid &&
          part.shown !== "pram" &&
          part.habit !== "officer" &&
          !isLow(part.does.act) &&
          !isHeld(part.does.act) &&
          part.does.act !== "helps" &&
          !site?.serves(p)
        );
      })
      .sort((a, b) => far(a, one) - far(b, one));
  cast(free, one.deed, one.danger, one.salt, one.had).forEach((d, k) => {
    const p = free[k],
      hide = d === "hides" ? hideout(p, me) : null,
      does = past() ? bygone(d) : d === "hides" && !hide ? "flees" : d,
      since = t + SOON * ((p.own * 0.618) % 1);
    if (does === "walks") return;
    one.had[does] = (one.had[does] ?? 0) + 1;
    roles.set(p, {
      does,
      case: one,
      since,
      ends: since + lastOf(does, p.own),
      slot: (one.had.kneels ?? 0) % 2 ? 1 : -1,
      there: null,
      hide,
    });
  });
};
const happened = (p: Person, deed: Deed, danger: Danger): Case => {
  const t = uni.uT.value,
    had = [...victims.values()]
      .map((v) => v.case)
      .find((c) => c.deed === deed && c.danger === danger && t - c.t < AGAIN && far(c, p) < NEAR);
  if (had) return had;
  return { deed, danger, x: p.x, y: p.y, t, salt: (salt += 1), had: {}, first: p };
};
const done = (p: Person): void => {
  victims.delete(p);
  site?.up(p);
};
const lying = (v: Victim, crowd: Folk): Order | null => {
  const { p, harm } = v,
    t = uni.uT.value;
  if (v.theirs) return null;
  if (site?.falls(p)) v.since = t;
  if (harm === "hurt" && v.up === null && !v.medics && rises(v.since, v.helped, t)) v.up = t;
  const now = suffers(harm, v.since, p.own * 0.3247, v.up, t, {
    struck: long("struck"),
    wake: site?.wakes(p) ?? long("wake"),
  });
  if (now)
    return {
      act: now.act,
      since: now.since,
      rate: RATES[harm],
      ...(now.lies ? { lies: true, high: site?.high(p) ?? 0 } : {}),
      ...(now.angry && far(p, me) < SAFE ? { pace: FACES, to: to(p, me) } : {}),
      gone:
        harm === "dead" &&
        (v.medics === "came"
          ? (p.x - me.x) * Math.cos(me.look) + (p.y - me.y) * Math.sin(me.look) < 0 || far(p, me) > TOO_FAR
          : v.medics === undefined && t - v.since > GOES && far(p, me) > TOO_FAR),
    };
  done(p);
  if (harm !== "hurt") return null;
  const friend = [...roles].find(([, r]) => r.does === "kneels" && r.there !== null && r.case === v.case)?.[0];
  if (friend) {
    roles.delete(friend);
    crowd.joins(friend, p);
  } else crowd.limps(p);
  return null;
};
const goes = (p: Person, goal: Spot, pace: number, near: number, by?: Person): Order | null =>
  far(p, goal) > near ? { act: pace > 2 ? "jog" : "walk", pace, to: to(p, goal), by } : null;
const plays = (p: Person, r: Role): Order | null => {
  const t = uni.uT.value,
    { case: one } = r,
    v = victims.get(one.first),
    hurt = v ? chest(v.p) : one,
    still = (act: string, at: Spot, since?: number): Order => ({ act, since, pace: FACES, to: to(p, at) }),
    stands = 4.2 + 2.6 * ((p.own * 0.7548) % 1),
    watches = (act: string): Order => goes(p, hurt, 1.5, stands + 0.8) ?? still(act, hurt),
    arrives = (): number => (r.there ??= t);
  if (t < r.since) return null;
  if (t > r.ends || (r.does === "kneels" && !v)) {
    roles.delete(p);
    return null;
  }
  switch (r.does) {
    case "walks":
      return null;
    case "looks":
      return watches("stand");
    case "films":
      return watches("films");
    case "calls":
      return watches("phone");
    case "kneels": {
      if (!v) return null;
      if (one.deed === "attack" && far(me, hurt) < SAFE) return still("stand", hurt);
      const side = {
          x: hurt.x - Math.sin(v.p.face) * BESIDE * r.slot,
          y: hurt.y + Math.cos(v.p.face) * BESIDE * r.slot,
        },
        go = r.there === null ? goes(p, side, 2.7, SIDE, v.p) : null;
      if (go) return go;
      arrives();
      v.helped ??= t;
      return { ...still("squat", hurt), by: v.p };
    }
    case "scolds": {
      const go = r.there === null && far(p, me) < TOO_FAR ? goes(p, me, 2.6, REACH) : null;
      if (go && t - r.since < 5) return go;
      if (r.there === null) {
        const lines = table.says[one.deed === "attack" ? "attack" : one.danger === "car" ? "car" : "bicycle"];
        if (far(p, me) < SAFE && !solemn()) {
          const line = lines[one.salt % lines.length];
          note({ symbol: "bubble.left.fill", says: line }, 2600);
          utters(p, line, t);
        }
      }
      const from = arrives(),
        round = Math.floor((t - from) / SHAKES);
      return round < 2 ? still("fist", me, from + round * SHAKES) : still("stand", me);
    }
    case "blocks":
      return (
        goes(p, { x: me.x + Math.cos(me.look) * 1.7, y: me.y + Math.sin(me.look) * 1.7 }, 3.2, 0.5) ??
        still("stand", me)
      );
    case "holds": {
      if (r.there === null) {
        const go = goes(p, me, 3.8, HOLDS);
        if (go) return go;
      }
      if (t - arrives() > GRIPS || me.lift > 1) {
        r.ends = t;
        return null;
      }
      const d = far(p, me);
      if (d > HOLDS) {
        const pull = Math.min(d - HOLDS, 0.12) / d;
        site?.push((p.x - me.x) * pull, (p.y - me.y) * pull);
      }
      return still("pram", me);
    }
    case "freezes":
      return t - r.since < 1.1 ? { act: "startle", since: r.since } : still("stand", hurt);
    case "flees":
      return {
        act: "jog",
        pace: 3.1 + 0.8 * ((p.own * 0.4142) % 1),
        from: one.deed === "attack" ? { x: me.x, y: me.y } : { x: one.x, y: one.y },
      };
    case "hides": {
      if (!r.hide) return null;
      const go = r.there === null ? goes(p, r.hide, 3.8, 0.6) : null;
      if (go) return go;
      arrives();
      return still("squat", me);
    }
  }
};
/** What comes after somebody was hurt in the ordinary city: what he does himself, and what those do who saw it. */
export const aftermath = {
  begin: (at: Site): void => {
    site = at;
  },
  /** A ride met him. Says how bad it is; who runs over three in a row did not do it by accident. */
  ran: (p: Person, ride: string, speed: number): Harm => {
    const crowd = site?.crowd(),
      t = uni.uT.value;
    if (!crowd) return "falls";
    const harm = mild(
        harmOf(ride, speed, crowd.parts.get(p)?.does.as === "old", (p.own * 0.8191) % 1),
        !world.get().crime,
      ),
      known = victims.get(p);
    while (ran.length && t - ran[0] > AGAIN) ran.shift();
    ran.push(t);
    if (harm !== "stumbles") teach(crowd);
    const one = known?.case ?? happened(p, ran.length > TWICE ? "attack" : "accident", dangerOf(ride));
    roles.delete(p);
    victims.set(p, { p, case: one, harm, since: t, helped: null, up: null, theirs: false });
    if (harm !== "stumbles") sees(one);
    return harm;
  },
  /** He struck or shot somebody. Says how far everybody runs. */
  attacked: (p: Person, by?: string): number => {
    const crowd = site?.crowd(),
      danger = by === undefined ? "gun" : isBlade(by) ? "blade" : "fist";
    if (!crowd) return table.panics[danger];
    teach(crowd);
    const one = happened(p, "attack", danger);
    roles.delete(p);
    victims.set(p, { p, case: one, harm: "hurt", since: uni.uT.value, helped: null, up: null, theirs: true });
    sees(one);
    return table.panics[danger];
  },
  /** He is down or not himself again yet, and nothing meets him twice. */
  suffers: (p: Person): boolean => victims.has(p),
  dead: (p: Person): boolean => victims.get(p)?.harm === "dead",
  /** The ambulance is called for him: he stays down until it comes. */
  awaits: (p: Person, on: boolean): void => {
    const v = victims.get(p);
    if (v) v.medics = on ? "come" : undefined;
  },
  /** They kneel beside him now, so whoever did makes room. */
  relieves: (p: Person): void => {
    const v = victims.get(p);
    for (const [, r] of roles) if (r.does === "kneels" && r.case === v?.case) r.ends = 0;
  },
  /** They have done what they could. Whoever died is gone when he looks away; the others stand up again by their rules. */
  helped: (p: Person): void => {
    const v = victims.get(p);
    if (v?.harm === "dead") v.medics = "came";
    else victims.delete(p);
  },
  of: (p: Person): Order | null => {
    const crowd = site?.crowd();
    if (!crowd || (!victims.size && !roles.size)) return null;
    const v = victims.get(p),
      r = v ? undefined : roles.get(p);
    return v ? lying(v, crowd) : r ? plays(p, r) : null;
  },
  /** Forgets who has gone away. */
  step: (people: readonly Person[]): void => {
    if (!victims.size && !roles.size) return;
    const here = new Set(people);
    for (const p of victims.keys()) if (!here.has(p)) victims.delete(p);
    for (const p of roles.keys()) if (!here.has(p)) roles.delete(p);
  },
  clear: (): void => {
    victims.clear();
    roles.clear();
  },
};
