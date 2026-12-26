import { writeFileSync } from "node:fs";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((value) => { this.result = value; this.onloadend(); });
  }
};

const goose = new T.Group(), ball = new T.SphereGeometry(1, 16, 10);
let faces = 0;
const group = (parent, name, x, y, z) => {
  const node = new T.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
};
const shape = (parent, colour, x, y, z, w, h, d) => {
  const mesh = new T.Mesh(ball, new T.MeshStandardMaterial({ color: colour, roughness: 0.85 }));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  faces += ball.index.count / 3;
  return mesh;
};
const black = 0x242329, white = 0xf5edda, body = group(goose, "body", 0, 0.35, 0), neck = group(body, "neck", 0, 0.06, 0.2);
shape(body, 0x867058, 0, 0, 0, 0.22, 0.225, 0.39);
shape(body, 0xaa967d, 0, -0.025, 0.17, 0.175, 0.17, 0.255);
shape(body, 0x493d35, 0, 0.035, -0.31, 0.13, 0.085, 0.17).rotation.x = 0.22;
shape(neck, black, 0, 0.22, 0.04, 0.065, 0.29, 0.075).rotation.x = 0.15;
shape(neck, black, 0, 0.505, 0.085, 0.082, 0.082, 0.118);
shape(neck, white, 0, 0.468, 0.105, 0.084, 0.035, 0.065);
shape(neck, black, 0, 0.484, 0.195, 0.049, 0.027, 0.09).rotation.x = 0.14;
for (const [side, suffix] of [[-1, "L"], [1, "R"]]) {
  shape(neck, 0x0b0b0b, side * 0.074, 0.533, 0.138, 0.013, 0.014, 0.013);
  const wing = group(body, `wing${suffix}`, side * 0.14, 0.075, 0.085);
  shape(wing, 0x655343, side * 0.038, 0, -0.125, 0.082, 0.113, 0.277);
  shape(wing, 0x494039, side * 0.045, -0.026, -0.21, 0.061, 0.056, 0.207);
  const foot = group(goose, `foot${suffix}`, side * 0.097, 0.142, -0.03);
  shape(foot, black, 0, -0.045, 0, 0.022, 0.082, 0.023);
  shape(foot, black, 0, -0.119, 0.045, 0.061, 0.023, 0.098);
}
if (faces >= 6000) throw new Error(`${faces} triangles`);
writeFileSync(process.argv[2], Buffer.from(await new GLTFExporter().parseAsync(goose, { binary: true })), { flag: "wx" });
console.log(`${faces} triangles`);
