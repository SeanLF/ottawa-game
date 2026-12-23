import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { float, pass, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { countLate, giveUp, isLate } from '../core/quality.js';
import { LightingSystem } from '../vendor/slop/lighting.js';
import { createPostProcessing } from '../vendor/slop/post-processing.js';
import { SHADOW_LAYER } from './people.js';

export async function makeStage({ forceWebGL, phone, view }) {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  await renderer.init();
  view.append(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 5, 90000);
  const light = new LightingSystem(scene, renderer);
  light.sunLight.shadow.normalBias = 0.5;
  light.sunLight.shadow.bias = -0.0004;
  if (phone) light.sunLight.shadow.mapSize.set(1024, 1024);
  for (const cascade of [0, 1]) light.sunLight.shadow.getCamera(cascade).layers.enable(SHADOW_LAYER);

  const colour = pass(scene, cam);
  const plain = createPostProcessing(renderer, colour.getTextureNode(), vec4(0), float(1));
  const plainPipe = new THREE.RenderPipeline(renderer, plain.outputNode);
  let rich = null;
  let richPipe = null;
  let occlusion = null;
  let time = 'golden';
  let late = 0;
  let frames = 0;
  const quality = {
    ultra: false,
    chosen: false,
    ratio: renderer.getPixelRatio(),
    density: phone ? 0.7 : 1,
    shadows: true,
  };

  function makeRich() {
    const depth = colour.getTextureNode('depth');
    occlusion = ao(depth, null, cam);
    occlusion.resolutionScale = 0.5;
    const shade = denoise(occlusion.getTextureNode(), depth, null, cam);
    rich = createPostProcessing(renderer, colour.getTextureNode(), vec4(0), shade.r);
    rich.applyPreset(time);
    richPipe = new THREE.RenderPipeline(renderer, rich.outputNode);
  }

  const stage = {
    renderer,
    scene,
    cam,
    light,
    quality,
    onQuality: () => {},
    get webgpu() {
      return Boolean(renderer.backend.isWebGPUBackend);
    },
    get time() {
      return time;
    },
    get frames() {
      return frames;
    },
    setUltra(on, chosen = false) {
      quality.ultra = on;
      quality.chosen = on && chosen;
      quality.density = on ? 1.35 : phone ? 0.7 : 1;
      quality.ratio = Math.min(devicePixelRatio, on ? 1.6 : 1.5);
      renderer.setPixelRatio(quality.ratio);
      late = 0;
      if (on && !richPipe) makeRich();
      stage.onQuality();
    },
    startTime(preset) {
      time = preset;
      light.applyPreset(preset, true);
      plain.applyPreset(preset);
    },
    setTime(preset, seconds) {
      time = preset;
      light.transitionTo(preset, seconds);
      plain.transitionTo(preset, seconds);
      rich?.transitionTo(preset, seconds);
    },
    setNear(low, close = 0.25) {
      const h = cam.position.y;
      const near = low ? close : Math.max(1.5, Math.min(12000, h * (h > 5000 ? 0.4 : 0.12)));
      if (Math.abs(near - cam.near) <= near * 0.04) return;
      cam.near = near;
      cam.updateProjectionMatrix();
    },
    updateLight(reach, low) {
      const h = cam.position.y;
      light.shadowFar = Math.min(16000, Math.max(low ? 420 : 900, reach * 2.2 + 300));
      light.sunLight.shadow.normalBias = Math.min(4, Math.max(0.12, light.shadowFar / 2600));
      light.update(cam.position);
      if (light.uFogDensity) light.uFogDensity.value = light.state.fogDensity * (h > 6000 ? 0 : 0.3 * (1 - h / 6000));
      if (occlusion) occlusion.radius.value = Math.max(2, Math.min(60, reach * 0.012));
    },
    render(flat) {
      frames++;
      plain.update();
      rich?.update();
      (quality.ultra && richPipe && !flat ? richPipe : plainPipe).render();
    },
    easeOff(dt) {
      if (frames <= 60) return;
      const count = countLate(late, isLate(quality, dt));
      late = count.late;
      if (!count.act) return;
      const less = giveUp(quality);
      const dropped = quality.ultra && !less.ultra;
      if (less.ratio !== quality.ratio) renderer.setPixelRatio(less.ratio);
      light.sunLight.castShadow = less.shadows;
      Object.assign(quality, less);
      if (dropped) stage.onQuality();
    },
    resize() {
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    },
  };
  return stage;
}
