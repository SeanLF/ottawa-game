import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, cos, float, mix, positionGeometry, sin, smoothstep, step, time, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rgb, std } from './tsl.js';

const BIRDS = 60;
const MOST = 60;

const PENTAGONS = (() => {
  const p = (1 + Math.sqrt(5)) / 2;
  return [
    [0, 1, p],
    [0, 1, -p],
    [1, p, 0],
    [1, -p, 0],
    [p, 0, 1],
    [-p, 0, 1],
  ].map((v) => new THREE.Vector3(...v).normalize());
})();
function football() {
  const n = positionGeometry.normalize();
  const patch = PENTAGONS.map((v) => smoothstep(0.925, 0.94, n.dot(vec3(v.x, v.y, v.z)).abs())).reduce((a, b) =>
    a.max(b),
  );
  return std(mix(rgb('#f2f0ea'), rgb('#1b1d20'), patch), 0.45);
}
function crate() {
  const y = positionGeometry.y.add(0.16).mul(12.5);
  const gap = step(0.86, y.fract());
  return std(mix(mix(rgb('#b98a52'), rgb('#a57640'), step(0.5, y.mul(0.5).fract())), rgb('#4a341f'), gap), 0.85);
}
function bin() {
  const lid = step(0.36, positionGeometry.y);
  return std(
    mix(mix(rgb('#2f6b4a'), rgb('#275a3e'), step(0.5, positionGeometry.y.mul(9).fract())), rgb('#23282b'), lid),
    0.6,
  );
}
function cone() {
  const y = positionGeometry.y;
  const band = step(-0.02, y).mul(step(y, 0.09));
  return std(mix(rgb('#ee5a1c'), rgb('#f6f4ee'), band), 0.6);
}
const shapes = {
  football: () => [new THREE.IcosahedronGeometry(0.11, 3), football()],
  hockey: () => [new THREE.IcosahedronGeometry(0.05, 2), std(rgb('#f0641e'), 0.5)],
  crate: () => [new THREE.BoxGeometry(0.5, 0.32, 0.36), crate()],
  bin: () => [new THREE.CylinderGeometry(0.29, 0.25, 0.9, 16), bin()],
  cone: () => [
    mergeGeometries([
      new THREE.CylinderGeometry(0.03, 0.13, 0.46, 12).translate(0, 0.01, 0),
      new THREE.CylinderGeometry(0.17, 0.17, 0.03, 4).translate(0, -0.225, 0),
    ]),
    cone(),
  ],
  snow: () => [new THREE.IcosahedronGeometry(0.23, 1), std(rgb('#eef3f8'), 1)],
};

function bird({ long, neck, body, wing, head, beak }) {
  const parts = [];
  const add = (geometry, hex, flap = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const c = new THREE.Color(hex);
    g.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        Array.from({ length: n }).flatMap(() => [c.r, c.g, c.b]),
        3,
      ),
    );
    g.setAttribute('flap', new THREE.Float32BufferAttribute(new Float32Array(n).fill(flap), 1));
    parts.push(g);
  };
  const w = long * 0.24;
  const y = long * 0.52;
  add(new THREE.IcosahedronGeometry(1, 1).scale(w, w * 0.95, long / 2).translate(0, y, 0), body);
  add(
    new THREE.CylinderGeometry(w * 0.3, w * 0.45, neck, 6)
      .rotateX(0.35)
      .translate(0, y + w * 0.5 + neck * 0.42, long * 0.42),
    head,
  );
  add(
    new THREE.IcosahedronGeometry(w * 0.46, 1).translate(0, y + w * 0.6 + neck * 0.95, long * 0.42 + neck * 0.2),
    head,
  );
  add(
    new THREE.ConeGeometry(w * 0.16, w * 0.7, 5)
      .rotateX(Math.PI / 2)
      .translate(0, y + w * 0.55 + neck * 0.95, long * 0.42 + neck * 0.2 + w * 0.7),
    beak,
  );
  add(new THREE.BoxGeometry(w * 1.1, w * 0.12, long * 0.3).translate(0, y, -long * 0.56), wing);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(long * 0.95, w * 0.1, long * 0.42).translate(s * long * 0.5, y + w * 0.4, 0), wing, s);
    add(new THREE.BoxGeometry(w * 0.1, y, w * 0.1).translate(s * w * 0.4, y / 2, 0), beak);
  }
  return mergeGeometries(parts);
}
function birdMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85 });
  const flap = attribute('flap', 'float');
  const life = attribute('life', 'vec2');
  const p = positionGeometry;
  const beat = sin(time.mul(22).add(life.y)).mul(0.75);
  const side = flap.abs();
  const out = p.x.abs();
  const spread = mix(float(0.12), float(1), life.x);
  const x = flap
    .mul(out)
    .mul(spread)
    .mul(cos(beat.mul(life.x)));
  const y = p.y.add(out.mul(sin(beat)).mul(life.x));
  m.positionNode = vec3(mix(p.x, x, side), mix(p.y, y, side), p.z);
  return m;
}
const birds = {
  pigeon: { long: 0.3, neck: 0.06, body: '#7d8794', wing: '#a6adb6', head: '#46505e', beak: '#c0705f' },
  goose: { long: 0.75, neck: 0.36, body: '#8b7a66', wing: '#5e5145', head: '#17181b', beak: '#1f2022' },
};

export function makePropMeshes(scene) {
  const many = (geometry, material, most) => {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const meshes = {};
  for (const [kind, make] of Object.entries(shapes)) meshes[kind] = many(...make(), MOST);
  const feathers = birdMaterial();
  for (const [kind, look] of Object.entries(birds)) {
    const geometry = bird(look);
    geometry.setAttribute('life', new THREE.InstancedBufferAttribute(new Float32Array(BIRDS * 2), 2));
    meshes[kind] = many(geometry, feathers, BIRDS);
  }
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const put = (mesh, scale) => {
    if (mesh.count < mesh.instanceMatrix.count)
      mesh.setMatrixAt(mesh.count++, matrix.compose(at, turn, size.setScalar(scale)));
  };

  return (props, flock, ahead) => {
    for (const mesh of Object.values(meshes)) mesh.count = 0;
    for (const { kind, body } of props) {
      const v = body.v();
      at.copy(body.at()).addScaledVector(v, body.awake() ? ahead : 0);
      turn.copy(body.turn());
      const ball = kind === 'snowball';
      put(meshes[ball ? 'snow' : kind], ball ? 0.36 : 1);
    }
    for (const b of flock) {
      const mesh = meshes[b.kind];
      mesh.geometry.attributes.life.setXY(mesh.count, b.fly, b.n);
      at.set(b.x, b.y, b.z);
      turn.setFromAxisAngle(UP, b.yaw);
      put(mesh, 1);
    }
    for (const mesh of Object.values(meshes)) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.geometry.attributes.life) mesh.geometry.attributes.life.needsUpdate = true;
    }
  };
}
