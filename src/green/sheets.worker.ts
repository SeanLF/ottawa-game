import { bleed, masked } from "./pixels";
import type { Page, Wanted } from "./sheets";

self.addEventListener("message", async ({ data: { size, tall = size, pages, edges } }: MessageEvent<Wanted>) => {
  const files = new Map<string, Promise<ImageBitmap>>(),
    pen = new OffscreenCanvas(size, tall).getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("no canvas in the worker");
  const open = (file: string) =>
    files.get(file) ??
    files
      .set(
        file,
        fetch(file).then(async (r) => {
          if (!r.ok) throw new Error(`${file} ${r.status}`);
          return createImageBitmap(await r.blob());
        }),
      )
      .get(file)!;
  const read = async (file: string, top = 0) => {
    const picture = await open(file);
    pen.clearRect(0, 0, size, tall);
    pen.drawImage(picture, 0, top, size, tall, 0, 0, size, tall);
    return pen.getImageData(0, 0, size, tall).data;
  };
  const page = async ({ file, top, mask }: Page) => {
    const d = await read(file, top);
    if (mask) masked(d, await read(mask));
    if (edges) bleed(d);
    return d;
  };
  try {
    for (const { file, mask } of pages) for (const f of mask ? [file, mask] : [file]) open(f).catch(() => undefined);
    const all = new Uint8Array(size * tall * 4 * pages.length);
    for (const [k, one] of pages.entries()) all.set(await page(one), k * size * tall * 4);
    postMessage(all, { transfer: [all.buffer] });
  } catch (e) {
    postMessage(String(e));
  }
});
