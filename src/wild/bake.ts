import sharp from "sharp";
import { COATS, painted, SIZE } from "./coats.ts";

/** node src/wild/bake.ts public/wild/coats-5.webp: one picture with all coats, one under the other, in the order of coats.json. A changed coat gets a new file name, which goes into draw.ts. */
const [out] = process.argv.slice(2);
if (!out) throw new Error("say where to");
const all = Buffer.concat(COATS.map((coat) => Buffer.from(painted(coat).buffer)));
await sharp(all, { raw: { width: SIZE, height: SIZE * COATS.length, channels: 3 } })
  .webp({ quality: 88 })
  .toFile(out);
