import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createServer as serve } from "vite";

const at = async (server: Server): Promise<number> => {
  await new Promise<void>((done) => {
    server.listen(0, "127.0.0.1", done);
  });
  return (server.address() as AddressInfo).port;
};
test("when the door stops, the page's line ends too, so the page asks again", async () => {
  const door = createServer((_, to) => {
      to.writeHead(200, { "content-type": "text/event-stream" }).write("event: city\ndata: {}\n\n");
    }),
    spare = createServer();
  process.env.DOOR = `http://127.0.0.1:${await at(door)}`;
  process.env.PORT = String(await at(spare));
  spare.close();
  const page = await serve({
    logLevel: "silent",
    optimizeDeps: { noDiscovery: true, include: [] },
    cacheDir: ".vite/test",
    server: { hmr: false, watch: null },
  });
  try {
    await page.listen();
    const { body } = await fetch(`http://127.0.0.1:${process.env.PORT}/city/news`, {
        signal: AbortSignal.timeout(3000),
      }),
      line = body?.getReader();
    assert.equal((await line?.read())?.done, false);
    door.closeAllConnections();
    await assert.rejects(
      async () => {
        while (!(await line?.read())?.done);
        throw new Error("ended");
      },
      ({ name }: Error) => name !== "TimeoutError",
      "the line stayed open",
    );
  } finally {
    await page.close();
    door.close();
  }
});
