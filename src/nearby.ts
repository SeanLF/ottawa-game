export const EVERYWHERE = 100000;
export const uNear = { value: { x: 0, y: 0, z: EVERYWHERE, w: 40 } };
export const nearby = `
uniform vec4 uNear;
float nearBy(vec2 at, float late) { float w = clamp((uNear.z - distance(at, uNear.xy)) / uNear.w - late, 0.0, 1.0); return w * w * (3.0 - 2.0 * w); }
float nearBy(vec2 at) { return nearBy(at, 0.0); }
float risen(vec2 at, float born, float late, float slow) {
  if (uNear.z < ${EVERYWHERE.toFixed(1)}) return nearBy(at, late);
  float t = clamp((uT - born - distance(at, uMe.xy) * 0.0025 - late * 0.5) / slow, 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0);
}`;
