import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { attribute, float } from "three/tsl";
import { openIce } from "../../../base/contracts/surfaces.ts";
import { json } from "../../../base/core/fetch.ts";
import { keepOut } from "../../../base/core/nearby-outlines.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { company } from "../../../life/people/instanced-people.ts";
import { garage, packed, type Vehicle } from "../../../life/traffic/vehicle-renderer.ts";
import { raise } from "../../ground/bridges/raised-surfaces.ts";
import { drawnShape } from "../building-models/instance-shapes.ts";
import { vapour } from "../landmarks/chimney-steam.ts";
import {
  barrelsAt,
  cartsAt,
  cranesAt,
  decks,
  HOURS,
  hands,
  heapsOfCoal,
  moored,
  type Stands,
  solids,
  stacksOfWood,
} from "./harbour.ts";
import { teams } from "./horse-teams.ts";
import { footed } from "./horse-vehicle-rules.ts";
import { FUNNEL, type Made, shape } from "./old-boats.ts";

const SEEN = 1500,
  CAST = 330,
  NEAR = 260,
  HIGH = 160,
  STEP = 1.4,
  REST = 3,
  UP = new THREE.Vector3(0, 1, 0),
  MIDDLE = [cranesAt[0].x, cranesAt[0].y];
const wood = new Surface(
  "harbour",
  () => ({
    look: "piece",
    pixel: attribute<"vec3">("color", "vec3"),
    rough: float(0.88),
  }),
  THREE.DoubleSide,
);
const placed = ({ x, y, z, face }: Stands, [long, wide, high]: readonly number[] = [1, 1, 1]): THREE.Matrix4 =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, z, -y),
    new THREE.Quaternion().setFromAxisAngle(UP, face),
    new THREE.Vector3(long, high, wide),
  );
const many = (name: Made, list: readonly THREE.Matrix4[]): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(shape(name), wood, list.length);
  list.forEach((q, k) => m.setMatrixAt(k, q));
  m.computeBoundingSphere();
  return Object.assign(m, { name: `harbour ${name}`, receiveShadow: true });
};
const pacing = (long: number, now: number, from: number): { off: number; back: boolean; walks: boolean } => {
  const each = long / STEP + REST,
    t = (now + from * each * 2) % (each * 2),
    back = t >= each,
    part = Math.min(long, (t % each) * STEP);
  return { off: back ? long - part : part, back, walks: part < long };
};
const crew = async (scene: THREE.Scene) => {
  const list = await json<Vehicle[]>("/models/rides/drawn-1.json"),
    all = [...new Set(cartsAt.map((c) => c.model))]
      .flatMap((id) => [id, `${id}-snow`])
      .map((id) => {
        const v = list.find((c) => c.id === id);
        if (!v?.drawn) throw new Error(`no ${id}`);
        return { ...v, drawn: v.drawn };
      });
  const [{ cars, shapeAt }, drives, town] = await Promise.all([
      garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), all, cartsAt.length, false),
      teams(scene),
      company(scene),
    ]),
    men = town.list.flatMap(({ id }, k) => (id.startsWith("Male") ? [k] : []));
  const carts = cartsAt.map((c, k) => {
      const kind = all.findIndex((v) => v.id === c.model);
      return {
        ...c,
        kind,
        place: placed({ ...c, z: c.z + 0.02, face: c.face + Math.PI / 2 }),
        team: drives.harness(all[kind].drawn, () => (k * 0.37 + 0.21) % 1),
      };
    }),
    colour = new THREE.Color("#ffffff"),
    tone = new THREE.Vector4(packed(colour), 0, 0, 0);
  let on = false;
  return (now: number, dt: number, here: boolean): void => {
    if (here !== on) {
      on = here;
      cars.visible = here;
      carts.forEach((_, k) => {
        cars.setVisibleAt(k, here);
      });
    }
    if (!here) return;
    town.begin();
    carts.forEach(({ x, y, z, face, kind: dry, place, team }, k) => {
      const kind = footed(dry, uni.uSeason.value.x);
      cars.setGeometryIdAt(k, shapeAt[kind * 2]).setMatrixAt(k, place);
      cars.setColorAt(k, tone);
      if (Math.hypot(x - me.x, y - me.y) < NEAR)
        drives.show(team, all[kind].drawn, place, 0, face, Math.cos(face), Math.sin(face), z, dt);
    });
    hands.forEach(({ x, y, z, face, act, long }, k) => {
      const kind = men[(k * 5 + 2) % men.length],
        go = act === "walk" ? pacing(long, now / 1000, (k * 0.37) % 1) : null,
        way = go?.back ? face + Math.PI : face,
        off = go?.off ?? 0,
        does = go && !go.walks ? "stand" : act,
        [first, count, fps] = town.list[kind].acts[does] ?? town.list[kind].acts.stand;
      town.put(
        kind,
        x + Math.cos(face) * off,
        y + Math.sin(face) * off,
        z,
        way,
        0.97 + 0.012 * (k % 5),
        [first, count, fps, (k * 31) % count],
        k * 211 + 17,
      );
    });
  };
};
export const harbour = (scene: THREE.Scene): ((now: number) => void) => {
  const crown = keepOut(
    solids.map((ring) => [...ring]),
    past,
  );
  raise(decks, [], { alone: true, stands: past });
  let group: THREE.Group | null = null,
    smoke: THREE.Mesh | null = null,
    team: Awaited<ReturnType<typeof crew>> | null = null,
    asked = false,
    last = 0;
  const build = (): THREE.Group => {
    const g = new THREE.Group(),
      of = (kind: string): THREE.Matrix4[] => moored.filter((b) => b.kind === kind).map((b) => placed(b));
    g.add(
      many("barge", of("barge")),
      many("steamer", of("steamer")),
      many(
        "crane",
        cranesAt.map((c) => placed(c)),
      ),
      many(
        "cordwood",
        stacksOfWood.map((w) => placed(w)),
      ),
      many(
        "barrels",
        barrelsAt.map((b) => placed(b)),
      ),
      many(
        "coal",
        heapsOfCoal.map((h) => placed(h, h.size)),
      ),
    );
    smoke = vapour(
      moored
        .filter((b) => b.kind === "steamer")
        .map(({ x, y, z, face }) => [
          x + Math.cos(face) * FUNNEL[0],
          y + Math.sin(face) * FUNNEL[0],
          z + FUNNEL[2],
          0.4,
          0.55,
        ]),
    );
    void crown(drawnShape(g));
    scene.add(g, smoke);
    return Object.assign(g, { name: "harbour" });
  };
  return (now) => {
    const far = Math.hypot(MIDDLE[0] - me.x, MIDDLE[1] - me.y),
      here = past(MIDDLE[0], MIDDLE[1]) && far < SEEN,
      { hour } = world.get(),
      works = here && far < NEAR + 60 && me.lift < HIGH && hour >= HOURS[0] && hour < HOURS[1],
      dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (here && !group) group = build();
    if (group) {
      group.visible = here;
      for (const m of group.children) m.castShadow = far < CAST;
    }
    if (smoke) smoke.visible = here && !openIce(uni.uSeason.value.x);
    if (works && !asked) {
      asked = true;
      crew(scene).then(
        (made) => {
          team = made;
        },
        (e) => {
          console.warn("no harbour crew", String(e));
        },
      );
    }
    team?.(now, dt, works);
  };
};
