import * as THREE from "three";
import type { Fly } from "../fly/flight.ts";
import type { Load } from "../planes/cart.ts";
import type { Exhibit } from "./items-layout.ts";
import { centred, type Source } from "./items-source.ts";

const MOMENT = 10;
const snowbird = async (many: number): Promise<THREE.Object3D> => {
  const [{ attitude }, { tutor, livery }, { placeOf }] = await Promise.all([
      import("../events/flock.ts"),
      import("../events/tutor.ts"),
      import("../events/snowbirds.ts"),
    ]),
    planes = new THREE.InstancedMesh(tutor(), livery(), many),
    lead = placeOf(0, MOMENT),
    into = new THREE.Matrix4();
  for (let k = 0; k < many; k += 1) {
    const { at, ahead, up } = placeOf(k, MOMENT);
    at.sub(lead.at);
    planes.setMatrixAt(k, attitude(ahead, up, into).setPosition(at.x, at.z, -at.y));
  }
  return centred(planes);
};
const hull = async (kind: number): Promise<THREE.Object3D> => {
  const [{ kinds, shared }, { paint, clear }, { NAMES }, { colourOf }] = await Promise.all([
      import("../planes/shapes.ts"),
      import("../planes/look.ts"),
      import("../planes/hull.ts"),
      import("../planes/coats.ts"),
    ]),
    made = (await kinds())[kind],
    shape = shared(made.body),
    tone = colourOf(0.3, false),
    body = new THREE.InstancedMesh(shape, paint(made, NAMES[kind]), 1),
    group = new THREE.Group();
  shape.setAttribute("coat", new THREE.InstancedBufferAttribute(new Float32Array([tone.r, tone.g, tone.b, 3]), 4));
  body.setMatrixAt(0, new THREE.Matrix4());
  group.add(body);
  if (made.glass) group.add(new THREE.Mesh(made.glass, clear()));
  return centred(group);
};
const flown = async (fly: Fly): Promise<THREE.Object3D> => {
  const [{ drawers }, { flyers }] = await Promise.all([import("../fly/index.ts"), import("../fly/flight.ts")]),
    group = new THREE.Group(),
    draw = await drawers[fly](group as unknown as THREE.Scene, flyers[fly]);
  draw(0, { x: 0, y: 0, z: 0, face: 0, lean: 0, ahead: 0, rise: 0, under: () => 0 } as never);
  return centred(group);
};
const parachute = async (): Promise<THREE.Object3D> => {
  const [{ canopy }, { dropped }] = await Promise.all([import("../fly/canopy.ts"), import("../fly/chute.ts")]),
    group = new THREE.Group();
  canopy(group as unknown as THREE.Scene)(0, {
    x: 0,
    y: 0,
    z: 0,
    face: 0,
    lean: 0,
    under: () => 0,
    drop: { ...dropped(0, 0, 0, 0), act: "glides" },
  });
  return centred(group);
};
const cartOf = async (load: Load): Promise<THREE.Object3D> => {
  const [{ cart }, { apronSkin }] = await Promise.all([import("../planes/cart.ts"), import("../planes/apron-view.ts")]);
  return centred(new THREE.Mesh(cart(load), apronSkin()));
};

interface Entry {
  key: string;
  name: string;
  radius: number;
  height: number;
  make: () => Promise<THREE.Object3D>;
}
const entry = (
  key: string,
  name: string,
  radius: number,
  height: number,
  make: () => Promise<THREE.Object3D>,
): Entry => ({ key, name, radius, height, make });
const HULLS: [name: string, radius: number, height: number][] = [
  ["airliner", 22, 14],
  ["turboprop", 16, 9],
  ["small aeroplane", 7, 3.5],
  ["fighter jet", 11, 6],
];
const ENTRIES: Entry[] = [
  entry("snowbird", "Snowbirds jet", 6, 4.5, () => snowbird(1)),
  entry("snowbirds", "Snowbirds formation", 45, 20, () => snowbird(9)),
  ...HULLS.map(([name, radius, height], k) => entry(`hull-${k}`, name, radius, height, () => hull(k))),
  ...["police helicopter", "helicopter", "air ambulance"].map((name, k) =>
    entry(`hull-${4 + k}`, name, 9, 5, () => hull(4 + k)),
  ),
  entry("balloon", "hot air balloon", 9, 22, () => flown("balloon")),
  entry("drone", "ride-on drone", 1.6, 2.4, () => flown("drone")),
  entry("broom", "flying broom", 1.4, 2, () => flown("broom")),
  entry("parachute", "parachute", 5, 7, parachute),
  entry("cart-open", "open baggage cart", 1.8, 2, () => cartOf("open")),
  entry("cart-curtain", "curtain baggage cart", 1.8, 2, () => cartOf("curtain")),
];

export const airSource: Source = {
  name: "air",
  list: async () =>
    ENTRIES.map(
      ({ key, name, radius, height }): Exhibit => ({
        id: `air:${key}`,
        name,
        kind: key,
        group: "Aircraft",
        source: "air",
        radius,
        height,
      }),
    ),
  make: async (id) => {
    const found = ENTRIES.find((one) => `air:${one.key}` === id);
    if (!found) throw new Error(`no aircraft ${id}`);
    return found.make();
  },
};
