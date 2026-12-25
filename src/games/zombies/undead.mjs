import { Matrix4, Quaternion, Vector3 } from "three";
import { bake } from "../../people/bakes.mjs";
import { onto } from "./onto.mjs";
import { library } from "./recorded.mjs";
import { RECORDED, TAKES } from "./undead.ts";

/** The recorded walks, blows and falls of the undead (Mesh2Motion, CC0), put on every body. Run: node src/games/zombies/undead.mjs <folder of the models> <folder of the recordings> [out folder] */
const [folk, from, out = folk] = process.argv.slice(2), read = library(from), own = Object.fromEntries(await Promise.all(Object.entries(TAKES).map(async ([name, { take }]) => [name, await read("mesh2motion", take)])));
const SIDES = [["l", 1], ["r", -1]], TURN = Math.PI * 2, nod = (a) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), a);
/** A hand whose fingers go that way, with the thumb on that side. */
const palm = (sign, fingers, thumb) => { const x = fingers.clone().normalize().multiplyScalar(sign), z = thumb.clone().addScaledVector(x, -thumb.dot(x)).normalize(); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z)); };
const edits = {
  /** Somebody who throws himself forward and forgets his arms: they fly behind him. */
  trails: (p, u) => { for (const [s, sign] of SIDES) { const sway = Math.sin(TURN * u + (sign > 0 ? 0 : 2.4)), up = new Vector3(sign * 0.34, -0.42 + 0.10 * sway, -0.84), fore = new Vector3(sign * 0.16, 0.02 + 0.22 * sway, -0.96); p[`lowerarm_${s}`].p.copy(p[`upperarm_${s}`].p).addScaledVector(up.normalize(), 0.28); p[`hand_${s}`].p.copy(p[`lowerarm_${s}`].p).addScaledVector(fore.normalize(), 0.25); p[`hand_${s}`].q.copy(palm(sign, fore, new Vector3(-sign * 0.5, -1, 0))); } return p; },
  /** The arms pull, the legs only drag along, and the head looks at whom it wants. */
  drags: (p, u, first) => {
    for (const [s, sign] of SIDES) { const sway = nod(0.05 * Math.sin(TURN * u + sign)); for (const n of ["calf", "foot", "ball"]) { const o = p[`${n}_${s}`], was = first[`${n}_${s}`]; o.p.copy(was.p).sub(first[`thigh_${s}`].p).applyQuaternion(sway).add(p[`thigh_${s}`].p); o.p.y = Math.max(0.05, o.p.y); o.q.copy(was.q); } }
    p.head.q.slerp(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.25 * Math.sin(TURN * u)).multiply(nod(-0.1)), 0.75);
    return p;
  },
};
const poser = (body) => {
  const put = onto(body);
  const pose = (act, k) => {
    const lies = act.endsWith("-lies"), name = lies ? act.slice(0, -5) : act, { first = 0, last, every, once, edit, slides = 1, lift = 0 } = TAKES[name], { frames } = RECORDED[name], u = (lies ? frames - 1 : k) / (once ? frames - 1 : frames), at = own[name].at(first + u * (last - first)), p = edit ? edits[edit](at, u, own[name].at(first)) : at;
    return put(p, own[name], new Vector3(p.pelvis.p.x, 0, p.pelvis.p.z).multiplyScalar(1 - slides), lift * u).pose;
  };
  return { pose };
};
bake("undead-5", RECORDED, poser, folk, out);
