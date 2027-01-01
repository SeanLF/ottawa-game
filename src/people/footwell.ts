import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { frame, isHers } from "../you/fit.ts";
import { joint } from "./pose.ts";
import rules from "./riding.json" with { type: "json" };

const outward = 0.24,
  stride = 12,
  wide = frame.bones.length * stride;
const bendLeg = (pose: Uint16Array, rest: typeof frame.his.rest, side: string, up: number, ahead: number) => {
  const bone = (name: string) => {
    const i = frame.bones.indexOf(name + "_" + side),
      offset = i * stride,
      matrix = new Matrix4()
        .fromArray([...Array.from(pose.subarray(offset, offset + stride), DataUtils.fromHalfFloat), 0, 0, 0, 1])
        .transpose(),
      at = new Vector3(...rest[i]).applyMatrix4(matrix);
    return {
      at,
      move: (to: Vector3, end?: Vector3, target?: Vector3) => {
        const turn =
          end && target
            ? new Quaternion().setFromUnitVectors(end.clone().sub(at).normalize(), target.clone().sub(to).normalize())
            : new Quaternion();
        const result = new Matrix4()
          .makeTranslation(to)
          .multiply(new Matrix4().makeRotationFromQuaternion(turn))
          .multiply(new Matrix4().makeTranslation(at.clone().negate()))
          .multiply(matrix)
          .transpose();
        pose.set(result.elements.slice(0, stride).map(DataUtils.toHalfFloat), offset);
      },
    };
  };
  const hip = bone("thigh"),
    knee = bone("calf"),
    foot = bone("foot"),
    ankle = new Vector3(foot.at.x, up, ahead),
    bend = joint(
      hip.at,
      ankle,
      hip.at.distanceTo(knee.at),
      knee.at.distanceTo(foot.at),
      new Vector3(side === "l" ? outward : -outward, 1, 0),
    );
  hip.move(hip.at, knee.at, bend);
  knee.move(bend, foot.at, ankle);
  foot.move(ankle);
};
export const footwells = (
  raw: ArrayBuffer,
  baked: { people: string[]; rows: number[]; poses: Record<string, number[]> },
) => {
  const source = new Uint16Array(raw),
    table = new Uint16Array(source.length * rules.feet.length),
    poses = ["drive", "sit", "phone"].flatMap((place) => {
      const [first, count] = baked.poses[place];
      return Array.from({ length: count }, (_, k) => first + k);
    });
  for (const [slot, { up, ahead }] of rules.feet.entries()) {
    const start = slot * source.length;
    table.set(source, start);
    for (const row of new Set(baked.rows)) {
      const rest = (isHers(baked.people[baked.rows.indexOf(row)]) ? frame.hers : frame.his).rest;
      for (const pose of poses) {
        const begin = start + (row + pose) * wide,
          into = table.subarray(begin, begin + wide);
        bendLeg(into, rest, "l", up, ahead);
        bendLeg(into, rest, "r", up, ahead);
      }
    }
  }
  return { table, offset: (slot: number) => (slot * source.length) / wide };
};
