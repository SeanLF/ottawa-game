import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { crouch } from "./crouch.ts";
import { croucher, type Sheet } from "./croucher.ts";
import type { Jumped } from "./jumper.ts";

const FOLK = process.env.FOLK ?? new URL("../../../../grow/page/models/folk", import.meta.url).pathname, there = existsSync(`${FOLK}/me-crouch-1.json`), sheet = (): Sheet => JSON.parse(readFileSync(`${FOLK}/me-crouch-1.json`, "utf8")), cells = (): Uint16Array => { const b = readFileSync(`${FOLK}/me-crouch-1.bones`); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
/** He stands with all bones as they rest, or hangs in the air. */
const base = ({ bones, rest }: Sheet, share = 0): Jumped => ({ cells: new Float32Array(bones.length * 12), turns: bones.map(() => new Quaternion()), hips: new Vector3(...(rest.slice(0, 3) as [number, number, number])), share, sinks: 0 });
/** Where the balls of his feet are in a pose. */
const balls = ({ bones, rest, balls: tips }: Sheet, { cells: c }: Jumped): Vector3[] => ["foot_l", "foot_r"].map((f, k) => { const b = bones.indexOf(f), o = b * 12, p = new Vector3().fromArray(rest, b * 3).add(new Vector3().fromArray(tips[k])); return new Vector3(c[o] * p.x + c[o + 1] * p.y + c[o + 2] * p.z + c[o + 3], c[o + 4] * p.x + c[o + 5] * p.y + c[o + 6] * p.z + c[o + 7], c[o + 8] * p.x + c[o + 9] * p.y + c[o + 10] * p.z + c[o + 11]); });
const DT = 1 / 60;

test("down he stands on his feet, never in the ground nor over it, while he waits, walks and gets up", { skip: !there }, () => {
  const s = sheet(), body = croucher(s, cells());
  for (let k = 0; k < 400; k += 1) {
    const much = k < 300 ? Math.min(1, k / 12) : Math.max(0, 1 - (k - 300) / 15), low = Math.min(...balls(s, body.step(DT, base(s), { much, slides: 0, since: 0, speed: k > 60 && k < 240 ? crouch.pace : 0, back: false })).map((p) => p.y));
    if (much > 0) assert.ok(low > s.sole - 0.012 - (1 - much) * 0.01 && low < s.sole + 0.02 + (1 - much) * 0.1, `${k}: ${low.toFixed(3)}`);
  }
});
test("the foot that stands goes back as fast as he walks, so it does not slide", { skip: !there }, () => {
  const s = sheet(), body = croucher(s, cells()), speeds: number[] = [];
  let was = balls(s, body.step(DT, base(s), { much: 1, slides: 0, since: 0, speed: crouch.pace, back: false })).map((p) => p.clone());
  for (let k = 0; k < 240; k += 1) {
    const now = balls(s, body.step(DT, base(s), { much: 1, slides: 0, since: 0, speed: crouch.pace, back: false })), f = now[0].y < now[1].y ? 0 : 1;
    if (k > 30) speeds.push((was[f].z - now[f].z) / DT);
    was = now;
  }
  const middle = speeds.sort((a, b) => a - b)[Math.floor(speeds.length / 2)];
  assert.ok(Math.abs(middle - crouch.pace) < 0.35, middle.toFixed(2));
});
test("his legs keep their length on the way down", { skip: !there }, () => {
  const s = sheet(), body = croucher(s, cells()), of = (n: string): number => s.bones.indexOf(n), long = (p: Jumped): number => { const at = ["thigh_l", "calf_l"].map((n) => { const o = of(n) * 12, r = new Vector3().fromArray(s.rest, of(n) * 3), c = p.cells; return new Vector3(c[o] * r.x + c[o + 1] * r.y + c[o + 2] * r.z + c[o + 3], c[o + 4] * r.x + c[o + 5] * r.y + c[o + 6] * r.z + c[o + 7], c[o + 8] * r.x + c[o + 9] * r.y + c[o + 10] * r.z + c[o + 11]); }); return at[0].distanceTo(at[1]); };
  const own = long(body.step(DT, base(s), { much: 0, slides: 0, since: 0, speed: 0, back: false }));
  for (const much of [0.3, 0.6, 1]) assert.ok(Math.abs(long(body.step(DT, base(s), { much, slides: 0, since: 0, speed: 0, back: false })) - own) < 0.005);
});
