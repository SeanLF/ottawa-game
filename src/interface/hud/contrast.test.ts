import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Color, SRGBColorSpace } from "three";

const css = readFileSync(new URL("../browser-page/hud-mount.css", import.meta.url), "utf8"),
  read = (block = "") =>
    Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{3,8});/g)].map(([, name, value]) => [name, value]));
const light = read(/\n:root \{([\s\S]*?)\n\}/.exec(css)?.[1]),
  dark = { ...light, ...read(/prefers-color-scheme: dark\) \{\s*:root \{([\s\S]*?)\n {2}\}/.exec(css)?.[1]) };
type Shade = [r: number, g: number, b: number, a: number];
const shade = (hex: string): Shade => {
  const c = new Color(hex.slice(0, hex.length > 7 ? 7 : undefined)).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  return [c.r, c.g, c.b, hex.length > 7 ? Number.parseInt(hex.slice(7), 16) / 255 : 1];
};
const over = ([r, g, b, a]: Shade, [x, y, z]: Shade): Shade => [
  r * a + x * (1 - a),
  g * a + y * (1 - a),
  b * a + z * (1 - a),
  1,
];
const bright = ([r, g, b]: Shade) => {
  const c = new Color().setRGB(r, g, b, SRGBColorSpace);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
const contrast = (a: Shade, b: Shade) => {
  const [low, high] = [bright(a), bright(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};
const WHITE: Shade = [1, 1, 1, 1],
  BLACK: Shade = [0, 0, 0, 1];
for (const [look, all] of Object.entries({ light, dark })) {
  const of = (name: string) => shade(all[name] ?? assert.fail(`no --${name}`)),
    least = (front: Shade, backs: Shade[]) => Math.min(...backs.map((b) => contrast(over(front, b), b)));
  const scene = [WHITE, BLACK],
    sheets = ["card", "popover"].flatMap((n) => scene.map((s) => over(of(n), s))),
    wells = sheets.map((s) => over(of("muted"), s)),
    solid = (...names: string[]) => names.map(of);
  const rows: [says: string, front: Shade, backs: Shade[], least: number][] = [
    ["text", of("foreground"), [...sheets, ...wells, ...solid("raised", "hover", "pressed", "background")], 4.5],
    ["quiet text", of("muted-foreground"), [...sheets, ...wells], 4.5],
    ["a warning", of("destructive"), sheets, 4.5],
    ["text on the highlight", WHITE, solid("ring"), 4.5],
    ["the blue of an icon", of("tint"), [...sheets, ...solid("hover")], 3],
    ["the compass", of("compass"), [...sheets, ...solid("hover")], 3],
    ...["snowflake", "blossom", "sunny", "leaf", "moon"].map((n): [string, Shade, Shade[], number] => [
      `the ${n} on its knob`,
      of(n),
      solid("knob"),
      3,
    ]),
  ];
  for (const [says, front, backs, want] of rows)
    test(`${look}: ${says} can be read on every surface, whatever the city behind it`, () => {
      const now = least(front, backs);
      assert.ok(now >= want, `${now.toFixed(2)}, not ${want}`);
    });
}
test("in the dark a switch that is off shows where its knob is", () => {
  const back = over(shade(dark.popover), WHITE);
  assert.ok(contrast(shade(dark.knob), over(shade(dark.input), back)) >= 3);
});
for (const [name, block] of Object.entries({ menu: /\n\.menu \{([\s\S]*?)\n\}/, lit: /\n\.lit \{([\s\S]*?)\n\}/ }))
  test(`${name}: its panels are its own, so its text can be read on them in light and in dark`, () => {
    const own = read(block.exec(css)?.[1]);
    for (const panel of ["card", "popover", "background"])
      for (const text of ["foreground", "muted-foreground"]) {
        const now = contrast(shade(own[text]), shade(own[panel] ?? assert.fail(`no --${panel}`)));
        assert.ok(now >= 4.5, `${text} on ${panel}: ${now.toFixed(2)}`);
      }
  });
