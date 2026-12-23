import {
  cameraPosition,
  Fn,
  float,
  floor,
  fract,
  length,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FINER, layRock } from '../core/ledges.js';
import { STREET } from '../core/valley.js';
import { hash, noise, rgb } from './tsl.js';
import { uFall, uSnow } from './uniforms.js';

const LAP = 0.05;

export const limestone = Fn(([p, y, n, away]) => {
  const near = float(1)
    .sub(smoothstep(220, 1300, away))
    .toVar();
  const along = select(n.x.abs().greaterThan(n.y.abs()), p.y, p.x).toVar();
  const h = y.add(noise(p.mul(0.011)).mul(1.6)).toVar();
  const thin = h.div(0.62);
  const tone = hash(vec2(floor(h.div(1.7)), 3))
    .mul(0.5)
    .add(hash(vec2(floor(thin), 9)).mul(0.5));
  const patch = noise(vec2(along.mul(0.16), y.mul(0.5))).toVar();
  const grain = noise(vec2(along.mul(3.1), y.mul(3.7)))
    .mul(0.6)
    .add(noise(vec2(along.mul(9), y.mul(11))).mul(0.4))
    .toVar();
  const out = mix(rgb('#77746b'), rgb('#b5afa0'), tone.mul(0.55).add(patch.mul(0.45))).toVar();
  out.mulAssign(grain.sub(0.5).mul(near).mul(0.3).add(1));
  const seam = smoothstep(0.14, 0, fract(thin)).mul(
    hash(vec2(floor(thin), 21))
      .mul(0.6)
      .add(0.2),
  );
  const row = hash(vec2(floor(h.div(1.7)), 5));
  const split = along
    .add(noise(vec2(along.mul(0.35), h.mul(0.9))).mul(2.2))
    .div(row.mul(4.5).add(3.4))
    .add(row.mul(9));
  const cracked = smoothstep(0.4, 0.75, hash(vec2(floor(split), row.mul(50))));
  const joint = smoothstep(0.035, 0, fract(split).sub(0.03).abs()).mul(cracked);
  out.mulAssign(float(1).sub(max(seam, joint.mul(0.75)).mul(near).mul(0.62)));
  const damp = smoothstep(0.55, 0.78, noise(vec2(along.mul(0.19), y.mul(0.03).add(4))));
  out.mulAssign(mix(vec3(1), vec3(0.5, 0.49, 0.46), damp.mul(0.8)));
  const rust = smoothstep(0.6, 0.85, noise(vec2(along.mul(0.12).add(70), y.mul(0.05))));
  out.assign(mix(out, rgb('#8f7450'), rust.mul(0.14)));
  const lichen = smoothstep(0.68, 0.84, noise(vec2(along.mul(0.8).add(9), y.mul(1.1))));
  return mix(out, rgb('#c9c6b4'), lichen.mul(0.35).mul(near));
});

export function stoneMaterial(edge = float(1)) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.94 });
  const n = normalWorldGeometry;
  const p = positionWorld;
  const away = length(p.sub(cameraPosition));
  m.colorNode = Fn(() => {
    const rock = limestone(p.xz, p.y, n.xz, away);
    const n2 = noise(p.xz.mul(0.42));
    const fine = noise(p.xz.mul(3.1));
    const soil = mix(rgb('#544a35'), rgb('#7a6c4e'), fine);
    const green = mix(mix(rgb('#3f5d2b'), rgb('#6d8641'), fine), rgb('#94703a'), uFall.mul(0.55));
    const cover = mix(soil, green, smoothstep(0.25, 0.5, n2.mul(0.7).add(fine.mul(0.3))));
    const bare = smoothstep(0.62, 0.86, edge.add(n2.sub(0.5).mul(0.5)).add(fine.sub(0.5).mul(0.3)));
    const top = mix(cover, rock.mul(1.06), bare);
    const out = mix(rock, top, smoothstep(0.55, 0.85, n.y));
    return mix(out, vec3(0.86, 0.9, 0.96), uSnow.mul(smoothstep(0.5, 0.8, n.y)).mul(0.95));
  })();
  return m;
}

const mesh = (attributes, material, index) => {
  const g = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(attributes)) g.setAttribute(name, attribute);
  if (index) g.setIndex(index);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
};

export function makeLedges({ valley, rock, cells, look, stone, bank }) {
  const laid = layRock(valley, rock, cells);
  const [position, keep] = [[], []];
  const looks = { ground: [], slope: [], shore: [] };
  const index = [];
  const ids = new Map();
  for (const { corners, from, at } of laid.turf) {
    const [t, ci, cj] = from;
    const [u0, v0] = [at[0] % FINER, at[1] % FINER];
    const [a, b, c, d] = corners.map(({ x, y, z }, k) => {
      const [u, v] = [u0 + (k === 1 || k === 2), v0 + (k > 1)];
      const key = `${at[0] + u - u0},${at[1] + v - v0}`;
      if (ids.has(key)) return ids.get(key);
      const id = position.length / 3;
      position.push(x, y, z, x, STREET, z);
      keep.push(STREET - y, y - STREET + LAP);
      const seen = look(t, ci, cj, u / FINER, v / FINER);
      const [stony, , , grassy] = seen.ground;
      seen.ground[0] = stony * 0.15;
      seen.ground[3] = Math.min(255, grassy + stony * 0.85);
      for (const name of Object.keys(looks)) looks[name].push(...seen[name], ...seen[name]);
      ids.set(key, id);
      return id;
    });
    if (corners.some(({ y }) => y < STREET)) index.push(a, d, c, a, c, b);
    if (corners.some(({ y }) => y > STREET)) index.push(...[a, d, c, a, c, b].map((v) => v + 1));
  }
  const bytes = (list) => new THREE.BufferAttribute(new Uint8Array(list), 4, true);
  const out = [];
  if (laid.stone.position.length)
    out.push(
      mesh(
        {
          position: new THREE.Float32BufferAttribute(laid.stone.position, 3),
          normal: new THREE.Float32BufferAttribute(laid.stone.normal, 3),
          edge: new THREE.Float32BufferAttribute(laid.stone.edge, 1),
        },
        stone,
      ),
    );
  if (index.length)
    out.push(
      mesh(
        {
          position: new THREE.Float32BufferAttribute(position, 3),
          keep: new THREE.Float32BufferAttribute(keep, 1),
          ground: bytes(looks.ground),
          slope: new THREE.BufferAttribute(new Int8Array(looks.slope), 4, true),
          shore: bytes(looks.shore),
        },
        bank,
        index,
      ),
    );
  return out;
}
