import { InstancedMesh, Matrix4, Quaternion, type Scene, Vector3 } from "three";
import { company } from "../people/bodies";
import { me } from "../core/core";
import { day } from "../day";
import type { Folk } from "../people/folk";
import type { Wear } from "../people/clothes";
import { past } from "../core/past";
import { skies } from "../sky/skies";
import { plays, share } from "../sound/stage.ts";
import { sendRows } from "../draw/rows";
import { inView } from "../taking/left.ts";
import { layers, world } from "../core/world";
import fits from "./fits.json";
import { type Gear, GEAR, look, shapeOf } from "./gear";
import { handAt } from "./hold.ts";
import { type Does, meets, now0, nowOf, type Now, type Place, table } from "./ranks.ts";
import { type One, placeOf, type Show, showOf, type Unit } from "./shows.ts";
import { tunes } from "./tune.ts";
import { dueOf, idle, turned } from "./when.ts";
import { watching } from "./watching.ts";

const LESSONS = ["march-1", "march-guard-1"],
  ROUND = 24,
  FINE = 96,
  SHOWN = 170,
  TOOLS = 85,
  STEER = 1.5,
  WIDE = 1.1,
  HIGH = 40,
  CLOSE = 30,
  LEAPS = 40,
  FRESH = 15,
  HEARD = { full: 20, reach: 130 };
/** Tunic, sash or facings, boots; 2 is the sash of the one who leads. */
const WEARS = {
  pipes: { cut: "band", as: undefined, wear: [0xb0161c, 0x10131f, 0x0f0f12, 1 + 8] as Wear },
  mace: { cut: "band", as: "band-leader-1", wear: [0xb0161c, 0x10131f, 0x0f0f12, 1 + 2 + 8] as Wear },
  guard: { cut: "guard", as: undefined, wear: [0xb8141c, 0xb8141c, 0x0f0f12, 1 + 8] as Wear },
};
interface Man {
  of: One;
  kind: number;
  act: number[];
  prior: number[];
  place: Place;
  z: number | null;
  fit: (typeof fits)["Male_Adult"];
  acts: { stands: number; marks: number; walks: number };
  hands: Matrix4[][];
  ring: { drawn?: string; x: number; y: number; z: number; r: number; stuck: boolean };
}
interface Troop {
  unit: Unit;
  now: Now;
  men: Man[];
}
const UP = new Vector3(0, 1, 0),
  GEARS: Record<Does, { chest?: Gear; hand?: Gear }> = {
    mace: { hand: "mace" },
    pipes: { chest: "pipes" },
    side: { chest: "side", hand: "stick" },
    tenor: { chest: "tenor", hand: "beater" },
    bass: { chest: "bass", hand: "beater" },
    guard: {},
  };
const nowhere = (): Place => ({ x: 0, y: 0, face: 0, pace: 1, walks: 0 });
/** Sticks and mace on the chest of whoever holds them, for every part of the bar: made once. */
const handsOf = (does: Does): Matrix4[][] =>
  ([1, -1] as const).flatMap((side) =>
    handAt(does, side, 0)?.way
      ? [
          Array.from({ length: FINE }, (_, k) => {
            const { spot, way = [0, 1, 0] } = handAt(does, side, (k / FINE) * 4)!;
            return new Matrix4().compose(
              new Vector3(...spot),
              new Quaternion().setFromUnitVectors(UP, new Vector3(...way)),
              new Vector3(1, 1, 1),
            );
          }),
        ]
      : [],
  );
export const parade = async (
  scene: Scene,
  height: (x: number, y: number) => number | null,
  crowd: () => Folk | null,
) => {
  const folk = await company(scene),
    tune = tunes(),
    rounds: Man["ring"][] = [],
    none: typeof rounds = [],
    casts = new Map<string, Troop[] | null>(),
    first = now0(),
    centre = nowhere(),
    band = { x: 0, y: 0, face: 0, half: 0, quiet: false };
  let turn = idle(),
    tools: Map<Gear, InstancedMesh> | null = null,
    was = -1,
    before: string | null = null,
    taught: Promise<void> | null = null;
  /** Where he was, and since when he is here: whoever has just arrived finds them on their way to him, and not at home. It counts anew when their hour comes and when they are ready, or somebody who waits on the spot and looks would never see them begin. */
  const here = { x: 1e9, y: 1e9, since: 0 };
  const toolsOf = (): Map<Gear, InstancedMesh> => {
    const material = look();
    return new Map(
      GEAR.map((g) => {
        const many = table.people.reduce(
            (n, { does }) => n + Number(GEARS[does].chest === g) + (GEARS[does].hand === g ? handsOf(does).length : 0),
            0,
          ),
          mesh = Object.assign(new InstancedMesh(shapeOf(g), material, many), {
            frustumCulled: false,
            count: 0,
            visible: false,
            receiveShadow: true,
            name: `band ${g}`,
          });
        scene.add(mesh);
        return [g, mesh] as const;
      }),
    );
  };
  const manOf = async (p: One): Promise<Man> => {
    const { cut, as, wear } = p.does === "mace" || p.does === "guard" ? WEARS[p.does] : WEARS.pipes,
      id = await folk.hire(p.body, p.suit, { cut, wear }, as),
      kind = folk.all.findIndex((k) => k.id === id),
      { acts } = folk.all[kind],
      at = (how: string): number => acts[`${p.does}-${how}`][0];
    return {
      of: p,
      kind,
      act: [0, ROUND * 2, 0, 0, 0, ROUND * 2, 0, 0],
      prior: [0, ROUND * 2, 0, 0],
      place: nowhere(),
      z: null,
      fit: p.body.startsWith("Female") ? fits.Female_Adult : fits.Male_Adult,
      acts: { stands: at("stands"), marks: at("marks"), walks: at("walks") },
      hands: handsOf(p.does),
      ring: { x: 0, y: 0, z: 0, r: WIDE, stuck: false },
    };
  };
  const musters = async (name: string, { units }: Show): Promise<void> => {
    await (taught ??= Promise.all(LESSONS.map(folk.learn)).then(() => undefined));
    tools ??= toolsOf();
    const cast: Troop[] = [];
    for (const unit of units) {
      const men: Man[] = [];
      for (const p of unit.people) men.push(await manOf(p));
      cast.push({ unit, now: now0(), men });
    }
    casts.set(name, cast);
    here.since = was;
  };
  const whole = new Matrix4(),
    chest = new Matrix4(),
    back = new Matrix4(),
    tool = new Matrix4(),
    at = new Vector3(),
    spin = new Quaternion(),
    size = new Vector3();
  const holds = (g: Gear, m: Matrix4): void => {
    const mesh = tools?.get(g);
    if (!mesh) return;
    mesh.setMatrixAt(mesh.count, m);
    mesh.count += 1;
    mesh.visible = true;
  };
  const draws = (m: Man, { phase, walks }: Now, z: number, far: number): void => {
    const {
        act,
        prior,
        place,
        fit,
        acts,
        of: { does, size: tall },
      } = m,
      share = place.walks * Math.min(1, (table.step * place.pace) / (fit.stride * tall));
    act[0] = acts.walks;
    act[3] = act[6] = prior[3] = (phase * ROUND) / 2;
    act[4] = prior[0] = place.walks > 0 || (walks > 0 && !m.of.goes) ? acts.marks : acts.stands;
    act[7] = 1 - share;
    m.ring.drawn = folk.put(m.kind, place.x, place.y, z, place.face, tall, act) ? does : undefined;
    const { chest: hung, hand } = GEARS[does];
    if (!hung && (!hand || far > TOOLS)) return;
    if (!folk.bone(m.kind, fit.chest, act, chest) || !folk.bone(m.kind, fit.chest, prior, back)) return;
    for (let k = 0; k < 16; k += 1) chest.elements[k] = chest.elements[k] * share + back.elements[k] * (1 - share);
    whole
      .compose(at.set(place.x, z, -place.y), spin.setFromAxisAngle(UP, place.face + Math.PI / 2), size.setScalar(tall))
      .multiply(chest)
      .multiply(tool.makeScale(fit.size, fit.size, fit.size).setPosition(0, fit.at[1], fit.at[2]));
    if (hung) holds(hung, whole);
    if (hand && far < TOOLS)
      for (const all of m.hands) holds(hand, tool.multiplyMatrices(whole, all[Math.round((phase * FINE) / 4) % FINE]));
  };
  const clears = (): void => {
    rounds.length = 0;
    watching.now = null;
    for (const t of tools?.values() ?? []) {
      t.count = 0;
      t.visible = false;
    }
  };
  /** The middle of a unit at a time. */
  const middle = ({ units: [unit] }: Show, since: number): Place => {
    const { people } = unit;
    nowOf(unit.march, since, first);
    return placeOf(
      unit,
      first,
      { ...people[0], rank: people.reduce((n, p) => n + p.rank, 0) / people.length, file: 0, goes: undefined },
      centre,
    );
  };
  return {
    /** What traffic must not drive into: one ring round each of them. */
    rounds: (): typeof rounds => (turn.way ? rounds : none),
    /** For looking at it: which parade, and how many seconds they have marched. */
    turn: () => ({ ...turn }),
    skip: (seconds: number): void => {
      turn = { ...turn, since: turn.since + seconds };
    },
    step: (t: number): void => {
      const dt = was < 0 ? 0 : Math.min(0.25, Math.max(0, t - was)),
        { month, hour } = world.get(),
        { rain, snowing } = skies(),
        wet = Math.max(rain, snowing),
        old = past() || me.dream > 0,
        due = old ? null : dueOf({ month, hour, day: day().day, wet }),
        name = turn.way ?? due;
      was = t;
      plays("parade", 0);
      if (Math.hypot(me.x - here.x, me.y - here.y) > LEAPS) here.since = t;
      here.x = me.x;
      here.y = me.y;
      if (due !== before) {
        before = due;
        if (!turn.way) here.since = t;
      }
      if (!name) {
        if (rounds.length) clears();
        turn = turned(turn, dt, { due, over: 0, wet: false, sees: false });
        return;
      }
      const show = showOf(name),
        mid = middle(show, turn.way ? turn.since : 0),
        far = Math.hypot(mid.x - me.x, mid.y - me.y),
        cast = casts.get(name);
      if (cast === undefined && far < table.reach) {
        casts.set(name, null);
        musters(name, show).catch((e: unknown) => {
          casts.delete(name);
          console.warn("no parade", name, String(e));
        });
      }
      if (old) turn = idle();
      else if (cast || turn.way)
        turn = turned(turn, dt, {
          due,
          over: show.over,
          wet: wet > table.wet,
          sees:
            !(turn.way === null && t - here.since < FRESH) &&
            inView(me, mid, { close: CLOSE, far: show.sees, high: HIGH }),
        });
      if (turn.way && (here.since === t || (turn.since === 0 && t - here.since < FRESH)))
        turn.since = meets(show.units[0].march, me, show.near) || turn.since;
      clears();
      if (!turn.way || !cast || !layers().people) return;
      for (const { unit, now } of cast) nowOf(unit.march, turn.since, now);
      plays("parade", turn.way ? share(Math.hypot(far, me.lift), HEARD) : 0);
      const [{ now: lead }] = cast,
        ahead = tune(show.list, lead, {
          far: Math.hypot(far, me.lift),
          left: far < 1 ? 0 : (-(mid.x - me.x) * Math.sin(me.look) + (mid.y - me.y) * Math.cos(me.look)) / far,
        });
      if (ahead !== null) turn.since += Math.max(-0.5 * dt, Math.min(0.5 * dt, ahead * STEER * dt));
      if (far > SHOWN) return;
      folk.begin();
      for (const { unit, now, men } of cast)
        for (const m of men) {
          const { x, y } = placeOf(unit, now, m.of, m.place),
            ground = height(x, y);
          if (ground !== null)
            m.z = m.z === null || Math.abs(ground - m.z) > 1 ? ground : m.z + (ground - m.z) * Math.min(1, dt * 12);
          if (m.z === null) continue;
          draws(m, now, m.z, Math.hypot(x - me.x, y - me.y));
          Object.assign(m.ring, { x, y, z: m.z });
          rounds.push(m.ring);
        }
      for (const mesh of tools?.values() ?? []) if (mesh.count) sendRows(mesh.instanceMatrix, mesh.count);
      watching.teaches(crowd());
      watching.now = Object.assign(band, {
        x: mid.x,
        y: mid.y,
        face: mid.face,
        half: cast[0].unit.march.depth / 2,
        quiet: show.claps && turn.since > show.units[0].march.quiet,
      });
    },
  };
};
