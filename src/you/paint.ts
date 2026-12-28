import { float, Fn, If, mix, smoothstep, step, texture, uniform, uniformArray, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { brush } from "../draw/blocks/brush.ts";
import { spare, tablet } from "../detail/settings";
import { GAP, OVAL } from "./join.ts";
import rows from "./parts.json" with { type: "json" };
import type { Inks } from "./inks.ts";

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type F = Node<"float">;
type Map = ReturnType<typeof texture<"vec4">>;
type Pane = readonly [wide: number, tall: number, x: number, y: number, w: number, h: number];
const WIDE = 3072,
  TALL = 1024,
  FINE = 1024,
  {
    cells,
    neck: [HIGH, LOW],
    face: FACE,
    iris: IRIS,
    cut: CUT,
    columns,
  } = rows,
  span = (a: number, b: number): number => Math.round(b * FINE) - Math.round(a * FINE),
  FX = span(FACE[0], FACE[2]),
  FY = span(FACE[1], FACE[3]),
  EYE = Math.round(2 * IRIS[2] * FINE),
  STRIP = Math.round(LOW * 512) - Math.round(HIGH * 512),
  FACES = 2 * FX + EYE,
  HEAD = FINE + 512,
  LONG = 2 * FINE + 512,
  BODY = [HEAD, FINE + STRIP] as const,
  LIGHT = vec3(0.3, 0.59, 0.11);
export const FILES = ["face", "hair", "top", "trousers", "iris", "beard"] as const;
export type Pictures = Record<(typeof FILES)[number], THREE.Texture>;
const LIST = { cheeks: 3, palms: 2, meets: columns };
const inkwell = () => ({
  maps: Object.fromEntries(FILES.map((k) => [k, texture(new THREE.Texture())])) as unknown as Record<
    (typeof FILES)[number],
    Map
  >,
  skin: uniform(new THREE.Vector3()),
  hair: uniform(new THREE.Vector3()),
  locks: uniform(new THREE.Vector3()),
  top: uniform(new THREE.Vector4()),
  trousers: uniform(new THREE.Vector4()),
  cloth: uniform(new THREE.Vector4()),
  was: uniform(new THREE.Vector3()),
  eyes: uniform(new THREE.Vector2()),
  dyes: uniform(0),
  hers: uniform(0),
  covers: uniform(0),
  lists: Object.fromEntries(
    Object.entries(LIST).map(([k, n]) => [k, Array.from({ length: n }, () => new THREE.Vector3())]),
  ) as Record<keyof typeof LIST, THREE.Vector3[]>,
});
type Ink = ReturnType<typeof inkwell>;
const at0 = (map: Map, at: unknown, level = 0): V3 =>
    (map.sample(at as V2).level(float(level)) as unknown as V4).rgb as unknown as V3,
  read = (map: Map, [wide, tall, x, y, w, h]: Pane, at: V2): V3 => {
    const rim = vec2(0.5 / w, 0.5 / h);
    return at0(
      map,
      at
        .clamp(rim, rim.oneMinus())
        .mul(vec2(w / wide, h / tall))
        .add(vec2(x / wide, y / tall)),
    );
  },
  grey = (c: V3): F =>
    c.g.lessThanEqual(0.0031308).select(
      c.g.mul(12.92),
      c.g
        .pow(1 / 2.4)
        .mul(1.055)
        .sub(0.055),
    ) as F,
  over = (c: V3, was: V3): V3 => c.div(was.max(vec3(0.003))).clamp(0, 4) as unknown as V3,
  dyed = (c: V3, was: F, ink: V3): V3 =>
    ink.mul(c.dot(LIGHT).div(was.max(0.002)).clamp(0, 2.4).pow(0.9)) as unknown as V3,
  combed = (c: V3, was: F, ink: V3): V3 => {
    const l = c.dot(LIGHT),
      own = ink.dot(LIGHT),
      soft = smoothstep(0.03, 0.3, own.sub(was)).mul(-0.5).add(0.85),
      most = l.sub(was).max(0).div(own.max(0.004)).add(1);
    return ink.mul(l.div(was.max(0.002)).clamp(0, 2.4).pow(soft).min(most)) as unknown as V3;
  };
const painting = (ink: Ink) => {
  const { maps, skin, hair, locks, cloth, was, eyes, dyes, hers, covers } = ink,
    cheeks = uniformArray(ink.lists.cheeks, "vec3"),
    palms = uniformArray(ink.lists.palms, "vec3"),
    meets = uniformArray(ink.lists.meets, "vec3"),
    across = was.z.greaterThan(0).select(float(LONG), float(HEAD)),
    one = (list: typeof cheeks, k: unknown): V3 => list.element(k as number) as unknown as V3,
    skinOf = (c: V3, from: V3): V3 => skin.mul(over(c, from).pow(vec3(0.92))) as unknown as V3,
    woven = (c: V3): V3 => cloth.w.greaterThan(0).select(dyed(c, cloth.w as F, cloth.rgb as unknown as V3), c) as V3,
    dye = (c: V3, from: F): V3 => dyes.greaterThan(0.5).select(combed(c, from, hair as unknown as V3), c) as V3;
  const bodyAt = (map: Map, at: V2, palm: V3, tint: typeof ink.top, side: number): V3 => {
    const c = read(map, [...BODY, 0, 0, FINE, FINE], at),
      worn = grey(read(map, [...BODY, FINE, 0, 512, 512], at))
        .sub(0.5)
        .mul(2 * side)
        .clamp(0, 1),
      bare = grey(read(map, [...BODY, FINE, 512, 512, 512], at)),
      k = over(c, palm),
      calm = mix(k, k.sub(1).mul(0.45).add(1), step(vec3(1), k)),
      shown = tint.w.greaterThan(0).select(mix(c, dyed(c, tint.w as F, tint.rgb as unknown as V3), worn), c);
    return mix(shown, skin.mul(calm.pow(vec3(0.92))), bare) as unknown as V3;
  };
  const strip = (at: V2, low: number): V3 =>
    at0(
      maps.hair,
      vec2(
        at.x
          .clamp(0, 1)
          .mul(510)
          .add(FINE + 1)
          .div(across),
        at.y.clamp(0.0015, 0.9985).mul(0.5).add(low),
      ),
    );
  const headAt = (at: V2): V3 => {
    const raw = at0(maps.hair, at.clamp(0.0005, 0.9995).mul(vec2(float(FINE).div(across), 1)), 0.5),
      shares = grey(strip(at, 0)),
      wound = covers
        .lessThan(0.5)
        .or(covers.greaterThan(2.5))
        .select(float(0), covers.lessThan(1.5).select(shares, grey(strip(at, 0.5)))),
      c = mix(raw, woven(raw), wound) as unknown as V3,
      lock = wound.greaterThan(0).and(covers.lessThan(1.5)).select(float(0), shares),
      round = at.sub(vec2(IRIS[0], IRIS[1])).length(),
      iris = read(
        maps.iris,
        [FACES, FY, 2 * FX, 0, EYE, EYE],
        at.sub(vec2(IRIS[0] - IRIS[2], IRIS[1] - IRIS[2])).div(2 * IRIS[2]) as unknown as V2,
      ).mul(eyes.y, mix(1, smoothstep(0.017, 0.022, round).oneMinus().mul(-0.4).add(0.95), eyes.x)),
      eyed = mix(c, iris, smoothstep(IRIS[2] * 0.86, IRIS[2] * 0.98, round).oneMinus()),
      inside = at.sub(vec2(FACE[0], FACE[1])).div(vec2(FACE[2] - FACE[0], FACE[3] - FACE[1])) as unknown as V2,
      own = smoothstep(0.72, 1, at.sub(vec2(OVAL[0], OVAL[1])).div(vec2(OVAL[2], OVAL[3])).length()).oneMinus(),
      cheek = one(cheeks, 1),
      face = skinOf(read(maps.face, [FACES, FY, 0, 0, FX, FY], inside), one(cheeks, 0)),
      flesh = mix(skinOf(c, cheek), face, own),
      strands = c
        .sub(cheek.mul(lock.oneMinus()))
        .div(lock.max(0.2))
        .clamp(vec3(0), c)
        .max(c.min(locks.mul(0.7))) as unknown as V3,
      haired = mix(flesh, dye(strands, was.x as F), lock),
      beard = read(maps.beard, [FACES, FY, 0, 0, FX, FY], inside),
      thick = grey(read(maps.beard, [FACES, FY, FX, 0, FX, FY], inside)),
      bearded = mix(haired, dye(beard, was.y as F), own.mul(thick).mul(step(1e-6, was.y))),
      eyeball = at.x.lessThan(0.17).and(at.y.greaterThan(0.62)).or(round.lessThan(0.066));
    return wound.greaterThan(0.99).select(woven(raw), eyeball.select(eyed, bearded)) as V3;
  };
  const neckAt = (at: V2): V3 => {
    const cut = mix(CUT[1], CUT[0], hers).add(smoothstep(0.12, 0.42, at.x.sub(0.5).abs().mul(-2).add(1)).mul(CUT[2])),
      d = at.y.sub(cut),
      x = at.x
        .mul(columns)
        .sub(0.5)
        .clamp(0, columns - 1.001),
      k = x.floor().toInt(),
      meeting = mix(one(meets, k), one(meets, k.add(1)), x.fract()),
      low = skinOf(
        read(maps.top, [...BODY, 0, FINE, 512, STRIP], vec2(at.x, at.y.sub(HIGH).div(LOW - HIGH)) as unknown as V2),
        one(cheeks, 2),
      ).mul(mix(vec3(1), meeting, smoothstep(0, 0.14, d).oneMinus())),
      joined = mix(headAt(at), low, smoothstep(-0.006, 0.01, d));
    return at.y
      .greaterThan(GAP)
      .select(vec3(0.012), d.lessThan(-0.02).or(d.greaterThan(0.01)).select(low, joined)) as V3;
  };
  const strandsAt = (at: V2): V4 => {
    const c = read(maps.hair, [LONG, FINE, HEAD, 0, FINE, FINE], at),
      shown = covers.greaterThan(0.5).select(woven(c), dye(c, was.z as F));
    return vec4(shown, grey(read(maps.hair, [LONG, FINE, FINE, 512, 512, 512], at))) as unknown as V4;
  };
  const within = (at: V2, [from, wide]: readonly number[]): F => at.x.sub(from).div(wide) as unknown as F;
  return (at: V2): V4 =>
    Fn(() => {
      const c = vec4(0, 0, 0, 1).toVar();
      If(at.x.lessThan(cells.trousers[0]), () => {
        const p = vec2(within(at, cells.top), at.y) as unknown as V2;
        c.rgb.assign(bodyAt(maps.top, p, one(palms, 0), ink.top, 1));
      })
        .ElseIf(at.x.lessThan(cells.neck[0]), () => {
          const p = vec2(within(at, cells.trousers), at.y) as unknown as V2;
          c.rgb.assign(bodyAt(maps.trousers, p, one(palms, 1), ink.trousers, -1));
        })
        .ElseIf(at.x.lessThan(cells.head[0]), () => {
          const p = vec2(
            at.y,
            within(at, cells.neck)
              .mul(LOW - HIGH)
              .add(HIGH),
          ) as unknown as V2;
          c.rgb.assign(neckAt(p));
        })
        .ElseIf(at.y.lessThan(0.5), () => {
          c.rgb.assign(headAt(vec2(within(at, cells.head), at.y.mul(2)) as unknown as V2));
        })
        .ElseIf(was.z.greaterThan(0), () => {
          c.assign(strandsAt(vec2(within(at, cells.head), at.y.mul(2).sub(1)) as unknown as V2));
        })
        .Else(() => {
          c.a.assign(0);
        });
      return c;
    })() as unknown as V4;
};

export const painter = () => {
  const ink = inkwell(),
    scale = spare ? tablet.paintScale : 1,
    sheet = new THREE.RenderTarget(Math.round(WIDE * scale), Math.round(TALL * scale), {
      colorSpace: THREE.SRGBColorSpace,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      anisotropy: spare ? tablet.anisotropy : 8,
    }),
    strokes = brush(painting(ink)),
    none = new THREE.Texture();
  return {
    texture: sheet.texture,
    paint: (pictures: Pictures, i: Inks): void => {
      for (const k of FILES) ink.maps[k].value = pictures[k];
      for (const k of ["cheeks", "palms", "meets"] as const)
        for (const [n, c] of i[k].entries()) ink.lists[k][n].fromArray(c);
      ink.skin.value.fromArray(i.skin);
      ink.hair.value.fromArray(i.hair ?? [0, 0, 0]);
      ink.locks.value.fromArray(i.locks);
      for (const k of ["top", "trousers", "cloth"] as const)
        ink[k].value.fromArray([...(i[k]?.ink ?? [0, 0, 0]), i[k]?.was ?? 0]);
      ink.was.value.set(i.hairWas, i.beardWas, i.strandsWere);
      ink.eyes.value.set(Number(i.brown), i.eyes);
      ink.dyes.value = Number(i.hair !== null);
      ink.hers.value = Number(i.hers);
      ink.covers.value = i.covers;
      strokes(sheet);
      for (const k of FILES) ink.maps[k].value = none;
    },
  };
};
