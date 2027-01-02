import * as THREE from "three";
import type { Exhibit } from "./layout.ts";
import { FRONT_EAST, type Source } from "./source.ts";

const FOUND = new Set(["elk", "buck", "deer", "moose", "moose cow"]);
const kindsOf = async () => {
  const { KINDS } = await import("../../life/wildlife/animal-shapes.ts");
  return KINDS.filter((kind) => !FOUND.has(kind));
};
type AnimalKind = Awaited<ReturnType<typeof kindsOf>>[number];

export const animalSource: Source = {
  name: "animal",
  front: FRONT_EAST,
  list: async () =>
    (await kindsOf()).map(
      (kind): Exhibit => ({
        id: `animal:${kind}`,
        name: kind,
        kind,
        group: "Animals",
        source: "animal",
        height: 2,
        radius: 1.5,
      }),
    ),
  make: async (id) => {
    const kind = id.slice("animal:".length) as AnimalKind,
      kinds = await kindsOf();
    if (!kinds.includes(kind)) throw new Error(`no animal ${id}`);
    const [{ fauna }, { poseOf }] = await Promise.all([
        import("../../life/wildlife/animal-renderer.ts"),
        import("../../life/wildlife/animal-poses.ts"),
      ]),
      group = new THREE.Group(),
      draws = await fauna(group),
      pose = poseOf(kind, "stand");
    draws.one({
      kind,
      x: 0,
      y: 0,
      z: 0,
      face: 0,
      size: 1,
      tint: 1,
      phase: 0,
      stride: 0,
      flap: 0,
      beat: 0,
      roll: 0,
      aloft: false,
      turns: pose.turns,
      yaw: 0,
      pitch: pose.pitch,
      sit: 0,
      open: 0,
      tail: pose.tail,
    });
    return group;
  },
};
