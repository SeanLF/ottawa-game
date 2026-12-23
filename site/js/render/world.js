import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { lineOf } from '../core/geom.js';
import { makeSpace } from '../core/space.js';
import { makeAirport } from './airport.js';
import { makeAirships, makeSails } from './boats.js';
import { makeBridges } from './bridges.js';
import { makeCulture } from './culture.js';
import { makeFolk } from './folk.js';
import { makeGround } from './ground.js';
import { makeHills } from './hills.js';
import { makeLandmarks } from './landmarks.js';
import { makeBuildings } from './lots.js';
import { makeNearTrees } from './near-life.js';
import { makeOverlay } from './overlay.js';
import { loadPeople } from './people.js';
import { layCourts, makeDistricts } from './quarters.js';
import { makeLife } from './squares.js';
import { makeStreetLife } from './streets.js';
import { makeTracks } from './tracks.js';
import { makeTraffic } from './traffic.js';
import { makeTrees } from './trees.js';
import { uClock, uFall, uSnow, uSpring } from './uniforms.js';

const SEASONS = { spring: [0, 0, 1], summer: [0, 0, 0], autumn: [0, 1, 0], winter: [1, 0, 0] };

export async function makeWorld({ G, HL, D, L, fabrics, plan, stage, phone, say }) {
  const { scene } = stage;
  const { blocks: B, lots, tree } = plan;
  const add = (...parts) => {
    scene.add(...parts);
    return parts[0];
  };

  const people = loadPeople(phone);
  await say('Laying out blocks, parks and quays', 56);
  const rings = [];
  const squares = [];
  for (let i = 0; i < B.n; i++) {
    const paved = B.park[i] >= 2 || (B.dist[i] && !B.park[i] && G.districts[B.dist[i] - 1][4]);
    (paved ? squares : rings).push([B.ring(i)]);
  }
  const placed = makeSpace();
  const courts = layCourts(B, placed);
  const trees = makeTrees(D, G, tree, B, placed);
  add(makeGround(G, rings, squares), makeLife(B, placed), makeBridges(G), makeCulture(G), makeTracks(G, B));
  const quarters = add(makeDistricts(G, B, placed, courts));
  const airport = add(makeAirport(G.aero));

  await say(`Building ${G.stats.lots.toLocaleString('en-CA')} buildings`, 64);
  add(makeBuildings(lots, fabrics));
  const landmarks = add(makeLandmarks(L));

  await say('Planting the trees', 74);
  add(trees);

  await say('Raising the Gatineau Hills', 84);
  const hills = add(await makeHills(HL, phone));
  const nearTrees = stage.webgpu ? add(makeNearTrees(trees)) : null;
  await say('Waking everyone up', 88);
  const kit = await people;
  const folk = makeFolk(scene, stage.cam, kit, phone);

  await say('Starting the trams', 90);
  const clock = uniform(0);
  const traffic = makeTraffic(G, clock);
  const ride = lineOf(G.ride);
  const edge = G.edge.map(lineOf);
  const streets = makeStreetLife({ G, B, lines: traffic.lines, ride, edge, folk, cast: kit.cast, phone });
  const sails = add(makeSails(G));
  const airships = add(makeAirships());
  const overlay = makeOverlay(G);
  add(traffic.group, streets.group, overlay.over, overlay.help);

  const season = { name: 'summer', goal: SEASONS.summer };
  const focus = new THREE.Vector3();

  return {
    B,
    airport,
    edge,
    folk,
    hills,
    landmarks,
    overlay,
    placed,
    ride,
    streets,
    traffic,
    trees,
    height: hills.userData.height,
    lots,
    setSeason(name) {
      season.name = name;
      season.goal = SEASONS[name];
      sails.visible = name !== 'winter';
      setTimeout(streets.reset, 1200);
    },
    update({ T, dt, low, flat, aim, firstCall, crowdExtra }) {
      const at = stage.cam.position;
      const { density, ultra } = stage.quality;
      const k = Math.min(1, dt * 2);
      [uSnow, uFall, uSpring].forEach((u, i) => {
        u.value += (season.goal[i] - u.value) * k;
      });
      clock.value = uClock.value = T;
      trees.userData.update(at, density);
      hills.userData.update(at);
      quarters.userData.update(at);
      traffic.moveTrams(T, at);
      traffic.moveCalls(T, firstCall);
      airships.userData.update(T, !flat);
      if (at.y < 420) {
        focus.copy(at);
        if (aim) focus.lerp(aim, 0.6);
        focus.y = 0;
        streets.fill(focus, ultra);
        nearTrees?.userData.update(focus, at.y < 260 ? (ultra ? 380 : phone ? 90 : 240) : 0, season.name);
      } else {
        nearTrees?.userData.update(focus, 0, season.name);
        if (streets.busy) {
          streets.clear();
          streets.reset();
        }
      }
      if (low) focus.copy(at);
      folk.update(dt, T, focus, at.y < 90 ? (phone ? 60 : 120) : 0, crowdExtra);
    },
  };
}
