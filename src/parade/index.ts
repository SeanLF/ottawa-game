import { InstancedMesh, Matrix4, Quaternion, type Scene, Vector3 } from "three";
import { company } from "../bodies";
import { me } from "../core";
import { day } from "../day";
import type { Folk } from "../folk";
import type { Wear } from "../people/clothes";
import { past } from "../past";
import { skies } from "../skies";
import { sendRows } from "../rows";
import { inView } from "../taking/left.ts";
import { layers, world } from "../world";
import fits from "./fits.json";
import { type Gear, GEAR, look, shapeOf } from "./gear";
import { handAt, STICKS } from "./hold.ts";
import { type March, marchOf, type Marcher, meets, nowOf, type Place, stand, table } from "./ranks.ts";
import { tunes } from "./tune.ts";
import { dueOf, idle, turned } from "./when.ts";
import { watching } from "./watching.ts";

const LESSON = "march-1", SUIT = "band-1", ROUND = 24, FINE = 96, SHOWN = 170, TOOLS = 85, STEER = 1.5, WIDE = 1.1, LEAPS = 40, FRESH = 15;
/** Tunic, sash, boots; 2 is the sash of the one who leads. */
const WEAR: Wear = [0xb0161c, 0x10131f, 0x0f0f12, 1 + 8], LEADS: Wear = [0xb0161c, 0x10131f, 0x0f0f12, 1 + 2 + 8];
interface One { of: Marcher; kind: number; act: number[]; prior: number[]; place: Place; z: number | null; fit: (typeof fits)["Male_Adult"]; acts: { stands: number; marks: number; walks: number }; hands: Matrix4[][] }
const UP = new Vector3(0, 1, 0), GEARS: Record<Marcher["does"], { chest?: Gear; hand?: Gear }> = { mace: { hand: "mace" }, pipes: { chest: "pipes" }, side: { chest: "side", hand: "stick" }, tenor: { chest: "tenor", hand: "beater" }, bass: { chest: "bass", hand: "beater" } };
/** Sticks and mace on the chest of whoever holds them, for every part of the bar: made once. */
const handsOf = (does: Marcher["does"]): Matrix4[][] => ([1, -1] as const).flatMap((side) => (handAt(does, side, 0)?.way ? [Array.from({ length: FINE }, (_, k) => { const hand = handAt(does, side, k / FINE * 4), { spot, way } = hand!; return new Matrix4().compose(new Vector3(...spot), new Quaternion().setFromUnitVectors(UP, new Vector3(...way!)), new Vector3(1, 1, 1)); })] : []));
export const parade = async (scene: Scene, height: (x: number, y: number) => number | null, crowd: () => Folk | null) => {
  const folk = await company(scene), tune = tunes(), marches = new Map<string, March>(), rounds: { x: number; y: number; z: number; r: number; stuck: boolean }[] = [], none: typeof rounds = [], now = nowOf(marchOf(table.ways.hill), 0);
  let turn = idle(), men: One[] | null = null, asked = false, tools: Map<Gear, InstancedMesh> | null = null, was = -1;
  /** Where he was, and since when he is here: whoever has just arrived finds them on their way to him, and not at home. */
  const here = { x: 1e9, y: 1e9, since: 0 };
  const of = (way: string): March => { const had = marches.get(way) ?? marchOf(table.ways[way]); marches.set(way, had); return had; };
  const musters = async (): Promise<void> => {
    await folk.learn(LESSON);
    const material = look(), many = (g: Gear): number => table.people.reduce((n, p) => n + Number(GEARS[p.does].chest === g) + (GEARS[p.does].hand === g ? handsOf(p.does).length : 0), 0);
    tools = new Map(GEAR.map((g) => { const mesh = Object.assign(new InstancedMesh(shapeOf(g), material, many(g)), { frustumCulled: false, count: 0, visible: false, receiveShadow: true, name: `band ${g}` }); scene.add(mesh); return [g, mesh] as const; }));
    const all: One[] = [];
    for (const p of table.people) {
      const id = await folk.hire(p.body, SUIT, { cut: "band", wear: p.does === "mace" ? LEADS : WEAR }, p.does === "mace" ? "band-leader-1" : SUIT), kind = folk.all.findIndex((k) => k.id === id), { acts } = folk.all[kind], first = (how: string): number => acts[`${p.does}-${how}`][0];
      all.push({ of: p, kind, act: [0, ROUND * 2, 0, 0, 0, ROUND * 2, 0, 0], prior: [0, ROUND * 2, 0, 0], place: { x: 0, y: 0, face: 0, pace: 1 }, z: null, fit: p.body.startsWith("Female") ? fits.Female_Adult : fits.Male_Adult, acts: { stands: first("stands"), marks: first("marks"), walks: first("walks") }, hands: handsOf(p.does) });
    }
    men = all;
  };
  const whole = new Matrix4(), chest = new Matrix4(), back = new Matrix4(), tool = new Matrix4(), at = new Vector3(), way1 = new Quaternion(), size = new Vector3();
  const holds = (g: Gear, m: Matrix4): void => { const mesh = tools?.get(g); if (!mesh) return; mesh.setMatrixAt(mesh.count, m); mesh.count += 1; mesh.visible = true; };
  const draws = (m: One, far: number): void => {
    const { act, prior, place, fit, acts, of: { does, size: tall } } = m, frame = now.phase * ROUND / 2, share = now.walks * Math.min(1, table.step * place.pace / (fit.stride * tall));
    act[0] = acts.walks;
    act[3] = act[6] = prior[3] = frame;
    act[4] = prior[0] = now.walks > 0 ? acts.marks : acts.stands;
    act[7] = 1 - share;
    folk.put(m.kind, place.x, place.y, m.z!, place.face, tall, act);
    const { chest: hung, hand } = GEARS[does];
    if (far > TOOLS && !hung) return;
    if (!folk.bone(m.kind, fit.chest, act, chest) || !folk.bone(m.kind, fit.chest, prior, back)) return;
    for (let k = 0; k < 16; k += 1) chest.elements[k] = chest.elements[k] * share + back.elements[k] * (1 - share);
    whole.compose(at.set(place.x, m.z!, -place.y), way1.setFromAxisAngle(UP, place.face + Math.PI / 2), size.setScalar(tall)).multiply(chest).multiply(tool.makeScale(fit.size, fit.size, fit.size).setPosition(0, fit.at[1], fit.at[2]));
    if (hung) holds(hung, whole);
    if (hand && far < TOOLS) for (const all of m.hands) holds(hand, tool.multiplyMatrices(whole, all[Math.round(now.phase * FINE / 4) % FINE]));
  };
  const rests = (): void => { rounds.length = 0; watching.now = null; if (tools) for (const t of tools.values()) { t.count = 0; t.visible = false; } };
  return {
    /** What traffic must not drive into: one ring for each rank. */
    rounds: (): typeof rounds => (turn.way ? rounds : none),
    /** For looking at it: which way, and how many seconds they have marched. */
    turn: () => ({ ...turn, along: now.along, walks: now.walks, plays: now.plays }),
    skip: (seconds: number): void => { turn = { ...turn, since: turn.since + seconds }; },
    step: (t: number): void => {
      const dt = was < 0 ? 0 : Math.min(0.25, Math.max(0, t - was)), { month, hour } = world.get(), { rain, snowing } = skies(), wet = Math.max(rain, snowing), old = past() || me.dream > 0, due = old ? null : dueOf({ month, hour, day: day().day, wet }), march = turn.way ? of(turn.way) : due ? of(due) : null;
      was = t;
      if (Math.hypot(me.x - here.x, me.y - here.y) > LEAPS) here.since = t;
      here.x = me.x; here.y = me.y;
      if (!march) { if (rounds.length) rests(); turn = turned(turn, dt, { due, over: 0, wet: false, sees: false }); return; }
      nowOf(march, turn.way ? turn.since : 0, now);
      const mid = table.people.reduce((n, p) => n + p.rank, 0) / table.people.length, centre = stand(march, now, { rank: mid, file: 0 }, middle), far = Math.hypot(centre.x - me.x, centre.y - me.y);
      if (old) turn = idle();
      else if (men || turn.way) turn = turned(turn, dt, { due, over: march.over, wet: wet > table.wet, sees: !(turn.way === null && t - here.since < FRESH) && inView(me, centre, { close: 30, far: table.sees, high: 40 }) });
      if (turn.way && turn.since === 0 && t - here.since < FRESH) turn.since = meets(march, me);
      if (!men) { if (!asked && far < table.reach) { asked = true; musters().catch((e: unknown) => { asked = false; console.warn("no band", String(e)); }); } return; }
      rests();
      if (!turn.way || !layers().people) return;
      nowOf(march, turn.since, now);
      const ahead = tune(now, { far: Math.hypot(far, me.lift), left: far < 1 ? 0 : (-(centre.x - me.x) * Math.sin(me.look) + (centre.y - me.y) * Math.cos(me.look)) / far });
      if (ahead !== null) turn.since += Math.max(-0.5 * dt, Math.min(0.5 * dt, ahead * STEER * dt));
      if (far > SHOWN) return;
      folk.begin();
      for (const m of men) {
        stand(march, now, m.of, m.place);
        const ground = height(m.place.x, m.place.y);
        if (ground !== null) m.z = m.z === null || Math.abs(ground - m.z) > 1 ? ground : m.z + (ground - m.z) * Math.min(1, dt * 12);
        if (m.z === null) continue;
        draws(m, Math.hypot(m.place.x - me.x, m.place.y - me.y));
        rounds.push(ring(m));
      }
      for (const mesh of tools?.values() ?? []) if (mesh.count) sendRows(mesh.instanceMatrix, mesh.count);
      watching.teaches(crowd());
      watching.now = Object.assign(band, { x: centre.x, y: centre.y, face: centre.face, quiet: !now.plays });
    },
  };
  function ring(m: One): (typeof rounds)[number] { return Object.assign((m as One & { ring?: (typeof rounds)[number] }).ring ??= { x: 0, y: 0, z: 0, r: WIDE, stuck: false }, { x: m.place.x, y: m.place.y, z: m.z! }); }
};
const middle: Place = { x: 0, y: 0, face: 0, pace: 1 }, ranks = table.people.map((p) => p.rank), band = { x: 0, y: 0, face: 0, half: (Math.max(...ranks) - Math.min(...ranks)) / 2 * table.ranks, quiet: false };
