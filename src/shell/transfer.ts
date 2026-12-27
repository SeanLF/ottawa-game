import { z } from "zod";
import { both, shape as feats } from "../feats/rules.ts";
import { better, record as round } from "../games/zombies/end.ts";
import { most } from "../skills/rules.ts";
import {
  added,
  branch,
  characters,
  limited,
  migrated,
  oldSave,
  read,
  records,
  save,
  type Save,
} from "../saves/rules.ts";
import { character, commit, fitted } from "../saves/store.ts";
import { newId } from "../core/id.ts";
import { spot, type Store } from "./hand.ts";
import { local } from "./words.ts";
import table from "./stored.json" with { type: "json" };
import groups from "./stored-groups.json" with { type: "json" };
import limits from "./transfer.json" with { type: "json" };
import songs from "../sound/music.json" with { type: "json" };
import onair from "../sound/live.json" with { type: "json" };
import { STATIONS } from "../sound/songs.ts";
import { shape as worldShape } from "../core/state.ts";
import { remapping } from "../controls/resolve.ts";
import { PUBLIC } from "../core/ways.ts";

export const TAG = "ottawa1:",
  LIMIT = limits.text,
  OPENED = limits.opened;
export const DAMAGED = "This game is damaged or cut short. Copy it again.";
export const NEWER = "This game is from a newer version. Update the game, then import again.";
export const LARGE = "This text is too large to be a game.";
export const UNREAD = "Some things could not be read and stay behind.";
export const CARRIED = table.filter((r) => r.copy).map((r) => r.key);
const points = z.object({ points: z.record(z.string(), z.number().nonnegative()) });
const object = z.record(z.string(), z.json()),
  strings = z.array(z.string());
const shapes: Record<string, z.ZodType> = {
  feats,
  skills: points,
  zombies: round,
  world: object,
  purse: object,
  garage: object,
  life: object,
  controls: object,
  ease: object,
  guide: object,
  skipped: z.record(z.string(), z.number()),
  favourites: strings,
  quick: strings,
  discovered: strings,
  "under him": object,
};
const clipped = (long: number) => z.string().transform((s) => s.slice(0, long));
/** A save from somewhere else: what would break a page later, such as a date that no calendar has, does not come in. */
const travels = oldSave
  .extend({
    id: z.string().min(1).max(64),
    at: z.number().min(0).max(8.64e15),
    place: clipped(200),
    money: clipped(40),
    picture: z
      .string()
      .regex(/^(data:image\/jpeg;base64,[A-Za-z0-9+/]*={0,2})?$/)
      .catch(""),
    me: z.object(spot.shape),
  })
  .extend(save.pick({ game: true, from: true, auto: true }).partial().shape);
const document = z.object({
  v: z.literal(1),
  current: travels,
  keys: z.record(z.string(), z.unknown()),
  pictures: z.boolean(),
  lost: z.boolean().default(false),
});
export interface Game {
  v: 1;
  current: Save;
  keys: Record<string, string>;
  pictures: boolean /** Something did not fit and was left out. */;
  lost: boolean;
}
const json = (text: string): unknown => JSON.parse(text);
/** The existing readers own their inner settings. Check their JSON here; they validate individual choices on reload. */
const checked = (key: string, text: string, drop: () => void = () => {}): string => {
  if (key === "saves") {
    const all = new Map<string, z.infer<typeof travels>>();
    for (const one of z.array(z.unknown()).parse(json(text))) {
      const got = travels.safeParse(one).data;
      if (got && !all.has(got.id)) all.set(got.id, cleanSave(got, drop));
      else drop();
    }
    return JSON.stringify([...all.values()]);
  }
  const shape =
    key === "games" ? characters : key === "branch" ? branch : Object.hasOwn(shapes, key) ? shapes[key] : undefined;
  if (shape) return JSON.stringify(shape.parse(json(text)));
  if (key === "goose best" || key === "dialled") z.number().nonnegative().parse(Number(text));
  return z.string().max(OPENED).parse(text);
};
/** The values under these names that can be read. One that cannot be read stays behind, and the rest of the game still comes. */
const readable = (all: Record<string, unknown>, names: readonly string[], drop: () => void): Record<string, string> =>
  Object.fromEntries(
    names.flatMap((k) => {
      if (!Object.hasOwn(all, k) || all[k] === undefined) return [];
      try {
        return [[k, checked(k, z.string().parse(all[k]), drop)]];
      } catch {
        drop();
        return [];
      }
    }),
  );
const cleanSave = <T extends Pick<Save, "kept">>(one: T, drop: () => void): T => ({
  ...one,
  kept: readable(one.kept, Object.keys(one.kept), drop),
});
/** Unknown names never cross the boundary, including inside saved games. */
const validated = (value: unknown): Game => {
  const got = document.parse(value);
  let lost = got.lost;
  const drop = (): void => {
    lost = true;
  };
  const one = cleanSave(got.current, drop),
    keys = readable(got.keys, CARRIED, drop);
  const parsed = save.safeParse(one).data,
    active = read(keys.branch ?? null, branch),
    games = read(keys.games ?? null, characters);
  if (
    parsed &&
    active &&
    games?.some((g) => g.id === active.game) &&
    parsed.game === active.game &&
    parsed.id === active.tip &&
    parsed.auto
  )
    return { v: 1, current: parsed, keys, pictures: got.pictures, lost };
  const shelf = migrated(
    { getItem: (k) => (k === "branch" || k === "games" ? null : (keys[k] ?? null)) },
    character(),
    newId(),
  );
  const current: Save = {
    ...one,
    game: shelf.branch.game,
    id: shelf.branch.tip,
    from: null,
    auto: true,
    kept: {
      ...one.kept,
      ...(keys.feats !== undefined && { feats: keys.feats }),
      ...(keys.discovered !== undefined && { discovered: keys.discovered }),
    },
  };
  const { saves, ...meta } = records(shelf);
  return { v: 1, current, keys: { ...keys, ...meta, ...(keys.saves && { saves }) }, pictures: got.pictures, lost };
};
/** Carry the source's effective crime choice, even on an older home game that never wrote its default. */
export const fromSource = (input: Game, publicBuild = PUBLIC): Game => {
  const game = validated(input);
  const explicit = (text: string): string => JSON.stringify({ crime: !publicBuild, ...object.parse(json(text)) });
  const saved = (s: Save): Save => ({ ...s, kept: { ...s.kept, world: explicit(s.kept.world ?? "{}") } });
  return {
    ...game,
    current: saved(game.current),
    keys: {
      ...game.keys,
      world: explicit(game.keys.world ?? "{}"),
      ...(game.keys.saves && { saves: JSON.stringify(z.array(save).parse(json(game.keys.saves)).map(saved)) }),
    },
  };
};
export const collect = (store: Store, current: Save): Game =>
  fromSource(
    validated({
      v: 1,
      current,
      pictures: true,
      keys: Object.fromEntries(
        CARRIED.flatMap((k) => {
          const v = store.getItem(k);
          return v === null ? [] : [[k, v]];
        }),
      ),
    }),
  );

/** Fit the receiving edition. Keep independent valid choices, never substitute the receiver's crime default. */
export const prepare = (incoming: Game, publicBuild = PUBLIC): { game: Game; omitted: string[] } => {
  const game = validated(incoming),
    omitted = new Set<string>(game.lost ? [UNREAD] : []),
    keys = { ...game.keys };
  const world = (text: string): string => {
    const raw = object.parse(json(text));
    return JSON.stringify(
      Object.fromEntries(
        Object.entries(raw).flatMap(([k, v]) => {
          const field = worldShape.shape[k as keyof typeof worldShape.shape];
          const got = field?.safeParse(v);
          if (got?.success) return [[k, got.data]];
          omitted.add("Some city choices are not available here.");
          return [];
        }),
      ),
    );
  };
  const fitSave = (s: Save): Save => ({
    ...s,
    kept: { ...s.kept, ...(s.kept.world && { world: world(s.kept.world) }) },
  });
  if (keys.world) keys.world = world(keys.world);
  const available = new Set(
    Object.values(songs)
      .flat()
      .filter((s) => !publicBuild || !("home" in s && s.home))
      .map((s) => s.id),
  );
  if (keys.favourites)
    keys.favourites = JSON.stringify(
      strings.parse(json(keys.favourites)).filter((id) => {
        if (available.has(id)) return true;
        omitted.add("Some favourite songs are not available here.");
        return false;
      }),
    );
  if (keys.skipped)
    keys.skipped = JSON.stringify(
      Object.fromEntries(
        Object.entries(object.parse(json(keys.skipped))).filter(([id]) => {
          if (available.has(id)) return true;
          omitted.add("Some skipped songs are not available here.");
          return false;
        }),
      ),
    );
  if (keys.station && !(STATIONS as readonly string[]).includes(keys.station)) {
    delete keys.station;
    omitted.add("The chosen music station is not available here.");
  }
  if (
    keys["on air"] &&
    !onair.stations.some((s) => s.id === keys["on air"] && !(publicBuild && "home" in s && s.home))
  ) {
    delete keys["on air"];
    omitted.add("The chosen music station is not available here.");
  }
  if (keys.controls)
    keys.controls = JSON.stringify(
      Object.fromEntries(
        Object.entries(object.parse(json(keys.controls))).flatMap(([k, v]) => {
          const got = remapping.safeParse({ [k]: v });
          if (got.success) return Object.entries(got.data);
          omitted.add("Some controls are not available here.");
          return [];
        }),
      ),
    );
  if (keys.saves) keys.saves = JSON.stringify(z.array(save).parse(json(keys.saves)).map(fitSave));
  return { game: { ...game, current: fitSave(game.current), keys }, omitted: [...omitted] };
};

/** Native gzip, with a running count so an expanded file never has to fit in memory first. */
const bytesOf = async (stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array<ArrayBuffer>> => {
  const reader = stream.getReader(),
    parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Error(LARGE);
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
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
const withoutPictures = (game: Game): Game => ({
  ...game,
  pictures: false,
  current: { ...game.current, picture: "" },
  keys: {
    ...game.keys,
    ...(game.keys.saves && {
      saves: JSON.stringify(
        z
          .array(save)
          .parse(json(game.keys.saves))
          .map((s) => ({ ...s, picture: "" })),
      ),
    }),
  },
});
export const encodeGame = async (game: Game): Promise<{ text: string; pictures: boolean }> => {
  const good = validated(game);
  let text: string;
  try {
    text = await encode(good);
  } catch (e) {
    if (!(e instanceof Error) || e.message !== LARGE) throw e;
    text = "";
  }
  if (text && text.length <= LIMIT) return { text, pictures: good.pictures };
  text = await encode(withoutPictures(good));
  if (text.length > LIMIT) throw new Error(LARGE);
  return { text, pictures: false };
};
export const decodeGame = async (text: string): Promise<Game> => {
  if (text.length > LIMIT) throw new Error(LARGE);
  const match = /^ottawa(\d+):([A-Za-z0-9+/]*={0,2})$/.exec(text.replace(/\s/g, ""));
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
    if (key === "skills")
      return JSON.stringify({ points: most(points.parse(json(a)).points, points.parse(json(b)).points) });
    if (key === "feats") {
      const x = feats.parse(json(a)),
        y = feats.parse(json(b)),
        next = both(x, y);
      for (const id of new Set([...Object.keys(x.had), ...Object.keys(y.had)])) {
        if (id in next.won) continue;
        const p = x.had[id],
          q = y.had[id];
        next.had[id] = !p
          ? q
          : !q
            ? p
            : { n: Math.max(p.n, q.n), sum: Math.max(p.sum, q.sum), kinds: [...new Set([...p.kinds, ...q.kinds])] };
      }
      return JSON.stringify(next);
    }
    if (key === "goose best") {
      const positive = [Number(a), Number(b)].filter((n) => n > 0);
      return String(positive.length ? Math.min(...positive) : 0);
    }
    return JSON.stringify(better(round.parse(json(a)), round.parse(json(b))));
  } catch {
    return theirs ?? mine;
  }
};
export const applyGame = (store: Store, incoming: Game, backup: Save): void => {
  const game = validated(incoming),
    source = (k: string) => game.keys[k] ?? null;
  const mine = migrated(store, { ...character(), id: backup.game }, backup.id),
    theirs = migrated({ getItem: source }, character(), newId());
  const games = new Map(mine.games.map((g) => [g.id, g])),
    ids = new Map<string, string>();
  const same = new Set<string>();
  for (const who of theirs.games) {
    const local = games.get(who.id);
    if (local?.begun === who.begun) {
      same.add(who.id);
      continue;
    }
    const id = local ? newId() : who.id;
    ids.set(who.id, id);
    games.set(id, { ...who, id });
  }
  const all = new Map(
    added(mine.all, { ...backup, game: mine.branch.game, from: mine.branch.from, id: mine.branch.tip, auto: true }).map(
      (s) => [s.id, s],
    ),
  );
  const saves = new Map<string, string>(),
    incomingSaves = added(theirs.all, game.current);
  for (const s of incomingSaves) {
    const local = all.get(s.id);
    if (local && (!same.has(s.game) || local.game !== s.game || local.auto !== s.auto)) saves.set(s.id, newId());
  }
  const saveId = (id: string): string => saves.get(id) ?? id;
  const from = (id: string | null): string | null => (id === null ? null : saveId(id));
  for (const s of incomingSaves) {
    const id = saveId(s.id),
      local = all.get(id);
    if (!local || local.at <= s.at) all.set(id, { ...s, id, game: ids.get(s.game) ?? s.game, from: from(s.from) });
  }
  const active = {
    game: ids.get(theirs.branch.game) ?? theirs.branch.game,
    tip: saveId(theirs.branch.tip),
    from: from(theirs.branch.from),
  };
  const sameGame = active.game === mine.branch.game;
  const next = new Map(
    CARRIED.map((k): [string, string | null] => {
      const theirs = game.keys[k];
      const mine = !sameGame && k === "feats" ? null : store.getItem(k);
      return [k, joined(k, mine, theirs) ?? null];
    }),
  );
  for (const k of ["feats", "discovered"] as const) {
    const incoming = game.current.kept[k] ?? game.keys[k];
    const local = sameGame ? store.getItem(k) : null;
    const value =
      k === "feats"
        ? joined(k, local, incoming)
        : local && incoming
          ? JSON.stringify([...new Set([...(read(local, strings) ?? []), ...strings.parse(json(incoming))])])
          : (incoming ?? local);
    next.set(k, value ?? null);
  }
  fitted({ all: limited([...all.values()], active.tip), games: [...games.values()], branch: active }, (shelf) => {
    for (const [k, v] of Object.entries(records(shelf))) next.set(k, v);
    commit(store, next);
  });
};
/** Start the clipboard write during the gesture. Safari accepts the compressed text as a promise. */
export const copyGame = (
  game: Game,
  report: (pictures: boolean) => void,
  clipboard = navigator.clipboard,
): Promise<void> => {
  const text = encodeGame(game).then((r) => {
    report(r.pictures);
    return r.text;
  });
  if (globalThis.ClipboardItem && clipboard?.write)
    return clipboard.write([
      new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) }),
    ]);
  return text.then((t) => clipboard.writeText(t));
};

export const storedGroups = (store: Store) =>
  groups.map((g) => ({
    ...g,
    keys: table.filter((r) => r.group === g.id).map((r) => r.key),
    bytes: table
      .filter((r) => r.group === g.id)
      .reduce((n, r) => {
        const value = store.getItem(r.key);
        return n + (value === null ? 0 : 2 * (r.key.length + value.length));
      }, 0),
  }));
const sized = local((locale) =>
  (["byte", "kilobyte", "megabyte"] as const).map(
    (unit) =>
      new Intl.NumberFormat(locale, {
        style: "unit",
        unit,
        unitDisplay: unit === "byte" ? "long" : "short",
        maximumFractionDigits: 1,
      }),
  ),
);
export const sizeText = (bytes: number): string => {
  const n = bytes < 1000 ? 0 : bytes < 1000000 ? 1 : 2;
  return sized()[n].format(bytes / 1000 ** n);
};
