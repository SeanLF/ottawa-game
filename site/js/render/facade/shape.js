import {
  abs,
  attribute,
  Fn,
  float,
  floor,
  If,
  max,
  min,
  mod,
  positionGeometry,
  select,
  sign,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ROOFS, RULES } from '../../core/facade.js';
import { inVertex } from './record.js';

const PART = { roof: 4, topper: 5 };
const LAST = 9;
const FASCIA = { flat: 0.26, sloped: RULES.FASCIA };

function build(faces) {
  const at = [];
  const grid = [];
  const index = [];
  const known = new Map();
  const vertex = (part, saw, [a, b, c = 0]) => {
    const key = [part, a, b, c].join();
    if (!known.has(key)) {
      known.set(key, known.size);
      at.push(a, b, c);
      grid.push(a, b, part, saw?.(a) ?? a);
    }
    return known.get(key);
  };
  for (const { corners, part, saw } of faces) {
    const [first, ...rest] = corners.map((corner) => vertex(part, saw, corner));
    for (let k = 1; k < rest.length; k++) index.push(first, rest[k - 1], rest[k]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('grid', new THREE.Float32BufferAttribute(grid, 4));
  g.setIndex(index);
  return g;
}

const pairs = (list) => list.slice(1).map((to, i) => [list[i], to]);
const towardMiddle = (line) => (line < LAST / 2 ? 1 : -1);

function roofFaces(lines, saw) {
  const out = [];
  for (const [a, b] of pairs(lines))
    for (const [c, d] of pairs(lines)) {
      const quad = [
        [a, c],
        [a, d],
        [b, d],
        [b, c],
      ];
      const mixed = towardMiddle(a) * towardMiddle(b) > 0 && towardMiddle(c) * towardMiddle(d) > 0;
      const turned = mixed && towardMiddle(a) !== towardMiddle(c);
      const [p, q, r, s] = turned ? [quad[1], quad[2], quad[3], quad[0]] : quad;
      out.push({ part: PART.roof, saw, corners: [p, q, r, s] });
    }
  return out;
}

const MIRRORED = [true, true, false, false];
const strip = (side) =>
  pairs(WALL_LINES).map(([a, b]) => ({
    part: side,
    saw: (line) => WALL_SAW[line],
    corners: MIRRORED[side]
      ? [
          [a, 0],
          [a, 1],
          [b, 1],
          [b, 0],
        ]
      : [
          [a, 0],
          [b, 0],
          [b, 1],
          [a, 1],
        ],
  }));
const pentagon = (side) => ({
  part: side,
  corners: MIRRORED[side]
    ? [
        [0, 0],
        [0, 1],
        [4, 1],
        [9, 1],
        [9, 0],
      ]
    : [
        [0, 0],
        [9, 0],
        [9, 1],
        [4, 1],
        [0, 1],
      ],
});
const box = () => {
  const h = 0.5;
  const ring = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  const walls = ring.map(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % 4];
    return [
      [x0, 0, z0],
      [x0, 1, z0],
      [x1, 1, z1],
      [x1, 0, z1],
    ];
  });
  walls.push([
    [-h, 1, -h],
    [-h, 1, h],
    [h, 1, h],
    [h, 1, -h],
  ]);
  return walls.map((corners) => ({ part: PART.topper, corners }));
};

const ALL = Array.from({ length: LAST + 1 }, (_, i) => i);
const WALL_LINES = [0, 3, 4, 5, 6, 9];
const WALL_SAW = { 0: 0, 3: 1, 4: 2, 5: 3, 6: 4, 9: 5 };
const FAR_SAW = { 2: 0, 4: 1, 4.5: 1, 5: 8, 7: 9 };

export const nearTemplate = () =>
  build([...strip(0), ...strip(1), ...strip(2), ...strip(3), ...roofFaces(ALL), ...box()]);
const plain = (lines) => build([...[0, 1, 2, 3].map(pentagon), ...roofFaces(lines, (line) => FAR_SAW[line])]);
export const farTemplate = () => plain([2, 4, 5, 7]);
export const distantTemplate = () => plain([2, LAST / 2, 7]);

export function shapeOf() {
  const lot = inVertex();
  const grid = attribute('grid', 'vec4');
  const part = grid.z;
  const kind = (...names) => names.map((name) => lot.is('roofKind', ROOFS, name)).reduce((all, one) => all.or(one));

  const spot = Fn(() => {
    const w = lot.width.mul(0.5).toVar();
    const d = lot.depth.mul(0.5).toVar();
    const rise = lot.rise;
    const over = lot.overhang;
    const round = kind('flat', 'hip', 'mansard', 'bellcast').toVar();
    const flat = kind('flat').toVar();
    const saw = kind('saw').toVar();
    const half = select(round, min(w, d), select(kind('facing'), w, d)).toVar();
    const bend = select(
      flat,
      vec2(0.3, 0.32),
      select(
        kind('mansard'),
        vec2(min(half.mul(0.45), rise.mul(0.32)), half),
        select(kind('bellcast'), vec2(half.mul(0.3), half.mul(0.6)), vec2(half.mul(0.5), half)),
      ),
    ).toVar();
    const thick = select(flat, float(FASCIA.flat), float(FASCIA.sloped)).toVar();

    const ringOf = (line) => min(line, float(LAST).sub(line));
    const outward = (ring, first, second) =>
      select(
        ring.lessThan(0.5),
        float(0),
        select(ring.lessThan(2.5), over, select(ring.lessThan(3.5), first.negate(), second.negate())),
      );
    const slopeX = round.or(kind('facing')).toVar();
    const slopeZ = kind('facing').not().toVar();
    const lineAt = (line, reach, slopes) => {
      const ring = ringOf(line);
      const first = select(slopes, bend.x, reach.mul(0.5));
      const second = select(slopes, bend.y, reach);
      return sign(line.sub(LAST / 2)).mul(reach.add(outward(ring, first, second)));
    };
    const tooth = grid.w;
    const sawX = min(floor(tooth.add(1).div(2)).div(lot.num('teeth')), 1)
      .mul(2)
      .sub(1)
      .mul(w);

    const heightAt = (x, z, ring) => {
      const sx = w.sub(abs(x));
      const sz = d.sub(abs(z));
      const s = select(round, min(sx, sz), select(kind('facing'), sx, sz)).toVar();
      const bent = (knee, share) =>
        select(
          s.lessThan(bend.x),
          s.div(bend.x).mul(knee),
          s
            .sub(bend.x)
            .div(max(bend.y.sub(bend.x), 0.01))
            .mul(share.sub(knee))
            .add(knee)
            .min(share),
        ).mul(rise);
      return select(
        flat,
        select(ring.greaterThan(3.5).and(ring.lessThan(4.25)), rise.negate(), 0),
        select(
          kind('shed'),
          z.div(d.mul(2)).mul(lot.on('lean').mul(2).sub(1)).add(0.5).mul(rise),
          select(
            saw,
            mod(tooth, 2).mul(rise),
            select(
              kind('mansard'),
              bent(float(0.86), float(1)),
              select(kind('bellcast'), bent(float(0.2), float(1)), s.div(half).mul(rise)),
            ),
          ),
        ),
      );
    };

    const out = vec3(0).toVar();
    If(part.lessThan(3.5), () => {
      const facesZ = mod(part, 2).lessThan(0.5);
      const line = grid.x;
      const x = select(saw, sawX, lineAt(line, w, slopeX).clamp(w.negate(), w));
      const z = lineAt(line, d, slopeZ).clamp(d.negate(), d);
      const px = select(facesZ, x, select(part.lessThan(1.5), w, w.negate())).toVar();
      const pz = select(facesZ, select(part.lessThan(0.5), d.negate(), d), z).toVar();
      const edge = select(
        facesZ,
        heightAt(px, pz, float(0)),
        select(saw, step(part, 1.5).mul(rise), heightAt(px, pz, float(0))),
      );
      out.assign(vec3(px, positionGeometry.y.mul(lot.eaves.add(edge).add(0.4)).sub(0.4), pz));
    })
      .ElseIf(part.lessThan(4.5), () => {
        const px = select(saw, sawX, lineAt(grid.x, w, slopeX)).toVar();
        const pz = lineAt(grid.y, d, slopeZ).toVar();
        const ringX = ringOf(grid.x);
        const ringZ = ringOf(grid.y);
        const ring = select(saw, ringZ, min(ringX, ringZ)).toVar();
        const lift = step(1.5, ring)
          .mul(thick)
          .mul(select(flat, step(ring, 3.5), 1));
        out.assign(vec3(px, lot.eaves.add(heightAt(px, pz, ring)).add(lift), pz));
      })
      .Else(() => {
        const tx = lot.num('topperX').sub(128).div(4).toVar();
        const tz = lot.num('topperZ').sub(128).div(4).toVar();
        const foot = select(flat, rise.negate(), heightAt(tx, tz, float(0)).sub(0.7));
        const p = positionGeometry;
        out.assign(
          vec3(
            tx.add(p.x.mul(lot.num('topperWidth', 0.1))),
            lot.eaves.add(foot).add(p.y.mul(lot.num('topperHeight', 0.1).add(select(flat, 0, 0.7)))),
            tz.add(p.z.mul(lot.num('topperDepth', 0.1))),
          ),
        );
      });
    return out;
  })().toVar();

  const place = vec3(
    lot.x.add(spot.x.mul(lot.cos)).sub(spot.z.mul(lot.sin)),
    spot.y,
    lot.z.add(spot.x.mul(lot.sin)).add(spot.z.mul(lot.cos)),
  );
  return { place, spot: varying(spot, 'vSpot'), part: varying(part, 'vPart'), grid };
}
