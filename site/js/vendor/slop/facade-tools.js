import * as THREE from 'three/webgpu';
import { Fn, float, vec2, color, texture, dot, sin, floor, fract, min, max, clamp, mix, step } from 'three/tsl';

// Deterministic 2D -> [0, 1) hash: fract(sin(dot(p, k)) * 43758.5) on the input wrapped (exactly) into [0, 1024), so
// sin's argument stays below ~1e5. Unwrapped, it reaches the millions for centimetre detail a few hundred metres from
// the origin, where sin loses its precision and the hash breaks down into rows & stripes of repeats.
const hash2D = Fn(([p]) => {
  return hashWrapped(fract(vec2(p).mul(1.0 / 1024.0)).mul(1024.0));
}).setLayout({ name: 'hash2D', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
const hashWrapped = (q) => fract(sin(dot(q, vec2(12.9898, 78.233))).mul(43758.5453));

// Value noise from a table: 256 x 256 random lattice values in four independent channels, interpolated by the texture
// unit (the fade applied to the coordinates first): one fetch for what noise2D works out from four hashes, and four
// layers at once. The lattice repeats every 256 cells, wrapped exactly so the coordinates stay small. The filtering's
// fixed-point weights step in 1/256ths of a cell: fine for tones & masks, too coarse for bump relief (which keeps
// noise2D). tableCell: one cell's four values, unfiltered (cells are whole numbers).
const NOISE_TABLE = 256;
let _noiseTable = null;
function noiseTable() {
  if (_noiseTable) return _noiseTable;
  const data = new Uint8Array(NOISE_TABLE * NOISE_TABLE * 4);
  let seed = 0x2545f491;
  for (let i = 0; i < data.length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = seed >>> 24;
  }
  _noiseTable = new THREE.DataTexture(data, NOISE_TABLE, NOISE_TABLE, THREE.RGBAFormat);
  _noiseTable.wrapS = _noiseTable.wrapT = THREE.RepeatWrapping;
  _noiseTable.magFilter = THREE.LinearFilter;
  // Mipmaps & anisotropy for tableNoiseFiltered; every other lookup reads level 0
  _noiseTable.minFilter = THREE.LinearMipmapLinearFilter;
  _noiseTable.generateMipmaps = true;
  _noiseTable.anisotropy = 16;
  _noiseTable.needsUpdate = true;
  return _noiseTable;
}
// The same noise filtered for the pixel's footprint by the texture unit, trilinear & anisotropic from the gradients of p
// across the pixel (gx, gy): it settles to its mean as its cells shrink below a pixel, and at grazing angles keeps its
// detail along the footprint's short axis, as a texture would, instead of fading out with the long one. The gradients
// need uniform control flow (take them first); the lookup itself can go in a branch.
const tableNoiseFiltered = Fn(([p, gx, gy]) => {
  const pv = vec2(p).toVar();
  const i = floor(pv);
  const f = pv.sub(i);
  const u = f.mul(f).mul(float(3.0).sub(f.mul(2.0)));
  return texture(noiseTable(), fract(i.mul(1.0 / NOISE_TABLE)).add(u.add(0.5).mul(1.0 / NOISE_TABLE)))
    .grad(vec2(gx).mul(1.0 / NOISE_TABLE), vec2(gy).mul(1.0 / NOISE_TABLE));
});
/**
 * Box-Filtered Periodic Pulse: fraction of a footprint `w` wide around `x` where fract() lies in [a, b].
 * Exact anti-aliasing that settles to the mean coverage (b - a) once a period shrinks below a pixel, so facade grids
 * don't shimmer or moiré at distance & grazing angles. Pass the in-cell coordinate (fract) for precision.
 */
const filteredPulse = Fn(([x, a, b, w]) => {
  const p = float(x).toVar();
  const lo = float(a).toVar();
  const hi = float(b).toVar();
  const hw = max(float(w), 0.0001).mul(0.5).toVar();
  const integral = (t) => floor(t).mul(hi.sub(lo)).add(clamp(fract(t), lo, hi).sub(lo));
  return integral(p.add(hw)).sub(integral(p.sub(hw))).div(hw.mul(2.0));
}).setLayout({
  name: 'filteredPulse',
  type: 'float',
  inputs: [{ name: 'x', type: 'float' }, { name: 'a', type: 'float' }, { name: 'b', type: 'float' }, { name: 'w', type: 'float' }]
});

// Share of [x - s, x + s] covered by the non-repeating interval [a, b].
const boxCoverage = Fn(([x, a, b, s]) => {
  const xv = float(x).toVar();
  const sv = max(float(s), 0.001).toVar();
  return clamp(min(xv.add(sv), b).sub(max(xv.sub(sv), a)).div(sv.mul(2.0)), 0.0, 1.0);
}).setLayout({
  name: 'boxCoverage',
  type: 'float',
  inputs: [{ name: 'x', type: 'float' }, { name: 'a', type: 'float' }, { name: 'b', type: 'float' }, { name: 's', type: 'float' }]
});

// The value of `values` at t (0..1), stepping through them in equal shares: colours (hex) or nodes
const pickNode = (t, values, make = color) => values.map((v) => typeof v === 'number' ? make(v) : v)
  .reduce((acc, v, i) => mix(acc, v, step(i / values.length, t)));

export { hash2D, tableNoiseFiltered, filteredPulse, boxCoverage, pickNode };
