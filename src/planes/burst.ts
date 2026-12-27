import * as THREE from "three";
import { uni } from "../core/core";
import { recorded } from "../sound/recorded.ts";
import { sounds } from "../games/sounds.ts";
import { clouds } from "../traffic/plume";
import { type Blast, type Flames, piece, row, type Soot } from "./blast.ts";

const MOST = 4,
  STAINS = 8,
  EACH = 110,
  SIDES = 3,
  SOOT = new THREE.Color(0x17181a),
  UP = new THREE.Vector3(0, 1, 0),
  EAST = new THREE.Vector3(1, 0, 0);
/** Torn skin, a piece of a wing and a piece of an engine, about two metres each. */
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
/** Fire, smoke, steam and the pieces of a plane: one draw call for all that glows and drifts, three for what falls. All of it follows from the clock alone. */
export const burst = (scene: THREE.Scene, ground: (x: number, y: number) => number | null) => {
  const puff = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    make = () =>
      new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4, false, EACH).setUsage(THREE.DynamicDrawUsage),
    root = make(),
    way = make();
  puff.index = sheet.index;
  puff.setAttribute("position", sheet.attributes.position).setAttribute("root", root).setAttribute("way", way);
  const picture = clouds(),
    births = new THREE.InstancedBufferAttribute(new Float32Array(STAINS), 1),
    plate = new THREE.PlaneGeometry(1, 1).setAttribute("born", births),
    stains = new THREE.InstancedMesh(
      plate,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -40,
        uniforms: { uT: uni.uT, cloud: { value: picture } },
        vertexShader:
          "attribute float born; uniform float uT; varying vec2 at2; varying float left; varying float kind; void main() { at2 = uv; kind = fract(born * 0.37); float s = uT - born; left = smoothstep(0.1, 1.2, s) * (1.0 - smoothstep(0.35, 1.0, s / FADES)); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }".replace(
            "FADES",
            row.soot.fades.toFixed(1),
          ),
        fragmentShader: `uniform sampler2D cloud; varying vec2 at2; varying float left; varying float kind; void main() { vec2 q = 0.02 + at2 * 0.46, c2 = vec2(step(0.5, kind), step(0.25, abs(kind - 0.5))) * 0.5; float big = texture2D(cloud, q + c2).r, rag = texture2D(cloud, fract(at2 * vec2(2.7, 1.3) + kind)).r, edge = smoothstep(0.0, 0.16, min(min(at2.x, 1.0 - at2.x), min(at2.y, 1.0 - at2.y)));
float a = smoothstep(0.08, 0.75, big * (0.75 + 0.5 * rag)) * edge * left * 0.88; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.028, 0.026, 0.025), a);
#include <colorspace_fragment>
}`,
      }),
      STAINS,
    );
  Object.assign(stains, { frustumCulled: false, visible: false, count: 0, renderOrder: 3, name: "soot" });
  const cloud = new THREE.Mesh(
      puff,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { uT: uni.uT, uNight: uni.uNight, cloud: { value: picture } },
        vertexShader: `attribute vec4 root; attribute vec4 way; uniform float uT; varying vec2 at2; varying vec4 tint; varying float heat; varying float glow;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float k = float(gl_InstanceID % ${EACH}), a = h1(k + 0.5), b = h1(k + 17.2), c = h1(k + 43.7), d = h1(k + 71.0), since = uT - root.w, big = abs(way.w), wet = step(way.w, 0.0), size = 0.0, turn = a * 6.28318, thin = 0.0;
  vec3 at = root.xyz, side = vec3(b - 0.5, 0.0, d - 0.5) * 2.0; heat = 0.0; glow = 0.0; tint = vec4(0.016, 0.015, 0.015, 1.0);
  if (way.y > 0.5) {
    float hot = step(k, 59.5), lasts = mix(4.4 + 2.0 * d, 0.55 + 0.6 * d, hot), n = floor(since / lasts - a), born = (n + a) * lasts, t = (since - born) / lasts, s = t * lasts, less = 1.0 - 0.6 * smoothstep(0.6, 1.0, born / ${row.burns.toFixed(1)});
    if (n >= 0.0 && born < ${row.burns.toFixed(1)}) {
      if (hot > 0.5) { at += (side * 0.62 * (1.0 - 0.6 * t) + vec3(0.3 * t * t, (1.3 + 1.1 * c) * t, -0.15 * t * t)) * big * less; size = big * (1.05 - 0.6 * t) * (0.65 + 0.6 * b) * less; heat = 1.0 - 0.8 * t; thin = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t)) * 0.9; }
      else { at += side * 0.45 * big * (1.0 + 2.0 * t) + vec3(1.1 * s * (0.5 + 0.5 * t), (1.5 + 0.6 * c) * s + 1.1 * big * less, -0.6 * s); size = big * (0.8 + 3.4 * t) * (0.7 + 0.5 * b) * less; thin = smoothstep(0.0, 0.1, t) * (1.0 - t * t) * 0.8 * less; }
      turn += (d - 0.5) * 2.0 * t;
    }
  }
  else if (k < 2.0) { float t = since / 0.22; size = big * (16.0 + 34.0 * t); thin = step(0.0, since) * max(0.0, 1.0 - t) * (1.0 - 0.6 * wet); glow = 1.0; tint = vec4(1.0, 0.86, 0.62, 1.0); }
  else if (k < 44.0) {
    float lasts = ${row.fire.toFixed(1)} * (0.45 + 0.55 * c), t = (since - 0.05 * b) / lasts; if (t > 0.0 && t < 1.0) {
      float o = 1.0 - exp(-4.5 * t);
      if (wet > 0.5) { vec3 go = vec3(side.x * 7.0, 13.0 + 13.0 * a, side.z * 7.0) * sqrt(big); float s = since; at += go * s - vec3(0.0, 4.9 * s * s, 0.0); at.y = max(at.y, root.y - 0.5); size = big * (1.6 + 5.0 * o); tint = vec4(0.88, 0.92, 0.95, 1.0); thin = (1.0 - t) * 0.8; }
      else { at += (side * (2.5 + 6.5 * c) + vec3(0.0, 1.0 + 6.5 * a, 0.0)) * big * o + way.xyz * o * 0.9 + vec3(0.0, 5.5 * t * t * big, 0.0); size = big * (2.2 + 7.5 * o) * (0.6 + 0.7 * d); heat = pow(1.0 - t, 1.35); thin = smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.55, 1.0, t)); turn += (d - 0.5) * 1.6 * t; }
    }
  } else {
    float stays = mix(${row.smokes.toFixed(1)}, 9.0, wet), lasts = 5.0 + 2.5 * d, n = floor(since / lasts - a), born = (n + a) * lasts, t = (since - born) / lasts; if (n >= 0.0 && born < stays && since > 0.25) {
      float s = t * lasts, less = 1.0 - 0.55 * born / stays;
      at += side * (1.6 + 2.5 * t) * big * (0.5 + 0.5 * wet) + vec3(1.7 * s * (0.6 + 0.5 * t), (3.4 + 1.6 * c) * s, -0.9 * s) * (0.75 + 0.25 * big); at.y += 0.5;
      size = big * (2.4 + 9.5 * t) * (0.7 + 0.5 * b) * less; heat = (1.0 - wet) * 0.75 * (1.0 - smoothstep(0.0, 0.16, t)) * less; thin = smoothstep(0.0, 0.07, t) * (1.0 - t * t) * mix(0.95, 0.4, wet) * less; turn += (d - 0.5) * 1.8 * t; tint = mix(vec4(0.012, 0.012, 0.013, 1.0) + vec4(vec3(0.05 * t * t), 0.0), vec4(0.86, 0.89, 0.92, 1.0), wet);
    }
  }
  vec4 v = viewMatrix * vec4(at, 1.0); vec2 q = position.xy * size; v.xy += vec2(cos(turn) * q.x - sin(turn) * q.y, sin(turn) * q.x + cos(turn) * q.y); thin *= smoothstep(1.0, 7.0, -v.z); tint.a = thin;
  at2 = (vec2(step(0.5, d), step(0.5, b)) + 0.02 + 0.96 * (position.xy + 0.5)) * 0.5; gl_Position = thin < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
}`,
        fragmentShader: `uniform float uNight; uniform sampler2D cloud; varying vec2 at2; varying vec4 tint; varying float heat; varying float glow;
void main() {
  float c = texture2D(cloud, at2).r; vec2 p = fract(at2 * 2.0) * 2.0 - 1.0; float round2 = max(0.0, 1.0 - dot(p, p)), a = mix(smoothstep(0.02, 0.55, c), round2 * round2, glow) * tint.a; if (a < 0.004) discard;
  float h = heat * (0.45 + 0.75 * c); vec3 fire = mix(vec3(0.55, 0.07, 0.01), vec3(1.0, 0.46, 0.06), smoothstep(0.12, 0.5, h)); fire = mix(fire, vec3(1.0, 0.93, 0.66), smoothstep(0.5, 0.95, h));
  vec3 col = tint.rgb * (0.7 + 0.5 * c) * mix(1.0, 0.35, uNight * (1.0 - glow)); col = mix(col, fire * 1.25, smoothstep(0.03, 0.2, h));
  gl_FragColor = vec4(col, 1.0);
#include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - 0.75 * glow));
}`,
      }),
    ),
    stuff = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.35,
      side: THREE.DoubleSide,
    }),
    bits = torn().map((g, n) => {
      const mesh = new THREE.InstancedMesh(g, stuff, MOST * Math.ceil(row.pieces / SIDES));
      Object.assign(mesh, { frustumCulled: false, visible: false, count: 0, name: `torn ${n}` });
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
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
  /** `warm`: he sits in a plane, so all of it is drawn once out of sight and the first bang does not stop the picture. */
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
      root.setXYZW(k, b.x, b.z, -b.y, b.t);
      const on = b.into === "wall" ? -0.05 : 0.12;
      way.setXYZW(
        k,
        Math.cos(b.face) * b.v * on,
        0,
        -Math.sin(b.face) * b.v * on,
        b.into === "water" ? -b.size : b.size,
      );
    });
    /** The second number of `way` says that it only burns. */
    low.forEach((f, k) => {
      root.setXYZW(seen.length + k, f.x, f.z, -f.y, f.t);
      way.setXYZW(seen.length + k, 0, 1, 0, f.size * (0.35 + 0.65 * (f.left ?? 1)));
    });
    const shown = seen.length + low.length;
    if (!shown && warm) root.setXYZW(0, 0, -900, 0, t + 9);
    puff.instanceCount = Math.max(shown, warm ? 1 : 0) * EACH;
    cloud.visible = puff.instanceCount > 0;
    if (cloud.visible) root.needsUpdate = way.needsUpdate = true;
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
/** The bang comes as late as it is far, low at the end, and then the pieces come down. */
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
