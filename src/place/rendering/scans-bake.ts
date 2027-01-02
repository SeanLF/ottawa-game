import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import sharp from "sharp";

const ktx = process.argv[2],
  from = "src/place/rendering/scans",
  to = `${from}/small`;
if (!ktx) throw new Error("node src/place/rendering/scans-bake.ts <ktx>");
mkdirSync(to, { recursive: true });
const work = mkdtempSync(`${tmpdir()}/scans-bake-`);
try {
  for (const file of readdirSync(from)
    .filter((f) => f.endsWith(".webp"))
    .sort()) {
    const name = file.slice(0, -".webp".length),
      src = `${from}/${file}`,
      { width = 0, height = 0 } = await sharp(src).metadata();
    if (width !== height || width <= 512) continue;
    const png = `${work}/${name}.png`;
    await sharp(src).resize(512, 512, { kernel: "lanczos3" }).ensureAlpha().png().toFile(png);
    const colour = name.endsWith("-c");
    execFileSync(ktx, [
      "create",
      "--format",
      colour ? "R8G8B8A8_SRGB" : "R8G8B8A8_UNORM",
      "--assign-tf",
      colour ? "srgb" : "linear",
      "--assign-primaries",
      "bt709",
      "--generate-mipmap",
      "--encode",
      "uastc",
      "--uastc-quality",
      "2",
      "--zstd",
      "18",
      png,
      `${to}/${name}.ktx2`,
    ]);
    console.log(name);
  }
} finally {
  rmSync(work, { recursive: true });
}
