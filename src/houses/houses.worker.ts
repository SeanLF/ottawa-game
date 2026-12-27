import { init } from "@matthewjacobson/str8";
import { house } from "./house";
import { elderly, learn, teachersOf } from "./learn";
import { offices, roomsOf, type Shop, type Site } from "./lot";
import type { Board } from "../buildings/signboard";
import { stacks } from "../old/stack";
import { stood } from "../old/stock";
import { codeOf } from "../old/trades";
import { buffers, type Built, type Pack, packs } from "./pack";
import { told } from "./known.ts";
import { type Row, rows, SURE } from "./shape";
import type { Field } from "../design/field.ts";
import type { Form } from "./state.ts";
import { topsOf } from "./tops.ts";
import { type Sink, worked } from "./sink";

/** What the page tells: the houses of a block, how close to look at them, or that the block is gone. `turn` counts the versions of a block. */
export type Told = { key: string; turn: number } & (
  | { sites: Site[]; shops: Shop[] /** Do they stand in the 1890s? */; aged: boolean }
  | { form: Form }
  | { gone: true }
);
export interface Made {
  key: string;
  turn: number;
  form: Form;
  packs: Pack[];
  boards: Board[] /** What one can stand on. */;
  tops: Field;
}
interface Known {
  turn: number;
  aged: boolean;
  list: { site: Site; row: Row; rooms: ReturnType<typeof roomsOf>[number] }[];
}
const list = rows.parse(told).filter((r) => r.sure >= SURE),
  byOwn = new Map(list.map((r) => [r.own, r])),
  teachers = teachersOf(list),
  old = teachers.filter(elderly),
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
const build = (
  { site, site: { rings, shut, seed, at, kind, top }, row, rooms }: Known["list"][number],
  form: Form,
  aged: boolean,
): Built[] =>
  rings.map((ring, k) => ({
    sink: (offices({ kind, top }) ? worked : (h: Sink) => h)(
      smoking(
        house({
          row,
          ring,
          crown: ring.top >= Math.max(...rings.map((r) => r.top)),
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
const ready = init().then(
  () => true,
  (e) => {
    console.warn("no photo houses", String(e));
    return false;
  },
);
self.addEventListener("message", async ({ data: told }: MessageEvent<Told>) => {
  const able = await ready;
  const { key, turn } = told;
  if ("gone" in told) {
    blocks.delete(key);
    return;
  }
  if ("sites" in told) {
    const all = roomsOf(told.sites, told.shops, told.aged),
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
            row: worn(site.row ?? byOwn.get(site.own) ?? learn(site, stood(site.own) ? old : teachers, all[k])),
            rooms: all[k],
          },
        ],
      ),
    });
    return;
  }
  const known = blocks.get(key);
  if (known?.turn !== turn) return;
  const built = able
      ? kept(
          known.list,
          (h) => h.site.own,
          (h) => build(h, told.form, known.aged),
        )
      : [],
    made: Made = {
      key,
      turn,
      form: told.form,
      packs: packs(built),
      boards: built.flatMap((b) => b.sink.boards),
      tops: topsOf(built),
    };
  postMessage(made, {
    transfer: [...buffers(made.packs), made.tops.triangles.buffer, made.tops.start.buffer, made.tops.items.buffer],
  });
});
