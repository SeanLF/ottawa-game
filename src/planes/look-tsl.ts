import { sineNode } from "../core/chance.ts";
import * as THREE from "three";
import type { Node, NodeBuilder } from "three/webgpu";
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  Fn,
  fwidth,
  If,
  int,
  mix,
  modelWorldMatrix,
  normalGeometry,
  positionGeometry,
  positionWorld,
  reference,
  referenceAttribute,
  smoothstep,
  step,
  texture,
  uniformArray,
  uv,
  varying,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { place, placed } from "../gpu/shapes.ts";
import type { Placed } from "../draw/blocks/surface.ts";
import type { Kind } from "./shapes.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const REACH = 24000;
export const LAMPS = 6;
const pulled = (seen: V3): V3 => seen.mul(float(REACH).div(seen.length().max(1e-6)).min(1));
const rgb = (hex: string): V3 => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};

export class Aloft extends MeshStandardNodeMaterial {
  override setupPositionView(builder: NodeBuilder): Node {
    const view = super.setupPositionView(builder) as V3;
    return view.mul(float(REACH).div(view.length().max(1e-6)).min(1)) as unknown as Node;
  }
  override setupFog(builder: NodeBuilder, outputNode: Node): Node {
    const scene = (builder as unknown as { scene?: THREE.Scene }).scene,
      fog = scene?.fog;
    if (!fog) return outputNode;
    const color = reference("color", "color", fog) as unknown as V3,
      to = positionWorld.sub(cameraPosition),
      far = to.length(),
      hazed = far.mul(
        smoothstep(0.015, 0.22, to.y.div(far.max(1e-6)))
          .mul(0.82)
          .oneMinus(),
      ),
      exp2 = "isFogExp2" in fog && Boolean(fog.isFogExp2),
      density = reference("density", "float", fog) as unknown as F,
      factor = exp2
        ? density.mul(density).mul(hazed).mul(hazed).negate().exp().oneMinus()
        : smoothstep(
            reference("near", "float", fog) as unknown as F,
            reference("far", "float", fog) as unknown as F,
            hazed,
          ),
      out = outputNode as V4;
    return vec4(mix(out.rgb, color, factor), out.a) as unknown as Node;
  }
}

const spinYZ = (p: V3, hub: V2, angle: F): V3 => {
  const c = angle.cos(),
    s = angle.sin(),
    y = p.y.sub(hub.x),
    z = p.z.sub(hub.y);
  return vec3(p.x, hub.x.add(y.mul(c).sub(z.mul(s))), hub.y.add(y.mul(s).add(z.mul(c))));
};
const spinXZ = (p: V3, hub: V2, angle: F): V3 => {
  const c = angle.cos(),
    s = angle.sin(),
    x = p.x.sub(hub.x),
    z = p.z.sub(hub.y);
  return vec3(hub.x.add(x.mul(c).sub(z.mul(s))), p.y, hub.y.add(x.mul(s).add(z.mul(c))));
};
const spinXY = (p: V3, hub: V2, angle: F): V3 => {
  const c = angle.cos(),
    s = angle.sin(),
    x = p.x.sub(hub.x),
    y = p.y.sub(hub.y);
  return vec3(hub.x.add(x.mul(c).sub(y.mul(s))), hub.y.add(x.mul(s).add(y.mul(c))), p.z);
};
const dentsOf = (kind: Pick<Kind, "long" | "span">, at: V3, state: F) => {
  const marks = state.div(4).floor(),
    has = marks
      .div(vec4(1, 2, 4, 8))
      .floor()
      .mod(2),
    half = kind.long / 2,
    side = kind.span / 2,
    lump = at.x
      .mul(2.3)
      .add(at.z.mul(1.7))
      .sin()
      .mul(at.y.mul(2.9).add(at.z.mul(1.1)).cos()),
    ends = has.x.mul(smoothstep(half - 5, half, at.x)).add(has.w.mul(smoothstep(half - 5, half, at.x.negate()))),
    tips = has.y.mul(smoothstep(side - 6, side, at.z.negate())).add(has.z.mul(smoothstep(side - 6, side, at.z)));
  return { lump, ends, tips };
};
const shapeOf = (
  kind: Pick<Kind, "row" | "heli">,
  part: F,
  hub: V2,
  coat: V4,
  dents: ReturnType<typeof dentsOf>,
): (() => Placed) => {
  const state = coat.w,
    wheels = state.mod(2),
    runs = step(1.5, state.mod(4)),
    partIn = (a: number, b: number) => part.greaterThan(a).and(part.lessThan(b));
  return () => {
    const at = positionGeometry,
      dented = at
        .sub(normalGeometry.mul(dents.ends.mul(float(0.24).add(dents.lump.mul(0.2)))))
        .sub(vec3(at.x.sign().mul(dents.ends).mul(0.35), 0, 0))
        .add(vec3(-0.7, 0.45, 0).mul(dents.tips.mul(dents.tips)));
    let transformed = partIn(2.5, 3.5).select(spinYZ(at, hub, now.time.mul(31).mul(runs)), dented);
    if (kind.heli) {
      const spin = now.time.mul(37).mul(runs);
      transformed = partIn(6.5, 7.5).select(spinXZ(at, hub, spin), transformed);
      transformed = partIn(7.5, 8.5).select(spinXY(at, hub, spin.mul(2.3)), transformed);
    }
    transformed = partIn(3.5, 4.5)
      .and(wheels.lessThan(0.5))
      .select(vec3(0, kind.row[0], 0), transformed);
    return { at: transformed, up: normalGeometry };
  };
};
const baseColors = (part: F, coat: V3): V3 => {
  const white = vec3(0.86, 0.87, 0.86);
  return part
    .lessThan(0.5)
    .select(
      white,
      part
        .lessThan(1.5)
        .select(
          coat,
          part
            .lessThan(2.5)
            .select(
              vec3(0.16, 0.17, 0.18),
              part
                .lessThan(3.5)
                .select(
                  vec3(0.1, 0.1, 0.1),
                  part
                    .lessThan(4.5)
                    .select(
                      vec3(0.07, 0.07, 0.07),
                      part.lessThan(5.5).select(vec3(0.68, 0.7, 0.72), vec3(0.7, 0.06, 0.07)),
                    ),
                ),
            ),
        ),
    ) as unknown as V3;
};
const skinPaint = (kind: Kind, map: V3, values: { at: V3; part: F; coat: V3; tint: V3; w: F }): { c: V3; lit: F } => {
  const { row, tail, heli, fin = 100 } = kind,
    { at: vIn, part, coat, tint, w } = values,
    shade = map.dot(vec3(0.3, 0.59, 0.11)),
    own = map.mul(tint);
  let c = mix(
    own,
    coat.mul(shade.add(0.2)),
    smoothstep(w.negate(), w, vIn.y.sub(fin)).mul(step(vIn.x, tail)),
  ) as unknown as V3;
  let lit = smoothstep(0.03, 0.12, shade)
    .oneMinus()
    .mul(step(vIn.y.sub(row[0]).abs(), row[1]))
    .mul(step(row[2], vIn.x))
    .mul(step(vIn.x, row[3]))
    .mul(step(0.5, part).oneMinus());
  if (heli) {
    const own1 = rgb(heli.coat),
      hull = rgb(heli.hull),
      first = part.greaterThan(0.5).and(part.lessThan(1.5)),
      middle = part.greaterThan(4.5).and(part.lessThan(5.5)),
      last = part.greaterThan(8.5);
    c = first.select(
      mix(own1, vec3(0.86), tint.x),
      middle.select(hull, last.select(mix(vec3(0.9), own1, smoothstep(0.25, 0.75, shade)), c)),
    ) as unknown as V3;
    lit = lit.mul(first.or(middle).or(last).select(float(0), float(1)));
  }
  return { c, lit };
};
const hullPaint = (
  kind: Pick<Kind, "row" | "nose" | "pitch" | "tail">,
  values: { c: V3; at: V3; coat: V3; w: F; hull: F; lit: F },
): { c: V3; lit: F } => {
  const { row, nose, pitch, tail } = kind,
    { c, at: vIn, coat, w, hull, lit } = values,
    dark = vec3(0.035, 0.045, 0.06),
    sweep = vIn.x.sub(tail).add(vIn.y.sub(row[0]).mul(0.9)),
    line = smoothstep(row[1] * 0.7, 0, vIn.y.sub(row[0] - row[1] * 3.1).abs()),
    swept = mix(
      c,
      coat,
      float(1)
        .sub(smoothstep(w.negate(), w, sweep))
        .max(line.mul(0.9)),
    ) as unknown as V3,
    grey = mix(swept, vec3(0.55, 0.57, 0.6), smoothstep(0, 0.3, float(row[0] - row[1] * 7).sub(vIn.y))),
    along = vIn.x.div(pitch).fract().sub(0.5).abs().mul(2),
    share = mix(float(1).sub(smoothstep(float(0.42).sub(w), float(0.58).add(w), along)), 0.5, smoothstep(0.25, 0.7, w)),
    pane = share
      .mul(float(1).sub(smoothstep(row[1] * 0.8, row[1] * 1.2, vIn.y.sub(row[0]).abs())))
      .mul(step(row[2], vIn.x))
      .mul(step(vIn.x, row[3])),
    glass = smoothstep(float(nose[0]).sub(w), float(nose[0]).add(w), vIn.x)
      .mul(smoothstep(nose[1] - row[1] * 1.2, nose[1] - row[1], vIn.y))
      .mul(float(1).sub(smoothstep(nose[1] + row[1] * 1.6, nose[1] + row[1] * 1.9, vIn.y))),
    final = mix(grey, dark, pane.max(glass)) as unknown as V3,
    shown = hull.greaterThan(0.5);
  return {
    c: shown.select(final, c) as unknown as V3,
    lit: shown.select(pane, lit) as unknown as F,
  };
};
const scraped = (c: V3, at: V3, dent: F): V3 => {
  const scrape = float(0.5).add(
      float(0.5).mul(
        at.x
          .mul(1.3)
          .add(at.z.mul(0.9).sin().mul(1.6))
          .sin()
          .mul(at.z.mul(1.1).add(at.y.mul(1.7)).sin()),
      ),
    ),
    amount = smoothstep(0.35, 0.9, dent.mul(scrape.mul(0.75).add(0.45))).mul(0.8);
  return mix(c, vec3(0.2, 0.2, 0.21), amount) as unknown as V3;
};
const paintColor = (
  kind: Kind,
  values: { vIn: V3; vPart: F; vCoat: V3; vDent: F; vTint: V3 | null; w: F },
): { c: V3; lit: F } => {
  const { vIn, vPart, vCoat, vDent, vTint, w } = values,
    hull = kind.skin ? float(0) : step(0.5, vPart).oneMinus(),
    base = baseColors(vPart, vCoat);
  let c = base,
    lit: F = float(0);
  if (kind.skin && vTint) {
    const map = texture(kind.skin, uv()).rgb as unknown as V3,
      skin = skinPaint(kind, map, { at: vIn, part: vPart, coat: vCoat, tint: vTint, w });
    c = skin.c;
    lit = skin.lit;
  }
  const body = hullPaint(kind, { c, at: vIn, coat: vCoat, w, hull, lit });
  return { c: scraped(body.c, vIn, vDent), lit: body.lit };
};
export const paint = (kind: Kind, name: string): MeshStandardNodeMaterial => {
  const part = attribute<"float">("part", "float"),
    hub = attribute<"vec2">("hub", "vec2"),
    coat = attribute<"vec4">("coat", "vec4"),
    at = positionGeometry,
    dents = dentsOf(kind, at, coat.w),
    vIn = varying(at) as unknown as V3,
    vPart = varying(part) as unknown as F,
    vCoat = varying(coat.rgb) as unknown as V3,
    vDent = varying(dents.ends.max(dents.tips)) as unknown as F,
    vTint = kind.skin ? (varying(attribute<"vec3">("tint", "vec3")) as unknown as V3) : null,
    color = paintColor(kind, { vIn, vPart, vCoat, vDent, vTint, w: fwidth(vIn.x).max(0.0001) }),
    material = new Aloft({ roughness: 0.38, metalness: 0.05, side: THREE.DoubleSide });
  material.name = `plane-${name}`;
  place(material, placed(shapeOf(kind, part, hub, coat, dents)));
  material.colorNode = vec4(color.c, 1);
  material.emissiveNode = color.lit.mul(now.night).mul(0.9);
  return material;
};
export const lamps = (all: readonly Kind[]): MeshBasicNodeMaterial => {
  const spots = all.flatMap((kind) => kind.lamps.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
    at = uniformArray(spots, "vec3"),
    material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
    vGlow = varyingProperty("vec3", "vGlow");
  material.vertexNode = Fn(() => {
    const who = attribute<"vec4">("who", "vec4"),
      lamp = attribute<"float">("lamp", "float"),
      instance = referenceAttribute("instanceMatrix", "mat4") as unknown as Node<"mat4">,
      kf = lamp.add(0.5).floor(),
      k = int(kf),
      spot = at.element(int(who.x.add(0.5)).mul(LAMPS).add(k)) as unknown as V3,
      spotAt = modelWorldMatrix.mul(instance.mul(vec4(spot, 1))) as unknown as V4,
      eye = cameraPosition.sub(spotAt.xyz),
      far = eye.length(),
      beat = now.time.mul(0.85).add(who.w).fract(),
      ahead = (instance.mul(vec4(1, 0, 0, 0)) as unknown as V4).xyz.normalize(),
      face = ahead.dot(eye.div(far.max(0.1))),
      wide = float(0.5).toVar(),
      much = float(0).toVar(),
      glow = vec3(0).toVar();
    If(kf.lessThan(1.5), () => {
      const flash = step(beat, 0.045);
      glow.assign(mix(kf.lessThan(0.5).select(vec3(1, 0.06, 0.03), vec3(0.05, 1, 0.28)), vec3(1), flash));
      much.assign(
        float(0.5)
          .add(flash.mul(1.6))
          .mul(step(-0.35, face))
          .mul(mix(0.12, 1, now.night))
          .add(flash.mul(0.35)),
      );
      wide.assign(float(0.7).add(flash));
    })
      .ElseIf(kf.greaterThan(1.5).and(kf.lessThan(2.5)), () => {
        glow.assign(vec3(1, 0.96, 0.9));
        much.assign(
          float(0.6)
            .mul(step(face, 0.3))
            .mul(mix(0.05, 1, now.night)),
        );
      })
      .ElseIf(kf.greaterThan(2.5).and(kf.lessThan(3.5)), () => {
        glow.assign(vec3(1, 0.05, 0.02));
        much.assign(
          float(1.7)
            .mul(smoothstep(0.86, 0.9, beat))
            .mul(float(1).sub(smoothstep(0.94, 0.99, beat)))
            .mul(mix(0.3, 1, now.night)),
        );
        wide.assign(1.1);
      })
      .Else(() => {
        glow.assign(vec3(1, 0.97, 0.88));
        much.assign(
          who.y
            .mul(
              face
                .max(0)
                .pow(14)
                .add(smoothstep(0.1, 0.8, face).mul(0.45)),
            )
            .mul(mix(1.3, 2.4, now.night)),
        );
        wide.assign(float(1.3).add(now.night.mul(1.5)));
      });
    much.mulAssign(who.z.mul(far.div(45000).negate().exp()));
    const size = wide.add(far.mul(mix(0.003, 0.0075, now.night)).mul(much.mul(0.4).add(0.45).min(1))),
      view = cameraViewMatrix.mul(spotAt).toVar();
    view.xyz.assign(pulled(view.xyz).mul(float(0.98).sub(float(0.4).div(far.max(1e-6)))));
    view.xy.addAssign(positionGeometry.xy.mul(size).mul(float(REACH).div(far).min(1)));
    vGlow.assign(glow.mul(much));
    return much.lessThan(0.004).select(vec4(2, 2, 2, 1), cameraProjectionMatrix.mul(view));
  })();
  material.colorNode = Fn(() => {
    const p = uv().mul(2).sub(1),
      r = float(1).sub(p.length()).max(0);
    return vGlow.mul(r.mul(r).mul(0.5).add(r.pow(5).mul(1.6)));
  })();
  return material;
};
const hashed = (n: F): F => sineNode(n.mul(12.9898));
const smoothNoise = (x: F): F => {
  const i = x.floor(),
    f = x.sub(i),
    t = f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(hashed(i), hashed(i.add(1)), t);
};
export const trail = (): MeshBasicNodeMaterial => {
  const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
    vQ = varyingProperty("vec2", "vQ"),
    vSeed = varyingProperty("float", "vSeed"),
    vThin = varyingProperty("float", "vThin");
  material.vertexNode = Fn(() => {
    const tip = attribute<"vec4">("tip", "vec4"),
      back = attribute<"vec3">("back", "vec3"),
      s = positionGeometry.x,
      wide = mix(26, 210, s.sqrt()),
      at = tip.xyz.add(back.mul(float(30).add(s.mul(tip.w)))),
      to = cameraPosition.sub(at),
      side = back.cross(to).normalize(),
      view = cameraViewMatrix.mul(vec4(at.add(side.mul(positionGeometry.y.mul(wide))), 1));
    vQ.assign(vec2(s, positionGeometry.y.mul(2)));
    vSeed.assign(tip.w);
    vThin.assign(smoothstep(0.02, 0.16, to.y.negate().div(to.length().max(1e-6))));
    return cameraProjectionMatrix.mul(vec4(pulled(view.xyz), 1));
  })();
  material.colorNode = Fn(() => {
    const q = vQ,
      seed = vSeed,
      thin = vThin,
      s = q.x.mul(seed).div(90),
      puff = float(0.6).add(
        float(0.4)
          .mul(smoothNoise(s))
          .mul(smoothNoise(s.mul(2.7).add(9)))
          .mul(2),
      ),
      twin = mix(
        smoothstep(0.55, 0.15, q.y.abs().sub(0.42).abs()),
        float(1).sub(smoothstep(0.1, 1, q.y.abs())),
        smoothstep(0, 0.12, q.x),
      ),
      alpha = twin.mul(puff).mul(float(1).sub(q.x).max(0).pow(0.8)).mul(thin),
      grey = mix(0.97, 0.16, now.night),
      tint = mix(0.75, 0.22, now.night);
    return vec4(vec3(grey, grey, grey), alpha.mul(tint));
  })();
  return material;
};
