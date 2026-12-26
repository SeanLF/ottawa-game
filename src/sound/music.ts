import { z } from "zod";
import { ease } from "../chrome/ease.ts";
import { note, type Radio, see, show } from "../chrome/view.ts";
import { input } from "../controls.ts";
import type { State } from "../world.ts";
import { aired } from "./aerial.ts";
import { aerial, ear, type Player, player, silent } from "./ear.ts";
import onair from "./live.json" with { type: "json" };
import raw from "./music.json" with { type: "json" };
import { first, rest, under } from "./mix.ts";
import { strength } from "./out.ts";
import { pressed } from "../wheel/slots.ts";
import { after, away, type List, liked, next, type Skips, skipped, type Station, STATIONS, wanted } from "./songs.ts";

const song = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), author: z.string().min(1) }), songs = z.array(song).min(1);
const { stations: AIR } = z.object({ stations: z.array(z.object({ id: z.string().regex(/^[a-z0-9]+$/), name: z.string(), says: z.string(), from: z.url(), loud: z.number().positive() })).min(1) }).parse(onair);
const lists: Record<Exclude<List, "live">, z.infer<typeof songs>> = z.strictObject({ today: songs, solarpunk: songs, cyberpunk: songs, old: songs, chase: songs, oldchase: songs }).parse(raw);
/** Seconds: how long a song takes to come and to go, how long the street is alone between two, and how long a chase is remembered after it. */
const KEY = "skipped", DIAL = "station", AT = "on air", LOST = 3, WAITS = 20, COMES = 1.5, GOES = 1.2, CALMS = 5;
interface Playing { list: List; id: string; /** None for the live radio, which has an element of its own and its own way to `end`. */ by: Player | null; url: string; ends: boolean; end?: () => void }
const kept = (): Skips => z.record(z.string(), z.number()).catch({}).parse(((): unknown => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } })());
const dialled = (): Station => z.enum(STATIONS).catch("fits").parse(localStorage.getItem(DIAL));
const tells = (more: Partial<Radio>): void => { const was = see("radio"); show("radio", { ...was, ...more, since: was.since + 1 }); };
/** The keys for music on the keyboard, and what the Mac shows as playing. */
const desk = (jobs: { next: () => void; quiet: () => void }): void => {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.setActionHandler("nexttrack", jobs.next);
  for (const one of ["play", "pause"] as const) navigator.mediaSession.setActionHandler(one, jobs.quiet);
};
/** What the player on the page can press. */
export const radio = { next: (): void => undefined, quiet: (): void => undefined, dial: (): void => undefined };
/** One song at a time, from the list that fits the city or the chase. The slider Music is its own, and Volume counts too. */
export const music = () => {
  let now: Playing | null = null, rests = first, chased = -Infinity, clock = 0, busy = false, skips = false, press: ReturnType<typeof pressed>[0] = { since: null, open: false }, station = dialled(), sent = kept(), air = Math.max(0, AIR.findIndex(({ id }) => id === localStorage.getItem(AT))), silentOnes = 0, full = ease.get().music || 0.5;
  const last = new Map<List, string>(), loud = (): number => strength(ease.get().music) * under;
  const stop = (one: Playing): void => {
    one.ends = true;
    const { by, end } = one;
    end?.();
    if (!by) return;
    by.gain.gain.setTargetAtTime(0, by.gain.context.currentTime, GOES / 3);
    window.setTimeout(() => { by.own.pause(); URL.revokeObjectURL(one.url); by.free = true; }, GOES * 1500);
  };
  /** The next one that answers. When none does, the net is gone, and he hears the city for a while. */
  const other = (): void => { air = (air + 1) % AIR.length; localStorage.setItem(AT, AIR[air].id); };
  const tunes = async (own: HTMLAudioElement): Promise<void> => {
    const { id, name, says, loud: much } = AIR[air];
    let one: Playing | null = null;
    try {
      const end = await aired(own, `/radio/${id}`, () => loud() * much, () => { if (one && now === one) { stop(one); now = null; rests = LOST; } });
      one = { list: "live", id, by: null, url: "", ends: false, end };
    } catch (e) {
      silentOnes += 1;
      other();
      if (silentOnes % AIR.length === 0) { note({ symbol: "", says: "No radio right now" }); throw e; }
      rests = 0;
      return;
    }
    silentOnes = 0;
    now = one;
    tells({ song: { title: name, author: says, list: "live" }, on: true });
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: says });
  };
  const begin = async (list: Exclude<List, "live">, by: Player): Promise<void> => {
    const { id, title, author } = next(liked(lists[list], sent), last.get(list), Math.random()), r = await fetch(`/models/music/${id}.m4a`);
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    const url = URL.createObjectURL(await r.blob()), { own, gain } = by;
    last.set(list, id);
    own.src = url;
    await own.play();
    gain.gain.setTargetAtTime(loud(), gain.context.currentTime, COMES / 3);
    now = { list, id, by, url, ends: false };
    own.onended = () => { if (now?.by === by) { stop(now); now = null; rests = rest(Math.random()); } };
    tells({ song: { title, author, list }, on: true });
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: author });
  };
  ease.on(() => { if (now?.by && !now.ends) now.by.gain.gain.setTargetAtTime(loud(), now.by.gain.context.currentTime, 0.1); });
  const onward = (): void => {
    if (!ease.get().music) { quiet(); return; }
    skips = true;
    if (station === "live") { other(); return; }
    if (!now) return;
    sent = skipped(sent, now.id);
    localStorage.setItem(KEY, JSON.stringify(sent));
    if (away(sent, now.id)) note({ symbol: "music.note", says: "That one stays away now." });
  };
  const dial = (): void => { station = after(station); localStorage.setItem(DIAL, station); tells({ station, song: null }); rests = 0; if (!ease.get().music) quiet(); };
  const quiet = (): void => { const { music } = ease.get(); if (music) full = music; ease.set({ music: music ? 0 : full }); rests = 0; tells({ on: !music }); };
  input.on("quiet", quiet);
  radio.next = onward;
  radio.quiet = quiet;
  radio.dial = dial;
  show("radio", { ...see("radio"), station, on: ease.get().music > 0 });
  desk(radio);
  document.addEventListener("visibilitychange", () => { if (!now) return; /** What was on the air meanwhile is over. */ if (!now.by) { stop(now); now = null; rests = 0; } else if (document.hidden) now.by.own.pause(); else now.by.own.play().catch(() => {}); });
  return (dt: number, { style, leaves }: { style: State["style"]; leaves: number }): void => {
    const [held, did] = pressed(press, input.hold("song") > 0.3, performance.now() / 1000);
    press = held;
    if (did === "tap") onward();
    if (did === "open") dial();
    if (silent() || document.hidden) return;
    clock += dt;
    if (leaves) chased = clock;
    const list = wanted(style, clock - chased < CALMS, station);
    if (now && (now.list !== list || skips)) { stop(now); now = null; rests = list.endsWith("chase") || skips ? 0 : GOES; }
    if (skips) { rests = 0; skips = false; }
    if (now && !loud() && !ease.get().music) { stop(now); now = null; }
    if (now || busy || !loud()) return;
    if (list.endsWith("chase")) rests = Math.min(rests, 0);
    if (!ear() || (rests -= dt) > 0) return;
    if (list === "live") { const own = aerial(); if (!own) return; busy = true; tunes(own).catch((e: unknown) => { rests = WAITS; console.warn("no radio", String(e)); }).finally(() => { busy = false; }); return; }
    const by = player();
    if (!by) return;
    busy = true;
    by.free = false;
    begin(list, by).catch((e: unknown) => { by.free = true; rests = rest(0); console.warn("no song", String(e)); }).finally(() => { busy = false; });
  };
};
