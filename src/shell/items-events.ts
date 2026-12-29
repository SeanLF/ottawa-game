import * as THREE from "three";
import laid from "../events/laid.json" with { type: "json" };
import { load } from "./items-buildings.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

const PIECES: string[] = [
  ...new Set(Object.values(laid).flatMap((plan) => plan.pieces.map(([model]) => String(model)))),
].sort();
const sizeOf = (name: string): { radius: number; height: number } => {
  if (/^(lights|bunting)/.test(name)) return { radius: Number(name.split("_").at(-1)) / 2, height: 7 };
  if (name === "snow_slides") return { radius: 16, height: 6 };
  if (name === "tug_rope") return { radius: 9, height: 2 };
  if (name === "lit_tree") return { radius: 3, height: 9 };
  if (name === "lit_gate") return { radius: 3, height: 4 };
  if (name === "lit_star") return { radius: 2, height: 3.4 };
  if (name === "lit_balls") return { radius: 2.4, height: 2.4 };
  if (name.startsWith("carved_")) return { radius: 2.4, height: 2.6 };
  if (name.startsWith("ribs_")) return { radius: 6, height: 5 };
  if (name.startsWith("stage_")) return { radius: 4, height: 3 };
  if (name.startsWith("tulips_")) return { radius: 3, height: 1 };
  return { radius: 2.4, height: 3 };
};
const rope = (): THREE.Object3D => {
  const curve = new THREE.CatmullRomCurve3([
      ...Array.from({ length: 21 }, (_, k) => {
        const x = -8.8 + (17.6 * k) / 20;
        return new THREE.Vector3(x, 0.9 - 0.35 * Math.max(0, Math.abs(x) - 7) ** 2, 0);
      }),
    ]),
    mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 80, 0.03, 6),
      new THREE.MeshStandardMaterial({ color: 0x8c6b40, roughness: 0.9 }),
    );
  mesh.name = "tug rope";
  return mesh;
};
const makeOf = async (name: string): Promise<THREE.Object3D> => {
  if (name === "tug_rope") return rope();
  if (name === "snow_slides") {
    const mesh = (await load("kit/placed-snow_block-close")).clone(true);
    mesh.scale.set(14, 1, 4);
    return mesh;
  }
  if (name.startsWith("carved_")) return (await load("kit/placed-snow_block-close")).clone(true);
  return (await load(`kit/placed-${name}-close`)).clone(true);
};

export const eventSource: Source = {
  name: "event",
  list: async () =>
    PIECES.map((name): Exhibit => {
      const { radius, height } = sizeOf(name);
      return {
        id: `event:${name}`,
        name: name.replaceAll("_", " "),
        kind: name,
        group: "Seasons and events",
        source: "event",
        radius,
        height,
      };
    }),
  make: async (id) => {
    const name = id.slice("event:".length);
    if (!PIECES.includes(name)) throw new Error(`no event piece ${id}`);
    return makeOf(name);
  },
};
