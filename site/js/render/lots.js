import * as THREE from 'three/webgpu';
import { makeNames } from '../core/names.js';
import { makeDistant } from './facade/distant.js';
import { packLots, recordAttributes } from './facade/record.js';
import { distantTemplate, farTemplate, nearTemplate } from './facade/shape.js';
import { makeSigns } from './facade/signs.js';
import { makeSkin } from './facade/skin.js';

const CELL = 1000;
const REACH = 760;
const CASTER = 1;
const SHAPED = 760;
const DRAWN = 1400;

class CellLevels extends THREE.LOD {
  update(camera) {
    if (camera.isPerspectiveCamera) super.update(camera);
    else
      this.levels.forEach(({ object }, i) => {
        object.visible = i === CASTER;
      });
  }
}

export function makeBuildings(lots, fabrics, { trades, places }) {
  const names = makeNames({ lots, fabrics, trades, places });
  const city = { lots, fabrics, trades, names };
  const group = new THREE.Group();
  const templates = { near: nearTemplate(), far: farTemplate(), distant: distantTemplate() };
  const skin = makeSkin();
  const distant = makeDistant();
  const [ox, oz] = lots.origin;
  for (const [key, from, n] of lots.cells) {
    const cx = Math.floor(key / 64) * CELL + ox + CELL / 2;
    const cz = (key % 64) * CELL + oz + CELL / 2;
    const record = packLots(city, from, n, cx, cz);
    const shared = new THREE.InstancedBufferGeometry();
    recordAttributes(shared, record);
    const bounds = new THREE.Sphere(new THREE.Vector3(0, record.tallest / 2, 0), REACH + record.tallest / 2);
    const level = (template, material) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = template.index;
      Object.assign(g.attributes, template.attributes, shared.attributes);
      g.instanceCount = n;
      g.boundingSphere = bounds;
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };
    const cell = new CellLevels();
    cell.position.set(cx, 0, cz);
    cell.addLevel(level(templates.near, skin), 0);
    cell.addLevel(level(templates.far, skin), SHAPED);
    cell.addLevel(level(templates.distant, distant), DRAWN);
    group.add(cell);
  }
  group.add(makeSigns(city));
  return group;
}
