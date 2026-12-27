import { sounds } from "../games/sounds.ts";
import { onHappen } from "../core/happens.ts";
import { type Heard, type Manner, recorded } from "../sound/recorded.ts";
import type { Make } from "../taking/makes.ts";

/** How the engine of a make sounds: turns a second when it idles and at the red line, where its gears end in m/s, and at how many turns each of its recordings was made. */
export interface Voice {
  is: "petrol" | "diesel" | "electric" | "bike";
  idle: number;
  red: number;
  gears: readonly number[];
  loops: readonly number[] /** A hybrid: below this speed, in m/s, only its electric motor is heard. */;
  under?: number /** It pops from the pipe when he lifts off. */;
  pops?: boolean;
}
const PETROL: Voice = {
  is: "petrol",
  idle: 14.5,
  red: 57,
  gears: [6, 11, 17, 25, 36, 80],
  loops: [14.5, 35, 46.7, 69.5],
};
export const VOICES = {
  motor: PETROL,
  /** No gears and no idling: a whine that climbs with the speed, made here and not recorded. */
  electric: { is: "electric", idle: 0, red: 1, gears: [80], loops: [] },
  heavy: { is: "diesel", idle: 10.3, red: 31, gears: [2.6, 4.6, 7.2, 10.4, 15, 22, 80], loops: [10.3, 14.3, 22.3, 30] },
  bike: { is: "bike", idle: 30, red: 165, gears: [13, 21, 30, 39, 52], loops: [30, 95] },
} satisfies Record<string, Voice>;
const HYBRID: Voice = { ...PETROL, under: 11.1 },
  WILD: Voice = { ...PETROL, pops: true },
  QUICK = 10;
export const voiceOf = (kind: "motor" | "heavy" | "bike", make?: Pick<Make, "runs" | "launch">): Voice =>
  kind === "bike"
    ? VOICES.bike
    : make?.runs === "electric"
      ? VOICES.electric
      : kind === "heavy" || make?.runs === "diesel"
        ? VOICES.heavy
        : make?.runs === "hybrid"
          ? HYBRID
          : make && make.launch >= QUICK
            ? WILD
            : PETROL;

/** Its pitch at a speed: it climbs through each gear and falls back at the next one. With the gas shut it hangs lower. */
export const pitched = ({ idle, red, gears }: Voice, speed: number, gas: number): number => {
  const v = Math.abs(speed),
    k = Math.max(
      0,
      gears.findIndex((g) => v < g),
    ),
    top = gears[k],
    low = k ? gears[k - 1] * 0.55 : 0,
    share = Math.min(1, Math.max(0, (v - low) / (top - low)));
  return Math.max(idle, idle + (red - idle) * share * (0.78 + 0.22 * gas));
};
/** How much of each recording is heard at these turns: the two nearest, at one strength together. */
export const mix = (loops: readonly number[], turns: number): number[] => {
  const above = loops.findIndex((l) => turns < l),
    where =
      above < 0
        ? loops.length - 1
        : above === 0
          ? 0
          : above - 1 + Math.log(turns / loops[above - 1]) / Math.log(loops[above] / loops[above - 1]);
  return loops.map((_, k) => Math.max(0, Math.cos((Math.min(1, Math.abs(where - k)) * Math.PI) / 2) - 1e-9));
};

/** What he does in the driver's seat from one picture to the next. `speed` is how fast it goes either way. */
export interface Frame {
  voice: Voice | null;
  speed: number;
  gas: number;
  hand?: boolean;
}
export interface Drive {
  voice: Voice | null;
  speed: number /** How fast it gains, smoothed. */;
  gains: number /** Seconds that the gas has been shut, and open. */;
  shut: number;
  open: number;
  gear: number;
  hand: boolean /** Seconds until the tyres may cry again. */;
  quiet: number;
  rolled: boolean;
}
export type Cue = "in" | "out" | "pull" | "lift" | "shift" | "brake" | "hand" | "halt";
export const PARKED: Drive = {
  voice: null,
  speed: 0,
  gains: 0,
  shut: 1,
  open: 0,
  gear: 0,
  hand: false,
  quiet: 0,
  rolled: false,
};
const SHUT = 0.15,
  OPEN = 0.7,
  RESTED = 0.4,
  PUSHED = 1,
  FAST = 8,
  CRIES = -6.5,
  AGAIN = 1.5,
  ROLLS = 3,
  STANDS = 0.3,
  SAFE = 4;
export const drives = (was: Drive, { voice, speed, gas, hand = false }: Frame, dt: number): [Drive, Cue[]] => {
  /** Who leaves it at speed was thrown: no door opens then. */
  if (!voice) return [PARKED, was.voice && was.speed < SAFE ? ["out"] : []];
  if (voice !== was.voice) return [{ ...PARKED, voice, speed, hand }, ["in"]];
  const cues: Cue[] = [],
    gear = Math.max(
      0,
      voice.gears.findIndex((g) => speed < g),
    ),
    gains = dt ? was.gains + ((speed - was.speed) / dt - was.gains) * (1 - Math.exp(-8 * dt)) : was.gains;
  let { quiet, rolled } = was;
  quiet = Math.max(0, quiet - dt);
  if (gas > OPEN && was.shut >= RESTED) cues.push("pull");
  if (gas < SHUT && was.open >= PUSHED && speed > FAST) cues.push("lift");
  if (gear !== was.gear && speed > ROLLS) cues.push("shift");
  if (gains < CRIES && speed > FAST && !quiet) {
    cues.push("brake");
    quiet = AGAIN;
  }
  if (hand && !was.hand && speed > 1) cues.push("hand");
  if (speed > ROLLS) rolled = true;
  else if (rolled && speed < STANDS) {
    rolled = false;
    cues.push("halt");
  }
  return [
    {
      voice,
      speed,
      gains,
      shut: gas < SHUT ? was.shut + dt : 0,
      open: gas > OPEN ? was.open + dt : gas < SHUT ? 0 : was.open,
      gear,
      hand,
      quiet,
      rolled,
    },
    cues,
  ];
};

/** What a ride can tell besides: its speed forwards, below 0 backwards, the hand brake, and how fast it grinds along a wall, in m/s. */
export interface More {
  ahead?: number;
  hand?: boolean;
  scrape?: number;
}
const PULLS = 9,
  SLIPS = 0.28,
  DIPS = 0.16,
  TAPS = 3,
  GRINDS = 1,
  EVERY = 0.07,
  LINGERS = 1.2;
const ORDERS = [
    [1, 1],
    [2, 0.35],
    [4, 0.22],
    [5.97, 0.14],
    [12, 0.05],
  ],
  HERTZ = 31,
  INVERTER = 4000,
  WHINES = 0.022,
  INVERTS = 0.12,
  /** Above this speed the inverter is not heard any more. */ HUMS = 9;
const within = (v: number): number => Math.min(1, Math.max(0, v));

/** The engine while he drives, and all that his car does that can be heard. */
export const hum = () => {
  const own = sounds(),
    real = recorded(own),
    runs = new Map<Heard, ReturnType<typeof real.runs>>();
  const run = (event: Heard, much: number, rate = 1): void => {
    let one = runs.get(event);
    if (!one) {
      if (much <= 0) return;
      one = real.runs(event);
      runs.set(event, one);
    }
    one(much, undefined, rate);
  };
  const say = (event: Heard, manner?: Manner): void => real.say(event, undefined, manner);
  real.wants(
    "car opens",
    "car shuts",
    "start petrol",
    "start diesel",
    "stop petrol",
    "stop diesel",
    "pull petrol",
    "pull diesel",
    "pop",
    "gear shift",
    "air brake",
    "handbrake",
    "screech",
    "bumper tap",
  );
  let motor: { c: AudioContext; all: GainNode; tones: [OscillatorNode, number, GainNode][] } | null = null;
  const whine = (much: number, speed: number): void => {
    if (!motor && much <= 0) return;
    own.play((c) => {
      const t = c.currentTime;
      if (motor && (motor.c !== c || much <= 0)) {
        for (const [o] of motor.tones) o.stop(t + 0.3);
        motor.all.gain.setTargetAtTime(0, t, 0.06);
        motor = null;
      }
      if (much <= 0) return;
      if (!motor) {
        const all = c.createGain(),
          into = own.into(c);
        all.gain.value = 0;
        all.connect(into);
        motor = {
          c,
          all,
          tones: [...ORDERS, [0, 0]].map(([order, share]) => {
            const o = c.createOscillator(),
              g = c.createGain();
            g.gain.value = share;
            o.frequency.value = order ? speed * HERTZ * order : INVERTER;
            o.connect(g).connect(all);
            o.start();
            return [o, order, g];
          }),
        };
      }
      for (const [o, order, g] of motor.tones) {
        o.frequency.setTargetAtTime(
          order ? Math.max(1, speed * HERTZ * order) : INVERTER * (1 + 0.02 * Math.sin(t * 40)),
          t,
          0.04,
        );
        if (!order) g.gain.setTargetAtTime(INVERTS * within(1 - speed / HUMS), t, 0.06);
      }
      motor.all.gain.cancelScheduledValues(t);
      motor.all.gain.setTargetAtTime(WHINES * much, t, 0.06);
      motor.all.gain.setTargetAtTime(0, t + LINGERS, 0.2);
    });
  };
  let was = PARKED,
    turns = 0,
    since = 0,
    dip = 0,
    ground = 0;
  const burns = (v: Voice, speed: number): number =>
    v.is === "electric" ? 0 : v.under ? within((speed - v.under + 1.5) / 3) : 1;
  const does: Record<Exclude<Cue, "out">, (v: Voice, speed: number) => void> = {
    in: (v) => {
      since = v.is === "electric" || v.under ? 1 : v.is === "bike" ? -0.5 : -1.4;
      turns = 0;
      if (v.is !== "bike") {
        say("car opens");
        say("car shuts", { after: 0.45 });
      }
      if (v.is === "diesel") say("start diesel", { after: 0.9 });
      else if ((v.is === "petrol" && !v.under) || v.is === "bike")
        say("start petrol", { after: v.is === "bike" ? 0 : 0.9, rate: v.is === "bike" ? 1.35 : 1 });
    },
    pull: (v, speed) => {
      if (v.is !== "bike" && burns(v, speed) > 0.5)
        say(v.is === "diesel" ? "pull diesel" : "pull petrol", { much: speed < ROLLS ? 1 : 0.7 });
    },
    lift: (v) => {
      if (v.pops) {
        say("pop", { after: 0.15 });
        say("pop", { after: 0.45, much: 0.6, rate: 1.2 });
      }
    },
    shift: (v, speed) => {
      if (v.is !== "bike" && burns(v, speed) > 0.5) {
        dip = DIPS;
        say("gear shift");
      }
    },
    brake: () => say("screech", { much: 0.6 }),
    hand: () => say("handbrake"),
    halt: (v) => {
      if (v.is === "diesel") say("air brake");
    },
  };
  const leaves = (v: Voice): void => {
    if (v.is === "diesel") say("stop diesel");
    else if ((v.is === "petrol" && !v.under) || v.is === "bike")
      say("stop petrol", { rate: v.is === "bike" ? 1.35 : 1 });
    if (v.is !== "bike") {
      say("car opens", { after: 0.6 });
      say("car shuts", { after: 1.3 });
    }
  };
  /** A small knock that costs him nothing; harder ones have their own sound. */
  onHappen(({ what, much }) => {
    if (what === "bumped" && was.voice && much <= TAPS) say("bumper tap", { much: 0.5 + much / 6 });
    if (what === "hurt" && was.voice) was = { ...was, quiet: AGAIN };
  });
  return {
    step: (
      dt: number,
      voice: Voice | null,
      speed: number,
      gas: number,
      slide: number,
      { ahead, hand, scrape = 0 }: More = {},
    ): void => {
      const had = was.voice,
        [next, cues] = drives(was, { voice, speed: Math.abs(speed), gas: within(gas), hand }, dt);
      was = next;
      for (const cue of cues)
        if (cue === "out") {
          if (had) leaves(had);
        } else if (voice) does[cue](voice, next.speed);
      if (!voice) {
        for (const one of runs.values()) one(0);
        whine(0, 0);
        return;
      }
      since += dt;
      dip = Math.max(0, dip - dt);
      const v = next.speed,
        open = within(gas),
        fires = burns(voice, v),
        fades = within(since / 0.8);
      const to = pitched(voice, v, open);
      turns = turns ? turns + (to - turns) * (1 - Math.exp(-PULLS * dt)) : to;
      const loud =
        fades * fires * (dip ? 0.35 : 1) * (0.45 + 0.55 * open) * (0.55 + 0.45 * within((turns * 1.2) / voice.red));
      for (const other of ["petrol", "diesel", "bike"] as const) {
        const events: Heard[] =
            other === "bike" ? ["bike idle", "bike run"] : [`${other} 1`, `${other} 2`, `${other} 3`, `${other} 4`],
          here = voice.is === other,
          shares = here ? mix(voice.loops, turns) : [];
        events.forEach((event, k) => {
          run(event, (shares[k] ?? 0) * loud, here ? Math.min(2, Math.max(0.5, turns / voice.loops[k])) : 1);
        });
      }
      const goes = within(v / 14);
      whine((1 - fires) * fades * within(v / 1.5) * (0.3 + 0.7 * open), v);
      run("road", goes ** 1.3 * (voice.is === "electric" || fires < 0.5 ? 1 : 0.6), 0.6 + 0.5 * goes);
      run(
        "reverse beep",
        (ahead ?? 0) < -0.3 && (voice.is === "electric" || voice.is === "diesel" || voice.under) ? 1 : 0,
      );
      run("skid", slide > SLIPS ? Math.min(1, slide) : 0, 0.92 + 0.16 * Math.min(1, slide));
      ground -= dt;
      if (scrape > GRINDS && ground <= 0) {
        ground = EVERY;
        own.play((c) => {
          own.rush(
            c,
            0.12 + 0.2 * within(scrape / 12),
            EVERY * 2.5,
            2200 + Math.random() * 2500,
            800 + Math.random() * 900,
            undefined,
            0,
            "bandpass",
          );
        });
      }
    },
    stop: (): void => {
      whine(0, 0);
      own.stop();
    },
  };
};
