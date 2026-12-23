// The tree material from slop-newyork's tsl-materials.js (MIT, see LICENSE-slop-newyork.txt). Changed here: no street-canyon
// occlusion, and leaves fall in winter, leaving the twigs that are drawn on each card.
import * as THREE from 'three/webgpu';
import {
  Fn,
  float,
  vec2,
  vec3,
  vec4,
  color,
  attribute,
  texture,
  uv,
  time,
  positionLocal,
  positionGeometry,
  positionViewDirection,
  normalLocal,
  normalView,
  normalViewGeometry,
  frontFacing,
  dot,
  normalize,
  pow,
  clamp,
  floor,
  fract,
  sin,
  abs,
  mix,
  step,
  smoothstep,
} from 'three/tsl';
import { uSnow } from '../../render/uniforms.js';
const hash2D = Fn(([p]) => {
  return hashWrapped(fract(vec2(p).mul(1.0 / 1024.0)).mul(1024.0));
}).setLayout({ name: 'hash2D', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
const hashWrapped = (q) => fract(sin(dot(q, vec2(12.9898, 78.233))).mul(43758.5453));

const noise2D = Fn(([p]) => {
  const pv = vec2(p).toVar();
  const i = floor(pv).toVar();
  const f = fract(pv).toVar();
  const u = f
    .mul(f)
    .mul(float(3.0).sub(f.mul(2.0)))
    .toVar();
  const i0 = fract(i.mul(1.0 / 1024.0))
    .mul(1024.0)
    .toVar();
  const i1 = i0
    .add(1.0)
    .mul(step(i0, vec2(1022.5)))
    .toVar();
  const a = hashWrapped(i0);
  const b = hashWrapped(vec2(i1.x, i0.y));
  const c = hashWrapped(vec2(i0.x, i1.y));
  const d = hashWrapped(i1);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}).setLayout({ name: 'noise2D', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
class FoliageLightingModel extends THREE.PhysicalLightingModel {
  direct(lightData, builder) {
    const { lightDirection, lightColor, reflectedLight } = lightData;
    const translucency = builder.material.translucencyNode;
    if (translucency) {
      const scatter = normalize(lightDirection.add(normalView.mul(0.3)));
      const through = pow(clamp(dot(positionViewDirection, scatter.negate()), 0.0, 1.0), 3.0);
      reflectedLight.directDiffuse.addAssign(lightColor.mul(translucency).mul(through));
    }
    super.direct(lightData, builder);
  }
}

class TreeNodeMaterial extends THREE.MeshStandardNodeMaterial {
  static get type() {
    return 'TreeNodeMaterial';
  }

  constructor(parameters) {
    super(parameters);
    this.translucencyNode = null;
  }

  setupLightingModel() {
    return new FoliageLightingModel();
  }
}

const TREE_WIND = vec2(0.86, 0.51);
function createTreeMaterial(leafAtlas) {
  const mat = new TreeNodeMaterial({
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    metalness: 0.0,
    roughness: 0.8,
  });

  const aTree = attribute('aTree', 'vec4');
  const aData = attribute('aTreeData', 'vec4');
  const isLeaf = aTree.x;
  const crownAO = aTree.y;
  const rnd = fract(aData.w);
  const species = floor(aData.w);
  const leaf0 = texture(leafAtlas, uv()),
    leaf = vec4(leaf0.rgb, leaf0.a.mul(mix(float(1), step(0.45, leaf0.b), uSnow)));

  // Wind. positionLocal is already instanced (world space); positionGeometry is the tree's own frame (metres)
  mat.positionNode = Fn(() => {
    const p = positionLocal;
    const g = positionGeometry;
    const phase = rnd.mul(6.2832);
    // gusts rolling downwind across the city
    const gust = sin(time.mul(0.5).sub(dot(p.xz, TREE_WIND).mul(0.045)))
      .mul(0.5)
      .add(0.5);
    const strength = gust.mul(gust).mul(0.7).add(0.3);
    // the whole tree bends with height, leaning downwind and rocking across it
    const h = g.y.div(11.0);
    const bend = h.mul(h);
    const lean = sin(time.mul(0.85).add(phase)).mul(0.45).add(0.55).mul(strength).mul(0.2);
    const rock = sin(time.mul(0.67).add(phase.mul(1.7)))
      .mul(0.06)
      .mul(strength);
    const sway = vec3(
      TREE_WIND.x.mul(lean).sub(TREE_WIND.y.mul(rock)),
      0.0,
      TREE_WIND.y.mul(lean).add(TREE_WIND.x.mul(rock)),
    ).mul(bend);
    // branches bob, the phase flowing smoothly through the crown so joints stay together
    const bob = sin(time.mul(2.1).add(g.x.mul(0.9)).add(g.z.mul(0.7)).add(phase))
      .mul(0.05)
      .mul(aTree.z)
      .mul(strength);
    // leaves flutter, every card on its own
    const flutter = sin(time.mul(8.0).add(aTree.w.mul(37.0)).add(g.y.mul(2.0)))
      .mul(0.03)
      .mul(isLeaf)
      .mul(aTree.z)
      .mul(strength.add(0.25));
    return p
      .add(sway)
      .add(vec3(0.0, bob, 0.0))
      .add(normalLocal.mul(flutter));
  })();

  // Coverage: leaf cards from the atlas; bark is opaque from outside (its back faces are dropped)
  const alpha = mix(float(frontFacing), leaf.a, isLeaf);
  mat.alphaTest = 0.5;

  mat.colorNode = Fn(() => {
    // Leaves: per-tree tint x atlas brightness, a share of sun-yellowed and of cooler leaves, brown twigs & stalks,
    // darker deep in the crown
    const tint = aData.xyz;
    const base = tint.mul(leaf.r.mul(1.4));
    const warm = smoothstep(0.62, 1.0, leaf.g).mul(0.55);
    const cool = smoothstep(0.38, 0.0, leaf.g).mul(0.45);
    const leafCol = mix(mix(base, base.mul(vec3(1.25, 1.08, 0.5)), warm), base.mul(vec3(0.8, 0.92, 1.05)), cool);
    const foliage = mix(leafCol, color(0x4a3b2c), leaf.b).mul(crownAO.mul(0.45).add(0.55));

    // Bark (uv in metres): furrowed grey-brown ridges, or the London plane's olive bark flaking to cream & tan
    const bu = uv();
    const n1 = noise2D(vec2(bu.x.mul(5.0), bu.y.mul(1.1)).add(rnd.mul(17.0)));
    const n2 = noise2D(bu.mul(vec2(3.2, 1.9)).add(rnd.mul(31.0)));
    const ridge = float(1.0).sub(abs(n1.sub(0.5).mul(2.0)));
    const furrowed = mix(color(0x2e261f), color(0x5c5043), smoothstep(0.35, 0.9, ridge));
    const planeBark = mix(
      mix(color(0x645e4b), color(0x948c73), smoothstep(0.56, 0.66, n2)),
      color(0x4a3f31),
      smoothstep(0.3, 0.22, n2),
    );
    const bark = mix(furrowed, planeBark, step(species, 0.5)).mul(crownAO.mul(0.4).add(0.6));

    return vec4(mix(mix(bark, foliage, isLeaf), vec3(0.8, 0.84, 0.9), uSnow.mul(0.3)), alpha);
  })();

  mat.roughnessNode = mix(float(0.93), float(0.72).sub(leaf.r.mul(0.1)), isLeaf);

  // Card normals are crown-shell normals on both faces: no back-face flip
  mat.normalNode = normalViewGeometry;

  // Sky light: street-canyon occlusion, deep inside the crown far less
  mat.aoNode = crownAO.mul(0.6).add(0.4);

  // Light through the leaves: yellow-green, strongest out on the thin shell
  mat.translucencyNode = aData.xyz
    .mul(vec3(1.0, 1.2, 0.45))
    .mul(leaf.r.mul(1.5))
    .mul(crownAO.mul(0.8).add(0.2))
    .mul(isLeaf);

  return mat;
}
export { createTreeMaterial };
