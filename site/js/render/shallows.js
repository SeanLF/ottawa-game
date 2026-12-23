import { clamp, Fn, float, floor, ivec2, mix, select, smoothstep, texture, textureLoad, vec2, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { noise, rgb } from './tsl.js';

const WIDE = 2048;
const DEEPEST = 32;
const FINENESS = 4;

export const packed = (d) => Math.max(0, Math.min(255, Math.round((d + DEEPEST) * FINENESS)));
export const unpacked = (v) => v.mul(255 / FINENESS).sub(DEEPEST);

export const wetGround = Fn(([xz, sand]) => {
  const stones = noise(xz.mul(1.7))
    .mul(0.55)
    .add(noise(xz.mul(4.3).add(7)).mul(0.45));
  const silt = noise(xz.mul(0.23));
  const pebbles = mix(rgb('#4a4336'), rgb('#7b705a'), smoothstep(0.25, 0.75, stones).mul(0.65).add(silt.mul(0.35)));
  return mix(pebbles, mix(rgb('#8a7a58'), rgb('#a08e68'), silt), sand);
});

function textureOf(data, wide, filter) {
  const t = new THREE.DataTexture(data, wide, data.length / 4 / wide, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = filter;
  t.needsUpdate = true;
  return t;
}

export function makeShallows({ origin, step, side, tiles, kinds, names }, { shore }) {
  const row = side + 1;
  const each = row * row;
  const count = tiles.length / 2;
  const across = Math.floor(WIDE / row);
  const high = Math.ceil(count / across) * row;
  const data = new Uint8Array(WIDE * high * 4);
  const [sand, quay] = [names.indexOf('beach'), names.indexOf('quay')];
  let [wide, deep] = [0, 0];
  for (let t = 0; t < count; t++) {
    wide = Math.max(wide, tiles[t * 2] + 1);
    deep = Math.max(deep, tiles[t * 2 + 1] + 1);
    const corner = Math.floor(t / across) * row * WIDE + (t % across) * row;
    for (let k = 0; k < each; k++) {
      const at = (corner + Math.floor(k / row) * WIDE + (k % row)) * 4;
      const v = t * each + k;
      data[at] = packed(shore[v]);
      data[at + 1] = kinds[v] === sand ? 255 : 0;
      data[at + 2] = kinds[v] === quay ? 255 : 0;
      data[at + 3] = 255;
    }
  }
  const places = new Uint8Array(wide * deep * 4);
  for (let t = 0; t < count; t++)
    places.set([t % across, Math.floor(t / across), 0, 255], (tiles[t * 2 + 1] * wide + tiles[t * 2]) * 4);
  const atlas = textureOf(data, WIDE, THREE.LinearFilter);
  const index = textureOf(places, wide, THREE.NearestFilter);

  return Fn(([xz]) => {
    const p = xz.sub(vec2(...origin)).div(step * side);
    const tile = floor(p).toVar();
    const inside = clamp(tile, vec2(0), vec2(wide - 1, deep - 1)).toVar();
    const place = textureLoad(index, ivec2(inside)).toVar();
    const spot = floor(place.xy.mul(255).add(0.5)).mul(row).add(p.sub(tile).mul(side)).add(0.5);
    const seen = texture(atlas, spot.div(vec2(WIDE, high))).level(0);
    const known = place.w.greaterThan(0.5).and(inside.equal(tile).all());
    return select(known, vec4(unpacked(seen.x), seen.yz, 1), vec4(float(-DEEPEST), 0, 0, 0));
  });
}
