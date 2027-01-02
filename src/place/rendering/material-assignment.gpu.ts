import { mx_noise_float } from "three/tsl";
import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { dresser } from "./material-assignment.ts";

const dress = dresser({ noise: mx_noise_float, land: null, night: now.night } as unknown as Parameters<
    typeof dresser
  >[0]),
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
