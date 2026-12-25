import * as THREE from "three";
import { company } from "../bodies";
import { lots, me, patch } from "../core";
import { DECK, pole, ski } from "../rides/planks";
import { aside } from "../water/stride";
import { near, type Piste } from "./lines.ts";
import type { Held } from "./poses.ts";
import { longOf, onward, placeOn, type Run } from "./ride.ts";

interface Skier { run: Run; pace: number; kind: number; size: number; act: [first: number, count: number, fps: number, phase: number]; seed: number }
const REACH = 240, EVERY = 90, MOST = 12, TRACK = 1.08, LEFT = -1.2, PACE = [2.1, 3.2], SIZE = [0.95, 1.04], HIDDEN = 0.6, LESSON = "skiing-1", SPARE = 1.28;
export const wanted = (metres: number): number => Math.min(MOST, Math.round(metres / EVERY));
/** People who ski on the groomed trails near the player while snow lies. */
export const skiers = async (scene: THREE.Scene, trails: readonly Piste[], height: (x: number, y: number) => number | null) => {
  const [folk, gear] = await Promise.all([company(scene), fetch(`/models/folk/${LESSON}-gear.json`).then((r) => { if (!r.ok) throw new Error(`${LESSON}-gear ${r.status}`); return r.json() as Promise<Record<string, [Held, Held][]>>; })]);
  await folk.learn(LESSON);
  const chance = lots(6121), between = ([a, b]: number[]) => a + (b - a) * chance(), can = folk.list.flatMap((k, n) => (k.acts.ski && gear[k.id.replace(/_\d+$/, "")] ? [n] : [])), net = trails.filter((t) => t.classic), out: Skier[] = [];
  const look = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), "skiing", "", "", "", { color_fragment: "ploughed = 1.0;" }), many = (g: THREE.BufferGeometry, name: string) => { const m = new THREE.InstancedMesh(g, look, MOST * 2); Object.assign(m, { name, frustumCulled: false, count: 0, visible: false, receiveShadow: true }); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const boards = many(ski(), "folk skis"), sticks = many(pole(SPARE), "folk poles"), place = new THREE.Matrix4(), root = new THREE.Matrix4(), turn = new THREE.Quaternion(), dive = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), tip = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), hang = new THREE.Vector3(0, -1, 0), side = new THREE.Vector3(1, 0, 0), quarter = new THREE.Quaternion().setFromAxisAngle(up, -Math.PI / 2);
  let looked = [1e9, 1e9], metres = 0, close: number[] = [], full = false;
  const look2 = (): void => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 30) return;
    looked = [me.x, me.y];
    close = net.flatMap((t, k) => (near(t, me.x, me.y, REACH) && t.at.some(([x, y]) => Math.hypot(x - me.x, y - me.y) < REACH) ? [k] : []));
    metres = close.reduce((a, k) => a + net[k].at.filter(([x, y]) => Math.hypot(x - me.x, y - me.y) < REACH).length * 6, 0);
    if (!close.length) full = false;
  };
  const start = (): Run | null => {
    const trail = close[Math.floor(chance() * close.length)], run = { trail, s: chance() * longOf(net[trail]), forth: chance() < 0.6 }, p = placeOn(net, run), far = Math.hypot(p.x - me.x, p.y - me.y), seen = Math.cos(Math.atan2(p.y - me.y, p.x - me.x) - me.look) > 0.4;
    return far < REACH && far > 12 && (!full || !seen || far > REACH * HIDDEN) ? run : null;
  };
  const draw = (p: Skier, now: number): void => {
    const spot = placeOn(net, p.run, p.run.forth ? TRACK : LEFT), dx = spot.x - me.x, dy = spot.y - me.y, nx = Math.sin(spot.face), ny = -Math.cos(spot.face), over = me.lift < 3 ? aside(dx * Math.cos(spot.face) + dy * Math.sin(spot.face), dx * nx + dy * ny) : 0, x = spot.x + nx * over, y = spot.y + ny * over, z = height(x, y);
    if (z === null) return;
    const kind = folk.list[p.kind], rows = gear[kind.id.replace(/_\d+$/, "")], f = now * p.act[2] + p.act[3], low = Math.floor(f), part = f - low, a = rows[low % rows.length], b = rows[(low + 1) % rows.length], c = Math.cos(spot.face), s = Math.sin(spot.face), rise = Math.atan(((height(x + c, y + s) ?? z) - (height(x - c, y - s) ?? z)) / 2);
    folk.put(p.kind, x, y, z + DECK, spot.face, p.size, p.act, p.seed);
    turn.setFromAxisAngle(up, spot.face + Math.PI / 2).multiply(dive.setFromAxisAngle(side, -rise));
    root.compose(at.set(x, z, -y), turn, tip.setScalar(p.size));
    for (const hand of [0, 1]) {
      const v = (q: number) => a[hand][q] * (1 - part) + b[hand][q] * part, n = boards.count;
      boards.setMatrixAt(n, place.compose(at.set(v(0), v(1), v(2)), dive.setFromAxisAngle(side, -v(3)).multiply(quarter), one).premultiply(root));
      at.set(v(4), v(5) + DECK, v(6));
      tip.set(v(7), v(8), v(9)).sub(at);
      const long = tip.length() / SPARE;
      sticks.setMatrixAt(n, place.compose(at, dive.setFromUnitVectors(hang, tip.normalize()), tip.set(1, long, 1)).premultiply(root));
      boards.count = sticks.count = n + 1;
    }
  };
  return (dt: number, now: number, lies: boolean): void => {
    boards.count = sticks.count = 0;
    look2();
    const want = lies && can.length && close.length ? wanted(metres) : 0;
    while (out.length > want) out.pop();
    for (let k = 0; k < (full ? 1 : MOST) && out.length < want; k += 1) { const run = start(); if (!run) continue; const kind = can[Math.floor(chance() * can.length)], pace = between(PACE), [first, count, fps, speed] = folk.list[kind].acts.ski; out.push({ run, pace, kind, size: between(SIZE), act: [first, count, fps * (0.4 + 0.6 * pace / speed), chance() * count], seed: Math.floor(chance() * 4096) }); }
    if (out.length === want && want) full = true;
    for (let k = out.length - 1; k >= 0; k -= 1) {
      const p = out[k];
      p.run = onward(net, p.run, p.pace * dt, chance());
      const { x, y } = placeOn(net, p.run);
      if (Math.hypot(x - me.x, y - me.y) > REACH * 1.15) { out.splice(k, 1); continue; }
      draw(p, now);
    }
    boards.visible = sticks.visible = boards.count > 0;
    boards.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = boards.visible;
  };
};
