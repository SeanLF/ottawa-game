import { among, cityOf, type Id } from "../cities/city.ts";
import MiniSearch from "minisearch";

export const KINDS = [
  "area",
  "landmark",
  "mall",
  "station",
  "sight",
  "park",
  "school",
  "place",
  "shop",
  "food",
  "hotel",
  "room",
  "street",
  "address",
  "feast",
] as const;
export type Kind = (typeof KINDS)[number];
export type Row = [
  name: string,
  also: string,
  kind: Kind,
  x: number,
  y: number,
  weight: number,
  lines?: number[][] | null,
  level?: number,
  /** A room of a hall, the house it is in, and the cities where that stands. */ room?: {
    id: string;
    house: string;
    cities: readonly string[];
  },
];
export interface Found {
  name: string;
  kind: Kind;
  x: number;
  y: number;
  far: number;
  lines?: number[][];
  ways?: number[][];
  level?: number;
  area?: string;
  room?: string;
}
export interface From {
  x: number;
  y: number;
  indoors?: boolean /** The city he is in. */;
  style?: string;
}

const SAME: Record<string, string[]> = {
  centre: ["center"],
  st: ["saint"],
  ste: ["sainte"],
  road: ["rd"],
  boulevard: ["blvd", "boul"],
  highway: ["hwy"],
  parkway: ["pkwy"],
  mount: ["mt"],
  library: ["biblio"],
};
const USUAL = new Map(Object.entries(SAME).flatMap(([usual, all]) => all.map((one) => [one, usual])));
const bare = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/œ/gi, "oe").replace(/’/g, "'").toLowerCase();
const words = (s: string) =>
  bare(s)
    .replace(/'/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => USUAL.get(w) ?? w);
const terms = (s: string) => [
  ...words(s),
  ...[...bare(s).matchAll(/(?<![\p{L}\p{N}])[dl]'([\p{L}\p{N}]+)/gu)].map(([, rest]) => rest),
];
export const plain = (s: string) => words(s).join(" ");
const joined = (s: string) => words(s).join("");
const loose = (term: string) => (term.length < 4 ? false : term.length < 6 ? 1 : 2);

const GROUP = (kind: Kind) =>
  kind === "area" ? 0 : kind === "street" ? 2 : kind === "address" ? 3 : kind === "feast" ? 4 : 1;
const MOST = [4, 5, 4, 5, 10],
  TWINS = 3,
  OWN = -1,
  GUESS = 3,
  CLOSE = 700,
  CITY = 5,
  WIDE = 20000,
  NEARBY = 1000,
  NOTABLE = 2,
  WAYS = 250;
const away = (a: From, b: From) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (lines: number[][], p: From) => {
  let far = Infinity,
    x = 0,
    y = 0;
  for (const c of lines)
    for (let k = 2; k < c.length; k += 2) {
      const dx = c[k] - c[k - 2],
        dy = c[k + 1] - c[k - 1],
        t = Math.max(0, Math.min(1, ((p.x - c[k - 2]) * dx + (p.y - c[k - 1]) * dy) / (dx * dx + dy * dy || 1)));
      const u = c[k - 2] + dx * t,
        v = c[k - 1] + dy * t,
        d = Math.hypot(u - p.x, v - p.y);
      if (d < far) [far, x, y] = [d, Math.round(u), Math.round(v)];
    }
  return { far, x, y };
};
interface Hit extends Found {
  rank: number;
  weight: number;
}
/** A station or a room is another place than what has the same name beside it. */
const other = (a: Kind, b: Kind): boolean => a !== b && [a, b].some((kind) => kind === "station" || kind === "room");
const heft = ({ kind, weight }: Hit) => (kind === "area" || weight >= NOTABLE ? weight : 0);
export const finder = (all: Row[]) => {
  const names = all.map(([name, also]) => [name, ...also.split("; ")].filter(Boolean).map(plain));
  const marks = all.flatMap((r, k) =>
    r[2] === "landmark" ? names[k].map((name) => ({ name, x: r[3], y: r[4] })) : [],
  );
  const rows = all.filter(
      (r, k) =>
        r[2] === "landmark" ||
        r[2] === "street" ||
        r[2] === "room" ||
        r[2] === "feast" ||
        !marks.some((m) => names[k].includes(m.name) && away(m, { x: r[3], y: r[4] }) < CLOSE),
    ),
    known = rows.map((r) => names[all.indexOf(r)]);
  const areas = all.filter((r) => r[2] === "area" && r[5] < CITY),
    index = new MiniSearch<{ id: number; text: string; joined: string }>({
      fields: ["text", "joined"],
      tokenize: (s, field) => (field === "joined" ? [s] : terms(s)),
      processTerm: (t) => t,
      searchOptions: { tokenize: words, combineWith: "AND", prefix: true, fields: ["text"] },
    });
  index.addAll(
    rows.map((r, id) => ({ id, text: `${r[0]} ${r[1]}`, joined: GROUP(r[2]) < 2 && r[5] > 0 ? joined(r[0]) : "" })),
  );
  const ids = (text: string): [ids: number[], guessed: boolean] => {
    const same = index.search(text),
      found = same.length
        ? same
        : index.search({ queries: [joined(text)], fields: ["joined"], tokenize: (s: string) => [s] });
    if (found.length) return [found.map((f) => f.id as number), false];
    return [index.search(text, { fuzzy: loose }).map((f) => f.id as number), true];
  };
  const rankOf = (id: number, q: string, near: boolean) => {
    const [, , kind, , , weight] = rows[id],
      small = weight < NOTABLE && GROUP(kind) === 1;
    return Math.min(
      ...known[id].map(
        (n, k) =>
          (n === q
            ? small && !near
              ? 0.8
              : 0
            : n.startsWith(`${q} `) && (near || !small)
              ? 0.7
              : n.startsWith(q)
                ? 1
                : 2) + (k ? 0.5 : 0),
      ),
      2,
    );
  };
  const where = (f: From) => {
    let best = "",
      least = WIDE;
    for (const a of areas) {
      const far = away(f, { x: a[3], y: a[4] });
      if (far < least) [best, least] = [a[0], far];
    }
    return best;
  };
  const hit = (id: number, from: From, rank: number): Hit => {
    const [name, , kind, x, y, weight, lines, level, room] = rows[id];
    return {
      name,
      kind,
      weight,
      rank,
      ...(level !== undefined && { level }),
      ...(room && { room: room.id, area: room.house }),
      ...(lines ? { ...nearest(lines, from), lines } : { x, y, far: away(from, { x, y }) }),
    };
  };
  const before = (a: Hit, b: Hit) => a.rank - b.rank || heft(b) - heft(a) || a.far - b.far;
  const search = (text: string, from: From): Found[][] => {
    const q = plain(text);
    if (!q)
      return [
        rows
          .flatMap((r, id) => (r[2] === "landmark" ? [hit(id, from, 0)] : []))
          .sort((a, b) => a.far - b.far)
          .slice(0, 7),
      ];
    const [found, guessed] = ids(text),
      groups: Hit[][] = [[], [], [], [], []],
      order = new Map(found.map((id, k) => [id, k]));
    for (const id of found) {
      const { cities } = rows[id][8] ?? {};
      if (
        (cities && from.style && !among(cities, from.style)) ||
        (rows[id][2] === "feast" && from.style && !cityOf(from.style as Id).events)
      )
        continue;
      const h = hit(id, from, 0);
      h.rank = guessed ? GUESS + Math.floor((order.get(id) ?? 0) / 4) : rankOf(id, q, h.far < NEARBY);
      if (from.indoors && h.level !== undefined && h.kind !== "landmark" && h.rank <= 1) h.rank = h.rank ? 0 : OWN;
      groups[GROUP(h.kind)].push(h);
    }
    const lists = groups
      .map((g, n) => {
        const kept: (Hit & { called: string })[] = [];
        for (const h of g.sort(before)) {
          const called = plain(h.name),
            twins = kept.filter((k) => k.called === called);
          if (
            twins.length < TWINS &&
            !twins.some(
              (k) => !other(h.kind, k.kind) && (away(h, k) < CLOSE || (h.kind === "street" && where(h) === where(k))),
            )
          )
            kept.push({ ...h, called });
          if (kept.length === MOST[n]) break;
        }
        return kept;
      })
      .filter((g) => g.length)
      .sort((a, b) => before(a[0], b[0]));
    const twins = Map.groupBy(
      lists.flat().map((h) => ({ called: h.called, area: h.kind === "area" ? h.name : where(h) })),
      (h) => h.called,
    );
    return lists.map((g) =>
      g.map(({ rank: _, weight: __, called, ...h }) => {
        if (h.room) return h;
        const area = new Set(twins.get(called)?.map((t) => t.area)).size > 1 && h.kind !== "area" ? where(h) : "";
        return { ...h, ...(area && plain(area) !== called && { area }) };
      }),
    );
  };
  const roads = all.flatMap(([, , , , , , lines]) =>
    (lines ?? []).map((line) => {
      const xs = line.filter((_, k) => k % 2 === 0),
        ys = line.filter((_, k) => k % 2 === 1);
      return {
        line,
        west: Math.min(...xs) - WAYS,
        east: Math.max(...xs) + WAYS,
        south: Math.min(...ys) - WAYS,
        north: Math.max(...ys) + WAYS,
      };
    }),
  );
  const ways = ({ x, y }: From) =>
    roads.flatMap(({ line, west, east, south, north }) =>
      x > west && x < east && y > south && y < north ? [line] : [],
    );
  return { search, where, ways };
};
/** Without the rows that give the name of a place there is only one of, wherever they say it is: the map data puts one hospital in four spots. */
export const alone = (rows: Row[], known: readonly { name: string; also: string; alone?: boolean }[]): Row[] => {
  const only = new Set(
    known.flatMap(({ name, also, alone: one }) => (one ? [name, ...also.split("; ")].map(plain) : [])),
  );
  return rows.filter(([name, , kind]) => kind !== "place" || !only.has(plain(name)));
};
