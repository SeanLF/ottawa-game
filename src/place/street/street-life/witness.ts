import { input } from "../../../base/core/controls.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { see } from "../../../base/core/ui-store.ts";
import { world } from "../../../base/core/world-settings.ts";
import { watching } from "../../../life/parades/spectators.ts";
import type { Folk } from "../../../life/people/crowd.ts";
import type { Order, Person } from "../../../life/people/person.ts";
import { alarm } from "../../../life/traffic/alarm.ts";
import { remarks } from "../../../play/character/costume-remarks.ts";
import { answers } from "../../../play/emotes/crowd-replies.ts";
import { isBlade } from "../../../play/melee/blades.ts";
import { oath } from "../../../play/police/officer-costume.ts";
import { watchers } from "../../../play/tricks/trick-watchers.ts";
import { admired } from "./onlookers.ts";
import { next, paces, points, type Stare, unaware } from "./weapon-reaction.ts";

const LOOKS = 0.15,
  TELLS = 1,
  STEP = 1.2,
  POSES = "alarmed-1",
  FACES = 0.02;
interface Site {
  crowd: () => Folk | null;
  solid: (x: number, y: number) => unknown;
  serves: (p: Person) => boolean;
}
interface Seen {
  stare: Stare;
  asked: number;
}
interface Who {
  child: boolean;
  spared: boolean;
  minds: boolean;
  lead: Order | null;
}

let site: Site | null = null,
  held: "gun" | "blade" | null = null,
  knows: boolean | null = null,
  told = -99;
const all = new WeakMap<Person, Seen>();
const watched = { now: false };
const open = (p: Person): boolean => {
  const dx = me.x - p.x,
    dy = me.y - p.y,
    far = Math.hypot(dx, dy);
  for (let d = STEP; d < far - 0.6; d += STEP)
    if (site?.solid(p.x + (dx * d) / far, p.y + (dy * d) / far)) return false;
  return true;
};
const orderOf = ({ does, since }: Stare, p: Person): Order | null => {
  const to: [number, number] = [me.x - p.x, me.y - p.y],
    from = { x: me.x, y: me.y },
    still: Order = { act: "stand", pace: FACES, to };
  switch (does) {
    case "calm":
      return null;
    case "starts":
      return { act: "startle", since };
    case "stares":
      return still;
    case "hands":
      return knows ? { act: "yields", pace: FACES, to } : still;
    case "films":
      return knows ? { act: "films", pace: FACES, to } : still;
    case "back":
      return knows ? { act: "yields-back", pace: paces.step, to, backs: true } : still;
    case "hurries":
      return { act: "jog", pace: paces.walk, from };
    case "runs":
      return { act: "jog", pace: paces.run, from };
  }
};
export const witness = {
  begin: (to: Site): void => {
    site = to;
  },
  step: (): void => {
    const t = uni.uT.value,
      crowd = site?.crowd();
    admired.ready(crowd ?? null);
    held =
      input.layers.includes("armed") &&
      world.get().game === "none" &&
      me.lift < 3 &&
      !oath() &&
      see("hand") !== "fingergun"
        ? isBlade(see("hand"))
          ? "blade"
          : "gun"
        : null;
    if (!held) {
      watched.now = false;
      return;
    }
    if (knows === null && crowd) {
      knows = false;
      crowd
        .learn(POSES)
        .then(() => {
          knows = true;
        })
        .catch((e: unknown) => {
          console.warn("nobody puts the hands up", String(e));
        });
    }
    if (t - told < TELLS) return;
    told = t;
    alarm.raise({ kind: held === "gun" ? "weapon" : "blade", x: me.x, y: me.y, by: "player", t });
  },
  of: (p: Person, { child, spared, minds, lead }: Who): Order | null => {
    const had = all.get(p);
    if ((!held && !had) || !site || site.serves(p)) {
      const officer = site?.serves(p) ?? false;
      return (
        answers.of(p, { child, spared, officer }) ??
        (officer ? null : (watchers.of(p) ?? watching.of(p) ?? admired.of(p))) ??
        remarks.of(p, { child, spared, officer })
      );
    }
    if (lead) return lead.act === "jog" ? lead : null;
    const t = uni.uT.value,
      far = Math.hypot(me.x - p.x, me.y - p.y),
      now = had ?? { stare: unaware(), asked: t - LOOKS * (p.own % 1) };
    if (!had) all.set(p, now);
    if (t - now.asked >= LOOKS) {
      now.asked = t;
      const safe = child || spared,
        aimed =
          held === "gun" && !safe && input.hold("aim") > 0.3 && points(me, [Math.cos(me.look), Math.sin(me.look)], p);
      now.stare = next(now.stare, {
        t,
        own: p.own,
        held: held !== null,
        far,
        front: ((me.x - p.x) * Math.cos(p.face) + (me.y - p.y) * Math.sin(p.face)) / (far || 1),
        open: () => open(p),
        aimed,
        guards: safe || minds,
        blade: held === "blade",
      });
      if (held && !child && now.stare.saw === t) watched.now = true;
      if (!held && now.stare.does === "calm") all.delete(p);
    }
    return orderOf(now.stare, p) ?? answers.of(p, { child, spared, officer: false });
  },
};
