import rules from "./slope.json" with { type: "json" };

const smooth = (from: number, to: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  },
  up = (degrees: number) => Math.cos((degrees * Math.PI) / 180),
  at = (degrees: number) => up(degrees).toFixed(4),
  real = (v: number) => v.toFixed(3);
export const lookOf = (degrees: number, drop: number): { slant: number; rock: number; snow: number } => {
  const n = up(degrees),
    {
      starts,
      bank,
      rock: [from, to],
      tall,
      snow: { full, none },
    } = rules;
  return {
    slant: 1 - smooth(up(bank), up(starts), n),
    rock: (1 - smooth(up(to), up(from), n)) * smooth(tall[0], tall[1], drop),
    snow: smooth(up(none), up(full), n),
  };
};
const spread = (
  from: Float32Array,
  n: number,
  step: number,
  line: number,
  pick: (a: number, b: number) => number,
): Float32Array => {
  const out = new Float32Array(from.length),
    last = n - 1;
  for (let a = 0; a < n; a += 1)
    for (let b = 0; b < n; b += 1) {
      const o = a * line;
      let best = from[o + b * step];
      for (let k = -rules.window; k <= rules.window; k += 1) {
        const c = b + k;
        best = pick(
          best,
          c < 0
            ? 2 * from[o] - from[o - c * step]
            : c > last
              ? 2 * from[o + last * step] - from[o + (2 * last - c) * step]
              : from[o + c * step],
        );
      }
      out[o + b * step] = best;
    }
  return out;
};
export const drops = (ground: Float32Array, n: number): Float32Array => {
  const over = (pick: (a: number, b: number) => number) => spread(spread(ground, n, 1, n, pick), n, n, 1, pick),
    high = over(Math.max),
    low = over(Math.min);
  return high.map((h, k) => h - low[k]);
};
export const slope = `
float noise3(vec3 p) { float y = floor(p.y), f = p.y - y; f = f * f * (3.0 - 2.0 * f); return mix(noise2(p.xz + y * vec2(37.2, 17.9)), noise2(p.xz + (y + 1.0) * vec2(37.2, 17.9)), f); }
float slantOf(float up) { return 1.0 - smoothstep(${at(rules.bank)}, ${at(rules.starts)}, up); }
vec3 gravel(vec3 p, float big, float mid) { float small = noise3(p * 17.0), tiny = noise3(p * 41.0 + 7.0), clear1 = 1.0 - smoothstep(0.02, 0.07, length(fwidth(p))); return mix(vec3(0.170, 0.150, 0.125), vec3(0.330, 0.305, 0.262), 0.30 * big + 0.25 * mid + 0.45 * mix(0.5, small * 0.55 + tiny * 0.45, clear1)); }
struct Bank { vec3 rgb; float rough; vec3 up; };
Bank bankOn(vec3 p, vec3 up, vec3 grass, float dr, float drop, float shade, float away) {
  float near = 1.0 - smoothstep(25.0, 80.0, away), big = noise3(p * 0.19), mid = noise3(p * 1.05 + 9.0), fine = near > 0.0 ? noise3(p * vec3(7.0, 5.0, 7.0)) : 0.5;
  float rock = (1.0 - smoothstep(${at(rules.rock[1])}, ${at(rules.rock[0])}, up.y + (big - 0.5) * 0.24 + (mid - 0.5) * 0.12 + (fine - 0.5) * 0.10 * near)) * smoothstep(${real(rules.tall[0])}, ${real(rules.tall[1])}, drop + (mid - 0.5) * 2.0);
  vec3 turf = grass * (0.62 + 0.36 * mid + 0.44 * mix(0.5, fine, near)); turf = mix(turf, turf * vec3(0.52, 0.60, 0.50), smoothstep(0.54, 0.70, mid * 0.6 + big * 0.4) * 0.8);
  float tuft = mix(0.5, fine, near), dry = smoothstep(0.40, 0.66, mid * 0.62 + (1.0 - big) * 0.38 + (tuft - 0.5) * 0.3); turf = mix(turf, vec3(0.255, 0.215, 0.105) * (0.72 + 0.56 * tuft), dry * (0.66 - 0.20 * dr)); turf = mix(turf, vec3(0.150, 0.114, 0.076) * (0.75 + 0.5 * tuft), 0.70 * smoothstep(0.53, 0.68, (1.0 - mid) * 0.62 + tuft * 0.38)); if (shade > 0.0) turf = mix(turf, gravel(p, big, mid), smoothstep(0.15, 0.6, shade + (mid - 0.5) * 0.3));
  vec3 lime = turf, out1 = vec3(up.x, 0.0, up.z) / max(length(up.xz), 0.05), stand = up; float ledge = 0.0, foot1 = 0.0, soil1 = 0.0;
  if (rock > 0.0) {
    float fold = (noise2(p.xz * 0.05) - 0.5) * 3.0 + (mid - 0.5) * 0.16 + noise2(vec2(p.y * 0.33, 5.0)) * 1.5, bed = (p.y + fold + (tuft - 0.5) * 0.10) / ${real(rules.bed)}, row = floor(bed), f = bed - row, soft = min(0.5, fwidth(bed)), plain = smoothstep(0.35, 1.0, soft * 2.0), run = noise2(p.xz * 0.23 + row * vec2(13.7, 7.9)), from = 1.01 - 0.50 * smoothstep(0.42, 0.80, run + (mid - 0.5) * 0.18 + (big - 0.5) * 0.30 + (tuft - 0.5) * 0.16);
    ledge = mix(smoothstep(from - soft, from + 0.05 + soft, f), 0.22, plain); foot1 = mix(1.0 - smoothstep(0.0, 0.10 + soft, f), 0.08, plain);
    float seam = (p.y + fold * 1.0 + (mid - 0.5) * 0.10) / ${real(rules.seam)}, line = floor(seam), g = seam - line, thin = min(0.5, fwidth(seam)), far1 = smoothstep(0.3, 0.9, thin * 2.0), cut = (1.0 - smoothstep(0.03, 0.10 + thin, min(g, 1.0 - g))) * smoothstep(0.38, 0.62, noise2(p.xz * 0.6 + line * 5.3)) * (1.0 - far1);
    float post = ((abs(up.x) > abs(up.z) ? p.z : p.x) + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.12) / 1.9 + hash1(row + 0.5) * 7.0, cell = floor(post), gap = abs(post - cell - 0.25 - 0.5 * hash2(vec2(cell, row))), split = (1.0 - smoothstep(0.004, 0.014 + 0.4 * thin, gap)) * step(0.45, hash2(vec2(row, cell + 3.0))) * (1.0 - far1), block1 = hash2(vec2(cell, row + 11.0));
    lime = mix(vec3(0.200, 0.188, 0.160), vec3(0.385, 0.365, 0.310), 0.30 * mix(0.5, hash1(line), 1.0 - far1) + 0.12 * block1 + 0.33 * mid + 0.25 * mix(0.5, fine, near)); lime = mix(lime, vec3(0.120, 0.116, 0.098), 0.6 * smoothstep(0.52, 0.74, noise2(vec2(dot(p.xz, vec2(1.0, 0.7)) * 0.9, p.y * 0.12)) * 0.6 + big * 0.4)); lime *= (1.0 - 0.42 * cut) * (1.0 - 0.5 * split) * (1.0 - 0.35 * foot1);
    if (away < 40.0) { float grain = noise3(p * vec3(23.0, 31.0, 23.0)), pits = noise3(p * vec3(5.5, 9.0, 5.5) + 40.0), close = 1.0 - smoothstep(16.0, 40.0, away); lime *= 1.0 + close * (0.42 * (grain - 0.5) + 0.36 * (pits - 0.5)); }
    soil1 = smoothstep(0.55, 0.62, big * 0.52 + mid * 0.36 + mix(0.5, fine, near) * 0.12 + 0.05 * dr); float sown = max(ledge * smoothstep(0.30, 0.55, run + 0.16 * dr), 0.85 * soil1); lime = mix(lime, turf * 0.92, sown); lime = mix(lime, vec3(0.085, 0.115, 0.035), dr * (1.0 - shade) * 0.45 * smoothstep(0.45, 0.70, mid) * (1.0 - sown));
    stand = normalize(mix(normalize(out1 + vec3(mid - 0.5, 0.30 + 0.4 * (fine - 0.5), run - 0.5) * 0.8), normalize(vec3(0.0, 1.0, 0.0) + out1 * 0.5), max(ledge, 0.5 * sown))); stand = mix(stand, up, 0.55 * plain + 0.15);
  }
  Bank b = Bank(mix(turf, lime, rock), mix(0.95, 0.88, rock), normalize(mix(normalize(up + vec3(mid - 0.5, 0.0, fine - 0.5) * 0.35 * near), stand, rock)));
  if (uSeason.x > 0.004) {
    float lump = mid * 0.6 + mix(0.5, fine, near) * 0.4, there = smoothstep(0.0, 0.35, uSeason.x * 1.35 - lump * 0.35) * (1.0 - smoothstep(0.1, 0.7, shade + (mid - 0.5) * 0.3)), lies = smoothstep(${at(rules.snow.none)}, ${at(rules.snow.full)}, up.y), hollow = smoothstep(0.52, 0.62, big * 0.40 + mid * 0.40 + mix(0.5, fine, near) * 0.20);
    float soil = clamp(max(lies * 1.15 - 0.55 * smoothstep(0.42, 0.66, mid * 0.65 + fine * 0.35) * (1.0 - lies * 0.55), 0.85 * hollow), 0.0, 1.0), stony = max(ledge * 0.95, soil1 * (0.95 - 0.38 * smoothstep(0.45, 0.75, mix(0.5, fine, near) * 0.5 + 0.5 * mid)));
    b.rgb = mix(b.rgb, vec3(0.80, 0.85, 0.92) * (0.93 + 0.09 * lump), there * mix(soil, stony, rock)); b.rough = mix(b.rough, 0.82, there * 0.8);
  }
  return b;
}`;
