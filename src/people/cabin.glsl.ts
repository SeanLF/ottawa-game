export const DULL = `vec3 dullAt(vec3 way) { float lit = clamp(uNight * 1.6, 0.12, 1.0);
return 0.62 * (vec3(0.72, 0.80, 0.90) * (1.0 - uNight) * (0.62 + 0.18 * way.y + 0.62 * abs(way.x) + 0.34 * max(way.z, 0.0)) + vec3(0.80, 0.76, 0.66) * lit * (0.74 + 0.34 * way.y + 0.14 * way.z)); }`;
