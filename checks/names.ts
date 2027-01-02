import { existsSync, readFileSync } from "node:fs";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { extname } from "node:path";

const [dir, door, back = "8318"] = process.argv.slice(2),
  KIND: Record<string, string> = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".wasm": "application/wasm",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".woff2": "font/woff2",
  };
let mode = "ok",
  build = "0";
const away = (q: IncomingMessage) => {
  if (!q.url) throw new Error("no url");
  return (
    q.method === "POST" &&
    (q.url === "/city" || q.url.startsWith("/city/shot/") || (mode === "refused" && q.url === "/city/hand"))
  );
};
const serve = (q: IncomingMessage, r: ServerResponse) => {
  if (!q.url) throw new Error("no url");
  if (q.url.startsWith("/set/")) {
    [, , mode, build] = q.url.split("/");
    r.end("ok");
    return;
  }
  if (q.url === "/before") {
    r.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>before</title>");
    return;
  }
  if (away(q)) {
    q.socket.destroy();
    return;
  }
  if (mode === "lost" && q.url.startsWith("/city/hand/")) return;
  if (mode === "stuck" && q.headers["sec-fetch-dest"] === "document") {
    if (!q.headers.host) throw new Error("no host");
    if (q.headers.host.startsWith("localhost")) return;
  }
  const { pathname } = new URL(q.url, "http://here");
  if (pathname === "/") {
    r.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" }).end(
      readFileSync(`${dir}/index.html`, "utf8").replace(/(\/assets\/index-[\w-]+\.js)"/, `$1?n=${build}"`),
    );
    return;
  }
  if (existsSync(dir + pathname)) {
    r.writeHead(200, { "content-type": KIND[extname(pathname)] ?? "application/octet-stream" }).end(
      readFileSync(dir + pathname),
    );
    return;
  }
  const ask = http.request(
    {
      host: "127.0.0.1",
      port: q.url.startsWith("/city") ? door : back,
      path: q.url,
      method: q.method,
      headers: q.headers,
    },
    (a) => {
      if (a.statusCode === undefined) throw new Error("no status");
      r.writeHead(a.statusCode, a.headers);
      a.pipe(r);
    },
  );
  ask.on("error", () => r.destroy());
  r.on("close", () => ask.destroy());
  q.pipe(ask);
};
const first = http.createServer(serve).listen(0, "127.0.0.1", () => {
  const address = first.address();
  if (!address || typeof address === "string") throw new Error("no address");
  const { port } = address;
  http.createServer(serve).listen(port, "::1", () => console.log(port));
});
