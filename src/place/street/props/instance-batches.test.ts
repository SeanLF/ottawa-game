import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { queryObjects } from "node:v8";
import * as THREE from "three";
import { hullsOf } from "../../../base/core/hull-slicing.ts";
import { addSlot, type Bed, outlineOf, setSlot, shapeIn, waitingFor, want } from "./instance-batches.ts";
import { LEVELS, type Level } from "./prop-rows.ts";

const MODELS = 40,
  ORDERS = 2000,
  STEPS = 50,
  seedOf = (order: number) => (order * 2654435761 + 1013904223) >>> 0,
  rnd = (seed: { value: number }) => {
    seed.value = (Math.imul(seed.value, 1664525) + 1013904223) >>> 0;
    return seed.value / 4294967296;
  },
  pick = <T>(seed: { value: number }, list: T[]): T => list[Math.floor(rnd(seed) * list.length)],
  geometryOf = (model: number, level: number): THREE.BufferGeometry => {
    const n = 4 + ((model * 7 + level * 3) % 9),
      g = new THREE.BufferGeometry(),
      at = new Float32Array(n * 3),
      index = new Uint32Array(n * 3);
    for (let k = 0; k < n; k += 1) {
      at[k * 3] = model * 100 + level * 10 + k;
      at[k * 3 + 1] = k;
      index[k * 3] = k;
      index[k * 3 + 1] = (k + 1) % n;
    }
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere();
    return g;
  };
interface Slot {
  id: number;
  model: number;
  level: Level | null;
  instance: number;
  shown: string;
}
const check = (bed: Bed, rows: ReadonlyMap<number, Slot>, geoms: THREE.BufferGeometry[][]): void => {
  for (const s of rows.values()) {
    if (s.instance < 0 || !bed.mesh.getVisibleAt(s.instance)) continue;
    assert.ok(s.level, "a visible slot has a level");
    const gid = bed.mesh.getGeometryIdAt(s.instance),
      range = bed.mesh.getGeometryRangeAt(gid),
      expected = geoms[s.model][LEVELS.indexOf(s.level)],
      at = bed.mesh.geometry.getAttribute("position") as THREE.BufferAttribute,
      want = expected.getAttribute("position") as THREE.BufferAttribute,
      index = bed.mesh.geometry.index!,
      wantIndex = expected.index!;
    assert.equal(range.vertexCount, want.count);
    assert.equal(range.indexCount, wantIndex.count);
    for (let k = 0; k < want.count; k += 1) assert.equal(at.getX(range.vertexStart + k), want.getX(k));
    for (let k = 0; k < wantIndex.count; k += 1)
      assert.equal(index.getX(range.indexStart + k), range.vertexStart + wantIndex.getX(k));
  }
};
test("every visible slot keeps the range of its own model and size through arrivals, drops and level changes", () => {
  const geoms = Array.from({ length: MODELS }, (_, model) => LEVELS.map((_, level) => geometryOf(model, level)));
  for (let order = 0; order < ORDERS; order += 1) {
    const seed = { value: seedOf(order) },
      material = new THREE.MeshBasicMaterial(),
      mesh = new THREE.BatchedMesh(60, 32, 96, material),
      bed: Bed = { world: "today", mesh, ids: new Map() },
      shapes = new Map<string, THREE.BufferGeometry | null>(),
      rows = new Map<number, Slot>(),
      matrix = new THREE.Matrix4(),
      show = (s: Slot): void => {
        if (!s.level) {
          if (s.instance >= 0) mesh.setVisibleAt(s.instance, false);
          s.shown = "";
          return;
        }
        const key = `${s.model}-${s.level}`;
        if (!shapes.has(key)) shapes.set(key, null);
        const id = shapeIn(bed, key, shapes.get(key) ?? null);
        if (id === null) {
          if (s.instance >= 0) mesh.setVisibleAt(s.instance, false);
          s.shown = "";
          return;
        }
        s.shown = key;
        if (s.instance < 0) s.instance = addSlot(bed, id, matrix.makeTranslation(s.model, 0, 0));
        else setSlot(bed, s.instance, id);
        mesh.setVisibleAt(s.instance, true);
      };
    for (let step = 0; step < STEPS; step += 1) {
      const op = rnd(seed);
      if (op < 0.18 && rows.size < 60) {
        const id = Math.floor(rnd(seed) * 60);
        if (!rows.has(id)) {
          const s: Slot = {
            id,
            model: Math.floor(rnd(seed) * MODELS),
            level: null,
            instance: -1,
            shown: "",
          };
          rows.set(id, s);
          if (rnd(seed) < 0.7) {
            s.level = pick(seed, [...LEVELS]);
            show(s);
          }
        }
      } else if (op < 0.3 && rows.size > 0) {
        const s = pick(seed, [...rows.values()]);
        if (s.instance >= 0) mesh.deleteInstance(s.instance);
        rows.delete(s.id);
      } else if (op < 0.58) {
        const pending = [...shapes].filter(([, g]) => g === null).map(([key]) => key);
        if (pending.length > 0) {
          const key = pick(seed, pending),
            [model, level] = key.split("-"),
            found = geoms[Number(model)][LEVELS.indexOf(level as Level)];
          shapes.set(key, found);
          for (const s of rows.values()) if (`${s.model}-${s.level}` === key) show(s);
        } else {
          const model = Math.floor(rnd(seed) * MODELS),
            level = Math.floor(rnd(seed) * LEVELS.length),
            key = `${model}-${LEVELS[level]}`;
          if (!shapes.has(key)) {
            shapes.set(key, geoms[model][level]);
            for (const s of rows.values()) if (`${s.model}-${s.level}` === key) show(s);
          }
        }
      } else if (rows.size > 0) {
        const s = pick(seed, [...rows.values()]);
        s.level = rnd(seed) < 0.2 ? null : pick(seed, [...LEVELS]);
        show(s);
      }
      check(bed, rows, geoms);
    }
  }
});

test("a late collision query sees only the requested box after the batch grows", () => {
  const mesh = new THREE.BatchedMesh(2, 48, 72),
    box = new THREE.BoxGeometry(2, 2, 1).translate(0, 1, 0),
    pose = { out: 0, side: 0, up: 0, turn: 0, size: 1 },
    expected = hullsOf([[{ at: box.attributes.position.array, index: box.index!.array }, pose]]);
  assert.ok(expected.length);
  mesh.addGeometry(new THREE.BoxGeometry().translate(9, 1, 0));
  const id = mesh.addGeometry(box);
  mesh.setGeometrySize(70000, 100000);
  assert.deepEqual(hullsOf([[outlineOf(mesh, id), pose]]), expected);
});

const smallBed = (world: Bed["world"]): Bed => ({ world, mesh: new THREE.BatchedMesh(2, 32, 96), ids: new Map() });

test("only distinct beds missing the shape join the waiting list", () => {
  const first = smallBed("today"),
    second = smallBed("both"),
    waiting = waitingFor(first, "box");
  assert.deepEqual(waiting, [first]);
  assert.equal(waitingFor(first, "box", waiting), waiting);
  assert.deepEqual(waitingFor(second, "box", waiting), [first, second]);
  assert.deepEqual(waiting, [first]);
  first.ids.set("box", 0);
  assert.equal(waitingFor(first, "box"), undefined);
});

test("a copied shape leaves no cached source and a later bed gets the same geometry", async () => {
  const key = "box-close",
    pending = new Map<string, readonly Bed[]>(),
    source = geometryOf(1, 0),
    first = smallBed("today"),
    second = smallBed("solarpunk");
  class SourceBuffer extends ArrayBuffer {}
  let loads = 0;
  const request = (bed: Bed) =>
    want(pending, bed, key, async () => {
      loads += 1;
      const position = new Float32Array(new SourceBuffer(source.attributes.position.array.byteLength)),
        index = new Uint32Array(new SourceBuffer(source.index!.array.byteLength));
      position.set(source.attributes.position.array);
      index.set(source.index!.array);
      return new THREE.BufferGeometry()
        .setAttribute("position", new THREE.BufferAttribute(position, 3))
        .setIndex(new THREE.BufferAttribute(index, 1));
    });
  const loading = request(first);
  assert.equal(request(first), undefined);
  assert.equal(request(second), undefined);
  await loading;
  await setImmediate();
  assert.equal(queryObjects(SourceBuffer), 0);
  assert.equal(pending.size, 0);
  assert.equal(loads, 1);
  await request(first);
  assert.equal(loads, 1);
  const late = smallBed("both");
  await request(late);
  await setImmediate();
  assert.equal(queryObjects(SourceBuffer), 0);
  assert.equal(loads, 2);
  assert.equal(pending.size, 0);
  for (const bed of [first, second, late]) {
    const id = bed.ids.get(key);
    assert.equal(id, 0);
    const { at, index } = outlineOf(bed.mesh, id);
    assert.deepEqual(Array.from(at).slice(0, source.attributes.position.array.length), [
      ...source.attributes.position.array,
    ]);
    assert.deepEqual(Array.from(index!), [...source.index!.array]);
  }
});

test("a model that cannot be fetched is asked for once, not again in every frame", async () => {
  const pending = new Map<string, readonly Bed[]>(),
    bed = smallBed("today");
  let asked = 0;
  const gone = () => {
    asked += 1;
    return Promise.reject(new Error("404"));
  };
  await assert.rejects(want(pending, bed, "gone-near", gone)!, /404/);
  for (let frame = 0; frame < 60; frame += 1) assert.equal(want(pending, bed, "gone-near", gone), undefined);
  assert.equal(asked, 1);
});
