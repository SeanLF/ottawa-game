import { cityOf, type Id, shows, SOLAR } from "../cities/city.ts";
import { sounds } from "../games/sounds.ts";
import rules from "./air.json" with { type: "json" };
import { type From, type Heard, recorded } from "./recorded.ts";

type Spot = readonly number[];
/** The hour, the weather and the city he is in. `people` is the share of the busiest hour. */
export interface Here {
  x: number;
  y: number;
  look: number;
  lift: number;
  hour: number;
  month: number;
  snow: number;
  snowing: number;
  rain: number;
  bare: number;
  people: number;
  city: Id;
}
/** What the ground says about a spot, and how far the nearest neon light is. */
export interface Ground {
  wet: (x: number, y: number) => boolean;
  green: (x: number, y: number) => boolean;
  lamp: () => number;
}

const EACH = 0.1,
  CLOSE = 13,
  WIDE = 70,
  KEEPS = 40,
  TURN = 2.399963,
  EASE = 0.12,
  FROZEN = 0.5,
  HIGH = 70,
  HUSH = 45,
  HEARS = 900,
  SOON = 0.1;
/** How much it is `hour` between two hours, also over midnight, with half an hour to begin and to end. */
export const during = (hour: number, [from, to]: Spot, soft = 0.5): number => {
  const long = (to - from + 24) % 24 || 24,
    on = (hour - from + 24) % 24;
  return on > long ? 0 : Math.min(1, on / soft, (long - on) / soft);
};
/** How often a bell strikes now: only when the clock has just gone over the hour by itself, not when somebody has set it. */
export const struck = (was: number, now: number): number => {
  const went = (now - was + 24) % 24;
  return went > 0 && went < SOON && Math.floor(now) !== Math.floor(was) ? Math.floor(now) % 12 || 12 : 0;
};
/** The nearest of some places, and how far it is. */
export const closest = <T extends { at: Spot }>(all: readonly T[], x: number, y: number): { one: T; far: number } => {
  let one = all[0],
    far = Infinity;
  for (const p of all) {
    const d = Math.hypot(p.at[0] - x, p.at[1] - y);
    if (d < far) {
      far = d;
      one = p;
    }
  }
  return { one, far };
};
/** Between 0.3 and 1, never twice the same way. */
const gusts = (t: number): number =>
  0.65 + 0.2 * Math.sin(t * 0.37) + 0.15 * Math.sin(t * 0.91 + 1.3 * Math.sin(t * 0.13));
/** The chance that a bird calls in `dt` seconds: twice as often in the first two hours of its day, seldom in the rain. */
export const calls = (
  { months, hours, every }: { months: readonly number[]; hours: Spot; every: number },
  { hour, month, rain }: Pick<Here, "hour" | "month" | "rain">,
  dt: number,
): number =>
  months.includes(month)
    ? (dt / every) *
      during(hour, hours) *
      (during(hour, [hours[0], hours[0] + 2]) ? 2 : 1) *
      (1 - 0.85 * Math.min(1, rain))
    : 0;

/** The air of a place: water, birds, wind, rain, bells and what else belongs to that hour of the year and to that city. */
export const air = (ground: Ground) => {
  const { say, runs, wants } = recorded(sounds()),
    mills = rules.mills.at.map((at, k) => ({ at, rate: 0.52 + 0.035 * k }));
  /** A recording is fetched when it is wanted for the first time. */
  const run = (event: Heard): ReturnType<typeof runs> => {
    let on: ReturnType<typeof runs> | null = null;
    return (much, way, rate) => {
      if (on || much > 0) (on ??= runs(event))(much, way, rate);
    };
  };
  const [falls, locks, lapping, trickle, rain, leaves, cold, crickets, frogs, hum, market] = (
      [
        "falls",
        "locks",
        "lapping",
        "trickle",
        "rain",
        "leaves",
        "cold wind",
        "crickets",
        "frogs",
        "neon hum",
        "market",
      ] as const
    ).map(run),
    saws = [0, 1].map(() => ({ run: run("mill saw"), bites: false, left: 0, much: 0 }));
  const spots: { x: number; y: number; wet: boolean; green: boolean; close: boolean }[] = [],
    due: { at: number; go: () => void }[] = [];
  let wait = 0,
    clock = 0,
    turn = 0,
    was = -1,
    green = 0,
    shore = WIDE,
    side: Spot = [0, 1];
  /** Two spots each time, one at his feet and one farther off, on a spiral that comes to every side. */
  const looks = (x: number, y: number): void => {
    turn += 1;
    for (const close of [true, false]) {
      const far = close ? 2 + (CLOSE - 2) * ((turn * 0.618) % 1) : CLOSE + (WIDE - CLOSE) * ((turn * 0.618) % 1) ** 1.4,
        px = x + Math.cos(turn * TURN) * far,
        py = y + Math.sin(turn * TURN) * far;
      spots.push({ x: px, y: py, wet: ground.wet(px, py), green: close && ground.green(px, py), close });
    }
    if (spots.length > KEEPS * 2) spots.splice(0, 2);
    const wet = spots.filter((s) => s.wet).map((s) => ({ at: [s.x, s.y] })),
      near = wet.length ? closest(wet, x, y) : null,
      feet = spots.filter((s) => s.close);
    shore += ((near && near.far < WIDE ? near.far : WIDE * 3) - shore) * EASE;
    if (near) side = near.one.at;
    green += (feet.filter((s) => s.green).length / feet.length - green) * EASE;
  };
  wants("robin", "sparrow", "crow");
  return (dt: number, here: Here): void => {
    clock += dt;
    if ((wait -= dt) > 0 || document.hidden) return;
    const each = EACH - wait;
    wait = EACH;
    const { x, y, look, lift, hour, month, city, snow } = here,
      old = shows(city, "old"),
      dream = cityOf(city).streets === SOLAR,
      neon = shows(city, "neon");
    const from = ([px, py]: Spot, less = 0): From => {
      const dx = px - x,
        dy = py - y,
        flat = Math.hypot(dx, dy);
      return {
        left: flat < 1 ? 0 : 0.8 * Math.sin(Math.atan2(dy, dx) - look),
        far: Math.hypot(Math.max(0, flat - less), lift),
      };
    };
    const about = ([least, most]: Spot, to = Math.random() * 2 * Math.PI): From => {
      const far = least + (most - least) * Math.random();
      return from([x + Math.cos(to) * far, y + Math.sin(to) * far]);
    };
    const chance = (every: number): boolean => Math.random() < each / every,
      up: From = { left: 0, far: lift };
    looks(x, y);
    const white = snow > FROZEN,
      blows = gusts(clock),
      high = Math.min(1, lift / HIGH),
      land = 1 - Math.min(1, lift / HUSH),
      water = shore < WIDE ? 1 - shore / WIDE : 0,
      falling = closest(rules.falls, x, y),
      lock = closest(rules.locks, x, y),
      dry = 1 - 0.8 * Math.min(1, here.rain);

    falls(falling.far < HEARS ? (white ? 0.7 : 1) : 0, from(falling.one.at, 20));
    locks(lock.far < HEARS / 4 ? (white ? 0.2 : 1) : 0, from(lock.one.at, 30));
    lapping(water && !white ? (dream ? 0.6 : 1) : 0, { ...from(side), far: Math.hypot(shore, lift) });
    trickle(dream && !white ? Math.max(water ** 2, 0.5 * green) * land : 0, up);
    rain(Math.min(1, here.rain), up);
    leaves((1 - here.bare) * green * (1 - high) * blows, { left: 0, far: 0 });
    cold(
      Math.max(0.9 * high, 0.8 * Math.min(1, here.snowing), white ? 0.35 : 0) * blows,
      { left: 0, far: 0 },
      1 + 0.12 * high,
    );
    if (((white && here.snowing > 0.2) || high > 0.5) && chance(24)) say("gust", about([5, 20]), { much: blows });
    crickets(
      ((rules.crickets.months as Record<string, number>)[month] ?? 0) *
        during(hour, rules.crickets.hours) *
        (0.25 + 0.75 * green) *
        dry *
        (neon ? 0.2 : 1),
      up,
    );
    frogs(
      water
        ? ((rules.frogs.months as Record<string, number>)[month] ?? 0) *
            during(hour, rules.frogs.hours) *
            water *
            dry *
            (neon ? 0.2 : 1)
        : 0,
      { ...from(side), far: Math.hypot(shore, lift) },
    );
    const stalls = from(rules.market.at, rules.market.wide);
    market(stalls.far < HEARS / 3 ? here.people * (neon ? 1 : during(hour, rules.market.hours)) : 0, stalls);
    hum(neon ? 0.7 + 0.3 * blows : 0, { left: 0, far: neon ? ground.lamp() : 0 });

    const alive = dream ? 1.3 : neon ? 0.12 : 1,
      homes = { green: green * land, street: (1 - 0.6 * green) * land, water, sky: 1 };
    for (const bird of rules.birds)
      if (Math.random() < calls(bird, here, each) * homes[bird.lives as keyof typeof homes] * alive)
        say(
          bird.bird as Heard,
          about(
            bird.far,
            bird.lives === "water" ? Math.atan2(side[1] - y, side[0] - x) + Math.random() - 0.5 : undefined,
          ),
          { much: 0.6 + 0.4 * Math.random() },
        );
    if (dream && land && chance(14))
      say("wind chime", about([5, 24]), { much: blows, rate: [1, 0.891, 0.749][Math.floor(Math.random() * 3)] });
    if (neon && chance(90)) say("far siren", about([180, 480]), { rate: 0.94 + 0.08 * Math.random() });
    if (old && chance(260)) say("train whistle", about([350, 800]));

    const works =
        old && rules.mills.months[0] <= month && month <= rules.mills.months[1]
          ? during(hour, rules.mills.hours, 0.1)
          : 0,
      near = works
        ? mills.map((m) => ({ ...m, far: Math.hypot(m.at[0] - x, m.at[1] - y) })).sort((a, b) => a.far - b.far)
        : [];
    saws.forEach((saw, k) => {
      const mill = near[k];
      if ((saw.left -= each) < 0) {
        saw.bites = !saw.bites;
        saw.left = saw.bites ? 2.5 + Math.random() * 4 : 1 + Math.random() * 3;
      }
      saw.much += ((saw.bites ? 1 : 0.25) - saw.much) * 0.2;
      saw.run(
        mill && mill.far < HEARS ? works * saw.much : 0,
        mill ? from(mill.at, 12) : up,
        mill ? mill.rate * (saw.bites ? 0.96 : 1) : 1,
      );
    });

    const times = was < 0 ? 0 : struck(was, hour);
    was = hour;
    if (times) {
      const { ringing, tower } = rules,
        church = closest(
          rules.churches.filter((c) => old || !("past" in c)),
          x,
          y,
        ),
        toll = (at: Spot, rate: number, every: number, late: number): void => {
          for (let k = 0; k < times; k += 1)
            due.push({
              at: clock + late + k * every,
              go: () => {
                say("church bell", from(at), { rate });
              },
            });
        };
      toll(tower.at, tower.rate, tower.every, 0);
      if (church.far < ringing.far && during(hour, [ringing.hours[0] - 0.5, ringing.hours[1] + 0.5]))
        toll(church.one.at, church.one.rate, ringing.every, ringing.late);
      if (old && rules.mills.whistles.includes(Math.floor(hour)))
        due.push({
          at: clock + 4,
          go: () => {
            say("mill whistle", from(closest(mills, x, y).one.at), { rate: 0.82 });
          },
        });
    }
    for (let k = due.length - 1; k >= 0; k -= 1)
      if (due[k].at <= clock) {
        const [{ go }] = due.splice(k, 1);
        go();
      }
  };
};
