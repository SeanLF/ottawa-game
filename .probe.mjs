import { homedir } from "node:os";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

await MeshoptDecoder.ready;
const WORKSHOP = process.env.OTTAWA_WORKSHOP ?? join(homedir(), "Developer/ottawa-workshop"),
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }),
  D = join(WORKSHOP, "grow/page/models/folk/");
for (const f of process.argv.slice(2)) {
  const d = await io.read(D + f);
  const p = d.getRoot().listMeshes()[0].listPrimitives()[0],
    nd = d
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh()),
    a = p.getAttribute("POSITION"),
    s = nd.getScale(),
    t = nd.getTranslation(),
    w = [];
  for (let i = 0, q = []; i < a.getCount(); i++) {
    a.getElement(i, q);
    const c = q.map((x, k) => x * s[k] + t[k]);
    if (c[0] > 0.02 && c[1] < 0.42) w.push([...c]);
  }
  console.log(f, w.length);
  for (let y = 0; y < 0.42; y += 0.035) {
    const g = w.filter((c) => c[1] >= y - 0.002 && c[1] < y + 0.035);
    if (!g.length) continue;
    const r = (k) =>
      [Math.min(...g.map((c) => c[k])).toFixed(3), Math.max(...g.map((c) => c[k])).toFixed(3)].join("..");
    console.log(y.toFixed(3), g.length, "x", r(0), "z", r(2));
  }
  const line = (z0, z1) => {
    const g = w.filter((c) => c[1] < 0.07 && c[2] >= z0 && c[2] < z1);
    return g.length
      ? `${Math.min(...g.map((c) => c[0])).toFixed(3)}..${Math.max(...g.map((c) => c[0])).toFixed(3)} top ${Math.max(...g.map((c) => c[1])).toFixed(3)}`
      : "-";
  };
  for (let z = -0.12; z < 0.22; z += 0.04) console.log("z", z.toFixed(2), line(z, z + 0.04));
}
