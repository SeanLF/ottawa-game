import sharp from "sharp";
import { COATS, painted, SIZE } from "./coat-painting.ts";

const [out] = process.argv.slice(2);
if (!out) throw new Error("say where to");
const all = Buffer.concat(COATS.map((coat) => Buffer.from(painted(coat).buffer)));
await sharp(all, { raw: { width: SIZE, height: SIZE * COATS.length, channels: 3 } })
  .webp({ quality: 88 })
  .toFile(out);
