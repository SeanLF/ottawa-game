import { z } from "zod";
import { ease } from "../chrome/ease.ts";
import { note } from "../chrome/view.ts";
import { input } from "../controls.ts";
import { silent, sounds } from "../games/sounds.ts";
import type { State } from "../world.ts";
import raw from "./music.json" with { type: "json" };
import { first, rest, under } from "./mix.ts";
import { out, strength } from "./out.ts";
import { type List, next, wanted } from "./songs.ts";

const song = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), author: z.string().min(1) }), songs = z.array(song).min(1);
const lists: Record<List, z.infer<typeof songs>> = z.strictObject({ today: songs, solarpunk: songs, cyberpunk: songs, old: songs, chase: songs, oldchase: songs }).parse(raw);
/** Seconds: how long a song takes to come and to go, how long the street is alone between two, and how long a chase is remembered after it. */
const COMES = 1.5, GOES = 1.2, CALMS = 5;
interface Playing { list: List; id: string; own: HTMLAudioElement; gain: GainNode; url: string; ends: boolean }
/** One song at a time, from the list that fits the city or the chase. The slider Music is its own, and Volume counts too. */
export const music = () => {
  const { play } = sounds();
  let now: Playing | null = null, rests = first, chased = -Infinity, clock = 0, busy = false, skips = false;
  const last = new Map<List, string>(), loud = (): number => strength(ease.get().music) * under;
  const stop = (one: Playing): void => {
    one.ends = true;
    one.gain.gain.setTargetAtTime(0, one.gain.context.currentTime, GOES / 3);
    window.setTimeout(() => { one.own.pause(); one.gain.disconnect(); URL.revokeObjectURL(one.url); }, GOES * 1500);
  };
  const begin = async (list: List): Promise<void> => {
    const { id, title, author } = next(lists[list], last.get(list), Math.random()), r = await fetch(`/models/music/${id}.m4a`);
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    const url = URL.createObjectURL(await r.blob()), own = new Audio(url);
    last.set(list, id);
    await new Promise<void>((done, fails) => play((c) => {
      const gain = c.createGain();
      gain.gain.value = 0;
      c.createMediaElementSource(own).connect(gain).connect(out(c));
      own.play().then(() => {
        gain.gain.setTargetAtTime(loud(), c.currentTime, COMES / 3);
        now = { list, id, own, gain, url, ends: false };
        own.addEventListener("ended", () => { if (now?.own === own) { stop(now); now = null; rests = rest(Math.random()); } });
        note({ symbol: "music.note", says: `${title}, ${author}` });
        done();
      }, fails);
    }));
  };
  ease.on(() => { if (now && !now.ends) now.gain.gain.setTargetAtTime(loud(), now.gain.context.currentTime, 0.1); });
  input.on("song", () => { skips = true; });
  document.addEventListener("visibilitychange", () => { if (!now) return; if (document.hidden) now.own.pause(); else now.own.play().catch(() => {}); });
  return (dt: number, { style, leaves }: { style: State["style"]; leaves: number }): void => {
    if (silent() || document.hidden) return;
    clock += dt;
    if (leaves) chased = clock;
    const list = wanted(style, clock - chased < CALMS);
    if (now && (now.list !== list || skips)) { stop(now); now = null; rests = list.endsWith("chase") || skips ? 0 : GOES; }
    if (skips) { rests = 0; skips = false; }
    if (now || busy || !loud()) return;
    if (list.endsWith("chase")) rests = Math.min(rests, 0);
    if ((rests -= dt) > 0 || !navigator.userActivation.hasBeenActive) return;
    busy = true;
    begin(list).catch((e: unknown) => { rests = rest(0); console.warn("no song", String(e)); }).finally(() => { busy = false; });
  };
};
