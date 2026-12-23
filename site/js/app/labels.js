import * as THREE from 'three/webgpu';
import { RAIL } from '../render/overlay.js';

const SIGHT = [2200, 5200, 14000, 90000];
const LAKES = { 'Lac Mousseau': 'Harrington Lake', 'Lac Meech': 'Meech Lake', 'Lac Philippe': 'Philippe Lake' };

const stationRank = (G, name) => {
  if (name === 'Union Station') return 5;
  const on = G.metro.filter((m) => m.s.includes(name));
  if (on.length > 1) return 4.5;
  return on.some((m) => m.s[0] === name || m.s.at(-1) === name) ? 4.2 : 4;
};

export const makeLabels = ({ G, HL, height }) => [
  ['Parliament', 0, -40, 110, 3],
  ['Hull', -1150, -420, 40, 3],
  ['Centretown', 250, 1150, 45, 2],
  ...G.districts.map((d) => [d[0], d[1], d[2], 42, 2]),
  ['Britannia', -7700, 6500, 40, 2],
  ['Alta Vista', 2900, 4300, 40, 2],
  ['South Keys', 3400, 7800, 40, 3],
  ['Baseline', -4850, 8600, 40, 3],
  ['Beacon Hill', 8100, -3000, 40, 3],
  ['Wateridge', 4400, -3350, 40, 2],
  ['Gatineau', 3350, -5850, 40, 3],
  ['Mont-Bleu', -3600, -3450, 40, 2],
  ['Dow’s Lake', -350, 3250, 20, 1],
  ['Experimental Farm', -1100, 4500, 20, 2],
  ['Gatineau Park', -8500, -5500, 60, 3, 'g'],
  ['Gatineau Park', -27000, -16500, 400, 3, 'g'],
  ...HL.lab.map((l) => [LAKES[l[0]] ?? l[0], l[1], l[2], height(l[1], l[2]) + 40, 2, 'w']),
  ['Greenbelt farms', -7400, 11600, 20, 3, 'g'],
  ['Greenbelt farms', 9600, 6600, 20, 3, 'g'],
  ['Ottawa River', -5600, 1600, 5, 3, 'w'],
  ['Château Laurier', 330, -95, 62, 0],
  ['Union Station', 480, 20, 40, 0],
  ['National Gallery', 60, -520, 35, 0],
  ['Museum of History', -800, -560, 40, 0],
  ['Rideau Canal', 1150, 1750, 10, 1, 'w'],
  ...RAIL.map((l) => {
    const k = l[0].startsWith('King') ? 5 : 4;
    return [l[0], l[k][0], l[k][1], 14, 6, 't'];
  }),
  ['Ottawa airport', 2330, 11300, 30, 2, 'g'],
  ...G.hubs.map((h) => [h[0], h[1], h[2] - 260, 14, stationRank(G, h[0]), 't']),
];

export const nearestPlace = (labels, x, z) =>
  labels
    .filter((l) => !l[5] && l[4] > 0)
    .reduce((a, l) => (Math.hypot(l[1] - x, l[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? l : a))[0];

export function drawLabels(box, labels, cam) {
  const spans = labels.map((l) => {
    const e = document.createElement('span');
    e.textContent = l[0];
    if (l[5]) e.className = l[5];
    box.append(e);
    return e;
  });
  const order = labels.map((_, i) => i).sort((a, b) => labels[b][4] - labels[a][4]);
  const p = new THREE.Vector3();
  return {
    on: true,
    update({ transit, shown }) {
      const used = [];
      for (const i of order) {
        const l = labels[i];
        p.set(l[1], l[3], l[2]);
        const far = p.distanceTo(cam.position);
        p.project(cam);
        const limit = (l[5] === 't') !== transit ? 0 : transit ? 1e6 : SIGHT[l[4]];
        const x = ((p.x + 1) / 2) * innerWidth;
        const y = ((1 - p.y) / 2) * innerHeight;
        const w = l[0].length * 8 + 14;
        const seen =
          this.on &&
          shown &&
          p.z < 1 &&
          far < limit &&
          x > w / 2 &&
          x < innerWidth - w / 2 &&
          y > 80 &&
          y < innerHeight - 90 &&
          !used.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < 24);
        if (seen) {
          used.push([x, y, w]);
          spans[i].style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`;
        }
        spans[i].style.opacity = seen ? 1 : 0;
      }
    },
  };
}
