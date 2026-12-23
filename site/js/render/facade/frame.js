import {
  cameraPosition,
  dFdx,
  dFdy,
  float,
  floor,
  fract,
  fwidth,
  max,
  mix,
  mod,
  positionWorld,
  select,
  smoothstep,
  step,
  vec2,
  vec3,
} from 'three/tsl';
import { boxCoverage, filteredPulse, hash2D, tableNoiseFiltered } from '../../vendor/slop/facade-tools.js';
import { cityUniforms as U } from '../uniforms.js';

export const cover = (x, from, to, w) => boxCoverage(x, float(from), float(to), float(w).mul(0.5));
export const inBox = (x, y, x0, x1, y0, y1, fw) => cover(x, x0, x1, fw.x).mul(cover(y, y0, y1, fw.y));
export const pulse = (x, from, to, w) => filteredPulse(fract(x), float(from), float(to), float(w));
export const rnd = (a, b = 0) => hash2D(vec2(a, b));
export const not = (x) => float(1).sub(x);
export const pickOf = (u, colours) =>
  colours.reduce((all, c, i) => (i ? mix(all, c, step(i / colours.length, u)) : vec3(c)), null);

export const glow = {
  dusk: smoothstep(0.55, 1.1, U.uInteriorGlow),
  late: smoothstep(1.3, 1.5, U.uInteriorGlow),
};

export function frameOf(lot, spot, part) {
  const side = floor(part.add(0.5)).toVar();
  const facesZ = mod(side, 2).lessThan(0.5).toVar();
  const w = select(facesZ, lot.width, lot.depth).toVar();
  const turn = select(side.lessThan(1.5), -1, 1).toVar();
  const u = select(facesZ, spot.x, spot.z).mul(turn).add(w.mul(0.5)).toVar();
  const y = spot.y.toVar();
  const local = (v) => {
    const x = v.x.mul(lot.cos).add(v.z.mul(lot.sin));
    const z = v.z.mul(lot.cos).sub(v.x.mul(lot.sin));
    const inward = select(facesZ, select(side.lessThan(0.5), z, z.negate()), select(side.lessThan(1.5), x.negate(), x));
    return vec3(select(facesZ, x, z).mul(turn), v.y, inward);
  };
  const view = positionWorld.sub(cameraPosition).toVar();
  const eyeLocal = vec3(
    view.x.mul(lot.cos).add(view.z.mul(lot.sin)),
    view.y,
    view.z.mul(lot.cos).sub(view.x.mul(lot.sin)),
  ).toVar();
  const eye = local(view).toVar();
  const sun = local(U.uSkySunDir).toVar();
  const ux = vec2(dFdx(u), dFdy(u)).toVar();
  const yx = vec2(dFdx(y), dFdy(y)).toVar();
  const fw = max(vec2(fwidth(u), fwidth(y)), vec2(0.0004)).toVar();
  const house = lot.seed.mul(887).toVar();
  const seed = house.add(side.mul(41)).toVar();
  const grain = (sx, sy, shift = 0) =>
    tableNoiseFiltered(
      vec2(u.mul(sx).add(seed.mul(3.7)), y.mul(sy).add(seed.mul(1.3)).add(shift)),
      vec2(ux.x.mul(sx), yx.x.mul(sy)),
      vec2(ux.y.mul(sx), yx.y.mul(sy)),
    );
  const flatGrain = (x, z, scale) => {
    const p = vec2(x, z).mul(scale).toVar();
    return tableNoiseFiltered(p.add(seed.mul(3.7)), dFdx(p), dFdy(p));
  };
  const away = max(eye.z, 0.02);
  return {
    side,
    w,
    u,
    y,
    fw,
    seed,
    house,
    grain,
    flatGrain,
    eyeLocal,
    px: max(fw.x, fw.y).toVar(),
    ray: vec2(eye.x, eye.y)
      .div(max(away, eye.length().mul(0.08)))
      .toVar(),
    facing: eye.z.div(max(eye.length(), 0.01)).clamp(0, 1).toVar(),
    climb: eye.y.div(max(eye.length(), 0.01)).toVar(),
    sunlit: step(0.02, sun.z.negate()).mul(step(0.02, sun.y)).toVar(),
    sunSlope: vec2(sun.x, sun.y).div(max(sun.z.negate(), 0.08)).toVar(),
  };
}

export const surface = (colour) => ({
  colour: vec3(colour).toVar(),
  rough: float(0.9).toVar(),
  metal: float(0).toVar(),
  tilt: vec2(0).toVar(),
  light: vec3(0).toVar(),
});

export function lay(s, colour, amount, { rough, tilt, metal } = {}) {
  s.colour.assign(mix(s.colour, colour, amount));
  if (rough !== undefined) s.rough.assign(mix(s.rough, float(rough), amount));
  if (metal !== undefined) s.metal.assign(mix(s.metal, float(metal), amount));
  s.tilt.assign(mix(s.tilt, tilt ?? vec2(0), amount));
}
