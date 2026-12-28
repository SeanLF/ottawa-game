import { readFileSync } from "node:fs";
import sharp from "sharp";
import { CLOTH, type Cloth, cloths, cornerOf, FACE, sheetOf } from "./face.ts";
import { type Mascot, mascots } from "./mascots.ts";

interface Crew extends Mascot {
  id: keyof typeof mascots;
  big: string[];
  side: string;
  plan: "beside" | "over" | "tall";
  behind: "main" | "more" | "ink" | "pale";
  font: string;
  says: string[][];
}
interface Menu {
  says: string;
  line: string[];
  price: number;
}
const [out] = process.argv.slice(2),
  {
    crews,
    prices,
    prizes,
    towns,
    years,
  }: {
    crews: Crew[];
    prices: Menu[];
    prizes: string[];
    towns: string[];
    years: [number, number];
  } = JSON.parse(readFileSync(new URL("./crews.json", import.meta.url), "utf8")),
  S = FACE.dots,
  STAR = "M0 -10 L2.9 -3.6 L9.6 -3 L4.6 1.6 L6 8.2 L0 4.7 L-6 8.2 L-4.6 1.6 L-9.6 -3 L-2.9 -3.6 Z";
const MEDAL: Record<number, [string, string]> = {
    1: ["#e8b530", "#a8761a"],
    2: ["#c9cdd1", "#7d858c"],
    3: ["#c5824a", "#7d4a22"],
  },
  dice = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647,
  sizes = new Map<string, number>(),
  plain = (t: string): string => t.replaceAll("&amp;", "&");
const sized = async (text: string, font: string): Promise<number> => {
  const key = `${font} ${text}`,
    had = sizes.get(key);
  if (had) return had;
  const { info } = await sharp({ text: { text, font: `${font} 100`, dpi: 72, rgba: true } })
    .png()
    .toBuffer({ resolveWithObject: true });
  sizes.set(key, info.width);
  return info.width;
};
const CAPITAL: Record<string, number> = { Anton: 0.86, "Alfa Slab One": 0.7, "Lilita One": 0.69 };
const fitted = async (
  lines: string[],
  [x, y, w, h]: number[],
  font: string,
  colour: string,
  { full = false, ink = "", gap = 0.22 }: { full?: boolean; ink?: string; gap?: number } = {},
): Promise<string> => {
  const wide = await Promise.all(lines.map((t) => sized(t, font))),
    cap = CAPITAL[font],
    own = wide.map((n) => (full ? (w / n) * 100 : (w / Math.max(...wide)) * 100)),
    tall =
      own.reduce((s, z) => s + z * cap, 0) +
      gap * cap * (own.reduce((s, z) => s + z, 0) / own.length) * (lines.length - 1),
    k = Math.min(1, h / tall),
    mean = gap * cap * (own.reduce((s, z) => s + z, 0) / own.length) * k;
  let at = y + (h - tall * k) / 2;
  return lines
    .map((t, n) => {
      const size = own[n] * k;
      at += size * cap;
      const line = `<text x="${(x + w / 2).toFixed(1)}" y="${at.toFixed(1)}" font-family="${font}" font-size="${size.toFixed(1)}" text-anchor="middle" fill="${colour}"${ink ? ` stroke="${ink}" stroke-width="${(size * 0.09).toFixed(1)}" stroke-linejoin="round" paint-order="stroke"` : ""}>${t}</text>`;
      at += mean;
      return line;
    })
    .join("");
};
const medal = async (place: number, x: number, y: number, r: number, font: string): Promise<string> => {
  const [face, edge] = MEDAL[place],
    teeth = Array.from({ length: 36 }, (_, k) => {
      const a = (k / 36) * Math.PI * 2,
        q = k % 2 ? r : r * 0.9;
      return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`;
    }).join(" L"),
    tail = place === 1 ? "#a8242c" : place === 2 ? "#1f5f94" : "#2d6b45";
  return `<path d="M${x - r * 0.55} ${y + r * 0.6} L${x - r * 0.75} ${y + r * 1.95} L${x - r * 0.32} ${y + r * 1.62} L${x} ${y + r * 1.9} L${x} ${y + r * 0.6} Z M${x + r * 0.55} ${y + r * 0.6} L${x + r * 0.75} ${y + r * 1.95} L${x + r * 0.32} ${y + r * 1.62} L${x} ${y + r * 1.9} L${x} ${y + r * 0.6} Z" fill="${tail}"/><path d="M${teeth} Z" fill="${face}" stroke="${edge}" stroke-width="${r * 0.07}"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="none" stroke="${edge}" stroke-width="${r * 0.07}"/>${await fitted([String(place)], [x - r * 0.3, y - r * 0.42, r * 0.6, r * 0.84], font, edge)}`;
};
const star = (x: number, y: number, r: number, colour: string): string =>
  `<path d="${STAR}" transform="translate(${x} ${y}) scale(${r / 10})" fill="${colour}"/>`;
const front = async (crew: Crew, k: number): Promise<string> => {
  const { ink, main, more, pale, font, plan } = crew,
    [ox, oy] = cornerOf(k),
    roll = dice(97 + k * 7919),
    beast = mascots[crew.id](crew),
    parts: string[] = [],
    from = Math.floor(roll() * towns.length),
    won: [string, string, number, number][] = [];
  for (let n = 0; n < 40; n += 1)
    won.push([
      towns[(from + n * 5) % towns.length],
      prizes[(n + k * 3) % prizes.length],
      n < 3 ? 1 : [1, 1, 2, 1, 3, 1, 2][Math.floor(roll() * 7)],
      years[0] + Math.floor(roll() * (years[1] - years[0] + 1)),
    ]);
  let medals = 0;
  const put = async ({ sort, at, nth }: Cloth) => {
    const [x, y, w, h] = at.map((v, n) => v * S + (n === 0 ? ox : n === 1 ? oy : 0)),
      tones = [
        [main, pale],
        [more, pale],
        [pale, main],
        [main, pale],
        [ink, pale],
        [more, pale],
      ],
      inside = (a: number, b = a): number[] => [x + a * S, y + b * S, w - 2 * a * S, h - 2 * b * S];
    let [ground, tone] = tones[(nth * 2 + (sort === "tall" ? 1 : 0) + k) % tones.length],
      body = "";
    if (sort === "side") {
      [ground, tone] = [nth ? more : main, pale];
      const turned = [0, 0, h - 0.3 * S, w - 0.22 * S];
      body = `<g transform="translate(${nth ? x + w - 0.11 * S : x + 0.11 * S} ${nth ? y + 0.15 * S : y + h - 0.15 * S}) rotate(${nth ? 90 : -90})">${await fitted([crew.side], turned, font, tone)}</g>`;
    } else if (sort === "strip") {
      [ground, tone] = [pale, nth ? more : main];
      const words = nth ? "BEST SAUCE" : "BEST RIBS",
        n = Math.floor((w / S) * 2.6),
        wide = await sized(words, font),
        tall = Math.min(h * 0.62, (w * 0.7 * 100 * CAPITAL[font]) / wide),
        long = (wide / 100) * (tall / CAPITAL[font]),
        side = (w - long) / 2 - 0.12 * S;
      body = `${await fitted([words], [x + (w - long) / 2, y + (h - tall) / 2, long, tall], font, tone)}${Array.from({ length: Math.max(1, Math.floor(n / 4)) }, (_, q, many = Math.max(1, Math.floor(n / 4))) => [x + 0.06 * S + (side * (q + 0.5)) / many, x + w - 0.06 * S - (side * (q + 0.5)) / many].map((a) => star(a, y + h / 2, h * 0.24, nth ? main : more)).join("")).join("")}`;
    } else if (sort === "name") {
      [ground, tone] = [main, pale];
      body = await fitted(crew.big, inside(0.16, 0.14), font, pale, { full: plan !== "over", ink, gap: 0.26 });
    } else if (sort === "beast") {
      ground = crew[crew.behind];
      const size = Math.min(w, h) - 0.16 * S;
      body = `<g transform="translate(${x + (w - size) / 2} ${y + (h - size) / 2}) scale(${size / 200})">${beast}</g>`;
    } else if (sort === "price") {
      const { says, line, price } = prices[nth % prices.length];
      [ground, tone] = [nth % 2 ? main : more, pale];
      body = `<rect x="${x + 0.05 * S}" y="${y + 0.05 * S}" width="${w - 0.1 * S}" height="${h * 0.24}" fill="${pale}"/>${await fitted([says], [x + 0.12 * S, y + 0.05 * S + h * 0.05, w - 0.24 * S, h * 0.14], font, ink)}${await fitted(line, [x + 0.12 * S, y + h * 0.36, w - 0.24 * S, h * 0.24], font, tone)}<rect x="${x + 0.05 * S}" y="${y + h * 0.66}" width="${w - 0.1 * S}" height="${h * 0.34 - 0.05 * S}" fill="${pale}"/>${await fitted([`$${price}`], [x + 0.14 * S, y + h * 0.7, w - 0.28 * S, h * 0.22], font, ground)}`;
    } else if (sort === "joke") {
      [ground, tone] = [nth ? ink : pale, nth ? pale : ink];
      body = await fitted(crew.says[nth % crew.says.length], inside(0.14, 0.1), font, tone);
    } else {
      const [town, prize, place, year] = won[medals++];
      if (sort === "wide") {
        const r = h * 0.27,
          left = nth % 2 === 0,
          mx = left ? x + w - r * 1.45 : x + r * 1.45,
          box = [left ? x + 0.1 * S : x + r * 2.8, y + 0.09 * S, w - r * 2.9 - 0.1 * S, h - 0.18 * S];
        body = `${await fitted([prize, `${town} ${year}`], box, font, tone, { full: true, gap: 0.3 })}${await medal(place, mx, y + h * 0.38, r, font)}`;
      } else {
        const r = Math.min(w * 0.26, h * 0.145);
        body = `${await fitted(
          [
            ...prize.split(" ").reduce<string[]>((all, q) => {
              if (all.length && (all.at(-1) + q).length < 8) all[all.length - 1] = `${all.at(-1)} ${q}`;
              else all.push(q);
              return all;
            }, []),
            ...(town.length > 10 ? town.split(/(?<=[-.]) ?| (?=\S+$)/) : [town]),
            String(year),
          ],
          [x + 0.1 * S, y + 0.09 * S, w - 0.2 * S, h * 0.48],
          font,
          tone,
          { gap: 0.26 },
        )}${await medal(place, x + w / 2, y + h * 0.71, r, font)}`;
      }
    }
    const hem = 0.028 * S,
      eyes = [0.05, Math.max(0.05, w / S - 0.05)]
        .flatMap((a) =>
          [0.05, h / S - 0.05].map(
            (b) => `<circle cx="${x + a * S}" cy="${y + b * S}" r="${0.018 * S}" fill="#8d9296"/>`,
          ),
        )
        .join("");
    parts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${0.02 * S}" fill="${ground}"/>${body}<rect x="${x + hem}" y="${y + hem}" width="${w - 2 * hem}" height="${h - 2 * hem}" fill="none" stroke="#000" stroke-opacity="0.16" stroke-width="2"/>${eyes}`,
    );
  };
  for (const c of cloths(plan)) await put(c);
  const [x, y, w, h] = [CLOTH[0] * S + ox, CLOTH[1] * S + oy, CLOTH[2] * S, CLOTH[3] * S],
    size = h * 0.96;
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${crew[crew.behind]}"/>${[0.25, 0.75].map((u) => `<g transform="translate(${x + w * u - size / 2} ${y + h * 0.02}) scale(${size / 200})">${beast}</g>`).join("")}`,
  );
  return parts.join("");
};
const { wide, tall } = sheetOf(crews.length),
  svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}">${(await Promise.all(crews.map(front))).join("")}</svg>`;
const { size } = await sharp(Buffer.from(svg), { limitInputPixels: false }).png().toFile(out);
console.log(
  `${wide} x ${tall}`,
  `${(size / 1e3).toFixed(0)} KB`,
  [...new Set([...sizes.keys()].map(plain))].length,
  "lines",
);
