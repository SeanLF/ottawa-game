import type * as THREE from "three";
import { float } from "three/tsl";
import { coated, coatRow } from "../taking/livery.ts";
import { contacts } from "../../life/traffic/contact.ts";
import { fineCars } from "../../life/traffic/fine.ts";
import { packed, type Vehicle, type Yard } from "../../life/traffic/wheels.ts";

export const carBody = (scene: THREE.Scene, yard: Yard, make: Vehicle) => {
  const fine = fineCars(scene, yard, (code, plain, p, n, tone) =>
      coated(plain, coatRow(code, packed), p, n, tone, float(1)),
    ),
    contact = contacts(scene, 1);
  return {
    begin: (): void => {
      fine.restore();
      contact.begin();
    },
    end: (): void => {
      contact.end();
      fine.place();
    },
    touch: (place: THREE.Matrix4): void => {
      contact.put(place, make);
    },
  };
};
