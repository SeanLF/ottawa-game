import * as THREE from 'three/webgpu';
import { lineAt } from '../core/geom.js';

const KINDS = {
  canal: { speed: 7, start: 100, side: 1, back: 4.7, eye: 2.7, bike: true },
  edge: { speed: 7, start: 600, side: 1, back: 4.7, eye: 2.7, bike: true },
  tram: { speed: 10, start: 100, side: 1.8, back: 0, eye: 3.8 },
  ambulance: { speed: 14, start: 100, side: 0, back: 15, eye: 6 },
};

export function makeRide({ G, world, cam, flight, pointer }) {
  const { lines } = world.traffic;
  const longest = lines.reduce((a, l, i) => {
    const near = G.trams[i].a === 'Union Station' || G.trams[i].b === 'Union Station';
    return near && (!a || l.len > a.len) ? l : a;
  }, null);
  const routes = { canal: world.ride, edge: world.edge[0], tram: longest ?? lines[0], ambulance: longest ?? lines[0] };
  const head = new THREE.Vector2(0, 1);
  const here = {};
  const ahead = {};
  const ride = {
    fov: 62,
    low: true,
    look: 'look',
    kind: 'canal',
    along: 0,
    speed: 7,
    pedal: 0,
    x: 0,
    z: 0,
    enter() {
      flight.cancel();
    },
    choose(kind, along = KINDS[kind].start) {
      ride.kind = kind;
      ride.along = along;
      ride.speed = KINDS[kind].speed;
      head.set(0, 0);
    },
    faster(by) {
      ride.speed = Math.max(0, Math.min(25, ride.speed + by));
    },
    get yaw() {
      return Math.atan2(head.x, head.y);
    },
    get cycling() {
      return Boolean(KINDS[ride.kind].bike);
    },
    get call() {
      return ride.kind === 'ambulance' ? { x: ride.x, z: ride.z, yaw: ride.yaw } : null;
    },
    update(dt) {
      const { side, back, eye } = KINDS[ride.kind];
      const line = routes[ride.kind];
      ride.pedal += (ride.speed * dt) / 0.75;
      ride.along = (ride.along + ride.speed * dt) % (line.len - 30);
      lineAt(line, ride.along, here);
      lineAt(line, Math.min(line.len - 1, ride.along + 14), ahead);
      const hx = ahead.x - here.x;
      const hz = ahead.z - here.z;
      const L = Math.hypot(hx, hz) || 1;
      const k = Math.min(1, dt * 2.4);
      head.x += (hx / L - head.x) * k;
      head.y += (hz / L - head.y) * k;
      head.normalize();
      ride.x = here.x - here.dz * side;
      ride.z = here.z + here.dx * side;
      const a = ride.yaw + pointer.yaw;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      cam.position.set(ride.x - dx * back, eye, ride.z - dz * back);
      cam.lookAt(ride.x + dx * 30, eye + 0.6 + pointer.pitch * 30, ride.z + dz * 30);
    },
  };
  return ride;
}
