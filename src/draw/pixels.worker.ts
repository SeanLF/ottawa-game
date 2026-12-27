import { free } from "./onecopy";
import { levels } from "../packed/astc";
import type { Asked } from "./pixels";

const pen = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
self.addEventListener("message", async ({ data: { blob, size, flip, red, packed } }: MessageEvent<Asked>) => {
  try {
    if (!pen) throw new Error("no canvas in the worker");
    const picture = await createImageBitmap(blob, {
        imageOrientation: flip ? "flipY" : "from-image",
        ...(size && { resizeWidth: size, resizeHeight: size, resizeQuality: "medium" }),
      }),
      { width, height } = picture;
    Object.assign(pen.canvas, { width, height });
    pen.drawImage(picture, 0, 0);
    picture.close();
    const all = pen.getImageData(0, 0, width, height).data;
    if (packed) {
      const made = levels(new Uint8Array(all.buffer), width, height);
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
