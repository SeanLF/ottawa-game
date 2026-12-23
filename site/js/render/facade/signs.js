import {
  attribute,
  dFdx,
  dFdy,
  exp2,
  Fn,
  float,
  floor,
  fract,
  int,
  mat4,
  max,
  mix,
  positionGeometry,
  select,
  smoothstep,
  step,
  texture,
  transformNormalToView,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { fasciasOf, layoutOf, pointOn } from '../../core/facade.js';
import { chance, lotsNear } from '../../core/lots.js';
import { tableNoiseFiltered } from '../../vendor/slop/facade-tools.js';
import { glow, not } from './frame.js';
import { makeSheets, SHEET } from './lettering.js';
import { BOARDS, boardOf, paintOf, styleOf, toneOf } from './looks.js';

const SLOTS = 256;
const QUADS = 1400;
const FLOATS = 20;
const REACH = 125;
const CEILING = 110;
const STEP = 9;
const PATIENCE = 2.2;
const HANG = 0.78;
const CLOTH = 3;
const DROP = 1.25;
const TEXT = 0;
const BADGE = 1;
const PLATE = 2;
const NEONS = ['#ff5a4a', '#ffb03a', '#58d8c8', '#ff7ab8', '#8ab4ff', '#d8ff8a'];
const GOLD = '#e0b85a';
const CREAM = '#efe4c8';
const DARK = '#2a211c';
const IRON = '#26282a';
const LAMP = vec3(1, 0.7, 0.4);

const colour = new THREE.Color();
const linear = (hex) => colour.set(hex).toArray();
const luminance = (hex) => {
  const [r, g, b] = linear(hex);
  return r * 0.3 + g * 0.59 + b * 0.11;
};

function quadsFor(lots, i, b, rank, trade) {
  const { kind } = styleOf(trade, b.seed, rank);
  const u = (salt) => chance(b.seed, salt + rank * 11);
  const [ground, paint] = BOARDS[boardOf(toneOf(b.seed), rank)];
  const front = paintOf(b, rank);
  const plain = luminance(front) > 0.2 ? DARK : u(400) < 0.5 ? GOLD : CREAM;
  const ink = kind === 'board' ? paint : kind === 'neon' ? NEONS[Math.floor(u(401) * NEONS.length)] : plain;
  const quads = [];
  const add = (side, at, y, out, width, height, rest) => {
    const p = pointOn(lots, i, b, side, at, out);
    quads.push({ x: p.x, y, z: p.z, nx: p.nx, nz: p.nz, width, height, mode: TEXT, lit: 0, ink, back: null, ...rest });
  };
  const lit = kind === 'neon' ? 2 : trade.awake ? 1 : 0.5;
  fasciasOf(b)
    .filter((f) => f.rank === rank)
    .forEach(({ side, u: at, y, width, height }, k) => {
      if (trade.goods === 'papered') {
        const wide = Math.min(1.5, width - 0.2);
        add(side, at, 1.75, 0.02, wide, wide * 0.42, { ink: '#8c2219', back: '#ded6c2', lit: 0, square: true });
        return;
      }
      const own = b.use === 'workshop' && kind !== 'neon' ? { ink: paint, back: ground } : {};
      add(side, at, y + height / 2, 0.04, width - 0.4, height, { lit, ...own });
      if (kind === 'gilt' && width > 2.4 && b.use !== 'workshop')
        add(side, at, b.shop.head - 0.95, 0.02, Math.min(3, width * 0.6), 0.36, { ink: GOLD, lit: 0 });
      if (k || (kind !== 'banner' && u(402) > (kind === 'neon' ? 0.35 : 0.5))) return;
      const post = pointOn(lots, i, b, side, u(403) < 0.5 ? at - width / 2 : at + width / 2, 0.16 + HANG / 2);
      const flag = kind === 'banner';
      const top = Math.min(b.shop.head + 0.15, 3.15) + (flag ? 0.35 : 0);
      for (const turn of [1, -1]) {
        const beside = { x: post.x - post.nz * turn * 0.012, z: post.z + post.nx * turn * 0.012 };
        const facing = { nx: -post.nz * turn, nz: post.nx * turn };
        const hung = { mode: BADGE, lit, ink, back: kind === 'board' ? ground : front, ...beside, ...facing };
        const tall = flag ? DROP : HANG;
        const round = flag ? CLOTH : Math.floor(u(404) * 3);
        quads.push({ ...hung, y: top - tall / 2, width: HANG, height: tall, round });
        quads.push({ ...hung, mode: PLATE, back: IRON, lit: 0, y: top + 0.05, width: HANG + 0.2, height: 0.05 });
      }
    });
  return quads;
}

function signMaterial(sheets) {
  const mat = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, metalness: 0 });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2;
  const [place, turn, look, ink, back] = [0, 1, 2, 3, 4].map((k) => attribute(`sign${k}`, 'vec4'));
  const normal = vec3(turn.x, 0, turn.y);
  const right = vec3(turn.y, 0, turn.x.negate());
  mat.positionNode = place.xyz
    .add(right.mul(positionGeometry.x).mul(turn.z))
    .add(vec3(0, positionGeometry.y.mul(turn.w), 0));
  mat.normalNode = transformNormalToView(varying(normal, 'vSignNormal').normalize());
  const V = Object.fromEntries(
    Object.entries({ look, ink, back, size: vec2(turn.z, turn.w) }).map(([k, v]) => [k, varying(v, `vSign_${k}`)]),
  );

  const drawn = Fn(() => {
    const p = uv().sub(0.5).mul(V.size).toVar();
    const badge = step(0.5, V.look.x).toVar();
    const blank = step(1.5, V.look.x);
    const extent = V.look.z;
    const long = select(V.look.w.greaterThan(3.5), 0.86, 1);
    const high = V.size.y.min(V.size.x.mul(long).div(extent.mul(8)));
    const cloth = step(2.5, V.look.w).mul(badge).mul(not(blank)).toVar();
    const scale = mix(vec2(high.mul(8), high), vec2(V.size.x), badge).toVar();
    const at = p.div(scale).add(0.5).toVar();
    const texels = mix(vec2(SHEET.width, SHEET.line), vec2(SHEET.badge), badge);
    const dx = dFdx(p).div(scale).mul(texels);
    const dy = dFdy(p).div(scale).mul(texels);
    const level = max(dx.length(), dy.length()).mul(0.8).max(1).log2().min(3).toVar();
    const layer = int(V.look.y.add(0.5));
    const read = (n) => {
      const shrink = exp2(n.negate());
      const main = vec2(0, not(shrink).mul(128));
      const side = vec2(
        select(n.lessThan(0.5), 256, 384),
        select(
          n.lessThan(0.5),
          64,
          not(exp2(float(1).sub(n)))
            .mul(128)
            .add(64),
        ),
      );
      const corner = mix(main, side, badge);
      const room = texels.mul(shrink);
      const spot = vec2(at.x, not(at.y)).mul(room).clamp(vec2(0.5), room.sub(0.5));
      return texture(sheets, corner.add(spot).div(vec2(SHEET.width, SHEET.height)))
        .depth(layer)
        .level(0).r;
    };
    const low = floor(level);
    const within = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1));
    const mask = mix(read(low), read(low.add(1).min(3)), fract(level))
      .mul(within)
      .mul(not(blank))
      .toVar();
    const neon = step(1.5, V.ink.w).mul(not(step(3.5, V.look.w)));
    const letter = mix(mask, smoothstep(0.42, 0.75, mask), neon).toVar();

    const corner = select(
      V.look.w.lessThan(0.5),
      0.04,
      select(V.look.w.lessThan(1.5), 0.16, select(V.look.w.lessThan(2.5), 0.39, 0.02)),
    );
    const d = p.abs().sub(V.size.mul(0.5)).add(corner).toVar();
    const edge = d.max(0).length().add(max(d.x, d.y).min(0)).sub(corner).toVar();
    const fine = max(dFdx(p).length(), dFdy(p).length());
    const plate = mix(1, not(smoothstep(fine.mul(-0.5), fine.mul(0.5), edge)), badge.mul(not(blank)))
      .mul(V.back.w)
      .mul(mix(1, step(V.size.x.mul(0.5).sub(p.x.abs()).mul(0.7), p.y.add(V.size.y.mul(0.5))), cloth));
    const rim = smoothstep(-0.05, -0.03, edge)
      .mul(not(smoothstep(-0.022, -0.012, edge)))
      .mul(badge)
      .mul(not(blank))
      .mul(not(cloth));
    const painted = max(letter, rim.mul(0.8)).toVar();
    const stain = tableNoiseFiltered(p.mul(1.6).add(V.look.y.mul(3.1)), dFdx(p).mul(1.6), dFdy(p).mul(1.6)).toVar();
    const worn = stain.x.mul(0.3).add(stain.y.mul(0.16)).add(0.66);
    const tone = mix(V.back.xyz, V.ink.xyz, painted)
      .mul(mix(1, worn, V.back.w))
      .toVar();

    const awake = step(0.75, V.ink.w);
    const shining = glow.dusk.mul(mix(not(glow.late), 1, awake)).toVar();
    const wash = smoothstep(-0.6, 0.6, p.y.div(V.size.y)).mul(0.5).add(0.3);
    const night = vec3(0.42, 0.52, 0.8).mul(0.17).add(LAMP.mul(0.2));
    const light = tone.mul(night).mul(glow.dusk).toVar();
    light.addAssign(tone.mul(LAMP).mul(wash).mul(shining).mul(step(0.25, V.ink.w)).mul(not(neon)).mul(0.9));
    const tube = V.ink.xyz.mul(letter.mul(2.4).add(mask.mul(0.7)));
    light.addAssign(tube.mul(shining.mul(0.9).add(not(glow.dusk).mul(0.25))).mul(neon));
    const alpha = max(max(painted, plate), mask.mul(neon).mul(shining).mul(0.6));
    return mat4(vec4(tone, alpha), vec4(light, 0), vec4(0), vec4(0));
  })().toVar();
  mat.colorNode = drawn.element(0).xyz;
  mat.opacityNode = drawn.element(0).w;
  mat.emissiveNode = drawn.element(1).xyz;
  mat.roughnessNode = float(0.85);
  return mat;
}

class Signs extends THREE.LOD {
  constructor(refresh) {
    super();
    this.refresh = refresh;
  }

  update(camera) {
    if (camera.isPerspectiveCamera) this.refresh(camera);
  }
}

export function makeSigns({ lots, fabrics, trades, names }) {
  const { sheets, paint } = makeSheets(SLOTS);
  const data = new Float32Array(QUADS * FLOATS);
  const buffer = new THREE.InstancedInterleavedBuffer(data, FLOATS);
  buffer.setUsage(THREE.DynamicDrawUsage);
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  Object.assign(geometry.attributes, plane.attributes);
  for (let k = 0; k < FLOATS / 4; k++)
    geometry.setAttribute(`sign${k}`, new THREE.InterleavedBufferAttribute(buffer, 4, k * 4));
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, signMaterial(sheets));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;

  const spot = new THREE.Vector3();
  const seen = new THREE.Vector3(Infinity, 0, 0);
  const shown = new Map();
  const free = Array.from({ length: SLOTS }, (_, k) => SLOTS - 1 - k);
  let waiting = [];

  function survey() {
    const found = [];
    for (const i of lotsNear(lots, spot.x, spot.z, REACH)) {
      if (!lots.use[i]) continue;
      const far = Math.hypot(lots.x[i] - spot.x, lots.z[i] - spot.z);
      if (far < REACH)
        names.at(i).forEach((shop, rank) => {
          found.push({ id: i * 8 + rank, i, rank, shop, far });
        });
    }
    found.sort((a, b) => a.far - b.far);
    const wanted = new Map(found.slice(0, SLOTS).map((sign) => [sign.id, sign]));
    for (const [id, { slot }] of shown)
      if (!wanted.has(id)) {
        free.push(slot);
        shown.delete(id);
      }
    waiting = [...wanted.values()].filter(({ id }) => !shown.has(id)).reverse();
  }

  function put({ i, rank, shop }) {
    const b = layoutOf(lots, i, fabrics);
    const trade = trades[shop.trade];
    const { kind, letters } = styleOf(trade, b.seed, rank);
    const slot = free.pop();
    const extent = paint(slot, shop, letters, kind === 'neon');
    shown.set(i * 8 + rank, { slot, extent, quads: quadsFor(lots, i, b, rank, trade) });
  }

  function write() {
    let n = 0;
    for (const { slot, extent, quads } of shown.values())
      for (const q of quads) {
        if (n === QUADS) break;
        const shape = q.square ? 4 : (q.round ?? 0);
        const back = q.back ? [...linear(q.back), 1] : [0, 0, 0, 0];
        data.set([q.x, q.y, q.z, 0, q.nx, q.nz, q.width, q.height, q.mode, slot, extent, shape], n * FLOATS);
        data.set([...linear(q.ink), q.lit, ...back], n * FLOATS + 12);
        n++;
      }
    geometry.instanceCount = n;
    mesh.visible = n > 0;
    buffer.needsUpdate = true;
  }

  const signs = new Signs((camera) => {
    spot.setFromMatrixPosition(camera.matrixWorld);
    if (spot.y > CEILING) {
      mesh.visible = false;
      seen.x = Infinity;
      return;
    }
    if (spot.distanceTo(seen) > STEP) {
      seen.copy(spot);
      survey();
      write();
    }
    if (!waiting.length) return;
    const start = performance.now();
    while (waiting.length && performance.now() - start < PATIENCE) put(waiting.pop());
    write();
  });
  signs.add(mesh);
  return signs;
}
