import { init } from "@matthewjacobson/str8";
import { house } from "./house";
import { learn, teachersOf } from "./learn";
import { offices, roomsOf, type Shop, type Site } from "./lot";
import type { Board } from "../signboard";
import { stacks } from "../old/stack";
import { buffers, type Built, type Pack, packs } from "./pack";
import told from "./rows.json";
import { type Row, rows, SURE } from "./shape";
import type { Form } from "./state.ts";
import { type Sink, worked } from "./sink";

/** What the page tells: the houses of a block, how close to look at them, or that the block is gone. `turn` counts the versions of a block. */
export type Told = { key: string; turn: number } & ({ sites: Site[]; shops: Shop[] } | { form: Form } | { gone: true });
export interface Made { key: string; turn: number; form: Form; packs: Pack[]; boards: Board[] }
interface Known { turn: number; list: { site: Site; row: Row; rooms: ReturnType<typeof roomsOf>[number] }[] }
const list = rows.parse(told).filter((r) => r.sure >= SURE), byOwn = new Map(list.map((r) => [r.own, r])), teachers = teachersOf(list), blocks = new Map<string, Known>();
const smoking = (h: Sink, { stacks: list, rings: [{ sides: [{ a, b }], base }] }: Site, form: Form): Sink => { if (list) stacks(h, a, b, base, list, form !== "bare"); return h; };
const build = ({ site, site: { rings, shut, seed, at, kind, top }, row, rooms }: Known["list"][number], form: Form): Built[] => rings.map((ring, k) => ({ sink: (offices({ kind, top }) ? worked : (h: Sink) => h)(smoking(house({ row, ring, crown: ring.top >= Math.max(...rings.map((r) => r.top)), shut: shut[k], seed, room: (Math.floor(seed) % 12) + 12, rooms: k ? [] : rooms, fine: form === "deep", far: form === "bare" }), site, form)), home: [...at, ring.base] }));
const kept = <T, R>(all: T[], own: (t: T) => number, make: (t: T, k: number) => R[]): R[] => all.flatMap((t, k) => { try { return make(t, k); } catch (e) { console.warn("no photo house", own(t), String(e)); return []; } });
const ready = init().then(() => true, (e) => { console.warn("no photo houses", String(e)); return false; });
self.addEventListener("message", async ({ data: told }: MessageEvent<Told>) => {
  const able = await ready;
  const { key, turn } = told;
  if ("gone" in told) { blocks.delete(key); return; }
  if ("sites" in told) {
    const all = roomsOf(told.sites, told.shops);
    blocks.set(key, { turn, list: kept(told.sites, (site) => site.own, (site, k) => [{ site, row: site.row ?? byOwn.get(site.own) ?? learn(site, teachers, all[k]), rooms: all[k] }]) });
    return;
  }
  const known = blocks.get(key);
  if (known?.turn !== turn) return;
  const built = able ? kept(known.list, (h) => h.site.own, (h) => build(h, told.form)) : [], made: Made = { key, turn, form: told.form, packs: packs(built), boards: built.flatMap((b) => b.sink.boards) };
  postMessage(made, { transfer: buffers(made.packs) });
});
