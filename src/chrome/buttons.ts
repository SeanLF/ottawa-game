/** The buttons of a controller, drawn here as one family: a solid shape with its sign cut out, because a thin ring gets lost on a moving city. They go by the names of src/controls/family.ts. */
const KEY = /^([lrz][lrbt12]?)\.button\.rounded(top|bottom)\.horizontal$/, STICK = /^([lr])\.joystick(\.press\.down)?$/, CROSS = /^dpad(?:\.(up|right|down|left)\.filled)?$/, LETTER = /^([abxy])\.circle$/;
const TURN = { up: 0, right: 90, down: 180, left: 270 }, CUT = 'fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';
const word = (says: string, size: number, y = 12): string => `<text x="12" y="${y}" dy=".355em" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${size}">${says.toUpperCase()}</text>`;
const DISC = '<circle cx="12" cy="12" r="11.5"/>';
const cut = (body: string, sign: string): string => `<mask id="m"><g fill="#fff">${body}</g>${sign}</mask><path d="M0 0h24v24H0z" mask="url(#m)"/>`;
const SIGNS: Record<string, string> = {
  "xmark.circle": `<path d="M7.6 7.6l8.8 8.8M16.4 7.6l-8.8 8.8" ${CUT}/>`, "circle.circle": `<circle cx="12" cy="12" r="5.3" ${CUT}/>`,
  "square.circle": `<path d="M7.3 7.3h9.4v9.4H7.3z" ${CUT}/>`, "triangle.circle": `<path d="M12 5.9l5.6 9.5H6.4z" ${CUT}/>`,
  "line.3.horizontal.circle": `<path d="M7 7.8h10M7 12h10M7 16.2h10" ${CUT}/>`, "minus.circle": `<path d="M6.8 12h10.4" ${CUT}/>`, "plus.circle": `<path d="M6.8 12h10.4M12 6.8v10.4" ${CUT}/>`,
  "rectangle.on.rectangle.circle": `<path d="M9.8 7h7.2v6.4M7 10.2h7V17H7z" ${CUT}/>`,
  "rectangle.on.rectangle.button.angledtop.vertical.left": `<path d="M12 6v3.2M6.6 9.4l2.4 2M17.4 9.4l-2.4 2M8.6 16.4h6.8" ${CUT}/>`,
};
const ARM = "M8.2 2.6A1.6 1.6 0 0 1 9.8 1h4.4a1.6 1.6 0 0 1 1.6 1.6V8.2L12 12 8.2 8.2z";
const TICK = "M12 .3l2.7 2.9H9.3z";
const turned = (path: string, by: number, more = ""): string => `<path d="${path}" transform="rotate(${by} 12 12)" ${more}/>`;
/** The inside of the picture, on a field of 24 by 24, or null when this is no button. */
export const buttonOf = (name: string): string | null => {
  const [, key, side] = KEY.exec(name) ?? [], [stick, hand, down] = STICK.exec(name) ?? [], [cross, arm] = CROSS.exec(name) ?? [], letter = LETTER.exec(name)?.[1];
  if (letter) return cut(DISC, word(letter, 15.5));
  if (SIGNS[name]) return cut(DISC, SIGNS[name]);
  if (key) return cut(`<path d="${side === "top" ? "M.5 19.5V11a6.5 6.5 0 0 1 6.5-6.5h10a6.5 6.5 0 0 1 6.5 6.5v6.5a2 2 0 0 1-2 2h-19a2 2 0 0 1-2-2z" : "M2.5 4.5h19a2 2 0 0 1 2 2V13a6.5 6.5 0 0 1-6.5 6.5H7A6.5 6.5 0 0 1 .5 13V6.5a2 2 0 0 1 2-2z"}"/>`, word(key, 11.5));
  if (stick) return down ? cut('<circle cx="12" cy="15.3" r="8.4"/><path d="M8.2 .3h7.6L12 5.4z"/>', word(hand, 12.5, 15.3)) : cut(`<circle cx="12" cy="12" r="8"/>${Object.values(TURN).map((by) => turned(TICK, by)).join("")}`, word(hand, 12));
  if (cross && !arm) return '<path d="M9.8 1h4.4a1.6 1.6 0 0 1 1.6 1.6v5.6h5.6A1.6 1.6 0 0 1 23 9.8v4.4a1.6 1.6 0 0 1-1.6 1.6h-5.6v5.6a1.6 1.6 0 0 1-1.6 1.6H9.8a1.6 1.6 0 0 1-1.6-1.6v-5.6H2.6A1.6 1.6 0 0 1 1 14.2V9.8a1.6 1.6 0 0 1 1.6-1.6h5.6V2.6A1.6 1.6 0 0 1 9.8 1z"/>';
  if (cross) return Object.entries(TURN).map(([way, by]) => turned(ARM, by, arm !== way ? 'opacity=".38"' : "")).join("");
  return null;
};
