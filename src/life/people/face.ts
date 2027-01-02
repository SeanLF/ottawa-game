import {
  float,
  fwidth,
  mix,
  normalViewGeometry,
  positionView,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node, Object3D, TextureNode } from "three/webgpu";
import { sineNode } from "../../base/core/hash-noise.ts";
import { holder } from "../../base/core/placeholder-texture.ts";
import { flat } from "./cloth.ts";
import type { Features } from "./expression.ts";
import rows from "./heads.json" with { type: "json" };
import type { Head } from "./heads.ts";

type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const standIn = () => holder(128, 128, 0, 128);
const luma = vec3(0.2126, 0.7152, 0.0722);

const thread = (turn: Node<"float">, many: number, radius: Node<"float">) => {
  const t = turn.mul(0.159155).add(0.5).mul(many),
    i = t.floor(),
    seed = radius.floor().mul(57),
    a = i.mod(many),
    b = i.add(1).mod(many),
    q = sineNode(vec4(a, b, a.add(seed), b.add(seed)).mul(12.9898)),
    with1 = smoothstep(0, 1, t.fract());
  return mix(mix(q.x, q.y, with1), mix(q.z, q.w, with1), 0.35);
};

type F = Node<"float">;
type V2 = Node<"vec2">;
type B = Node<"bool">;
export type HeadOf = (of: Object3D) => Head;
interface Drawn {
  object: Object3D;
}

const hairAt = ({ map, place, far, lock, scalp }: { map: TextureNode; place: V2; far: F; lock: B; scalp: B }) => {
  const at = uv(),
    mild = map.sample(at).bias(float(rows.hair.blur)).rgb.dot(luma),
    [cx, cy] = rows.hair.cheek,
    skin = map
      .sample(vec2((2 + cx) / 3, cy / 2))
      .level(float(3))
      .rgb.max(map.sample(vec2((3 - cx) / 3, cy / 2)).level(float(3)).rgb)
      .dot(luma),
    wide = place.x.sub(0.5).abs(),
    exclude = (zone: number[], soft: number) =>
      smoothstep(zone[0] - 0.02, zone[0] + 0.02, wide)
        .oneMinus()
        .mul(smoothstep(zone[1] - soft, zone[1] + soft, place.y)),
    faceMask = exclude(rows.hair.face, 0.02).max(exclude(rows.hair.beard, 0.03)),
    hair = lock.select(
      far,
      scalp.select(
        far.mul(
          faceMask.oneMinus(),
          smoothstep(rows.hair.darker[0], rows.hair.darker[1], mild.div(skin.add(0.001))).oneMinus(),
        ),
        float(0),
      ),
    ),
    strand = map
      .sample(at)
      .rgb.dot(luma)
      .div(mild.add(0.002))
      .sub(1)
      .clamp(-0.8, 1.2)
      .mul(hair, far, rows.hair.strands);
  return strand;
};
const skinAt = ({
  map,
  place,
  closeFace,
  far,
  eye,
  head,
}: {
  map: TextureNode;
  place: V2;
  closeFace: B;
  far: F;
  eye: B;
  head: HeadOf;
}) => {
  const [x0, y0, x1, y1] = rows.window,
    patch = place.sub(vec2(x0, y0)).div(vec2(x1 - x0, y1 - y0)),
    edge = patch.min(patch.oneMinus()),
    each = <T>(node: T, get: (own: Head) => unknown): T =>
      (node as { onObjectUpdate: (f: (drawn: Drawn) => unknown) => T }).onObjectUpdate(({ object }) =>
        get(head(object)),
      ),
    close = each(uniform(0), ({ uClose }) => uClose.value),
    oval = each(uniform(0), ({ uOval }) => uOval.value),
    pores = each(texture(standIn()), ({ uHead }) => uHead.value),
    skinned = pores.sample(patch),
    span = each(texture(standIn()), ({ fine }) => fine.uSpan.value),
    horizontal = span.sample(vec2(0.5, place.y)).rg,
    vertical = span.sample(vec2(0.5, place.x)).ba,
    missing = place.x
      .greaterThan(horizontal.x)
      .and(place.x.lessThan(horizontal.y))
      .and(place.y.greaterThan(vertical.x))
      .and(place.y.lessThan(vertical.y))
      .or(place.y.greaterThan(0.86).and(place.x.greaterThan(0.2)).and(place.x.lessThan(0.33))),
    pored = closeFace.select(
      close.mul(
        far,
        smoothstep(0, 0.08, edge.x.min(edge.y)),
        oval
          .greaterThan(0.5)
          .select(
            smoothstep(0.72, 1, place.sub(vec2(0.5, 0.355)).div(vec2(0.165, 0.185)).length()).oneMinus(),
            float(1),
          ),
      ),
      float(0),
    ),
    wet = eye.select(
      float(1),
      closeFace.select(
        close.mul(far, smoothstep(0.052, 0.066, place.distance(vec2(rows.iris[0], rows.iris[1]))).oneMinus()),
        float(0),
      ),
    );
  return { missing, pored, wet, skinned };
};
const skinNormal = (place: V2, skinned: V4, pored: F) => {
  const norm = normalViewGeometry,
    dx = positionView.dFdx(),
    dy = positionView.dFdy(),
    tx = place.dFdx(),
    ty = place.dFdy(),
    u = dy.cross(norm),
    v = norm.cross(dx),
    along = u.mul(tx.x).add(v.mul(ty.x)),
    down = u.mul(tx.y).add(v.mul(ty.y)),
    scale = along.dot(along).max(down.dot(down)).max(0.0000001).inverseSqrt(),
    lean = skinned.rg.mul(2).sub(1).mul(rows.depth, pored),
    normal = norm
      .mul(lean.dot(lean).oneMinus().max(0.05).sqrt())
      .add(along.mul(scale, lean.x), down.mul(scale, lean.y, rows.down))
      .normalize();
  return normal;
};
const irisAt = (map: TextureNode, detail: Features, kind: V4) => {
  const d = varying(detail.ball).normalize(),
    ca = kind.z.cos(),
    sa = kind.z.sin(),
    z = sa.mul(d.x).add(ca.mul(d.z)),
    point = vec2(ca.mul(d.x).sub(sa.mul(d.z)), kind.w.cos().mul(d.y).sub(kind.w.sin().mul(z))),
    deep = point.sub(
      normalViewGeometry.xy.mul(
        rows.eye.deep,
        smoothstep(rows.eye.iris * 0.7, rows.eye.iris * 1.05, point.length()).oneMinus(),
      ),
    ),
    radius = deep.length(),
    turn = deep.y.atan(deep.x),
    soft = fwidth(point.length()).add(0.008),
    ray = thread(turn, 38, radius.mul(9))
      .add(thread(turn.add(radius), 90, radius.mul(5)))
      .mul(0.5),
    centre = vec2(2.263, 0.927),
    grid = vec2(3, 2),
    picked = map.sample(centre.add(deep.mul(rows.eye.scale)).div(grid)).rgb,
    white = map.sample(
      centre.add(point.mul(float(rows.eye.clean).div(point.length().max(0.001)), rows.eye.scale)).div(grid),
    ).rgb,
    iris = picked.mul(
      rows.eye.light,
      ray.mul(0.95).add(0.55),
      smoothstep(rows.eye.iris * 0.72, rows.eye.iris, radius)
        .mul(0.6)
        .oneMinus(),
      smoothstep(soft.negate().add(rows.eye.pupil), soft.add(rows.eye.pupil), radius),
    ),
    shell = mix(vec3(white.dot(luma)), white, 0.7).mul(
      mix(vec3(1), vec3(1, 0.82, 0.77), smoothstep(0.55, 0.95, d.x.abs())),
      rows.eye.white,
    );
  return mix(
    iris,
    shell,
    smoothstep(soft.negate().add(rows.eye.iris - 0.012), soft.add(rows.eye.iris + 0.012), point.length()),
  );
};
export const face = (map: TextureNode, bits: V4, head: HeadOf, detail?: Features) => {
  const at = uv(),
    place = at.sub(vec2(0.66667, 0)).mul(vec2(3, 2)),
    outside = place.x.lessThanEqual(0).or(place.y.greaterThanEqual(1)),
    kind = detail ? flat(vec4(detail.kind, detail.mien.yz)) : vec4(0),
    eye = kind.x.greaterThan(1.5),
    lock = detail
      ? float(0).greaterThan(0)
      : bits.x.greaterThan(0.2).and(bits.x.lessThan(0.4)).and(place.x.greaterThan(0)),
    scalp = detail
      ? kind.x.lessThan(1.5)
      : bits.x
          .lessThan(0.1)
          .and(outside.not())
          .and(place.y.lessThan(0.6).or(place.x.greaterThan(0.36))),
    far = float(1).sub(smoothstep(rows.reach * 0.55, rows.reach, positionView.length())),
    strand = hairAt({ map, place, far, lock, scalp }),
    clear = bits.x.lessThan(0.5).and(outside.not()).and(eye.not()),
    { missing, pored, wet, skinned } = skinAt({ map, place, closeFace: clear, far, eye, head }),
    normal = skinNormal(place, skinned, pored),
    rough = mix(mix(0.86, mix(rows.dull, rows.oily, skinned.b.mul(rows.shine).clamp(0, 1)), pored), 0.09, wet);
  const eyelight = detail ? irisAt(map, detail, kind) : vec3(0);
  return {
    tone: (under: V3) =>
      eye.select(
        eyelight,
        under.mul(
          strand.add(1),
          skinned.a
            .sub(0.5)
            .mul(2 * rows.stops, pored)
            .exp2(),
        ),
      ),
    keep: bits.w.mod(2).greaterThan(0.5).and(clear).and(kind.x.lessThan(0.5)).and(missing).not(),
    alpha: (alpha: Node<"float">) => lock.select(smoothstep(rows.hair.soft[0], rows.hair.soft[1], alpha), alpha),
    normal,
    rough,
    open: kind.x
      .greaterThan(0.5)
      .select(
        eye.select(
          mix(rows.eye.shade, 1, smoothstep(0.15, 0.85, kind.y.div(255))),
          mix(1, kind.y.div(255), rows.hollows),
        ),
        float(1),
      ),
  };
};
