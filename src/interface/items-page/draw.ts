import * as THREE from "three";
import { tall } from "../../base/core/solid-registry.ts";
import { firmSlice } from "../../place/buildings/building-models/time-slice.ts";
import type { GlowLight } from "../../place/street/furniture/lamps.ts";
import { glowsOf } from "../../place/street/furniture/light-emitters.ts";
import data from "./items.json" with { type: "json" };
import type { ItemRow, Place } from "./layout.ts";
import { EMPTY, type Firm, firm, planted, shellOf } from "./solid.ts";
import { reasonOf, type Source } from "./source.ts";

const { field } = data;

interface Drawn {
  object: THREE.Object3D;
  place: Place;
  row: ItemRow;
  lights: readonly GlowLight[];
  turn?: number;
}

interface Setup {
  scene: THREE.Scene;
  rows: ItemRow[];
  byName: ReadonlyMap<string, Source>;
  notes: string[];
  plaques: { show: (id: string) => unknown; drop: (id: string) => void };
  update: () => void;
}

const THIN = 0.12,
  CLEAR = 0.06,
  MOST_DOWNLOADS = 12,
  BUDGET = 4;

export const facing = <T extends THREE.Object3D>(object: T, front?: number): T => {
  object.rotation.y += front ?? 0;
  return object;
};

export const grounded = <T extends THREE.Object3D>(object: T, x: number, z: number, floor = field.height): T => {
  object.updateMatrixWorld(true);
  const own = object.userData.foot as number | undefined,
    { min, max } = new THREE.Box3().setFromObject(object),
    low = own ?? min.y,
    lift = (Number.isFinite(low) ? floor - low : floor) + (max.y - low < THIN ? CLEAR : 0);
  object.position.x += x - (min.x + max.x) / 2;
  object.position.y += lift;
  object.position.z += z - (min.z + max.z) / 2;
  return object;
};

export const rooted = (object: THREE.Object3D, { x, y }: Pick<Place, "x" | "y">): boolean => {
  let own = false;
  object.traverse(({ userData: { stand } }) => {
    if (!stand) return;
    (stand as (x: number, y: number, z: number) => void)(x, y, field.height);
    own = true;
  });
  return own;
};

interface Simpler {
  from: number;
  make: () => Promise<THREE.Object3D>;
}
export const simplified = (exhibit: THREE.LOD, object: THREE.Object3D, from: number): void => {
  object.position.set(0, 0, 0);
  exhibit.addLevel(object, from);
  object.updateMatrixWorld(true);
  object.traverse((one) => {
    one.updateMatrix();
    one.matrixAutoUpdate = false;
  });
  exhibit.updateMatrixWorld(true);
};
export const still = (object: THREE.Object3D): THREE.LOD => {
  const lod = new THREE.LOD();
  lod.position.copy(object.position);
  object.position.set(0, 0, 0);
  lod.addLevel(object);
  lod.updateMatrixWorld(true);
  lod.traverse((one) => {
    one.matrixAutoUpdate = false;
    one.frustumCulled = true;
    if (one instanceof THREE.InstancedMesh) one.computeBoundingSphere();
  });
  return lod;
};

const exhibitSolids = () => {
  const plant = planted();
  const all: { drawn: Drawn; firm: Firm | null; known: boolean }[] = [];
  let work: { run: ReturnType<typeof shellOf>; one: (typeof all)[number] } | undefined;
  let growing = false;
  const nearest = (x: number, y: number): (typeof all)[number] | undefined => {
    let best: (typeof all)[number] | undefined,
      least = data.collision.near;
    for (const one of all) {
      const { place } = one.drawn,
        far = Math.hypot(place.x - x, place.y - y) - place.radius;
      if (far > data.collision.near * 2) one.firm = null;
      if (one.firm || far >= least) continue;
      best = one;
      least = far;
    }
    return best;
  };
  const settled = (one: (typeof all)[number], made: Firm | null): void => {
    one.firm = made ?? EMPTY;
    if (one.known || !made) return;
    one.known = true;
    const { object } = one.drawn,
      now = () => (one.firm ?? EMPTY).solid;
    tall.add(
      {
        top: (x, y, z) => now().top(x, y, z),
        under: (x, y, z) => now().under(x, y, z),
        near: (x, y) => now().near(x, y),
        holds: (x, y, z) => now().holds(x, y, z),
      },
      () => object.visible,
      made.box,
    );
  };
  const grow = (one: (typeof all)[number], shell: THREE.BufferGeometry | null): void => {
    if (!shell) {
      settled(one, null);
      return;
    }
    growing = true;
    void plant(shell)
      .then((tree) => settled(one, firm(tree)))
      .catch((error: unknown) => {
        settled(one, null);
        console.error("Item collision failed", error);
      })
      .finally(() => {
        growing = false;
      });
  };
  const frame = (x: number, y: number): void => {
    const until = performance.now() + data.collision.budget;
    while (!growing && performance.now() < until) {
      if (!work) {
        const one = nearest(x, y);
        if (!one) return;
        work = { one, run: shellOf(one.drawn.object, one.drawn.place) };
      }
      const step = firmSlice(work.run, until);
      if (!step.done) return;
      const { one } = work;
      work = undefined;
      grow(one, step.value);
    }
  };
  return { add: (drawn: Drawn) => all.push({ drawn, firm: null, known: false }), frame };
};

const turned = (exhibit: THREE.LOD, quarter: number): THREE.LOD => {
  exhibit.rotation.y = quarter;
  exhibit.updateMatrix();
  exhibit.updateMatrixWorld(true);
  return exhibit;
};

export const gallery = ({ scene, rows, byName, notes, plaques, update }: Setup) => {
  const collision = exhibitSolids(),
    nodes = new Map<string, Drawn>(),
    loading = new Set<string>(),
    broken = new Set<string>();
  let chosen = rows[0]?.places[0]?.id ?? "",
    eyeX = 0,
    eyeY = 0;
  const note = (place: Place, why?: unknown) => {
    const text = `${place.source}: ${place.name} could not be drawn${why === undefined ? "" : `: ${reasonOf(why)}`}`;
    if (!notes.includes(text)) {
      notes.push(text);
      update();
    }
  };
  const fail = (row: ItemRow, place: Place, why?: unknown) => {
    broken.add(place.id);
    const at = row.places.indexOf(place);
    if (at >= 0) row.places.splice(at, 1);
    plaques.drop(place.id);
    note(place, why);
  };
  const placeOf = (row: ItemRow, place: Place, source: Source) => {
    loading.add(place.id);
    void Promise.resolve()
      .then(() => source.make(place.id))
      .then(
        (object) => {
          loading.delete(place.id);
          facing(object, source.front);
          const quarter = place.turn * (Math.PI / 2);
          if (rooted(object, place)) scene.add(object);
          else {
            const exhibit = turned(still(grounded(object, place.x, -place.y)), quarter);
            scene.add(exhibit);
            for (const simple of (object.userData.simpler ?? []) as Simpler[])
              void simple
                .make()
                .then((one) => simplified(exhibit, facing(one, source.front), simple.from + place.radius))
                .catch((error: unknown) => note(place, error));
          }
          plaques.show(place.id);
          plaques.show(`sign:${row.name}`);
          const lights = place.light
            ? [place.light]
            : glowsOf(object, place.kind, new THREE.Vector3(place.x, field.height, -place.y));
          const drawn = { object, place, row, lights, turn: place.light && quarter + (source.front ?? 0) };
          nodes.set(place.id, drawn);
          if (place.source !== "shrub") collision.add(drawn);
        },
        (error: unknown) => {
          loading.delete(place.id);
          fail(row, place, error);
        },
      );
  };
  const queue = (): { row: ItemRow; place: Place }[] => {
    const out: { row: ItemRow; place: Place }[] = [];
    for (const row of rows)
      for (const place of row.places)
        if (!nodes.has(place.id) && !loading.has(place.id) && !broken.has(place.id)) out.push({ row, place });
    out.sort((a, b) => {
      const ac = a.place.id === chosen ? -1 : 0,
        bc = b.place.id === chosen ? -1 : 0;
      if (ac !== bc) return ac - bc;
      return Math.hypot(a.place.x - eyeX, a.place.y - eyeY) - Math.hypot(b.place.x - eyeX, b.place.y - eyeY);
    });
    return out;
  };
  const budget = () => {
    const began = performance.now();
    for (const { row, place } of queue()) {
      if (loading.size >= MOST_DOWNLOADS || performance.now() - began >= BUDGET) break;
      const source = byName.get(place.source);
      if (!source) fail(row, place, new Error("no source"));
      else placeOf(row, place, source);
    }
  };
  return {
    solidFrame: () => collision.frame(eyeX, eyeY),
    scan: budget,
    choose: (place: Place) => {
      chosen = place.id;
      budget();
    },
    eye: (x: number, y: number) => {
      eyeX = x;
      eyeY = y;
    },
    loaded: () => nodes.size,
    lit: () =>
      [...nodes.values()].flatMap(({ place: { x, y }, lights, turn }) =>
        lights.length ? [{ x, y, lights, turn }] : [],
      ),
  };
};
