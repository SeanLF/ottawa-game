import { modelOf } from "../packed/binary";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { plain } from "../people/bodies";
import { image, onChip } from "../core/core";
import { sheet } from "../people/closet";
import { type Row, rowOf, WORN } from "../people/clothes";
import { blended, type Fine, fineOf } from "../people/fine.ts";
import { once } from "../people/once";
import { bonnetRim, helmetRim } from "../people/period.ts";
import table from "../people/wardrobe.json";
import { isHers } from "./fit.ts";
import { glasses } from "./glasses.ts";
import { headOf } from "./heads.ts";
import { beardOf, inksOf, irisOf, type Table } from "./inks.ts";
import {
  bridgeOf,
  type Coat,
  faced,
  type Joined,
  joined,
  type Parts,
  type Person,
  type Shape,
  type Skull,
  wrapped,
} from "./join.ts";
import { FILES, painter, type Pictures } from "./paint.ts";
import rows from "./parts.json" with { type: "json" };
import { ages } from "./ages.ts";
import type { Costume } from "./costumes.ts";
import type { Bones, Limbs } from "./fitted.ts";
import { childOf } from "./young.ts";
import { armsIn, beneath, coverOf, fileOf, keyOf, pure, type Recipe, shodAs, tailor, worn } from "./recipe.ts";

/** Everything that he is drawn from. */
export interface Look {
  /** Whose coats and sleeves he has, from the library. */ person: string /** Whose face he has, and whether the hair around it is that person's too. */;
  face: string;
  whole: boolean;
  row: Row;
  hers: boolean;
  map: THREE.Texture;
  /** Whose skeleton it is, how large he is drawn beside a grown person, and how broad for that. */ bones: Bones;
  tall: number;
  slim: number /** How a toddler differs from the child whose body it has. On a ride only its head does, so that its feet reach the pedals. */;
  shape?: Limbs | null;
  /** Whose bare arms he has, and the picture they are painted from. */ arms: string;
  skin: THREE.Texture /** How much of the width of his sheet the picture of a body has. */;
  narrow: number;
  /** What he has on instead of his own clothes. */ costume: Costume | null;
  /** In his own clothes. */ summer: THREE.BufferGeometry;
  /** In a coat, or in the clothes of the 1890s. */ in: (model: string) => Promise<THREE.BufferGeometry>;
  /** His face as one sees it close by. The young have none yet, and a horse has none at all. */ fine:
    | (() => Promise<Fine>)
    | null;
  /** The middle of his head, and half its width, height and depth. */ skull: readonly [number, number, number];
  size: readonly number[];
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  FOLK = "/models/folk";
const json = async <T>(file: string): Promise<T> => {
  const r = await fetch(`${FOLK}/${file}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  return r.json() as Promise<T>;
};
const shape = (file: string): Promise<THREE.BufferGeometry> =>
  once(file, () => modelOf(loader, `${FOLK}/${file}-near.glb`).then(plain));
type Skulls = Record<string, { skull: [number, number, number] }>;
type Seats = { people: Record<string, { skull: { at: [number, number, number]; size: [number, number, number] } }> };
const skulls = (): Promise<Skulls> => once("skulls in coats", () => json<Skulls>("coat-3.json")),
  rounds = (): Promise<Seats> => once("rounds of heads", () => json<Seats>("seats.json"));
/** What was measured in the pictures of everybody. */
export const measured = (): Promise<Table> => once("what was measured", () => json<Table>(`${rows.table}.json`));
/** Somebody of the library as the crowd draws him. */
export const library = async (id: string): Promise<Look> => {
  const small = childOf(id),
    [map, summer, middles, { people }, bare] = await Promise.all([
      sheet(id),
      shape(id),
      skulls(),
      rounds(),
      small ? sheet(small.arms) : null,
    ]),
    { known, skull, size } = headOf(id, { middles, rounds: people });
  return {
    person: id,
    face: id,
    whole: true,
    arms: small?.arms ?? id,
    skin: bare ?? map,
    narrow: 1,
    row: rowOf(small ? id : known),
    hers: isHers(id),
    bones: small ? (isHers(id) ? "girl" : "boy") : isHers(id) ? "hers" : "his",
    tall: 1,
    slim: 1,
    costume: null,
    map,
    summer,
    fine: small || !/ale_/.test(id) ? null : () => fineOf(id),
    in: (model) => shape(`${id}-${model}`),
    skull: small?.skull ?? skull,
    size: small?.size ?? size,
  };
};

const numbers = (g: THREE.BufferGeometry, name: string, size: number, by = 1): Float32Array => {
  const a = g.getAttribute(name),
    out = new Float32Array(a.count * size);
  for (let k = 0; k < a.count; k += 1) for (let d = 0; d < size; d += 1) out[k * size + d] = a.getComponent(k, d) * by;
  return out;
};
/** The pieces that one person of the library lends. */
const person = (id: string): Promise<Person> =>
  once(`parts of ${id}`, async () => {
    const { scene } = await modelOf(loader, `${FOLK}/${fileOf(id)}`),
      out: Record<string, unknown> = {};
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      const g = o.geometry as THREE.BufferGeometry,
        at = numbers(g, "position", 3, rows.metres),
        up = numbers(g, "normal", 3);
      out[o.name] =
        o.name === "map"
          ? { at, way: up }
          : ({
              at,
              up,
              uv: numbers(g, "uv", 2),
              joints: numbers(g, "skinIndex", 4),
              shares: numbers(g, "skinWeight", 4),
              to: numbers(g, "uv1", 2),
              index: g.getIndex()?.array ?? [],
            } satisfies Shape);
      g.dispose();
    });
    return out as unknown as Person;
  });
const drawn = (j: Joined): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [
    ["position", j.at, 3],
    ["normal", j.up, 3],
    ["uv", j.uv, 2],
    ["joints", j.joints, 4],
    ["shares", j.shares, 4],
    ["garb", j.garb, 1],
    ["puff", j.puff, 1],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(data, size));
  return g.setIndex(new THREE.BufferAttribute(j.index, 1));
};
const cut = (g: THREE.BufferGeometry): Shape => ({
  at: numbers(g, "position", 3),
  up: numbers(g, "normal", 3),
  uv: numbers(g, "uv", 2),
  joints: numbers(g, "joints", 4),
  shares: numbers(g, "shares", 4),
  garb: numbers(g, "garb", 1),
  puff: numbers(g, "puff", 1),
  index: g.getIndex()?.array ?? [],
});
/** Pictures that he was painted from lately, so that the next change is quick; a while after the last one they all go. */
const MOST = 10,
  AWHILE = 30_000,
  lent = new Map<string, Promise<THREE.Texture>>();
let rests = 0;
const drops = (keep: number): void => {
  for (const [file, one] of [...lent].slice(0, Math.max(0, lent.size - keep))) {
    lent.delete(file);
    one.then(
      (t) => {
        t.dispose();
      },
      () => undefined,
    );
  }
};
const picture = (file: string): Promise<THREE.Texture> => {
  const one = lent.get(file) ?? image(`${FOLK}/${rows.files}-${file}.webp`, true, 0, false);
  lent.delete(file);
  lent.set(file, one);
  one.catch(() => {
    lent.delete(file);
  });
  return one;
};
const brush = (): ReturnType<typeof painter> => {
  const chip = onChip();
  if (!chip) throw new Error("he is painted before there is a renderer");
  return painter(chip);
};
let hand: ReturnType<typeof painter> | null = null,
  painted = "";
/** How the knitted hat, the bonnet and the other hats of the 1890s sit, as in people/coats.mjs. */
const RIMS: Record<string, Coat["rim"]> = {
  knit: (z) => 0.02 - 0.92 * (0.5 - z / 2),
  bonnet: bonnetRim,
  helmet: helmetRim,
  brim: () => 0.06,
};
const THICK = new Set(["hockey", "turnout"]);
const mixed = async (r: Recipe): Promise<Look> => {
  hand ??= brush();
  const beard = beardOf(r),
    files: Record<(typeof FILES)[number], string> = {
      face: `${r.face}-face`,
      hair: `${r.hair}-hair`,
      top: `${r.top}-body`,
      trousers: `${r.trousers}-body`,
      iris: `${irisOf(r)}-face`,
      beard: `${beard ?? r.face}-face`,
    },
    donor = tailor(r),
    costume = worn(r),
    hers = r.body === "woman",
    covered = coverOf(r.hair),
    stays = rows.robes.includes(r.top) && !costume?.model,
    own = rowOf(donor),
    row: Row = covered ? { ...own, hat: false, scarf: false } : own;
  const [known, middles, { people }, face, hair, top, trousers, ...pictures] = await Promise.all([
    measured(),
    skulls(),
    rounds(),
    ...([r.face, r.hair, r.top, r.trousers].map(person) as [
      Promise<Person>,
      Promise<Person>,
      Promise<Person>,
      Promise<Person>,
    ]),
    ...FILES.map((k) => picture(files[k])),
    hand.ready,
  ]);
  const started = performance.now(),
    key = keyOf(r),
    parts: Parts = { face, hair, top, trousers },
    more = r.glasses ? [glasses(hers, bridgeOf(face))] : [],
    { skull } = known[r.hair],
    brushes = hand,
    paints = (): void => {
      if (painted === key || last?.key !== key) return;
      painted = key;
      brushes.paint(Object.fromEntries(FILES.map((k, n) => [k, pictures[n]])) as Pictures, inksOf(r, known));
    };
  const summer = drawn(joined(parts, more, covered)),
    fine = Promise.all([fineOf(r.face), fineOf(beneath(r.hair))]).then(([one, other]) => blended(one, other, faced)),
    coats = new Map<string, Promise<THREE.BufferGeometry>>();
  fine.catch(() => undefined);
  paints();
  performance.measure("he is put together", { start: started });
  clearTimeout(rests);
  drops(MOST);
  rests = window.setTimeout(() => {
    drops(0);
  }, AWHILE);
  return {
    person: donor,
    face: r.face,
    whole: false,
    arms: armsIn(r.top),
    narrow: rows.cells.top[1] * 1.5,
    row,
    hers,
    bones: hers ? "hers" : "his",
    tall: 1,
    slim: 1,
    costume,
    map: hand.texture,
    skin: hand.texture,
    summer,
    fine: () => fine,
    skull: skull.at,
    size: skull.size,
    in: (model) => {
      if (stays && model !== "coat-3") return Promise.resolve(summer); // a robe is worn in every century
      const made =
        coats.get(model) ??
        Promise.all([
          shape(`${donor}-${model}`),
          (rows.bare.includes(r.trousers) || (rows.robes.includes(r.trousers) && model === "coat-3")) &&
          shodAs(r.trousers) in people
            ? shape(`${shodAs(r.trousers)}-${model}`)
            : null,
        ]).then(([g, legs]) => {
          const old = model !== "coat-3",
            own = costume?.model === model ? costume : null,
            hat = own?.hat ?? (table.olden.people as Record<string, { hat: string | false } | undefined>)[donor]?.hat,
            was: Skull = { at: middles[donor].skull, size: people[donor].skull.size };
          return drawn(
            wrapped(
              parts,
              {
                shape: cut(g),
                old,
                was,
                now: skull,
                rim: RIMS[!old ? "knit" : hat === "bonnet" || hat === "helmet" ? hat : "brim"],
                gloved: own !== null && (own.wear[3] & WORN.gloves) > 0,
                covered,
                tucks: !old || (own !== null && own.cut !== null && THICK.has(own.cut)),
                [shodAs(r.trousers) === r.trousers ? "legs" : "boots"]: legs && !old ? cut(legs) : undefined,
              },
              more,
              hers,
            ),
          );
        });
      coats.set(model, made);
      return made;
    },
  };
};
let last: { key: string; look: Promise<Look> } | null = null;
/** The same person as large as people of his age are. */
const aged =
  (r: Recipe) =>
  (look: Look): Look => ({
    ...look,
    costume: worn(r),
    tall: ages[r.age].size,
    slim: ages[r.age].slim,
    shape: ages[r.age].shape ?? null,
  });
/** How he looks with these choices. What cannot be put together is drawn as whoever his face comes from: he is never without a body, and never somebody else. */
export const lookOf = (r: Recipe): Promise<Look> => {
  const key = keyOf(r),
    same = pure(r);
  if (same) return library(same).then(aged(r));
  if (last?.key === key) return last.look;
  const old = last?.look,
    look = mixed(r)
      .then(aged(r))
      .catch((e: unknown) => {
        console.warn("he cannot be put together", String(e));
        if (last?.key === key) last = null;
        return library(r.costume === "none" ? r.face : tailor(r)).then(aged(r));
      });
  last = { key, look };
  look
    .then(() => old)
    .then(
      (was) => {
        if (!was || was.map !== hand?.texture) return;
        was.summer.dispose();
        return was.fine?.().then((f) => {
          f.geometry.dispose();
        });
      },
      () => undefined,
    );
  return look;
};
