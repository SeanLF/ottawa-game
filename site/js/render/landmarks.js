import * as THREE from 'three/webgpu';
import { hashOf } from './landmarks/hash.js';
import { ICONS } from './landmarks/icons.js';
import { Kit, pairs } from './landmarks/kit.js';
import { makeStoneMaterial } from './landmarks/material.js';
import { buttresses, chimneys, crenels, dormers, openWall, pilasters, portico, tower } from './landmarks/parts.js';
import { STYLES } from './landmarks/styles.js';

const CELL = 4000;
const STEEP = 1.2;

function body(kit, style, look, item, part, main) {
  const storeys = style.tall
    ? 1
    : Math.max(1, Math.round(((part.eaves - part.base) / item.eaves) * Math.max(1, item.floors ?? 1)));
  part.rings.forEach((ring, k) => {
    for (const edge of pairs(ring)) {
      const bays = openWall(kit, style, look, edge, part.base, part.eaves, storeys);
      if (k || part.base) continue;
      kit.use(style.wall, look.trim);
      if (style.buttress && (main || style.tall)) buttresses(kit, edge, bays, 0, part.eaves);
      kit.use(style.wall, style.wall === 'brick' ? look.wall : look.trim);
      if (style.pilasters && bays > 1) pilasters(kit, edge, bays, 0, part.eaves);
    }
    if (k) return;
    const [tall, out] = style.cornice;
    kit.use(style.wall, look.trim).band(ring, part.eaves - tall, part.eaves + 0.02, out);
    if (style.plinth && !part.base) kit.band(ring, 0, style.plinth, 0.2);
    if (style.courses && storeys > 1 && item.kind !== 'university')
      for (let c = 1; c <= Math.min(style.courses, storeys - 1); c++) {
        const y = part.base + ((part.eaves - part.base) * c) / storeys;
        kit.band(ring, y - 0.12, y + 0.16, 0.16);
      }
    if (style.crenel) crenels(kit, ring, part.eaves);
    if (part.slope > STEEP && style.dormers)
      dormers(kit, style, look, ring, part.eaves, part.slope, style.dormers * (0.92 + kit.random() * 0.16));
    if (style.chimneys && main && part.slope < 4)
      chimneys(kit, style, look, ring, part.eaves, part.slope, style.chimneys);
  });
  for (const mesh of part.meshes) {
    if (mesh.material === 'gable') kit.use(style.wall, look.wall);
    else if (mesh.material === 'glass') kit.use('glass', '#8fb0b2');
    else if (mesh.material === 'deck') kit.use('concrete', look.deck);
    else if (part.roof === 'flat' || part.roof === 'crenel') kit.use(style.wall, look.trim);
    else kit.use(style.roof, look.roof);
    kit.mesh(mesh);
  }
}

function vents(kit, item, style, look) {
  const part = item.parts[0];
  const ridge = Math.max(...part.meshes.flatMap((m) => m.points.filter((_, i) => i % 3 === 1)));
  const [l, d] = item.size;
  const n = Math.floor(l / style.vents);
  for (let i = 0; i < n; i++) {
    const u = -l / 2 + ((i + 0.5) / n) * l;
    const w = item.name.startsWith('Main') ? -d * 0.33 : 0;
    kit.use('wood', look.wall).box(u, w, 1.3, 1.3, ridge - 2.4, ridge + 0.6);
    kit.use(style.roof, look.roof).lathe(
      u,
      w,
      [
        [1.2, ridge + 0.6],
        [0, ridge + 1.9],
      ],
      4,
      Math.PI / 4,
    );
  }
}

function raise(kit, item) {
  const style = STYLES[item.style];
  const chance = hashOf(item.name, item.x);
  kit.spin = 1 + Math.floor(chance * 1e9);
  kit.stand(item, chance);
  const roof = kit.pick(style.tiles);
  const look = {
    wall: kit.pick(style.paint),
    trim: style.trim,
    roof,
    deck: kit.pick(['#6b6a66', '#7b7871', '#5f625f', '#84807a']),
    dome: style.roof === 'copper' && style.tiles.length > 1 ? roof : '#7a9c7f',
    wide: 0.85 + kit.random() * 0.3,
  };
  item.parts.forEach((part, i) => {
    body(kit, style, look, item, part, i === 0);
  });
  for (const t of item.towers ?? []) tower(kit, style, look, t);
  for (const p of item.porticos ?? []) portico(kit, style, look, p, item.size[p.side ? 0 : 1] / 2);
  if (style.vents) vents(kit, item, style, look);
  ICONS[item.shape]?.(kit, item, style, look);
}

/** @param {{ landmarks: any[] }} data */
export function makeLandmarks({ landmarks }) {
  const group = new THREE.Group();
  const material = makeStoneMaterial();
  const cells = Map.groupBy(landmarks, (i) => `${Math.round(i.x / CELL)},${Math.round(i.z / CELL)}`);
  for (const items of cells.values()) {
    const kit = new Kit();
    const ends = items.map((item) => {
      raise(kit, item);
      return kit.index.length / 3;
    });
    const mesh = new THREE.Mesh(kit.geometry(), material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.landmarkAt = (face) => items[ends.findIndex((end) => face < end)];
    group.add(mesh);
  }
  group.userData.hit = (ray) => {
    const [first] = ray.intersectObjects(group.children, false);
    return first ? first.object.userData.landmarkAt(first.faceIndex) : null;
  };
  return group;
}
