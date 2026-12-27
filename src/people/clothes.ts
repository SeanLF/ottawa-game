import { DEAD, DIES, PLACED, SHINES, SPOTS } from "./dead.glsl.ts";
import { EYED } from "./fine.glsl.ts";
import heads from "./heads.json" with { type: "json" };
import table from "./wardrobe.json" with { type: "json" };

export interface Row {
  cut: string;
  light?: boolean;
  trousers?: boolean;
  hat?: boolean;
  scarf?: boolean;
  boots?: boolean;
  bare?: boolean;
  spared?: boolean;
}
export type Wear = readonly [coat: number, accent: number, leather: number, pieces: number];
export const WORN = { hat: 1, scarf: 2, gloves: 4, boots: 8 } as const;
export const CUTS = [
  "parka",
  "puffer",
  "wool",
  "serge",
  "guard",
  "dress",
  "duty",
  "hill",
  "hide",
  "sack",
  "work",
  "frock",
  "ulster",
  "reefer",
  "bodice",
  "mantle",
  "suit",
  "bright",
  "vest",
  "hockey",
  "turnout",
  "tactical",
  "band",
  "field",
  "stripes",
] as const;
/** Red serge, felt hat, brown leather, dark blue breeches. */
export const SERGE: Wear = [0x9e1218, 0x8a6b45, 0x4a2a18, WORN.hat + WORN.gloves + WORN.boots + 16];
const { chill, deep, needs, pieces, coats, accents, leather, legs } = table,
  people: Record<string, Row> = table.people;
export const toss = (seed: number, k: number): number => {
  const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const one = (of: Record<string, number>, at: number): number => {
  const all = Object.entries(of);
  let left = at * all.reduce((a, [, n]) => a + n, 0);
  return Number.parseInt((all.find(([, n]) => (left -= n) <= 0) ?? all[0])[0].slice(1), 16);
};
/** Whoever is hired for his dress is called after his body and that. */
const attire: Readonly<Record<string, Row | undefined>> = table.attire;
export const rowOf = (id: string): Row => people[id] ?? attire[id.split("-")[1]] ?? { cut: "parka" };
export const chillOf = (month: number, snow: number): number =>
  snow > deep ? 1 : chill[Math.min(11, Math.max(0, Math.round(month) - 1))];
export const coated = (row: Row, cold: number): boolean => cold >= (row.light ? needs.light : needs.warm);
export const wearOf = (row: Row, cold: number, seed: number): Wear => {
  const on = (piece: keyof typeof WORN, k: number) => {
    const [from, to] = pieces[piece];
    return coated(row, cold) &&
      (row as unknown as Record<string, boolean | undefined>)[piece] !== false &&
      ((piece === "boots" && row.bare) || toss(seed, k) < (cold - from) / (to - from))
      ? WORN[piece]
      : 0;
  };
  return [
    one(coats, toss(seed, 1)),
    one(accents, toss(seed, 2)),
    one(leather, toss(seed, 3)),
    on("hat", 4) + on("scarf", 5) + on("gloves", 6) + on("boots", 7) + 16 * Math.floor(toss(seed, 8) * legs.length),
  ];
};
const older = table.olden,
  once = older.people as Record<string, { cut?: string; cold?: string; hat: string | false; shawled?: boolean }>;
/** What somebody wears in the 1890s: which model, and how it is painted. Nobody goes out without a hat and boots. */
export const olden = (id: string, row: Row, cold: number): { model: "old-3" | "old-4"; cut: string } => {
  const own = once[id],
    winter = coated(row, cold);
  return { model: winter ? "old-4" : "old-3", cut: (winter ? (own?.cold ?? "mantle") : own?.cut) ?? "bodice" };
};
/** Coat or blouse, what is worn at the neck, trousers or skirt, and the pieces with the number of the hat's colour. */
export const oldWear = (id: string, row: Row, cold: number, seed: number): Wear => {
  const own = once[id],
    hers = !own?.cut,
    winter = coated(row, cold),
    [from, to] = hers ? older.shawl : older.muffler,
    lower = one(hers ? older.gowns : older.lowers, toss(seed, 2)),
    matched = hers && toss(seed, 6) < older.matched,
    wraps = hers && !own?.shawled ? 0 : (cold - from) / (to - from);
  return [
    matched ? lower : one(hers && !winter ? older.blouses : older.coats, toss(seed, 1)),
    one(older.wraps, toss(seed, 3)),
    lower,
    (own?.hat === false ? 0 : WORN.hat) +
      (toss(seed, 5) < wraps ? WORN.scarf : 0) +
      (winter && toss(seed, 7) < older.gloves + cold * 0.4 ? WORN.gloves : 0) +
      WORN.boots +
      16 * Math.floor(toss(seed, 8) * older.hats.length),
  ];
};
/** In the 1890s a man takes his hat off in a house, a woman keeps hers on. */
export const received = (id: string, [coat, wrap, lower, on]: Wear): Wear => [
  coat,
  wrap,
  lower,
  once[id]?.cut ? on & ~WORN.hat : on,
];
/** What is left of it under a roof: no gloves, and half of the hats and scarves in a pocket. */
export const indoors = ([coat, accent, trousers, on]: Wear, seed: number): Wear => [
  coat,
  accent,
  trousers,
  on & ~(WORN.gloves | (toss(seed, 9) < 0.55 ? WORN.hat : 0) | (toss(seed, 10) < 0.5 ? WORN.scarf : 0)),
];
/** Swimwear is told by a coat below zero: its colour is that of the trunks, and the accent says whether it reaches the chest. The whole body below the head is painted, so no other model is needed. */
export const swimsuit = (colour: number, whole: boolean): Wear => [-1 - colour, whole ? 1 : 0, 0, 0];
/** A T-shirt over what somebody wears anyway, told like swimwear: its colour, whether it has a maple leaf in the other colour, and whether a leaf is painted on both cheeks too. */
export const tee = (colour: number, leafed: boolean, painted: boolean): Wear => [
  -1 - colour,
  2 + (leafed ? 1 : 0) + (painted ? 2 : 0),
  0,
  0,
];
/** The suit that he flies in on 1 July, painted over what he wears: white boots, gloves and belt, and a leaf on the chest. */
export const captain = (colour: number): Wear => [-1 - colour, 7, 0, 0];
const inks = (list: readonly string[]): string =>
    list
      .map(
        (c) =>
          `vec3(${[1, 3, 5].map((k) => ((Number.parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2).toFixed(4)).join()})`,
      )
      .join(),
  LEGS = inks(legs);
/** Added to the pieces somebody wears: 128 for each of the seven steps of an illness, and grey hair. */
export const ILL = 128,
  GREY = 1024,
  /** And one more when the fine face is drawn, so that the old skin under it is not. */ BARE = 2048,
  /** And one more for whoever sits in a bus or a train, where it is dull. */ ABOARD = 4096;
/** Hair of any colour goes grey and keeps its locks. Loose strands have a sheet of their own; the rest is painted round the face, where it is what is dark outside the oval of eyes and mouth, and not the eyeballs in the lower corner. */
const AGED = `if (vGarb > 0.03 && vGarb < 0.1 || vGarb > 0.3 && vGarb < 0.5) {
  const vec3 TONES3 = vec3(0.3, 0.59, 0.11); float light = dot(diffuseColor.rgb, TONES3), lock = light / max(0.004, dot(textureLod(map, vMapUv, 4.0).rgb, TONES3)), share = 1.0; vec2 q = vec2((vMapUv.x - 0.6667) * 3.0, vMapUv.y * 2.0);
  if (vGarb < 0.1) share = q.x < 0.0 || q.y > 1.0 || (q.y > 0.56 && q.x < 0.48) ? 0.0 : (1.0 - smoothstep(0.08, 0.16, light)) * smoothstep(0.9, 1.1, length((q - vec2(0.5, 0.34)) / 0.17));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.41, 0.40, 0.39) * clamp(0.45 + 0.5 * lock, 0.3, 1.5), share);
}`;
const AGED_MODEL = "old";
/** How the hat of this model sits on the brow: 0 a knitted one, 1 one with a brim, 2 a bonnet, 3 the helmet of a skater. As in coats.mjs. */
export const rimOf = (id: string, model: string): number =>
  model.includes(AGED_MODEL)
    ? (table.olden.people as Record<string, { hat?: string | false } | undefined>)[id]?.hat === "bonnet"
      ? 2
      : 1
    : model === "" || model.includes("coat")
      ? 0
      : (table.suits as Record<string, { row: { hat: string | false } } | undefined>)[model]?.row.hat === "helmet"
        ? 3
        : 1;
/** In the 1890s the third colour is that of the skirt or the trousers, the second that of what is worn at the neck. */
const OLDER = `if (uCut > 8.5) { float g = floor(garb + 0.5); if (g == 4.0 || g == 10.0) vDye = dyeOf(wear.z); else if (g == 5.0) vDye = vTwo.rgb; }`;
/** The fringe of a scarf has the place of loose hair on the sheet, but its garb is -1, so it is lit as cloth. */
export const FITTED = `
const vec3 LEGS[${legs.length}] = vec3[${legs.length}](${LEGS});
#ifdef FINE
const float garb = 0.0, puff = 0.0;
#else
attribute float garb; attribute float puff;
#endif
attribute vec4 wear; uniform vec3 uSkull; flat varying float vGarb; flat varying float vIll; flat varying vec3 vDye; flat varying vec4 vTwo; flat varying float vSwim; flat varying float vBare; varying vec2 vRest; bool gone;
${SPOTS}
bool wears(float bit) { return mod(floor(wear.w / bit), 2.0) > 0.5; }
vec3 dyeOf(float packed) { vec3 c = vec3(floor(packed / 65536.0), floor(mod(packed, 65536.0) / 256.0), mod(packed, 256.0)) / 255.0; return pow(c, vec3(2.2)); }
bool hair() { return abs(garb) < 0.5 && uv.x > 0.6667 && uv.y > 0.5 && distance(position, uSkull) < 0.5; }
vec3 combed(vec3 n) { if (!hair()) return n; vec3 d = position - uSkull; return normalize(vec3(d.x, max(d.y, -0.3 * length(d.xz)), d.z)); }
vec3 fitted(vec3 p) {
  vIll = mod(floor(wear.w / ${ILL}.0), 8.0) / 7.0; float g = floor(garb + 0.5); bool hat = wears(1.0);
  gone = (g == 5.0 && !wears(2.0)) || ((g == 6.0 || g == 7.0) && !hat) || (g == 9.0 && !wears(8.0));
  if (g > 12.5) { gone = wears(g < 13.5 ? 8.0 : 1.0); g = 0.0; }
  if (g == 8.0 && !wears(4.0)) g = 0.0;
  vGarb = g > 0.5 ? g : (hair() ? 0.25 : 0.0) + (wears(${GREY}.0) ? hair() ? 0.1 : 0.05 : 0.0); vDye = g < 3.5 ? dyeOf(wear.x) : g < 4.5 ? vec3(0.42, 0.33, 0.24) : g < 7.5 ? dyeOf(wear.y) : g < 9.5 ? dyeOf(wear.z) : LEGS[int(mod(wear.w, ${ILL}.0) / 16.0)];
  vTwo = vec4(dyeOf(wear.y), floor(mod(wear.w, ${ILL}.0) / 16.0)); vBare = wears(${BARE}.0) ? 1.0 : 0.0; vSwim = wear.x < -0.5 ? 1.0 + wear.y : 0.0; vRest = vec2(abs(position.x), position.y / uSkull.y); if (vSwim > 0.5) vDye = dyeOf(-1.0 - wear.x);
  ${PLACED}
#ifdef FINE
  if (kind.x > 0.5) return hat ? pressed(p, uSkull) : p;
#endif
  return hat ? p : uSkull + (p - uSkull) * (1.0 + (g > 3.5 && g < 4.5 ? 0.0 : puff) * 1.5);
}`;
export const HIDDEN = "if (gone) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);";
/** A plain maple leaf, 19 high with its tip at 2 and the end of its stem at 21. */
export const LEAFED = `const vec2 LEAF[14] = vec2[14](vec2(0.00, 2.00), vec2(2.00, 5.00), vec2(4.00, 5.00), vec2(2.37, 9.90), vec2(5.79, 6.00), vec2(6.79, 7.73), vec2(10.39, 7.96), vec2(8.79, 11.19), vec2(9.79, 13.00), vec2(4.00, 16.00), vec2(5.00, 18.00), vec2(1.00, 17.25), vec2(1.00, 21.00), vec2(0.00, 21.00));
bool leafAt(vec2 p) { p.x = abs(p.x); if (p.x > 10.4 || p.y < 2.0 || p.y > 21.0) return false; bool odd = false; for (int k = 0; k < 14; k++) { vec2 a = LEAF[k], b = LEAF[k == 13 ? 0 : k + 1]; if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd; } return odd; }`;
/** The colours of all clothes, by piece and cut. The cuts "duty" (Mounted Police) and "hill" (Parliamentary Protective Service) use the fur piece as a vest: metres from its middle and its lower edge, the back in the lower half. A letter is a set of strokes: top, upper left, upper right, middle, lower left, lower right, bottom, and one down the middle for I. */
export const CLOTH = `
flat varying float vGarb; flat varying float vIll; flat varying vec3 vDye; flat varying vec4 vTwo; flat varying float vSwim; varying vec2 vRest; uniform float uCut;
float seamAt(float d, float w) { float e = max(fwidth(d), 0.0006); return 1.0 - smoothstep(w - e, w + e, abs(d)); }
/** The coat of a horse: its own colour with the hairs of the picture, black below the knee when it is a bay, and a dark muzzle. The tack keeps the colours of the picture. */
vec3 hideOf(vec3 c) {
  if (vGarb > 7.5) return c * 1.6; float light = dot(c, vec3(0.3, 0.59, 0.11));
  if (vGarb > 4.5) return vDye * clamp(light / 0.0075, 0.45, 2.0);
  vec3 coat = vDye * mix(1.0, clamp(light / 0.0125, 0.4, 1.7), 0.75); coat = mix(coat, coat * 0.3, 0.75 * smoothstep(1.68, 1.84, vRest.x));
  return mix(coat, vec3(0.010, 0.008, 0.007), vIll * smoothstep(0.25, 0.8, vRest.y));
}
float quiltAt(vec2 at) { return vGarb < 2.5 && uCut > 0.5 && uCut < 1.5 ? abs(fract(at.y * 2.0 / 0.068) - 0.5) * 2.0 : -1.0; }
${LEAFED}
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
const vec3 NIGHT = vec3(0.010, 0.014, 0.040), WHITE = vec3(0.78, 0.77, 0.74), BUTTON = vec3(0.66, 0.43, 0.10);
vec3 beltAt(vec2 at) { vec2 p = abs(vec2((at.x - 0.5) * 1.05, at.y * 2.0 - 1.0)); float box = max(p.x - 0.031, p.y - 0.023), e = max(fwidth(at.y * 2.0), 0.001); return mix(WHITE, BUTTON * (1.0 - 0.45 * seamAt(box + 0.005, 0.0015)), 1.0 - smoothstep(-e, e, box)); }
float grainAt(vec2 at) { return fract(sin(dot(floor(at), vec2(12.98, 78.23))) * 43758.5); }
vec3 guardAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    c = mix(c, WHITE, seamAt(x - 0.021, 0.0022));
    if (y > 1.10 && y < 1.484) c = mix(BUTTON, c, smoothstep(0.0085, 0.0105, length(vec2(x, mod(y - 1.10, 0.048) - 0.024))));
    float trim = min(max(abs(abs(at.x - 0.5) - 0.25) * 1.05 - 0.034, 1.40 - y), 1.505 - y);
    c = mix(mix(c, NIGHT, 1.0 - smoothstep(-e, e, trim)), WHITE, seamAt(trim + 0.003, 0.0024));
  } else if (vGarb < 2.5) { float cuff = y - 0.86; c = mix(mix(c, NIGHT, smoothstep(-e, e, cuff)), WHITE, seamAt(cuff, 0.006)); }
  else if (vGarb < 3.5) c = beltAt(at);
  else if (vGarb > 6.5 && vGarb < 7.5) { float along = fract(at.x * 34.0) - 0.5; c = BUTTON * (0.3 + 1.0 * smoothstep(0.2, 0.5, length(vec2(along * 1.5, (at.y - 0.5) * 2.4))) * (0.6 + 0.8 * abs(along))); weave = 1.0; }
  else if (vGarb > 5.5 && vGarb < 6.5) { c = vec3(0.007, 0.006, 0.006) + 0.016 * grainAt(vec2(at.x * 170.0, at.y * 26.0 + 9.0 * grainAt(vec2(at.x * 170.0, 3.0)))); weave = 1.0; }
  else if (vGarb > 8.5 && vGarb < 9.5) { c *= 0.55 + 0.45 * smoothstep(0.0, 0.015, at.y); weave = 1.0; }
  else if (vGarb > 9.5 && vGarb < 10.5) { float w = max(fwidth(at.x), 0.002); c = mix(vec3(0.50, 0.010, 0.014), NIGHT, smoothstep(0.016 - w, 0.016 + w, abs(at.x - 0.25))); }
  return c * weave;
}
/** What soldiers work in: plain olive with flat pockets, a dark beret and black boots, and nothing on it that says whose they are. */
vec3 fieldAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, weave = 0.93 + 0.07 * sin(at.x * 900.0) * sin(at.y * 1700.0), blot = 0.90 + 0.10 * sin(at.x * 37.0 + 4.0 * sin(at.y * 21.0)) * sin(at.y * 43.0 + 3.0 * sin(at.x * 19.0));
  if (vGarb < 1.5) { c *= 1.0 - 0.5 * seamAt(x - 0.016, 0.0018); for (float side = -1.0; side < 1.5; side += 2.0) { vec2 q = abs(vec2(x - side * 0.10, y - 1.27)) - vec2(0.062, 0.070); c *= 1.0 - 0.35 * seamAt(max(q.x, q.y), 0.0016); if (max(q.x, q.y) < 0.0) c *= 1.0 - 0.4 * seamAt(y - 1.30, 0.0018); } }
  else if (vGarb < 2.5) c *= 1.0 - 0.35 * seamAt(y - 0.90, 0.003);
  else if (vGarb > 5.5 && vGarb < 6.5) return vec3(0.010, 0.022, 0.014);
  else if (vGarb > 8.5 && vGarb < 9.5) return vec3(0.007);
  else if (vGarb > 9.5 && vGarb < 10.5) c = vDye * 0.92 * (1.0 - 0.35 * seamAt(abs(y - 0.72) - 0.08, 0.002));
  return c * weave * blot;
}
/** Our own check: lines round and down, which go over into their mean where they are finer than a pixel. */
vec3 checkAt(vec2 p, float back) {
  const vec3 CLOTH3 = vec3(0.010, 0.017, 0.030), THIN = vec3(0.30, 0.016, 0.018), PALER3 = vec3(0.17, 0.19, 0.19), GREENS = vec3(0.012, 0.044, 0.034);
  vec2 q = fract(p / 0.095), e = fwidth(p / 0.095); float clear = 1.0 - smoothstep(0.12, 0.4, max(e.x, e.y)); vec3 c = CLOTH3;
  vec2 broad = smoothstep(0.17, 0.20, abs(q - 0.5)); c = mix(c, GREENS, 0.35 * (2.0 - broad.x - broad.y) * clear);
  vec2 red = 1.0 - smoothstep(vec2(0.012), vec2(0.012) + e + 0.006, abs(q - 0.5)), pale = 1.0 - smoothstep(vec2(0.006), vec2(0.006) + e + 0.005, abs(abs(q - 0.5) - 0.36));
  c = mix(c, THIN, clear * 0.75 * max(red.x, red.y)); c = mix(c, PALER3, clear * 0.6 * max(pale.x, pale.y));
  return mix(mix(CLOTH3, THIN, 0.07) + 0.008, c, clear) * mix(1.0, 0.62 + 0.38 * smoothstep(-0.6, 0.7, cos(p.x / 1.3 * 6.2832 * 20.0)), back * clear);
}
vec3 bandAt(vec2 at) {
  const vec3 DARK = vec3(0.008, 0.011, 0.026), GILT = vec3(0.60, 0.40, 0.12), HAIR = vec3(0.62, 0.58, 0.48);
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 1.5) {
    c *= mix(1.0, pocketsAt(x, y), y > 1.0 ? 0.45 : 0.0) * (1.0 - 0.45 * seamAt(x - 0.02, 0.0016));
    if (y > 1.10 && y < 1.48) c = mix(GILT, c, smoothstep(0.0080, 0.0100, length(vec2(x, mod(y - 1.10, 0.076) - 0.038))));
    c = mix(DARK, c, smoothstep(-e, e, max(abs(abs(at.x - 0.5) - 0.25) * 1.05 - 0.028, 1.40 - y))); c = mix(c, DARK, smoothstep(1.500 - e, 1.500 + e, y));
  } else if (vGarb < 2.5) c = mix(c * (1.0 - 0.5 * seamAt(y - 0.86, 0.003)), DARK, smoothstep(0.93 - e, 0.93 + e, y));
  else if (vGarb < 3.5) { vec2 p = abs(vec2(x, y - 1.0)); c = mix(DARK, GILT, seamAt(p.y - 0.017, 0.0045)); float box = max(p.x - 0.034, p.y - 0.026), w = max(fwidth(y), 0.001); c = mix(c, GILT * (1.0 - 0.45 * seamAt(box + 0.006, 0.0015)), 1.0 - smoothstep(-w, w, box)); }
  else if (vGarb < 4.5 && at.y < 0.5) c = checkAt(vec2(at.x * 1.3, y), smoothstep(0.17, 0.2, abs(at.x - 0.5)));
  else if (vGarb < 4.5) {
    float up = at.y * 2.0 - 1.0, side = at.x * 2.0 - 1.0, strand = 0.78 + 0.22 * sin(at.x * 160.0 + 3.0 * sin(up * 5.0)) * sin(at.x * 71.0), w = max(fwidth(up), 0.004);
    c = HAIR * strand; float tail = max(abs(abs(side) - 0.40 - 0.05 * (0.6 - up)) - 0.15 - 0.06 * (0.6 - up), max(0.14 + 0.04 * sin(at.x * 90.0) - up, up - 0.66)); c = mix(vec3(0.010) * strand, c, smoothstep(-w, w, tail));
    float cone = max(abs(abs(side) - 0.38) - 0.10, abs(up - 0.70) - 0.045); c = mix(GILT, c, smoothstep(-w, w, cone));
    float lid = up - 0.82 + 0.10 * side * side; c = mix(c, vec3(0.010), smoothstep(-w, w, lid)); c = mix(c, GILT, seamAt(lid, 0.020)); weave = 1.0;
  }
  else if (vGarb < 5.5) { float in1 = abs(at.x - 0.5); c = mix(DARK, WHITE, smoothstep(0.37, 0.40, in1) * (1.0 - 0.8 * seamAt(in1 - 0.44, 0.008))); }
  else if (vGarb < 6.5) c = vec3(0.007, 0.007, 0.009) * (at.y < 0.06 ? 1.6 : 1.0);
  else if (vGarb < 7.5) { c = vec3(0.42, 0.010, 0.012); weave = 1.0; }
  else if (vGarb > 8.5 && vGarb < 9.5) { float low1 = max(fwidth(at.y), 0.0008); c = mix(vec3(0.006), WHITE * (1.0 - 0.25 * seamAt(at.y - 0.055, 0.0012)), smoothstep(0.026 - low1, 0.026 + low1, at.y)); weave = 1.0; }
  else if (vGarb > 9.5 && vGarb < 10.5) c = DARK * 1.2 * (0.8 + 0.2 * sin(at.x * 260.0));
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
const vec3 HATS[${older.hats.length}] = vec3[${older.hats.length}](${inks(older.hats)}), STRAWS[${older.hats.length}] = vec3[${older.hats.length}](${inks(older.straws)}), LINEN = vec3(0.62, 0.58, 0.49), HORN = vec3(0.018, 0.014, 0.011), GILT = vec3(0.42, 0.27, 0.08);
float knotsAt(vec2 at) { return 0.86 + 0.28 * fract(sin(dot(floor(at * vec2(260.0, 420.0)), vec2(12.98, 78.23))) * 43758.5); }
/** Hats, wraps, gloves and boots of the 1890s, the same for everybody. */
vec3 trimsAt(vec2 at) {
  vec3 c = vDye; int own = int(clamp(vTwo.w + 0.5, 0.0, float(${older.hats.length} - 1)));
  if (vGarb < 5.5) { float edge = min(at.y * 2.0, 1.0); c *= knotsAt(at * 0.6) * (0.86 + 0.14 * smoothstep(0.1, 0.5, abs(fract(at.x * 46.0 + at.y * 22.0) - 0.5))); if (uCut > 13.5) { c = mix(c * 0.55, c, smoothstep(0.045, 0.055, abs(edge - 0.13))); if (edge < 0.05) c *= 0.55 + 0.75 * step(0.5, fract(at.x * 120.0)); } return c; }
  if (vGarb < 6.5) {
    if (at.y < 0.46) { c = STRAWS[own] * (0.86 + 0.14 * sin(at.y * 900.0)); return at.y > 0.27 && at.y < 0.405 ? vTwo.rgb * 0.8 : c; }
    c = HATS[own];
    if (at.y < 0.70) return c * (at.y > 0.552 && at.y < 0.592 ? 0.35 : 1.0);
    if (at.y < 0.90) return c * (0.7 + 0.3 * smoothstep(0.0, 0.5, abs(fract(at.x * (at.y < 0.755 ? 38.0 : 14.0)) - 0.5) * 2.0)) * (at.y < 0.755 ? 1.7 : 1.0);
    return c * knotsAt(at) * (at.y > 0.95 ? 0.75 : 1.0 - 0.45 * seamAt(fract(at.x * 8.0) - 0.5, 0.012));
  }
  if (vGarb < 7.5) return c * 0.9;
  if (vGarb < 8.5) return vec3(0.040, 0.024, 0.014);
  return vec3(0.0085, 0.0070, 0.0062) * (0.7 + 0.6 * smoothstep(0.0, 0.03, at.y));
}
/** Coats, waistcoats and trousers. The coat falls open over the waistcoat, and that over the shirt; the last buttons close when it is cold. */
vec3 suitAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, side = abs(x), y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = knotsAt(at);
  bool work = uCut > 9.5 && uCut < 10.5, frock = uCut > 10.5 && uCut < 11.5, today = uCut > 15.5, closed = uCut > 11.5 && !today; float back = step(0.25, abs(at.x - 0.5));
  if (vGarb < 1.5) {
    float foot = closed ? 1.375 : work ? 1.29 : frock ? 1.17 : 1.205, open = side - (closed ? 0.40 : work ? 0.42 : 0.31) * (y - foot) - 0.9 * max(0.0, y - 1.47);
    if (back > 0.5) return c * weave * (1.0 - 0.35 * seamAt(abs(at.x - 0.5) - 0.5, 0.002) - (work ? 0.5 * seamAt(y - 1.06, 0.004) : 0.0)) * (work ? 0.7 : 1.0);
    float lapel = open - 0.056 * smoothstep(foot, foot + 0.14, y), first = foot - 0.025, last = work ? 0.96 : frock ? 1.02 : closed ? 0.98 : 0.98, gap = closed ? 0.125 : work ? 0.062 : 0.095;
    if (y < foot) c *= 1.0 - 0.5 * seamAt(x - (closed || frock ? 0.085 : 0.018), 0.0018);
    if (y < first && y > last) { vec2 b = vec2(closed || frock ? side - 0.055 : x, mod(first - y, gap) - gap * 0.5); c = mix(HORN, c, smoothstep(0.0085, 0.0110, length(b))); }
    if (!work) { float flap = max(abs(side - 0.112) - 0.062, abs(y - 0.93) - 0.024); c *= 1.0 - 0.45 * seamAt(flap, 0.0022); if (frock) c *= 1.0 - 0.4 * seamAt(y - 1.07, 0.0025); }
    if (y > foot) {
      if (!work) c *= 1.0 - 0.5 * max(seamAt(lapel, 0.0022), lapel < 0.0 && open > 0.012 ? seamAt(y - 1.425 + 0.55 * (side - 0.05), 0.002) : 0.0);
      float shirt = side - 0.40 * (y - 1.33) - 0.6 * max(0.0, y - 1.47), knot = today ? side - 0.034 + 0.05 * max(0.0, y - 1.20) : side - 0.017 - 0.05 * max(0.0, y - 1.45); vec3 vest = mix(c, vTwo.rgb, 0.10) * 0.72; vest = mix(HORN * 2.2, vest, smoothstep(0.0055, 0.0075, length(vec2(x, mod(y - 1.20, 0.05) - 0.025))));
      vec3 white = LINEN * (1.0 - 0.3 * seamAt(y - 1.502, 0.002)), under = work ? mix(vTwo.rgb, white, smoothstep(-e, e, abs(y - 1.475) - 0.03)) : mix(vTwo.rgb * 0.8, white, max(smoothstep(-e, e, knot), smoothstep(-e, e, y - 1.512)));
      if (!work && !closed && !today) under = mix(under, vest, smoothstep(-e, e, shirt));
      c = mix(under, c, smoothstep(-e, e, open));
    }
    return c * weave;
  }
  if (vGarb < 2.5) return work ? LINEN * mix(0.80, 0.94, smoothstep(0.1, 0.3, abs(fract(at.x * 26.0) - 0.5))) * (1.0 - 0.35 * seamAt(y - 0.93, 0.006)) : y > 0.972 && !closed ? LINEN : c * weave * (1.0 - 0.4 * seamAt(y - 0.90, 0.004));
  if (vGarb > 9.5) return c * weave * (today ? 1.0 : 0.80 + 0.20 * smoothstep(0.06, 0.14, abs(fract(at.x * 22.0) - 0.5))) * mix(0.75, 1.0, smoothstep(0.0, 0.18, at.y));
  return trimsAt(at);
}
/** Blouses, jackets and long skirts; some wear a white apron over them. */
vec3 gownAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 0.92, side = abs(x), y = at.y * 2.0, e = max(fwidth(y), 0.001), weave = 0.93 + 0.14 * fract(sin(dot(floor(at * vec2(300.0, 520.0)), vec2(12.98, 78.23))) * 43758.5); bool cold = uCut > 14.5; float front = 1.0 - step(0.25, abs(at.x - 0.5));
  if (vGarb < 1.5) {
    if (cold) {
      if (front > 0.5) { c *= 1.0 - 0.5 * seamAt(x - 0.05, 0.002); if (y > 0.84 && y < 1.40) c = mix(HORN, c, smoothstep(0.0095, 0.0120, length(vec2(x - 0.025, mod(y - 0.84, 0.112) - 0.056)))); }
      c *= 1.0 - 0.4 * max(seamAt(y - 0.735, 0.0025), seamAt(y - 0.765, 0.0025)); if (y > 1.445) c = vTwo.rgb * 0.35 * (0.8 + 0.5 * grainAt(at * vec2(220.0, 260.0)));
      return c * weave;
    }
    float yoke = 1.375 - 0.05 * cos(at.x * 12.566);
    if (y < yoke) c *= 1.0 - 0.22 * smoothstep(0.55, 0.95, abs(fract(side / 0.024) - 0.5) * 2.0) * front; c *= 1.0 - 0.4 * seamAt(y - yoke, 0.0022);
    if (front > 0.5 && y > 1.13 && y < 1.485) c = mix(vTwo.rgb * 0.5, c, smoothstep(0.0045, 0.0062, length(vec2(x, mod(y - 1.13, 0.042) - 0.021))));
    if (y > 1.488) { c = mix(c, vTwo.rgb, 0.75); if (length(vec2(x, y - 1.505)) < 0.011) c = GILT; }
    return c * weave;
  }
  if (vGarb < 2.5) return (y > 0.958 && !cold ? LINEN : c * (1.0 - 0.4 * seamAt(y - 0.90, 0.004)) * (1.0 - 0.20 * smoothstep(0.45, 0.20, y) * (0.5 + 0.5 * sin(at.x * 62.8)))) * weave;
  if (vGarb < 3.5) return abs(x) < 0.022 && abs(y - 1.0) < 0.02 ? GILT : HORN * 1.4;
  if (vGarb < 4.5) {
    c *= 0.84 + 0.16 * cos(at.x * 62.8); c *= 1.0 - 0.35 * max(seamAt(y - 0.16, 0.004), seamAt(y - 0.20, 0.004)); c = mix(vec3(0.07, 0.055, 0.04), c, 0.55 + 0.45 * smoothstep(0.07, 0.17, y));
    if (!cold && vTwo.w > 5.5) { float hem = max(abs(at.x - 0.5) - 0.135, 0.30 - y); c = mix(LINEN * (0.88 + 0.12 * cos(at.x * 62.8)) * (1.0 - 0.25 * seamAt(y - 0.36, 0.004)), c, smoothstep(-0.003, 0.003, hem)); }
    return c * weave;
  }
  return trimsAt(at);
}
/** High-visibility clothes: "bright" is a winter coat all over, "vest" a vest over a shirt. Silver bands with a yellow edge go round the chest and over the shoulders. */
vec3 bandedAt(vec3 c, float off, float soft) { const vec3 SILVER = vec3(0.60, 0.62, 0.63), EDGE = vec3(0.62, 0.80, 0.03); c = mix(EDGE, c, smoothstep(0.034 - soft, 0.034 + soft, off)); return mix(SILVER, c, smoothstep(0.022 - soft, 0.022 + soft, off)); }
vec3 brightAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, mid = min(abs(x), 0.525 - abs(x)), weave = 0.96 + 0.04 * sin(at.x * 900.0) * sin(at.y * 1700.0), soft = max(fwidth(y), 0.0015);
  if (uCut > 17.5) {
    if (vGarb < 1.5) { if (y < 1.06) return vec3(0.013, 0.016, 0.028) * weave * (1.0 - 0.4 * seamAt(x, 0.0016)); return c * weave * (1.0 - 0.35 * seamAt(x, 0.0016)); }
    if (vGarb > 2.5 && vGarb < 3.5) return vec3(0.008);
    if (vGarb > 3.5 && vGarb < 4.5) { bool back = at.y < 0.45; float h = back ? at.y : at.y - 0.5, edge = max(fwidth(h), fwidth(x)); c = bandedAt(vTwo.rgb, min(abs(h - 0.075), h > 0.075 ? abs(abs(x) - 0.105) : 9.0), edge); return back ? c : c * (1.0 - 0.55 * seamAt(x, 0.002)); }
    return c * weave;
  }
  if (vGarb < 1.5) { c = bandedAt(c, min(abs(y - 1.05), y > 1.05 ? abs(mid - 0.125) : 9.0), soft); return c * weave * (1.0 - 0.5 * seamAt(x, 0.004)); }
  if (vGarb < 2.5) return bandedAt(c, abs(y - 1.12), soft) * weave;
  if (vGarb > 5.5 && vGarb < 6.5) c *= 0.78 + 0.22 * smoothstep(0.1, 0.45, abs(fract(at.x * 44.0) - 0.5)) - 0.25 * seamAt(at.y - 0.18, 0.012);
  return c * weave;
}
/** A jersey with two bands at the hem and on the sleeves, a plain leaf in front and a number behind, padded breeches, and socks with the same bands. The number has three digits, which nobody's has. */
float bandsAt(float d) { float e = max(fwidth(d), 0.0008); return max(1.0 - smoothstep(0.020 - e, 0.020 + e, abs(d - 0.034)), 1.0 - smoothstep(0.009 - e, 0.009 + e, abs(d + 0.012))); }
/** Stripes all the way round, in three colours: the accent, black, and white between them. */
vec3 stripesAt(float y) { float k = fract(y / 0.27), e = max(fwidth(y) / 0.27, 0.002); vec3 dark = vec3(0.010, 0.010, 0.012), c = mix(vTwo.rgb, vDye, smoothstep(0.30 - e, 0.30 + e, k)); c = mix(c, dark, smoothstep(0.40 - e, 0.40 + e, k)); c = mix(c, vDye, smoothstep(0.90 - e, 0.90 + e, k)); return mix(c, vTwo.rgb, smoothstep(1.0 - e, 1.0, k)); }
vec3 hockeyAt(vec2 at) {
  const vec3 PADS = vec3(0.011, 0.013, 0.014); vec3 c = vDye, pale = vTwo.rgb; float x = (at.x - 0.5) * 1.05, back = (fract(at.x + 0.5) - 0.5) * 1.05, y = at.y * 2.0, soft = max(fwidth(y), fwidth(x)), weave = 0.93 + 0.07 * sin(at.x * 760.0) * sin(at.y * 1500.0);
  if (vGarb < 1.5) {
    bool ringed = uCut > 23.5; if (ringed) { c = stripesAt(y); pale = vDye; } else c = mix(c, pale, bandsAt(y - 0.86));
    if (ringed && abs(at.x - 0.5) < 0.25) { float disc = length(vec2(x, y - 1.225)); c = mix(vDye, c, smoothstep(0.118 - soft, 0.118 + soft, disc)); if (leafAt(vec2(x * 108.0, 11.5 - (y - 1.225) * 108.0))) c = vTwo.rgb; }
    else if (leafAt(vec2(x * 92.0, 11.5 - (y - 1.225) * 92.0))) c = pale;
    vec2 p = vec2(back, y - 1.13) / 0.21 + vec2(0.92, 0.0); float d = letterAt(p, 123); d = min(d, letterAt(p - vec2(0.50, 0.0), 128)); d = min(d, letterAt(p - vec2(1.02, 0.0), 109)); float w = max(soft / 0.21, 0.01);
    if (abs(at.x - 0.5) > 0.25) c = mix(c, pale, 1.0 - smoothstep(0.085 - w, 0.085 + w, d));
    if (y > 1.50) c = pale; else c *= 1.0 - 0.35 * seamAt(y - 1.50, 0.002);
    return c * weave;
  }
  if (vGarb < 2.5) return (uCut > 23.5 ? stripesAt(y) : mix(c, pale, bandsAt(y * 0.5 - 0.30))) * weave;
  if (vGarb > 5.5 && vGarb < 6.5) return pale * (at.y < 0.05 ? 0.25 : 1.0) * (1.0 - 0.75 * smoothstep(0.62, 0.8, abs(fract(at.x * 12.0) - 0.5) * 2.0) * step(0.34, at.y) * step(at.y, 0.62));
  if (vGarb > 7.5 && vGarb < 8.5) return mix(c, pale, 1.0 - smoothstep(0.10, 0.12, abs(at.y - 0.40))) * (0.75 + 0.25 * smoothstep(0.1, 0.25, abs(fract(at.y * 26.0) - 0.5)));
  if (vGarb > 8.5 && vGarb < 9.5) return y < 0.026 ? vec3(0.62) : PADS * 1.6;
  if (vGarb > 9.5 && vGarb < 10.5) { if (y > 0.5) return PADS * weave * (1.0 - 0.4 * seamAt(y - 0.53, 0.003)); return mix(c, pale, bandsAt(y - 0.31)) * (0.86 + 0.14 * sin(at.x * 420.0)); }
  return c * weave;
}
/** The tactical unit: one dark cloth, a black vest with the word that is the same in both languages, a plain helmet, and no crest. */
vec3 tacticalAt(vec2 at) {
  const vec3 HIDE = vec3(0.0075), VEST = vec3(0.0105, 0.0115, 0.0125), PALE = vec3(0.50, 0.51, 0.50);
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0);
  if (vGarb < 2.5) return c * weave * (1.0 - 0.4 * seamAt(vGarb < 1.5 ? x : y - 0.90, 0.002));
  if (vGarb < 3.5) return HIDE * (at.y > 0.7 ? 1.25 : 1.0);
  if (vGarb < 4.5) {
    bool back = at.y < 0.45; float h = back ? at.y : at.y - 0.5, soft = max(fwidth(h), fwidth(x)), row = (h - 0.031) / 0.040, web = abs(fract(row) - 0.5) * 0.040; c = VEST;
    if (h > 0.012 && h < 0.170 && row > 0.0 && row < 3.0) c *= 1.0 - 0.35 * (1.0 - smoothstep(0.0125 - soft, 0.0125 + soft, web));
    c *= 1.0 - 0.5 * max(seamAt(h - 0.009, 0.0014), seamAt(h - 0.172, 0.0018));
    return mix(c, PALE, wordAt(vec2(x, h - (back ? 0.232 : 0.226)), back ? 0.056 : 0.036, false, soft)) * weave;
  }
  if (vGarb > 5.5 && vGarb < 6.5) return c * (at.y < 0.1 ? 0.5 : 0.8) * (1.0 - 0.4 * seamAt(at.y - 0.24, 0.012));
  if (vGarb > 7.5 && vGarb < 9.5) return HIDE;
  return c * weave;
}
/** What a firefighter goes into a house with: heavy cloth of one colour with silver bands round the coat, the sleeves and the legs, and a helmet with a brim. */
vec3 turnoutAt(vec2 at) {
  vec3 c = vDye; float x = (at.x - 0.5) * 1.05, y = at.y * 2.0, weave = 0.95 + 0.05 * sin(at.x * 900.0) * sin(at.y * 1700.0), soft = max(fwidth(y), 0.0015);
  if (vGarb < 1.5) {
    c *= 1.0 - 0.5 * seamAt(abs(x) - 0.03, 0.002); vec2 low = abs(vec2(abs(x) - 0.13, y - 0.92)); c *= 1.0 - 0.45 * seamAt(max(low.x - 0.065, low.y - 0.075), 0.002);
    if (y > 0.86 && y < 1.44) { float hook = max(abs(x) - 0.026, abs(mod(y, 0.14) - 0.07) - 0.008); if (hook < 0.0) c = vec3(0.30, 0.31, 0.32); }
    if (y > 1.47) c = vec3(0.012);
    return bandedAt(c, min(abs(y - 0.76), abs(y - 1.17)), soft) * weave;
  }
  if (vGarb < 2.5) return bandedAt(c, min(abs(y - 0.62), abs(y - 1.02)), soft) * weave;
  if (vGarb > 5.5 && vGarb < 6.5) return vDye * (at.y > 0.24 ? 1.0 : 0.85) * (1.0 - 0.35 * seamAt(at.y - 0.3, 0.02));
  if (vGarb > 6.5 && vGarb < 7.5) return max(abs(at.x - 0.5) * 2.0, abs(at.y - 0.5) * 2.0) > 0.74 ? vec3(0.42, 0.44, 0.45) : vec3(0.014);
  if (vGarb > 7.5 && vGarb < 8.5) return vDye * (0.8 + 0.2 * grainAt(at * 300.0));
  if (vGarb > 8.5 && vGarb < 9.5) return y < 0.03 ? vec3(0.45, 0.36, 0.02) : vec3(0.010);
  if (vGarb > 9.5 && vGarb < 10.5) return bandedAt(c, abs(y - 0.33), soft) * weave;
  return c * weave;
}
vec3 clothAt(vec2 at) {
  if (uCut > 23.5) return hockeyAt(at);
  if (uCut > 22.5) return fieldAt(at);
  if (uCut > 21.5) return bandAt(at);
  if (uCut > 20.5) return tacticalAt(at);
  if (uCut > 19.5) return turnoutAt(at);
  if (uCut > 18.5) return hockeyAt(at);
  if (uCut > 16.5) return brightAt(at);
  if (uCut > 15.5) return suitAt(at);
  if (uCut > 13.5) return gownAt(at);
  if (uCut > 8.5) return suitAt(at);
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
/** The library gives all its skin too much orange. Whatever has the hue of skin gets more blue and a little more green, and stays as light as it was: by its hue, so that face, neck and hands change together. Brown eyes have that hue too and keep theirs. */
export const PALE = `vec3 paler(vec3 c) { float wide = c.r - c.b, hue = (c.g - c.b) / max(wide, 0.0001), much = ${heads.paler.toFixed(3)} * smoothstep(0.02, 0.14, hue) * (1.0 - smoothstep(0.45, 0.7, hue)) * smoothstep(0.25, 0.5, wide / max(c.r, 0.001)); vec3 to = c * exp2(much * vec3(0.0, 0.35, 1.0)); const vec3 L = vec3(0.2126, 0.7152, 0.0722); return to * dot(c, L) / max(dot(to, L), 0.0001); }`;
const PALER =
  "bool sees = false;\n#ifdef FINE\nsees = vKind > 1.5;\n#endif\nif (vGarb < 0.5 && !sees) diffuseColor.rgb = paler(diffuseColor.rgb);";
/** The head keeps the right third of the picture, the body the rest. Skin takes the tone of the cheek and the folds of the cloth that was there. */
const SWIM = `if (vSwim > 7.5 && vGarb < 0.1 && vMapUv.x < 0.6667) {
  float x = vRest.x, y = vRest.y * 1.65, soft1 = fwidth(y) + 0.003, sleeve = (x - 0.21) * 0.72 - (y - 1.43) * 0.69; bool arm1 = x > 0.24 && y > 0.70; vec3 around1 = textureLod(map, vMapUv, 5.0).rgb, dye = vDye; float fold = clamp(dot(diffuseColor.rgb, vec3(0.33)) / max(dot(around1, vec3(0.33)), 0.01), 0.72, 1.2);
  const vec3 PALE1 = vec3(0.80, 0.79, 0.76); if (arm1) dye = mix(dye, PALE1, smoothstep(0.30 - soft1, 0.30 + soft1, sleeve)); else { dye = mix(dye, PALE1, 1.0 - smoothstep(0.40 - soft1, 0.40 + soft1, y + 0.10 * x)); float belt1 = abs(y - 0.985); dye = mix(dye, PALE1, 1.0 - smoothstep(0.026 - soft1, 0.026 + soft1, belt1)); if (x < 0.17 && leafAt(vec2(x * 62.0, 11.5 - (y - 1.255) * 62.0))) dye = PALE1; }
  float neck1 = (1.0 - smoothstep(0.075, 0.083, x)) * smoothstep(1.495 - soft1, 1.495 + soft1, y + 0.35 * x); diffuseColor.rgb = mix(dye * (0.55 + 0.45 * fold), diffuseColor.rgb, neck1);
} else if (vSwim > 2.5 && vGarb < 0.1) {
  if (vMapUv.x < 0.6667) {
    float x = vRest.x, y = vRest.y * 1.65, soft1 = fwidth(y) + 0.003, sleeve = (x - 0.21) * 0.72 - (y - 1.43) * 0.69, on1 = smoothstep(0.90 - soft1, 0.90 + soft1, y) * (x < 0.26 ? 1.0 : 1.0 - smoothstep(0.23 - soft1, 0.23 + soft1, sleeve)) * (1.0 - (1.0 - smoothstep(0.080, 0.088, x)) * smoothstep(1.455 - soft1, 1.455 + soft1, y + 0.35 * x));
    vec3 around1 = textureLod(map, vMapUv, 5.0).rgb, dye = vDye; float fold = clamp(dot(diffuseColor.rgb, vec3(0.33)) / max(dot(around1, vec3(0.33)), 0.01), 0.72, 1.2);
    if (mod(vSwim, 2.0) < 0.5 && x < 0.13 && leafAt(vec2(x * 78.0, 11.5 - (y - 1.24) * 78.0))) dye = vDye.g > 0.4 ? vec3(0.50, 0.010, 0.016) : vec3(0.80, 0.79, 0.76);
    diffuseColor.rgb = mix(diffuseColor.rgb, dye * (0.55 + 0.45 * fold), on1);
  } else if (vSwim > 4.5) { vec2 cheek1 = (vMapUv - vec2(0.66667, 0.0)) * vec2(3.0, 2.0); if (cheek1.y < 0.6 && leafAt(vec2((abs(cheek1.x - 0.5) - 0.095) * 330.0, 11.5 + (cheek1.y - 0.40) * 300.0))) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.012, 0.018), 0.85); }
} else if (vSwim > 0.5 && vGarb < 0.1 && vMapUv.x < 0.6667) {
  vec3 cheek = paler(textureLod(map, vec2(0.835, 0.235), 5.0).rgb), around1 = textureLod(map, vMapUv, 5.0).rgb; float fold = clamp(dot(diffuseColor.rgb, vec3(0.33)) / max(dot(around1, vec3(0.33)), 0.01), 0.80, 1.15), soft1 = fwidth(vRest.y) + 0.003, wide1 = fwidth(vRest.x) + 0.004;
  float trunks = smoothstep(0.375 - soft1, 0.375 + soft1, vRest.y) * (1.0 - smoothstep(0.605 - soft1, 0.605 + soft1, vRest.y)), whole = smoothstep(0.505 - soft1, 0.505 + soft1, vRest.y + vRest.x * -0.25) * (1.0 - smoothstep(0.80 - soft1, 0.80 + soft1, vRest.y)) * (1.0 - smoothstep(0.185 - wide1, 0.185 + wide1, vRest.x)), on1 = vSwim > 1.5 ? whole : trunks * (1.0 - smoothstep(0.29, 0.30, vRest.x));
  diffuseColor = vec4(mix(cheek * fold, vDye * (0.7 + 0.3 * fold), on1), 1.0);
}`;
const dressed = new Set<{ needsUpdate: boolean }>(),
  /** The cut of an animal. What is ill in a person is in a horse how dark its legs are, so it always reads that number and no plague changes it. */ HIDE = 8;
let plague = false;
/** From now on somebody may be ill: the paint of the dead goes into every program. Until then nobody pays for it. */
export const plagued = (): void => {
  if (!plague) {
    plague = true;
    for (const m of dressed) m.needsUpdate = true;
  }
};
/** What sets one program for people apart from the next: its cut, and whether there is a plague. */
export const sewn = (cut: number): string => (cut === HIDE ? `${cut}` : `${cut}${plague}`);
/** A program knows only the cut it is for. With all two dozen in it, whoever stood close cost the chip four times as much (75 ms a frame against 18 with 80 people at a concert). */
export const tailored = (
  s: { vertexShader: string; fragmentShader: string },
  cut: number,
  material: { needsUpdate: boolean },
): void => {
  if (cut !== HIDE) dressed.add(material);
  const own = (code: string): string => code.replace("uniform float uCut;", `const float uCut = ${cut.toFixed(1)};`);
  s.vertexShader = own(s.vertexShader);
  s.fragmentShader = own(s.fragmentShader);
  if (!plague && cut !== HIDE)
    s.fragmentShader = s.fragmentShader.replace("flat varying float vIll;", "const float vIll = 0.0;");
};
export const clad = (s: { vertexShader: string; fragmentShader: string }, flat: boolean): void => {
  s.vertexShader = s.vertexShader
    .replace("#include <project_vertex>", `#include <project_vertex>\n${OLDER}\n${EYED}\n${HIDDEN}`)
    .replace(/mat3\(pose\) \* (normal|lies)/, "mat3(pose) * combed($1)");
  if (!flat)
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${PALE}\n${CLOTH}`)
      .replace("#include <uv_pars_fragment>", `#include <uv_pars_fragment>\n${DEAD}`)
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nif (uCut > 7.5 && uCut < 8.5) diffuseColor.rgb = hideOf(diffuseColor.rgb);\nelse if (vGarb > 0.5) diffuseColor = vec4(clothAt(vMapUv), 1.0);\n" +
          `${AGED}\n${PALER}\n${DIES}\n${SWIM}`,
      )
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${SHINES}`)
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nif (vGarb > 0.1 && vGarb < 0.5) normal = normalize(vNormal);\nif (vGarb > 0.5) { float quilt = quiltAt(vMapUv); if (quilt >= 0.0) normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * (fract(vMapUv.y * 2.0 / 0.068) - 0.5) * 0.9); }",
      );
};
