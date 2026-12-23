import {
  cross,
  dFdx,
  dFdy,
  dot,
  Fn,
  float,
  floor,
  fwidth,
  max,
  min,
  mix,
  mod,
  positionView,
  positionWorld,
  select,
  sign,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FACES, ROOFINGS, ROOFS } from '../../core/facade.js';
import { rgb } from '../tsl.js';
import { uFall, uSnow } from '../uniforms.js';
import { glow, rnd } from './frame.js';
import { inVertex } from './record.js';
import { shapeOf } from './shape.js';

const GLASS = rgb('#3a4146');
const WARM = vec3(1, 0.64, 0.32);

export function makeDistant() {
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const { place, grid } = shapeOf();
  const lot = inVertex();
  mat.positionNode = place;

  const paint = varying(
    Fn(() => {
      const side = grid.z;
      const pick = (a, b) => select(mod(side, 2).lessThan(0.5), a, b);
      const face = select(
        side.lessThan(1.5),
        pick(lot.num('face0'), lot.num('face1')),
        pick(lot.num('face2'), lot.num('face3')),
      );
      const windowed = min(face.sub(FACES.indexOf('party')).abs(), 1);
      const pitch = max(lot.holeWidth.mul(1.7), 2.2);
      const share = lot.holeWidth.mul(lot.holeHeight).div(lot.storey.mul(pitch)).mul(windowed).toVar();
      const wall = mix(
        mix(lot.colour('wall').mul(0.86), lot.colour('trim'), windowed.mul(0.07)),
        GLASS,
        share.mul(0.9),
      );
      const lawn = mix(rgb('#5f7040'), rgb('#86713c'), uFall.mul(0.7));
      const cover = select(lot.is('roofing', ROOFINGS, 'garden'), lawn, lot.colour('roof')).mul(0.92);
      const edge = select(lot.is('roofKind', ROOFS, 'flat'), 0.12, 0);
      const roof = mix(cover, lot.colour('trim').mul(0.8), edge);
      return select(side.lessThan(3.5), vec4(wall, share), vec4(roof, 0));
    })(),
    'vPaint',
  );

  const up = cross(dFdx(positionView), dFdy(positionView)).normalize().toVar();
  const outward = up.mul(sign(dot(up, positionView)).negate());
  const level = smoothstep(0.3, 0.75, cross(dFdx(positionWorld), dFdy(positionWorld)).normalize().y.abs());
  mat.normalNode = outward;
  mat.colorNode = mix(paint.xyz, vec3(0.86, 0.9, 0.96), uSnow.mul(level).mul(0.92));
  mat.emissiveNode = Fn(() => {
    const across = positionWorld.x.add(positionWorld.z);
    const y = positionWorld.y;
    const size = max(fwidth(across), fwidth(y)).mul(3).max(2.4).log2().ceil().exp2();
    const cell = vec2(floor(across.div(size)), floor(y.div(size)));
    const chosen = step(rnd(cell.x, cell.y), 0.22).div(0.22);
    return WARM.mul(chosen)
      .mul(paint.w)
      .mul(mix(0.5, 0.25, glow.late))
      .mul(glow.dusk)
      .mul(0.42);
  })();
  mat.aoNode = max(smoothstep(-2, 15, positionWorld.y).mul(0.45).add(0.55), level);
  mat.roughnessNode = float(0.88);
  return mat;
}
