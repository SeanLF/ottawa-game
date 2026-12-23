import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  abs,
  attribute,
  cameraPosition,
  clamp,
  dot,
  faceDirection,
  float,
  floor,
  fwidth,
  length,
  max,
  mix,
  normalGeometry,
  normalize,
  positionGeometry,
  positionWorld,
  reflect,
  select,
  sin,
  smoothstep,
  step,
  texture,
  transformNormalToView,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { placeIn, RAIL, SPEED } from '../core/tramway.js';
import { SHADOW_LAYER } from './people.js';
import { hash, lampLight, night, noise, rgb, snowOn } from './tsl.js';
import { cityUniforms as U, uClock } from './uniforms.js';

const MODELS = new URL('../../models/', import.meta.url);
const [PAINT, PLAIN, METAL, WOOD, RUBBER, LAMP, HEAD, FLOOR, STRAP, SCREEN, GLOSS, WINDOW] = Array(12).keys();
const ROUGH = {
  [PAINT]: 0.38,
  [PLAIN]: 0.72,
  [METAL]: 0.34,
  [WOOD]: 0.5,
  [RUBBER]: 0.88,
  [GLOSS]: 0.16,
  [WINDOW]: 0.16,
};
const SHINE = { [PAINT]: 0.05, [METAL]: 0.42, [GLOSS]: 0.07, [WINDOW]: 0.09 };
const [NEAR, SHADED] = [62, 700];
const CLOSE = 5;
const CELL = [200, 28, 5];
const PUSH = 0.05;
const SWAY = 0.09;

function plain(source) {
  const g = new THREE.BufferGeometry();
  const copy = (name, size, by = 1) => {
    const a = source.attributes[name];
    const out = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k) * by;
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  };
  copy('position', 3, 0.001);
  copy('normal', 3);
  copy('color', 3);
  copy('_bake', 4);
  g.setIndex(source.index);
  return g;
}

export async function loadTram() {
  const [bytes, spec] = await Promise.all([
    fetch(new URL('tram.bin', MODELS)).then((answer) => answer.arrayBuffer()),
    fetch(new URL('vehicles.json', MODELS)).then((answer) => answer.json()),
  ]);
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const parts = {};
  gltf.scene.traverse((m) => {
    if (m.isMesh) parts[m.name] = plain(m.geometry);
  });
  return { parts, spec: spec.tram };
}

const turned = (v, a) => vec3(v.x.mul(a.cos()).add(v.z.mul(a.sin())), v.y, v.z.mul(a.cos()).sub(v.x.mul(a.sin())));

function mirror(facing) {
  const ray = reflect(normalize(positionWorld.sub(cameraPosition)), facing);
  const roofs = noise(vec2(ray.x.mul(9), ray.z.mul(9)))
    .mul(0.2)
    .add(0.1);
  const sky = mix(U.uSkyHorizonColor, U.uSkyTopColor, smoothstep(0.2, 0.95, ray.y));
  const street = U.uSkyHorizonColor.mul(mix(vec3(0.2, 0.18, 0.16), vec3(0.4, 0.36, 0.3), smoothstep(-0.6, 0.2, ray.y)));
  return mix(street, sky, smoothstep(roofs.sub(0.06), roofs.add(0.06), ray.y));
}
const grazing = (facing) => {
  const view = normalize(cameraPosition.sub(positionWorld));
  return float(1)
    .sub(clamp(abs(dot(facing, view)), 0, 1))
    .pow(4);
};

function placed(material, spec, bends) {
  const at = attribute('aAt', 'vec4');
  const more = attribute('aMore', 'vec4');
  const p = positionGeometry;
  const kind = floor(attribute('_bake', 'vec4').x.mul(255).add(0.5));
  const sway = sin(uClock.mul(2.3).add(p.z.mul(2.1)).add(at.x))
    .mul(more.y)
    .mul(max(float(2.4).sub(p.y), 0))
    .mul(step(abs(kind.sub(STRAP)), 0.5));
  const yaw = bends ? at.w.add(more.y.mul(p.z.div(spec.joint))) : at.w;
  material.positionNode = turned(vec3(p.x, p.y, p.z.add(bends ? 0 : sway)), yaw).add(at.xyz);
  const facing = normalize(turned(normalGeometry, yaw).toVarying());
  return { facing, more };
}

function bodyMaterial(spec, bends) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const { facing, more } = placed(m, spec, bends);
  const [p, n] = [positionGeometry, normalGeometry];
  const bake = attribute('_bake', 'vec4');
  const kind = floor(bake.x.mul(255).add(0.5));
  const is = (k) => step(abs(kind.sub(k)), 0.5);
  const pick = (table, other) =>
    Object.entries(table).reduce((sum, [k, v]) => sum.add(is(Number(k)).mul(v - other)), float(other));
  const own = attribute('color', 'vec3');
  const base = own.mul(own);

  const { low, rise, from, over } = spec.sheer;
  const along = clamp(p.z.sub(from).div(over), 0, 1).mul(bake.w);
  const above = p.y.sub(along.mul(along).mul(rise).add(low));
  const soft = fwidth(above).max(0.0004);
  const line = (at, wide) => smoothstep(soft, soft.negate(), abs(above.sub(at)).sub(wide));
  const upper = mix(rgb('#0d0f11'), rgb('#efe4cc'), step(2.3, p.y));
  const hull = mix(rgb('#a81e1a'), upper, smoothstep(soft.negate(), soft, above));
  const dust = smoothstep(0.6, 0.15, p.y).mul(
    noise(vec2(p.z.mul(2.6), p.y.mul(7)))
      .mul(0.6)
      .add(0.2),
  );
  const livery = mix(mix(hull, rgb('#e0b063'), line(-0.055, 0.008)), rgb('#5f554a'), dust.mul(0.6));

  const side = step(0.6, abs(n.x));
  const run = mix(p.x, p.z, side);
  const cross = mix(p.z.add(p.y.mul(1.7)), p.y, side);
  const grain = noise(vec2(run.mul(3), cross.mul(75)))
    .mul(0.34)
    .add(noise(vec2(run.mul(11), cross.mul(230))).mul(0.16))
    .add(hash(vec2(floor(cross.mul(10.5)), floor(run.mul(1.6)))).mul(0.16))
    .add(0.66);
  const fleck = hash(floor(p.xz.mul(130)));
  const flecked = base.mul(fleck.mul(0.22).add(0.86)).add(step(0.965, fleck).mul(0.16));

  const paint = select(
    kind.equal(PAINT),
    livery,
    select(kind.equal(WOOD), base.mul(grain), select(kind.equal(FLOOR), flecked, base)),
  );
  const colour = mix(paint, snowOn(paint, 0.85), smoothstep(0.55, 0.9, facing.y).mul(step(2.62, p.y)));
  const inside = lampLight.mul(bake.z);
  const shine = pick(SHINE, 0).toVar();
  const gleam = mirror(facing)
    .mul(shine.add(grazing(facing).mul(step(0.001, shine)).mul(0.5)))
    .mul(bake.y);
  const lead = mix(vec3(1.1, 0.03, 0.02), vec3(1, 0.93, 0.8).mul(mix(1.3, 5, night)), more.x);
  const lit = is(LAMP)
    .mul(vec3(1, 0.86, 0.64).mul(mix(1.1, 2.4, night)))
    .add(is(HEAD).mul(lead).mul(base))
    .add(is(SCREEN).mul(base).mul(0.9))
    .add(
      is(WINDOW)
        .mul(vec3(1, 0.8, 0.52))
        .mul(U.uInteriorGlow.sub(0.4).max(0))
        .mul(1.5),
    );
  m.colorNode = colour;
  m.roughnessNode = pick(ROUGH, 0.8);
  m.aoNode = bake.y;
  m.normalNode = normalize(transformNormalToView(facing.mul(faceDirection)));
  m.emissiveNode = colour.mul(inside).add(gleam).add(lit);
  return m;
}

function glassMaterial(spec) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const { facing } = placed(m, spec);
  const edge = grazing(facing);
  const outside = step(0, faceDirection);
  m.colorNode = mirror(facing.mul(faceDirection)).mul(mix(1, 1.05, outside));
  m.opacityNode = mix(edge.mul(0.3).add(0.03), edge.mul(0.75).add(0.17), outside);
  return m;
}

function signMaterial(sheet, rows) {
  const m = new THREE.MeshBasicNodeMaterial();
  const at = attribute('aAt', 'vec4');
  const more = attribute('aMore', 'vec4');
  const flat = vec3(positionGeometry.x.mul(more.y), positionGeometry.y.mul(more.z), positionGeometry.y.mul(more.w));
  m.positionNode = turned(flat, at.w).add(at.xyz);
  const row = more.x.toVarying();
  const [wide, high, across] = CELL;
  const cell = vec2(row.mod(across), floor(row.div(across)));
  const dots = uv().mul(vec2(wide, high));
  const read = texture(sheet, vec2(cell.x.add(uv().x).div(across), cell.y.add(uv().y.oneMinus()).div(rows)));
  const dot_ = smoothstep(0.62, 0.3, length(dots.fract().sub(0.5)));
  const close = smoothstep(0.9, 0.25, max(fwidth(dots.x), fwidth(dots.y)));
  m.colorNode = vec3(1, 0.62, 0.16)
    .mul(read.r)
    .mul(mix(0.85, dot_.mul(1.5), close))
    .mul(2.1)
    .add(vec3(0.012, 0.011, 0.01));
  return m;
}

function printed(words) {
  const [wide, high, across] = CELL;
  const rows = Math.ceil(words.length / across);
  const canvas = document.createElement('canvas');
  canvas.width = wide * across;
  canvas.height = high * rows;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  words.forEach((word, i) => {
    let size = 23;
    do ctx.font = `600 ${size--}px Jost, sans-serif`;
    while (ctx.measureText(word).width > wide - 10 && size > 9);
    ctx.fillText(word, ((i % across) + 0.5) * wide, (Math.floor(i / across) + 0.54) * high);
  });
  const sheet = new THREE.CanvasTexture(canvas);
  sheet.magFilter = THREE.NearestFilter;
  sheet.minFilter = THREE.LinearFilter;
  sheet.generateMipmaps = false;
  sheet.flipY = false;
  return { sheet, rows };
}

function crew(geometry, material, most, { shade = false, order = 0 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
  g.setIndex(geometry.index);
  const [at, more] = ['aAt', 'aMore'].map((name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  });
  g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.castShadow = shade;
  mesh.receiveShadow = !shade;
  if (shade) mesh.layers.set(SHADOW_LAYER);
  let used = 0;
  return {
    mesh,
    begin() {
      used = 0;
    },
    put(x, y, z, yaw, a = 0, b = 0, c = 0, d = 0) {
      if (used >= most) return;
      at.setXYZW(used, x, y, z, yaw);
      more.setXYZW(used++, a, b, c, d);
    },
    end() {
      g.instanceCount = used;
      mesh.visible = used > 0;
      at.needsUpdate = more.needsUpdate = true;
    },
  };
}

export function makeTramMeshes({ parts, spec }, words, most) {
  const group = new THREE.Group();
  const [body, glass] = [bodyMaterial(spec), glassMaterial(spec)];
  const { sheet, rows } = printed(words);
  const all = [];
  const add = (geometry, material, most, more) => {
    const c = crew(geometry, material, most, more);
    group.add(c.mesh);
    all.push(c);
    return c;
  };
  const kinds = Object.keys(spec.parts);
  const each = (suffix, material, most, more) =>
    Object.fromEntries(kinds.map((k) => [k, add(parts[k + suffix], material, most, more)]));
  const near = each('', body, CLOSE * 2);
  const far = each('-far', body, most * 2);
  const shade = each('-shade', new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), 240, { shade: true });
  for (const { mesh } of Object.values(shade)) {
    placed(mesh.material, spec);
  }
  const doors = add(parts.door, body, CLOSE * 16);
  const folds = add(parts.bellows, bodyMaterial(spec, true), CLOSE * 4);
  const signs = add(new THREE.PlaneGeometry(1, 1), signMaterial(sheet, rows), CLOSE * 30);
  const panes = each('-glass', glass, CLOSE * 2, { order: 2 });
  const doorPanes = add(parts['door-glass'], glass, CLOSE * 16, { order: 2 });

  function leaves(frame, turn, { dir, doors: open }) {
    const slide = open * (spec.leaf - 0.01);
    for (const side of [1, -1]) {
      const own = side === (turn ? dir : -dir) ? 1 : 0;
      for (const middle of spec.parts[frame.part].doors)
        for (const way of [1, -1]) {
          const x = side * (spec.wide / 2 - 0.006 + own * PUSH * Math.min(1, open * 7));
          const p = placeIn(frame, [x, 0, middle + way * (spec.leaf / 2 + slide * own)]);
          for (const c of [doors, doorPanes]) c.put(p.x, p.y, p.z, frame.yaw + (side > 0 ? 0 : Math.PI));
        }
    }
  }
  function board(frame, spot, row, wide, high, tilt = 0) {
    const p = placeIn(frame, spot);
    signs.put(p.x, p.y, p.z, p.yaw, row, wide, high, tilt);
  }
  function lettered(frame, { sign }) {
    const { ends, boards } = spec.parts[frame.part];
    if (frame.part === 'cab') board(frame, [0, 2.47, 2.775, 0], sign, 1.26, 0.19, -0.05);
    for (const x of [1, -1]) for (const z of boards) board(frame, [x * 1.105, 2.2, z, x * 90], sign, 0.92, 0.13);
    const low = ends[0] + spec.joint + 0.35;
    for (const z of frame.part === 'cab' ? [low] : [low, -low])
      for (const way of [1, -1]) board(frame, [0, 2.42, z + way * 0.047, way > 0 ? 0 : 180], sign, 0.86, 0.13);
  }

  return {
    group,
    draw(trams) {
      for (const c of all) c.begin();
      trams.forEach((tram, rank) => {
        const full = tram.far < NEAR && rank < CLOSE;
        tram.frames.forEach((frame, i) => {
          const { x, z, yaw, part, bend } = frame;
          const { turn } = spec.sections[i];
          const lead = (turn ? -1 : 1) === tram.dir ? 1 : 0;
          if (tram.far < SHADED) shade[part].put(x, RAIL, z, yaw);
          if (!full) {
            far[part].put(x, RAIL, z, yaw, lead);
            return;
          }
          near[part].put(x, RAIL, z, yaw, lead, (SWAY * tram.v) / SPEED);
          panes[part].put(x, RAIL, z, yaw);
          leaves(frame, turn, tram);
          lettered(frame, tram);
          if (i === tram.frames.length - 1) return;
          const j = placeIn(frame, [0, 0, spec.parts[part].ends[turn ? 1 : 0]]);
          folds.put(j.x, RAIL, j.z, yaw + (turn ? Math.PI : 0) - bend, 0, bend);
        });
      });
      for (const c of all) c.end();
    },
  };
}
