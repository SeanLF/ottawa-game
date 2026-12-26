import sharp from "sharp";
import { painted, SIZE } from "./coats.ts";
import { KINDS } from "./loft.ts";

/** node src/wild/bake.ts public/wild/coats-2.webp: one picture with the coats of all kinds, one under the other, in the order of shapes.json. A changed coat gets a new file name, which goes into draw.ts. */
const [out] = process.argv.slice(2);
if (!out) throw new Error("say where to");
const all = Buffer.concat(KINDS.map((kind) => Buffer.from(painted(kind).buffer)));
await sharp(all, { raw: { width: SIZE, height: SIZE * KINDS.length, channels: 3 } }).webp({ quality: 88 }).toFile(out);
