import { attribute, positionGeometry, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rgb } from './tsl.js';

export const LINE_COLOURS = {
  M1: '#d7263d',
  M2: '#0077b6',
  M3: '#e07a00',
  O: '#6a3fa0',
  M4: '#12823b',
  M5: '#c2187a',
  M6: '#7a4a1e',
  M7: '#00a3a3',
  M8: '#d4a500',
  M9: '#3a4fc4',
  M10: '#ff6f61',
  M11: '#5b7f1c',
  M12: '#a0522d',
  M13: '#008f6b',
  M14: '#8b1e3f',
};
export const RAIL = [
  ['Montréal 45 min, Québec 1 h 50', [480, 20], [2700, 300], [7400, 1700], [13200, 3000], [40000, 9000]],
  ['Toronto 1 h 45', [480, 20], [-2900, 1500], [-5900, 7900], [-8900, 13300], [-22000, 32000]],
  ['Kingston 45 min', [480, 20], [1500, 4300], [3400, 7800], [2330, 11370], [1200, 13900], [-4000, 40000]],
  ['Arnprior 40 min, Pembroke 1 h 45', [480, 20], [-3300, 2600], [-7700, 6500], [-13600, 8800], [-40000, 6000]],
  [
    'Wakefield 25 min, the lakes 45 min',
    [480, 20],
    [-1150, -420],
    [-2500, -4200],
    [-6400, -7900],
    [-11500, -15500],
    [-17000, -23500],
    [-22000, -25200],
  ],
  ['Montebello 45 min', [480, 20], [2300, -2600], [3900, -5600], [10800, -7500], [40000, -14000]],
];

export function makeOverlay(G) {
  const uW = uniform(30),
    over = new THREE.Group(),
    help = new THREE.Group();
  {
    const cols = ['#c4161c', '#0067a8', '#00856f', '#b85c00', '#6a2fa5', '#a3195b', '#3b7d23', '#8a5a2e'],
      mk = (p, c, k, w) => {
        const v = [],
          o = [],
          I = [],
          n = p.length / 2;
        for (let i = 0; i < n; i++) {
          const a = Math.max(0, i - 1),
            b = Math.min(n - 1, i + 1);
          const dx = p[b * 2] - p[a * 2],
            dz = p[b * 2 + 1] - p[a * 2 + 1];
          const l = Math.hypot(dx, dz) || 1;
          for (const s of [1, -1]) {
            v.push(p[i * 2], 0, p[i * 2 + 1]);
            o.push((-dz / l) * s, (dx / l) * s);
          }
          if (i) {
            const q = i * 2;
            I.push(q - 2, q - 1, q, q - 1, q + 1, q);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        g.setAttribute('off', new THREE.Float32BufferAttribute(o, 2));
        g.setIndex(I);
        const m = new THREE.MeshBasicNodeMaterial({
          side: 2,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          fog: false,
        });
        const f = attribute('off', 'vec2').mul(uW).mul(w);
        m.positionNode = positionGeometry.add(vec3(f.x, 14, f.y));
        m.colorNode = rgb(c);
        const q = new THREE.Mesh(g, m);
        q.renderOrder = 10 + k;
        q.frustumCulled = false;
        over.add(q);
      };
    for (const [i, t] of G.trams.entries()) mk(t.p, cols[i % 8], 0, 0.36);
    for (const [, ...p] of RAIL) {
      const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)))
        .getPoints(60)
        .flatMap((v) => [v.x, v.z]);
      mk(c, '#10222e', 1, 1.5);
      mk(c, '#ffffff', 1.4, 0.55);
    }
    for (const m of G.metro) {
      const c = new THREE.CatmullRomCurve3(
        m.p.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        m.id === 'O',
        'centripetal',
      )
        .getPoints(m.p.length * 10)
        .flatMap((v) => [v.x, v.z]);
      mk(c, '#ffffff', 1, 1.75);
      mk(c, LINE_COLOURS[m.id], 2, 1.15);
    }
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2),
      new THREE.MeshBasicNodeMaterial({
        color: '#f4f1e8',
        transparent: true,
        opacity: 0.4,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
    );
    veil.position.y = 12;
    veil.renderOrder = 5;
    veil.name = 'veil';
    veil.visible = false;
    over.add(veil);
    const dots = (pts, c, k, r, nm) => {
      const g = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
        m = new THREE.MeshBasicNodeMaterial({
          color: c,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          fog: false,
        });
      m.positionNode = positionGeometry.mul(vec3(uW.mul(r), 1, uW.mul(r))).add(attribute('aP', 'vec3'));
      const ig = new THREE.InstancedBufferGeometry();
      ig.index = g.index;
      ig.setAttribute('position', g.attributes.position);
      ig.setAttribute(
        'aP',
        new THREE.InstancedBufferAttribute(new Float32Array(pts.flatMap((p) => [p[0], 15, p[1]])), 3),
      );
      ig.instanceCount = pts.length;
      const q = new THREE.Mesh(ig, m);
      q.renderOrder = 14 + k;
      q.frustumCulled = false;
      if (nm) q.name = nm;
      return q;
    };
    const hp = G.hubs.map((h) => [h[1], h[2]]);
    over.add(dots(hp, '#10222e', 0, 2.3), dots(hp, '#ffffff', 1, 1.5));
    help.add(dots(G.stations, '#ffffff', 2, 2.9), dots(G.stations, '#e2461d', 3, 2.2));
    help.visible = false;

    over.visible = false;
  }
  return { over, help, width: uW };
}
