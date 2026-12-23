import * as THREE from 'three/webgpu';
import { keep, kept } from './memory.js';
import { VOICES } from './voices.js';

const silent = navigator.webdriver;
const LOUD = 0.55;
const MOST = 16;
const FAR = 90;
const PLACE = { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 4, rolloffFactor: 1.3 };

export function makeSound(cam) {
  let on = kept('sound', true);
  let ear = null;
  let ends = [];
  const asked = {};

  function wake() {
    if (silent) return;
    if (!ear) {
      ear = new THREE.AudioListener();
      ear.gain.gain.value = 0;
      cam.add(ear);
    }
    if (ear.context.state === 'suspended') ear.context.resume();
    ear.setMasterVolume(on ? LOUD : 0);
  }
  for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, () => (ear ? null : wake()), { capture: true });

  return {
    asked,
    get on() {
      return on;
    },
    flip() {
      on = !on;
      keep('sound', on);
      wake();
    },
    play(name, at, { loud = 1, ...how } = {}) {
      asked[name] = (asked[name] ?? 0) + 1;
      if (!on || !ear || ear.context.state !== 'running') return;
      const audio = ear.context;
      const now = audio.currentTime;
      ends = ends.filter((end) => end > now);
      if (ends.length >= MOST) return;
      const level = new GainNode(audio, { gain: loud });
      if (at) {
        const { x, y = 1.5, z } = at;
        if (Math.hypot(x - cam.position.x, z - cam.position.z) > FAR) return;
        level.connect(new PannerNode(audio, { ...PLACE, positionX: x, positionY: y, positionZ: z })).connect(ear.gain);
      } else level.connect(ear.gain);
      ends.push(now + VOICES[name](audio, level, now, how));
    },
  };
}
