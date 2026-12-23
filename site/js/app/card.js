import { html, render } from 'lit-html';
import * as THREE from 'three/webgpu';
import { inPolygons } from '../core/geom.js';
import { ribbons } from '../render/meshes.js';
import { $ } from './dom.js';

const count = (n) => n.toLocaleString('en-CA');
const minutes = (metres) => `${Math.max(1, Math.round(metres / 75))} min walk`;

const title = (B, b, homes) => {
  if (B.park[b] === 3) return (B.venue.get(b) || ['Public hall'])[0];
  if (B.park[b]) return B.park[b] === 2 ? 'Market square' : 'Neighbourhood park';
  if (!homes) return 'Civic block';
  return B.gate(b) ? 'Homes around a public garden' : 'Homes';
};

const rows = (B, b, districts) => {
  const [homes, park, metro, tram, ambulance] = B.facts(b);
  return [
    ...(B.dist[b] ? [['District', districts[B.dist[b] - 1][0]]] : []),
    ...(B.park[b]
      ? [['Made from', 'one city block']]
      : [
          ['Homes', count(homes)],
          ['Residents', `about ${count(Math.round((homes * 2.15) / 10) * 10)}`],
          ['Nearest park', minutes(park)],
        ]),
    ['Nearest tram', minutes(tram)],
    ['Metro or Ring', metro > 3000 ? `${count(Math.round(metro / 100) / 10)} km` : minutes(metro)],
    ['Ambulance', ambulance > 900 ? 'over 6 min' : `about ${Math.max(1, Math.round(ambulance / 60))} min`],
  ];
};

const about = (l) => html`
  ${l.fr ? html`<p lang="fr"><em>${l.fr}</em></p>` : ''}
  ${l.line ? html`<p>${l.line}</p>` : ''}
  ${l.of && l.of !== l.name ? html`<dt>Part of</dt><dd>${l.of}</dd>` : ''}
  ${l.year ? html`<dt>Built</dt><dd>${l.year}</dd>` : ''}
  ${l.lost ? html`<dt>Lost</dt><dd>${l.lost}, standing again here</dd>` : ''}
`;

export function makeCard({ B, G, scene, cam, cells, landmarks }) {
  const outline = new THREE.Group();
  scene.add(outline);
  const ink = new THREE.MeshBasicNodeMaterial({ color: '#e3006d', depthTest: false, fog: false });
  const chalk = new THREE.MeshBasicNodeMaterial({ color: '#e3006d', fog: false });
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const show = (heading, body) => {
    $('#card h2').textContent = heading;
    render(body, $('#card dl'));
    $('#card').hidden = false;
  };
  const trace = (r, half, paint) => {
    const line = ribbons([[...r, r[0], r[1]]], half, 1.2, paint);
    line.renderOrder = 20;
    outline.add(line);
  };
  const card = {
    hide() {
      $('#card').hidden = true;
      outline.clear();
    },
    place(name, text) {
      card.hide();
      show(name, html`<p>${text}</p>`);
    },
    block(b) {
      card.hide();
      show(
        title(B, b, B.facts(b)[0]),
        rows(B, b, G.districts).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`),
      );
      trace(B.ring(b), 2.2, ink);
    },
    landmark(l) {
      card.hide();
      show(l.name, about(l));
      trace(l.rings[0], 1.8, chalk);
    },
    pick(e) {
      card.hide();
      ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam);
      const found = landmarks.userData.hit(ray);
      if (found) return card.landmark(found);
      const p = ray.ray.intersectPlane(ground, new THREE.Vector3());
      if (!p) return;
      const cx = Math.floor(p.x / 250);
      const cz = Math.floor(p.z / 250);
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          for (const b of cells.get((cx + i) * 10007 + cz + j) || [])
            if (inPolygons([[B.ring(b)]], p.x, p.z)) return card.block(b);
    },
  };
  return card;
}
