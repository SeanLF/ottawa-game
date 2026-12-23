import * as THREE from 'three/webgpu';
import { float, positionGeometry, vec3 } from 'three/tsl';
import { arch, inRings, nearestOnLine } from '../core/geom.js';
import { pickJob } from '../core/jobs.js';
import { lotsNear } from '../core/lots.js';
import { uSnow } from '../render/uniforms.js';
import { $ } from './dom.js';

const DECK = { 1: 3.2, 2: 4.4, 3: 2 };
const STEER = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '];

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
  const { traffic, B, lots } = world;
  const beam = makeBeam(scene);
  const keys = new Set();
  const me = { x: 480, z: 330, y: 0.2, yaw: 0, v: 0, lean: 0, pedal: 0, bike: true, tram: null, job: null, done: 0 };
  const spot = {};
  let walls = [];
  let wallsAt = [0, 0];
  let quiet = 0;

  const tell = (text) => {
    $('#say').textContent = text;
    $('#say').classList.add('on');
    clearTimeout(quiet);
    quiet = setTimeout(() => $('#say').classList.remove('on'), 3200);
  };
  const loadWalls = () => {
    walls = lotsNear(lots, me.x, me.z, 420);
    wallsAt = [me.x, me.z];
  };
  const inWall = (x, z, m) =>
    walls.some((i) => {
      const dx = x - lots.x[i];
      const dz = z - lots.z[i];
      const s = lots.sin[i];
      const c = lots.cos[i];
      return Math.abs(dx * c + dz * s) < lots.l[i] / 2 + m && Math.abs(dz * c - dx * s) < lots.d[i] / 2 + m;
    });
  const deck = (x, z) => {
    for (const [x0, z0, x1, z1, k] of G.bridges) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      const t = ((x - x0) * dx + (z - z0) * dz) / L / L;
      if (t < -0.02 || t > 1.02 || Math.abs((x - x0) * dz - (z - z0) * dx) / L >= DECK[k]) continue;
      return 0.37 + arch(L, k) * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
    }
    return 0;
  };
  const wet = (x, z) =>
    uSnow.value < 0.5 &&
    inRings(G.water, x, z) &&
    !deck(x, z) &&
    !traffic.lines.some((l) => nearestOnLine(l, x, z) < 6);
  const free = (x, z, m) => !inWall(x, z, m) && !wet(x, z);

  function newJob() {
    me.job = pickJob({
      from: me,
      done: me.done,
      random: Math.random,
      doors: B.n,
      door: (i) => B.ring(i),
      blocked: (x, z) => inRings(G.water, x, z),
      placeName,
    });
    beam.visible = Boolean(me.job);
    if (!me.job) return;
    beam.position.set(me.job.x, 0, me.job.z);
    tell(`${me.job.what}, to ${me.job.to}. Follow the light.`);
  }

  function hop() {
    if (me.tram) {
      const p = traffic.tramPos(me.tram, now(), 1.5, {});
      me.x = p.x - p.dz * p.dir * 3.4;
      me.z = p.z + p.dx * p.dir * 3.4;
      me.tram = null;
      return tell('Off the tram.');
    }
    let best = null;
    let near = 11;
    for (const tram of traffic.fleet)
      for (let k = 0; k < traffic.cars; k++) {
        const p = traffic.tramPos(tram, now(), k, {});
        const d = Math.hypot(p.x - me.x, p.z - me.z);
        if (d >= near) continue;
        near = d;
        best = tram;
      }
    if (best) {
      me.tram = best;
      me.v = 0;
      return tell('On the tram. Press E to get off.');
    }
    me.bike = !me.bike;
    me.v = Math.min(me.v, 2);
    tell(me.bike ? 'Cycling.' : 'On foot.');
  }

  const intent = () => {
    const on = (...k) => (k.some((c) => keys.has(c)) ? 1 : 0);
    const [sx, sy] = pointer.stick ?? [0, 0];
    return {
      go: on('w', 'arrowup') - on('s', 'arrowdown') - sy,
      turn: on('a', 'arrowleft') - on('d', 'arrowright') - sx,
      fast: keys.has('shift') || sy < -0.95,
    };
  };

  function sit(dt) {
    const p = traffic.tramPos(me.tram, now(), 1.5, spot);
    me.x = p.x;
    me.z = p.z;
    me.y = 3.9;
    const a = Math.atan2(p.dx * p.dir, p.dz * p.dir) - me.yaw;
    me.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 2);
  }

  function move(dt) {
    const { go, turn, fast } = intent();
    const top = me.bike ? (fast ? 12 : 7.5) : fast ? 5 : 1.9;
    const want = go > 0 ? top * Math.min(1, go) : go < 0 ? -1.4 : 0;
    me.v += (want - me.v) * Math.min(1, dt * (me.bike ? (go ? 1.3 : 0.8) : 6));
    const spin = me.bike
      ? (turn * 1.9 * Math.min(1, 0.25 + Math.abs(me.v) / 3)) / (1 + Math.max(0, me.v - 6) * 0.1)
      : turn * 2.6;
    me.yaw += spin * dt;
    me.lean += ((me.bike ? -spin * me.v * 0.045 : 0) - me.lean) * Math.min(1, dt * 6);
    const nx = me.x + Math.sin(me.yaw) * me.v * dt;
    const nz = me.z + Math.cos(me.yaw) * me.v * dt;
    if (free(nx, nz, 0.45)) {
      me.x = nx;
      me.z = nz;
    } else if (free(nx, me.z, 0.45)) {
      me.x = nx;
      me.v *= 0.96;
    } else if (free(me.x, nz, 0.45)) {
      me.z = nz;
      me.v *= 0.96;
    } else me.v *= -0.15;
    me.y += ((deck(me.x, me.z) || 0.3) - me.y) * Math.min(1, dt * 14);
    me.pedal += (me.v * dt) / 0.75;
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
    me.done++;
    me.job = null;
    beam.visible = false;
    tell(job.left > 0 ? 'Delivered on time.' : 'Delivered, a little late.');
    setTimeout(() => play.active && newJob(), 1800);
  }

  function follow() {
    const a = me.yaw + pointer.yaw;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    let back = me.tram ? 15 : me.bike ? 4.9 : 3.7;
    const eye = me.y + (me.tram ? 4 : me.bike ? 2.35 : 2);
    if (!me.tram) while (back > 1.2 && inWall(me.x - dx * back, me.z - dz * back, 0.35)) back -= 0.25;
    cam.position.set(me.x - dx * back, Math.max(0.8, eye - pointer.pitch * back * 0.6), me.z - dz * back);
    cam.lookAt(me.x + dx * 9, me.y + 1.35 + pointer.pitch * 9, me.z + dz * 9);
  }

  const play = {
    fov: 58,
    low: true,
    look: 'steer',
    active: false,
    me,
    keys,
    hop,
    newJob,
    enter(from) {
      flight.cancel();
      play.active = true;
      if (from === 'play') return;
      if (from === 'city' && cam.position.y < 900) {
        me.x = flight.ctl.target.x;
        me.z = flight.ctl.target.z;
      }
      loadWalls();
      const { x, z } = me;
      for (let r = 0; r < 400; r += 3) {
        me.x = x + Math.cos(r * 2.4) * r;
        me.z = z + Math.sin(r * 2.4) * r;
        if (free(me.x, me.z, 2)) break;
      }
      me.v = 0;
      me.tram = null;
      newJob();
    },
    leave() {
      play.active = false;
      beam.visible = false;
      keys.clear();
    },
    press(key, repeat) {
      if (STEER.includes(key)) keys.add(key);
      else if (repeat) return false;
      else if (key === 'e') hop();
      else if (key === 'n') newJob();
      return STEER.includes(key);
    },
    update(dt) {
      if (Math.hypot(me.x - wallsAt[0], me.z - wallsAt[1]) > 200) loadWalls();
      if (me.tram) sit(dt);
      else move(dt);
      if (!pointer.held && Math.abs(me.v) > 1) {
        const k = 1 - Math.min(1, dt * 0.9);
        pointer.yaw *= k;
        pointer.pitch *= k;
      }
      deliver(dt);
      follow();
    },
  };
  return play;
}
