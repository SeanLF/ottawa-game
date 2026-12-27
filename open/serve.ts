/** Serves dist-public the way the host does, to look at it before it is published: node open/serve.ts [port]. Without a port it takes a free one and says which. */
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import compression from "compression";
import sirv from "sirv";
import { headersFor, rulesOf } from "./headers.ts";

const out = join(import.meta.dirname, "../dist-public"),
  list = join(out, "_headers");
if (!existsSync(list)) throw new Error("dist-public is not packed yet, see open/pack.ts");
const rules = rulesOf(readFileSync(list, "utf8")),
  files = sirv(out, { etag: true, extensions: ["html"] }),
  packed = compression({
    filter: (request, response) =>
      !/\.(?:glb|bones|pose)(?:\?|$)/.test(request.url ?? "") && compression.filter(request, response),
  }) as unknown as typeof files;
const server = createServer((from, to) => {
  const path = decodeURIComponent((from.url ?? "/").split("?")[0]);
  for (const [name, value] of headersFor(rules, path)) to.setHeader(name, value);
  packed(from, to, () => {
    files(from, to, () => {
      to.writeHead(404).end();
    });
  });
});
server.listen({ host: "127.0.0.1", port: Number(process.argv[2] ?? 0) }, () => {
  console.log(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});
