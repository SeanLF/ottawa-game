import { z } from "zod";
import raw from "./guide.json" with { type: "json" };

const counted = [
  "turned",
  "walked",
  "jumped",
  "ran",
  "mounted",
  "ridden",
  "climbed",
  "sunk",
  "trips",
  "finds",
  "swaps",
  "accepted",
  "tricked",
] as const;
export type Counts = Record<(typeof counted)[number], number>;
const situations = [
  "foot",
  "riding",
  "one hand",
  "sky",
  "ground",
  "wall",
  "stuck",
  "hunted",
  "air",
  "offer",
  "far",
  "rests",
  "tricks",
] as const;
export type Situation = (typeof situations)[number];
const devices = z.enum(["mouse", "touch", "pad"]),
  line = z.string().min(1),
  seconds = z.number().positive(),
  count = z.enum(counted),
  when = z.enum(situations),
  times = z.int().positive();
export type Who = z.infer<typeof devices>;
/** How to do it on one device: the control that is lit, how the hand moves, and the words. Without a control it is the mouse or the finger itself. */
const way = z.strictObject({
  action: line.optional(),
  moves: z.enum(["side", "up", "down", "steer", "press", "hold", "tap", "click"]),
  says: line,
  slow: line.optional(),
});
export type Way = z.infer<typeof way>;
const ways = z.partialRecord(devices, way),
  goal = { count, enough: z.number().positive() };
const plan = z.strictObject({
  patience: z.strictObject({
    still: seconds,
    tries: seconds,
    pause: seconds,
    slow: seconds,
    leaves: seconds,
    yes: seconds,
    gap: seconds,
    calm: seconds,
  }),
  quick: z.strictObject({ within: seconds, needs: z.array(count), any: z.array(count) }),
  lessons: z.array(z.strictObject({ id: line, title: line, when: when.optional(), ...goal, ways })),
  slips: z.array(
    z.strictObject({
      id: line,
      title: line,
      when,
      /** Whoever has learnt this lesson does not make the mistake. */ until: line.optional(),
      times,
      ways,
    }),
  ),
  needs: z.array(
    z.strictObject({
      id: line,
      title: z.string(),
      when,
      urgent: z.literal(true).optional(),
      /** The city says it itself, in a small line. */ offered: z.literal(true).optional(),
      times,
      lasts: seconds,
      ...goal,
      ways,
    }),
  ),
  all: z.strictObject({ lasts: seconds, says: z.record(devices, line) }),
});
const parsed = plan.parse(raw);
const { quick } = parsed;
export const { patience, lessons, slips, needs, all } = parsed;
const ALL = "all",
  TRIES = 2,
  SLOWEST = 0.25;
type Row = (typeof lessons)[number] | (typeof slips)[number] | (typeof needs)[number];
const rows = new Map<string, Row>([...lessons, ...slips, ...needs].map((r) => [r.id, r]));

const none = (): Counts => Object.fromEntries(counted.map((k) => [k, 0])) as Counts;
/** What he did and where he stands, one frame of it. */
export interface Facts {
  dt: number;
  who: Who;
  did: Partial<Counts>;
  active: boolean;
  when: readonly Situation[];
  trouble?: boolean;
}
export interface Memory {
  t: number;
  known: readonly string[];
  told: Readonly<Record<string, number>>;
  counts: Readonly<Record<Who, Counts>>;
  /** He knows his way: no lessons, only small lines. */
  quick: boolean;
  /** He asked for it, so everything is shown, whatever he knows. */
  asked: boolean;
  first: number | null;
  last: number;
  gained: number;
  rested: number;
  helped: boolean;
  trouble: boolean;
  now: { id: string; since: number; yes: number | null } | null;
}
export const fresh = (more: Partial<Memory> = {}): Memory => ({
  t: 0,
  known: [],
  told: {},
  counts: { mouse: none(), touch: none(), pad: none() },
  quick: false,
  asked: false,
  first: null,
  last: 0,
  gained: 0,
  rested: 0,
  helped: false,
  trouble: false,
  now: null,
  ...more,
});

/** The hands learn a device, the head learns the city: a lesson is known for one device, the rest for all. */
const nameOf = (who: Who, r: Row): string => (lessons.includes(r as never) ? `${who} ${r.id}` : r.id);
const pending = (m: Memory, who: Who) =>
  m.quick
    ? []
    : lessons.filter((r) => r.ways[who] && !m.known.includes(nameOf(who, r)) && (m.told[nameOf(who, r)] ?? 0) < TRIES);
const done = (c: Counts, r: Row): boolean => "count" in r && c[r.count] >= r.enough;
const shows = (m: Memory, who: Who, id: string): Memory => {
  const r = rows.get(id),
    name = r ? nameOf(who, r) : id;
  return {
    ...m,
    now: { id, since: m.t, yes: null },
    told: { ...m.told, [name]: (m.told[name] ?? 0) + 1 },
    helped: m.helped || id !== ALL,
    ...(m.asked && { counts: { ...m.counts, [who]: none() } }),
  };
};
const rests = (m: Memory): Memory => ({ ...m, now: null, rested: m.t });

const learnt = (m: Memory, who: Who): Memory => {
  const c = m.counts[who],
    all3 = [...lessons, ...needs]
      .filter((r) => r.ways[who] && done(c, r) && (!m.asked || r.id === m.now?.id))
      .map((r) => nameOf(who, r))
      .filter((n) => !m.known.includes(n));
  return all3.length ? { ...m, known: [...m.known, ...all3], gained: m.t } : m;
};
/** Whoever does it all in the first seconds, before anything was said, needs no lessons. */
const sized = (m: Memory, who: Who): Memory => {
  const c = m.counts[who],
    did = (k: keyof Counts): boolean => c[k] >= (lessons.find((l) => l.count === k)?.enough ?? SLOWEST);
  if (
    m.quick ||
    m.asked ||
    m.helped ||
    m.first === null ||
    m.t - m.first > quick.within ||
    !quick.needs.every(did) ||
    !quick.any.some(did)
  )
    return m;
  return shows({ ...m, quick: true, now: null }, who, ALL);
};
const going = (m: Memory, f: Facts): Memory => {
  const { now } = m,
    r = now && rows.get(now.id),
    here = !!r && "when" in r && r.when !== undefined && f.when.includes(r.when);
  if (!now) return m;
  if (now.yes !== null) return m.t - now.yes > patience.yes ? rests(m) : m;
  if (now.id === ALL) return m.t - now.since > all.lasts ? rests(m) : m;
  if (!r || !r.ways[f.who]) return rests(m);
  if ("count" in r ? m.known.includes(nameOf(f.who, r)) : !here) return { ...m, now: { ...now, yes: m.t } };
  if (r.when && !here) return rests(m);
  if ("lasts" in r && m.t - now.since > r.lasts) return rests(m);
  /** He is busy with something else, and does not want this one. */
  if (!("times" in r) && !m.asked && m.t - now.since > patience.leaves && m.t - m.last < patience.still)
    return { ...m, now: null, rested: m.t + patience.gap };
  return m;
};
const chosen = (m: Memory, f: Facts): string | null => {
  const fits = (r: Row): boolean => !!r.ways[f.who] && (r.when === undefined || f.when.includes(r.when)),
    left = pending(m, f.who),
    since = m.t - m.rested;
  const need = (r: (typeof needs)[number]): boolean =>
    fits(r) && !m.known.includes(r.id) && (m.told[r.id] ?? 0) < r.times && !(m.quick && r.offered);
  const slip = m.quick
    ? undefined
    : slips.find(
        (r) => fits(r) && !(r.until && m.known.includes(`${f.who} ${r.until}`)) && (m.told[r.id] ?? 0) < r.times,
      );
  const urgent = needs.find((r) => r.urgent && need(r));
  if (urgent && (!m.now || !rows.get(m.now.id) || !("urgent" in (rows.get(m.now.id) ?? {}))))
    return m.now?.yes == null ? urgent.id : null;
  if (slip && (!m.now || lessons.some((l) => l.id === m.now?.id)) && m.now?.yes == null && since > patience.pause)
    return slip.id;
  if (m.now || since < patience.pause) return null;
  const often = (r: (typeof lessons)[number]): number => m.told[nameOf(f.who, r)] ?? 0,
    [lesson] = left.filter(fits).sort((a, b) => often(a) - often(b)),
    waited = m.t - m.last > patience.still || m.t - Math.max(m.gained, m.first ?? m.t) > patience.tries;
  if (lesson && (m.helped || m.asked || waited)) return lesson.id;
  if (!left.length && !m.quick && !m.told[ALL]) return ALL;
  /** First his hands, then the city. */
  return lesson ? null : (needs.find((r) => need(r) && (r.offered || since > patience.gap))?.id ?? null);
};
/** One frame further: what he did is learnt without a word, what he does not manage is shown, one thing at a time. */
export const next = (was: Memory, f: Facts): Memory => {
  const t = was.t + f.dt,
    mine = was.counts[f.who],
    counts = {
      ...was.counts,
      [f.who]: Object.fromEntries(counted.map((k) => [k, mine[k] + (f.did[k] ?? 0)])) as Counts,
    };
  const m = going(
      sized(
        learnt(
          {
            ...was,
            t,
            counts,
            first: was.first ?? (f.active ? t : null),
            last: f.active ? t : was.last,
            trouble: was.trouble || !!f.trouble,
          },
          f.who,
        ),
        f.who,
      ),
      f,
    ),
    id = chosen(m, f);
  return id ? shows(m, f.who, id) : m;
};
export const skipped = (m: Memory): Memory => {
  const r = m.now && rows.get(m.now.id);
  return {
    ...(r && needs.some((n) => n.id === r.id) ? { ...m, known: [...m.known, r.id] } : { ...m, quick: true }),
    asked: false,
    now: null,
    rested: m.t,
  };
};
/** While he learns, nothing hits him and nobody comes for him, unless he starts it. */
export const calm = (m: Memory, who: Who): boolean => !m.trouble && m.t < patience.calm && pending(m, who).length > 0;

export interface Hint {
  id: string;
  title: string;
  way: Way | null;
  says: string;
  small: boolean;
  slow: boolean;
  yes: boolean;
  step: readonly [number, number] | null;
}
export interface Offer {
  action: string;
  says: string;
}
export const hintOf = (
  m: Memory,
  who: Who,
  offer: Offer | null = null,
  /** Keys, but nothing to point with: there a finger looks around. */ bare = false,
): Hint | null => {
  const { now } = m,
    r = now && rows.get(now.id);
  if (!now) return null;
  if (now.id === ALL)
    return { id: ALL, title: "", way: null, says: all.says[who], small: true, slow: false, yes: false, step: null };
  const mouse = bare && who === "mouse" && !r?.ways.mouse?.action ? r?.ways.touch : undefined,
    own = mouse ?? r?.ways[who],
    at = lessons.findIndex((l) => l.id === now.id),
    mine = lessons.filter((l) => l.ways[who]);
  if (!r || !own) return null;
  const slow = own.slow !== undefined && (m.t - now.since > patience.slow || (m.told[nameOf(who, r)] ?? 0) > 1),
    taken = "offered" in r && r.offered && offer ? offer : null;
  return {
    id: r.id,
    title: taken?.says ?? r.title,
    way: { ...own, ...(taken && { action: taken.action }) },
    says: ((slow && own.slow) || own.says).replace("{offer}", `{${taken?.action ?? own.action}}`),
    small: m.quick,
    slow,
    yes: now.yes !== null,
    step: at < 0 ? null : [mine.findIndex((l) => l.id === now.id), mine.length],
  };
};

const kept = z.strictObject({ known: z.array(z.string()), told: z.record(z.string(), z.number()), quick: z.boolean() }),
  older = z.array(z.string()),
  OLD = ["look", "walk", "fly", "swap", "world", "find"];
export const saved = ({ known, told, quick: his }: Memory): string => JSON.stringify({ known, told, quick: his });
/** The guide before this one kept a list of its steps. Whoever had them all, or had stopped it, knows his way. */
export const restored = (text: string | null): Memory => {
  try {
    const was: unknown = JSON.parse(text ?? "null"),
      now = kept.safeParse(was),
      before = older.safeParse(was);
    if (now.success) return fresh(now.data);
    return before.success && OLD.every((id) => before.data.includes(id))
      ? fresh({ quick: true, told: { [ALL]: 1 } })
      : fresh();
  } catch {
    return fresh();
  }
};

const SIDES = { up: "+y", down: "-y", left: "-x", right: "+x" } as const;
export type Side = (typeof SIDES)[keyof typeof SIDES];
export type Part = { kind: "text" | "action"; name: string; side?: Side };
/** "Press {jump}" and "Hold {walk.up}": an action is drawn as its key or button. */
export const partsOf = (says: string): Part[] =>
  says
    .split(/(\{\w+(?:\.\w+)?\})/)
    .filter(Boolean)
    .map((p) => {
      const [, name, side] = /^\{(\w+)(?:\.(\w+))?\}$/.exec(p) ?? [];
      return name
        ? { kind: "action", name, ...(side && { side: SIDES[side as keyof typeof SIDES] }) }
        : { kind: "text", name: p };
    });

const AGAIN = 60_000;
export interface Told {
  last: string;
  when: Readonly<Record<string, number>>;
}
export const tell = (told: Told, device: string, now: number, typing: boolean): [Told, boolean] => {
  if (device === told.last) return [told, false];
  const speak = !typing && now - (told.when[device] ?? -Infinity) >= AGAIN;
  return [{ last: device, when: speak ? { ...told.when, [device]: now } : told.when }, speak];
};
