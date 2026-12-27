// @ts-nocheck
/** Roofs from OSM2World (MIT). grow/cache/parts/osm2world-core-web.mjs is https://osm2world.org/build/web/0.5.0-SNAPSHOT_2026-02-18/osm2world-core-web.mjs, sha256 7714acd3a2e187af9183b402e9d7874a787342fe235de502b98df76b6a6a59a5. It knows every roof shape of the map; it runs in Node, with a stand-in for the browser's request. Each part gets its number as the colour of its roof, so that the meshes that come back can be told apart. */
import http from "node:http";

const K = 111319.49,
  WALL = "#ffffff";
const colour = (n) => `#${(n + 1).toString(16).padStart(6, "0")}`,
  number = (c) => Math.round(c[0] * 255) * 65536 + Math.round(c[1] * 255) * 256 + Math.round(c[2] * 255) - 1;
globalThis.window ??= globalThis;
globalThis.XMLHttpRequest ??= class {
  open(_, url) {
    this.url = url;
  }
  setRequestHeader() {}
  overrideMimeType() {}
  getResponseHeader() {
    return null;
  }
  getAllResponseHeaders() {
    return "";
  }
  abort() {}
  send() {
    fetch(this.url).then(
      async (r) => {
        const b = await r.arrayBuffer();
        this.status = r.status;
        this.readyState = 4;
        this.response = this.responseType === "arraybuffer" ? b : new TextDecoder().decode(b);
        if (this.responseType !== "arraybuffer") this.responseText = this.response;
        this.onreadystatechange?.();
        this.onload?.();
      },
      () => this.onerror?.(),
    );
  }
};
export const roofsOf = async (tool, parts) => {
  const { O2WConverter, loadO2WConfig } = await import(tool),
    elements = [];
  let id = 0,
    x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  const way = (ring, tags) => {
    const nodes = ring.map(([x, y]) => {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      id += 1;
      elements.push({ type: "node", id, lat: y / K, lon: x / K });
      return id;
    });
    id += 1;
    elements.push({ type: "way", id, nodes: [...nodes, nodes[0]], ...(tags && { tags }) });
    return id;
  };
  parts.forEach((p, k) => {
    const tags = {
      building: "yes",
      height: String(p.high),
      "roof:shape": p.shape ?? "flat",
      "roof:colour": colour(k),
      "building:colour": WALL,
      ...(p.min && { min_height: String(p.min) }),
      ...(p.rise && { "roof:height": String(p.rise) }),
      ...(p.way !== undefined && { "roof:direction": String(p.way) }),
      ...(p.along && { "roof:orientation": p.along }),
    };
    if (!p.holes.length) {
      way(p.ring, tags);
      return;
    }
    const members = [p.ring, ...p.holes].map((r, n) => ({ type: "way", ref: way(r), role: n ? "inner" : "outer" }));
    id += 1;
    elements.push({ type: "relation", id, members, tags: { type: "multipolygon", ...tags } });
  });
  const style = http.createServer((_, r) => r.end("defaultLOD=3\n")).listen(0, "127.0.0.1");
  await new Promise((ok) => style.once("listening", ok));
  const config = await new Promise((ok, no) =>
    loadO2WConfig(`http://127.0.0.1:${style.address().port}/plain.properties`, { lod: "3" }, ok, no),
  );
  style.close();
  const meshes = await new Promise((ok, no) => {
    const c = new O2WConverter();
    c.setConfig(config);
    c.convertJson(JSON.stringify({ version: 0.6, elements }), ok, no);
  });
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    out = parts.map(() => []);
  for (const m of meshes) {
    const own = out[number(m.color())],
      at = m.positions(),
      index = m.indices();
    if (!own) continue;
    const corner = (k) => [at[k * 3] + cx, cy + at[k * 3 + 2], at[k * 3 + 1]];
    for (let k = 0; k < index.length; k += 3) own.push([corner(index[k]), corner(index[k + 1]), corner(index[k + 2])]);
  }
  const box = (l) => [0, 1].flatMap((q) => [Math.min, Math.max].map((f) => f(...l.map((p) => p[q]))));
  out.forEach((roof, k) => {
    const own = box(parts[k].ring),
      got = roof.length ? box(roof.flat()) : [];
    if (!roof.length || own.some((v, q) => Math.abs(v - got[q]) > 0.2))
      throw new Error(`the roof of part ${k} does not lie on its outline: ${own} is ${got}`);
  });
  return out;
};
