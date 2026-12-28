import type * as THREE from "three";
import type { ItemRow, Place } from "./items-layout.ts";
import type { Source } from "./items-source.ts";
import { field, spacing } from "./items.json";

interface Drawn {
  object: THREE.Object3D;
  place: Place;
}

const NEAR = spacing.aisle * 5;

interface Setup {
  scene: THREE.Scene;
  rows: ItemRow[];
  byName: ReadonlyMap<string, Source>;
  notes: string[];
  plaques: ReadonlyMap<string, THREE.Mesh>;
  update: () => void;
}

export const gallery = ({ scene, rows, byName, notes, plaques, update }: Setup) => {
  const nodes = new Map<string, Drawn>(),
    loading = new Set<string>(),
    broken = new Set<string>();
  let chosen = rows[0]?.name ?? "";
  const note = (place: Place) => {
    const text = `${place.source}: ${place.name} could not be drawn`;
    if (!notes.includes(text)) {
      notes.push(text);
      update();
    }
  };
  const fail = (row: ItemRow | undefined, place: Place) => {
    broken.add(place.id);
    if (row) {
      const at = row.places.indexOf(place);
      if (at >= 0) row.places.splice(at, 1);
    }
    plaques.get(place.id)?.removeFromParent();
    note(place);
  };
  const request = (row: ItemRow, place: Place, source: Source) => {
    loading.add(place.id);
    void Promise.resolve()
      .then(() => source.make(place.id))
      .then(
        (object) => {
          loading.delete(place.id);
          object.position.set(place.x, field.height, -place.y);
          scene.add(object);
          nodes.set(place.id, { object, place });
        },
        () => {
          loading.delete(place.id);
          fail(row, place);
        },
      );
  };
  const keep = ({ object }: Drawn, show: boolean) => {
    object.visible = show;
    if (show && !object.parent) scene.add(object);
    if (!show && object.parent) object.removeFromParent();
  };
  const visit = (row: ItemRow, place: Place, eyeX: number, eyeY: number) => {
    const source = byName.get(place.source);
    if (!source) return fail(row, place);
    const loaded = nodes.get(place.id),
      show = row.name === chosen || Math.hypot(place.x - eyeX, place.y - eyeY) < NEAR;
    if (!loaded && show && !loading.has(place.id) && !broken.has(place.id)) request(row, place, source);
    else if (loaded) keep(loaded, show);
  };
  const scan = () => {
    for (const row of rows)
      for (const place of [...row.places])
        visit(row, place, scene.userData.eye?.[0] ?? 0, scene.userData.eye?.[1] ?? 0);
  };
  return {
    scan,
    choose: (place: Place) => {
      const row = rows.find((one) => one.places.includes(place));
      if (row) chosen = row.name;
    },
    eye: (x: number, y: number) => {
      scene.userData.eye = [x, y];
    },
  };
};
