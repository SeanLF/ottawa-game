import {
  attribute,
  Fn,
  faceDirection,
  float,
  fract,
  int,
  ivec2,
  max,
  mix,
  normalize,
  pow,
  select,
  sin,
  smoothstep,
  step,
  texture,
  textureLoad,
  transformNormalToView,
  varyingProperty,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { Actor } from '../core/actor.js';
import { openPeople, poseTable, ROW, skinTable, WIDE } from '../core/people.js';
import { COAT, dress, HAT, QUILT, SCARF } from '../core/wardrobe.js';
import { bodyOf, ownPoints, writeRow } from './limp.js';
import { hash, lampLight } from './tsl.js';
import { cityUniforms, uSnow } from './uniforms.js';

const MODELS = new URL('../../models/', import.meta.url);
const [HAT_BONE, SCARF_BONE, PROP_BONE] = [23, 24, 25];
const TORSO = 0b1_1101_1100_1111;
const THIGH = (1 << 14) | (1 << 18);
const SHIN = (1 << 15) | (1 << 19);
const HAND = (1 << 9) | (1 << 13);
const FOOT = (1 << 16) | (1 << 17) | (1 << 20) | (1 << 21);
const ABOVE = 0x1c03ffc;
const SKULL = (1 << 5) | (1 << 22) | (1 << 23);
const NECK = (1 << 4) | (1 << 24);
const [GAZE, STEPS, NAPE] = [1.4, 31, -0.045];
const INDOORS = 2048;
const HEM = 0.425;
const FALLS = 8;
const BRIM = 0.948;
export const SHADOW_LAYER = 1;

async function fetched(name) {
  const answer = await fetch(new URL(name, MODELS));
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  return answer;
}

async function picture(name, small) {
  const blob = await (await fetched(name)).blob();
  const image = await createImageBitmap(blob, small ? { resizeWidth: 1280, resizeQuality: 'high' } : undefined);
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export async function loadPeople(small = false) {
  const [bytes, skin, mask] = await Promise.all([
    fetched('people.bin').then((answer) => answer.arrayBuffer()),
    picture('people.webp', small),
    picture('people-mask.webp', false),
  ]);
  skin.colorSpace = THREE.SRGBColorSpace;
  const pack = openPeople(bytes);
  const shapes = skinTable(pack);
  const poses = poseTable(pack);
  const table = (data, high, format, type, wide = WIDE) => {
    const t = new THREE.DataTexture(data, wide, high, format, type);
    t.needsUpdate = true;
    return t;
  };
  return {
    cast: poses.cast,
    head: pack.head,
    sizes: shapes.sizes,
    base: shapes.base,
    skin,
    mask,
    shapes: table(shapes.data, shapes.high, THREE.RGBAIntegerFormat, THREE.UnsignedIntType),
    poses: table(poses.data, poses.high, THREE.RGBAFormat, THREE.FloatType),
    rows: poses.rows,
    live: table(new Float32Array(ROW * FALLS * 4), FALLS, THREE.RGBAFormat, THREE.FloatType, ROW),
    actor: (seed, wish) => new Actor(poses.cast, dress(poses.cast, seed, wish)),
  };
}

const pulled = (t, i) => textureLoad(t, ivec2(i.bitAnd(WIDE - 1), i.shiftRight(11)));
const turned = (q, v) => {
  const t = q.xyz.cross(v).mul(2).toVar();
  return v.add(t.mul(q.w)).add(q.xyz.cross(t));
};
const isIn = (set, bone) => float(int(set).shiftRight(bone).bitAnd(1));
export const unpacked = (n) => {
  const c = vec3(n.div(65536).floor(), n.div(256).floor().mod(256), n.mod(256)).div(255);
  return c.mul(c);
};

function posed(kit, level) {
  const { low, size } = kit.head;
  const out = {
    normal: varyingProperty('vec3', 'vTurned'),
    uv: varyingProperty('vec2', 'vAt'),
    cover: varyingProperty('vec4', 'vCover'),
    legs: varyingProperty('vec4', 'vLegs'),
    rise: varyingProperty('float', 'vRise'),
  };
  const place = attribute('aPlace', 'vec4');
  const pose = attribute('aPose', 'vec4');
  const more = attribute('aMore', 'vec4');
  const wraps = level === 0 ? attribute('aWraps', 'vec4') : null;
  const at = Fn(() => {
    const first = int(pose.w).mul(kit.sizes[level]).add(kit.base[level]);
    const word = pulled(kit.shapes, first.add(int(vertexIndex))).toVar();
    const point = vec3(float(word.x.bitAnd(0xffff)), float(word.x.shiftRight(16)), float(word.y.bitAnd(0xffff)))
      .div(65535)
      .mul(vec3(...size))
      .add(vec3(...low))
      .toVar();
    const flat = vec2(float(word.y.shiftRight(16).bitAnd(0xff)), float(word.y.shiftRight(24)))
      .div(127.5)
      .sub(1)
      .toVar();
    const deep = float(1).sub(flat.x.abs()).sub(flat.y.abs()).toVar();
    const fold = max(deep.negate(), 0).toVar();
    const normal = normalize(
      vec3(
        flat.x.sub(select(flat.x.greaterThanEqual(0), fold, fold.negate())),
        flat.y.sub(select(flat.y.greaterThanEqual(0), fold, fold.negate())),
        deep,
      ),
    ).toVar();
    const bones = [0, 5, 10].map((k) => int(word.w.shiftRight(k).bitAnd(31)).toVar());
    const w0 = float(word.w.shiftRight(15).bitAnd(0xff)).div(255).toVar();
    const w1 = float(word.w.shiftRight(23).bitAnd(0xff)).div(255).toVar();
    const weights = [w0, w1, max(float(1).sub(w0).sub(w1), 0).toVar()];
    const worn = int(more.z).toVar();
    const winter = step(0.5, uSnow).toVar();
    const has = (bit) => float(worn.div(bit).bitAnd(1));
    const lead = bones[0];
    const shown = select(
      lead.equal(HAT_BONE),
      has(HAT).mul(winter),
      select(
        lead.equal(SCARF_BONE),
        has(SCARF).mul(winter),
        select(lead.greaterThanEqual(PROP_BONE), has(16), float(1)),
      ),
    ).toVar();
    const sum = (set) => weights.reduce((n, w, k) => n.add(w.mul(isIn(set, bones[k]))), float(0));
    const tall = place.w;
    if (level < 2) {
      const rise = point.y.div(tall).toVar();
      const [trunk, thigh] = [sum(TORSO).toVar(), sum(THIGH).toVar()];
      const coat = trunk
        .add(thigh.mul(step(HEM, rise)))
        .mul(has(COAT))
        .mul(winter);
      point.addAssign(normal.mul(coat.mul(0.02)));
      const under = isIn((1 << 5) | (1 << 22), lead)
        .mul(step(BRIM, rise))
        .mul(has(HAT))
        .mul(winter)
        .toVar();
      const brim = vec3(0, tall.mul(BRIM), 0.015);
      point.assign(mix(point, brim.add(point.sub(brim).mul(0.78)), under));
      out.cover.assign(vec4(trunk, thigh, sum(HAND), float(lead)));
      out.legs.assign(vec4(sum(SHIN), sum(FOOT), has(COAT), has(QUILT)));
      out.uv.assign(vec2(float(word.z.bitAnd(0xffff)), float(word.z.shiftRight(16))).div(65535));
      out.rise.assign(rise);
    }
    if (level < 2) {
      const gaze = float(worn.shiftRight(5).bitAnd(63)).div(STEPS).sub(1).mul(GAZE);
      const twist = gaze.mul(sum(SKULL).add(sum(NECK).mul(0.4))).toVar();
      const [c, s] = [twist.cos().toVar(), twist.sin().toVar()];
      const swung = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
      point.assign(swung(point.sub(vec3(0, 0, NAPE))).add(vec3(0, 0, NAPE)));
      normal.assign(swung(normal));
    }
    const moved = vec3(0).toVar();
    const facing = vec3(0).toVar();
    bones.forEach((bone, k) => {
      const read = (row) =>
        [0, 1].map((o) => {
          const [texel, own] = [bone.mul(2).add(o), int(row).sub(kit.rows)];
          const baked = pulled(kit.poses, int(row).mul(ROW).add(texel));
          return select(own.lessThan(0), baked, textureLoad(kit.live, ivec2(texel, own))).toVar();
        });
      const [qa, ta] = read(pose.x);
      let [q, t] = [qa, ta.xyz];
      if (level === 0) {
        const [far, tb] = read(pose.y);
        const own = normalize(mix(qa, select(qa.dot(far).lessThan(0), far.negate(), far), pose.z)).toVar();
        const [over, tc] = read(wraps.z);
        const share = wraps.w.mul(isIn(ABOVE, bone));
        q = normalize(mix(own, select(own.dot(over).lessThan(0), over.negate(), over), share)).toVar();
        t = mix(mix(ta.xyz, tb.xyz, pose.z), tc.xyz, share);
      }
      moved.addAssign(turned(q, point).add(t).mul(weights[k]));
      if (level < 2) facing.addAssign(turned(q, normal).mul(weights[k]));
    });
    const sized = moved.mul(shown).mul(more.y).toVar();
    const roll = more.x;
    const tip = (v) =>
      vec3(v.x.mul(roll.cos()).sub(v.y.mul(roll.sin())), v.x.mul(roll.sin()).add(v.y.mul(roll.cos())), v.z);
    const yaw = more.w;
    const face = (v) =>
      vec3(v.x.mul(yaw.cos()).add(v.z.mul(yaw.sin())), v.y, v.z.mul(yaw.cos()).sub(v.x.mul(yaw.sin())));
    if (level < 2) out.normal.assign(face(tip(facing)));
    return face(tip(sized)).add(place.xyz);
  })();
  return { at, out };
}

function painted(kit, out) {
  const inks = attribute('aInks', 'vec4');
  const wraps = attribute('aWraps', 'vec4');
  const [top, bottom, hair, coat] = ['x', 'y', 'z', 'w'].map((k) => unpacked(inks[k]).toVarying());
  const hat = unpacked(wraps.x).toVarying();
  const [coated, quilt] = [out.legs.z, out.legs.w];
  const skin = texture(kit.skin, out.uv).rgb.toVar();
  const mask = texture(kit.mask, out.uv).rgb.toVar();
  const bone = out.cover.w.add(0.5).floor();
  const isHat = bone.equal(HAT_BONE);
  const isScarf = bone.equal(SCARF_BONE);
  const isProp = bone.greaterThanEqual(PROP_BONE);
  const dyed = (c, share, dye) => mix(c, c.mul(dye).div(kit.head.dye), share);
  const cell = fract(out.uv.mul(vec2(5, 4)));
  const card = step(0.5, cell.x)
    .mul(step(2 / 3, cell.y))
    .toVar();
  const locks = max(card, smoothstep(0.04, 0.5, mask.b));
  const own = dyed(dyed(dyed(skin, mask.r, top), mask.g, bottom), locks, hair);
  const fold = mix(float(1), skin.g.div(kit.head.dye), mask.r.add(mask.g).min(1).mul(0.7));
  const winter = step(0.5, uSnow);
  const [trunk, thigh, hand] = [out.cover.x, out.cover.y, out.cover.z];
  const trousers = step(0.5, thigh.add(out.legs.x)).mul(float(1).sub(mask.g));
  const legs = mix(own, bottom.mul(fold), trousers);
  const shod = mix(
    legs,
    skin.g
      .mul(0.3)
      .add(0.02)
      .mul(vec3(1, 0.8, 0.66)),
    step(0.5, out.legs.y),
  );
  const wrapped = coated.mul(step(0.5, trunk.add(hand).add(thigh.mul(step(HEM, out.rise)))));
  const seams = sin(out.rise.mul(150)).abs().pow(0.35).mul(0.45).add(0.55);
  const cloth = coat.mul(mix(fold.mul(0.5).add(0.5), seams, quilt));
  const warm = mix(shod, mix(cloth, coat.mul(0.4), step(trunk, hand)), wrapped);
  const body = mix(own, warm, winter);
  const knit = (across, along) =>
    sin(out.uv.x.mul(across))
      .mul(sin(out.uv.y.mul(along)))
      .mul(0.12)
      .add(0.94);
  const brim = step(out.uv.y, 0.42).mul(0.16).add(0.92);
  const fringe = step(0.5, fract(out.uv.y.mul(3)))
    .mul(0.35)
    .add(0.75);
  const c = select(
    isHat,
    hat.mul(knit(170, 90)).mul(brim),
    select(isScarf, hat.mul(knit(90, 60)).mul(fringe), select(isProp, skin, body)),
  );
  return { colour: c, card, solid: isHat.or(isScarf).or(card.lessThan(0.5)).or(mask.b.greaterThan(0.42)) };
}

function mesh(kit, level, count) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(kit.sizes[level] * 3), 3));
  const names = level < 2 ? ['aPlace', 'aPose', 'aMore', 'aInks', 'aWraps'] : ['aPlace', 'aPose', 'aMore'];
  const slots = names.map((name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  });
  g.instanceCount = 0;
  const m = new THREE.MeshStandardNodeMaterial({
    metalness: 0,
    roughness: 0.85,
    side: level === 0 ? THREE.DoubleSide : THREE.FrontSide,
  });
  const { at, out } = posed(kit, level);
  m.positionNode = at;
  if (level < 2) {
    const { colour, solid, card } = painted(kit, out);
    const lamp = cityUniforms.uInteriorGlow;
    const facing = normalize(out.normal).mul(select(card.greaterThan(0.5), float(1), faceDirection));
    m.normalNode = normalize(transformNormalToView(facing));
    m.colorNode = colour;
    const indoors = step(INDOORS - 0.5, attribute('aMore', 'vec4').z).toVarying();
    const street = vec3(1, 0.74, 0.46).mul(pow(lamp, 1.5)).mul(facing.y.mul(0.35).add(0.65)).mul(0.16);
    const cabin = lampLight.mul(facing.y.mul(0.2).add(0.36));
    m.emissiveNode = colour.mul(mix(street, cabin, indoors));
    m.aoNode = mix(float(1), float(0.55), indoors);
    if (level === 0) {
      const shown = attribute('aWraps', 'vec4').y.toVarying();
      m.maskNode = solid.and(shown.greaterThan(hash(out.uv.mul(977)).mul(0.98).add(0.005)));
    }
  }
  const body = new THREE.Mesh(g, m);
  body.frustumCulled = false;
  body.castShadow = level === 2;
  body.receiveShadow = level < 2;
  if (level === 2) body.layers.set(SHADOW_LAYER);
  return { body, slots, count, used: 0 };
}

export function makePeople(kit, { near = 44, middle = 340, reach = 30 } = {}) {
  const group = new THREE.Group();
  const levels = [mesh(kit, 0, near), mesh(kit, 1, middle), mesh(kit, 2, near + middle)];
  group.add(...levels.map((l) => l.body));
  const falls = [];
  let fallen = 0;
  let queue = [];
  let eye = null;

  function put(level, a) {
    const k = level.used++;
    const { look } = a;
    const [place, pose, more, inks, wraps] = level.slots;
    place.setXYZW(k, a.x, a.y, a.z, a.about.tall);
    pose.setXYZW(k, a.rowA, a.rowB, a.mix, look.who);
    if (level !== levels[0]) pose.setX(k, a.mix < 0.5 ? a.rowA : a.rowB);
    const gaze = STEPS + Math.round((Math.max(-GAZE, Math.min(GAZE, a.gaze)) / GAZE) * STEPS);
    const flags = look.worn + (a.prop ? 16 : 0) + 32 * gaze + (a.indoors ? INDOORS : 0);
    more.setXYZW(k, a.lean, a.scale, flags, a.yaw);
    if (!inks) return;
    inks.setXYZW(k, look.top, look.bottom, look.hair, look.coat);
    wraps.setXYZW(k, look.hat, a.shown, a.over, a.overMix);
  }

  return {
    group,
    body: (actor) => bodyOf(kit.cast[actor.look.who], kit.poses.image.data, actor),
    limp(actor, dt, points) {
      if (!falls.includes(actor)) falls[fallen++ % FALLS] = actor;
      const slot = falls.indexOf(actor);
      writeRow(kit.cast[actor.look.who], ownPoints(points, actor), kit.live.image.data, slot);
      kit.live.needsUpdate = true;
      return actor.follow(dt, kit.rows + slot);
    },
    room: near + middle,
    begin(camera) {
      eye = camera.position;
      queue = [];
    },
    add(actor) {
      if (actor.shown > 0) queue.push([Math.hypot(actor.x - eye.x, actor.y - eye.y, actor.z - eye.z), actor]);
    },
    end() {
      queue.sort((a, b) => a[0] - b[0]);
      for (const l of levels) l.used = 0;
      for (const [distance, a] of queue) {
        const level = distance < reach && levels[0].used < near ? levels[0] : levels[1];
        if (level.used >= level.count) break;
        put(level, a);
        put(levels[2], a);
      }
      for (const { body, slots, used } of levels) {
        body.geometry.instanceCount = used;
        body.visible = used > 0;
        for (const s of slots) {
          s.clearUpdateRanges();
          s.addUpdateRange(0, used * 4);
          s.needsUpdate = true;
        }
      }
    },
  };
}
