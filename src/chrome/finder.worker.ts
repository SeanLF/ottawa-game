import { named as feasts } from "../events/on.ts";
import { homes, numbered, type Row as Street } from "./address.ts";
import type { Inside } from "../inside";
import { alone, finder, type Found, type From, type Row } from "./finder.ts";
import { known } from "./known.ts";
import { atStalls, withShops } from "./shops.ts";
import { PUBLIC, way } from "../core/ways.ts";

export interface Ask extends From {
  text: string;
}
/** What the page knows and this list does not: the rooms of the halls, and the French names. */
export interface More {
  rooms: Row[] /** The shops that a stall of a market stands for. */;
  stalled: Row[];
  book: Readonly<Record<string, string>>;
}
export interface Answer {
  text: string;
  groups: Found[][];
  failed: boolean;
}
interface Mark {
  name: string;
  mx: number;
  my: number;
  r: number;
}
const HILL = /^(Centre|East|West) Block$|^Peace Tower$/;
const get = async <T>(path: string): Promise<T> => {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r.json() as Promise<T>;
};
const once = <T>(make: () => Promise<T>) => {
  let made: Promise<T> | null = null;
  return () =>
    (made ??= make().catch((e) => {
      made = null;
      throw e;
    }));
};
const more = Promise.withResolvers<More>();
const names = once(async () => {
  const [{ rooms, stalled, book }, given, marks, plan] = await Promise.all([
      more.promise,
      get<Row[]>("/models/finds-names-2.json"),
      get<Mark[]>("/models/index.json"),
      get<Inside["plan"]>(way("/indoor")).catch((e: unknown) => {
        console.warn("no shops of the shopping centre to search", String(e));
        return null;
      }),
    ]),
    largest = new Map<string, Mark>(),
    halls = new Set(rooms.map((r) => r[8]?.house)),
    rows = atStalls(alone(given, known), stalled).map(
      (r): Row => (r[2] !== "street" && halls.has(r[0]) ? (r.with(5, Math.max(HALL, r[5])) as Row) : r),
    );
  for (const m of marks) if (m.r > (largest.get(m.name)?.r ?? 0)) largest.set(m.name, m);
  return finder([
    ...feasts.map(
      ({ name, also, see: [x, y] }): Row => [
        name,
        [also, book[name] ?? "", "festival; event; what's on; quoi faire"].filter(Boolean).join("; "),
        "feast",
        x,
        y,
        4,
      ],
    ),
    ...known.map(({ name, also, at: [x, y], level }): Row => [name, also, "landmark", x, y, 4, null, level]),
    ...[...largest.values()].map(
      ({ name, mx, my }): Row => [
        name,
        [HILL.test(name) ? "Parliament Hill" : "", book[name] ?? ""].filter(Boolean).join("; "),
        "landmark",
        mx,
        my,
        3,
      ],
    ),
    ...rooms,
    ...(plan ? withShops(rows, plan) : rows),
  ]);
});
/** A house that has a hall behind its door weighs as much as a landmark, so that a side street named after it does not come first. */
const HALL = 3;
/** The house numbers may not be passed on (Overture marks those of Ottawa LicenseRef-Proprietary), so the public page finds streets only. */
const streets = once(async () => (PUBLIC ? null : homes(await get<Street[]>("/models/finds-homes-1.json"))));
self.addEventListener("message", async ({ data }: MessageEvent<Ask | More>) => {
  if ("rooms" in data) {
    more.resolve(data);
    return;
  }
  const { text, ...from } = data;
  const [places, houses] = await Promise.allSettled([names(), numbered(text) ? streets() : null]),
    groups: Found[][] = [];
  for (const one of [places, houses])
    if (one.status === "rejected") console.warn("no list to search", String(one.reason));
  const near = houses.status === "fulfilled" && houses.value ? houses.value(text, from) : [],
    where = places.status === "fulfilled" ? places.value.where : () => "";
  if (near.length)
    groups.push(
      near.map((h) => ({
        ...h,
        kind: "address",
        ...(near.some((o) => o !== h && o.name === h.name) && { area: where(h) }),
      })),
    );
  if (places.status === "fulfilled") {
    const same = places.value.search(text, from),
      street = text.replace(/^\s*\d+\w?[\s,]+/, "");
    groups.push(...(same.length || near.length || !street.trim() ? same : places.value.search(street, from)));
  }
  const ways = places.status === "fulfilled" ? places.value.ways : () => [];
  postMessage({
    text,
    groups: groups.map((g) => g.map((f) => (f.lines || f.level !== undefined || f.room ? f : { ...f, ways: ways(f) }))),
    failed: !groups.length && (places.status === "rejected" || houses.status === "rejected"),
  } satisfies Answer);
});
