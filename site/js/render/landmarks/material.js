import {
  abs,
  attribute,
  cameraPosition,
  dot,
  Fn,
  float,
  floor,
  fract,
  fwidth,
  length,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { hash, noise } from '../tsl.js';
import { cityUniforms, uSnow } from '../uniforms.js';

export const SURFACES = [
  'ashlar',
  'rubble',
  'brick',
  'concrete',
  'copper',
  'slate',
  'tin',
  'glass',
  'wood',
  'plain',
  'meadow',
  'bronze',
  'sign',
];
export const WINDOWS = ['none', 'flat', 'round', 'pointed', 'ribbon', 'curtain', 'slit'];

const courses = (along, up, tall, wide, joint) => {
  const row = floor(up.div(tall));
  const x = along.div(wide).add(row.mul(0.5));
  const cell = vec2(floor(x), row);
  const near = smoothstep(0.7, 0.18, max(fwidth(up).div(tall), fwidth(along).div(wide)));
  const v = abs(fract(up.div(tall)).sub(0.5))
    .mul(-1)
    .add(0.5)
    .mul(tall);
  const h = abs(fract(x).sub(0.5)).mul(-1).add(0.5).mul(wide);
  const line = max(smoothstep(joint, 0, v), smoothstep(joint, 0, h));
  return vec3(hash(cell).sub(0.5).mul(near), line.mul(near), near);
};

export function makeStoneMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const paint = varying(attribute('paint', 'vec4'));
  const kind = varying(attribute('kind', 'vec4'));
  const cellUv = varying(attribute('bay', 'vec2'));
  const seed = paint.w.mul(97);
  const surface = floor(kind.x.mul(255 / 16).add(0.5));
  const opening = floor(kind.y.mul(255 / 32).add(0.5));
  const is = (name) => step(abs(surface.sub(SURFACES.indexOf(name))), 0.5);
  const opens = (name) => step(abs(opening.sub(WINDOWS.indexOf(name))), 0.5);

  const side = length(normalWorldGeometry.xz);
  const across = select(
    side.greaterThan(0.12),
    vec2(normalWorldGeometry.z, normalWorldGeometry.x.negate()).div(max(side, 0.01)),
    vec2(1, 0),
  );
  const along = dot(positionWorld.xz, across);
  const up = select(side.greaterThan(0.12), positionWorld.y.div(max(side, 0.12)), positionWorld.z);
  const y = positionWorld.y;

  const pane = Fn(() => {
    const cell = fract(cellUv).sub(0.5);
    const soft = max(fwidth(cellUv.x), fwidth(cellUv.y)).max(0.004);
    const half = kind.zw.mul(0.5);
    const p = vec2(abs(cell.x), cell.y);
    const spring = half.y.sub(half.x.mul(select(opening.greaterThan(2.5), float(1.25), float(0.62))));
    const lift = max(cell.y.sub(spring), 0).div(max(half.y.sub(spring), 0.01));
    const round = half.x.mul(float(1).sub(lift.mul(lift)).max(0).sqrt());
    const pointed = half.x.mul(float(1).sub(lift.pow(1.7)).max(0));
    const arched = mix(round, pointed, opens('pointed'));
    const reach = mix(half.x, arched, max(opens('round'), opens('pointed')));
    const dx = p.x.sub(reach);
    const dy = abs(p.y).sub(half.y);
    const d = max(dx, dy);
    const inside = smoothstep(soft, soft.negate(), d);
    const frame = smoothstep(soft.add(0.07), 0.07, d).sub(inside).max(0);
    const fine = smoothstep(0.05, 0.015, soft);
    const bars = max(
      smoothstep(0.022, 0.008, abs(cell.x)),
      smoothstep(0.022, 0.008, abs(cell.y.sub(half.y.mul(0.25)))),
    ).mul(fine);
    const reveal = max(smoothstep(half.y.sub(0.1), half.y, cell.y), smoothstep(reach.sub(0.08), reach, cell.x));
    const real = step(0.5, opening);
    return vec3(inside, frame, bars.mul(0.7).add(reveal.mul(fine).mul(0.45)).min(1)).mul(real);
  })().toVar();
  const glass = pane.x.mul(float(1).sub(pane.z.mul(0.8)));

  material.colorNode = Fn(() => {
    const base = paint.xyz.pow(vec3(2.35)).mul(0.86).toVar();
    const broad = noise(vec2(along.mul(0.11).add(seed), up.mul(0.16)));
    const patch = noise(vec2(along.mul(0.6).add(seed), up.mul(0.8)));
    const ashlar = courses(along, up, float(0.55), float(1.25), float(0.03));
    const rubble = courses(along.add(patch.mul(0.35)), up.add(patch.mul(0.14)), float(0.34), float(0.62), float(0.05));
    const brick = courses(along, up, float(0.085), float(0.25), float(0.012));
    const panel = courses(along, up, float(1.9), float(2.6), float(0.05));
    const boards = courses(along, up, float(0.16), float(400), float(0.03));
    const slates = courses(along, up, float(0.32), float(0.3), float(0.04));
    const seams = smoothstep(0.42, 0.5, abs(fract(along.div(0.62)).sub(0.5))).mul(
      smoothstep(0.6, 0.15, fwidth(along).div(0.62)),
    );
    const block = ashlar
      .mul(is('ashlar'))
      .add(rubble.mul(vec3(1.7, 1, 1)).mul(is('rubble')))
      .add(brick.mul(is('brick')))
      .add(panel.mul(vec3(0.3, 0.7, 1)).mul(is('concrete')))
      .add(boards.mul(vec3(0.3, 0.8, 1)).mul(is('wood')))
      .add(slates.mul(vec3(1.3, 0.7, 1)).mul(is('slate')));
    base.mulAssign(block.x.mul(0.3).add(1).sub(block.y.mul(0.3)));
    const masonry = max(max(is('ashlar'), is('rubble')), max(is('brick'), is('concrete')));
    base.mulAssign(mix(float(1), broad.mul(0.34).add(0.82), masonry.add(is('slate')).min(1)));
    const drip = noise(vec2(along.mul(1.5).add(seed), up.mul(0.07)));
    const soot = smoothstep(0.56, 0.95, drip)
      .mul(0.34)
      .add(smoothstep(5, 0, y).mul(0.14));
    base.mulAssign(mix(float(1), float(1).sub(soot.mul(step(0.12, side))), masonry));
    const metal = is('copper');
    const tarnish = smoothstep(0.5, 0.86, noise(vec2(along.mul(0.35).add(seed), up.mul(0.12))));
    base.assign(mix(base, mix(base, vec3(0.13, 0.115, 0.085), tarnish.mul(0.3)), metal));
    base.mulAssign(float(1).sub(seams.mul(0.32).mul(max(metal, is('tin')))));
    base.mulAssign(mix(float(1), patch.mul(0.3).add(0.85), max(metal, is('tin'))));
    base.assign(mix(base, base.mul(patch.mul(0.8).add(0.6)), is('meadow')));
    const trim = mix(base.mul(1.35), vec3(0.62, 0.56, 0.45), 0.3);
    base.assign(mix(base, trim, pane.y.mul(float(1).sub(max(opens('curtain'), opens('ribbon'))))));
    const depth = hash(floor(cellUv).add(seed)).mul(0.6).add(0.7);
    const dark = mix(
      vec3(0.035, 0.05, 0.065).mul(depth),
      paint.xyz.pow(vec3(2.2)).mul(0.42).mul(depth),
      opens('curtain'),
    );
    base.assign(mix(base, mix(dark, base.mul(0.35), pane.z), pane.x));
    const lie = smoothstep(0.25, 0.7, normalWorldGeometry.y.add(patch.sub(0.5).mul(0.16)));
    return mix(base, vec3(0.84, 0.88, 0.94), uSnow.mul(lie).mul(0.96));
  })();

  const shine = max(is('copper').mul(0.32), is('tin').mul(0.42)).add(is('bronze').mul(0.45));
  material.roughnessNode = mix(float(0.9).sub(shine), float(0.14), glass);
  material.metalnessNode = is('bronze').mul(0.6);

  const cell = floor(cellUv).add(floor(seed));
  const lamp = step(hash(cell), 0.2).add(step(hash(cell.add(3)), 0.12).mul(opens('curtain')));
  const warm = mix(vec3(1, 0.62, 0.3), vec3(1, 0.8, 0.56), hash(cell.add(7)));
  const far = smoothstep(500, 2600, length(cameraPosition.sub(positionWorld)));
  const glow = cityUniforms.uInteriorGlow.sub(0.4).max(0);
  material.emissiveNode = warm
    .mul(glass)
    .mul(mix(lamp, float(0.12), far))
    .mul(step(0, cellUv.x))
    .mul(glow)
    .mul(1.15)
    .add(paint.xyz.pow(vec3(2.2)).mul(is('sign')).mul(glow.mul(2.6).add(0.05)));
  return material;
}
