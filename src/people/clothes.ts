import table from "./wardrobe.json" with { type: "json" };

export interface Row { cut: string; light?: boolean; trousers?: boolean; hat?: boolean; scarf?: boolean; boots?: boolean; bare?: boolean; spared?: boolean }
export type Wear = readonly [coat: number, accent: number, leather: number, pieces: number];
export const WORN = { hat: 1, scarf: 2, gloves: 4, boots: 8 } as const;
export const CUTS = ["parka", "puffer", "wool", "serge", "guard", "dress", "duty", "hill", "hide"] as const;
/** Red serge, felt hat, brown leather, dark blue breeches. */
export const SERGE: Wear = [0x9e1218, 0x8a6b45, 0x4a2a18, WORN.hat + WORN.gloves + WORN.boots + 16];
const { chill, deep, needs, pieces, coats, accents, leather, legs } = table, people: Record<string, Row> = table.people;
export const toss = (seed: number, k: number): number => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const one = (of: Record<string, number>, at: number): number => { const all = Object.entries(of); let left = at * all.reduce((a, [, n]) => a + n, 0); return Number.parseInt((all.find(([, n]) => (left -= n) <= 0) ?? all[0])[0].slice(1), 16); };
export const rowOf = (id: string): Row => people[id] ?? { cut: "parka" };
export const chillOf = (month: number, snow: number): number => (snow > deep ? 1 : chill[Math.min(11, Math.max(0, Math.round(month) - 1))]);
export const coated = (row: Row, cold: number): boolean => cold >= (row.light ? needs.light : needs.warm);
export const wearOf = (row: Row, cold: number, seed: number): Wear => {
  const on = (piece: keyof typeof WORN, k: number) => { const [from, to] = pieces[piece]; return coated(row, cold) && (row as unknown as Record<string, boolean | undefined>)[piece] !== false && ((piece === "boots" && row.bare) || toss(seed, k) < (cold - from) / (to - from)) ? WORN[piece] : 0; };
  return [one(coats, toss(seed, 1)), one(accents, toss(seed, 2)), one(leather, toss(seed, 3)), on("hat", 4) + on("scarf", 5) + on("gloves", 6) + on("boots", 7) + 16 * Math.floor(toss(seed, 8) * legs.length)];
};
/** What is left of it under a roof: no gloves, and half of the hats and scarves in a pocket. */
export const indoors = ([coat, accent, trousers, on]: Wear, seed: number): Wear => [coat, accent, trousers, on & ~(WORN.gloves | (toss(seed, 9) < 0.55 ? WORN.hat : 0) | (toss(seed, 10) < 0.5 ? WORN.scarf : 0))];
/** Swimwear is told by a coat below zero: its colour is that of the trunks, and the accent says whether it reaches the chest. The whole body below the head is painted, so no other model is needed. */
export const swimsuit = (colour: number, whole: boolean): Wear => [-1 - colour, whole ? 1 : 0, 0, 0];
const LEGS = legs.map((c) => `vec3(${[1, 3, 5].map((k) => ((Number.parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2).toFixed(4)).join()})`).join();
export const ILL = 128;
export const FITTED = `
const vec3 LEGS[${legs.length}] = vec3[${legs.length}](${LEGS});
attribute float garb; attribute float puff; attribute vec4 wear; uniform vec3 uSkull; flat varying float vGarb; flat varying float vIll; flat varying vec3 vDye; flat varying float vSwim; varying vec2 vRest; bool gone;
bool wears(float bit) { return mod(floor(wear.w / bit), 2.0) > 0.5; }
vec3 dyeOf(float packed) { vec3 c = vec3(floor(packed / 65536.0), floor(mod(packed, 65536.0) / 256.0), mod(packed, 256.0)) / 255.0; return pow(c, vec3(2.2)); }
bool hair() { return garb < 0.5 && uv.x > 0.6667 && uv.y > 0.5 && distance(position, uSkull) < 0.5; }
vec3 combed(vec3 n) { if (!hair()) return n; vec3 d = position - uSkull; return normalize(vec3(d.x, max(d.y, -0.3 * length(d.xz)), d.z)); }
vec3 fitted(vec3 p) {
  vIll = floor(wear.w / ${ILL}.0) / 7.0; float g = floor(garb + 0.5); bool hat = wears(1.0);
  gone = (g == 5.0 && !wears(2.0)) || ((g == 6.0 || g == 7.0) && !hat) || (g == 9.0 && !wears(8.0));
  if (g > 12.5) { gone = wears(g < 13.5 ? 8.0 : 1.0); g = 0.0; }
  if (g == 8.0 && !wears(4.0)) g = 0.0;
  vGarb = g < 0.5 && hair() ? 0.25 : g; vDye = g < 3.5 ? dyeOf(wear.x) : g < 4.5 ? vec3(0.42, 0.33, 0.24) : g < 7.5 ? dyeOf(wear.y) : g < 9.5 ? dyeOf(wear.z) : LEGS[int(mod(wear.w, ${ILL}.0) / 16.0)];
  vSwim = wear.x < -0.5 ? 1.0 + wear.y : 0.0; vRest = vec2(abs(position.x), position.y / uSkull.y); if (vSwim > 0.5) vDye = dyeOf(-1.0 - wear.x);
  return hat ? p : uSkull + (p - uSkull) * (1.0 + puff * 1.5);
}`;
export const HIDDEN = "if (gone) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);";
/** The colours of all clothes, by piece and cut. The cuts "duty" (Mounted Police) and "hill" (Parliamentary Protective Service) use the fur piece as a vest: metres from its middle and its lower edge, the back in the lower half. A letter is a set of strokes: top, upper left, upper right, middle, lower left, lower right, bottom, and one down the middle for I. */
export const CLOTH = `
flat varying float vGarb; flat varying float vIll; flat varying vec3 vDye; flat varying float vSwim; varying vec2 vRest; uniform float uCut;
vec3 paleAt(vec3 c) {
  float light = dot(c, vec3(0.3, 0.59, 0.11)), skin = vGarb > 0.1 ? 0.0 : smoothstep(1.2, 1.55, c.r / max(c.g, 0.004)) * smoothstep(1.02, 1.25, c.g / max(c.b, 0.004)) * (1.0 - smoothstep(3.2, 5.0, c.r / max(c.g, 0.004)));
  vec3 dusty = mix(c, vec3(light) * vec3(1.05, 1.0, 0.88), 0.45) * 0.72, grey = pow(light, 0.95) * vec3(0.72, 0.8, 0.62);
  return mix(c, mix(dusty, grey, skin), vIll);
}
float seamAt(float d, float w) { float e = max(fwidth(d), 0.0006); return 1.0 - smoothstep(w - e, w + e, abs(d)); }
/** The coat of a horse: its own colour with the hairs of the picture, black below the knee when it is a bay, and a dark muzzle. The tack keeps the colours of the picture. */
vec3 hideOf(vec3 c) {
  if (vGarb > 7.5) return c * 1.6; float light = dot(c, vec3(0.3, 0.59, 0.11));
  if (vGarb > 4.5) return vDye * clamp(light / 0.0075, 0.45, 2.0);
  vec3 coat = vDye * mix(1.0, clamp(light / 0.0125, 0.4, 1.7), 0.75); coat = mix(coat, coat * 0.3, 0.75 * smoothstep(1.68, 1.84, vRest.x));
  return mix(coat, vec3(0.010, 0.008, 0.007), vIll * smoothstep(0.25, 0.8, vRest.y));
}
float quiltAt(vec2 at) { return vGarb < 2.5 && uCut > 0.5 && uCut < 1.5 ? abs(fract(at.y * 2.0 / 0.068) - 0.5) * 2.0 : -1.0; }
const vec2 LEAF[14] = vec2[14](vec2(0.00, 2.00), vec2(2.00, 5.00), vec2(4.00, 5.00), vec2(2.37, 9.90), vec2(5.79, 6.00), vec2(6.79, 7.73), vec2(10.39, 7.96), vec2(8.79, 11.19), vec2(9.79, 13.00), vec2(4.00, 16.00), vec2(5.00, 18.00), vec2(1.00, 17.25), vec2(1.00, 21.00), vec2(0.00, 21.00));
bool leafAt(vec2 p) { p.x = abs(p.x); if (p.x > 10.4 || p.y < 2.0 || p.y > 21.0) return false; bool odd = false; for (int k = 0; k < 14; k++) { vec2 a = LEAF[k], b = LEAF[k == 13 ? 0 : k + 1]; if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd; } return odd; }
float pocketsAt(float x, float y) {
  vec2 up = vec2(abs(x) - 0.098, y - 1.262), low = vec2(abs(x) - 0.105, y - 0.915); float box = max(abs(up.x) - 0.052, abs(up.y) - 0.062), wide = max(abs(low.x) - 0.066, abs(low.y) - 0.075);
  return 1.0 - 0.45 * max(seamAt(box, 0.0016), seamAt(wide, 0.0016)) - 0.4 * (box < 0.0 ? max(seamAt(up.y - 0.028 + 0.10 * abs(up.x), 0.0016), up.y < 0.02 ? seamAt(up.x, 0.0014) : 0.0) : 0.0) - 0.4 * (wide < 0.0 ? seamAt(low.y - 0.045, 0.0016) : 0.0);
}
vec3 sergeAt(vec2 at) {
  const vec3 NAVY = vec3(0.012, 0.017, 0.052), GOLD = vec3(0.72, 0.38, 0.012), BRASS = vec3(0.58, 0.36, 0.07), HIDE = vec3(0.10, 0.032, 0.009);
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    c *= 1.0 - 0.5 * seamAt(x - 0.018, 0.0016);
    c *= pocketsAt(x, y); vec2 up = vec2(abs(x) - 0.098, y - 1.262);
    float knob = length(vec2(x, mod(y - 0.862, 0.088) - 0.044)); if (y > 0.862 && y < 1.48) c = mix(BRASS, c, smoothstep(0.0075, 0.0095, knob));
    c = mix(BRASS, c, smoothstep(0.0055, 0.0075, length(up - vec2(0.0, 0.012))));
    float strap = max(abs(abs(at.x - 0.5) - 0.25) * 1.05 - 0.034, 1.40 - y), collar = 1.505 - y; float e = max(fwidth(y), 0.001); c = mix(c, NAVY, 1.0 - smoothstep(-e, e, min(strap, collar)));
    if (collar < 0.0) c = mix(BRASS, c, smoothstep(0.008, 0.011, length(vec2(abs(x) - 0.045, y - 1.53))));
  } else if (vGarb > 2.5 && vGarb < 3.5) { c = HIDE; if (at.y < 0.1 && abs(x) < 0.03) c = mix(c, BRASS, 1.0 - smoothstep(0.004, 0.006, abs(max(abs(x) - 0.019, abs(at.y * 2.0) - 0.019)))); }
  else if (vGarb > 5.5 && vGarb < 6.5) { float band = smoothstep(0.302, 0.306, at.y) - smoothstep(0.40, 0.405, at.y); c = mix(c, HIDE * 0.7, band); if (leafAt(vec2((at.x - 0.5) * 380.0, 21.0 - (at.y - 0.43) * 95.0))) c = BRASS; }
  else if (vGarb > 7.5 && vGarb < 8.5) c = vec3(0.155, 0.066, 0.024);
  else if (vGarb > 8.5 && vGarb < 9.5) { c *= 0.55 + 0.45 * smoothstep(0.0, 0.03, at.y); weave = 1.0; }
  else if (vGarb > 9.5 && vGarb < 10.5) { float e = max(fwidth(at.x), 0.002); c = mix(GOLD, NAVY, smoothstep(0.055 - e, 0.055 + e, abs(at.x - 0.25))); }
  return c * weave;
}
const vec3 NIGHT = vec3(0.010, 0.014, 0.040), WHITE = vec3(0.78, 0.77, 0.74), SILVER = vec3(0.60, 0.61, 0.62);
vec3 beltAt(vec2 at) { vec2 p = abs(vec2((at.x - 0.5) * 1.05, at.y * 2.0 - 1.0)); float box = max(p.x - 0.031, p.y - 0.023), e = max(fwidth(at.y * 2.0), 0.001); return mix(WHITE, SILVER * (1.0 - 0.45 * seamAt(box + 0.005, 0.0015)), 1.0 - smoothstep(-e, e, box)); }
float grainAt(vec2 at) { return fract(sin(dot(floor(at), vec2(12.98, 78.23))) * 43758.5); }
vec3 guardAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    c = mix(c, WHITE, seamAt(x - 0.021, 0.0022));
    if (y > 1.10 && y < 1.484) c = mix(SILVER, c, smoothstep(0.0085, 0.0105, length(vec2(x, mod(y - 1.10, 0.048) - 0.024))));
    float trim = min(max(abs(abs(at.x - 0.5) - 0.25) * 1.05 - 0.034, 1.40 - y), 1.505 - y);
    c = mix(mix(c, NIGHT, 1.0 - smoothstep(-e, e, trim)), WHITE, seamAt(trim + 0.003, 0.0024));
  } else if (vGarb < 2.5) { float cuff = y - 0.86; c = mix(mix(c, NIGHT, smoothstep(-e, e, cuff)), WHITE, seamAt(cuff, 0.006)); }
  else if (vGarb < 3.5) c = beltAt(at);
  else if (vGarb > 5.5 && vGarb < 6.5) { c = vec3(0.007, 0.006, 0.006) + 0.016 * grainAt(vec2(at.x * 170.0, at.y * 26.0 + 9.0 * grainAt(vec2(at.x * 170.0, 3.0)))); weave = 1.0; }
  else if (vGarb > 8.5 && vGarb < 9.5) { c *= 0.55 + 0.45 * smoothstep(0.0, 0.015, at.y); weave = 1.0; }
  else if (vGarb > 9.5 && vGarb < 10.5) { float w = max(fwidth(at.x), 0.002); c = mix(vec3(0.50, 0.010, 0.014), NIGHT, smoothstep(0.016 - w, 0.016 + w, abs(at.x - 0.25))); }
  return c * weave;
}
vec3 dressAt(vec2 at) {
  const vec3 SHIRT = vec3(0.50, 0.53, 0.42), TIE = vec3(0.010, 0.013, 0.012), DULL = vec3(0.42, 0.33, 0.16);
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = 0.94 + 0.06 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    c *= pocketsAt(x, y); if (y < 1.27) c *= 1.0 - 0.5 * seamAt(x - 0.02, 0.0016);
    if (y > 0.87 && y < 1.27) c = mix(DULL, c, smoothstep(0.0085, 0.0105, length(vec2(x, mod(y - 0.87, 0.10) - 0.05))));
    c = mix(DULL, c, smoothstep(0.0055, 0.0075, length(vec2(abs(x) - 0.098, y - 1.274))));
    c *= 1.0 - 0.4 * seamAt(max(abs(abs(at.x - 0.5) - 0.25) * 1.05 - 0.030, 1.40 - y), 0.0018);
    float open = abs(x) - 0.30 * (y - 1.27) - 1.2 * max(0.0, y - 1.46), lapel = open - 0.052 * smoothstep(1.27, 1.40, y), notch = y - 1.435 + 0.5 * (abs(x) - 0.05);
    if (y > 1.27) c *= 1.0 - 0.45 * max(seamAt(lapel, 0.0018), lapel < 0.0 && open > 0.012 ? seamAt(notch, 0.0018) : 0.0);
    vec3 under = mix(TIE, SHIRT * (1.0 - 0.35 * seamAt(abs(x) - 0.028 - 0.4 * max(0.0, 1.49 - y), 0.0016)), y > 1.52 ? 1.0 : smoothstep(-e, e, abs(x) - 0.017 - 0.05 * max(0.0, 1.47 - y)));
    c = mix(under, c, smoothstep(-e, e, open));
  } else if (vGarb < 2.5) c *= 1.0 - 0.4 * seamAt(y - 0.86, 0.004);
  else if (vGarb < 3.5) c = beltAt(at);
  else if (vGarb > 5.5 && vGarb < 6.5) c = mix(vec3(0.006), c * 0.85, smoothstep(0.24, 0.27, at.y));
  else if (vGarb > 7.5 && vGarb < 8.5) c = WHITE;
  else if (vGarb > 8.5 && vGarb < 9.5) { c *= 0.55 + 0.45 * smoothstep(0.0, 0.015, at.y); weave = 1.0; }
  else if (vGarb > 9.5 && vGarb < 10.5) c = vec3(0.0095, 0.0145, 0.0125);
  return c * weave;
}
const int POLICE[7] = int[7](31, 119, 82, 128, 83, 91, 0), HILL[7] = int[7](31, 31, 107, 8, 107, 31, 31);
const float POLICE_AT[7] = float[7](0.0, 0.80, 1.60, 2.16, 2.70, 3.50, 9.0), HILL_AT[7] = float[7](0.0, 0.80, 1.60, 2.36, 3.12, 3.92, 4.72);
float strokeAt(vec2 p, vec2 a, vec2 b) { return distance(p, clamp(p, a, b)); }
float letterAt(vec2 p, int of) {
  const float L = 0.09, R = 0.55, M = 0.5, T = 0.91; float d = 9.0;
  if ((of & 1) != 0) d = min(d, strokeAt(p, vec2(L, T), vec2(R, T)));
  if ((of & 2) != 0) d = min(d, strokeAt(p, vec2(L, M), vec2(L, T)));
  if ((of & 4) != 0) d = min(d, strokeAt(p, vec2(R, M), vec2(R, T)));
  if ((of & 8) != 0) d = min(d, strokeAt(p, vec2(L, M), vec2(R, M)));
  if ((of & 16) != 0) d = min(d, strokeAt(p, vec2(L), vec2(L, M)));
  if ((of & 32) != 0) d = min(d, strokeAt(p, vec2(R, L), vec2(R, M)));
  if ((of & 64) != 0) d = min(d, strokeAt(p, vec2(L), vec2(R, L)));
  if ((of & 128) != 0) d = min(d, strokeAt(p, vec2(0.32, L), vec2(0.32, T)));
  return d;
}
float wordAt(vec2 p, float tall, bool hill, float soft) {
  p /= tall; soft = max(soft / tall, 0.01); float wide = hill ? 5.36 : 4.14; p += vec2(wide * 0.5, 0.5);
  if (p.x < -0.1 || p.x > wide + 0.1 || p.y < -0.1 || p.y > 1.1) return 0.0;
  float d = 9.0; for (int k = 0; k < 7; k++) d = min(d, letterAt(p - vec2(hill ? HILL_AT[k] : POLICE_AT[k], 0.0), hill ? HILL[k] : POLICE[k]));
  return 1.0 - smoothstep(0.09 - soft, 0.09 + soft, d);
}
vec3 dutyAt(vec2 at) {
  bool hill = uCut > 6.5; vec3 navy = hill ? vec3(0.0115, 0.0140, 0.0250) : vec3(0.0110, 0.0160, 0.0400), vest = hill ? vec3(0.0130, 0.0140, 0.0200) : vec3(0.0135, 0.0170, 0.0330); const vec3 GOLD = vec3(0.72, 0.42, 0.015), HIDE = vec3(0.0075), PALE = vec3(0.66, 0.67, 0.66);
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    if (y < 1.06) {
      float w = max(fwidth(at.x), 0.002); c = hill ? navy : mix(GOLD, navy, smoothstep(0.017 - w, 0.017 + w, abs(abs(at.x - 0.5) - 0.25)));
      c *= 1.0 - 0.45 * max(seamAt(x, 0.0016), y > 0.90 ? seamAt(abs(x) - 0.115 - 0.35 * (1.03 - y), 0.002) : 0.0);
    } else {
      c *= 1.0 - 0.4 * max(seamAt(x - 0.016, 0.0014), seamAt(x + 0.016, 0.0014));
      c = mix(c * 0.45, c, smoothstep(0.0045, 0.0060, length(vec2(x, mod(y, 0.08) - 0.04))));
      float strap = max(abs(abs(at.x - 0.5) - 0.25) * 1.05 - 0.034, 1.40 - y); c = hill ? c * (1.0 - 0.4 * seamAt(strap, 0.0018)) : mix(navy, c, smoothstep(-e, e, strap));
      float open = abs(x) - 0.55 * (y - 1.455); if (y > 1.455) c = mix(vec3(0.012, 0.014, 0.020), c, smoothstep(-e, e, open));
      if (y > 1.44) c *= 1.0 - 0.4 * seamAt(open - 0.030 * smoothstep(1.44, 1.50, y), 0.0018);
      c *= 1.0 - 0.35 * seamAt(y - 1.505, 0.002);
    }
  } else if (vGarb < 2.5) {
    vec2 p = vec2((at.x - 0.75) * 0.36, (y - 0.19) * 0.54); float shield = max(abs(p.x) - 0.034 + 0.9 * max(0.0, p.y - 0.012), abs(p.y) - 0.040), w = max(fwidth(p.y), 0.0008);
    c *= 1.0 - 0.4 * seamAt(y - 0.90, 0.004);
    if (shield < 0.004) { c = mix(mix(vec3(0.010, 0.013, 0.032), c, smoothstep(-w, w, shield)), GOLD * 0.8, seamAt(shield + 0.0028, 0.0012)); if (leafAt(vec2(p.x * 480.0, 11.5 + (p.y + 0.004) * 480.0))) c = GOLD * 0.8; }
  } else if (vGarb < 3.5) {
    c = HIDE; if (at.y > 0.7) return c * 1.25;
    vec2 p = abs(vec2(x, y - 1.0)); float box = max(p.x - 0.027, p.y - 0.022); c = mix(c * (1.0 + 1.6 * seamAt(p.y - 0.024, 0.0012)), vec3(0.035) * (1.0 - 0.5 * seamAt(box + 0.005, 0.0014)), 1.0 - smoothstep(-e, e, box)); weave = 1.0;
  } else if (vGarb < 4.5) {
    bool back = at.y < 0.45; float h = back ? at.y : at.y - 0.5, soft = max(fwidth(h), fwidth(x)); c = vest;
    float row = (h - 0.031) / 0.040, web = abs(fract(row) - 0.5) * 0.040; bool lower = h > 0.012 && h < 0.170 && row > 0.0 && row < 3.0;
    if (lower) { float on = 1.0 - smoothstep(0.0125 - soft, 0.0125 + soft, web); c = mix(c, vec3(0.0085, 0.0090, 0.0110), on * 0.9); c *= 1.0 - 0.4 * on * seamAt(mod(x + 0.019, 0.038) - 0.019, 0.0012); }
    c *= 1.0 - 0.5 * max(seamAt(h - 0.009, 0.0014), seamAt(h - 0.172, 0.0018));
    if (!back) { if (h > 0.180 && h < 0.272) c *= 1.0 - 0.6 * seamAt(abs(x) - 0.092, 0.0022); vec2 tag = abs(vec2(x - 0.068, h - 0.284)); if (max(tag.x - 0.032, tag.y - 0.008) < 0.0) c = vec3(0.006); }
    c = mix(c, PALE, wordAt(vec2(x, h - (back ? 0.232 : 0.226)), hill ? (back ? 0.040 : 0.027) : (back ? 0.056 : 0.036), hill, soft));
  } else if (vGarb > 5.5 && vGarb < 6.5) {
    if (hill) c = navy * (1.0 - 0.3 * seamAt(fract(at.x * 6.0) - 0.5, 0.01));
    else { c = at.y < 0.12 ? vec3(0.006) : at.y < 0.35 ? GOLD : navy; if (leafAt(vec2((at.x - 0.5) * 420.0, 11.5 - (at.y - 0.50) * 120.0))) c = GOLD * 0.75; }
  }
  else if (vGarb > 8.5 && vGarb < 9.5) { c *= 0.55 + 0.45 * smoothstep(0.0, 0.015, at.y); weave = 1.0; }
  else if (vGarb > 9.5 && vGarb < 10.5) { float w = max(fwidth(at.x), 0.002); c = hill ? navy : mix(GOLD, navy, smoothstep(0.045 - w, 0.045 + w, abs(at.x - 0.25))); }
  return c * weave;
}
vec3 clothAt(vec2 at) {
  if (uCut > 5.5) return dutyAt(at);
  if (uCut > 4.5) return dressAt(at);
  if (uCut > 3.5) return guardAt(at);
  if (uCut > 2.5) return sergeAt(at);
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, weave = 0.96 + 0.04 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    c *= 1.0 - 0.6 * seamAt(x, 0.004) - 0.28 * seamAt(abs(x) - 0.035, 0.0025);
    if (uCut > 1.5) { vec2 b = vec2(abs(x) - 0.055, (fract(y / 0.13) - 0.5) * 0.13); if (y > 0.78 && y < 1.36) c = mix(vDye * 0.25, c, smoothstep(0.009, 0.013, length(b))); }
    vec2 q = vec2(abs(x) - 0.15, y - 0.86); float edge = max(abs(q.x) - 0.065, abs(q.y) - 0.075); c *= 1.0 - (uCut < 0.5 ? 0.3 : 0.0) * seamAt(edge, 0.003);
  }
  float quilt = quiltAt(at); if (quilt >= 0.0) c *= mix(1.0, 0.6, smoothstep(0.72, 1.0, quilt));
  if (vGarb > 3.5 && vGarb < 4.5) c *= 0.75 + 0.5 * fract(sin(dot(floor(at * vec2(24.0, 160.0)), vec2(12.98, 78.23))) * 43758.5);
  if (vGarb > 4.5 && vGarb < 5.5) c *= 0.82 + 0.18 * smoothstep(0.2, 0.5, abs(fract(at.y * 26.0) - 0.5));
  if (vGarb > 5.5 && vGarb < 6.5) c *= 0.78 + 0.22 * smoothstep(0.1, 0.45, abs(fract(at.x * 44.0) - 0.5)) - 0.25 * seamAt(at.y - 0.18, 0.012);
  if (vGarb > 6.5 && vGarb < 7.5) c = c * 0.7 + 0.18;
  if (vGarb > 8.5 && vGarb < 9.5) c = mix(vec3(0.012), c, smoothstep(0.006, 0.011, at.y));
  return c * weave;
}`;
/** The head keeps the right third of the picture, the body the rest. Skin takes the tone of the cheek and the folds of the cloth that was there. */
const SWIM = `if (vSwim > 0.5 && vGarb < 0.1 && vMapUv.x < 0.6667) {
  vec3 cheek = textureLod(map, vec2(0.835, 0.235), 5.0).rgb, around1 = textureLod(map, vMapUv, 5.0).rgb; float fold = clamp(dot(diffuseColor.rgb, vec3(0.33)) / max(dot(around1, vec3(0.33)), 0.01), 0.80, 1.15), soft1 = fwidth(vRest.y) + 0.003, wide1 = fwidth(vRest.x) + 0.004;
  float trunks = smoothstep(0.375 - soft1, 0.375 + soft1, vRest.y) * (1.0 - smoothstep(0.605 - soft1, 0.605 + soft1, vRest.y)), whole = smoothstep(0.505 - soft1, 0.505 + soft1, vRest.y + vRest.x * -0.25) * (1.0 - smoothstep(0.80 - soft1, 0.80 + soft1, vRest.y)) * (1.0 - smoothstep(0.185 - wide1, 0.185 + wide1, vRest.x)), on1 = vSwim > 1.5 ? whole : trunks * (1.0 - smoothstep(0.29, 0.30, vRest.x));
  diffuseColor = vec4(mix(cheek * fold, vDye * (0.7 + 0.3 * fold), on1), 1.0);
}`;
export const clad = (s: { vertexShader: string; fragmentShader: string }, flat: boolean): void => {
  s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${HIDDEN}`).replace("mat3(pose) * normal", "mat3(pose) * combed(normal)");
  if (!flat) s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${CLOTH}`).replace("#include <map_fragment>", "#include <map_fragment>\nif (uCut > 7.5) diffuseColor.rgb = hideOf(diffuseColor.rgb);\nelse if (vGarb > 0.5) diffuseColor = vec4(clothAt(vMapUv), 1.0);\nif (vIll > 0.0 && uCut < 7.5) diffuseColor.rgb = paleAt(diffuseColor.rgb);\n" + SWIM)
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (vGarb > 0.1 && vGarb < 0.5) normal = normalize(vNormal);\nif (vGarb > 0.5) { float quilt = quiltAt(vMapUv); if (quilt >= 0.0) normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * (fract(vMapUv.y * 2.0 / 0.068) - 0.5) * 0.9); }");
};
