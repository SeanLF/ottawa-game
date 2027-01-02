import { renderOutput, uniform, vec3, vec4 } from "three/tsl";
import * as THREE from "three/webgpu";
import { ease } from "../../base/core/accessibility-settings.ts";
import { shift } from "./colour-filters.ts";

const rows = [0, 1, 2].map(() => uniform(new THREE.Vector3()));
const wear = (): void => {
  const m = shift(ease.get().colours);
  rows.forEach(({ value }, r) => {
    value.set(m[r * 3], m[r * 3 + 1], m[r * 3 + 2]);
  });
};
wear();
ease.on(wear);
export const finished = (picture: THREE.Node<"vec4">, tone: THREE.ToneMapping): THREE.Node<"vec4"> => {
  const toned = renderOutput(picture, tone, THREE.LinearSRGBColorSpace) as unknown as THREE.Node<"vec4">,
    [r, g, b] = rows.map((row) => row.dot(toned.rgb)),
    moved = toned.rgb.add(vec3(r, g, b)).max(0);
  return renderOutput(vec4(moved, toned.a), THREE.NoToneMapping, THREE.SRGBColorSpace) as unknown as THREE.Node<"vec4">;
};
