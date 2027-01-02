import {
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  instanceIndex,
  mix,
  positionGeometry,
  smoothstep,
  step,
  texture,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { glintNode } from "../../base/core/hash-noise.ts";
import { pieces, sources } from "../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { clouds } from "../../base/drawing/shader-nodes/masks.ts";
import { recorded } from "../../base/sound/sample-events.ts";
import { sounds } from "../../base/sound/synth.ts";
import { type Blast, type Flames, piece, row, type Soot } from "./crash-explosions.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
interface Cloud {
  at: V3;
  size: F;
  turn: F;
  heat: F;
  thin: F;
  tint: V3;
}
interface CloudCtx {
  root: V4;
  way: V4;
  since: F;
  big: F;
  wet: F;
  side: V3;
  k: F;
  a: F;
  b: F;
  c: F;
  d: F;
  turn: F;
}
const MOST = 4,
  STAINS = 8,
  EACH = 110,
  SIDES = 3,
  SOOT = new THREE.Color(0x17181a),
  UP = new THREE.Vector3(0, 1, 0),
  EAST = new THREE.Vector3(1, 0, 0),
  roll = (n: F): F => glintNode(n.mul(91.345)),
  bornAttr = attribute<"float">("born", "float"),
  posG = positionGeometry,
  sootMaterial = (): THREE.MeshBasicNodeMaterial => {
    const material = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -40,
        fog: false,
      }),
      born = varying(bornAttr),
      since = now.time.sub(born),
      left = smoothstep(0.1, 1.2, since).mul(float(1).sub(smoothstep(0.35, 1, since.div(row.soot.fades)))),
      kind = varying(bornAttr.mul(0.37).fract()),
      at2 = uv(),
      q = at2.mul(0.46).add(0.02),
      c2 = vec2(step(0.5, kind), step(0.25, kind.sub(0.5).abs())).mul(0.5),
      picture = clouds(),
      big = texture(picture, q.add(c2)).r,
      rag = texture(picture, at2.mul(vec2(2.7, 1.3)).add(kind).fract()).r,
      edge = smoothstep(0, 0.16, at2.x.min(float(1).sub(at2.x)).min(at2.y.min(float(1).sub(at2.y)))),
      alpha = smoothstep(0.08, 0.75, big.mul(rag.mul(0.5).add(0.75)))
        .mul(edge)
        .mul(left)
        .mul(0.88),
      keep = step(0.01, alpha);
    material.colorNode = vec3(0.028, 0.026, 0.025).mul(keep);
    material.opacityNode = alpha.mul(keep);
    return material;
  },
  emitOf = (ctx: CloudCtx): Cloud => {
    const { root, side, big, k, a, b, c, d, since, turn } = ctx,
      hot = step(k, 59.5),
      lasts = mix(float(4.4).add(d.mul(2)), float(0.55).add(d.mul(0.6)), hot),
      n = since.div(lasts).sub(a).floor(),
      born = n.add(a).mul(lasts),
      t = since.sub(born).div(lasts),
      s = t.mul(lasts),
      less = float(1).sub(smoothstep(0.6, 1, born.div(row.burns)).mul(0.6)),
      ok = n.greaterThanEqual(0).and(born.lessThan(row.burns)),
      isHot = hot.greaterThan(0.5),
      hotAt = root.xyz.add(
        side
          .mul(0.62)
          .mul(float(1).sub(t.mul(0.6)))
          .add(vec3(t.mul(t).mul(0.3), float(1.3).add(c.mul(1.1)).mul(t), t.mul(t).mul(-0.15)))
          .mul(big)
          .mul(less),
      ),
      hotSize = big
        .mul(float(1.05).sub(t.mul(0.6)))
        .mul(float(0.65).add(b.mul(0.6)))
        .mul(less),
      hotHeat = float(1).sub(t.mul(0.8)),
      hotThin = smoothstep(0, 0.12, t)
        .mul(float(1).sub(smoothstep(0.55, 1, t)))
        .mul(0.9),
      coldAt = root.xyz
        .add(
          side
            .mul(0.45)
            .mul(big)
            .mul(float(1).add(t.mul(2))),
        )
        .add(
          vec3(
            s.mul(float(0.5).add(t.mul(0.5))).mul(1.1),
            float(1.5).add(c.mul(0.6)).mul(s).add(big.mul(less).mul(1.1)),
            s.mul(-0.6),
          ),
        ),
      coldSize = big
        .mul(float(0.8).add(t.mul(3.4)))
        .mul(float(0.7).add(b.mul(0.5)))
        .mul(less),
      coldThin = smoothstep(0, 0.1, t)
        .mul(float(1).sub(t.mul(t)))
        .mul(0.8)
        .mul(less);
    return {
      at: isHot.select(hotAt, coldAt),
      size: isHot.select(hotSize, coldSize),
      turn: ok.select(turn.add(d.sub(0.5).mul(2).mul(t)), turn),
      heat: isHot.select(hotHeat, float(0)),
      thin: ok.select(isHot.select(hotThin, coldThin), float(0)),
      tint: vec3(0.016, 0.015, 0.015),
    };
  },
  flashOf = (ctx: CloudCtx): Cloud => {
    const t = ctx.since.div(0.22),
      size = ctx.big.mul(float(16).add(t.mul(34))),
      thin = step(0, ctx.since)
        .mul(float(1).sub(t).max(0))
        .mul(float(1).sub(ctx.wet.mul(0.6)));
    return {
      at: ctx.root.xyz,
      size,
      turn: ctx.turn,
      heat: float(0),
      thin,
      tint: vec3(1, 0.86, 0.62),
    };
  },
  fireOf = (ctx: CloudCtx): Cloud => {
    const { root, way, big, wet, side, a, b, c, d, since, turn } = ctx,
      lasts = float(row.fire).mul(float(0.45).add(c.mul(0.55))),
      t = since.sub(b.mul(0.05)).div(lasts),
      o = float(1).sub(t.mul(-4.5).exp()),
      ok = t.greaterThan(0).and(t.lessThan(1)),
      isWet = wet.greaterThan(0.5),
      go = vec3(side.x.mul(7), float(13).add(a.mul(13)), side.z.mul(7)).mul(big.sqrt()),
      wetAt = root.xyz.add(go.mul(since)).sub(vec3(0, since.mul(since).mul(4.9), 0)),
      wetThin = float(1).sub(t).mul(0.8),
      dryAt = root.xyz
        .add(
          side
            .mul(float(2.5).add(c.mul(6.5)))
            .add(vec3(0, float(1).add(a.mul(6.5)), 0))
            .mul(big)
            .mul(o),
        )
        .add(way.xyz.mul(o).mul(0.9))
        .add(vec3(0, t.mul(t).mul(big).mul(5.5), 0)),
      drySize = big.mul(float(2.2).add(o.mul(7.5))).mul(float(0.6).add(d.mul(0.7))),
      dryHeat = float(1).sub(t).pow(1.35),
      dryThin = smoothstep(0, 0.04, t).mul(float(1).sub(smoothstep(0.55, 1, t))),
      thin = ok.select(isWet.select(wetThin, dryThin), float(0));
    return {
      at: isWet.select(vec3(wetAt.x, wetAt.y.max(root.y.sub(0.5)), wetAt.z), dryAt),
      size: isWet.select(big.mul(float(1.6).add(o.mul(5))), drySize),
      turn: isWet.select(turn, turn.add(d.sub(0.5).mul(1.6).mul(t))),
      heat: isWet.select(float(0), dryHeat),
      thin,
      tint: isWet.select(vec3(0.88, 0.92, 0.95), vec3(0.016, 0.015, 0.015)),
    };
  },
  smokeOf = (ctx: CloudCtx): Cloud => {
    const { root, big, wet, side, a, b, c, d, since, turn } = ctx,
      stays = mix(float(20), float(9), wet),
      lasts = float(5).add(d.mul(2.5)),
      n = since.div(lasts).sub(a).floor(),
      born = n.add(a).mul(lasts),
      t = since.sub(born).div(lasts),
      s = t.mul(lasts),
      ok = n.greaterThanEqual(0).and(born.lessThan(stays)).and(since.greaterThan(0.25)),
      less = float(1).sub(born.div(stays).mul(0.55)),
      at = root.xyz
        .add(
          side
            .mul(float(1.6).add(t.mul(2.5)))
            .mul(big)
            .mul(float(0.5).add(wet.mul(0.5))),
        )
        .add(
          vec3(s.mul(float(0.6).add(t.mul(0.5))).mul(1.7), float(3.4).add(c.mul(1.6)).mul(s), s.mul(-0.9)).mul(
            float(0.75).add(big.mul(0.25)),
          ),
        ),
      thin = ok.select(
        smoothstep(0, 0.07, t)
          .mul(float(1).sub(t.mul(t)))
          .mul(mix(float(0.95), float(0.4), wet))
          .mul(less),
        float(0),
      );
    return {
      at: vec3(at.x, at.y.add(0.5), at.z),
      size: big
        .mul(float(2.4).add(t.mul(9.5)))
        .mul(float(0.7).add(b.mul(0.5)))
        .mul(less),
      turn: turn.add(d.sub(0.5).mul(1.8).mul(t)),
      heat: float(1)
        .sub(wet)
        .mul(0.75)
        .mul(float(1).sub(smoothstep(0, 0.16, t)))
        .mul(less),
      thin,
      tint: mix(vec3(0.012, 0.012, 0.013).add(vec3(t.mul(t).mul(0.05))), vec3(0.86, 0.89, 0.92), wet),
    };
  },
  cloudMaterial = (root: V4, way: V4): THREE.MeshBasicNodeMaterial => {
    const k = float(instanceIndex.mod(EACH)),
      a = roll(k.add(0.5)),
      b = roll(k.add(17.2)),
      c = roll(k.add(43.7)),
      d = roll(k.add(71.0)),
      since = now.time.sub(root.w),
      big = way.w.abs(),
      wet = step(way.w, 0),
      side = vec3(b.sub(0.5), 0, d.sub(0.5)).mul(2),
      turn = a.mul(6.28318),
      ctx: CloudCtx = { root, way, since, big, wet, side, k, a, b, c, d, turn },
      emit = way.y.greaterThan(0.5),
      flash = k.lessThan(2),
      fire = k.lessThan(44),
      emitS = emitOf(ctx),
      flashS = flashOf(ctx),
      fireS = fireOf(ctx),
      smokeS = smokeOf(ctx),
      atS = emit.select(emitS.at, flash.select(flashS.at, fire.select(fireS.at, smokeS.at))),
      sizeS = emit.select(emitS.size, flash.select(flashS.size, fire.select(fireS.size, smokeS.size))),
      turnS = emit.select(emitS.turn, flash.select(flashS.turn, fire.select(fireS.turn, smokeS.turn))),
      heatS = emit.select(emitS.heat, flash.select(flashS.heat, fire.select(fireS.heat, smokeS.heat))),
      thinS = emit.select(emitS.thin, flash.select(flashS.thin, fire.select(fireS.thin, smokeS.thin))),
      tintS = emit.select(emitS.tint, flash.select(flashS.tint, fire.select(fireS.tint, smokeS.tint))),
      glowS = emit.select(float(0), flash.select(float(1), float(0))),
      v = cameraViewMatrix.mul(vec4(atS, 1)),
      q = posG.xy.mul(sizeS),
      moved = vec4(
        v.x.add(turnS.cos().mul(q.x).sub(turnS.sin().mul(q.y))),
        v.y.add(turnS.sin().mul(q.x).add(turnS.cos().mul(q.y))),
        v.z,
        v.w,
      ),
      thin = thinS.mul(smoothstep(1, 7, v.z.negate())),
      clip = thin.lessThan(0.004).select(vec4(2, 2, 2, 1), cameraProjectionMatrix.mul(moved)),
      at2 = vec2(step(0.5, d), step(0.5, b)).add(0.02).add(posG.xy.add(0.5).mul(0.96)).mul(0.5),
      material = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        fog: false,
      }),
      vAt2 = varying(at2),
      vTint = varying(vec4(tintS, thin)),
      vHot = varying(vec2(heatS, glowS)),
      c2 = texture(clouds(), vAt2).r,
      p = vAt2.mul(2).fract().mul(2).sub(1),
      round2 = float(1).sub(p.dot(p)).max(0),
      alpha = mix(smoothstep(0.02, 0.55, c2), round2.mul(round2), vHot.y).mul(vTint.w),
      keep = step(0.004, alpha),
      h = vHot.x.mul(c2.mul(0.75).add(0.45)),
      fireCol = mix(
        mix(vec3(0.55, 0.07, 0.01), vec3(1, 0.46, 0.06), smoothstep(0.12, 0.5, h)),
        vec3(1, 0.93, 0.66),
        smoothstep(0.5, 0.95, h),
      ),
      col = mix(
        vTint.xyz.mul(c2.mul(0.5).add(0.7)).mul(mix(float(1), float(0.35), now.night.mul(float(1).sub(vHot.y)))),
        fireCol.mul(1.25),
        smoothstep(0.03, 0.2, h),
      );
    material.vertexNode = clip;
    material.colorNode = col.mul(alpha).mul(keep);
    material.opacityNode = alpha.mul(float(1).sub(vHot.y.mul(0.75))).mul(keep);
    return material;
  };
const torn = (): THREE.BufferGeometry[] => {
  const skin = new THREE.CylinderGeometry(1.1, 1.25, 2.2, 7, 2, true, 0, 1.7).translate(-0.5, 0, -0.7),
    wing = new THREE.BoxGeometry(2.6, 0.16, 1.5, 2, 1, 2),
    engine = new THREE.CylinderGeometry(0.42, 0.5, 1.7, 10, 1, true);
  for (const g of [skin, wing]) {
    const at = g.attributes.position;
    for (let k = 0; k < at.count; k += 1) {
      const x = at.getX(k),
        y = at.getY(k),
        z = at.getZ(k),
        a = Math.sin(x * 7.1 + z * 5.3 + y * 3.7) * 0.22;
      at.setXYZ(k, x + a, y + a * 0.4, z * (1 - 0.18 * x) - a);
    }
    g.computeVertexNormals();
  }
  return [skin, wing, engine];
};
export const burst = (scene: THREE.Scene, ground: (x: number, y: number) => number | null) => {
  const puff = pieces(0),
    root = sources(MOST, EACH),
    way = sources(MOST, EACH),
    births = new THREE.InstancedBufferAttribute(new Float32Array(STAINS), 1),
    plate = new THREE.PlaneGeometry(1, 1).setAttribute("born", births),
    stains = new THREE.InstancedMesh(plate, sootMaterial(), STAINS);
  Object.assign(stains, { frustumCulled: false, visible: false, count: 0, renderOrder: 3, name: "soot" });
  const cloud = new THREE.Mesh(puff, cloudMaterial(root.at, way.at)),
    stuff = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.35,
      side: THREE.DoubleSide,
    }),
    bits = torn().map((g, n) => {
      const mesh = new THREE.InstancedMesh(g, stuff, MOST * Math.ceil(row.pieces / SIDES));
      Object.assign(mesh, { frustumCulled: false, visible: false, count: 0, name: `torn ${n}` });
      mesh.setColorAt(0, SOOT);
      return mesh;
    });
  Object.assign(cloud, { frustumCulled: false, visible: false, renderOrder: 15, name: "burst" });
  scene.add(cloud, stains, ...bits);
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    spin = new THREE.Quaternion(),
    axis = new THREE.Vector3(),
    size = new THREE.Vector3(),
    tone = new THREE.Color(),
    floors = new WeakMap<Blast, number[]>();
  const lands = (b: Blast): number[] => {
    let f = floors.get(b);
    if (!f) {
      f = Array.from({ length: row.pieces }, (_, k) => {
        const p = piece(k, b, 60);
        return Math.min(b.floor, ground(p.x, p.y) ?? b.floor);
      });
      floors.set(b, f);
    }
    return f;
  };
  return (
    blasts: readonly Blast[],
    soots: readonly Soot[],
    t: number,
    warm: boolean,
    flames: readonly Flames[] = [],
  ): void => {
    soots.slice(-STAINS).forEach(({ x, y, z, out, wide, high, t: born }, k) => {
      stains.setMatrixAt(
        k,
        place.compose(
          at.set(x + (out?.[0] ?? 0) * 0.05, z + (out ? 0 : 0.05), -y - (out?.[1] ?? 0) * 0.05),
          out ? spin.setFromAxisAngle(UP, Math.atan2(out[0], -out[1])) : spin.setFromAxisAngle(EAST, -Math.PI / 2),
          size.set(wide, high, 1),
        ),
      );
      births.setX(k, born);
    });
    if (!soots.length && warm) stains.setMatrixAt(0, place.makeScale(0.001, 0.001, 0.001).setPosition(0, -900, 0));
    stains.count = Math.min(STAINS, soots.length) || Number(warm);
    stains.visible = stains.count > 0;
    if (stains.visible) stains.instanceMatrix.needsUpdate = births.needsUpdate = true;
    const seen = blasts.slice(-MOST),
      low = flames.slice(0, MOST - seen.length);
    seen.forEach((b, k) => {
      root.rows[k].set(b.x, b.z, -b.y, b.t);
      const on = b.into === "wall" ? -0.05 : 0.12;
      way.rows[k].set(
        Math.cos(b.face) * b.v * on,
        0,
        -Math.sin(b.face) * b.v * on,
        b.into === "water" ? -b.size : b.size,
      );
    });
    low.forEach((f, k) => {
      root.rows[seen.length + k].set(f.x, f.z, -f.y, f.t);
      way.rows[seen.length + k].set(0, 1, 0, f.size * (0.35 + 0.65 * (f.left ?? 1)));
    });
    const shown = seen.length + low.length;
    if (!shown && warm) root.rows[0].set(0, -900, 0, t + 9);
    puff.instanceCount = Math.max(shown, warm ? 1 : 0) * EACH;
    cloud.visible = puff.instanceCount > 0;
    for (const mesh of bits) mesh.count = 0;
    for (const b of seen) {
      const since = t - b.t,
        f = lands(b),
        sinks = Math.max(0, since - row.lies + row.fades) / row.fades;
      for (let k = 0; k < row.pieces; k += 1) {
        const mesh = bits[k % SIDES],
          p = piece(k, b, since, f[k]),
          n = mesh.count,
          much = b.size * (0.45 + 0.55 * ((k * 0.618) % 1)),
          under = b.into === "water" && p.z <= f[k] + 0.05;
        if (under) continue;
        axis.set(Math.sin(k * 2.4), 0.35, Math.cos(k * 3.1)).normalize();
        place.compose(
          at.set(p.x, p.z + 0.18 - sinks * 1.6, -p.y),
          spin.setFromAxisAngle(axis, p.turn),
          size.setScalar(much),
        );
        mesh.setMatrixAt(n, place);
        mesh.setColorAt(
          n,
          tone.setHSL(0.58, 0.05, 0.32 + 0.3 * ((k * 0.37) % 1)).lerp(SOOT, 0.35 + 0.6 * ((k * 0.73) % 1)),
        );
        mesh.count = n + 1;
      }
    }
    if (!seen.length && warm)
      for (const mesh of bits) {
        mesh.setMatrixAt(0, place.makeScale(0.001, 0.001, 0.001).setPosition(0, -900, 0));
        mesh.count = 1;
      }
    for (const mesh of bits) {
      mesh.visible = mesh.count > 0;
      if (mesh.count) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  };
};
export const bangs = () => {
  const own = sounds(),
    { say, wants } = recorded(own),
    { play, tone, rush } = own;
  return {
    wants: (): void => {
      wants("blast", "wreck", "crash");
    },
    bang: (left: number, far: number, wet: boolean): void => {
      const way = { left, far },
        late = far / row.sound,
        wide = { left, far, reach: 420 };
      say("blast", way, { after: late, rate: 0.62, much: 1 });
      say("blast", way, { after: late + 0.07, rate: 0.9, much: 0.7 });
      play((c) => {
        tone(c, 1.5, 2.2, 62, 21, "sine", wide, late);
        rush(c, 1.3, 2.8, 900, 50, wide, late);
        rush(c, 0.5, 5, 240, 40, wide, late + 0.5);
        if (wet) rush(c, 0.8, 2.6, 5200, 700, wide, late + 0.15);
      });
      if (!wet)
        for (const [k, after] of [1.1, 1.7, 2.6].entries())
          say("crash", way, { after: late + after, much: 0.42 - k * 0.1, rate: 0.85 + k * 0.1 });
    },
  };
};
