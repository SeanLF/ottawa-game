import * as THREE from "three";
import { floats, patch } from "./core";
import { block, face, heap, raise, sheet } from "./masonry";

interface Data { pool?: string; poolIndex?: string; banks?: string; gates?: number[][] }
const material = patch(new THREE.MeshStandardMaterial({ roughness: 0.07, color: 0xffffff }), "water", "attribute float rest; varying vec2 vAt; varying float vDream;", "vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt) + rest * 0.0;", "varying vec2 vAt; varying float vDream;", {
  color_fragment: "vec2 wv = vAt * 0.55 + uT * vec2(0.12, 0.09); float ripple = noise2(wv) + 0.5 * noise2(wv * 2.7 - uT * 0.1); diffuseColor.rgb = mix(mix(vec3(0.045, 0.075, 0.062), vec3(0.075, 0.115, 0.092), ripple), mix(vec3(0.03, 0.085, 0.085), vec3(0.05, 0.13, 0.12), ripple), vDream); float ice = smoothstep(0.35, 0.75, uSeason.x); ploughed = 1.0 - ice * smoothstep(0.52, 0.68, fbm(vAt * 0.09)) * 0.9; if (ice > 0.0) { float line1 = 0.0; for (int k = 0; k < 3; k += 1) { float a1 = float(k) * 1.1 + 0.4 + 0.5 * noise2(vAt * 0.02 + float(k)); vec2 q = vAt * mat2(cos(a1), -sin(a1), sin(a1), cos(a1)); line1 = max(line1, (1.0 - smoothstep(0.0, 0.05 + fwidth(q.y * 1.7), abs(fract(q.y * 1.7 + 0.25 * noise2(q * vec2(0.3, 0.1))) - 0.5))) * step(0.62, noise2(q * vec2(0.13, 1.7) + float(k) * 9.0))); } diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.36, 0.45, 0.50), vec3(0.56, 0.63, 0.68), fbm(vAt * 0.35)) + 0.16 * line1, ice); }",
  roughnessmap_fragment: "roughnessFactor = mix(0.07, 0.24, smoothstep(0.35, 0.75, uSeason.x));",
  normal_fragment_maps: "float e = 0.35, far = (1.0 - 0.97 * smoothstep(0.35, 0.75, uSeason.x)) / (1.0 + distance(vAt, uMe.xy) * 0.02); normal = normalize(normal + (viewMatrix * vec4((noise2(wv * 1.6 + vec2(e, 0.0)) - noise2(wv * 1.6)) * 0.35 * far, 0.0, (noise2(wv * 1.6 + vec2(0.0, e)) - noise2(wv * 1.6)) * 0.35 * far, 0.0)).xyz);",
});
export const water = (group: THREE.Group, d: Data) => {
  if (d.pool && d.poolIndex) group.add(sheet(floats(d.pool), new Uint32Array(floats(d.poolIndex)), 3, "rest", material));
  const walls = heap(), rows = d.banks ? floats(d.banks) : new Float32Array();
  for (let k = 0; k < rows.length; k += 10) {
    const [ax, ay, bx, by, ta, tb, la, lb, s, stone] = rows.subarray(k, k + 10), l = Math.hypot(bx - ax, by - ay);
    face(walls, [[ax, ay, la - 1.2], [bx, by, lb - 1.2], [bx, by, tb], [ax, ay, ta]], [[s, la - 1.2], [s + l, lb - 1.2], [s + l, tb], [s, ta]], stone ? 0 : 4, (la + lb) / 2);
    const wide = stone ? 1.5 : 1.1, ox = (by - ay) / l * (wide / 2 - 0.12), oy = -(bx - ax) / l * (wide / 2 - 0.12), deep = 1.3;
    block(walls, [ax + ox, ay + oy, ta - deep + (stone ? 0.08 : -0.05)], [bx + ox, by + oy, tb - deep + (stone ? 0.08 : -0.05)], wide, deep, stone ? 0 : 4, -99);
  }
  for (const [ax, ay, bx, by, ux, uy, high, low, ga = high + 1, gb = high + 1] of d.gates ?? []) {
    const mx = (ax + bx) / 2, my = (ay + by) / 2, half = Math.hypot(bx - ax, by - ay) / 2, tip: [number, number] = [mx + ux * half * 0.34, my + uy * half * 0.34], base = low - 0.8, tall = high - low + 1.7;
    for (const [x, y, g] of [[ax, ay, ga], [bx, by, gb]]) {
      const px = (x - mx) / half * 0.55, py = (y - my) / half * 0.55;
      block(walls, [x + px - ux * 1.1, y + py - uy * 1.1, low - 1.5], [x + px + ux * 1.1, y + py + uy * 1.1, low - 1.5], 1.5, Math.max(g, high + 0.6) - low + 1.66, 0, low);
      block(walls, [x, y, base], [tip[0], tip[1], base], 0.42, tall, 2, low);
      block(walls, [x, y, base + tall], [tip[0], tip[1], base + tall], 0.95, 0.1, 2, -99);
      const ox = x - tip[0], oy = y - tip[1], l = Math.hypot(ox, oy);
      block(walls, [x - ox / l * 2, y - oy / l * 2, base + tall + 0.35], [x + ox / l * 4.6, y + oy / l * 4.6, base + tall + 0.35], 0.36, 0.36, 2, -99);
      block(walls, [x + ox / l * 4.6, y + oy / l * 4.6, base + tall + 0.34], [x + ox / l * 5.1, y + oy / l * 5.1, base + tall + 0.34], 0.38, 0.38, 3, -99);
    }
  }
  if (walls.index.length) group.add(raise(walls));
};
