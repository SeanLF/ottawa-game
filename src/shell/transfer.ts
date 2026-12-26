import { z } from "zod";
import { both, shape as feats } from "../feats/rules.ts";
import { better, record as round } from "../games/zombies/end.ts";
import { most } from "../skills/rules.ts";
import { AUTO, MOST, save, type Save } from "../saves/rules.ts";
import { type Store } from "./hand.ts";
import table from "./stored.json" with { type: "json" };
import groups from "./stored-groups.json" with { type: "json" };
import limits from "./transfer.json" with { type: "json" };
import songs from "../sound/music.json" with { type: "json" };
import { STATIONS } from "../sound/songs.ts";
import { shape as worldShape } from "../state.ts";
import { remapping } from "../controls/resolve.ts";
import { PUBLIC } from "../ways.ts";

export const TAG = "ottawa1:", LIMIT = limits.text, OPENED = limits.opened;
export const DAMAGED = "This game is damaged or cut short. Copy it again.";
export const NEWER = "This game is from a newer version. Update the game, then paste again.";
export const LARGE = "This game is too large. Try copying it again without pictures.";
export const CARRIED = table.filter((r) => r.copy).map((r) => r.key);
const points = z.object({ points: z.record(z.string(), z.number().nonnegative()) });
const object = z.record(z.string(), z.json()), strings = z.array(z.string());
const savedGames = z.array(save).max(MOST + 1).refine((all) => all.filter((s) => s.id !== AUTO).length <= MOST && new Set(all.map((s) => s.id)).size === all.length);
const shapes: Record<string, z.ZodType> = { feats, skills: points, zombies: round, world: object, purse: object, garage: object, controls: object, ease: object, guide: object, skipped: z.record(z.string(), z.number()), favourites: strings, quick: strings, "under him": object };
const carried = z.record(z.string(), z.unknown()).transform((all) => Object.fromEntries(CARRIED.flatMap((k) => Object.hasOwn(all, k) ? [[k, z.string().parse(all[k])]] : [])));
const document = z.object({ v: z.literal(1), current: save, keys: carried, pictures: z.boolean() });
export type Game = z.infer<typeof document>;
const json = (text: string): unknown => JSON.parse(text);
/** The existing readers own their inner settings. Check their JSON here; they validate individual choices on reload. */
const checked = (key: string, text: string): string => {
  if (key === "saves") return JSON.stringify(savedGames.parse(json(text)).map(cleanSave));
  const shape = shapes[key];
  if (shape) return JSON.stringify(shape.parse(json(text)));
  if (key === "goose best" || key === "dialled") z.number().nonnegative().parse(Number(text));
  return z.string().max(OPENED).parse(text);
};
const cleanSave = (one: Save): Save => {
  if (one.picture && !one.picture.startsWith("data:image/jpeg;base64,")) throw new Error(DAMAGED);
  return { ...one, kept: Object.fromEntries(Object.entries(one.kept).flatMap(([k, v]) => v === undefined ? [] : [[k, checked(k, v)]])) };
};
/** Unknown names never cross the boundary, including inside saved games. */
export const validated = (value: unknown): Game => {
  const got = document.parse(value);
  return { ...got, current: cleanSave(got.current), keys: Object.fromEntries(CARRIED.flatMap((k) => Object.hasOwn(got.keys, k) ? [[k, checked(k, got.keys[k])]] : [])) };
};
/** Carry the source's effective crime choice, even on an older home game that never wrote its default. */
export const fromSource = (game: Game, publicBuild = PUBLIC): Game => {
  const explicit = (text: string): string => JSON.stringify({ crime: !publicBuild, ...object.parse(json(text)) });
  const saved = (s: Save): Save => ({ ...s, kept: { ...s.kept, world: explicit(s.kept.world ?? "{}") } });
  return { ...game, current: saved(game.current), keys: { ...game.keys, world: explicit(game.keys.world ?? "{}"), ...(game.keys.saves && { saves: JSON.stringify(z.array(save).parse(json(game.keys.saves)).map(saved)) }) } };
};
export const collect = (store: Store, current: Save): Game => fromSource(validated({ v: 1, current, pictures: true, keys: Object.fromEntries(CARRIED.flatMap((k) => { const v = store.getItem(k); return v === null ? [] : [[k, v]]; })) }));

/** Fit the receiving edition. Keep independent valid choices, never substitute the receiver's crime default. */
export const prepare = (incoming: Game, publicBuild = PUBLIC): { game: Game; omitted: string[] } => {
  const game = validated(incoming), omitted = new Set<string>(), keys = { ...game.keys };
  const world = (text: string): string => {
    const raw = object.parse(json(text));
    return JSON.stringify(Object.fromEntries(Object.entries(raw).flatMap(([k, v]) => {
      const field = worldShape.shape[k as keyof typeof worldShape.shape];
      const got = field?.safeParse(v);
      if (got?.success) return [[k, got.data]];
      omitted.add("Some city choices are not available here."); return [];
    })));
  };
  const fitSave = (s: Save): Save => ({ ...s, kept: { ...s.kept, ...(s.kept.world && { world: world(s.kept.world) }) } });
  if (keys.world) keys.world = world(keys.world);
  const available = new Set(Object.values(songs).flat().filter((s) => !publicBuild || !("home" in s && s.home)).map((s) => s.id));
  if (keys.favourites) keys.favourites = JSON.stringify(strings.parse(json(keys.favourites)).filter((id) => { if (available.has(id)) return true; omitted.add("Some favourite songs are not available here."); return false; }));
  if (keys.skipped) keys.skipped = JSON.stringify(Object.fromEntries(Object.entries(object.parse(json(keys.skipped))).filter(([id]) => { if (available.has(id)) return true; omitted.add("Some skipped songs are not available here."); return false; })));
  if (keys.station && (!(STATIONS as readonly string[]).includes(keys.station) || (publicBuild && keys.station === "live"))) { delete keys.station; omitted.add("The chosen music station is not available here."); }
  if (publicBuild && keys["on air"]) { delete keys["on air"]; omitted.add("The live radio station stays on the home computer."); }
  if (keys.controls) keys.controls = JSON.stringify(Object.fromEntries(Object.entries(object.parse(json(keys.controls))).flatMap(([k, v]) => {
    const got = remapping.safeParse({ [k]: v });
    if (got.success) return Object.entries(got.data);
    omitted.add("Some controls are not available here."); return [];
  })));
  if (keys.saves) keys.saves = JSON.stringify(z.array(save).parse(json(keys.saves)).map(fitSave));
  return { game: { ...game, current: fitSave(game.current), keys }, omitted: [...omitted] };
};

/** Native gzip, with a running count so an expanded file never has to fit in memory first. */
const bytesOf = async (stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array<ArrayBuffer>> => {
  const reader = stream.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error(LARGE); }
      parts.push(value);
    }
  } finally { reader.releaseLock(); }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
};
const encode = async (game: Game): Promise<string> => {
  const raw = new TextEncoder().encode(JSON.stringify(game));
  if (raw.byteLength > OPENED) throw new Error(LARGE);
  const bytes = await bytesOf(new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip")), OPENED);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return TAG + btoa(binary);
};
const withoutPictures = (game: Game): Game => ({ ...game, pictures: false, current: { ...game.current, picture: "" }, keys: { ...game.keys, ...(game.keys.saves && { saves: JSON.stringify(z.array(save).parse(json(game.keys.saves)).map((s) => ({ ...s, picture: "" }))) }) } });
export const encodeGame = async (game: Game): Promise<{ text: string; pictures: boolean }> => {
  const good = validated(game);
  let text: string;
  try { text = await encode(good); } catch (e) { if (!(e instanceof Error) || e.message !== LARGE) throw e; text = ""; }
  if (text && text.length <= LIMIT) return { text, pictures: good.pictures };
  text = await encode(withoutPictures(good));
  if (text.length > LIMIT) throw new Error(LARGE);
  return { text, pictures: false };
};
export const decodeGame = async (text: string): Promise<Game> => {
  if (text.length > LIMIT) throw new Error(LARGE);
  const match = /^ottawa(\d+):([A-Za-z0-9+/]*={0,2})$/.exec(text.trim());
  if (!match) throw new Error(DAMAGED);
  if (Number(match[1]) > 1) throw new Error(NEWER);
  if (match[1] !== "1") throw new Error(DAMAGED);
  try {
    const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
    const raw = await bytesOf(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")), OPENED);
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
    const version = z.object({ v: z.number() }).parse(value).v;
    if (version > 1) throw new Error(NEWER);
    return validated(value);
  } catch (e) {
    if (e instanceof Error && [LARGE, NEWER].includes(e.message)) throw e;
    throw new Error(DAMAGED);
  }
};
/** Higher points, earliest wins, furthest partial progress, and every distinct kind. Never add the same progress twice. */
export const joined = (key: string, mine: string | null, theirs: string | undefined): string | undefined => {
  if (!["skills", "feats", "goose best", "zombies"].includes(key)) return theirs;
  if (!mine) return theirs;
  try {
    const a = checked(key, mine);
    if (theirs === undefined) return a;
    const b = checked(key, theirs);
    if (key === "skills") return JSON.stringify({ points: most(points.parse(json(a)).points, points.parse(json(b)).points) });
    if (key === "feats") {
      const x = feats.parse(json(a)), y = feats.parse(json(b)), next = both(x, y);
      for (const id of new Set([...Object.keys(x.had), ...Object.keys(y.had)])) {
        if (id in next.won) continue;
        const p = x.had[id], q = y.had[id];
        next.had[id] = !p ? q : !q ? p : { n: Math.max(p.n, q.n), sum: Math.max(p.sum, q.sum), kinds: [...new Set([...p.kinds, ...q.kinds])] };
      }
      return JSON.stringify(next);
    }
    if (key === "goose best") { const positive = [Number(a), Number(b)].filter((n) => n > 0); return String(positive.length ? Math.min(...positive) : 0); }
    return JSON.stringify(better(round.parse(json(a)), round.parse(json(b))));
  } catch { return theirs; }
};
/** Stage every value before writing. A full browser restores the original values instead of leaving half a game. */
export const applyGame = (store: Store, incoming: Game, backup: Save): void => {
  const game = validated(incoming), was = new Map(CARRIED.map((k) => [k, store.getItem(k)]));
  const next = new Map(CARRIED.map((k) => [k, joined(k, was.get(k) ?? null, game.keys[k])]));
  next.set("saves", JSON.stringify([{ ...backup, id: AUTO }, ...z.array(save).parse(json(game.keys.saves ?? "[]")).filter((s) => s.id !== AUTO)]));
  try { for (const [k, v] of next) { if (v === undefined) store.removeItem(k); else store.setItem(k, v); } }
  catch (e) { for (const [k, v] of was) { if (v === null) store.removeItem(k); else store.setItem(k, v); } throw e; }
};

/** Start the clipboard write during the gesture. Safari accepts the compressed text as a promise. */
export const copyGame = (game: Game, report: (pictures: boolean) => void, clipboard = navigator.clipboard): Promise<void> => {
  const text = encodeGame(game).then((r) => { report(r.pictures); return r.text; });
  if (globalThis.ClipboardItem && clipboard?.write) return clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]);
  return text.then((t) => clipboard.writeText(t));
};

export const storedGroups = (store: Store) => groups.map((g) => ({ ...g, keys: table.filter((r) => r.group === g.id).map((r) => r.key), bytes: table.filter((r) => r.group === g.id).reduce((n, r) => { const value = store.getItem(r.key); return n + (value === null ? 0 : 2 * (r.key.length + value.length)); }, 0) }));
export const sizeText = (bytes: number): string => bytes < 1000 ? `${bytes} bytes` : bytes < 1000000 ? `${(bytes / 1000).toFixed(1)} KB` : `${(bytes / 1000000).toFixed(1)} MB`;
