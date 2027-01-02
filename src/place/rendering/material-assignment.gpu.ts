import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { holder } from "../../base/core/placeholder-texture.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { drawnAlone } from "../../checks/shader-text.ts";
import { dresser } from "./material-assignment.ts";

const dress = dresser({ noise: holder(127, 127, 127, 255), land: null, night: now.night }),
  pane = (how: THREE.MeshStandardMaterialParameters) => {
    const own = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, ...how });
    return dress(own, new THREE.Mesh(new THREE.PlaneGeometry(), own), false);
  };

test("glass that asks to be drawn once is drawn once, and shares nothing with glass drawn twice", () => {
  const once = pane({ forceSinglePass: true }),
    twice = pane({});
  expect(once?.forceSinglePass).toBe(true);
  expect(twice?.forceSinglePass).toBe(false);
  expect(once).not.toBe(twice);
});

test("road lines are flat, so they are built once, and shop glass is seen through twice, so it keeps both", async () => {
  const geometry = new THREE.PlaneGeometry(1.8, 1.8),
    many = geometry.attributes.position.count,
    drawn = (name: string) => {
      const own = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, name });
      return new THREE.Mesh(geometry, dress(own, new THREE.Mesh(geometry, own), false) as THREE.Material);
    };
  geometry.setAttribute("mark", new THREE.BufferAttribute(new Float32Array(many * 4), 4));
  geometry.setAttribute("way", new THREE.BufferAttribute(new Float32Array(many), 1));
  for (const [name, passes] of [
    ["mark", 1],
    ["nordic shop glass", 2],
  ] as const) {
    const { builds } = await drawnAlone([drawn(name)]);
    expect(builds, name).toBe(passes);
  }
  geometry.dispose();
});
