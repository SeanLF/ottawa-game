import { float, hash, instanceIndex, mix, smoothstep, step, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import { billboard, pieces, sources } from "../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { FALL, jetsOf, kinds, lifeOf, shareOf, type Throw } from "./spray-nozzles.ts";

const GRAINS = 128,
  PUFFS = 24;
interface Load {
  flow: number;
  load: number;
  floor: number;
  vx: number;
  vy: number;
  chute?: number;
}
const cloud = (most: number, many: number, puffs: boolean) => {
  const root = sources(most, many),
    edge = sources(most, many),
    way = sources(most, many),
    drift = sources(most, many),
    how = sources(most, many),
    spread = sources(most, many),
    look = sources(most, many),
    size = sources(most, many),
    k = instanceIndex.mod(many),
    a = hash(k),
    b = hash(k.add(1009)),
    d = hash(k.add(3001)),
    side = vec3(b, d, hash(k.add(4001)))
      .add(vec3(hash(k.add(5003)), hash(k.add(6007)), hash(k.add(7001))))
      .sub(1),
    lasts = drift.at.y,
    phase = puffs ? float(k).add(0.5).div(many) : a,
    t = now.time.div(lasts).add(phase).fract(),
    s = t.mul(lasts),
    exhaust = step(how.at.w, 0),
    fall = float(FALL).mul(exhaust.oneMinus()),
    fast = way.at.xyz.length(),
    go = way.at.xyz.mul(mix(how.at.x, how.at.y, puffs ? b.mul(0.6) : b)).add(side.mul(spread.at.xyz).mul(fast)),
    high = root.at.y.sub(root.at.w).max(0),
    lands = mix(go.y.add(go.y.mul(go.y).add(float(FALL).mul(high).mul(2)).max(0).sqrt()).div(FALL), lasts, exhaust),
    flown = s.min(lands),
    lying = s.sub(flown),
    rise = float(FALL).mul(lands).sub(go.y).mul(how.at.z),
    hop = lying.min(rise.div(FALL * 0.5)),
    push = vec3(drift.at.x, 0, drift.at.z),
    place = root.at.xyz
      .add(edge.at.xyz.mul(d))
      .add(go.mul(flown))
      .sub(vec3(0, fall.mul(flown).mul(flown).mul(0.5), 0))
      .sub(push.mul(s.sub(flown.mul(spread.at.w))))
      .add(vec3(go.x, 0, go.z).mul(hop).mul(0.6))
      .add(
        vec3(
          0,
          rise
            .mul(hop)
            .sub(
              float(FALL * 0.5)
                .mul(hop)
                .mul(hop),
            )
            .max(0),
          0,
        ),
      ),
    u = flown.div(lands.max(0.05)),
    big = puffs ? mix(size.at.z, size.at.w, u.sqrt()).mul(d.mul(0.5).add(0.75)) : mix(size.at.x, size.at.y, a.mul(a)),
    on = step(hash(k.add(8009)), drift.at.w),
    ends = how.at.w.max(0).div(lasts),
    seen = puffs
      ? smoothstep(0, 0.08, t).mul(t.oneMinus().pow(1.5)).mul(edge.at.w)
      : smoothstep(ends.oneMinus(), 1, t).oneMinus().mul(look.at.w);
  const mesh = new THREE.Mesh(pieces(0));
  Object.assign(
    mesh,
    billboard(puffs ? "plume" : "grain", {
      place: place.add(vec3(0, puffs ? big.mul(0.2) : big.mul(0.5), 0)),
      size: big,
      turn: a.mul(Math.PI * 2),
      tint: look.at.xyz,
      shows: seen.mul(on),
    }),
    { visible: false, name: puffs ? "spray powder" : "spray grains" },
  );
  const rows = [root, edge, way, drift, how, spread, look, size].map((r) => r.rows);
  let count = 0;
  return {
    mesh,
    begin: (): void => {
      count = 0;
    },
    put: (values: number[][]): void => {
      if (count >= most) return;
      for (const [i, row] of rows.entries()) row[count].fromArray(values[i]);
      count += 1;
    },
    end: (): void => {
      mesh.geometry.instanceCount = count * many;
      mesh.visible = count > 0;
    },
  };
};
export const spray = (scene: THREE.Scene, most: number) => {
  const grains = cloud(most, GRAINS, false),
    puffs = cloud(most * 2, PUFFS, true),
    at = new THREE.Vector3(),
    end = new THREE.Vector3(),
    to = new THREE.Vector3(),
    upward = new THREE.Vector3(0, 1, 0);
  scene.add(grains.mesh, puffs.mesh);
  const aimed = (place: THREE.Matrix4, jet: Throw, chute: number): void => {
    at.fromArray(jet.at);
    end.fromArray(jet.end ?? jet.at);
    to.fromArray(jet.to);
    if (jet.chute !== undefined) {
      for (const p of [at, end]) {
        p.z -= jet.chute;
        p.applyAxisAngle(upward, chute * Math.PI);
        p.z += jet.chute;
      }
      to.applyAxisAngle(upward, chute * Math.PI);
    }
    at.applyMatrix4(place);
    end.applyMatrix4(place).sub(at);
    to.transformDirection(place).multiplyScalar(Math.hypot(...jet.to));
  };
  return {
    begin: (): void => {
      grains.begin();
      puffs.begin();
    },
    put: (place: THREE.Matrix4, model: string, { flow, load, floor, vx, vy, chute = 0 }: Load): void => {
      for (const jet of jetsOf(model)) {
        const row = kinds[jet.kind],
          fume = jet.kind === "exhaust",
          share = fume ? 0.55 + 0.45 * load : flow * shareOf(jet, Math.hypot(vx, vy), GRAINS);
        if (share < 0.02) continue;
        aimed(place, jet, chute);
        const values = [
          [at.x, at.y, at.z, floor],
          [end.x, end.y, end.z, row.dust],
          [to.x, to.y, to.z, 0],
          [vx, lifeOf(jet), -vy, share],
          [row.even[0], row.even[1], row.hop, row.rest],
          [...row.spread, row.keep],
          [...row.tint, row.shows],
          [...row.size, ...row.puff],
        ];
        if (row.shows) grains.put(values);
        if (row.dust) puffs.put(values);
      }
    },
    end: (): void => {
      grains.end();
      puffs.end();
    },
  };
};
