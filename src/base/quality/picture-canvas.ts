import { spare, tablet } from "./settings.ts";
import { inFours, shrunk } from "./size-caps.ts";

type Kind = keyof typeof tablet.hallPictures;
const kept = (wide: number, high: number, kind: Kind): [wide: number, high: number] =>
  spare ? inFours(...shrunk(wide, high, kind, tablet.hallPictures)) : [wide, high];

export const penFor = (canvas: HTMLCanvasElement, wide: number, high: number, kind: Kind): CanvasRenderingContext2D => {
  [canvas.width, canvas.height] = kept(wide, high, kind);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error(`no canvas for a ${kind}`);
  pen.scale(canvas.width / wide, canvas.height / high);
  return pen;
};

export const smaller = async (picture: ImageBitmap, kind: Kind): Promise<ImageBitmap> => {
  const [wide, high] = kept(picture.width, picture.height, kind);
  if (wide === picture.width && high === picture.height) return picture;
  const small = await createImageBitmap(picture, {
    resizeWidth: wide,
    resizeHeight: high,
    resizeQuality: "high",
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  picture.close();
  return small;
};
