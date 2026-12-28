import * as THREE from "three";
import type { WebGPURenderer } from "three/webgpu";

const OWN = new Set<PropertyKey>([
  "isWebGPURenderer",
  "hasFeature",
  "backend",
  "getPixelRatio",
  "setPixelRatio",
  "getSize",
  "setSize",
  "getDrawingBufferSize",
  "domElement",
  "dispose",
]);
const RAW = new Set<THREE.AnyPixelFormat>([THREE.RGBAIntegerFormat]);
export const frameOf = ({ render }: Pick<WebGPURenderer["info"], "render">) => ({
  get calls() {
    return render.drawCalls;
  },
  get triangles() {
    return render.triangles;
  },
});
const views = new WeakMap<THREE.WebGLRenderer, WebGPURenderer>();
export const nodesOf = (renderer: THREE.WebGLRenderer) => views.get(renderer);

export const standIn = (renderer: WebGPURenderer): THREE.WebGLRenderer => {
  const warned = new Set<PropertyKey>(),
    warn = (name: PropertyKey): void => {
      if (!import.meta.env?.DEV || warned.has(name)) return;
      warned.add(name);
      console.warn(`WebGPU stand-in skipped ${String(name)}`);
    },
    skipped = (name: string) => () => {
      warn(name);
      return Promise.resolve();
    },
    context = new Proxy(
      {},
      {
        get: (_, name) => () => {
          warn(name);
          return null;
        },
      },
    ),
    { info } = renderer,
    held: Record<PropertyKey, unknown> = {
      shadowMap: { enabled: true, autoUpdate: false, needsUpdate: true },
      debug: {},
      autoClear: true,
      coordinateSystem: 2000,
      capabilities: { reversedDepthBuffer: false },
      properties: { get: () => ({}) },
      extensions: {
        has: (name: string) =>
          name === "WEBGL_compressed_texture_astc" && renderer.hasFeature("texture-compression-astc"),
      },
      info: { render: frameOf(info), memory: info.memory, programs: [], reset: () => info.reset(), autoReset: false },
      getContext: () => context,
      getRenderTarget: () => null,
      getClearAlpha: () => 1,
      getClearColor: (to: THREE.Color) => to,
      getViewport: (to: THREE.Vector4) => to,
      initTexture: (t: THREE.Texture) => {
        if (!RAW.has(t.format)) renderer.initTexture(t);
      },
      compileAsync: skipped("compileAsync"),
      readRenderTargetPixelsAsync: skipped("readRenderTargetPixelsAsync"),
    };
  const view = new Proxy(renderer, {
    get: (real, name) => {
      if (name in held) return held[name];
      if (!OWN.has(name)) return name === "then" ? undefined : () => warn(name);
      const value: unknown = Reflect.get(real, name, real);
      return typeof value === "function" ? value.bind(real) : value;
    },
    set: (_, name, value) => {
      held[name] = value;
      return true;
    },
  }) as unknown as THREE.WebGLRenderer;
  views.set(view, renderer);
  return view;
};
