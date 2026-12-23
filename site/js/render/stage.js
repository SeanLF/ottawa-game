import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { float, pass, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { LightingSystem } from '../vendor/slop/lighting.js';
import { createPostProcessing } from '../vendor/slop/post-processing.js';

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

  const colour = pass(scene, cam);
  const plain = createPostProcessing(renderer, colour.getTextureNode(), vec4(0), float(1));
  const plainPipe = new THREE.RenderPipeline(renderer, plain.outputNode);
  let rich = null;
  let richPipe = null;
  let occlusion = null;
  let time = 'golden';
  let slow = 0;
  let frames = 0;
  const quality = { ultra: false, ratio: renderer.getPixelRatio(), density: phone ? 0.7 : 1, shadows: true };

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
    get frames() {
      return frames;
    },
    setUltra(on) {
      quality.ultra = on;
      quality.density = on ? 1.35 : phone ? 0.7 : 1;
      quality.ratio = Math.min(devicePixelRatio, on ? 1.6 : 1.5);
      renderer.setPixelRatio(quality.ratio);
      slow = 0;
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
    setNear(low) {
      const h = cam.position.y;
      const near = low ? 0.25 : Math.max(1.5, Math.min(12000, h * (h > 5000 ? 0.4 : 0.12)));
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
      if (dt <= (quality.ultra ? 0.0245 : 0.034) || frames <= 60) {
        slow = Math.max(0, slow - 0.5);
        return;
      }
      if (++slow <= 50) return;
      slow = 0;
      if (quality.ultra) stage.setUltra(false);
      else if (quality.ratio > 1.01) {
        quality.ratio = Math.max(1, quality.ratio - 0.35);
        renderer.setPixelRatio(quality.ratio);
      } else if (quality.density > 0.5) quality.density -= 0.25;
      else if (quality.shadows) {
        quality.shadows = false;
        light.sunLight.castShadow = false;
      }
    },
    resize() {
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    },
  };
  return stage;
}
