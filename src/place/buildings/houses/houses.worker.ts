import { init } from "@matthewjacobson/str8";
import type { Field } from "../../../base/design/height-grid.ts";
import type { Board } from "../building-models/signboard.ts";
import { stacks } from "../old-town/chimney-stacks.ts";
import { codeOf } from "../old-town/shop-trades.ts";
import type { Form } from "./detail-level.ts";
import { house, needsBones } from "./house-builder.ts";
import { offices, roomsOf, type Shop, type Site } from "./house-lots.ts";
import type { Kinds, Row } from "./house-schema.ts";
import { type Firm, type Sink, worked } from "./mesh-builder.ts";
import { type Built, buffers, type Pack, packs } from "./mesh-packing.ts";
import { topsOf } from "./roof-heights.ts";
import { elderly, learn, parted, teachersOf } from "./style-inference.ts";

export type Told =
  | { rows: readonly Row[]; kinds: Kinds | null }
  | ({ key: string; turn: number } & (
      | { sites: Site[]; shops: Shop[]; aged: boolean; stood: readonly number[] }
      | { form: Form }
      | { gone: true }
    ));
export interface Made {
  key: string;
  turn: number;
  form: Form;
  packs: Pack[];
  boards: Board[];
  tops: Field;
  firm: Firm[];
}
interface Known {
  turn: number;
  aged: boolean;
  list: { site: Site; row: Row; learned: boolean; rooms: ReturnType<typeof roomsOf>[number] }[];
}
const taughtBy = (list: readonly Row[], kinds: Kinds | null) => {
  const teachers = teachersOf(list);
  return { byOwn: new Map(list.map((r) => [r.own, r])), teachers, old: teachers.filter(elderly), kinds };
};
const taught = { now: taughtBy([], null) },
  blocks = new Map<string, Known>();
const smoking = (
  h: Sink,
  {
    stacks: list,
    rings: [
      {
        sides: [{ a, b }],
        base,
      },
    ],
  }: Site,
  form: Form,
): Sink => {
  if (list) stacks(h, a, b, base, list, form !== "bare");
  return h;
};
const crowned = ({ rings }: Site, { top }: Site["rings"][number]): boolean =>
    top >= Math.max(...rings.map((r) => r.top)),
  skeletal = ({ site, row }: Known["list"][number]): boolean =>
    site.rings.some((ring, k) => needsBones({ row, ring, shut: site.shut[k], crown: crowned(site, ring) }));
const build = (
  { site, site: { rings, shut, seed, at, kind, top }, row, learned, rooms }: Known["list"][number],
  form: Form,
  aged: boolean,
): Built[] =>
  rings.map((ring, k) => ({
    sink: (offices({ kind, top, seed }) ? worked : (h: Sink) => h)(
      smoking(
        house({
          row: learned ? parted(row, ring, rings) : row,
          ring,
          crown: crowned(site, ring),
          shut: shut[k],
          seed,
          room: aged ? codeOf(0, seed * 7) : (Math.floor(seed) % 12) + 12,
          rooms: k ? [] : rooms,
          fine: form === "deep",
          far: form === "bare",
        }),
        site,
        form,
      ),
    ),
    home: [...at, ring.base],
  }));
const kept = <T, R>(all: T[], own: (t: T) => number, make: (t: T, k: number) => R[]): R[] =>
  all.flatMap((t, k) => {
    try {
      return make(t, k);
    } catch (e) {
      console.warn("no photo house", own(t), String(e));
      return [];
    }
  });
const ready = () =>
  init().then(
    () => true,
    (e) => {
      console.warn("no photo houses", String(e));
      return false;
    },
  );
self.addEventListener("message", async ({ data: told }: MessageEvent<Told>) => {
  if ("rows" in told) {
    taught.now = taughtBy(told.rows, told.kinds);
    return;
  }
  const { key, turn } = told;
  if ("gone" in told) {
    blocks.delete(key);
    return;
  }
  if ("sites" in told) {
    const { byOwn, teachers, old, kinds } = taught.now,
      all = roomsOf(told.sites, told.shops, told.aged),
      worn = (row: Row): Row => (told.aged ? { ...row, faces: row.faces.map((f) => ({ ...f, aged: true })) } : row);
    blocks.set(key, {
      turn,
      aged: told.aged,
      list: kept(
        told.sites,
        (site) => site.own,
        (site, k) => [
          {
            site,
            row: worn(
              site.row ??
                byOwn.get(site.own) ??
                (told.stood.includes(site.own)
                  ? learn(site, old, all[k])
                  : learn(site, teachers, all[k], told.aged ? null : kinds)),
            ),
            learned: !site.row && !byOwn.has(site.own),
            rooms: all[k],
          },
        ],
      ),
    });
    return;
  }
  const known = blocks.get(key);
  if (known?.turn !== turn) return;
  const own = (h: Known["list"][number]) => h.site.own,
    able = !kept(known.list, own, (h) => (skeletal(h) ? [h] : [])).length || (await ready()),
    built = able ? kept(known.list, own, (h) => build(h, told.form, known.aged)) : [],
    made: Made = {
      key,
      turn,
      form: told.form,
      packs: packs(built),
      boards: built.flatMap((b) => b.sink.boards),
      tops: topsOf(built),
      firm: told.form === "bare" ? [] : built.flatMap((b) => b.sink.firm),
    };
  postMessage(made, {
    transfer: [...buffers(made.packs), made.tops.triangles.buffer, made.tops.start.buffer, made.tops.items.buffer],
  });
});
