if (import.meta.env.DEV) {
  const plain = window.fetch,
    checker = new Worker(new URL("./watch.worker.ts", import.meta.url), { type: "module" });
  checker.addEventListener("message", ({ data }: MessageEvent<string>) => {
    console.error(data);
  });
  window.fetch = async (...asked) => {
    const r = await plain(...asked);
    if (r.ok && r.headers.get("content-type")?.includes("json"))
      r.clone()
        .arrayBuffer()
        .then(
          (body) => {
            checker.postMessage({ path: new URL(r.url).pathname, body }, [body]);
          },
          () => undefined,
        );
    return r;
  };
}
