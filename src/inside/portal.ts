import * as THREE from "three";
import type { Point } from "./plan";

export interface Opening {
  at: Point;
  out: Point;
  half: number;
  low: number;
  high: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** One world behind some openings, and what fills them where it has nothing. */
export interface Look {
  seen: readonly { o: Opening; box: Box }[];
  back: THREE.Color;
  world: (eye: THREE.PerspectiveCamera) => void;
}
/** The first mark of an opening; the shadows of all worlds use 1. */
const MARK = 2,
  CLOSE = 0.5,
  POOL = 12;
const full = `out vec2 vNdc; void main() { vNdc = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(vNdc, 0.0, 1.0); }`;
const hole = `precision highp float; in vec2 vNdc; out vec4 paint; uniform vec3 uFrom; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uAhead; uniform vec3 uAt; uniform vec3 uOut; uniform vec3 uSide; uniform vec3 uSize; uniform vec2 uDepth;
void main() {
  vec3 way = uAhead + uRight * vNdc.x + uUp * vNdc.y; float t = dot(uAt - uFrom, uOut) / dot(way, uOut); vec3 hit = uFrom + way * t;
  if (t <= 0.0 || abs(dot(hit - uAt, uSide)) > uSize.x || hit.y < uSize.y || hit.y > uSize.z) discard;
  paint = vec4(0.0); gl_FragDepth = clamp(0.5 - 0.5 * uDepth.x + 0.5 * uDepth.y / t, 0.0, 1.0);
}`;
const fill = `precision highp float; in vec2 vNdc; out vec4 paint; uniform vec3 uTint; uniform float uFar; void main() { paint = vec4(uTint, 1.0); gl_FragDepth = uFar; }`;
const flat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters) =>
  new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: full,
    fragmentShader,
    uniforms,
    depthTest: true,
    stencilWrite: true,
    stencilRef: MARK,
    blending: THREE.NoBlending,
    ...more,
  });

/** Draws the world on the far side of a doorway into the picture that is already there. Both worlds share one set of coordinates, so the same eye serves both. */
export const portal = (renderer: THREE.WebGLRenderer) => {
  const scene = new THREE.Scene(),
    lens = new THREE.OrthographicCamera(),
    sheet = new THREE.BufferGeometry(),
    eye = new THREE.PerspectiveCamera(),
    size = new THREE.Vector2();
  sheet.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const add = (material: THREE.Material, order: number) => {
    const m = new THREE.Mesh(sheet, material);
    m.frustumCulled = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const eyes = {
      uFrom: { value: new THREE.Vector3() },
      uRight: { value: new THREE.Vector3() },
      uUp: { value: new THREE.Vector3() },
      uAhead: { value: new THREE.Vector3() },
      uDepth: { value: new THREE.Vector2() },
    },
    tint = { value: new THREE.Color() };
  const holes = Array.from({ length: POOL }, () => {
    const own = {
      ...eyes,
      uAt: { value: new THREE.Vector3() },
      uOut: { value: new THREE.Vector3() },
      uSide: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector3() },
    };
    return {
      own,
      mesh: add(
        flat(hole, own, {
          colorWrite: false,
          depthWrite: false,
          depthFunc: THREE.LessEqualDepth,
          stencilFunc: THREE.AlwaysStencilFunc,
          stencilZPass: THREE.ReplaceStencilOp,
        }),
        0,
      ),
    };
  });
  const fills = [
    add(
      flat(
        fill,
        { uTint: tint, uFar: { value: 0 } },
        { depthFunc: THREE.AlwaysDepth, stencilFunc: THREE.NotEqualStencilFunc, colorWrite: false },
      ),
      1,
    ),
    add(
      flat(
        fill,
        { uTint: tint, uFar: { value: 1 } },
        { depthFunc: THREE.AlwaysDepth, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp },
      ),
      2,
    ),
  ];
  const corner = new THREE.Vector4(),
    whole = new THREE.Matrix4(),
    plane = new THREE.Vector4(),
    turn = new THREE.Matrix3(),
    q = new THREE.Vector4();

  const boxOf = (camera: THREE.PerspectiveCamera, o: Opening): Box | null => {
    renderer.getDrawingBufferSize(size);
    whole.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let x0 = 1,
      x1 = -1,
      y0 = 1,
      y1 = -1,
      behind = 0;
    for (let k = 0; k < 4; k += 1) {
      const s = k & 1 ? o.half : -o.half,
        z = k & 2 ? o.high : o.low;
      corner.set(o.at[0] + o.out[1] * s, z, -(o.at[1] - o.out[0] * s), 1).applyMatrix4(whole);
      if (corner.w < camera.near) {
        behind += 1;
        continue;
      }
      const x = Math.max(-1, Math.min(1, corner.x / corner.w)),
        y = Math.max(-1, Math.min(1, corner.y / corner.w));
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    if (behind === 4) {
      const off = (camera.position.x - o.at[0]) * o.out[0] + (-camera.position.z - o.at[1]) * o.out[1];
      if (Math.abs(off) > CLOSE) return null;
    }
    if (behind) {
      x0 = y0 = -1;
      x1 = y1 = 1;
    }
    const x = Math.floor(((x0 + 1) / 2) * size.x),
      y = Math.floor(((y0 + 1) / 2) * size.y),
      w = Math.ceil(((x1 + 1) / 2) * size.x) - x,
      h = Math.ceil(((y1 + 1) / 2) * size.y) - y;
    return w > 1 && h > 1 ? { x, y, w, h } : null;
  };
  const clip = (o: Opening) => {
    const side = Math.sign((eye.position.x - o.at[0]) * o.out[0] + (-eye.position.z - o.at[1]) * o.out[1]),
      off = Math.abs((eye.position.x - o.at[0]) * o.out[0] + (-eye.position.z - o.at[1]) * o.out[1]);
    if (off < CLOSE) return;
    const n = new THREE.Vector3(-side * o.out[0], 0, side * o.out[1]).applyMatrix3(
        turn.setFromMatrix4(eye.matrixWorldInverse),
      ),
      e = eye.projectionMatrix.elements;
    plane.set(n.x, n.y, n.z, -off);
    q.set((Math.sign(plane.x) + e[8]) / e[0], (Math.sign(plane.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    plane.multiplyScalar(2 / plane.dot(q));
    e[2] = plane.x;
    e[6] = plane.y;
    e[10] = plane.z + 1;
    e[14] = plane.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  };
  const mark = (camera: THREE.PerspectiveCamera, list: readonly { o: Opening; ref: number }[]) => {
    const e = camera.matrixWorld.elements,
      p = camera.projectionMatrix.elements;
    eyes.uFrom.value.copy(camera.position);
    eyes.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(1 / p[0]);
    eyes.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(1 / p[5]);
    eyes.uAhead.value.set(-e[8], -e[9], -e[10]);
    eyes.uDepth.value.set(p[10], p[14]);
    holes.forEach(({ own, mesh }, k) => {
      mesh.visible = k < list.length;
      if (!mesh.visible) return;
      const { o, ref } = list[k];
      mesh.material.stencilRef = ref;
      own.uAt.value.set(o.at[0], 0, -o.at[1]);
      own.uAt.value.y = camera.position.y;
      own.uOut.value.set(o.out[0], 0, -o.out[1]);
      own.uSide.value.set(o.out[1], 0, o.out[0]);
      own.uSize.value.set(o.half, o.low, o.high);
    });
  };
  const round = (list: Look["seen"]): Box => {
    const x = Math.min(...list.map((l) => l.box.x)),
      y = Math.min(...list.map((l) => l.box.y));
    return {
      x,
      y,
      w: Math.max(...list.map((l) => l.box.x + l.box.w)) - x,
      h: Math.max(...list.map((l) => l.box.y + l.box.h)) - y,
    };
  };
  /** All openings are marked first, while the depth of the picture is whole: each world hides what is beside its own. */
  const draw = (camera: THREE.PerspectiveCamera, looks: readonly Look[], cut: boolean): void => {
    const ratio = renderer.getPixelRatio(),
      auto = renderer.autoClear,
      only = ({ x, y, w, h }: Box): void => {
        renderer.setScissor(x / ratio, y / ratio, w / ratio, h / ratio);
      };
    renderer.getDrawingBufferSize(size);
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    only(round(looks.flatMap((l) => l.seen)));
    renderer.clear(false, false, true);
    mark(
      camera,
      looks.flatMap(({ seen }, k) => seen.map(({ o }) => ({ o, ref: MARK + k }))),
    );
    for (const m of fills) m.visible = false;
    renderer.render(scene, lens);
    for (const { mesh } of holes) mesh.visible = false;
    for (const m of fills) m.visible = true;
    looks.forEach(({ seen, back, world }, k) => {
      const { x, y, w, h } = round(seen);
      only({ x, y, w, h });
      for (const m of fills) m.material.stencilRef = MARK + k;
      tint.value.copy(back);
      renderer.setViewport(0, 0, size.x / ratio, size.y / ratio);
      renderer.render(scene, lens);
      eye.copy(camera, false);
      eye.setViewOffset(size.x, size.y, x, size.y - y - h, w, h);
      eye.updateMatrixWorld();
      if (cut) clip(seen[0].o);
      renderer.setViewport(x / ratio, y / ratio, w / ratio, h / ratio);
      world(eye);
    });
    renderer.setViewport(0, 0, size.x / ratio, size.y / ratio);
    renderer.setScissorTest(false);
    renderer.autoClear = auto;
  };
  return { boxOf, draw, scene, lens };
};
export type Portal = ReturnType<typeof portal>;
