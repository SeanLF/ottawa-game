/** The lamps under the carvings go slowly through these colours, one after the other; every carving starts at another one. */
const LIGHTS = [
  [0.1, 0.36, 1.0],
  [0.05, 0.72, 0.8],
  [0.42, 0.2, 1.0],
  [1.0, 0.22, 0.52],
  [1.0, 0.5, 0.14],
  [0.16, 0.8, 0.42],
];
/** So many colours a second. */
export const SLOW = "0.045";
export const LAMPS = `vec3 lampI(float t) { ${LIGHTS.map((c, k) => `vec3 l${k} = vec3(${c.map((v) => v.toFixed(2)).join(", ")});`).join(" ")} float k = mod(t, 6.0), f = smoothstep(0.55, 1.0, fract(k)); k = floor(k); return ${LIGHTS.slice(
  1,
)
  .map((_, k) => `k < ${k + 1}.0 ? mix(l${k}, l${k + 1}, f) : `)
  .join("")}mix(l5, l0, f); }`;
