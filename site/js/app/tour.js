import * as THREE from 'three/webgpu';

const EYE = [
  [-2600, 900, -2900],
  [-900, 330, -900],
  [350, 190, -650],
  [1050, 160, 700],
  [1250, 150, 2300],
  [-300, 260, 4200],
  [-3000, 420, 7300],
  [-4900, 520, 11600],
  [900, 620, 10800],
  [4400, 480, 7300],
  [6200, 700, 1500],
  [6000, 750, -2600],
  [1500, 1000, -4900],
];
const LOOK = [
  [0, 0, 200],
  [0, 40, 60],
  [300, 20, 300],
  [1100, 0, 1700],
  [600, 0, 3200],
  [-1300, 0, 5200],
  [-4800, 60, 8800],
  [-3800, 0, 9000],
  [2900, 60, 8000],
  [3700, 40, 5000],
  [4100, 0, -1500],
  [3600, 0, -4600],
  [-1800, 0, -1500],
];
const curve = (points) =>
  new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    true,
  );

export function makeTour({ cam, flight }) {
  const eye = curve(EYE);
  const look = curve(LOOK);
  const tour = {
    fov: 42,
    at: 0,
    enter() {
      flight.cancel();
    },
    update(dt) {
      tour.at = (tour.at + dt / 110) % 1;
      eye.getPointAt(tour.at, cam.position);
      look.getPoint(eye.getUtoTmapping(tour.at), flight.aim);
      cam.lookAt(flight.aim);
    },
    get reach() {
      return cam.position.distanceTo(flight.aim);
    },
  };
  return tour;
}
