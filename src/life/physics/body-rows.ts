import type * as Rapier from "@dimforge/rapier3d-compat";

interface RowBody {
  body: Rapier.RigidBody;
  lies: boolean;
}

export const writeBodyRows = (
  rows: Iterable<readonly [number, RowBody]>,
  out: Float32Array,
  at: number,
  row: number,
): void => {
  for (const [slot, { body, lies }] of rows) {
    const { x, y, z } = body.translation(),
      q = body.rotation(),
      v = body.linvel();
    out.set([lies ? 2 : 1, x, y, z, q.x, q.y, q.z, q.w, v.x, v.z], at + slot * row);
  }
};
