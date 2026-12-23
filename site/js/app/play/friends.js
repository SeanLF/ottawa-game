import { html, render } from 'lit-html';
import * as THREE from 'three/webgpu';
import {
  KIND,
  makeBucket,
  makeTrack,
  nameOf,
  packShot,
  packState,
  packWho,
  paintOf,
  pickWho,
  readShot,
  readState,
  readWho,
} from '../../core/room.js';
import { join } from '../net/join.js';

const PER_SECOND = 12;
const LATE = 0.12;
const DRAWN = 40;
const SIGHT = 600;
const TAG_SIGHT = 140;
const SAY = { bell: 'ding ding', wave: 'hello!' };
const seconds = () => performance.now() / 1000;

export function makeFriends({ folk, cam, trams, onShot, onJoin, list, tags }) {
  const who = pickWho(Math.random);
  const friends = new Map();
  const mayEmit = makeBucket(6, 8);
  const sent = { messages: 0, bytes: 0 };
  let line = null;
  let wanted = false;
  let last = '';
  let wait = 0;
  let shown = [];

  function forget(peer) {
    friends.get(peer).tag.remove();
    friends.delete(peer);
  }
  function meet(peer, their) {
    const tag = document.createElement('span');
    tag.style.setProperty('--c', paintOf(their));
    tags.append(tag);
    const f = {
      ...{ peer, who: their, name: nameOf(their), paint: new THREE.Color(paintOf(their)), tag, track: makeTrack() },
      ...{
        rig: folk?.person(their.animal * 3.17 + their.colour * 0.61 + 1),
        last: '',
        crank: 0,
        waves: 0,
        says: '',
        until: 0,
      },
      may: makeBucket(6, 8),
    };
    if (f.rig) folk.dress(f.rig, f.paint);
    friends.set(peer, f);
    return f;
  }
  function drawList() {
    const others = [...friends.values()];
    const row = (f) => html`<p>
      <i style=${`--c:${paintOf(f.who)}`}></i><span>${f.name}</span>
      ${f.peer ? html`<button type="button" @click=${() => onJoin(f.track.at(seconds()).state, f.name)}>Join</button>` : ''}
    </p>`;
    render(others.length ? [{ who, name: `${nameOf(who)} (you)` }, ...others].map(row) : [], list);
  }
  function hear(peers) {
    const here = new Set();
    let changed = false;
    for (const { peer, presence } of peers) {
      const their = readWho(presence?.id);
      const state = readState(presence?.at);
      if (!their || !state) continue;
      here.add(peer);
      const known = friends.get(peer);
      if (!known) changed = true;
      const f = known ?? meet(peer, their);
      const now = JSON.stringify(packState(state));
      if (now === f.last) continue;
      f.last = now;
      f.track.push(state, seconds());
    }
    for (const peer of friends.keys())
      if (!here.has(peer)) {
        forget(peer);
        changed = true;
      }
    if (changed) drawList();
  }
  const from = (fn) => (e) => {
    const f = friends.get(e.peer);
    if (wanted && f?.may(seconds())) fn(f, e.data);
  };
  function connect(port) {
    line = port;
    last = '';
    port.onPeers(hear);
    for (const topic of ['bell', 'wave'])
      port.on(
        topic,
        from((f) => {
          f.says = SAY[topic];
          f.until = seconds() + 2;
          if (topic === 'wave') f.waves = 2;
        }),
      );
    for (const topic of ['kick', 'snowball'])
      port.on(
        topic,
        from((f, data) => {
          const shot = readShot(data);
          if (shot && (shot.kind === 'snowball') === (topic === 'snowball')) onShot(shot, f.name);
        }),
      );
  }

  return {
    who,
    name: nameOf(who),
    paint: new THREE.Color(paintOf(who)),
    sent,
    count: () => friends.size,
    near: () => shown.map(({ f, state }) => ({ name: f.name, ...state })),
    async enter() {
      wanted = true;
      if (line) return;
      const port = await join();
      if (!port) return;
      if (wanted && !line) connect(port);
      else port.leave();
    },
    leave() {
      wanted = false;
      line?.leave();
      line = null;
      shown = [];
      for (const peer of [...friends.keys()]) forget(peer);
      drawList();
    },
    send(dt, me) {
      wait += dt;
      if (!line || wait < 1 / PER_SECOND) return;
      wait %= 1 / PER_SECOND;
      const kind = me.tram ? KIND.tram : me.bike ? (me.cargo ? KIND.cargo : KIND.bike) : KIND.walk;
      const v = me.tram ? 0 : me.vx * Math.sin(me.yaw) + me.vz * Math.cos(me.yaw);
      const at = packState({ ...me, kind, v });
      const now = JSON.stringify(at);
      if (now === last) return;
      const patch = last ? { at } : { id: packWho(who), at };
      last = now;
      sent.messages++;
      sent.bytes += JSON.stringify({ id: packWho(who), at }).length;
      line.presence(patch);
    },
    emit(topic, shot) {
      if (line && mayEmit(seconds())) line.emit(topic, shot ? packShot(shot) : null);
    },
    update(me) {
      const t = seconds() - LATE;
      shown = [...friends.values()]
        .map((f) => ({ f, ...f.track.at(t) }))
        .map((s) => ({ ...s, d: Math.hypot(s.state.x - me.x, s.state.z - me.z) }))
        .filter((s) => s.shown > 0 && s.d < SIGHT)
        .sort((a, b) => a.d - b.d)
        .slice(0, DRAWN);
      for (const s of shown) {
        if (s.state.kind !== KIND.tram) continue;
        s.state = { ...s.state, ...trams.placeNear(s.state.x, s.state.z, 40) };
      }
    },
    draw(n, dt) {
      for (const { f, state, shown: amount } of shown) {
        const { kind, x, y, z, yaw, v, lean } = state;
        if (kind === KIND.bike || kind === KIND.cargo) {
          f.crank += (Math.max(0, v) * dt) / 0.75;
          if (amount > 0.5) {
            folk.ride(f.rig, x, y, z, yaw, lean, f.crank, f.paint, n++);
            if (kind === KIND.cargo) folk.box();
          } else f.rig.update(dt, x, z, yaw, () => y);
        } else {
          f.rig.indoors = kind === KIND.tram;
          if (f.rig.indoors) f.rig.stand(x, y, z, yaw).play(dt, state.how ?? 'idle');
          else f.rig.update(dt, x, z, yaw, () => y);
          if (f.waves > 0) folk.wave(f.rig, f.waves);
        }
        f.waves = Math.max(0, f.waves - dt);
        folk.show(f.rig, amount);
      }
      return n;
    },
    label() {
      const seen = new Map(shown.map((s) => [s.f, s]));
      const p = new THREE.Vector3();
      for (const f of friends.values()) {
        const s = seen.get(f);
        if (s) p.set(s.state.x, s.state.y + 2.15, s.state.z).project(cam);
        const on = s && s.d < TAG_SIGHT && p.z < 1;
        f.tag.style.opacity = on ? s.shown : 0;
        if (!on) continue;
        const text = f.until > seconds() ? `${f.name}: ${f.says}` : f.name;
        if (f.tag.textContent !== text) f.tag.textContent = text;
        const x = ((p.x + 1) / 2) * innerWidth;
        const y = ((1 - p.y) / 2) * innerHeight;
        f.tag.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`;
      }
    },
  };
}
