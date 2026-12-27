import { jet } from "../planes/jet.ts";
import type { World } from "../page/chrome";
import { input } from "../core/controls";
import { sky } from "../fly/sky.ts";
import { onHappen } from "../core/happens.ts";
import { doable } from "../tricks/rules.ts";
import { world as record } from "../core/world";
import {
  calm,
  type Counts,
  type Facts,
  fresh,
  hintOf,
  next,
  type Offer,
  restored,
  saved,
  type Situation,
  skipped,
} from "./guide.ts";
import { learning } from "./learning.ts";
import { away } from "./places";
import { see, show } from "./view";

const KEY = "guide",
  TRIP = 5,
  SKY = 0.75,
  GROUND = -0.85,
  STARES = 2.5,
  STUCK = 1.4,
  SLOW = 0.35,
  FREE = 0.8,
  ALONE = 8,
  AIR = 3,
  FAR = 220,
  RESTS = 14,
  ROLLS = 30,
  WILD = new Set(["took", "fired"]);
/** Looks at what he does and where he stands, and lets the rules in `guide.ts` say what he sees. */
export const lesson = (world: World) => {
  const { me, still } = world,
    begins = new URLSearchParams(location.search).get("guide") === "1";
  let m = begins ? fresh() : restored(localStorage.getItem(KEY)),
    on = begins || !still,
    kept = saved(m),
    drawn = "",
    trouble = false,
    offer: Offer | null = null,
    was = { ...me, trip: false, open: false, ride: record.get().ride, style: record.get().style };
  let up = 0,
    down = 0,
    against = 0,
    rests = 0,
    far = 0,
    alone = 0,
    hops = 0,
    stunts = 0,
    rolls = 0,
    freed = 0;
  const draw = () => {
    const hint = on ? hintOf(m, input.device(), offer, !input.mice()) : null,
      step = see("sizing") ? "size" : (hint?.id ?? ""),
      text = step + JSON.stringify(hint);
    if (text === drawn) return;
    drawn = text;
    show("hint", hint);
    show("step", step);
  };
  const keep = () => {
    const text = saved(m);
    if (text !== kept && !still) localStorage.setItem(KEY, text);
    kept = text;
  };
  const facts = (dt: number): Facts => {
    const { ride, style, game } = record.get(),
      trip = !!world.tour(),
      open = see("finding") || see("map") === "large",
      foot = ride === "walk" && !jet.now,
      stick = Math.hypot(...input.stick("walk")),
      went = away(me, was),
      did: Partial<Counts> = {},
      when: Situation[] = [];
    const turned = trip || was.trip ? 0 : Math.abs(me.look - was.look) + Math.abs(me.tilt - was.tilt),
      notice = see("notice"),
      low = me.lift < 1;
    if (!trip && !was.trip) {
      /** A bike turns him too, so there only his thumb or his mouse counts. */
      did.turned = foot || Math.abs(input.stick("look")[0]) > 0.3 ? turned : 0;
      /** A car may push him along, and that is not walking. */
      if (foot && low && stick > 0.1) did.walked = Math.min(went, dt * 12);
      if (!foot) did.ridden = Math.min(went, dt * 40);
      if (foot && input.hurries()) did.ran = dt;
      if (foot) {
        did.climbed = Math.max(0, me.lift - was.lift);
        did.sunk = input.hold("sink") > 0.3 ? Math.max(0, was.lift - me.lift) : 0;
      }
    }
    if (trip && !was.trip) {
      did.trips = 1;
      did.walked = TRIP;
    }
    if (open && !was.open) did.finds = 1;
    if (!foot && ride !== was.ride) did.mounted = 1;
    if (style !== was.style) did.swaps = 1;
    did.jumped = hops;
    did.tricked = stunts;
    hops = stunts = 0;
    rolls = foot || trip || ride !== was.ride ? 0 : rolls + went;
    up = me.tilt > SKY && low ? up + dt : 0;
    down = me.tilt < GROUND && low ? down + dt : 0;
    if (low && !trip && stick > 0.5 && went < SLOW * dt) {
      against += dt;
      freed = 0;
    } else if ((freed += went) > FREE || trip) against = freed = 0;
    alone = turned > 0.002 ? 0 : alone + (did.walked ?? 0);
    far = foot && !trip ? far + (did.walked ?? 0) : 0;
    const active =
      trip ||
      stick > 0 ||
      turned > 0.002 ||
      input.down.size > 0 ||
      input.hold("rise") > 0 ||
      input.hold("sink") > 0 ||
      !!did.mounted;
    rests = active || !foot || !low ? 0 : rests + dt;
    offer = see("told") && notice.action ? { action: notice.action, says: notice.says } : null;
    if (offer && input.hold(offer.action) > 0.3) did.accepted = 1;
    if (foot && low && me.indoors == null && !trip) when.push("foot");
    if (!foot) when.push("riding");
    if (rolls > ROLLS && doable(ride).length) when.push("tricks");
    if (alone > ALONE && !trip) when.push("one hand");
    if (up > STARES) when.push("sky");
    if (down > STARES) when.push("ground");
    if (against > STUCK) when.push(foot ? "wall" : "stuck");
    if (foot && low && (see("game")?.leaves?.now ?? 0) > 0) when.push("hunted");
    if (foot && me.lift > AIR && !trip && !sky.other) when.push("air");
    if (offer && foot) when.push("offer");
    if (far > FAR) when.push("far");
    if (rests > RESTS && game === "none") when.push("rests");
    const seen: Facts = { dt, who: input.device(), did, active, when, trouble };
    trouble = false;
    return seen;
  };
  const step = (dt: number) => {
    if (!on) return;
    const { ride, style, game, camera } = record.get(),
      { sheet, telling, wheel } = { sheet: see("sheet"), telling: see("telling"), wheel: see("wheel") };
    /** While he reads, plays or chooses something, nobody teaches him. */
    if (
      world.shown() &&
      !see("sizing") &&
      sheet === "none" &&
      !telling &&
      !wheel &&
      game === "none" &&
      camera !== "photo"
    ) {
      const now = facts(dt),
        open = see("finding") || see("map") === "large";
      m = next(m, open ? { ...now, dt: 0 } : now);
      was = { ...me, trip: !!world.tour(), open, ride, style };
      keep();
    }
    learning.on = calm(m, input.device());
    draw();
  };
  /** A plain hop and a fall teach him nothing about the stick. */
  onHappen(({ what, kind }) => {
    if (what === "jumped") hops += 1;
    if (what === "trick" && kind !== "hop" && kind !== "missed") stunts += 1;
    if (WILD.has(what)) trouble = true;
  });
  return {
    step,
    /** One press ends the lessons; what the city needs him to know still comes when he needs it. */
    skip: () => {
      const { now } = m;
      if (!on || !now || now.id === "all") return false;
      m = skipped(m);
      keep();
      draw();
      return true;
    },
    start: () => {
      m = fresh({ asked: true });
      on = true;
      keep();
      draw();
    },
  };
};
export type Lesson = ReturnType<typeof lesson>;
