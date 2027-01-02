import type * as THREE from "three";

export const whole = (o: THREE.Object3D): THREE.Scene => (o.parent ? whole(o.parent) : (o as THREE.Scene));
