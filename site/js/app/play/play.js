import { float, positionGeometry, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { lockStones } from '../../core/footing.js';
import { lotsNear } from '../../core/lots.js';
import { within } from '../../core/spring.js';
import { makeDockStands } from '../../render/docks.js';
import { makePropMeshes } from '../../render/props.js';
import { uSnow } from '../../render/uniforms.js';
import { $ } from '../dom.js';
import { makeAround } from './around.js';
import { makeBirds } from './birds.js';
import { followWith } from './camera.js';
import { makeChatter } from './chatter.js';
import { makeCity } from './city.js';
import { makeDocks } from './docks.js';
import { makeFriends } from './friends.js';
import { makeStory } from './game/story.js';
import { makeHud } from './hud.js';
import { makeInput } from './input.js';
import { loadPhysics } from './physics.js';
import { makePlain } from './plain.js';
import { makeProps } from './props.js';
import { hop, makeRider, settle, steer } from './rider.js';
import { makeSound } from './sound.js';
import { makeTrams } from './trams.js';
import { makeLeap, makeTumble } from './tumble.js';
import { fellHard, jump, land, walk } from './walker.js';

const STEER = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'c', ' '];
const SOLID = 70;
const STEP = 1 / 60;
const MOST_STEPS = 6;
const TRAM_REACH = 8;
const OWN_FACE = 0.5;
const STOP_REACH = 90;
const STOPS_SEEN = 250;
const KICK_REACH = 1.7;
const DOCKS_SEEN = 420;
const DRAWN = ['x', 'y', 'z', 'lean', 'crank', 'wheel'];
const LANDS = 1.6;
const RAISED = 0.62;
const HARD = 8;
const BREAKS = 9;
const DIVES = 0.045;
const FAINT = 0.22;
const WRECK = { shape: 'box', size: [0.32, 0.96, 1.7], mass: 17, bounce: 0.1, rub: 0.55, drag: 0.5 };
const WRECK_MIDDLE = 0.49;
const WRECK_MOVES = 5;
const SAYS = { water: 'That is the water.' };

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

const { round, max, hypot, sin, cos, atan2 } = Math;
const percent = (share) => `${round(share * 100)}%`;

export function makePlay({
  G,
  world,
  landmarks,
  scene,
  cam,
  el,
  calm,
  flight,
  placeName,
  now,
  openMap,
  leave,
  ...tale
}) {
  const { traffic, B, lots, folk } = world;
  const snowy = () => uSnow.value > 0.5;
  const city = makeCity({ G, lots, lines: traffic.lines, rim: world.rim, snowy });
  const docks = makeDocks({ blocks: B, open: city.open, now });
  const beam = makeBeam(scene);
  const drawDocks = makeDockStands(scene);
  const drawThings = makePropMeshes(scene);
  const birds = makeBirds({ city });
  const keys = new Set();
  const sound = makeSound(cam);
  const me = makeRider({ x: 480, y: 0.3, z: 330 });
  const rig = folk.person(41.7);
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
  let leaving = false;
  let still = false;
  let foot = 0;
  let screech = 0;

  const hubName = (x, z) => G.hubs.reduce((a, h) => (hypot(h[1] - x, h[2] - z) < hypot(a[1] - x, a[2] - z) ? h : a))[0];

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
    nameAt: hubName,
    onRing(at) {
      sound.play('gong', at);
      tell('Ding ding. The tram is waiting for you.');
    },
    onStop(id, door) {
      folk.tramAt(id);
      folk.alight(door, Math.floor(Math.random() * 5));
    },
  });
  folk.addSpots('stop', trams.stops(), 0.3);
  const friends = makeFriends({
    ...{ folk, cam, trams, list: $('#friends'), tags: $('#tags') },
    onShot(shot, name) {
      props?.launch(shot, me, name);
    },
    onJoin(at, name) {
      settleAt(at.x, at.z, 2.5);
      me.yaw = atan2(at.x - me.x, at.z - me.z);
      tell(`Here is ${name}.`);
    },
  });
  folk.dress(rig, friends.paint);
  const own = new THREE.Color();
  const coat = () => (me.paint ? own.set(me.paint) : friends.paint);
  const story = makeStory({
    ...{ ...tale, G, world, scene, cam, city, me, placeName, tell },
    sound,
    move(x, z) {
      if (me.bike) dismount();
      settleAt(x, z);
    },
    mount,
    turn(yaw) {
      me.yaw = yaw;
      was = { ...me };
      view = { ...me };
      camera.cut(me, how());
    },
    strip() {
      if (me.paint) dismount();
      if (loose?.paint) loose = null;
    },
  });
  const around = makeAround({
    ...{ lots, lotsNear, landmarks, trees: world.trees, placed: world.placed },
    stones: lockStones(world.rim),
    ...{ docksNear: docks.docksNear, stopsNear: trams.stopsNear, cars: () => (me.tram ? [] : trams.cars()) },
    ground: city.ground,
  });
  const chatter = makeChatter({ host: $('#tags'), cam, sound });
  const blocked = (x, z, r) => around.space.occupied(x, z, r) || trams.inside(x, z, r);
  const camera = followWith({ cam, calm, clear: around.clear, roof: around.roof, ground: city.ground });
  const tumble = makeTumble({ folk, space: around.space, ground: city.ground });
  const leaping = makeLeap(folk);
  const input = makeInput(el, { inPlay: () => play.active && !hud.busy, onUnlock: () => hud.open() });
  const hud = makeHud({
    ...{ host: $('#play'), cam, openMap, leave, sound },
    act: (key) => play.press(key),
  });

  function rest() {
    tumble.stop();
    Object.assign(me, { vx: 0, vz: 0, spin: 0, lean: 0, down: 0, pace: 0, fall: 0, air: 0, skid: 0, wheel: 0 });
    me.y = city.ground(me.x, me.z);
    was = { ...me };
    view = { ...me };
  }
  function settleAt(x, z, from = 0) {
    me.tram = me.cabin = null;
    city.look(x, z);
    for (let r = from; r < 400; r += 0.8) {
      me.x = x + cos(r * 2.4) * r;
      me.z = z + sin(r * 2.4) * r;
      if (city.open(me.x, me.z, 0.7)) break;
    }
    rest();
  }
  function startAtDock(x, z) {
    const dock = docks.docksNear(x, z, 450)[0];
    if (!dock) return settleAt(x, z);
    city.look(dock.x, dock.z);
    me.tram = me.cabin = null;
    me.bike = me.cargo = false;
    me.x = dock.x + sin(dock.yaw) * 1.9 - cos(dock.yaw) * 1.2;
    me.z = dock.z + cos(dock.yaw) * 1.9 + sin(dock.yaw) * 1.2;
    me.yaw = dock.yaw + Math.PI * 0.72;
    rest();
  }
  async function loadKit() {
    if (kit) return;
    tell('Getting the bikes ready');
    kit = loadPhysics().catch(() => null);
    const make = await kit;
    if (!make) return;
    mover = make({ ground: city.ground, solids: around.solids });
    props = makeProps({ mover, city, docksNear: docks.docksNear });
  }

  function mount({ cargo, electric, charge, paint = null }) {
    Object.assign(me, { bike: true, cargo, electric, charge, paint, spin: 0 });
    if (paint) return;
    if (cargo) tell('A cargo bike. It carries more and turns wide.');
    else
      tell(
        electric
          ? 'An electric bicycle. Quick on wide streets, slow in lanes.'
          : 'A plain bicycle. Light, and it turns quickly.',
      );
  }
  function take(spot) {
    if (spot.bike.electric && !spot.bike.cargo && !story.fare('electric', true)) return;
    docks.take(spot);
    mount(spot.bike);
  }
  function giveBack(spot) {
    docks.give(spot, me);
    me.bike = me.cargo = false;
    me.vx = me.vz = me.pace = 0;
    if (me.paint) tell('You gave the city a bike that was not yours. The city says thank you.');
    else tell(me.electric ? 'Bicycle returned. It charges here.' : 'Bicycle returned.');
    me.paint = null;
  }
  function rideOff() {
    const bike = loose;
    loose = null;
    bike.body?.remove();
    mount(bike);
  }
  function tip(vx, vz, up, flip) {
    me.down = 2;
    me.bike = me.cargo = false;
    me.paint = null;
    me.vx = me.vz = me.pace = me.lean = me.skid = me.fall = me.air = me.wheel = 0;
    camera.jolt(1);
    sound.play('thud', me);
    tumble.start(rig, { vx, vz }, up, flip);
  }
  function crash([vx, vz]) {
    const { x, y, z, yaw, cargo, electric, charge, paint } = me;
    loose?.body?.remove();
    const spin = { x: vz * 0.35, y: 1.6, z: -vx * 0.35 };
    const thrown = { x: me.vx * 0.6 + vx * 0.12, y: 1.8, z: me.vz * 0.6 + vz * 0.12 };
    const body = mover.add?.(WRECK, { x, y: y + WRECK_MIDDLE, z }, thrown, yaw, spin);
    loose = { x, y, z, yaw, cargo, electric, charge, paint, body, left: WRECK_MOVES };
    tip(me.vx * 0.5 + vx * 0.4, me.vz * 0.5 + vz * 0.4);
    sound.play('clatter', me);
    folk.fright(me.x, me.z);
    tell('Ouch.');
  }
  function settleWreck(dt) {
    if (!loose?.body) return;
    const { body } = loose;
    const { x, y, z } = body.at();
    Object.assign(loose, { x, y, z, turn: { ...body.turn() } });
    loose.left -= dt;
    if (loose.left > 0 && body.awake()) return;
    body.remove();
    loose.body = null;
  }
  function dismount() {
    const { x, y, z, yaw, cargo, electric, charge, paint } = me;
    loose = { x, y, z, yaw, cargo, electric, charge, paint };
    me.x += cos(me.yaw) * 0.7;
    me.z -= sin(me.yaw) * 0.7;
    if (city.blocked(me.x, me.z, 0.3)) Object.assign(me, { x: loose.x, z: loose.z });
    me.bike = me.cargo = false;
    me.paint = null;
    me.vx = me.vz = me.pace = 0;
    was = { ...me };
  }
  function board({ tram, to }, pays = true) {
    if (!story.fare('tram', pays)) return;
    me.tram = tram;
    me.place = trams.board(tram, me);
    me.vx = me.vz = me.pace = me.lean = 0;
    tell(`On the tram to ${to}.`);
  }
  function alight() {
    const { x, z, yaw } = trams.exit(me.tram, me);
    const { name } = trams.trip(me.tram);
    leaving = false;
    story.alight();
    settleAt(x, z);
    me.yaw = was.yaw = view.yaw = yaw;
    tell(`Off the tram at ${name}.`);
  }
  const askStop = () => {
    leaving = !leaving;
    tell(leaving ? `You get off at ${trams.trip(me.tram).name}.` : 'You stay on.');
  };
  function kick(ball) {
    const speed = 9 + max(0, me.vx * sin(me.yaw) + me.vz * cos(me.yaw));
    const { x, y, z } = ball.body.at();
    const shot = {
      kind: ball.kind,
      x,
      y: y + 0.05,
      z,
      vx: sin(me.yaw) * speed,
      vy: 3.4,
      vz: cos(me.yaw) * speed,
    };
    props.launch(shot, me);
    friends.emit('kick', shot);
  }
  function snowball() {
    if (now() - thrown < 0.35) return;
    thrown = now();
    const [dx, dz] = [sin(camera.yaw), cos(camera.yaw)];
    const shot = {
      ...{ kind: 'snowball', x: me.x + dx * 0.6, y: me.y + 1.5, z: me.z + dz * 0.6 },
      ...{ vx: dx * 15 + me.vx, vy: 4.4 - camera.pitch * 8, vz: dz * 15 + me.vz },
    };
    props.launch(shot, me);
    friends.emit('snowball', shot);
  }
  function greet() {
    if (me.bike) {
      sound.play('bell', me);
      folk.ring(me);
    } else waving = 2;
    friends.emit(me.bike ? 'bell' : 'wave');
  }

  const kindOf = ({ cargo, electric, charge }) =>
    cargo
      ? `a cargo bike, ${percent(charge)} charged`
      : electric
        ? `an electric bike, ${percent(charge)} charged`
        : 'a plain bike';
  function news() {
    if (me.tram) {
      const { name, metres, stopped, to } = trams.trip(me.tram);
      return stopped ? `${name}, tram to ${to}` : `Next stop ${name}, ${round(metres / 10) * 10} m`;
    }
    const battery = me.bike && me.electric ? `Battery ${percent(me.charge)}${me.lane ? ', no help in lanes' : ''}` : '';
    const stop = trams.coming(me.x, me.z, STOP_REACH);
    if (!stop || trams.boardable(me.x, me.z, TRAM_REACH)) return battery;
    const when = stop.seconds ? `in ${Math.ceil(stop.seconds)} s` : 'is here now';
    const where = `stop ${round(stop.metres)} m away`;
    return [battery, `Tram to ${stop.to} ${when}, ${where}`].filter(Boolean).join(' · ');
  }
  function offers() {
    const first = story.offers();
    if (me.tram) {
      const { name, open } = trams.trip(me.tram);
      const door = trams.door(me.tram, me);
      const other = trams.other(me.tram, me);
      const off = open || !leaving;
      const out = [
        [
          ...['e', off ? `get off at ${name}` : 'stay on', open ? alight : askStop],
          { kind: 'off', short: off ? 'Get off' : 'Stay on', at: [door.x, door.y + 1.75, door.z] },
        ],
      ];
      if (!other) return [...out, ...first];
      const sit = other.place.how === 'sit';
      const go = () => {
        me.place = trams.move(me.tram, me, other.place);
      };
      const at = [other.x, other.y + (sit ? 0.4 : 1.4), other.z];
      out.push(['f', sit ? 'sit down' : 'stand up', go, { kind: 'seat', short: sit ? 'Sit' : 'Stand', at }]);
      return [...out, ...first];
    }
    if (me.down > 0) return [];
    if (first.length) return [...first, ['b', me.bike ? 'ring' : 'wave', greet]];
    const out = [];
    const slow = hypot(me.vx, me.vz) < 6;
    const tram = trams.boardable(me.x, me.z, TRAM_REACH);
    const spot = me.bike ? docks.space(me.x, me.z, me.cargo) : docks.offer(me.x, me.z);
    const mine = !me.bike && loose && hypot(loose.x - me.x, loose.z - me.z) < 2.6;
    const over = ({ x, z }, up) => [x, city.ground(x, z) + up, z];
    if (spot && me.bike && slow)
      out.push([
        ...['e', 'return the bike', () => giveBack(spot)],
        { kind: 'return', short: 'Return', at: over(docks.slotAt(spot), 1.7) },
      ]);
    else if (spot && !me.bike) {
      const price = spot.bike.electric && !spot.bike.cargo ? `, ${story.cost('electric')} $` : '';
      out.push([
        ...['e', `take ${kindOf(spot.bike)}${price}`, () => take(spot)],
        { kind: 'take', short: 'Take bike', at: over(docks.slotAt(spot), 1.7) },
      ]);
    } else if (mine)
      out.push(['e', 'take your bike', rideOff, { kind: 'take', short: 'Take bike', at: over(loose, 1.7) }]);
    else if (tram) {
      const looking = story.seen() ? `${story.seen()} looking` : 'nobody looking';
      out.push([
        ...['e', `board the tram to ${tram.to}, ${story.cost('tram')} $`, () => board(tram)],
        { kind: 'board', short: 'Board', at: over(trams.door(tram.tram, me), 2.7) },
      ]);
      out.push([
        ...['r', `slip on without paying, ${looking}`, () => board(tram, false)],
        { kind: 'slip', short: 'Slip on', at: over(trams.door(tram.tram, me), 2.1) },
      ]);
    }
    const ball = !me.bike && props?.ballNear(me, KICK_REACH);
    if (ball)
      out.push([' ', 'kick the ball', () => kick(ball), { kind: 'kick', short: 'Kick', at: over(ball.at, 0.8) }]);
    if (!me.bike && props && snowy()) out.push(['f', 'throw a snowball', snowball, { kind: 'throw', short: 'Throw' }]);
    if (!me.bike && !out.some(([key]) => key === 'e')) out.unshift(...story.more());
    if (me.bike && slow && !out.length) out.push(['e', 'get off', dismount, { kind: 'off', short: 'Get off' }]);
    out.push(['b', me.bike ? 'ring' : 'wave', greet]);
    if (!ball) out.push([' ', me.bike ? 'hop' : 'jump', leap]);
    return out;
  }
  const leap = () => mover.solid && (me.bike ? hop(me) : jump(me));
  const act = (key) => {
    const [, , go, more] = offers().find(([k]) => !key || k === key) ?? [];
    go?.();
    hud.did(more?.kind);
    hint();
  };
  const how = () => (me.tram ? 'tram' : me.bike ? 'bike' : 'foot');
  const hint = () => hud.show({ can: offers(), line: news(), how: how(), touch: input.touch });

  const pushed = () => {
    const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0);
    const [sx, sy] = input.stick ?? [0, 0];
    if (story.held) return { go: 0, turn: 0, fast: false, brake: true };
    return {
      go: on('w', 'arrowup') - on('s', 'arrowdown') - sy,
      turn: on('a', 'arrowleft') - on('d', 'arrowright') - sx,
      fast: (keys.has('shift') || Boolean(input.pushed)) && story.canRun(),
      lift: keys.has('c'),
    };
  };
  const stroll = ({ go, turn, fast }) => ({
    ...{ ahead: go, side: turn, facing: camera.yaw },
    how: fast ? 'sprint' : keys.has('c') ? 'walk' : 'jog',
  });

  const floor = () => (snowy() ? 'snow' : 'stone');
  function hear(dt) {
    screech -= dt;
    if (me.skid > 0.25 && screech <= 0) {
      screech = 0.2;
      sound.play('skid', me, { loud: me.skid });
    }
    const next = Math.floor(rig.phase * 2);
    const speed = hypot(me.vx, me.vz);
    if (next !== foot && speed > 0.4 && !me.bike && !me.tram && !me.air && !tumble.on)
      sound.play('step', me, { on: floor(), loud: 0.4 + speed * 0.09 });
    foot = next;
  }
  function sit(dt) {
    Object.assign(me, trams.seat(me.tram, me.place, dt));
  }
  function step() {
    was = { ...me };
    if (me.tram) return mover.move(me, 'sit', STEP);
    if (tumble.on) return mover.move(me, 'sit', STEP);
    if (!me.bike) {
      walk(me, stroll(pushed()), city, STEP);
      const speed = hypot(me.vx, me.vz);
      const way = [me.vx, me.vz];
      mover.move(me, 'walk', STEP);
      const force = land(me, STEP);
      if (fellHard(force)) return tip(...way, 0.5, 2);
      if (force > LANDS) {
        camera.dip(force);
        sound.play('step', me, { on: floor(), loud: force / 2 });
      }
      const lost = speed - hypot(me.vx, me.vz);
      if (lost > 3.5) camera.jolt(lost / 11);
      return;
    }
    const water = steer(me, pushed(), city, STEP);
    const before = [me.vx, me.vz];
    mover.move(me, 'ride', STEP);
    const hit = settle(me, before);
    const lost = hypot(before[0] - me.vx, before[1] - me.vz);
    if (hit) {
      camera.jolt(lost / HARD);
      story.bump(lost);
    }
    const { fell } = me;
    me.fell = 0;
    if (fell) {
      camera.dip(fell);
      sound.play('thud', me, { loud: 0.15 + fell * 0.07 });
    }
    if ((hit === 'fell' || fell > BREAKS) && mover.solid) crash(before);
    if (SAYS[water]) tell(SAYS[water]);
  }
  const seen = () =>
    me.tram
      ? Number(camera.reach >= OWN_FACE)
      : within(FAINT, 1, (hypot(cam.position.x - view.x, cam.position.z - view.z) - 0.5) / 0.7);
  function lieDown(dt) {
    me.down = max(0.01, me.down - dt);
    if (tumble.update(dt, me, rig)) me.down = 0;
    was = { ...me };
    view = { ...me };
  }
  function simulate(dt) {
    left = Math.min(left + dt, STEP * MOST_STEPS);
    while (left >= STEP) {
      step();
      left -= STEP;
    }
    const t = me.tram ? 1 : left / STEP;
    if (tumble.on) return lieDown(dt);
    view = { ...me };
    for (const key of DRAWN) view[key] = was[key] + (me[key] - was[key]) * t;
    const turn = me.yaw - was.yaw;
    view.yaw = was.yaw + atan2(sin(turn), cos(turn)) * t;
  }
  function changeSeason() {
    if (winter === snowy()) return;
    winter = snowy();
    mover.reground();
    props?.clear();
    birds.clear();
  }
  function splat() {
    const hit = props?.all.find((p) => p.theirs && hypot(p.at.x - me.x, p.at.z - me.z) < 0.8 && p.at.y < me.y + 2);
    if (!hit) return;
    tell(`${hit.theirs} hit you with a snowball.`);
    hit.theirs = null;
  }

  function effort() {
    const { fast, go, turn } = pushed();
    if (!fast || me.tram || !(me.bike ? go > 0 : go || turn)) return 0;
    return me.bike && me.electric && me.charge > 0 ? 0.35 : 1;
  }
  function point() {
    const hunt = story.hunted();
    const to = hunt ? null : story.target();
    beam.visible = Boolean(to) && !me.tram;
    $('#hud').hidden = !to && !hunt;
    $('#arrow').style.display = to ? '' : 'none';
    if (hunt) write(hunt);
    if (!to) return;
    const d = hypot(to.x - me.x, to.z - me.z);
    const wide = Math.min(1, max(0.06, (d - 6) / 60));
    beam.position.set(to.x, 0, to.z);
    beam.scale.set(wide, 1, wide);
    $('#arrow').style.transform = `rotate(${camera.yaw - atan2(to.x - me.x, to.z - me.z)}rad)`;
    const left = typeof to.left === 'number' ? (to.left > 0 ? `${Math.ceil(to.left)} s` : 'late') : '';
    const line = [to.text, `${round(d / 10) * 10} m`, left, to.rank && `place ${to.rank}`].filter(Boolean).join(' · ');
    write(line);
  }
  function write(line) {
    if ($('#job').textContent !== line) $('#job').textContent = line;
  }

  function learn(dt) {
    const speed = hypot(me.vx, me.vz);
    if (speed > 0.5) hud.practise(me.bike ? 'pedal' : 'walk', dt);
    if (speed > 0.5 && keys.has('shift')) hud.practise(me.bike ? 'push' : 'run', dt);
    if (me.bike && (keys.has('s') || keys.has('arrowdown'))) hud.practise('brake', dt);
    if (me.air) hud.practise('jump', dt);
    if (me.wheel > 0.5) hud.practise('lift', dt);
    if (input.looked > 40) {
      input.looked = 0;
      hud.practise('look', 0.1);
    }
  }

  const play = {
    fov: 52,
    low: true,
    get near() {
      return me.tram ? 0.1 : 0.25;
    },
    look: 'steer',
    active: false,
    me,
    keys,
    hop: () => act(),
    camera,
    around,
    story,
    where: () => ({
      ...{ x: me.x, z: me.z, yaw: camera.yaw },
      ...{ target: story.target(), friends: friends.near(), marks: story.marks(), close: story.close() },
    }),
    enter(from) {
      flight.cancel();
      play.active = true;
      if (from === 'play') return;
      const over = from === 'city' && cam.position.y < 900;
      if (over) startAtDock(flight.ctl.target.x, flight.ctl.target.z);
      else if (!started) startAtDock(me.x, me.z);
      started = true;
      me.tram = me.cabin = null;
      leaving = false;
      story.enter();
      loadKit();
      friends.enter();
      hint();
    },
    leave() {
      play.active = false;
      story.leave();
      beam.visible = false;
      keys.clear();
      input.free();
      hud.close();
      friends.leave();
      drawDocks([], [], null, city.ground);
      drawThings([], [], 0);
      folk.meet(null);
      chatter.hush();
    },
    press(key, repeat) {
      if (hud.busy) return false;
      if (key === 'escape' || key === 'm') {
        keys.clear();
        input.free();
        hud.open();
        return true;
      }
      if (!repeat && story.press(key)) return true;
      if (!repeat && 'efbr '.includes(key)) act(key);
      if (STEER.includes(key)) keys.add(key);
      return STEER.includes(key);
    },
    update(dt) {
      if (city.look(me.x, me.z, me.y)) mover.reground();
      around.look(me.x, me.z, SOLID);
      changeSeason();
      mover.stream(me.x, me.z, around.version);
      trams.update(dt, me);
      if (me.tram) sit(dt);
      mover.trams(trams.cars());
      simulate(dt);
      if (!me.tram && !tumble.on && trams.aside(me)) was = { ...me };
      settleWreck(dt);
      props?.update(dt, me);
      friends.update(me);
      const flying = props?.all.filter((p) => p.body.speed() > 3).map((p) => p.at) ?? [];
      birds.update(dt, me, [me, ...friends.near(), ...flying]);
      splat();
      hear(dt);
      folk.meet({
        ...{ blocked, ground: city.ground, threats: trams.fronts(), door: trams.doorAt },
        me: me.tram ? null : { ...view, vx: me.vx, vz: me.vz, r: me.bike ? 0.5 : 0.3 },
      });
      chatter.hear(folk.heard());
      friends.send(dt, me);
      story.update(dt, effort());
      point();
      learn(dt);
      camera.update(dt, view, how(), input.look());
      cam.updateMatrixWorld();
      friends.label();
      story.label();
      chatter.frame(dt);
      hud.frame({ body: view, input });
      docks.scout(me.x, me.z, DOCKS_SEEN);
      drawDocks(docks.drawn(me.x, me.z, DOCKS_SEEN), trams.stopsNear(me.x, me.z, STOPS_SEEN), loose, city.ground);
      drawThings(props?.all ?? [], birds.all(), left);
      look -= dt;
      if (look > 0) return;
      look = 0.15;
      me.lane = me.bike && city.lane(me.x, me.z, me.yaw);
      const { stopped, open } = me.tram ? trams.trip(me.tram) : {};
      if (stopped && !still) story.stopped();
      still = stopped;
      if (open && leaving) alight();
      hint();
    },
    draw(n, dt) {
      const { x, y, z, yaw, lean, crank } = view;
      rig.indoors = Boolean(me.tram);
      if (me.tram) {
        rig.stand(x, y, z, yaw).play(dt, me.place.how);
        if (waving > 0) folk.wave(rig, waving);
      } else if (tumble.on) waving = 0;
      else if (me.bike) {
        folk.ride(
          rig,
          x,
          y,
          z,
          yaw,
          lean,
          crank,
          coat(),
          n++,
          view.wheel * RAISED + (me.air ? within(-0.4, 0.2, me.rise * DIVES) : 0),
        );
        if (me.cargo) folk.box();
      } else {
        rig.update(dt, x, z, yaw, () => y);
        rig.lean = lean;
        if (!leaping(rig, me, dt) && waving > 0) folk.wave(rig, waving);
      }
      waving = max(0, waving - dt);
      folk.show(rig, seen());
      return friends.draw(story.draw(n, dt, view), dt);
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
    city,
    docks,
    trams,
    sound,
    props: () => props,
    loose: () => loose,
  };
  return play;
}
