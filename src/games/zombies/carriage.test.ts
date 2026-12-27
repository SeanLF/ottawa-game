import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { type Act, carriage, type Now, type Sheet } from "./carriage.ts";

const FOLK = new URL("../../../../../grow/page/models/folk/", import.meta.url),
  here = existsSync(new URL("me-guns-4-long.json", FOLK)),
  half = (name: string): Uint16Array => {
    const b = readFileSync(new URL(name, FOLK));
    return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
const WALK: Act = [0, 26, 24, 1.402],
  STAND: Act = [49, 142, 8, 0],
  DEG = Math.PI / 180;
const made = (holds = "short") => {
  const sheet = JSON.parse(readFileSync(new URL(`me-guns-4-${holds}.json`, FOLK), "utf8")) as Sheet,
    own = carriage(sheet, half(`me-guns-4-${holds}.bones`), half("me.bones")),
    gun = new Matrix4(),
    at = (name: string): Vector3 => own.at[sheet.bones.indexOf(name)].clone();
  return {
    own,
    at,
    way: (): Vector3 => new Vector3(0, 0, 1).transformDirection(own.gun(gun)),
    grip: (): Vector3 => new Vector3().setFromMatrixPosition(own.gun(gun)),
  };
};
const still = (more: Partial<Now> = {}): Now => ({
    out: 1,
    aim: 0,
    load: 0,
    stand: 1,
    loads: 0,
    shots: [],
    t: 0,
    aside: 0,
    tilt: 0,
    sways: 1,
    pump: 0,
    walk: { a: STAND, x: 0, b: STAND, y: 0, k: 0 },
    ...more,
  }),
  going = (x: number) => ({ a: WALK, x, b: WALK, y: x, k: 0 });
test("raised, the gun points where he looks, standing or walking, up, down and aside", { skip: !here }, () => {
  for (const { own, way } of [made(), made("long")])
    for (const stand of [0, 1])
      for (const tilt of [-40, 0, 35])
        for (const aside of stand ? [0] : [-70, 0, 70])
          for (let x = 0; x < 26; x += 5) {
            own.pose(still({ aim: 1, stand, tilt: tilt * DEG, aside: aside * DEG, walk: going(x), t: x / 7 }));
            const goal = new Vector3(
              Math.sin(aside * DEG) * Math.cos(tilt * DEG),
              Math.sin(tilt * DEG),
              Math.cos(aside * DEG) * Math.cos(tilt * DEG),
            );
            assert.ok(
              way().angleTo(goal) < 4 * DEG,
              `${stand} ${tilt} ${aside} ${x}: ${(way().angleTo(goal) / DEG).toFixed(1)}`,
            );
          }
});
test("carried low, the muzzle points at the ground ahead of his feet", { skip: !here }, () => {
  for (const { own, way } of [made(), made("long")])
    for (let x = 0; x < 26; x += 3) {
      own.pose(still({ stand: 0, walk: going(x) }));
      assert.ok(way().y < -0.25, `${x} ${way().y.toFixed(2)}`);
    }
});
test("both hands are on the gun, except while he draws and loads it", { skip: !here }, () => {
  const { own, at, grip } = made(),
    far = (): number => at("hand_l").distanceTo(grip());
  for (const now of [
    still(),
    still({ aim: 1 }),
    still({ aim: 0.5, tilt: 0.6 }),
    still({ aim: 1, stand: 0, aside: 1, walk: going(9) }),
  ]) {
    own.pose(now);
    assert.ok(far() < 0.17, far().toFixed(3));
  }
  own.pose(still({ aim: 1, load: 1, loads: 0.25 }));
  assert.ok(far() > 0.35, far().toFixed(3));
});
test("his arms keep their length and his feet stay on the ground", { skip: !here }, () => {
  const { own, at } = made(),
    long = (a: string, b: string): number => at(a).distanceTo(at(b));
  own.pose(still({ out: 0 }));
  const arm = ["l", "r"].map((s) => long(`upperarm_${s}`, `lowerarm_${s}`) + long(`lowerarm_${s}`, `hand_${s}`));
  for (const now of [
    still({ aim: 1, tilt: 0.7 }),
    still({ aim: 1, load: 1, loads: 0.4 }),
    still({ out: 0.5 }),
    still({ aim: 1, shots: [{ at: -0.1, much: 1.4 }] }),
  ]) {
    own.pose(now);
    ["l", "r"].forEach((s, k) => {
      assert.ok(Math.abs(long(`upperarm_${s}`, `lowerarm_${s}`) + long(`lowerarm_${s}`, `hand_${s}`) - arm[k]) < 1e-3);
      assert.ok(Math.abs(at(`foot_${s}`).y - 0.1) < 0.045, at(`foot_${s}`).y.toFixed(3));
    });
  }
});
test("without a gun he is the man who walks there anyway", { skip: !here }, () => {
  const { own } = made(),
    cells = new Uint16Array(300),
    walks = half("me.bones");
  own.pose(still({ out: 0, stand: 0, walk: going(7) }));
  own.cells(cells);
  const from = Array.from(walks.subarray(7 * 300, 8 * 300)),
    real = DataUtils.fromHalfFloat;
  from.forEach((v, k) => {
    assert.ok(
      Math.abs(real(v) - real(cells[k])) < 0.02,
      `${Math.floor(k / 12)} ${k % 12}: ${real(v).toFixed(3)} ${real(cells[k]).toFixed(3)}`,
    );
  });
});
/** The board has him sideways, a bike bends him over the bars. */
const RIDES = {
  board: ["me.bones", 270],
  horse: ["me-horse.bones", 60],
  bike: ["seat-1.pose", 5],
  drop: ["seat-1.pose", 60],
  motorcycle: ["me-motorcycle-1.bones", 3],
} as const;
const ridden = (which: keyof typeof RIDES): Float32Array => {
    const [file, row] = RIDES[which];
    return Float32Array.from(half(file).subarray(row * 300, (row + 1) * 300), DataUtils.fromHalfFloat);
  },
  free = (more: Partial<Now> = {}) => ({ out: 1, aim: 1, load: 0, loads: 0, shots: [], t: 0, ...more });
test("on a ride the gun points where he looks, and the other hand stays on the bars", { skip: !here }, () => {
  for (const which of Object.keys(RIDES) as (keyof typeof RIDES)[])
    for (const holds of ["short", "long"])
      for (const side of [-80, -30, 0, 40, 80])
        for (const up of [-25, 0, 30]) {
          const { own, at, way } = made(holds),
            chest = ridden(which),
            c = chest.slice(5 * 12, 6 * 12),
            ahead = Math.atan2(c[2], c[10]) + side * DEG,
            look = new Vector3(
              Math.sin(ahead) * Math.cos(up * DEG),
              Math.sin(up * DEG),
              Math.cos(ahead) * Math.cos(up * DEG),
            );
          own.astride(ridden(which), look, free({ out: 0 }));
          const bar = at("hand_l");
          own.astride(chest, look, free());
          assert.ok(
            way().angleTo(look) < 2 * DEG,
            `${which} ${holds} ${side} ${up}: ${(way().angleTo(look) / DEG).toFixed(1)}`,
          );
          assert.ok(
            at("hand_l").distanceTo(bar) < 0.06,
            `${which} ${side}: ${at("hand_l").distanceTo(bar).toFixed(3)}`,
          );
        }
});
test("with the gun in his belt a ride keeps him as he was", { skip: !here }, () => {
  for (const which of Object.keys(RIDES) as (keyof typeof RIDES)[]) {
    const { own } = made(),
      was = ridden(which),
      now = ridden(which);
    own.astride(now, new Vector3(0.6, 0, 0.8), free({ out: 0, aim: 0 }));
    was.forEach((v, k) => {
      assert.ok(Math.abs(v - now[k]) < 0.03, `${which} ${Math.floor(k / 12)} ${k % 12}`);
    });
  }
});
test("no knee is turned round against its thigh, in any picture", { skip: !here }, () => {
  for (const holds of ["short", "long"]) {
    const sheet = JSON.parse(readFileSync(new URL(`me-guns-4-${holds}.json`, FOLK), "utf8")) as Sheet,
      b = readFileSync(new URL(`me-guns-4-${holds}.bones`, FOLK)),
      cells = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)),
      of = (n: string): number => sheet.bones.indexOf(n),
      rest = (n: string): Vector3 => new Vector3().fromArray(sheet.rest, of(n) * 3),
      turn = (row: number, n: string): Quaternion =>
        new Quaternion().fromArray(
          [0, 1, 2, 3].map((q) => DataUtils.fromHalfFloat(cells[row * sheet.wide + of(n) * 4 + q])),
        );
    for (let row = 0; row < cells.length / sheet.wide; row += 1)
      for (const s of ["l", "r"]) {
        const shin = rest(`foot_${s}`)
            .sub(rest(`calf_${s}`))
            .normalize(),
          { x, y, z, w } = turn(row, `thigh_${s}`)
            .normalize()
            .invert()
            .multiply(turn(row, `calf_${s}`).normalize()),
          about = Math.abs(2 * Math.atan2(x * shin.x + y * shin.y + z * shin.z, w)),
          twist = Math.min(about, 2 * Math.PI - about);
        assert.ok(twist < 0.2, `${holds} ${row} ${s}: ${((twist * 180) / Math.PI).toFixed(0)} degrees`);
      }
  }
});
