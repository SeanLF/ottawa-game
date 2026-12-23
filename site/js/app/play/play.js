import { float, positionGeometry, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { inPolygons } from '../../core/geom.js';
import { pickJob } from '../../core/jobs.js';
import { makeDockStands } from '../../render/docks.js';
import { makePropMeshes } from '../../render/props.js';
import { uSnow } from '../../render/uniforms.js';
import { $ } from '../dom.js';
import { ring } from './bell.js';
import { makeBirds } from './birds.js';
import { makeCity } from './city.js';
import { makeDocks } from './docks.js';
import { makeFriends } from './friends.js';
import { loadPhysics } from './physics.js';
import { makePlain } from './plain.js';
import { makeProps } from './props.js';
import { makeRider, settle, steer } from './rider.js';
import { makeTrams } from './trams.js';
import { walk } from './walker.js';

const STEER = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '];
const STEP = 1 / 60;
const MOST_STEPS = 6;
const TRAM_REACH = 7;
const KICK_REACH = 1.7;
const DOCKS_SEEN = 420;
const DRAWN = ['x', 'y', 'z', 'lean', 'crank'];
const SAYS = { fell: 'Ouch. Up again in a second.', water: 'That is the water.' };

function makeBeam(scene) {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 90, 20, 1, true).translate(0, 45, 0),
    new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: 2, fog: false }),
  );
  beam.material.colorNode = vec3(1, 0.62, 0.12).mul(2);
  beam.material.opacityNode = float(1).sub(positionGeometry.y.div(90)).pow(2).mul(0.55);
  beam.visible = false;
  scene.add(beam);
  return beam;
}

export function makePlay({ G, world, scene, cam, flight, pointer, placeName, now }) {
  const { traffic, B, lots, folk } = world;
  const snowy = () => uSnow.value > 0.5;
  const city = makeCity({ G, lots, lines: traffic.lines, snowy });
  const docks = makeDocks({ blocks: B, open: city.open });
  const beam = makeBeam(scene);
  const drawDocks = makeDockStands(scene);
  const drawThings = makePropMeshes(scene);
  const birds = makeBirds({ city });
  const keys = new Set();
  const me = Object.assign(makeRider({ x: 480, y: 0.3, z: 330 }), { job: null, done: 0 });
  const rig = folk?.person(41.7);
  let view = { ...me };
  let was = { ...me };
  let mover = makePlain(city);
  let props = null;
  let kit = null;
  let left = 0;
  let quiet = 0;
  let loose = null;
  let winter = snowy();
  let waving = 0;
  let thrown = 0;
  let look = 0;
  let started = false;

  const tell = (text) => {
    $('#say').textContent = text;
    $('#say').classList.add('on');
    clearTimeout(quiet);
    quiet = setTimeout(() => $('#say').classList.remove('on'), 3200);
  };
  const trams = makeTrams({
    traffic,
    now,
    blocked: city.blocked,
    onRing() {
      ring(1150, 0.16);
      tell('Ding ding. The tram is waiting for you.');
    },
  });
  const friends = makeFriends({
    ...{ folk, cam, trams, list: $('#friends'), tags: $('#tags') },
    onShot(shot, name) {
      props?.launch(shot, me, name);
    },
    onJoin(at, name) {
      settleAt(at.x, at.z, 2.5);
      me.yaw = Math.atan2(at.x - me.x, at.z - me.z);
      pointer.centre();
      tell(`Here is ${name}.`);
    },
  });
  if (rig) folk.dress(rig, friends.paint);

  function rest() {
    Object.assign(me, { vx: 0, vz: 0, spin: 0, lean: 0, down: 0, pace: 0, fall: 0, y: city.ground(me.x, me.z) });
    was = { ...me };
    view = { ...me };
  }
  function settleAt(x, z, from = 0) {
    me.tram = null;
    city.look(x, z);
    for (let r = from; r < 400; r += 0.8) {
      me.x = x + Math.cos(r * 2.4) * r;
      me.z = z + Math.sin(r * 2.4) * r;
      if (city.open(me.x, me.z, 0.7)) break;
    }
    rest();
  }
  function startAtDock(x, z) {
    const dock = docks.docksNear(x, z, 450)[0];
    if (!dock) return settleAt(x, z);
    city.look(dock.x, dock.z);
    me.tram = null;
    me.bike = me.cargo = false;
    me.x = dock.x + Math.sin(dock.yaw) * 1.9 - Math.cos(dock.yaw) * 1.2;
    me.z = dock.z + Math.cos(dock.yaw) * 1.9 + Math.sin(dock.yaw) * 1.2;
    me.yaw = dock.yaw + Math.PI * 0.72;
    rest();
  }
  async function loadKit() {
    if (kit) return;
    tell('Getting the bikes ready');
    kit = loadPhysics().catch(() => null);
    const make = await kit;
    if (!make) return;
    mover = make(city);
    props = makeProps({ mover, city, docksNear: docks.docksNear });
  }

  function newJob() {
    me.job = pickJob({
      from: me,
      done: me.done,
      random: Math.random,
      doors: B.n,
      door: (i) => B.ring(i),
      blocked: (x, z) => inPolygons(G.water, x, z),
      placeName,
      cargo: me.cargo,
    });
    beam.visible = Boolean(me.job);
    if (!me.job) return;
    beam.position.set(me.job.x, 0, me.job.z);
    tell(`${me.job.what}, to ${me.job.to}. Follow the light.`);
  }

  function take(spot) {
    docks.set(spot, false);
    mount(spot.cargo);
  }
  function mount(cargo) {
    Object.assign(me, { bike: true, cargo, spin: 0 });
    if (cargo && !me.job?.cargo) newJob();
    else tell(cargo ? 'A cargo bike. It carries more and turns wide.' : 'Cycling.');
  }
  function giveBack(spot) {
    docks.set(spot, true);
    me.bike = me.cargo = false;
    me.vx = me.vz = me.pace = 0;
    tell('Bicycle returned.');
  }
  function dismount() {
    loose = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, cargo: me.cargo };
    me.x += Math.cos(me.yaw) * 0.7;
    me.z -= Math.sin(me.yaw) * 0.7;
    if (city.blocked(me.x, me.z, 0.3)) Object.assign(me, { x: loose.x, z: loose.z });
    me.bike = me.cargo = false;
    me.vx = me.vz = me.pace = 0;
    was = { ...me };
  }
  function board({ tram }) {
    me.tram = tram;
    me.vx = me.vz = me.pace = me.lean = 0;
    tell('On the tram.');
  }
  function alight() {
    const p = trams.seat(me.tram);
    me.tram = null;
    const side = [-1, 1].find((s) => !city.blocked(p.x + p.dz * 2.2 * s, p.z - p.dx * 2.2 * s, 0.4)) ?? 1;
    me.x = p.x + p.dz * 2.2 * side;
    me.z = p.z - p.dx * 2.2 * side;
    rest();
    tell('Off the tram.');
  }
  function kick(ball) {
    const speed = 9 + Math.max(0, me.vx * Math.sin(me.yaw) + me.vz * Math.cos(me.yaw));
    const { x, y, z } = ball.body.at();
    const shot = {
      kind: ball.kind,
      x,
      y: y + 0.05,
      z,
      vx: Math.sin(me.yaw) * speed,
      vy: 3.4,
      vz: Math.cos(me.yaw) * speed,
    };
    props.launch(shot, me);
    friends.emit('kick', shot);
  }
  function snowball() {
    if (now() - thrown < 0.35) return;
    thrown = now();
    const a = me.yaw + pointer.yaw;
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    const shot = {
      ...{ kind: 'snowball', x: me.x + sin * 0.6, y: me.y + 1.5, z: me.z + cos * 0.6 },
      ...{ vx: sin * 15 + me.vx, vy: 3.6 + pointer.pitch * 8, vz: cos * 15 + me.vz },
    };
    props.launch(shot, me);
    friends.emit('snowball', shot);
  }
  function greet() {
    if (me.bike) ring();
    else waving = 2;
    friends.emit(me.bike ? 'bell' : 'wave');
  }

  function offers() {
    if (me.tram) return [['e', 'get off', alight]];
    if (me.down > 0) return [];
    const out = [];
    const slow = Math.hypot(me.vx, me.vz) < 6;
    const tram = trams.nearest(me.x, me.z, TRAM_REACH);
    const spot = me.bike ? docks.space(me.x, me.z, me.cargo) : docks.offer(me.x, me.z);
    const mine = !me.bike && loose && Math.hypot(loose.x - me.x, loose.z - me.z) < 2;
    if (spot && me.bike && slow) out.push(['e', 'return the bike', () => giveBack(spot)]);
    else if (spot && !me.bike) out.push(['e', spot.cargo ? 'take the cargo bike' : 'take a bike', () => take(spot)]);
    else if (mine)
      out.push([
        'e',
        'take your bike',
        () => {
          mount(loose.cargo);
          loose = null;
        },
      ]);
    else if (tram) out.push(['e', 'get on the tram', () => board(tram)]);
    const ball = !me.bike && props?.ballNear(me, KICK_REACH);
    if (ball) out.push([' ', 'kick the ball', () => kick(ball)]);
    if (!me.bike && props && snowy()) out.push(['f', 'throw a snowball', snowball]);
    if (me.bike && slow && !out.length) out.push(['e', 'get off', dismount]);
    out.push(['b', me.bike ? 'ring' : 'wave', greet]);
    return out;
  }
  const act = (key) => {
    const [, , go] = offers().find(([k]) => !key || k === key) ?? [];
    go?.();
    hint();
  };
  function hint() {
    const can = offers();
    const move = me.tram
      ? 'drag to look'
      : me.bike
        ? 'W A S D ride, Shift faster, Space brake'
        : 'W A S D walk, Shift run';
    const name = (key) => (key === ' ' ? 'Space' : key.toUpperCase());
    const line = [...can.map(([key, what]) => `${name(key)} ${what}`), move, 'N new delivery'].join(' · ');
    if ($('#keys .k').textContent !== line) $('#keys .k').textContent = line;
    const first = can[0]?.[1] ?? 'wait';
    const label = first[0].toUpperCase() + first.slice(1);
    if ($('#hop').textContent !== label) $('#hop').textContent = label;
  }

  const intent = () => {
    const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0);
    const [sx, sy] = pointer.stick ?? [0, 0];
    return {
      go: on('w', 'arrowup') - on('s', 'arrowdown') - sy,
      turn: on('a', 'arrowleft') - on('d', 'arrowright') - sx,
      fast: keys.has('shift') || sy < -0.95,
      brake: keys.has(' '),
    };
  };

  function sit(dt) {
    const p = trams.seat(me.tram);
    me.x = p.x;
    me.z = p.z;
    me.y = 3.9;
    const a = Math.atan2(p.dx, p.dz) - me.yaw;
    me.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 2);
  }
  function step() {
    was = { ...me };
    if (me.tram) return mover.move(me, 'sit', STEP);
    if (!me.bike) {
      walk(me, intent(), city, STEP);
      return mover.move(me, 'walk', STEP);
    }
    const water = steer(me, intent(), city, STEP);
    const before = [me.vx, me.vz];
    mover.move(me, 'ride', STEP);
    const hit = settle(me, before);
    const said = SAYS[water] ?? SAYS[hit];
    if (said) tell(said);
  }
  function simulate(dt) {
    left = Math.min(left + dt, STEP * MOST_STEPS);
    while (left >= STEP) {
      step();
      left -= STEP;
    }
    const t = me.tram ? 1 : left / STEP;
    view = { ...me };
    for (const key of DRAWN) view[key] = was[key] + (me[key] - was[key]) * t;
    const turn = me.yaw - was.yaw;
    view.yaw = was.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
  }
  function changeSeason() {
    if (winter === snowy()) return;
    winter = snowy();
    mover.reground();
    props?.clear();
    birds.clear();
  }
  function splat() {
    const hit = props?.all.find((p) => p.theirs && Math.hypot(p.at.x - me.x, p.at.z - me.z) < 0.8 && p.at.y < me.y + 2);
    if (!hit) return;
    tell(`${hit.theirs} hit you with a snowball.`);
    hit.theirs = null;
  }

  function deliver(dt) {
    const job = me.job;
    $('#hud').hidden = !job;
    if (!job) return;
    const d = Math.hypot(job.x - me.x, job.z - me.z);
    job.left -= dt;
    $('#arrow').style.transform = `rotate(${me.yaw + pointer.yaw - Math.atan2(job.x - me.x, job.z - me.z)}rad)`;
    $('#job').textContent =
      `${job.what} to ${job.to} · ${Math.round(d / 10) * 10} m · ${Math.max(0, Math.ceil(job.left))} s · ${me.done} delivered`;
    if (d >= 9 || me.tram) return;
    me.done += job.worth;
    me.job = null;
    beam.visible = false;
    tell(job.left > 0 ? 'Delivered on time.' : 'Delivered, a little late.');
    setTimeout(() => play.active && newJob(), 1800);
  }

  function follow() {
    const { x, y, z } = view;
    const a = view.yaw + pointer.yaw;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    let back = me.tram ? 15 : me.bike ? 4.9 : 3.7;
    const eye = y + (me.tram ? 4 : me.bike ? 2.35 : 2);
    if (!me.tram) while (back > 1.2 && city.blocked(x - dx * back, z - dz * back, 0.35)) back -= 0.25;
    cam.position.set(x - dx * back, Math.max(y + 0.5, eye - pointer.pitch * back * 0.6), z - dz * back);
    cam.lookAt(x + dx * 9, y + 1.35 + pointer.pitch * 9, z + dz * 9);
  }

  const play = {
    fov: 58,
    low: true,
    look: 'steer',
    active: false,
    me,
    keys,
    hop: () => act(),
    newJob,
    enter(from) {
      flight.cancel();
      play.active = true;
      if (from === 'play') return;
      const over = from === 'city' && cam.position.y < 900;
      if (over) startAtDock(flight.ctl.target.x, flight.ctl.target.z);
      else if (!started) startAtDock(me.x, me.z);
      started = true;
      trams.sync();
      me.tram = null;
      newJob();
      loadKit();
      friends.enter();
      hint();
    },
    leave() {
      play.active = false;
      beam.visible = false;
      keys.clear();
      friends.leave();
      drawDocks([], null, city.ground);
      drawThings([], [], 0);
    },
    press(key, repeat) {
      if (!repeat && 'efb '.includes(key)) act(key);
      if (STEER.includes(key)) keys.add(key);
      else if (!repeat && key === 'n') newJob();
      return STEER.includes(key);
    },
    update(dt) {
      city.look(me.x, me.z);
      changeSeason();
      mover.stream(me.x, me.z);
      trams.update(dt, me);
      if (me.tram) sit(dt);
      mover.trams(trams.cars());
      simulate(dt);
      if (!me.tram && trams.aside(me)) was = { ...me };
      props?.update(dt, me);
      friends.update(me);
      const flying = props?.all.filter((p) => p.body.speed() > 3).map((p) => p.at) ?? [];
      birds.update(dt, me, [me, ...friends.near(), ...flying]);
      splat();
      friends.send(dt, me);
      if (!pointer.held && Math.hypot(me.vx, me.vz) > 1) {
        const k = 1 - Math.min(1, dt * 0.9);
        pointer.yaw *= k;
        pointer.pitch *= k;
      }
      deliver(dt);
      follow();
      cam.updateMatrixWorld();
      friends.label();
      docks.scout(me.x, me.z, DOCKS_SEEN);
      drawDocks(docks.drawn(me.x, me.z, DOCKS_SEEN), loose, city.ground);
      drawThings(props?.all ?? [], birds.all(), left);
      look -= dt;
      if (look > 0) return;
      look = 0.15;
      hint();
    },
    draw(n, dt) {
      if (!me.tram) {
        const { x, y, z, yaw, lean, crank } = view;
        if (me.bike) {
          folk.ride(rig, x, y, z, yaw, lean, crank, friends.paint, n++);
          if (me.cargo) folk.box();
        } else {
          rig.update(dt, x, z, yaw, () => y);
          if (waving > 0) folk.wave(rig, waving);
        }
        waving = Math.max(0, waving - dt);
        folk.crowd.add(rig, 0);
      }
      return friends.draw(n, dt);
    },
    stats: () => ({
      ...mover.stats(),
      solid: mover.solid,
      things: props?.all.length ?? 0,
      awake: props?.awake() ?? 0,
      birds: birds.all().length,
      friends: friends.near(),
      name: friends.name,
      sent: friends.sent,
    }),
    docks,
    trams,
    fleet: traffic.fleet,
    props: () => props,
  };
  return play;
}
