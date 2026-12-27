import * as THREE from "three";
import { uni } from "../core/core";
import { type Bit, bitAt, ends, type Spill } from "./bits.ts";

const MOST = { glass: 760, letters: 120 },
  UP = new THREE.Vector3(0, 1, 0),
  EAST = new THREE.Vector3(1, 0, 0),
  OFF = 0.012;
/** A splinter with four corners, as long and as broad as 1. */
const splinter = (): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-0.5, 0, -0.12, 0.12, 0, -0.5, 0.5, 0, 0.2, -0.2, 0, 0.42], 3),
  );
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
};
/** Everything that has fallen out of broken things: one draw call for glass and one for letters. It is worked out again only while something still moves. */
export const falling = (scene: THREE.Scene) => {
  const make = (g: THREE.BufferGeometry, look: THREE.Material, most: number, name: string): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(g, look, most);
    Object.assign(mesh, { frustumCulled: false, visible: false, count: 0, receiveShadow: true, renderOrder: 4, name });
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };
  const both = {
    glass: make(
      splinter(),
      new THREE.MeshStandardMaterial({
        color: 0xb4cfca,
        roughness: 0.06,
        metalness: 0.2,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      MOST.glass,
      "splinters",
    ),
    letters: make(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.9, side: THREE.DoubleSide }),
      MOST.letters,
      "letters",
    ),
  };
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    spin = new THREE.Quaternion(),
    tilt = new THREE.Quaternion(),
    size = new THREE.Vector3();
  let all: Spill[] = [],
    stale = false;
  const lay = (mesh: THREE.InstancedMesh, { x, y, z, turn, tip, long, broad }: Bit): void => {
    mesh.setMatrixAt(
      mesh.count,
      place.compose(
        at.set(x, z + OFF, -y),
        spin.setFromAxisAngle(UP, turn).multiply(tilt.setFromAxisAngle(EAST, tip)),
        size.set(long, 1, broad),
      ),
    );
    mesh.count += 1;
  };
  return {
    all: Object.values(both),
    add: (s: Spill): void => {
      all.push(s);
      stale = true;
      const of = all.filter((o) => o.of === s.of);
      for (let sum = of.reduce((n, o) => n + o.many, 0); sum > MOST[s.of]; ) {
        const old = of.shift()!;
        sum -= old.many;
        all.splice(all.indexOf(old), 1);
      }
    },
    /** Drops what is older than so many seconds, if nobody looks at it. */
    clears: (lies: number, seen: (s: Spill) => boolean): void => {
      const had = all.length;
      all = all.filter((s) => uni.uT.value - s.t < lies || seen(s));
      stale ||= all.length !== had;
    },
    step: (): void => {
      const t = uni.uT.value;
      if (!stale && !all.some((s) => t - s.t < ends(s) + 0.1)) return;
      stale = false;
      for (const mesh of Object.values(both)) mesh.count = 0;
      for (const s of all) for (let k = 0; k < s.many; k += 1) lay(both[s.of], bitAt(k, s, Math.min(t - s.t, ends(s))));
      for (const mesh of Object.values(both)) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
};
