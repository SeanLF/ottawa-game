import { readFileSync } from "node:fs";
import { createServer, type Server, type ServerResponse } from "node:http";
import { stripTypeScriptTypes } from "node:module";

const code = stripTypeScriptTypes(
  readFileSync(new URL("../src/interface/browser-page/new-build-check.ts", import.meta.url), "utf8"),
);
let port = 0,
  mode = "ok",
  build = "a",
  lines = new Set<ServerResponse>();
const page =
  () => `<!doctype html><script type="module" src="/assets/index-${build}.js"></script><script type="module">import { upToDate } from "/news.js";
const mine = new Set([...document.querySelectorAll("script[src]")].map((e) => e.getAttribute("src"))); let line;
const listen = () => { line?.close(); line = new EventSource("http://localhost:${port}/news"); line.addEventListener("fresh", () => void check()); };
const check = upToDate({ mine, ask: async () => (await fetch("/", { cache: "no-store", signal: AbortSignal.timeout(4000) })).text(), reload: () => location.reload(), stillHere: () => { window.stop(); listen(); } }); listen(); setInterval(check, 5000); window.build = "${build}";</script>`;
createServer((q, r) => {
  if (!q.url) throw new Error("no url");
  if (q.url === "/news") {
    r.writeHead(200, { "content-type": "text/event-stream", "access-control-allow-origin": "*" }).write(
      "retry: 700\n\n",
    );
    lines.add(r);
    q.on("close", () => lines.delete(r));
    return;
  }
  if (q.url === "/news.js") {
    r.writeHead(200, { "content-type": "text/javascript" }).end(code);
    return;
  }
  if (q.url.startsWith("/assets/")) {
    r.writeHead(200, { "content-type": "text/javascript" }).end("");
    return;
  }
  if (q.url.startsWith("/set/")) {
    [, , mode, build] = q.url.split("/");
    r.end(String(lines.size));
    return;
  }
  if (q.url === "/fresh") {
    for (const l of lines) l.write("event: fresh\ndata: 1\n\n");
    r.end(String(lines.size));
    return;
  }
  const going = (q.headers.accept ?? "").includes("text/html");
  if (going && mode === "cut") {
    q.socket.destroy();
    return;
  }
  if (going && mode === "hang") return;
  if (going && mode === "slow") {
    setTimeout(() => r.writeHead(200, { "content-type": "text/html" }).end(page()), 3000);
    return;
  }
  r.writeHead(200, { "content-type": "text/html" }).end(page());
}).listen(0, "127.0.0.1", function (this: Server) {
  const address = this.address();
  if (!address || typeof address === "string") throw new Error("no address");
  port = address.port;
  console.log(port);
});
