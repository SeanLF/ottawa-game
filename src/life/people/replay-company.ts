import * as THREE from "three";
import { heard } from "../traffic/replay-page.ts";

interface Kind {
  id: string;
  acts: Record<string, [first: number, count: number, fps: number, speed: number]>;
}
interface Moves {
  people: Record<string, number>;
  tables: Kind["acts"][];
  palms: Record<string, [left: number[], right: number[]]>;
  necks: Record<string, number[]>;
}
interface Seats {
  people: Record<string, { skull: { at: number[]; size: number[] } }>;
}
export const drawn: { people: unknown[]; goods: unknown[]; dogs: unknown[] } = { people: [], goods: [], dogs: [] };
export const season = { coats: false };

const told = async <T>(file: string): Promise<T> => (await (await fetch(`/models/folk/${file}`)).json()) as T;
const sort = (id: string): string => id.replace(/_\d+$/, "");
const joint = (act: ArrayLike<number>, which: number, to: THREE.Matrix4): THREE.Matrix4 =>
  to
    .makeRotationY((act[0] + which) * 0.001)
    .setPosition(0.01 * which, 1 + 0.05 * which + ((act[3] ?? 0) % 1) * 0.02, 0.05);

const company = async () => {
  const [grown, young, seats, moves] = await Promise.all([
      told<Kind[]>("index.json"),
      told<Kind[]>("young.json"),
      told<Seats>("seats.json"),
      told<Moves>("strides-4.json"),
    ]),
    all = [...grown, ...young].map((k) => ({
      ...k,
      body: k.id,
      acts: { ...k.acts, ...moves.tables[moves.people[k.id]] },
    })),
    dressed = new Set<number>(),
    asked = new Set<number>();
  let lessons = 0;
  const bodyOf = (kind: number): string => all[kind].body;
  const bone = (_: number, which: number, act: ArrayLike<number>, to: THREE.Matrix4) => joint(act, which, to);
  return {
    all,
    born: all.length,
    grown: grown.length,
    first: async () => {
      for (const which of ["Female", "Male"]) dressed.add(all.findIndex(({ id }) => id.startsWith(which)));
    },
    there: (kind: number): boolean => dressed.has(kind),
    ask: (kind: number): boolean => {
      if (!all[kind] || dressed.has(kind) || asked.has(kind)) return false;
      asked.add(kind);
      queueMicrotask(() => dressed.add(kind));
      return true;
    },
    begin: () => {},
    put: (kind: number, ...how: unknown[]) => {
      const [x, y, z, face, size, act, seed, ...rest] = how;
      drawn.people.push([all[kind].id, x, y, z, face, size, [...(act as number[])], seed, ...rest]);
      return undefined;
    },
    set: (...how: unknown[]) => {
      const [kind, x, y, at, act, ...rest] = how as [number, number, number, THREE.Matrix4, number[]];
      drawn.people.push(["set", all[kind].id, x, y, [...at.elements], [...act], ...rest]);
    },
    coated: (kind: number): boolean => season.coats && kind % 3 !== 0,
    neck: (kind: number) => moves.necks[bodyOf(kind)],
    skull: (kind: number) => seats.people[bodyOf(kind)]?.skull,
    bone,
    palm: (kind: number, right: boolean, act: ArrayLike<number>, to: THREE.Vector3) => {
      const [which, x, y, z] = moves.palms[bodyOf(kind)][right ? 1 : 0];
      return to.set(x, y, z).applyMatrix4(joint(act, which, new THREE.Matrix4()));
    },
    hire: async (body: string, suit: string, _coat?: unknown, as = suit): Promise<string> => {
      const id = `${body}-${as}`,
        base = all.find((k) => k.id === body);
      if (!base) throw new Error(`nobody called ${body}`);
      if (!all.some((k) => k.id === id)) dressed.add(all.push({ ...base, id, body, acts: { ...base.acts } }) - 1);
      return id;
    },
    beast: async (id: string): Promise<number> => {
      const known = all.findIndex((k) => k.id === id);
      if (known >= 0) return known;
      const { acts } = await told<Kind>(`${id}.json`),
        k = all.push({ id, body: id, acts }) - 1;
      dressed.add(k);
      return k;
    },
    learn: async (name: string): Promise<void> => {
      const sorts = await told<Record<string, Kind["acts"]>>(`${name}.json`);
      lessons += 1;
      for (const kind of all) {
        const more = sorts[sort(kind.body)];
        for (const [act, [first, ...rest]] of Object.entries(more ?? {}))
          kind.acts[act] = [10000 * lessons + first, ...rest];
      }
    },
    lend: async (count: number) => ({
      sort: (kind: number) => sort(bodyOf(kind)),
      take: (kind: number) => (kind < count ? kind : null),
      give: (kind: number, row: number) => {
        heard.push(["gives back", all[kind].id, row]);
      },
      now: (kind: number, act: ArrayLike<number>, t: number) => [all[kind].id, act[0], act[3], t],
      write: (kind: number, row: number, cells: unknown) => {
        heard.push(["writes", all[kind].id, row, cells]);
      },
    }),
  };
};

const dogs = async () => {
  const breeds = await told<{ id: string }[]>("dogs-2.json");
  return {
    breeds,
    begin: () => {},
    put: (breed: number, at: THREE.Matrix4, move: object, coat: THREE.Color) => {
      drawn.dogs.push([breeds[breed].id, [...at.elements], move, coat.getHex()]);
    },
  };
};

const props = async () => {
  const packs = await told<{ bone: number; people: Record<string, unknown> }>("packs-1.json"),
    who = Object.keys(packs.people);
  return {
    bone: packs.bone,
    rowOf: (id: string, coat: boolean): number => {
      const k = who.indexOf(id);
      return k < 0 ? -1 : k * 2 + (coat ? 1 : 0);
    },
    begin: () => {},
    put: (kind: string, at: THREE.Matrix4, coat: THREE.Color, ...rest: unknown[]) => {
      drawn.goods.push([kind, [...at.elements], coat.getHex(), ...rest]);
    },
  };
};

export const standIns = { company, dogs, props };
