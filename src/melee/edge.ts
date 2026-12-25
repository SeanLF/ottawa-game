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
export const SHINES = "#include <emissivemap_fragment>\ntotalEmissiveRadiance += step(1.5, vSteel) * edgeHue() * 1.5;";
