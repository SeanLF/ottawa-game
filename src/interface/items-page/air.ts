import * as THREE from "three";
import type { Load } from "../../life/aircraft/baggage-cart-model.ts";
import type { Fly } from "../../play/flying/flight-physics.ts";
import type { Exhibit } from "./layout.ts";
import { sized } from "./sized.ts";
import { centred, type Source } from "./source.ts";

const MOMENT = 10;
const snowbird = async (many: number): Promise<THREE.Object3D> => {
  const [{ attitude }, { tutor, livery }, { placeOf }] = await Promise.all([
      import("../../life/events/snowbird-smoke.ts"),
      import("../../life/events/trainer-jet-model.ts"),
      import("../../life/events/snowbirds.ts"),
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
      import("../../life/aircraft/airframe-geometry.ts"),
      import("../../life/aircraft/look.ts"),
      import("../../life/aircraft/helicopter-kinds.ts"),
      import("../../life/aircraft/paint-colours.ts"),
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
  const [{ drawers }, { flyers }] = await Promise.all([
      import("../../play/flying/index.ts"),
      import("../../play/flying/flight-physics.ts"),
    ]),
    group = new THREE.Group(),
    draw = await drawers[fly](group as unknown as THREE.Scene, flyers[fly]);
  draw(0, { x: 0, y: 0, z: 0, face: 0, lean: 0, ahead: 0, rise: 0, under: () => 0 } as never);
  return centred(group);
};
const parachute = async (): Promise<THREE.Object3D> => {
  const [{ canopy }, { dropped }] = await Promise.all([
      import("../../play/flying/parachute-canopy.ts"),
      import("../../play/flying/parachute-rules.ts"),
    ]),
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
  const [{ cart }, { apronSkin }] = await Promise.all([
    import("../../life/aircraft/baggage-cart-model.ts"),
    import("../../life/aircraft/apron-vehicle-models.ts"),
  ]);
  return centred(new THREE.Mesh(cart(load), apronSkin()));
};

interface Entry {
  key: string;
  name: string;
  make: () => Promise<THREE.Object3D>;
}
const entry = (key: string, name: string, make: () => Promise<THREE.Object3D>): Entry => ({ key, name, make });
const HULLS = [
  "airliner",
  "turboprop",
  "small aeroplane",
  "fighter jet",
  "police helicopter",
  "helicopter",
  "air ambulance",
];
const ENTRIES: Entry[] = [
  entry("snowbird", "Snowbirds jet", () => snowbird(1)),
  entry("snowbirds", "Snowbirds formation", () => snowbird(9)),
  ...HULLS.map((name, k) => entry(`hull-${k}`, name, () => hull(k))),
  entry("balloon", "hot air balloon", () => flown("balloon")),
  entry("drone", "ride-on drone", () => flown("drone")),
  entry("broom", "flying broom", () => flown("broom")),
  entry("parachute", "parachute", parachute),
  entry("cart-open", "open baggage cart", () => cartOf("open")),
  entry("cart-curtain", "curtain baggage cart", () => cartOf("curtain")),
];

export const airSource: Source = {
  name: "air",
  list: async () =>
    ENTRIES.map(
      ({ key, name }): Exhibit =>
        sized({
          id: `air:${key}`,
          name,
          kind: key,
          group: "Aircraft",
          source: "air",
        }),
    ),
  make: async (id) => {
    const found = ENTRIES.find((one) => `air:${one.key}` === id);
    if (!found) throw new Error(`no aircraft ${id}`);
    return found.make();
  },
};
