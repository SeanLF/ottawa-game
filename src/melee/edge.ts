import * as THREE from "three";

/** A line of light on something in his hand, in the colour of the lamps of the street where he stands (see neon/shader.ts), and cold blue where there are none. What of a shape shines has 2 where the share of metal stands. */
export const EDGE = 2;
export const EDGED = `
vec3 edgeHue() {
  vec3 at = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, c = neonAt(vec2(at.x, -at.z), 3.0).rgb;
  c = max(c - 0.7 * min(c.r, min(c.g, c.b)), 0.0);
  float most = max(c.r, max(c.g, c.b));
  return mix(vec3(0.08, 0.72, 1.0), c / max(most, 1e-4), smoothstep(0.004, 0.05, most));
}`;
/** Goes where three.js adds what shines by itself. */
export const SHINES = "#include <emissivemap_fragment>\ntotalEmissiveRadiance += step(1.5, vSteel) * edgeHue() * 2.4;";
type Ends = [THREE.Vector3, THREE.Vector3];
/** Where the light of a shape begins and ends, or null when nothing of it shines. `channel` of its `uv` holds the share of metal. */
export const endsOf = (g: THREE.BufferGeometry, channel: 0 | 1): Ends | null => {
  const at = g.getAttribute("position"),
    uv = g.getAttribute("uv"),
    room = new THREE.Box3(),
    p = new THREE.Vector3();
  for (let k = 0; k < at.count; k += 1)
    if (uv.getComponent(k, channel) > 1.5) room.expandByPoint(p.fromBufferAttribute(at, k));
  if (room.isEmpty()) return null;
  const middle = room.getCenter(new THREE.Vector3()),
    size = room.getSize(p),
    axis = size.y > size.z ? "y" : "z",
    low = middle.clone(),
    high = middle.clone();
  low[axis] = room.min[axis];
  high[axis] = room.max[axis];
  return [low, high];
};
/** Lets a line of light shine on his hands. `follow` says where the thing is now. */
export const gleams = (skin: THREE.MeshStandardMaterial, ends: Ends | null): ((place: THREE.Matrix4) => void) => {
  if (!ends) return () => {};
  const now: Ends = [new THREE.Vector3(), new THREE.Vector3()],
    first = skin.onBeforeCompile,
    key = skin.customProgramCacheKey();
  skin.customProgramCacheKey = () => `${key} gleams`;
  skin.onBeforeCompile = (s, r) => {
    first.call(skin, s, r);
    s.uniforms.uGleam = { value: now };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uGleam[2];${EDGED}`)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  vec3 atG = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, wayG = uGleam[1] - uGleam[0], toG = uGleam[0] + wayG * clamp(dot(atG - uGleam[0], wayG) / dot(wayG, wayG), 0.0, 1.0) - atG; float farG = length(toG);
  totalEmissiveRadiance += diffuseColor.rgb * edgeHue() * 1.8 * exp(-farG / 0.06) * (0.4 + 0.6 * max(dot(inverseTransformDirection(normal, viewMatrix), toG / max(farG, 0.001)), 0.0));
}`,
      );
  };
  return (place) => {
    now.forEach((v, k) => v.copy(ends[k]).applyMatrix4(place));
  };
};
