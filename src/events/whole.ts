import type * as THREE from "three";

/** The scene in which this group stands: its lights are there, and shaders are made for them. */
export const whole = (o: THREE.Object3D): THREE.Scene => (o.parent ? whole(o.parent) : (o as THREE.Scene));
