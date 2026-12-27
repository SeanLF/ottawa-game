import * as THREE from "three";

const COATS = ["#0f6f78", "#c2452d", "#22407a", "#e0a526", "#2f6b45", "#7a3458", "#d9743a"].map(
    (c) => new THREE.Color(c),
  ),
  GREENS = ["#5f8a3a", "#c08a2e", "#3f7d6a", "#b5653a"].map((c) => new THREE.Color(c));
/** The paint of a plane, from its own number between 0 and 1. */
export const colourOf = (own: number, dream: boolean): THREE.Color => {
  const tones = dream ? GREENS : COATS;
  return tones[Math.floor(own * tones.length) % tones.length];
};
