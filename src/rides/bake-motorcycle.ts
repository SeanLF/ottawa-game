// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { cell, rig } from "../people/pose.ts";
import { GRIP, PEG, SEAT } from "./astride.ts";

/** Bakes how he sits on the motorcycle: `node src/rides/bake-motorcycle.ts <folk folder>`. Metres in his own frame: x to his left, y up, z ahead. The fall is the one of the monowheel. */
const [folk] = process.argv.slice(2),
  TAKE = 1,
  NAME = `me-motorcycle-${TAKE}`,
  body = bodyOf("Male_Adult_08"),
  { arm, foot, start, grip } = rig(body),
  kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
  RAD = Math.PI / 180;
if (existsSync(`${folk}/${NAME}.bones`) && !process.argv.includes("--again"))
  throw new Error(`${NAME} is there already and the page may read it: choose a new number here and in the page`);
const v = (x, y, z) => new Vector3(x, y, z),
  mix = (a, b, t) => a + (b - a) * t,
  pitch = (deg) => new Quaternion().setFromAxisAngle(v(1, 0, 0), deg * RAD),
  SIDES = [
    ["l", 1],
    ["r", -1],
  ];
const astride = (low, down) => {
  const now = start(),
    lean = mix(14, 50, low);
  now.trunk(v(down * 0.03, SEAT[1] + 0.095, mix(SEAT[0], SEAT[0] - 0.06, low)), pitch(lean * 0.45), (share) =>
    pitch(lean * (0.45 + 0.55 * share)),
  );
  now.head(pitch(mix(4, 12, low)));
  for (const [s, sign] of SIDES) {
    const { hold, wrist } = grip(
        s,
        sign,
        v(sign * GRIP[2], GRIP[1] + 0.012, GRIP[0]),
        v(-sign * 0.12, -0.32, 1).normalize(),
        v(-sign, 0, -0.16),
      ),
      from = now.at[body.names.indexOf(`upperarm_${s}`)],
      way = wrist.clone().sub(from),
      most = (arm(s)[0] + arm(s)[1]) * 0.985;
    now.hand(
      s,
      sign,
      hold,
      way.length() > most ? from.clone().add(way.setLength(most)) : wrist,
      v(sign * 0.75, -0.75, -0.3),
    );
    const stands = down > 0 && s === "l",
      { turn, sole } = foot(s, stands ? 2 : 14),
      under = stands ? v(0.33, 0.012, SEAT[0] + 0.16) : v(sign * PEG[2], PEG[1] + 0.02, PEG[0] + 0.02);
    now.step(s, under.sub(sole), turn, v(sign * (stands ? 0.35 : 0.22), 0.25, 1));
  }
  return now.pose;
};
const rides = Array.from({ length: 6 }, (_, k) => astride(k / 5, 0)),
  stands = [astride(0, 1), astride(0, 1)],
  own = [...rides, ...stands],
  cells = own.flatMap((p) => kept.flatMap((k) => cell(body, p, k).map(half)));
const other = JSON.parse(readFileSync(`${folk}/me-monowheel.json`, "utf8")),
  raw = readFileSync(`${folk}/me-monowheel.bones`),
  wide = kept.length * 12,
  [first, count, fps] = other.fall,
  falls = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)).slice(
    first * wide,
    (first + count) * wide,
  );
if (other.bones !== kept.length) throw new Error(`${kept.length} bones here, ${other.bones} there`);
writeFileSync(`${folk}/${NAME}.bones`, Uint16Array.from([...cells, ...falls]));
writeFileSync(
  `${folk}/${NAME}.json`,
  JSON.stringify({
    id: "me",
    poses: NAME,
    bones: kept.length,
    frames: own.length + count,
    head: kept.indexOf(body.names.indexOf("head")),
    acts: { rides: [0, rides.length, 0, 0], stands: [rides.length, 2, 0, 0], falls: [own.length, count, fps, 0] },
  }),
);
console.log(
  NAME,
  own.length + count,
  "rows, sharpest knee and elbow",
  ...own.map(({ bend }) => `${Math.round(bend.knee / RAD)}/${Math.round(bend.elbow / RAD)}`),
);
