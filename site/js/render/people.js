import {
  attribute,
  clamp,
  dot,
  Fn,
  faceDirection,
  float,
  fract,
  int,
  ivec2,
  length,
  max,
  mix,
  normalize,
  pow,
  select,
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
import { clothTable, openClothes, openPeople, poseTable, ROW, skinTable, WIDE } from '../core/people.js';
import {
  BAGS,
  CUTS,
  dress,
  FARTHEST,
  FURS,
  GAZE,
  INDOORS,
  PROP,
  packed,
  SLOTS,
  STEPS,
  STYLES,
  seasonOf,
} from '../core/wardrobe.js';
import { folds, sewn } from './cloth.js';
import { bodyOf, ownPoints, writeRow } from './limp.js';
import { hash, lampLight, rgb } from './tsl.js';
import { cityUniforms, uFall, uSnow, uSpring } from './uniforms.js';

const MODELS = new URL('../../models/', import.meta.url);
const bits = (...bones) => bones.reduce((set, bone) => set | (1 << bone), 0);
const PROP_BONE = 23;
const TRUNK = bits(0, 1, 2, 3, 6, 10);
const ARMS = bits(7, 8, 11, 12);
const HANDS = bits(9, 13);
const LEGS = bits(14, 15, 18, 19);
const FEET = bits(16, 17, 20, 21);
const SKULL = bits(5, 22);
const NECK = bits(4);
const ABOVE = 0x7ffffc & ~bits(14, 15, 16, 17, 18, 19, 20, 21);
const NAPE = -0.045;
const SHAFT = 0.24;
const LOW = 0.11;
const FALLS = 8;
const SKATE = 0.055;
const COATED = 0.024;
const SEAT = 0.03;
const MAN = 1 << CUTS.man.shift;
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
  const [bytes, cloth, skin, mask] = await Promise.all([
    fetched('people.bin').then((answer) => answer.arrayBuffer()),
    fetched('clothes.bin').then((answer) => answer.arrayBuffer()),
    picture('people.webp', small),
    picture('people-mask.webp', false),
  ]);
  skin.colorSpace = THREE.SRGBColorSpace;
  const [pack, rack] = [openPeople(bytes), openClothes(cloth)];
  const [shapes, poses, clothes] = [skinTable(pack), poseTable(pack), clothTable(rack)];
  const table = (data, high, format, type, wide = WIDE) => {
    const t = new THREE.DataTexture(data, wide, high, format, type);
    t.needsUpdate = true;
    return t;
  };
  const words = ({ data, high }) => table(data, high, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
  const grown = poses.cast.map(({ about, joints }) => {
    const man = about.kind === 'man' || about.kind === 'boy';
    return { man, size: joints[14 * 3 + 1] / rack.head.limbs[man ? 'm' : 'w'].hip[1] };
  });
  return {
    cast: poses.cast,
    grown,
    head: pack.head,
    rack: rack.head,
    sizes: shapes.sizes,
    base: shapes.base,
    skin,
    mask,
    shapes: words(shapes),
    clothes: { words: words(clothes), levels: clothes.levels },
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
const worn = (slot) => int(attribute('aWear', 'vec4').z).shiftRight(SLOTS[slot].shift).bitAnd(SLOTS[slot].most);
const wears = (slot, name) => worn(slot).equal(SLOTS[slot].garments.indexOf(name) + 1);
const tall = () => wears('feet', 'boots').or(wears('feet', 'skates'));
const cutOf = (what) => {
  const { shift, names } = CUTS[what];
  return int(attribute('aWear', 'vec4').w)
    .shiftRight(shift)
    .bitAnd(names.length > 4 ? 7 : names.length - 1);
};

function dressed(kit, level, man) {
  const corner = int(vertexIndex);
  const at = int(0).toVar();
  const shown = float(0).toVar();
  for (const { name, from, size, base } of kit.clothes.levels[level].slots) {
    const [mine, id] = [corner.greaterThanEqual(from).and(corner.lessThan(from + size)), worn(name)];
    const here = id.sub(1).mul(2).add(man).mul(size).add(corner.sub(from)).add(base);
    at.assign(select(mine.and(id.greaterThan(0)), here, at));
    shown.assign(select(mine.and(id.greaterThan(0)), float(1), shown));
  }
  return { word: pulled(kit.clothes.words, at), shown };
}

const limb = (kit, man, names) => {
  const { w, m } = kit.rack.limbs;
  return names.map((name) => mix(vec3(...w[name]), vec3(...m[name]), float(man)).toVar());
};
function onto(p, joints) {
  const found = joints.slice(1).map((b, i) => {
    const way = b.sub(joints[i]);
    return joints[i].add(way.mul(clamp(dot(p.sub(joints[i]), way).div(dot(way, way)), 0, 1)));
  });
  return select(length(p.sub(found[0])).lessThan(length(p.sub(found[1]))), found[0], found[1]);
}
const mirrored = (near, point) => vec3(near.x.mul(select(point.x.lessThan(0), float(-1), float(1))), near.yz);

function tucked(kit, point, leg, shoe, man) {
  const near = vec3(point.x.abs(), point.yz).toVar();
  const line = onto(near, limb(kit, man, ['hip', 'knee', 'ankle']));
  const into = leg.and(wears('legs', 'trousers')).and(tall()).and(point.y.lessThan(SHAFT));
  const under = shoe.and(wears('legs', 'snow').or(wears('feet', 'low'))).and(point.y.greaterThan(0.1));
  const by = select(into, float(0.6), select(under, float(0.72), float(1)));
  return mirrored(line.add(near.sub(line).mul(by)), point);
}

function takenIn(kit, point, sum, man) {
  const [shoulder, elbow, wrist, hip, knee, ankle, neck, eye] = limb(kit, man, [
    ...['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'neck', 'eye'],
  ]);
  const near = vec3(point.x.abs(), point.yz).toVar();
  const shrunk = (centre, by) => centre.add(near.sub(centre).mul(by));
  const { y } = point;
  const hem = hemOf(kit, man).toVar();
  const coat = step(hem.add(0.02), y)
    .mul(float(1).sub(smoothstep(neck.y.sub(0.05), neck.y.sub(0.01), y)))
    .toVar();
  const spine = vec3(near.x.mul(0.72), y, mix(neck.z.mul(0.5), near.z, 0.5));
  const arm = shrunk(onto(near, [shoulder, elbow, wrist]), 0.68);
  const leg = onto(near, [hip, knee, ankle]).toVar();
  const covered = float(worn('legs').greaterThan(0));
  const shod = float(worn('feet').greaterThan(0));
  near.assign(mix(near, spine, coat.mul(sum(TRUNK))));
  near.assign(mix(near, arm, coat.mul(sum(ARMS))));
  const round = vec3(0, y, neck.z.add(0.012));
  const throat = near.sub(round);
  const tight = round.add(throat.mul(float(0.06).div(max(length(throat), 0.06))));
  const collar = step(neck.y.sub(0.07), y).mul(float(worn('outer').greaterThan(0)));
  near.assign(mix(near, tight, collar.mul(sum(TRUNK).add(sum(NECK)))));
  const legs = sum(LEGS).toVar();
  near.assign(mix(near, shrunk(leg, 0.7), covered.mul(legs).mul(step(y, hip.y.sub(0.08)))));
  const shaft = select(tall(), float(SHAFT), float(LOW)).mul(shod);
  near.assign(mix(near, shrunk(leg, 0.5), legs.mul(step(y, shaft))));
  const tails = legs
    .add(sum(bits(0)))
    .mul(smoothstep(hem.sub(0.2), hem.sub(0.1), y))
    .mul(step(y, hem.add(0.02)));
  near.assign(mix(near, shrunk(leg, 0.9), tails.mul(step(hem, 8))));
  near.assign(mix(near, shrunk(ankle, 0.3), shod.mul(sum(FEET))));
  near.assign(mix(near, shrunk(wrist, 0.82), float(worn('hands').greaterThan(0)).mul(sum(HANDS))));
  const skull = mix(float(0.955), float(1), float(man));
  const centre = vec3(0, eye.y.add(0.005), eye.z.sub(skull.mul(0.072)));
  const bald = vec3(0.081, 0.108, 0.1).mul(skull).toVar();
  const hooded = float(wears('head', 'hood'));
  const out = near.sub(centre).div(bald).toVar();
  const back = out.z.div(max(length(out.xz), 0.001));
  const brim = eye.y.add(0.022).add(back.mul(0.012)).sub(out.x.mul(out.x).mul(0.006));
  const over = mix(smoothstep(brim, brim.add(0.012), y), step(out.z, 0.62), hooded);
  const flat = centre.add(near.sub(centre).div(max(length(out).div(mix(float(0.95), float(1.12), hooded)), 1)));
  near.assign(mix(near, flat, over.mul(float(worn('head').greaterThan(0))).mul(sum(SKULL))));
  return mirrored(near, point);
}

function hemOf(kit, man) {
  let hem = float(9);
  SLOTS.outer.garments.forEach((name, i) => {
    const [w, m] = kit.rack.hems[name];
    hem = select(worn('outer').equal(i + 1), mix(float(w), float(m), float(man)), hem);
  });
  return hem;
}

function posed(kit, level, clothed) {
  const { low, size } = clothed ? kit.rack : kit.head;
  const out = {
    normal: varyingProperty('vec3', 'vTurned'),
    at: varyingProperty('vec4', 'vAt'),
    shade: varyingProperty('float', 'vShade'),
  };
  const place = attribute('aPlace', 'vec4');
  const pose = attribute('aPose', 'vec4');
  const more = attribute('aMore', 'vec4');
  const wraps = level === 0 ? attribute('aWraps', 'vec4') : null;
  const at = Fn(() => {
    const grown = place.w;
    const flags = int(more.z).toVar();
    const man = level < 2 ? cutOf('man').toVar() : null;
    const found = clothed ? dressed(kit, level, man) : null;
    const first = int(pose.w).mul(kit.sizes[level]).add(kit.base[level]);
    const word = (found?.word ?? pulled(kit.shapes, first.add(int(vertexIndex)))).toVar();
    const point = vec3(float(word.x.bitAnd(0xffff)), float(word.x.shiftRight(16)), float(word.y.bitAnd(0xffff)))
      .div(65535)
      .mul(vec3(...size))
      .add(vec3(...low))
      .toVar();
    if (!clothed) point.divAssign(grown);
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
    const lead = bones[0];
    const held = float(flags.div(PROP).bitAnd(1));
    const shown = (found?.shown ?? select(lead.greaterThanEqual(PROP_BONE), held, float(1))).toVar();
    const sum = (set) => weights.reduce((n, w, k) => n.add(w.mul(isIn(set, bones[k]))), float(0));
    if (level < 2) {
      const hem = hemOf(kit, man).toVar();
      const under = mix(float(0.45), float(1), smoothstep(0, 0.16, hem.sub(point.y)));
      const hung = step(point.y, hem).mul(step(hem, 8));
      if (clothed) {
        const print = word.z.toVar();
        const uv = vec2(float(print.bitAnd(0xfff)), float(print.shiftRight(12).bitAnd(0xfff)));
        const kind = int(print.shiftRight(24).bitAnd(15)).toVar();
        const shade = float(print.shiftRight(28)).div(15);
        const slot = (name) => {
          const { from, size } = kit.clothes.levels[level].slots.find((s) => s.name === name);
          return int(vertexIndex)
            .greaterThanEqual(from)
            .and(int(vertexIndex).lessThan(from + size));
        };
        const leg = slot('legs');
        out.at.assign(vec4(uv.div(4095).sub(0.5).mul(2), float(kind), 0));
        out.shade.assign(shade.mul(mix(float(1), under, hung.mul(float(leg)))));
        point.assign(select(leg.or(slot('feet')), tucked(kit, point, leg, slot('feet'), man), point));
        const behind = smoothstep(0, -0.6, normal.z)
          .mul(sum(TRUNK))
          .mul(float(slot('outer').and(cutOf('seat').equal(1))));
        point.z.addAssign(behind.mul(SEAT));
        const off = select(slot('back').and(worn('outer').greaterThan(0)), float(COATED), float(0));
        point.addAssign(normalize(vec3(point.x, 0, point.z.add(0.02))).mul(off));
      } else {
        const uv = vec2(float(word.z.bitAnd(0xffff)), float(word.z.shiftRight(16))).div(65535);
        out.at.assign(vec4(uv, float(lead), step(point.y, hem.add(0.09)).mul(step(hem, 8))));
        out.shade.assign(mix(float(1), under, hung.mul(sum(LEGS))));
        point.assign(takenIn(kit, point, sum, man));
      }
      const gaze = float(flags.div(GAZE).bitAnd(STEPS * 2 + 1))
        .div(STEPS)
        .sub(1)
        .mul(FARTHEST);
      const twist = gaze.mul(sum(SKULL).add(sum(NECK).mul(0.4))).toVar();
      const [c, s] = [twist.cos().toVar(), twist.sin().toVar()];
      const swung = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
      point.assign(swung(point.sub(vec3(0, 0, NAPE))).add(vec3(0, 0, NAPE)));
      normal.assign(swung(normal));
    }
    point.mulAssign(grown);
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
    if (level < 2) sized.y.addAssign(select(wears('feet', 'skates'), more.y.mul(SKATE), float(0)));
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
  const [top, bottom, hair] = ['x', 'y', 'z'].map((k) => unpacked(inks[k]).toVarying());
  const skin = texture(kit.skin, out.at.xy).rgb.toVar();
  const mask = texture(kit.mask, out.at.xy).rgb.toVar();
  const isProp = out.at.z.greaterThan(PROP_BONE - 0.5);
  const dyed = (c, share, dye) => mix(c, c.mul(dye).div(kit.head.dye), share);
  const cell = fract(out.at.xy.mul(vec2(5, 4)));
  const card = step(0.5, cell.x)
    .mul(step(2 / 3, cell.y))
    .toVar();
  const locks = max(card, smoothstep(0.04, 0.5, mask.b));
  const tail = mix(top, bottom, step(0.5, out.at.w));
  const own = dyed(dyed(dyed(skin, mask.r, tail), mask.g, bottom), locks, hair);
  return {
    colour: select(isProp, skin, own).mul(out.shade),
    solid: card.lessThan(0.5).or(mask.b.greaterThan(0.42)),
    rough: float(0.85),
    flip: card.greaterThan(0.5),
  };
}

function clothing(kit, out) {
  const [inks, wraps, wear] = [attribute('aInks', 'vec4'), attribute('aWraps', 'vec4'), attribute('aWear', 'vec4')];
  const coat = unpacked(inks.w);
  const one = (list, i, other) => list.reduce((all, hex, k) => select(i.equal(k), rgb(hex), all), other);
  const [hat, scarf, shoe] = [unpacked(wraps.x), unpacked(wear.y), unpacked(wear.x)];
  const colours = {
    ...{ skin: vec3(0.5, 0.3, 0.2), coat, trim: coat.mul(0.55), fur: one(FURS, cutOf('fur'), coat.mul(0.85)) },
    ...{ dark: vec3(0.012), shoe, hat, scarf, glove: select(cutOf('glove').equal(1), hat, vec3(0.018, 0.019, 0.022)) },
    ...{ leg: unpacked(inks.y), metal: vec3(0.55), bag: one(BAGS, cutOf('bag'), coat), straw: rgb('#cdb37a') },
    ...{ rim: unpacked(inks.x), lining: coat.mul(0.3), band: vec3(0.7) },
  };
  const kind = out.at.z;
  const ink = kit.rack.kinds.reduce((all, name, i) => select(kind.equal(i), colours[name], all), coat).toVarying();
  const second = scarf.toVarying();
  const style = int(attribute('aMore', 'vec4').z).bitAnd(15).toFloat().toVarying();
  const cuts = { hat: cutOf('hat').toFloat().toVarying(), coat: cutOf('coat').toFloat().toVarying() };
  const cloth = {
    ...{ ink, second, uv: out.at.xy, shade: out.shade },
    is: (name) => kind.sub(kit.rack.kinds.indexOf(name)).abs().lessThan(0.5),
    made: (name) => style.sub(STYLES.indexOf(name)).abs().lessThan(0.5),
    cut: (what, name) => cuts[what].sub(CUTS[what].names.indexOf(name)).abs().lessThan(0.5),
  };
  return { ...sewn(cloth), lean: folds(cloth) };
}

function mesh(kit, level, count) {
  const names = ['aPlace', 'aPose', 'aMore', ...(level < 2 ? ['aInks', 'aWraps', 'aWear'] : [])];
  const slots = names.map(() => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    return a;
  });
  const drawn = (clothed) => {
    const g = new THREE.InstancedBufferGeometry();
    const corners = clothed ? kit.clothes.levels[level].corners : kit.sizes[level];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    names.forEach((name, i) => {
      g.setAttribute(name, slots[i]);
    });
    g.instanceCount = 0;
    const m = new THREE.MeshStandardNodeMaterial({
      metalness: 0,
      side: level === 0 && !clothed ? THREE.DoubleSide : THREE.FrontSide,
    });
    const { at, out } = posed(kit, level, clothed);
    m.positionNode = at;
    if (level < 2) {
      const { colour, rough, solid, flip, lean } = (clothed ? clothing : painted)(kit, out);
      const lamp = cityUniforms.uInteriorGlow;
      const front = clothed ? float(1) : select(flip, float(1), faceDirection);
      const plain = normalize(out.normal).mul(front).toVar();
      const side = normalize(
        vec3(0, 1, 0)
          .cross(plain)
          .add(vec3(1e-4, 0, 0)),
      );
      const facing =
        clothed && level === 0 ? normalize(plain.sub(side.mul(lean.x)).sub(plain.cross(side).mul(lean.y))) : plain;
      m.normalNode = normalize(transformNormalToView(facing));
      m.colorNode = colour;
      m.roughnessNode = rough;
      const indoors = step(INDOORS - 0.5, attribute('aMore', 'vec4').z).toVarying();
      const street = vec3(1, 0.74, 0.46).mul(pow(lamp, 1.5)).mul(facing.y.mul(0.35).add(0.65)).mul(0.16);
      const cabin = lampLight.mul(facing.y.mul(0.2).add(0.36));
      m.emissiveNode = colour.mul(mix(street, cabin, indoors));
      m.aoNode = mix(float(1), float(0.55), indoors);
      if (level === 0) {
        const shown = attribute('aWraps', 'vec4').y.toVarying();
        const there = shown.greaterThan(hash(out.at.xy.mul(977)).mul(0.98).add(0.005));
        m.maskNode = clothed ? there : solid.and(there);
      }
    }
    const body = new THREE.Mesh(g, m);
    body.frustumCulled = false;
    body.castShadow = level === 2;
    body.receiveShadow = level < 2;
    if (level === 2) body.layers.set(SHADOW_LAYER);
    return body;
  };
  return { bodies: level < 2 ? [drawn(false), drawn(true)] : [drawn(false)], slots, count, used: 0 };
}

export function makePeople(kit, { near = 44, middle = 340, reach = 30 } = {}) {
  const group = new THREE.Group();
  const levels = [mesh(kit, 0, near), mesh(kit, 1, middle), mesh(kit, 2, near + middle)];
  group.add(...levels.flatMap((l) => l.bodies));
  const falls = [];
  let fallen = 0;
  let queue = [];
  let eye = null;
  let season = 'summer';

  function put(level, a) {
    const k = level.used++;
    const { look } = a;
    const [place, pose, more, inks, wraps, wear] = level.slots;
    const { size, man } = kit.grown[look.who];
    const outfit = look[season];
    place.setXYZW(k, a.x, a.y, a.z, size);
    pose.setXYZW(k, a.rowA, a.rowB, a.mix, look.who);
    if (level !== levels[0]) pose.setX(k, a.mix < 0.5 ? a.rowA : a.rowB);
    more.setXYZW(k, a.lean, a.scale, packed(outfit.style, a), a.yaw);
    if (!inks) return;
    inks.setXYZW(k, outfit.top, outfit.bottom, look.hair, outfit.coat);
    wraps.setXYZW(k, outfit.hat, a.shown, a.over, a.overMix);
    wear.setXYZW(k, outfit.shoe, outfit.scarf, outfit.wears, outfit.cut + (man ? MAN : 0));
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
      season = seasonOf(uSnow.value, uFall.value, uSpring.value);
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
      for (const { bodies, slots, used } of levels) {
        for (const body of bodies) {
          body.geometry.instanceCount = used;
          body.visible = used > 0;
        }
        for (const s of slots) {
          s.clearUpdateRanges();
          s.addUpdateRange(0, used * 4);
          s.needsUpdate = true;
        }
      }
    },
  };
}
