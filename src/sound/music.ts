import { z } from "zod";
import { ease } from "../chrome/ease.ts";
import { note } from "../chrome/view.ts";
import { input } from "../controls.ts";
import type { State } from "../world.ts";
import { ear, type Player, player, silent } from "./ear.ts";
import raw from "./music.json" with { type: "json" };
import { first, rest, under } from "./mix.ts";
import { strength } from "./out.ts";
import { away, type List, liked, next, type Skips, skipped, wanted } from "./songs.ts";

const song = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), author: z.string().min(1) }), songs = z.array(song).min(1);
const lists: Record<List, z.infer<typeof songs>> = z.strictObject({ today: songs, solarpunk: songs, cyberpunk: songs, old: songs, chase: songs, oldchase: songs }).parse(raw);
/** Seconds: how long a song takes to come and to go, how long the street is alone between two, and how long a chase is remembered after it. */
const KEY = "skipped", COMES = 1.5, GOES = 1.2, CALMS = 5;
interface Playing { list: List; id: string; by: Player; url: string; ends: boolean }
const kept = (): Skips => z.record(z.string(), z.number()).catch({}).parse(((): unknown => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } })());
/** One song at a time, from the list that fits the city or the chase. The slider Music is its own, and Volume counts too. */
export const music = () => {
  let now: Playing | null = null, rests = first, chased = -Infinity, clock = 0, busy = false, skips = false, sent = kept(), full = ease.get().music || 0.5;
  const last = new Map<List, string>(), loud = (): number => strength(ease.get().music) * under;
  const stop = (one: Playing): void => {
    one.ends = true;
    one.by.gain.gain.setTargetAtTime(0, one.by.gain.context.currentTime, GOES / 3);
    window.setTimeout(() => { one.by.own.pause(); URL.revokeObjectURL(one.url); one.by.free = true; }, GOES * 1500);
  };
  const begin = async (list: List, by: Player): Promise<void> => {
    const { id, title, author } = next(liked(lists[list], sent), last.get(list), Math.random()), r = await fetch(`/models/music/${id}.m4a`);
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    const url = URL.createObjectURL(await r.blob()), { own, gain } = by;
    last.set(list, id);
    own.src = url;
    await own.play();
    gain.gain.setTargetAtTime(loud(), gain.context.currentTime, COMES / 3);
    now = { list, id, by, url, ends: false };
    own.onended = () => { if (now?.by === by) { stop(now); now = null; rests = rest(Math.random()); } };
    note({ symbol: "music.note", says: `${title}, ${author}` });
  };
  ease.on(() => { if (now && !now.ends) now.by.gain.gain.setTargetAtTime(loud(), now.by.gain.context.currentTime, 0.1); });
  input.on("song", () => {
    if (!ease.get().music) { ease.set({ music: full }); return; }
    skips = true;
    if (!now) return;
    sent = skipped(sent, now.id);
    localStorage.setItem(KEY, JSON.stringify(sent));
    if (away(sent, now.id)) note({ symbol: "music.note", says: "That one stays away now." });
  });
  input.on("quiet", () => { const { music } = ease.get(); if (music) full = music; ease.set({ music: music ? 0 : full }); rests = 0; note({ symbol: "music.note", says: music ? "Music off" : "Music on" }); });
  document.addEventListener("visibilitychange", () => { if (!now) return; if (document.hidden) now.by.own.pause(); else now.by.own.play().catch(() => {}); });
  return (dt: number, { style, leaves }: { style: State["style"]; leaves: number }): void => {
    if (silent() || document.hidden) return;
    clock += dt;
    if (leaves) chased = clock;
    const list = wanted(style, clock - chased < CALMS);
    if (now && (now.list !== list || skips)) { stop(now); now = null; rests = list.endsWith("chase") || skips ? 0 : GOES; }
    if (skips) { rests = 0; skips = false; }
    if (now && !loud() && !ease.get().music) { stop(now); now = null; }
    if (now || busy || !loud()) return;
    if (list.endsWith("chase")) rests = Math.min(rests, 0);
    if (!ear() || (rests -= dt) > 0) return;
    const by = player();
    if (!by) return;
    busy = true;
    by.free = false;
    begin(list, by).catch((e: unknown) => { by.free = true; rests = rest(0); console.warn("no song", String(e)); }).finally(() => { busy = false; });
  };
};
