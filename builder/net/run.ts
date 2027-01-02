import { readFileSync, writeFileSync } from "node:fs";
import { initSync, JsStreetNetwork } from "osm2streets-js/osm2streets_js.js";

const [, , xml, out] = process.argv;
initSync(readFileSync(new URL("node_modules/osm2streets-js/osm2streets_js_bg.wasm", import.meta.url)));
console.log = () => {};
const net = new JsStreetNetwork(readFileSync(xml, "utf8"), "", {
  debug_each_step: false,
  dual_carriageway_experiment: false,
  sidepath_zipping_experiment: false,
  inferred_sidewalks: false,
  osm2lanes: false,
});
writeFileSync(out, JSON.stringify(JSON.parse(net.toJson())));
