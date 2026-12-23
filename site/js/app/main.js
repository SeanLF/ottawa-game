import * as THREE from 'three/webgpu';
import { decodePlan } from '../core/plan.js';
import { decodeValley } from '../core/valley.js';
import { makeStage } from '../render/stage.js';
import { makeWorld } from '../render/world.js';
import { makeCard } from './card.js';
import { $, $$, press } from './dom.js';
import { makeFlight } from './flight.js';
import { drawLabels, makeLabels, nearestPlace } from './labels.js';
import { drawLegend } from './legend.js';
import { getJson, say } from './load.js';
import { makeMinimap } from './minimap.js';
import { makePlay } from './play/play.js';
import { makePointer } from './pointer.js';
import { makeRide } from './ride.js';
import { makeSpots } from './spots.js';
import { makeTour } from './tour.js';

const ABOUT = [
  'Food stalls, tailors, bookshops and cafés in lanes made for wandering. Best for a slow afternoon.',
  'Students: cheap rooms over cafés, book stalls on the squares, late libraries.',
  'Bars, music and dancing by the river. Lots of offices and few bedrooms, so it can be loud until late.',
  'Teens: courts, skate ramps and climbing on every square, free, with somewhere to sit and no need to buy anything.',
  'Restaurants with tables in the street, from noodles to espresso.',
  'Families: playgrounds in sight of the kitchen, daycares and schools a short walk away.',
  'Workshops and studios at street level, murals above.',
  'A village high street of small shops, close to the river beach.',
  'French theatre, music and corner groceries, with murals on the end walls.',
  'Quiet streets for older people: a bench every few metres, clinics and shops without a hill or a step.',
];
const vec = (...p) => new THREE.Vector3(...p);
const count = (n) => n.toLocaleString('en-CA');

function fillStats(S) {
  const words = {
    pop: `${(S.pop / 1e6).toFixed(0)} million`,
    density: count(Math.round(S.pop / S.land / 500) * 500),
    trees: `${(S.trees / 1e6).toFixed(1)} million`,
    lots: count(S.lots),
  };
  for (const e of $$('[data-stat]')) e.textContent = words[e.dataset.stat] ?? S[e.dataset.stat];
}

async function start() {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const phone = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 820;

  await say('Fetching the plan', 4);
  const progress = (share) => {
    $('#load i').style.width = `${8 + share * 37}%`;
  };
  const [G, HL, D, L, fabrics, V, trades, book] = await Promise.all([
    getJson('data/ground.json', 1.3e6, () => {}),
    getJson('data/hills.json', 1.3e6, () => {}),
    getJson('data/city.json', 9.3e6, progress),
    getJson('data/landmarks.json', 1.6e6, () => {}),
    getJson('plan/fabrics.json', 1e4, () => {}),
    getJson('data/valley.json', 8.7e5, () => {}),
    getJson('plan/trades.json', 2e4, () => {}),
    getJson('plan/game.json', 3e4, () => {}),
  ]);
  const [plan, field] = await Promise.all([decodePlan(D, G.venues), decodeValley(V)]);

  await say('Raising the sky', 50);
  const stage = await makeStage({ forceWebGL: location.hash === '#webgl', phone, view: $('#view') });
  const { scene, cam, renderer, quality } = stage;
  const world = await makeWorld({ G, HL, D, L, fabrics, trades, plan, stage, phone, say, field });
  const { B, folk, height, overlay } = world;

  let intro = 0;
  const interrupt = () => {
    clearTimeout(intro);
    intro = 0;
    flight.stop();
  };
  const el = renderer.domElement;
  const flight = makeFlight({ cam, el, calm, height });
  const card = makeCard({ B, G, scene, cam, cells: world.streets.cells, landmarks: world.landmarks });
  const pointer = makePointer(el, { onDown: interrupt, onTap: card.pick });
  const spots = makeSpots({
    G,
    HL,
    B,
    L,
    height,
    ride: world.ride,
    edge: world.edge,
    airport: world.airport.userData.at,
  });
  const places = makeLabels({ G, HL, L, height });
  const labels = drawLabels($('#labels'), places, cam);
  const minimap = makeMinimap({ G, B, host: $('#minimap') });
  let T = 0;

  const wide = () => {
    const t = Math.tan((34 * Math.PI) / 360);
    return Math.max(22800 / 2 / t, 23500 / 2 / t / (innerWidth / innerHeight));
  };
  const above = () => [vec(-300, wide(), 3101), vec(-300, 0, 3100)];
  const skyline = () =>
    innerWidth < innerHeight
      ? [vec(-1500, 1150, -2300), vec(150, 0, 350)]
      : [vec(-1500, 620, -1500), vec(120, 20, 160)];
  const over = (pose, flat) => ({
    fov: 34,
    flat,
    look: 'camera',
    enter: () => flight.to(...pose(), 3.2),
    update: (dt, now) => flight.update(now, dt),
  });
  const modes = {
    map: over(above, true),
    transit: over(above, true),
    city: over(skyline, false),
    ride: makeRide({ G, world, cam, flight, pointer }),
    tour: makeTour({ cam, flight }),
    play: makePlay({
      G,
      world,
      landmarks: L.landmarks,
      scene,
      cam,
      el,
      calm,
      flight,
      placeName: (x, z) => nearestPlace(places, x, z),
      now: () => T,
      book,
      hour: () => hour,
      night: () => setTime('twilight'),
      openMap: minimap.open,
      leave: () => setMode('city'),
    }),
  };
  let mode = 'map';
  let hour = 'golden';

  function showLines(on) {
    overlay.over.visible = on;
    $('#lines').setAttribute('aria-pressed', on);
  }
  function setMode(next) {
    const from = mode;
    if (next !== from) modes[from].leave?.();
    mode = next;
    document.body.dataset.mode = next;
    press('m', next);
    for (const e of $$('[data-in]')) e.hidden = e.dataset.in !== next;
    card.hide();
    showLines(next === 'transit');
    overlay.over.getObjectByName('veil').visible = next === 'transit';
    pointer.use = modes[next].look ?? 'look';
    pointer.centre();
    flight.ctl.enabled = pointer.use === 'camera';
    flight.ctl.enableRotate = !modes[next].flat;
    cam.fov = modes[next].fov;
    cam.updateProjectionMatrix();
    modes[next].enter(from);
  }
  function visit(key) {
    const s = spots[key];
    if (!s) return;
    setMode('city');
    flight.to(vec(...s.slice(0, 3)), vec(...s.slice(3)), 3.5);
    const district = /^d(\d+)$/.exec(key)?.[1];
    if (district) card.place(G.districts[district][0], ABOUT[district]);
    const landmark = /^h(\d+)$/.exec(key)?.[1];
    if (landmark) card.landmark(L.landmarks[landmark]);
  }
  function setTime(t) {
    hour = t;
    press('t', t);
    stage.setTime(t, calm ? 0 : 2.5);
  }
  function setSeason(s) {
    press('s', s);
    world.setSeason(s);
  }
  stage.onQuality = () => {
    $('#ultra').setAttribute('aria-pressed', quality.ultra);
    world.streets.reset();
  };

  const flip = (button, thing, key) => {
    thing[key] = !thing[key];
    button.setAttribute('aria-pressed', thing[key]);
  };
  const toggles = {
    lines: () => showLines(!overlay.over.visible),
    help: (b) => flip(b, overlay.help, 'visible'),
    names: (b) => flip(b, labels, 'on'),
    ultra: () => stage.setUltra(!quality.ultra, true),
    about: () => $('#info').showModal(),
    done: () => $('#info').close(),
    cx: card.hide,
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    clearTimeout(intro);
    toggles[b.id]?.(b);
    const { m, t, s, r, v } = b.dataset;
    if (m) {
      modes.tour.at = 0;
      setMode(m);
      b.blur();
    }
    if (t) setTime(t);
    if (s) setSeason(s);
    if (v) modes.ride.faster(Number(v));
    if (r) {
      modes.ride.choose(r);
      press('r', r);
      setMode('ride');
    }
  });
  $('#go').addEventListener('change', (e) => {
    clearTimeout(intro);
    visit(e.target.value);
    e.target.value = '';
  });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || /SELECT|INPUT/.test(e.target.tagName)) return;
    const key = e.key.toLowerCase();
    if (mode === 'play' && modes.play.press(key, e.repeat)) e.preventDefault();
    if (mode !== 'ride') return;
    if (key === 'arrowup' || key === 'w') modes.ride.faster(1.5);
    if (key === 'arrowdown' || key === 's') modes.ride.faster(-1.5);
    if (key === 'arrowleft' || key === 'a') pointer.yaw += 0.12;
    if (key === 'arrowright' || key === 'd') pointer.yaw -= 0.12;
  });
  addEventListener('keyup', (e) => modes.play.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => modes.play.keys.clear());
  addEventListener('resize', stage.resize);
  addEventListener('resize', minimap.resize);

  $('#districts').append(...G.districts.map(([name], i) => new Option(name, `d${i}`)));
  L.landmarks.forEach((l, i) => {
    if (l.view) $('#heritage').append(new Option(l.name, `h${i}`));
  });
  drawLegend($('#legend'), G);
  fillStats(G.stats);

  await say('Switching on the lights', 95);
  stage.startTime('golden');
  press('t', 'golden');
  press('s', 'summer');
  press('r', 'canal');
  setMode('map');
  flight.jump(...above());
  if (!phone && stage.webgpu && location.hash !== '#standard') stage.setUltra(true);

  const rider = folk?.person(41.7);
  const paint = new THREE.Color('#c4161c');
  const drawMe = (dt) => (n) => {
    const { ride, play } = modes;
    if (!rider) return n;
    if (mode === 'ride' && ride.cycling) folk.ride(rider, ride.x, 0.42, ride.z, ride.yaw, 0, ride.pedal, paint, n++);
    else if (mode === 'play') return play.draw(n, dt);
    else return n;
    folk.crowd.add(rider, 0);
    return n;
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    T += dt;
    const at = modes[mode];
    at.update(dt, now);
    const low = Boolean(at.low);
    const flat = Boolean(at.flat);
    const reach = low ? 45 : (at.reach ?? flight.reach);
    stage.setNear(low, at.near);
    stage.updateLight(reach, low);
    overlay.width.value = Math.max(4, reach * (flat ? 0.0021 : 0.003));
    world.update({
      T,
      dt,
      low,
      flat,
      aim: mode === 'city' && !flight.flying ? flight.ctl.target : null,
      firstCall: mode === 'ride' ? modes.ride.call : null,
      crowdExtra: drawMe(dt),
    });
    labels.update({ transit: mode === 'transit', shown: !low });
    if (mode === 'play') minimap.update(modes.play.where());
    stage.render(flat);
    stage.easeOff(dt);
  }
  await renderer.compileAsync(scene, cam).catch(() => {});
  renderer.setAnimationLoop(frame);
  setTimeout(() => {
    $('#load').classList.add('off');
    setTimeout(() => $('#load').remove(), 900);
  }, 500);
  if (!calm) intro = setTimeout(() => setMode('city'), 5200);

  window.__o = {
    THREE,
    SPOT: spots,
    scene,
    renderer,
    cam,
    ctl: flight.ctl,
    pl: modes.play.me,
    keys: modes.play.keys,
    hop: modes.play.hop,
    play: modes.play,
    folk,
    placed: world.placed,
    setMode,
    setTime,
    setSeason,
    visit,
    go: flight.to,
    stop() {
      clearTimeout(intro);
      flight.cancel();
    },
    set ride(kind) {
      modes.ride.choose(kind, 900);
      setMode('ride');
    },
    set tour(t) {
      modes.tour.at = t;
    },
    get info() {
      return {
        frames: stage.frames,
        ultra: quality.ultra,
        dpr: quality.ratio,
        q: quality.density,
        shadows: quality.shadows,
        backend: renderer.backend.constructor.name,
        calls: renderer.info.render.drawCalls,
        tris: renderer.info.render.triangles,
        trees: world.trees.userData.total,
      };
    },
  };
}

start().catch((e) => {
  console.error(e);
  $('#load p').textContent =
    `The city could not be drawn here. It needs WebGPU or WebGL 2: try a recent Chrome, Safari or Firefox. (${e.message})`;
});
