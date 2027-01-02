import { PUBLIC } from "../core/ways.ts";

let manifest: Promise<ReadonlySet<string>> | undefined;
const variants = (): Promise<ReadonlySet<string>> =>
  (manifest ??= fetch("/data/binary-gzip.json")
    .then(async (r) => new Set<string>(r.ok ? ((await r.json()) as string[]) : []))
    .catch(() => new Set<string>()));

const gzipOf = async (url: string): Promise<URL | null> => {
  if (!PUBLIC || typeof DecompressionStream !== "function") return null;
  const asset = new URL(url, location.href);
  if (asset.origin !== location.origin || !(await variants()).has(asset.pathname)) return null;
  asset.pathname += ".gz";
  return asset;
};

const expanded = async (file: URL): Promise<ArrayBuffer> => {
  const response = await fetch(file);
  if (!response.ok || !response.body) throw new Error(`${file.pathname} ${response.status}`);
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
};

export const bytesOf = async (url: string): Promise<ArrayBuffer> => {
  const gzip = await gzipOf(url);
  if (gzip) {
    try {
      return await expanded(gzip);
    } catch (e) {
      console.warn("the compressed file did not arrive", String(e));
    }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.arrayBuffer();
};

export const modelOf = async <T>(
  loader: { loadAsync: (url: string) => Promise<T>; parseAsync: (bytes: ArrayBuffer, base: string) => Promise<T> },
  url: string,
): Promise<T> => {
  const gzip = await gzipOf(url);
  if (gzip) {
    try {
      return await loader.parseAsync(await expanded(gzip), new URL(".", gzip).href);
    } catch (e) {
      console.warn("the compressed model did not arrive", String(e));
    }
  }
  return loader.loadAsync(url);
};
