import {
  attribute,
  batch,
  batchColor,
  drawIndex,
  Fn,
  float,
  instancedMesh,
  instanceIndex,
  int,
  ivec2,
  mix,
  normalGeometry,
  normalLocal,
  positionGeometry,
  positionLocal,
  positionPrevious,
  renderGroup,
  smoothstep,
  step,
  subBuild,
  textureLoad,
  uniform,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { chanceNode } from "../../base/core/hash-noise.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { uSky } from "../../base/core/shared-uniforms.ts";
import rules from "../../base/drawing/screen-size-limits.json" with { type: "json" };
import { drawnHigh, shareOf } from "../../base/drawing/screen-size-limits.ts";
import { dreamAt, settled } from "../../base/drawing/shader-nodes/dream-height-shader.ts";
import { shown } from "../../base/drawing/shader-nodes/season-visibility.ts";
import type { Placed } from "../../base/drawing/shader-nodes/surface-material.ts";
import { hideSnowProp } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { bare as bareness, shrubs } from "../nature/plants/bare-trees.ts";
import { oldAt } from "./era-blend.ts";
import { ofObject } from "./object-colour.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const drySeason = new THREE.Vector4(),
  citySeason = new THREE.Vector4();
export const rooms = new WeakSet<THREE.Object3D>();
export const live = {
  time: uniform(0).setGroup(renderGroup),
  me: uniform(uni.uMe.value as THREE.Vector3).setGroup(renderGroup),
  plants: uniform(1)
    .setGroup(renderGroup)
    .onRenderUpdate(() => shareOf(rules.plants, drawnHigh())),
  season: uniform(new THREE.Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate(({ scene }) => (scene && rooms.has(scene) ? drySeason : citySeason.copy(uni.uSeason.value))),
  fallen: uniform(new THREE.Vector3())
    .setGroup(renderGroup)
    .onRenderUpdate(({ scene }, self) =>
      scene && rooms.has(scene)
        ? self.value.set(0, 0, 0)
        : self.value.set(uni.uWet.value, uni.uIce.value, uSky.value.x),
    ),
};
interface Rows {
  _indirectTexture: THREE.DataTexture;
  _colorsTexture: THREE.DataTexture | null;
}
const cellOf = (map: THREE.DataTexture, k: Node<"int">) =>
  textureLoad(map, ivec2(k.mod(map.image.width), k.div(map.image.width)));
const rowFirst = (mesh: THREE.BatchedMesh, builder: THREE.NodeBuilder): void => {
  const { _indirectTexture: order, _colorsTexture: rows } = mesh as unknown as Rows,
    one = (builder as unknown as { getDrawIndex: () => string | null }).getDrawIndex() === null;
  if (rows) batchColor.assign(cellOf(rows, int(cellOf(order, int(one ? instanceIndex : drawIndex)).x)));
};
export const placed = (shape: () => Placed): V3 =>
  Fn((_: unknown, builder: THREE.NodeBuilder) => {
    const { object } = builder as unknown as { object: THREE.Object3D };
    if (object instanceof THREE.BatchedMesh) rowFirst(object, builder);
    const { at, up } = shape(),
      kept = at.toVar(),
      lean = up.toVar();
    positionLocal.assign(kept);
    normalLocal.assign(lean);
    if ((builder as unknown as { needsPreviousData: () => boolean }).needsPreviousData()) positionPrevious.assign(kept);
    if (object instanceof THREE.BatchedMesh) batch(object);
    else if (object instanceof THREE.InstancedMesh) instancedMesh(object);
    return positionLocal;
  })() as unknown as V3;
const setUp = THREE.NodeMaterial.prototype.setupPosition;
export const place = (m: THREE.NodeMaterial, node: V3): void => {
  m.positionNode = node;
  m.setupPosition = function (builder) {
    const { object } = builder as unknown as { object: THREE.Object3D };
    if (!(object instanceof THREE.InstancedMesh || object instanceof THREE.BatchedMesh))
      return setUp.call(this, builder);
    positionLocal.assign(subBuild(node, "POSITION", "vec3") as unknown as V3);
    return positionLocal;
  };
};
const row = (name: string) => attribute<"vec4">(name, "vec4");
const turned = (p: V3, cs: F, sn: F): V3 => vec3(p.x.mul(cs).sub(p.z.mul(sn)), p.y, p.x.mul(sn).add(p.z.mul(cs)));
const GONE = 400;

export const treeTone = (): F => chanceNode(row("tree").xy);
export const treeAway = (): F => {
  const spot = row("tree");
  return vec3(spot.x, spot.y, spot.z.add(spot.w.mul(0.5)))
    .distance(live.me)
    .div(live.plants);
};
export const tree = (leaves: boolean, baked = false): V3 =>
  placed(() => {
    const spot = row("tree"),
      kind = row("kind"),
      code = kind.z.add(0.001).floor(),
      dreamt = code.mod(2),
      high = spot.w,
      rise = kind.z.sub(code).max(0).mul(4),
      cs = kind.y.cos(),
      sn = kind.y.sin(),
      lean = live.time.mul(0.8).add(spot.x.mul(0.11)).add(spot.y.mul(0.07)).sin().mul(0.006).mul(high),
      foot = vec3(spot.x, spot.z.sub(0.06), spot.y.negate()),
      own = positionGeometry,
      size = vec3(kind.x, high.sub(rise), kind.x),
      spun = turned(own.mul(size), cs, sn),
      bent = vec3(
        spun.x.add(lean.mul(0.8).mul(own.y).mul(own.y)),
        spun.y.add(rise.mul(smoothstep(0, 0.1, own.y))),
        spun.z.add(lean.mul(0.5).mul(own.y).mul(own.y)),
      ),
      round = positionGeometry.sub(vec3(0, 0.62, 0)).normalize(),
      up = turned(leaves && !baked ? mix(normalGeometry, round, 0.65).normalize() : normalGeometry, cs, sn);
    let have: F = dreamt.oneMinus();
    if (leaves) {
      const own = attribute<"vec3">("color", "vec3"),
        far = treeAway(),
        turn = own.b.mul(7.77).add(0.31).fract(),
        into = ofObject.pair("fadeIn"),
        out = ofObject.pair("fadeOut"),
        ever = step(1.01, own.b),
        bare = live.season.w.mul(bareness.slope).sub(treeTone().mul(bareness.spread)).clamp(0, 1).mul(ever.oneMinus());
      have = have
        .mul(step(turn, smoothstep(into.x, into.y, far)))
        .mul(step(turn, smoothstep(out.x, out.y, far).oneMinus()))
        .mul(step(bare.mul(1.01), own.b.add(0.0001)));
      return { at: bent.add(foot).sub(vec3(0, have.oneMinus().mul(GONE), 0)), up };
    }
    return { at: bent.mul(have).add(foot), up };
  });
export const blade = (reach: number): V3 =>
  placed(() => {
    const spot = row("tree"),
      kind = row("kind"),
      cs = kind.y.cos(),
      sn = kind.y.sin(),
      far = vec3(spot.x, spot.y, spot.z.add(0.3)).distance(live.me),
      have = smoothstep(reach * 0.55, reach, far).oneMinus(),
      own = turned(positionGeometry.mul(vec3(kind.x, spot.w, kind.x)), cs, sn),
      gust = live.time
        .mul(1.5)
        .add(spot.x.mul(0.5))
        .add(spot.y.mul(0.3))
        .sin()
        .mul(0.05)
        .mul(attribute<"vec3">("color", "vec3").g)
        .mul(spot.w);
    return {
      at: own
        .add(vec3(gust.mul(0.8), 0, gust.mul(0.5)))
        .mul(have)
        .add(vec3(spot.x, spot.z.sub(0.03), spot.y.negate())),
      up: vec3(0, 1, 0),
    };
  });
export const shrub = (): V3 =>
  placed(() => {
    const spot = row("tree"),
      kind = row("kind"),
      part = row("part"),
      code = kind.z.add(0.001).floor(),
      when = code.div(16).floor(),
      raw = code.sub(when.mul(16)),
      pot = step(raw.sub(14).abs(), 0.5),
      which = mix(raw, float(6), pot) as unknown as F,
      is = (k: number) => step(which.sub(k).abs(), 0.5),
      ever = step(2.5, which).mul(step(which, 6.5)),
      grass = is(7).add(is(8)),
      leafy = step(which, 2.5),
      far = vec3(spot.x, spot.y, spot.z.add(spot.w.mul(0.5))).distance(live.me),
      turn = part.w.mul(7.77).add(0.31).fract().mul(0.98).add(0.01),
      into = ofObject.pair("fadeIn"),
      out = ofObject.pair("fadeOut"),
      level = far.div(live.plants),
      core = step(part.x, 0.5),
      stick = step(1.5, part.x).mul(step(part.x, 2.5)),
      bare = live.season.w.mul(ever.add(grass).clamp(0, 1).oneMinus());
    const hidden = core
      .mul(leafy.mul(ofObject.number("nearby")).add(step(0.5, bare)))
      .add(stick.mul(ever))
      .add(
        core
          .oneMinus()
          .mul(
            step(smoothstep(into.x, into.y, level), turn).add(step(smoothstep(out.x, out.y, level).oneMinus(), turn)),
          ),
      )
      .add(step(0.5, when).mul(step(when, 1.5)))
      .add(step(spot.w.mul(shrubs.high).add(shrubs.near), far))
      .add(pot.mul(core.oneMinus()).mul(step(positionGeometry.y, 0.56)));
    const way = kind.y.mod(256).mul(Math.PI / 128),
      cs = way.cos(),
      sn = way.sin(),
      deep = kind.z.sub(code).mul(8),
      { x, y, z } = positionGeometry,
      whorl = mix(float(1.3), float(0.72), y.mul(4.6).fract()),
      taper = mix(float(1), mix(float(1.25), float(0.3), y), is(3)).mul(
        mix(float(1), mix(float(1.25), float(0.08), y).mul(whorl), is(15)),
      ),
      p = vec3(x.mul(taper), y, z.mul(taper))
        .mul(vec3(kind.x, spot.w, deep))
        .mul(mix(float(1), float(0.62), core.mul(is(5).add(is(6)).oneMinus())));
    return {
      at: turned(p, cs, sn)
        .add(vec3(spot.x, spot.z.sub(0.05), spot.y.negate()))
        .sub(vec3(0, step(0.5, hidden).mul(GONE), 0)),
      up: turned(normalGeometry, cs, sn),
    };
  });

export const lifted = (): V3 =>
  placed(() => {
    const how = row("how"),
      who = row("who"),
      later = step(7.5, who.y),
      when = who.y.sub(later.mul(8)),
      dream = dreamAt(attribute<"vec2">("mid", "vec2")),
      gone = step(1.5, when)
        .mul(step(dream, 0.5))
        .max(later.mul(step(0.5, oldAt(attribute<"vec2">("mid", "vec2")))));
    return {
      at: positionGeometry.add(vec3(0, settled(how.w as unknown as F, dream).sub(gone.mul(GONE * 2)), 0)),
      up: normalGeometry,
    };
  });
export const told = (): V3 =>
  placed(() => {
    const seen = shown(attribute<"vec2">("tell", "vec2").y, live.season.x);
    return {
      at: positionGeometry.sub(vec3(0, step(seen, 0.5).mul(GONE * 2), 0)),
      up: normalGeometry,
    };
  });

export const unsnowed = (): V3 =>
  placed(() => {
    const code = row("color").a.mul(10),
      snow = step(9.12, code).mul(step(code, 9.4)).mul(hideSnowProp(live.season.x));
    return { at: positionGeometry.mul(snow.oneMinus()), up: normalGeometry };
  });
