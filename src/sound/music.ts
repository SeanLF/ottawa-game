import { z } from "zod";
import { ease } from "../chrome/ease.ts";
import { note, type Radio, see, show } from "../chrome/view.ts";
import { input } from "../core/controls.ts";
import type { State } from "../core/world.ts";
import { aired } from "./aerial.ts";
import type { End } from "./decoded.ts";
import { aerial, ear, type Player, player, silent } from "./ear.ts";
import onair from "./live.json" with { type: "json" };
import raw from "./music.json" with { type: "json" };
import { first, rest, under } from "./mix.ts";
import { strength } from "./out.ts";
import { listed } from "./pour.ts";
import { live as beside } from "./stage.ts";
import { pressed } from "../wheel/slots.ts";
import { PUBLIC } from "../core/ways.ts";
import { push, rest as still } from "../chrome/split.ts";
import {
  around,
  away,
  back,
  bans,
  type List,
  loves,
  type Mode,
  MODES,
  shelf,
  type Skips,
  skipped,
  type Station,
  STATIONS,
  upcoming,
  wanted,
} from "./songs.ts";

const song = z.strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1),
    author: z.string().min(1),
    /** Its rights are not sure everywhere, so it plays on this Mac only. */ home: z.literal(true).optional(),
  }),
  songs = z
    .array(song)
    .transform((all) => all.filter((s) => !PUBLIC || !s.home))
    .pipe(z.array(song).min(1));
const AIR = z
  .object({
    stations: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9]+$/),
          name: z.string(),
          says: z.string(),
          from: z.url(),
          loud: z.number().positive(),
          /** Refuses a browser that asks it directly. */ home: z.literal(true).optional(),
        }),
      )
      .min(1),
  })
  .parse(onair)
  .stations.filter((s) => !PUBLIC || !s.home);
type Own = Exclude<List, "live" | "favourites">;
export const lists = z.record(z.string(), songs).parse(raw) as Record<Own, z.infer<typeof songs>>;
export const onAir: readonly { id: string; name: string; says: string }[] = AIR;
/** Every song by its id, with the list it came from. */
export const byId = new Map(
  Object.entries(lists).flatMap(([list, all]) => all.map((s) => [s.id, { ...s, list: list as Own }] as const)),
);
/** Seconds: how long a song takes to come and to go, how long the street is alone between two, and how long a chase is remembered after it. */
const KEY = "skipped",
  DIAL = "station",
  AT = "on air",
  LOVED = "favourites",
  DIALLED = "dialled",
  KEPT = 50,
  /** Seconds: how long the quick player waits for another press, and a station for him to flick past it. */ IDLES = 5,
  SETTLES = 0.35,
  LOST = 3,
  WAITS = 20,
  COMES = 1.5,
  GOES = 1.2,
  CALMS = 5;
interface Playing {
  list: List;
  id: string /** None for the live radio, which has its own way to `end`. */;
  by: Player | null;
  url: string;
  ends: boolean;
  end?: End;
}
const kept = (): Skips =>
  z
    .record(z.string(), z.number())
    .catch({})
    .parse(
      ((): unknown => {
        try {
          return JSON.parse(localStorage.getItem(KEY) ?? "{}");
        } catch {
          return {};
        }
      })(),
    );
const hearts = (): string[] =>
  z
    .array(z.string())
    .catch([])
    .parse(
      ((): unknown => {
        try {
          return JSON.parse(localStorage.getItem(LOVED) ?? "[]");
        } catch {
          return [];
        }
      })(),
    )
    .filter((id) => byId.has(id));
const dialled = (loved: readonly string[]): Station => {
  const had = z.enum(STATIONS).catch("fits").parse(localStorage.getItem(DIAL));
  return had === "favourites" && !loved.length ? "fits" : had;
};
const tells = (more: Partial<Radio>): void => {
  const was = see("radio");
  show("radio", { ...was, ...more, since: was.since + 1 });
};
/** What the computer shows as playing. A phone or a tablet opens its island at every new title, over the game, so there the title stays the same. */
const names = (title: string, artist: string): void => {
  if (!("mediaSession" in navigator)) return;
  if (navigator.maxTouchPoints > 1) navigator.mediaSession.metadata ??= new MediaMetadata({ title: "Ottawa" });
  else navigator.mediaSession.metadata = new MediaMetadata({ title, artist });
};
/** The keys for music on the keyboard, and what the Mac shows as playing. */
const desk = (jobs: { next: () => void; back: () => void; quiet: () => void }): void => {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.setActionHandler("nexttrack", jobs.next);
  navigator.mediaSession.setActionHandler("previoustrack", jobs.back);
  for (const one of ["play", "pause"] as const) navigator.mediaSession.setActionHandler(one, jobs.quiet);
};
const nothing = (): void => undefined;
/** What the player on the page can press. */
export const radio: {
  next: () => void;
  back: () => void;
  quiet: () => void /** A list of songs, and a song on it if he chose one. */;
  play: (station: Station, id?: string) => void /** A station on the air. */;
  tune: (id: string) => void;
  heart: (id: string) => void;
  never: (id: string) => void /** The quick player: opens it on the radio, or turns it to songs, radio or off. */;
  dial: (mode: Mode) => void;
} = {
  next: nothing,
  back: nothing,
  quiet: nothing,
  play: nothing,
  tune: nothing,
  heart: nothing,
  never: nothing,
  dial: nothing,
};
/** One song at a time, from the list that fits the city or the chase. The slider Music is its own, and Volume counts too. */
export const music = () => {
  let loved = hearts(),
    now: Playing | null = null,
    rests = first,
    chased = -Infinity,
    clock = 0,
    busy = false,
    skips = false,
    press: ReturnType<typeof pressed>[0] = { since: null, open: false },
    station = dialled(loved),
    sent = kept(),
    at = Math.max(
      0,
      AIR.findIndex(({ id }) => id === localStorage.getItem(AT)),
    ),
    silentOnes = 0,
    full = ease.get().music || 0.5,
    asked: string | null = null,
    played: string[] = [],
    /** He chose this one station: when it does not answer, no other takes its place. */ chosen = false,
    halted: string | null = null,
    tuning: { id: string; drop: AbortController } | null = null,
    dead: string[] = [],
    dialling: Mode | null = null,
    pushed = still,
    idle = 0,
    settles = 0,
    dials = Number(localStorage.getItem(DIALLED) ?? 0) || 0;
  const last = new Map<List, string>(),
    loud = (): number => strength(ease.get().music) * under;
  const never = (): string[] => Object.keys(sent).filter((id) => away(sent, id));
  const from = (list: Exclude<List, "live">): readonly { id: string }[] =>
    list === "favourites" ? loved.map((id) => ({ id })) : lists[list];
  const stop = (one: Playing): void => {
    one.ends = true;
    const { by, end } = one;
    end?.();
    if (!by) return;
    by.gain.gain.setTargetAtTime(0, by.gain.context.currentTime, GOES / 3);
    window.setTimeout(() => {
      by.own.pause();
      URL.revokeObjectURL(one.url);
      by.free = true;
    }, GOES * 1500);
  };
  const on = (n: number): void => {
    at = (n + AIR.length) % AIR.length;
    localStorage.setItem(AT, AIR[at].id);
    tells({ aimed: AIR[at].id });
  };
  const tunes = async (own: HTMLAudioElement): Promise<void> => {
    const { id, name, says, from: stream, loud: much } = AIR[at],
      drop = new AbortController();
    let one: Playing | null = null;
    tuning = { id, drop };
    tells({ tuning: id });
    try {
      const end = await aired(
        own,
        PUBLIC || listed(stream) ? stream : `/live/${id}`,
        () => loud() * much,
        () => {
          if (one && now === one) {
            stop(one);
            now = null;
            rests = LOST;
          }
        },
        drop.signal,
        ear() ?? undefined,
      );
      if (drop.signal.aborted) {
        end();
        return;
      }
      one = { list: "live", id, by: null, url: "", ends: false, end };
    } catch (e) {
      if (drop.signal.aborted) return;
      dead = [...dead.filter((d) => d !== id), id];
      if (chosen) {
        halted = id;
        tells({ dead, song: { id, title: name, author: "No answer", list: "live" } });
        return;
      }
      tells({ dead });
      /** The next one that answers. When none does, the net is gone, and he hears the city for a while. */
      silentOnes += 1;
      on(at + 1);
      if (silentOnes % AIR.length === 0) {
        note({ symbol: "", says: "No radio right now" });
        throw e;
      }
      rests = 0;
      return;
    } finally {
      tuning = null;
      tells({ tuning: null });
    }
    silentOnes = 0;
    now = one;
    dead = dead.filter((d) => d !== id);
    tells({ song: { id, title: name, author: says, list: "live" }, on: true, dead });
    names(name, says);
  };
  const begin = async (list: Exclude<List, "live">, by: Player): Promise<void> => {
    const wish = asked,
      { id } = upcoming(from(list), sent, wish, last.get(list), Math.random()),
      { title, author, list: of } = byId.get(id) as NonNullable<ReturnType<typeof byId.get>>,
      r = await fetch(`/models/music/${id}.m4a`);
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    const url = URL.createObjectURL(await r.blob()),
      { own, gain } = by;
    last.set(list, id);
    own.src = url;
    await own.play();
    gain.gain.setTargetAtTime(loud(), gain.context.currentTime, COMES / 3);
    now = { list, id, by, url, ends: false };
    if (asked === wish) asked = null;
    played = [...played.filter((p, k) => p !== id || k !== played.length - 1), id].slice(-KEPT);
    own.onended = () => {
      if (now?.by === by) {
        stop(now);
        now = null;
        rests = rest(Math.random());
      }
    };
    tells({ song: { id, title, author, list: of }, on: true });
    names(title, author);
  };
  ease.on(() => {
    if (now?.by && !now.ends) now.by.gain.gain.setTargetAtTime(loud(), now.by.gain.context.currentTime, 0.1);
    if (now && !now.ends) now.end?.update();
    const sounds = ease.get().music > 0;
    if (see("radio").on !== sounds) tells({ on: sounds });
  });
  const wake = (): void => {
    if (!ease.get().music) ease.set({ music: full });
    rests = 0;
  };
  const quiet = (): void => {
    const { music } = ease.get();
    if (music) {
      full = music;
      ease.set({ music: 0 });
    } else wake();
  };
  const tuneTo = (to: Station): void => {
    if (to !== station) {
      played = [];
      asked = null;
      tells({ song: null });
    }
    station = to;
    halted = null;
    localStorage.setItem(DIAL, station);
    tells({ station });
    rests = 0;
  };
  const onward = (): void => {
    if (!ease.get().music) {
      quiet();
      return;
    }
    skips = true;
    halted = null;
    if (station === "live") {
      chosen = false;
      on(at + 1);
      return;
    }
    if (!now) return;
    sent = skipped(sent, now.id);
    localStorage.setItem(KEY, JSON.stringify(sent));
    tells({ never: never() });
    if (away(sent, now.id)) note({ symbol: "music.note", says: "That one stays away now." });
  };
  const previous = (): void => {
    wake();
    skips = true;
    halted = null;
    if (station === "live") {
      chosen = false;
      on(at - 1);
      return;
    }
    ({ played, asked } = back(played));
  };
  input.on("quiet", quiet);
  radio.next = onward;
  radio.back = previous;
  radio.quiet = quiet;
  radio.play = (to, id) => {
    wake();
    tuneTo(to);
    if (id && now?.id !== id) {
      asked = id;
      skips = true;
    }
  };
  radio.tune = (id) => {
    const n = AIR.findIndex((s) => s.id === id);
    if (n < 0) return;
    wake();
    chosen = true;
    dead = dead.filter((d) => d !== id);
    on(n);
    tuneTo("live");
    if (now?.id !== id) {
      skips = true;
      tells({ song: null, dead });
    }
  };
  radio.heart = (id) => {
    loved = loves(loved, id);
    localStorage.setItem(LOVED, JSON.stringify(loved));
    if (loved.includes(id) && away(sent, id)) {
      sent = bans(sent, id);
      localStorage.setItem(KEY, JSON.stringify(sent));
    }
    tells({ loved, never: never() });
    if (station === "favourites" && !loved.length) tuneTo("fits");
  };
  radio.never = (id) => {
    sent = bans(sent, id);
    localStorage.setItem(KEY, JSON.stringify(sent));
    if (away(sent, id) && loved.includes(id)) radio.heart(id);
    tells({ never: never() });
    if (away(sent, id) && now?.id === id) skips = true;
  };
  const turn = (mode: Mode): void => {
    dialling = mode;
    idle = 0;
    tells({ dial: mode });
    if (mode === "off") {
      if (ease.get().music) quiet();
      return;
    }
    if (mode === "radio") {
      radio.tune(AIR[at].id);
      return;
    }
    radio.play(station === "live" ? "fits" : station);
  };
  const shut = (): void => {
    dialling = null;
    input.layer("dial", false);
    tells({ dial: null });
  };
  /** One press of the cross: along the stations, or between songs, radio and off. */
  const flick = ([x, y]: readonly [number, number]): void => {
    if (!dialling) return;
    if (x) {
      turn(around(MODES, dialling, x));
      return;
    }
    idle = 0;
    if (dialling === "radio") {
      radio.tune(around(AIR, AIR[at], -y).id);
      settles = performance.now() / 1000 + SETTLES;
    }
    if (dialling === "songs") radio.play(around(shelf(loved), station === "live" ? "fits" : station, -y));
  };
  const open = (): void => {
    dials += 1;
    localStorage.setItem(DIALLED, String(dials));
    tells({ dials });
    pushed = still;
    input.layer("dial", true);
    turn("radio");
  };
  radio.dial = turn;
  input.on("undial", shut);
  show("radio", {
    ...see("radio"),
    aimed: AIR[at].id,
    dials,
    station,
    on: ease.get().music > 0,
    loved,
    never: never(),
  });
  desk(radio);
  document.addEventListener("visibilitychange", () => {
    if (!now) return; /** What was on the air meanwhile is over. */
    if (!now.by) {
      stop(now);
      now = null;
      rests = 0;
    } else if (document.hidden) now.by.own.pause();
    else if (ease.get().music) now.by.own.play().catch(() => {});
  });
  let before = performance.now() / 1000;
  return ({ style, leaves }: { style: State["style"]; leaves: number }): void => {
    /** Music goes by the clock on the wall: the game's own time stands still while a page is open. */
    const t = performance.now() / 1000,
      dt = Math.min(0.5, t - before);
    before = t;
    const [held, did] = pressed(press, input.hold("song") > 0.3, t);
    press = held;
    if (did === "tap") onward();
    if (did === "open") open();
    if (dialling) {
      const [next, way] = push(pushed, input.stick("dial"), dt);
      pushed = next;
      if (way) flick(way);
      idle += dt;
      if (idle > IDLES || see("sheet") !== "none") shut();
    }
    if (silent() || document.hidden) return;
    if (now && !now.ends) now.end?.update();
    clock += dt;
    if (leaves) chased = clock;
    const list = wanted(style, clock - chased < CALMS, station);
    /** Only one stream at a time: the one he has left is let go before the next is asked for. */
    if (tuning && (list !== "live" || tuning.id !== AIR[at].id)) tuning.drop.abort();
    if (now && (now.list !== list || (now.list === "live" && now.id !== AIR[at].id) || skips)) {
      stop(now);
      now = null;
      rests = list.endsWith("chase") || skips ? 0 : GOES;
    }
    if (skips && !busy) {
      rests = 0;
      skips = false;
    }
    /** A band plays beside him: his own music gives way, and comes back when he goes. */
    if (beside()) {
      if (now) {
        stop(now);
        now = null;
      }
      tuning?.drop.abort();
      rests = GOES;
      return;
    }
    /** Paused: a song waits where it is, the air goes on without him. */
    if (!ease.get().music) {
      if (now?.by) now.by.own.pause();
      else if (now) {
        stop(now);
        now = null;
      }
      return;
    }
    if (now?.by?.own.paused && !now.by.own.ended) now.by.own.play().catch(() => {});
    if (now || busy || !loud()) return;
    if (list.endsWith("chase")) rests = Math.min(rests, 0);
    if (!ear() || (rests -= dt) > 0) return;
    if (list === "live") {
      if (halted === AIR[at].id || t < settles) return;
      const own = aerial();
      if (!own) return;
      busy = true;
      tunes(own)
        .catch((e: unknown) => {
          rests = WAITS;
          console.warn("no radio", String(e));
        })
        .finally(() => {
          busy = false;
        });
      return;
    }
    const by = player();
    if (!by) return;
    busy = true;
    by.free = false;
    begin(list, by)
      .catch((e: unknown) => {
        by.free = true;
        rests = rest(0);
        console.warn("no song", String(e));
      })
      .finally(() => {
        busy = false;
      });
  };
};
