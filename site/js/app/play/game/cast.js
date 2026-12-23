import * as THREE from 'three/webgpu';

const SEEN = 95;
const NAMED = 26;
const HEARD = 45;
const SPEAKS = 5.5;
const SHOUTS = 2.8;
const LINE = 38;
const at = new THREE.Vector3();

export function makeCast({ folk, cam, host, city }) {
  const all = new Map();
  let clock = 0;

  function drop(id) {
    all.get(id)?.tag.remove();
    all.delete(id);
  }
  function follow() {
    const voices = [...all.values()].filter((c) => c.voice);
    if (!voices.length) return;
    const people = new Map(folk.near().map((p) => [p.id, p]));
    for (const c of voices) {
      const at = people.get(c.voice);
      if (at) Object.assign(c, { x: at.x, z: at.z });
      if (c.until < clock) drop(c.id);
    }
  }
  const cast = {
    all,
    drop,
    get: (id) => all.get(id),
    put(id, { name, look, coat, x, z, yaw = 0, bike = false, pointed = false, act = null }) {
      drop(id);
      const tag = document.createElement('span');
      host.append(tag);
      const c = {
        ...{ id, name, x, z, yaw, bike, pointed, act, tag, crank: 0, v: 0, lean: 0 },
        ...{ says: '', from: 0, until: 0, waves: 0, half: 60, voice: null },
        rig: look === undefined ? null : folk.person(look),
        paint: coat ? new THREE.Color(coat) : null,
      };
      if (c.rig && c.paint) folk.dress(c.rig, c.paint);
      all.set(id, c);
      return c;
    },
    say(id, text) {
      const c = all.get(id);
      if (!c) return false;
      c.says = text;
      c.until = clock + SPEAKS + text.length / 24;
      return true;
    },
    hush(id) {
      const c = all.get(id);
      if (c) c.until = 0;
    },
    shout(person, text, wait) {
      const c = cast.put(`voice ${person.id}`, { name: '', x: person.x, z: person.z });
      Object.assign(c, { voice: person.id, bike: person.bike, says: text, from: clock + wait });
      c.until = c.from + SHOUTS;
    },
    near(x, z, reach, only = () => true) {
      let best = null;
      for (const c of all.values()) {
        const d = Math.hypot(c.x - x, c.z - z);
        if (d < (best?.d ?? reach) && only(c)) best = { c, d };
      }
      return best?.c ?? null;
    },
    clear() {
      for (const id of [...all.keys()]) drop(id);
    },
    draw(n, dt, me) {
      clock += dt;
      follow();
      let next = n;
      for (const c of all.values()) {
        const d = Math.hypot(c.x - me.x, c.z - me.z);
        if (d > SEEN || !c.rig) continue;
        const y = city.ground(c.x, c.z);
        if (c.bike) {
          c.crank += (c.v * dt) / 0.75;
          folk.ride(c.rig, c.x, y, c.z, c.yaw, c.lean, c.crank, c.paint, next++);
          if (c.bike === 'cargo') folk.box();
        } else {
          if (c.act) c.rig.stand(c.x, y, c.z, c.yaw).play(dt, c.act);
          else c.rig.update(dt, c.x, c.z, c.yaw, () => y);
          if (c.waves > 0) folk.wave(c.rig, c.waves);
        }
        c.waves = Math.max(0, c.waves - dt);
        folk.crowd.add(c.rig, d);
      }
      return next;
    },
    label(me) {
      const taken = [];
      for (const c of all.values()) {
        const d = Math.hypot(c.x - me.x, c.z - me.z);
        const talks = c.until > clock && c.from <= clock && d < HEARD;
        at.set(c.x, city.ground(c.x, c.z) + (c.bike ? 2.25 : 2.05), c.z).project(cam);
        const named = c.name && d < (c.pointed ? HEARD * 2 : NAMED);
        const on = at.z < 1 && Math.abs(at.x) < 1 && (talks || named);
        c.tag.style.opacity = on ? 1 : 0;
        if (!on) continue;
        const text = talks ? c.says : c.name;
        if (c.tag.textContent !== text) {
          c.tag.textContent = text;
          c.tag.className = talks ? 'says' : 'name';
          c.half = c.tag.offsetWidth / 2 + 8;
        }
        const x = Math.max(c.half, Math.min(innerWidth - c.half, ((at.x + 1) / 2) * innerWidth));
        let y = Math.max(90, ((1 - at.y) / 2) * innerHeight);
        for (const t of taken) if (Math.abs(t.x - x) < t.half + c.half && Math.abs(t.y - y) < LINE) y = t.y - LINE;
        taken.push({ x, y, half: c.half });
        c.tag.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`;
      }
    },
  };
  return cast;
}
