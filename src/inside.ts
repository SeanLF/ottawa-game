import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { me } from "./core";
import { cursor, type Hit } from "./cursor";
import { folk } from "./folk";
import { build, porch } from "./inside/build";
import { things } from "./inside/things";
import { type Door, type Plan, rules } from "./inside/plan";
import { layers } from "./world";

const FADE = 260;
export const inside = async (outdoors: THREE.Scene, renderer: THREE.WebGLRenderer, camera: THREE.Camera) => {
  const plan = (await fetch("/indoor").then((r) => r.json())) as Plan, walk = rules(plan), scene = new THREE.Scene(), canvas = renderer.domElement;
  outdoors.add(porch(plan));
  let made: ReturnType<typeof build> | null = null, goods: Awaited<ReturnType<typeof things>> | null = null, crowds: { level: number; step: (dt: number) => void }[] = [], clock = 0, shut = 0, bright = 1;
  const pin = cursor(scene, camera, (x, y, near) => walk.ground(x, y, near) ?? near);
  const furnish = () => {
    if (made) return;
    made = build(plan);
    scene.background = new THREE.Color(0xe9ecec);
    const soft = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    scene.environment = soft.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.45;
    soft.dispose();
    const lamp = new THREE.DirectionalLight(0xfff3e0, 0.55);
    lamp.position.set(0.4, 1, 0.3);
    scene.add(made.group, new THREE.HemisphereLight(0xfff6ea, 0xf2ebe1, 1.12), lamp);
    things(scene, plan).then((g) => { goods = g; }, (e) => console.warn("empty shops", String(e)));
    for (const s of plan.stories) folk(scene, { height: () => s.floor, deck: () => null, posts: (x, y) => goods?.posts(x, y, s.floor) ?? [], solid: (x, y) => walk.ground(x, y, s.floor) !== s.floor }, s.ways).then((f) => crowds.push({ level: s.level, step: f.step }), (e) => console.warn("nobody inside", String(e)));
  };
  const blink = () => { canvas.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: FADE, easing: "ease-out" }); shut = 0.8; };
  const enter = (d: Door) => {
    furnish();
    [me.x, me.y] = walk.step(d);
    me.indoors = d.level;
    me.lift = 0;
    me.look = Math.atan2(-d.out[1], -d.out[0]);
    bright = renderer.toneMappingExposure;
    renderer.toneMappingExposure = 1;
    blink();
    return walk.story(d.level).floor;
  };
  const leave = (d: Door) => {
    me.x = d.at[0] + d.out[0] * 2.6;
    me.y = d.at[1] + d.out[1] * 2.6;
    me.indoors = null;
    me.look = Math.atan2(d.out[1], d.out[0]);
    renderer.toneMappingExposure = bright;
    blink();
    return d.street;
  };
  if (me.indoors !== null && me.indoors !== undefined) { furnish(); renderer.toneMappingExposure = 1; }
  return {
    scene, edges: walk.edges, plan, walk, pin, enter, leave,
    ground: walk.ground,
    posts: (x: number, y: number, z: number) => goods?.posts(x, y, z) ?? [],
    door: (dx: number, dy: number) => {
      if (shut > 0) return null;
      const d = walk.door(me.x, me.y, me.indoors ?? null), way = d ? dx * d.out[0] + dy * d.out[1] : 0;
      return d && (me.indoors === null || me.indoors === undefined ? way < -0.002 && me.lift < 2 : way > 0.002) ? d : null;
    },
    porch: (x: number, y: number) => plan.doors.find((d) => Math.hypot(x - d.at[0], y - d.at[1]) < 2.6) ?? null,
    hit: (px: number, py: number): Hit | null => {
      const v = new THREE.Vector3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize(), o = camera.position, m = walk.meet([o.x, -o.z, o.y], [v.x, -v.z, v.y]);
      return m && { x: o.x + v.x * m.t, y: -(o.z + v.z * m.t), z: m.z, kind: m.kind, normal: m.kind === "ground" ? [0, 1, 0] : [m.normal[0], 0, -m.normal[1]], far: m.t };
    },
    called: (x: number, y: number, z: number) => walk.room(x, y, z)?.name || plan.name,
    label: (z: number) => { const s = walk.near(z), r = walk.room(me.x, me.y, z); return r?.name || `${plan.name}, level ${s.level}`; },
    carry: (dt: number, z: number) => { const r = walk.ramp(me.x, me.y, z); if (!r || Math.abs(r.side) < 0.1) return; const way = r.side > 0 ? 0.5 : -0.5; me.x += r.ux * way * dt; me.y += r.uy * way * dt; },
    step: (dt: number, z: number) => {
      clock += dt;
      shut = Math.max(0, shut - dt);
      if (me.indoors === null || me.indoors === undefined) return;
      me.indoors = walk.near(z).level;
      made?.roll(clock);
      goods?.show(me.x, me.y, z);
      if (layers()) for (const c of crowds) c.step(dt);
    },
  };
};
export type Inside = Awaited<ReturnType<typeof inside>>;
