import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  Fn,
  attribute,
  batch,
  batchColor,
  float,
  instancedMesh,
  int,
  ivec2,
  mix,
  normalLocal,
  positionGeometry,
  positionLocal,
  positionPrevious,
  normalGeometry,
  renderGroup,
  smoothstep,
  step,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { uni } from "../core/core";
import { ofObject } from "./own";
import { oldAt } from "./years";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
interface Placed {
  at: V3;
  up: V3;
}
const drySeason = new THREE.Vector4(),
  citySeason = new THREE.Vector4();
export const rooms = new WeakSet<THREE.Object3D>();
export const live = {
  time: uniform(0).setGroup(renderGroup),
  me: uniform(uni.uMe.value as THREE.Vector3).setGroup(renderGroup),
  season: uniform(new THREE.Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate(({ scene }) => (scene && rooms.has(scene) ? drySeason : citySeason.copy(uni.uSeason.value))),
};
export const chance = (at: V2): F => at.dot(vec2(12.9898, 78.233)).sin().mul(43758.5453).fract();
const placed = (shape: () => Placed): V3 =>
  Fn((_: unknown, builder: THREE.NodeBuilder) => {
    const { at, up } = shape(),
      { object } = builder as unknown as { object: THREE.Object3D },
      kept = at.toVar(),
      lean = up.toVar();
    positionLocal.assign(kept);
    normalLocal.assign(lean);
    if ((builder as unknown as { needsPreviousData: () => boolean }).needsPreviousData()) positionPrevious.assign(kept);
    if (object instanceof THREE.BatchedMesh) batch(object);
    else if (object instanceof THREE.InstancedMesh) instancedMesh(object);
    return positionLocal;
  })() as unknown as V3;
const row = (name: string) => attribute<"vec4">(name, "vec4");
const turned = (p: V3, cs: F, sn: F): V3 => vec3(p.x.mul(cs).sub(p.z.mul(sn)), p.y, p.x.mul(sn).add(p.z.mul(cs)));
const GONE = 400;

export const treeTone = (): F => chance(row("tree").xy);
export const tree = (leaves: boolean): V3 =>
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
      up = turned(normalGeometry, cs, sn);
    let have: F = dreamt.oneMinus();
    if (leaves) {
      const own = attribute<"vec3">("color", "vec3"),
        far = vec3(spot.x, spot.y, spot.z.add(high.mul(0.5))).distance(live.me),
        turn = own.b.mul(7.77).add(0.31).fract(),
        into = ofObject.pair("fadeIn"),
        out = ofObject.pair("fadeOut"),
        bare = live.season.w.mul(1.51).sub(treeTone().mul(0.5)).clamp(0, 1);
      have = have
        .mul(step(turn, smoothstep(into.x, into.y, far)))
        .mul(step(turn, smoothstep(out.x, out.y, far).oneMinus()))
        .mul(step(bare.mul(1.01), own.b.add(0.0001)));
      return { at: bent.add(foot).sub(vec3(0, have.oneMinus().mul(GONE), 0)), up };
    }
    return { at: bent.mul(have).add(foot), up };
  });
export const shrub = (): V3 =>
  placed(() => {
    const spot = row("tree"),
      kind = row("kind"),
      part = row("part"),
      code = kind.z.add(0.001).floor(),
      when = code.div(16).floor(),
      which = code.sub(when.mul(16)),
      is = (k: number) => step(which.sub(k).abs(), 0.5),
      ever = step(2.5, which).mul(step(which, 6.5)),
      grass = is(7).add(is(8)),
      leafy = step(which, 2.5),
      far = vec3(spot.x, spot.y, spot.z.add(spot.w.mul(0.5))).distance(live.me),
      turn = part.w.mul(7.77).add(0.31).fract().mul(0.98).add(0.01),
      into = ofObject.pair("fadeIn"),
      out = ofObject.pair("fadeOut"),
      core = step(part.x, 0.5),
      stick = step(1.5, part.x).mul(step(part.x, 2.5)),
      bare = live.season.w.mul(ever.add(grass).clamp(0, 1).oneMinus());
    const hidden = core
      .mul(leafy.mul(ofObject.number("nearby")).add(step(0.5, bare)))
      .add(stick.mul(ever))
      .add(
        core
          .oneMinus()
          .mul(step(smoothstep(into.x, into.y, far), turn).add(step(smoothstep(out.x, out.y, far).oneMinus(), turn))),
      )
      .add(step(0.5, when).mul(step(when, 1.5)))
      .add(step(spot.w.mul(9).add(70), far));
    const cs = kind.y.cos(),
      sn = kind.y.sin(),
      deep = kind.z.sub(code).mul(8),
      p = positionGeometry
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
      gone = step(1.5, when).max(later.mul(step(0.5, oldAt(attribute<"vec2">("mid", "vec2")))));
    return {
      at: positionGeometry.add(vec3(0, how.w.sub(gone.mul(GONE * 2)), 0)),
      up: normalGeometry,
    };
  });
export const flying = (): V3 => {
  const { x, y } = positionGeometry,
    free = x.sub(0.1).div(2.4).clamp(0, 1),
    wave = x.mul(4.5).sub(live.time.mul(3)).add(attribute<"float">("flag", "float"));
  return positionLocal.add(
    vec3(
      0,
      free.mul(free).mul(-0.12),
      free.mul(
        wave
          .sin()
          .mul(0.22)
          .add(y.mul(6).add(live.time.mul(4)).sin().mul(0.09)),
      ),
    ),
  ) as unknown as V3;
};
export const told = (): V3 =>
  placed(() => {
    const when = attribute<"vec2">("tell", "vec2").y,
      shown = step(when, 0.5)
        .add(step(1.5, when).mul(step(when, 2.5)))
        .add(step(6.5, when).mul(step(live.season.x, 0.3)))
        .add(step(2.5, when).mul(step(when, 4.5)).mul(step(0.9, live.season.x)))
        .add(step(4.5, when).mul(step(when, 5.5)).mul(step(0.6, live.season.x)));
    return {
      at: positionGeometry.sub(vec3(0, step(shown, 0.5).mul(GONE * 2), 0)),
      up: normalGeometry,
    };
  });

const boned = (bones: ReturnType<typeof ofObject.table>, bone: F, line: F, v: V4): V3 => {
  const o = ivec2(int(bone.add(0.5)).mul(3), int(line.add(0.5))),
    at = (k: number) => bones(o.add(ivec2(k, 0))).dot(v);
  return vec3(at(0), at(1), at(2));
};
const posedBy = (line: F, v: V4): V3 => {
  const bones = ofObject.table("bones"),
    joints = row("joints"),
    shares = row("shares");
  return boned(bones, joints.x, line, v)
    .mul(shares.x)
    .add(boned(bones, joints.y, line, v).mul(shares.y))
    .add(boned(bones, joints.z, line, v).mul(shares.z)) as unknown as V3;
};
const acted = (first: F, count: F, frame: F): Placed => {
  const i = frame.floor(),
    part = frame.sub(i),
    one = first.add(i.mod(count)).toVar(),
    two = first.add(i.add(1).mod(count)).toVar(),
    of = (v: V4) => mix(posedBy(one, v), posedBy(two, v), part) as unknown as V3;
  return { at: of(vec4(positionGeometry, 1)), up: of(vec4(normalGeometry, 0)) };
};
export const walking = (): V3 =>
  placed(() => {
    const act = row("act");
    return acted(act.x, act.y, live.time.mul(act.z).add(act.w));
  });
export const himself = (): V3 =>
  placed(() => {
    const one = ofObject.triple("one"),
      two = ofObject.triple("two"),
      much = ofObject.number("mix"),
      tall = ofObject.triple("tall"),
      a = acted(one.x, one.y, one.z),
      b = acted(two.x, two.y, two.z);
    return { at: mix(a.at, b.at, much).mul(tall) as unknown as V3, up: mix(a.up, b.up, much) as unknown as V3 };
  });

const aboutX = (p: V3, a: F): V3 => {
  const c = a.cos(),
    s = a.sin();
  return vec3(p.x, p.y.mul(c).sub(p.z.mul(s)), p.y.mul(s).add(p.z.mul(c)));
};
const aboutY = (p: V3, a: F): V3 => {
  const c = a.cos(),
    s = a.sin();
  return vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s)));
};
export const rolling = (): V3 =>
  placed(() => {
    const gear = row("gear"),
      code = gear.x.add(0.5).floor(),
      wheel = step(0.5, code).mul(step(code, 2.5)),
      steers = step(1.5, code).mul(wheel),
      roll = batchColor.y.div(gear.z.max(0.1)).mul(wheel),
      turn = batchColor.z.sub(batchColor.z.add(2).div(4).floor().mul(4)).mul(steers),
      pin = gear.yzw.mul(wheel);
    return {
      at: aboutY(aboutX(positionGeometry.sub(pin), roll), turn).add(pin),
      up: aboutY(aboutX(normalGeometry, roll), turn),
    };
  });
export const unsnowed = (): V3 =>
  placed(() => {
    const code = row("color").a.mul(10),
      snow = step(9.12, code).mul(step(code, 9.4)).mul(step(live.season.x, 0.3));
    return { at: positionGeometry.mul(snow.oneMinus()), up: normalGeometry };
  });
