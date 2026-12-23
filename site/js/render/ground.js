import {
  abs,
  attribute,
  cameraPosition,
  Fn,
  float,
  floor,
  fract,
  length,
  max,
  mix,
  positionWorld,
  sin,
  smoothstep,
  step,
  time,
  transformNormalToView,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { flatMesh, ribbons, walls } from './meshes.js';
import { hash, noise, rgb, snowOn, std } from './tsl.js';
import { cityUniforms as U, uFall, uSnow, uSpring } from './uniforms.js';

export function makeGround(G, blocks, squares) {
  const g = new THREE.Group(),
    xz = positionWorld.xz,
    d = length(positionWorld.sub(cameraPosition)),
    near = float(1).sub(smoothstep(200, 900, d));
  const n1 = noise(xz.mul(0.012)),
    n2 = noise(xz.mul(0.11)),
    n3 = noise(xz.mul(0.9));
  const meadow = mix(mix(rgb('#5d8a3c'), rgb('#7fa04a'), n1), mix(rgb('#9a8a45'), rgb('#7f8a3f'), n1), uFall.mul(0.6));
  const grass = snowOn(meadow.mul(n2.mul(0.3).add(0.78)).mul(n3.mul(0.25).mul(near).add(0.9)), 0.95);
  // farms: strips that run right up to the city's edge
  const cell = floor(xz.div(vec2(620, 480))),
    rot = hash(cell),
    fu = mix(xz.x, xz.y, step(0.5, rot)),
    strip = floor(fu.div(mix(float(48), float(95), hash(cell.add(3))))),
    fh = hash(vec2(strip, rot.mul(97)));
  const crop = mix(
    mix(rgb('#b9a14d'), rgb('#7c9a3f'), step(0.3, fh)),
    mix(rgb('#5a7f36'), rgb('#d3bd6d'), step(0.8, fh)),
    step(0.55, fh),
  );
  const rows = sin(fu.mul(1.6)).mul(0.08).mul(near).add(1),
    hedge = step(abs(fract(fu.div(620)).sub(0.5)), 0.494);
  const farm = snowOn(
    mix(
      mix(rgb('#3d5f2c'), crop.mul(rows).mul(n2.mul(0.22).add(0.86)), hedge),
      mix(rgb('#8a9a45'), rgb('#9a8442'), uFall.mul(0.6)),
      smoothstep(5000, 26000, d).mul(0.6),
    ),
    0.92,
  );
  const forest = snowOn(
    mix(mix(rgb('#2f5a2c'), rgb('#47733a'), n2), mix(rgb('#a8542a'), rgb('#c48a35'), n2), uFall.mul(0.85)).mul(
      n1.mul(0.3).add(0.8),
    ),
    0.6,
  );
  const paveN = Fn(() => {
    const t = xz.div(2.4),
      j = max(step(0.97, fract(t.x.add(t.y))), step(0.97, fract(t.x.sub(t.y)))).mul(near);
    return snowOn(mix(rgb('#c9b596'), rgb('#d8c8ac'), n2).mul(float(1).sub(j.mul(0.18))), 0.5);
  })();
  const pave = Fn(() => {
    const t = xz.div(1.2),
      j = max(step(0.96, fract(t.x)), step(0.96, fract(t.y))).mul(float(1).sub(smoothstep(20, 90, d)));
    const bed = smoothstep(0.5, 0.56, noise(xz.mul(0.085).add(31)).add(n3.sub(0.5).mul(0.12)));
    return snowOn(
      mix(
        mix(rgb('#b9ab95'), rgb('#cabda8'), n2).mul(float(1).sub(j.mul(0.22))),
        meadow.mul(n3.mul(0.35).add(0.75)),
        bed.mul(0.92),
      ),
      0.55,
    );
  })();
  g.add(flatMesh(G.land, 0, std(farm)));
  g.add(flatMesh(G.gpark, 0.06, std(forest)));
  g.add(
    flatMesh(
      G.belt,
      0.06,
      std(mix(farm, forest, smoothstep(0.46, 0.54, noise(xz.mul(0.0019)).mul(0.8).add(n1.mul(0.2))))),
    ),
  );
  const pm = std(pave, 0.9),
    lp = fract(xz.div(24)).sub(0.5),
    pool = float(1).sub(smoothstep(0.02, 0.42, length(lp))),
    nf = smoothstep(500, 2200, d);
  pm.emissiveNode = vec3(1, 0.62, 0.3)
    .mul(U.uInteriorGlow.sub(0.5).max(0))
    .mul(mix(pool.mul(pool).mul(0.42).add(0.035), float(0.11), nf));
  g.add(flatMesh(G.limit, 0.14, pm));
  g.add(flatMesh(G.parks, 0.3, std(grass)));
  g.add(flatMesh(G.farm, 0.3, std(farm)));
  const tulip = step(0.8, noise(xz.mul(1.3)))
    .mul(step(0.52, noise(xz.mul(0.05).add(9))))
    .mul(uSpring)
    .mul(float(1).sub(smoothstep(300, 1200, d))); // drifts of tulips and wildflowers
  const meadowWild = snowOn(
    mix(
      mix(rgb('#6d8f3f'), rgb('#3f6a32'), smoothstep(0.35, 0.65, noise(xz.mul(0.045)))),
      rgb('#b08a3e'),
      uFall.mul(0.45),
    ).mul(n3.mul(0.3).add(0.8)),
    0.9,
  );
  g.add(flatMesh(G.wild, 0.31, std(mix(meadowWild, mix(rgb('#d9355a'), rgb('#f2c23a'), n1), tulip))));
  const wu = abs(attribute('uv', 'vec2').x),
    bank = smoothstep(3, 4.6, wu.add(n2.mul(1.4))),
    sm = std(
      mix(mix(rgb('#1d4f57'), rgb('#dfe8ee'), uSnow), mix(rgb('#8b8468'), meadowWild, step(4.2, wu)), bank),
      0.2,
    );
  sm.roughnessNode = mix(float(0.12), float(0.95), bank);
  sm.polygonOffset = true;
  sm.polygonOffsetFactor = -1;
  g.add(ribbons(G.streams, 5, 0.33, sm));
  g.add(flatMesh(blocks, 0.26, std(grass)));
  g.add(flatMesh(squares, 0.27, std(paveN)));
  g.add(walls(G.land, -7, 0.14, std(snowOn(mix(rgb('#9b8f7d'), rgb('#b3a892'), n3), 0.3))));
  // water, and ice in winter
  const w = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const wave = (p) =>
      sin(p.x.mul(0.21).add(time.mul(0.9)))
        .add(sin(p.y.mul(0.27).sub(time.mul(0.7)).add(p.x.mul(0.08))))
        .add(noise(p.mul(0.35).add(time.mul(0.35))).mul(2.4)),
    e = 0.8;
  const fade = float(1)
    .sub(smoothstep(300, 2600, d))
    .mul(float(1).sub(uSnow))
    .mul(0.055)
    .add(0.004);
  const h0 = wave(xz),
    hx = wave(xz.add(vec2(e, 0))),
    hz = wave(xz.add(vec2(0, e)));
  w.normalNode = transformNormalToView(vec3(h0.sub(hx).mul(fade), 1, h0.sub(hz).mul(fade)).normalize());
  w.colorNode = mix(
    mix(rgb('#0d3a4c'), rgb('#17596a'), noise(xz.mul(0.0016))),
    mix(rgb('#b8cfdc'), rgb('#e8eff4'), smoothstep(0.35, 0.7, n1.add(n2.mul(0.3)))),
    uSnow,
  );
  w.roughnessNode = mix(float(0.14), float(0.5), uSnow);
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), w);
  wm.position.y = -3.2;
  wm.receiveShadow = true;
  g.add(wm);
  // far country, so the world has a horizon
  const _ring = new THREE.Mesh(new THREE.RingGeometry(11500, 90000, 4, 1).rotateX(-Math.PI / 2), std(farm)); // replaced by a frame below
  const fr = [-23000, -14500, 23000, 22000],
    K = 60000,
    F = [
      [
        [-K, -K, K, -K, K, K, -K, K],
        [fr[0], fr[1], fr[0], fr[3], fr[2], fr[3], fr[2], fr[1]],
      ],
    ];
  g.add(flatMesh(F, -0.05, std(mix(farm, forest, smoothstep(0.45, 0.55, noise(xz.mul(0.0011)))))));
  return g;
}
