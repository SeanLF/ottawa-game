import * as THREE from "three";
import { uni } from "../core";
import { type Act, dark, dress, type Figure, figure } from "./figure";
import { gait, type Name, pace } from "./gait.ts";
import type { Player } from "./player";
import { rows } from "./move.ts";

interface About { id: string; bones: number; frames: number; acts: Record<string, Act> }
const RIDER = "ride1", NEAR = 1.0, HOVER = rows.board.hover, LONG = 1.18, WIDE = 0.34, THICK = 0.05;
const deck = (floor: THREE.IUniform<number>): THREE.Group => {
  const line = new THREE.Shape(), a = LONG / 2 - WIDE / 2, r = WIDE / 2, whole = new THREE.Group();
  line.moveTo(-a, -r);
  line.lineTo(a, -r);
  line.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false);
  line.lineTo(-a, r);
  line.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const plank = new THREE.ExtrudeGeometry(line, { depth: THICK, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12, steps: 1 }).rotateX(-Math.PI / 2), at = plank.getAttribute("position"), more = { uFloor: floor };
  for (let k = 0; k < at.count; k += 1) { const over = Math.max(0, Math.abs(at.getX(k)) - 0.36); at.setY(k, at.getY(k) + over * over * 1.5); }
  plank.computeVertexNormals();
  const wood = new THREE.Mesh(plank, dress(new THREE.MeshStandardMaterial({ color: 0xa8733f, roughness: 0.6 }), false, more, false)), grip = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.006, 0.24).translate(0, THICK + 0.014, 0), dress(new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.95 }), false, more, false)), glow = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.012, 0.1).translate(0, -0.016, 0), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })), shade = new THREE.Mesh(plank, dress(dark(), true, more, false));
  wood.receiveShadow = grip.receiveShadow = shade.receiveShadow = true;
  whole.add(wood, grip, glow, shade);
  return whole;
};
export const self = async (scene: THREE.Scene, player: Player) => {
  const get = <T>(path: string): Promise<T> => fetch(path).then((r) => { if (!r.ok) throw new Error(`${path} ${r.status}`); return r.json(); });
  const about = await get<About>("/models/folk/me.json"), rider = (await get<About[]>("/models/folk/riders.json")).find((r) => r.id === RIDER), floor = { value: 0 };
  const [me, bike] = await Promise.all([figure(about.id, about.bones, about.frames, floor), rider ? figure(rider.id, rider.bones, rider.frames, floor) : null]), board = deck(floor), all = new THREE.Group(), g = gait(), acts = about.acts as Record<Name, Act>;
  const turn = new THREE.Quaternion(), tip = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), along = new THREE.Vector3(0, 0, 1), across = new THREE.Vector3(1, 0, 0), stand = (f: Figure | THREE.Group, on: boolean) => { ("whole" in f ? f.whole : f).visible = on; };
  let pedal = 0;
  all.name = "me";
  all.visible = false;
  all.add(me.whole, board);
  if (bike) all.add(bike.whole);
  scene.add(all);
  return (dt: number, outside: boolean): void => {
    const p = player.pose();
    all.visible = outside && p.known && p.far > NEAR;
    const onBike = p.ride === "bike" && bike !== null, onBoard = p.ride === "board";
    pace(g, acts, p.speed, onBoard, p.high && !p.ride, dt);
    if (!all.visible) return;
    stand(me.whole, !onBike);
    stand(board, onBoard);
    if (bike) stand(bike.whole, onBike);
    const hover = onBoard ? HOVER + Math.sin(uni.uT.value * 1.9) * 0.018 : 0;
    floor.value = p.z;
    all.position.set(p.x, p.z + hover, -p.y);
    turn.setFromAxisAngle(up, p.face + (onBoard ? 0 : Math.PI / 2));
    all.quaternion.copy(turn).multiply(tip.setFromAxisAngle(onBoard ? across : along, p.lean));
    me.whole.position.y = onBoard ? THICK + 0.012 : 0;
    if (bike && rider && onBike) {
      const act = rider.acts.ride;
      if (p.ahead > 0.6) pedal = (pedal + dt * act[2] * Math.min(1.7, p.ahead / act[3])) % act[1];
      bike.play(act, pedal);
    }
    me.play(acts[g.now], g.at[g.now], acts[g.old], g.at[g.old], g.mix * g.mix * (3 - 2 * g.mix));
  };
};
