import { layered } from "../asset-loading/astc.ts";
import { free } from "./free-after-upload.ts";
import type { Asked } from "./pixels.ts";

const pen = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
self.addEventListener("message", async ({ data: asked }: MessageEvent<Asked>) => {
  const { blob, size, flip, red, packed, most = Infinity, tall, mips, colour } = asked;
  try {
    if (!pen) throw new Error("no canvas in the worker");
    const picture = await createImageBitmap(blob, {
        imageOrientation: flip ? "flipY" : "from-image",
        ...(size && { resizeWidth: size, resizeHeight: size, resizeQuality: "medium" }),
      }),
      shrunk = picture.width === picture.height && picture.width > most,
      width = shrunk ? most : picture.width,
      height = shrunk ? most : picture.height;
    Object.assign(pen.canvas, { width, height });
    pen.imageSmoothingQuality = "high";
    pen.drawImage(picture, 0, 0, width, height);
    picture.close();
    const all = pen.getImageData(0, 0, width, height).data;
    if (packed) {
      const made = layered(new Uint8Array(all.buffer), width, height, tall ?? height, { colour, mips });
      postMessage(made, { transfer: made.map((l) => l.data.buffer) });
      return;
    }
    const data = red ? new Uint8Array(width * height) : new Uint8Array(all.buffer);
    if (red) {
      for (let k = 0; k < data.length; k += 1) data[k] = all[k * 4];
      free(all);
    }
    postMessage({ data, width, height }, { transfer: [data.buffer] });
  } catch (e) {
    postMessage(String(e));
  }
});
