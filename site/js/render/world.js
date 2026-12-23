import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { greenBanks } from '../core/banks.js';
import { bent } from '../core/bends.js';
import { nearParliament, steepen } from '../core/cliffs.js';
import { footprints } from '../core/footprints.js';
import { lineOf } from '../core/geom.js';
import { makeLand } from '../core/land.js';
import { makeRock } from '../core/ledges.js';
import { cutForStore, greenRavine } from '../core/locks.js';
import { keepLots } from '../core/lots.js';
import { plantBanks } from '../core/planting.js';
import { pastWalls, wallsOf } from '../core/quay.js';
import { carve, islandKinds, makeRiver } from '../core/river.js';
import { footOfCliff } from '../core/shore.js';
import { makeSpace } from '../core/space.js';
import { reachBanks } from '../core/spans.js';
import { above, trim } from '../core/trim.js';
import { hangs, openRim, valleyOf } from '../core/valley.js';
import { meetWater, outlinesOf, shoresOf } from '../core/waterline.js';
import { makeAirport } from './airport.js';
import { makeAirships, makeSails } from './boats.js';
import { makeBridges } from './bridges.js';
import { makeCulture } from './culture.js';
import { makeFolk } from './folk.js';
import { makeGround } from './ground.js';
import { makeHills } from './hills.js';
import { makeLandmarks } from './landmarks.js';
import { makeLocks } from './locks.js';
import { makeBuildings } from './lots.js';
import { makeNearTrees } from './near-life.js';
import { makeOverlay } from './overlay.js';
import { loadPeople } from './people.js';
import { layCourts, makeDistricts } from './quarters.js';
import { makeQuays } from './quay.js';
import { makeShallows } from './shallows.js';
import { makeLife } from './squares.js';
import { makeStreetLife } from './streets.js';
import { makeTracks } from './tracks.js';
import { makeTraffic } from './traffic.js';
import { loadTram } from './trams.js';
import { makeTrees } from './trees.js';
import { uClock, uFall, uSnow, uSpring } from './uniforms.js';
import { makeBanks } from './valley.js';
import { makeWater } from './water.js';

const SEASONS = { spring: [0, 0, 1], summer: [0, 0, 0], autumn: [0, 1, 0], winter: [1, 0, 0] };

export async function makeWorld({ G, HL, D, L, fabrics, trades, plan, stage, phone, say, field }) {
  const { scene } = stage;
  const { blocks: B, tree } = plan;
  const add = (...parts) => {
    scene.add(...parts);
    return parts[0];
  };

  const people = loadPeople(phone);
  const tram = loadTram();
  for (const line of G.trams) line.p = bent(line.p);
  await say('Cutting the river valley', 52);
  const river = makeRiver(G);
  const islands = { ...field, ...islandKinds(field) };
  const ground = valleyOf({ ...islands, kinds: greenBanks(islands) });
  const outlines = outlinesOf(river);
  const walls = wallsOf(ground, outlines);
  const shores = shoresOf(ground, river, outlines, walls);
  const steep = { ...ground, heights: steepen(ground, shores) };
  const hill = { ...ground, heights: meetWater(steep, shores) };
  const valley = valleyOf({ ...hill, kinds: greenRavine(hill), heights: carve(hill, river) });
  const away = footprints(L.landmarks, 20);
  const rock = makeRock(valley, shores, away);
  const land = makeLand(valley, river, rock);
  G.bridges = G.bridges.map((b) => reachBanks(land, b)).filter(Boolean);
  const drawn = valleyOf({ ...valley, heights: pastWalls(valley, shores) });
  const open = openRim(drawn, field.heights);
  const rim = makeLand(open, river, rock);
  const banks = add(makeBanks({ valley: drawn, open, shores, rock }));
  const quays = add(makeQuays(walls));
  const foot = footOfCliff(river, land, away);
  const water = add(makeWater(river, { outlines, stones: foot.rocks, away, shoreOf: makeShallows(ground, shores) }));
  add(makeLocks({ open, shores, bank: banks.userData.bank, land, paths: foot.paths }));

  await say('Laying out blocks, parks and quays', 56);
  const fine = { ...open, step: 1, heightAt: (x, z) => (cutForStore(x, z) ? -9 : rim.heightAt(x, z)) };
  const cut = (rings) => {
    if (!hangs(valley, rings)) return [rings];
    const by = rings[0].some((x, i) => i % 2 === 0 && nearParliament(x, rings[0][i + 1]));
    return trim(by ? fine : valley, rings);
  };
  const rings = [];
  const squares = [];
  const lots = keepLots(plan.lots, (i) => valley.heightAt(plan.lots.x[i], plan.lots.z[i]) >= -0.5);
  for (let i = 0; i < B.n; i++) {
    const paved = B.park[i] >= 2 || (B.dist[i] && !B.park[i] && G.districts[B.dist[i] - 1][4]);
    (paved ? squares : rings).push(...cut([B.ring(i)]));
  }
  const placed = makeSpace();
  const courts = layCourts(B, placed);
  const trees = makeTrees(D, G, tree, B, placed, land, plantBanks(valley, shores, walls));
  const grown = Object.fromEntries(
    ['parks', 'wild', 'farm', 'gpark', 'belt'].map((name) => [name, G[name].flatMap(cut)]),
  );
  const squareLife = makeLife(B, placed);
  add(
    makeGround({ ...G, ...grown, streams: G.streams.flatMap((s) => above(valley, s)) }, rings, squares),
    squareLife,
    makeBridges(G, land),
    makeCulture(G),
    makeTracks(G, B),
  );
  const quarters = add(makeDistricts(G, B, placed, courts));
  const airport = add(makeAirport(G.aero));

  await say(`Building ${G.stats.lots.toLocaleString('en-CA')} buildings`, 64);
  add(makeBuildings(lots, fabrics, { trades, places: G.hubs }));
  const sunk = (l) => land.heightAt(l.x, l.z) < -0.5;
  const landmarks = add(makeLandmarks({ landmarks: L.landmarks.filter((l) => !sunk(l)) }));
  for (const low of L.landmarks.filter(sunk)) {
    const y = land.heightAt(low.x, low.z);
    const [mesh] = makeLandmarks({ landmarks: [{ ...low, y }] }).children;
    mesh.position.y = y;
    landmarks.add(mesh);
  }

  await say('Planting the trees', 74);
  add(trees);

  await say('Raising the Gatineau Hills', 84);
  const hills = add(await makeHills(HL, phone));
  const nearTrees = stage.webgpu ? add(makeNearTrees(trees)) : null;
  await say('Waking everyone up', 88);
  const kit = await people;
  const folk = makeFolk({ scene, cam: stage.cam, kit, phone, placed });
  for (const [{ spots }, base] of [
    [quarters.userData, 0.24],
    [squareLife.userData, 0.3],
  ])
    for (const kind of ['cafe', 'bench', 'stall', 'table', 'stage'])
      if (spots[kind]) folk.addSpots(kind, spots[kind], base);

  await say('Starting the trams', 90);
  const clock = uniform(0);
  const traffic = makeTraffic(G, clock, await tram, folk);
  const ride = lineOf(G.ride);
  const edge = G.edge.map(lineOf);
  const streets = makeStreetLife({ G, B, lines: traffic.lines, ride, edge, folk, cast: kit.cast, phone, rim });
  const sails = add(makeSails(land));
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
    rim,
    streets,
    traffic,
    trees,
    height(x, z) {
      const hill = hills.userData.height(x, z);
      if (hill > 1) return hill;
      return land.topAt(x, z);
    },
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
      quays.userData.update(at);
      banks.userData.update(at, density);
      water.userData.update(at);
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
      const mood = { hour: stage.time, winter: season.name === 'winter' };
      folk.update(dt, T, focus, at.y < 90 ? (phone ? 60 : 120) : 0, mood, (n) => {
        traffic.seat(dt, at);
        return crowdExtra?.(n);
      });
    },
  };
}
