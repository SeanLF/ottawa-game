import type * as THREE from "three";
import { float } from "three/tsl";
import { contacts } from "../../life/traffic/contact-shadows.ts";
import { fineCars } from "../../life/traffic/detailed-cars.ts";
import { packed, type Vehicle, type Yard } from "../../life/traffic/vehicle-renderer.ts";
import { coated, coatRow } from "../police/livery.ts";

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
