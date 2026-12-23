/** @typedef {[start: number, length: number]} At */
/** @typedef {{ rows: number, fps: number, stride: number, turns: At, pelvis: At, extra?: At }} PackedClip */
/**
 * @typedef {{
 *   kind: 'woman' | 'man' | 'girl' | 'boy', old: boolean, with: 'chair' | 'cane' | null, cover: boolean, bare: boolean,
 *   hair: string[], skin: number[], tall: number, seat: number, levels: { vertices: At, index: At }[],
 *   joints: At, rest: At, clips: Record<string, PackedClip>,
 * }} Person
 */
/** @typedef {{ bones: string[], parent: number[], low: number[], size: number[], dye: number, people: Person[] }} Head */
/** @typedef {{ head: Head, bytes: ArrayBuffer, start: number }} Pack */
/** @typedef {{ vertices: At, index: At }} Shape */
/** @typedef {{ name: string, w: Shape[], m: Shape[] }} Garment */
/** @typedef {Record<'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'neck' | 'eye', number[]>} Limbs */
/**
 * @typedef {{
 *   kinds: string[], low: number[], size: number[], limbs: Record<'w' | 'm', Limbs>, hems: Record<string, number[]>,
 *   slots: Record<string, Garment[]>,
 * }} Rack
 */
/** @typedef {{ row: number, rows: number, fps: number, stride: number, lead: number, prop: boolean }} Clip */
/** @typedef {{ about: Person, clips: Record<string, Clip>, skin: number, joints: Float32Array }} Cast */
/** @typedef {{ data: Float32Array, high: number, rows: number, cast: Cast[] }} Poses */

export const WIDE = 2048;
export const ROW = 64;
const TURN = 32767;
const METRE = 8192;

/** @param {ArrayBuffer} bytes */
function opened(bytes) {
  const length = new Uint32Array(bytes, 0, 1)[0];
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length))), bytes, start: 4 + length };
}
/** @type {(bytes: ArrayBuffer) => Pack} */
export const openPeople = opened;
/** @type {(bytes: ArrayBuffer) => { head: Rack, bytes: ArrayBuffer, start: number }} */
export const openClothes = opened;

/**
 * @param {{ bytes: ArrayBuffer, start: number }} pack
 * @param {Shape} shape
 * @param {Uint32Array} data
 * @param {number} to
 */
function spread({ bytes, start }, { vertices, index }, data, to) {
  const from = new Uint32Array(bytes, start + vertices[0], vertices[1]);
  const order = new Uint16Array(bytes, start + index[0], index[1]);
  for (let k = 0; k < order.length; k++) for (let w = 0; w < 4; w++) data[(to + k) * 4 + w] = from[order[k] * 4 + w];
}

/**
 * @param {Pack} pack
 */
export function skinTable(pack) {
  const { people } = pack.head;
  const sizes = people[0].levels.map((_, l) => Math.max(...people.map((p) => p.levels[l].index[1])));
  const base = sizes.map((_, l) => sizes.slice(0, l).reduce((n, s) => n + s * people.length, 0));
  const high = Math.ceil((base[sizes.length - 1] + sizes[sizes.length - 1] * people.length) / WIDE);
  const data = new Uint32Array(WIDE * high * 4);
  people.forEach((person, who) => {
    person.levels.forEach((shape, l) => {
      spread(pack, shape, data, base[l] + who * sizes[l]);
    });
  });
  return { data, high, sizes, base };
}

/**
 * @param {ReturnType<typeof openClothes>} pack
 */
export function clothTable(pack) {
  const slots = Object.entries(pack.head.slots);
  let base = 0;
  const levels = [0, 1].map((level) => {
    let corners = 0;
    const found = slots.map(([name, garments]) => {
      const size = Math.max(...garments.flatMap(({ w, m }) => [w[level].index[1], m[level].index[1]]));
      const slot = { name, from: corners, size, base };
      corners += size;
      base += size * garments.length * 2;
      return slot;
    });
    return { corners, slots: found };
  });
  const high = Math.ceil(base / WIDE);
  const data = new Uint32Array(WIDE * high * 4);
  levels.forEach(({ slots: found }, level) => {
    found.forEach((slot, s) => {
      slots[s][1].forEach(({ w, m }, garment) => {
        spread(pack, w[level], data, slot.base + garment * 2 * slot.size);
        spread(pack, m[level], data, slot.base + (garment * 2 + 1) * slot.size);
      });
    });
  });
  return { data, high, levels };
}

/**
 * @param {ArrayLike<number>} q
 * @param {number} i
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {[number, number, number]}
 */
function spun(q, i, x, y, z) {
  const [a, b, c, w] = [q[i], q[i + 1], q[i + 2], q[i + 3]];
  const u = 2 * (b * z - c * y);
  const v = 2 * (c * x - a * z);
  const t = 2 * (a * y - b * x);
  return [x + w * u + b * t - c * v, y + w * v + c * u - a * t, z + w * t + a * v - b * u];
}

/**
 * @param {Pack} pack
 * @returns {Poses}
 */
export function poseTable({ head, bytes, start }) {
  const { parent, bones, people } = head;
  const count = parent.length;
  const [skull, hair] = [bones.indexOf('Head'), bones.indexOf('Hair')];
  const across = WIDE / ROW;
  let total = 0;
  for (const { clips } of people) for (const { rows } of Object.values(clips)) total += rows + 1;
  const high = Math.ceil(total / across);
  const data = new Float32Array(WIDE * high * 4);
  const place = new Float32Array(count * 3);
  let row = 0;
  const cast = people.map((about) => {
    const joints = new Float32Array(bytes, start + about.joints[0], about.joints[1]);
    const rest = new Float32Array(bytes, start + about.rest[0], about.rest[1]);
    /** @type {Record<string, Clip>} */
    const clips = {};
    for (const [name, clip] of Object.entries(about.clips)) {
      const turns = new Int16Array(bytes, start + clip.turns[0], clip.turns[1]);
      const pelvis = new Int16Array(bytes, start + clip.pelvis[0], clip.pelvis[1]);
      const extra = clip.extra && new Int16Array(bytes, start + clip.extra[0], clip.extra[1]);
      const held = extra ? extra.length / 7 / (clip.rows + 1) : 0;
      let [lead, most] = [0, -9];
      for (let r = 0; r <= clip.rows; r++) {
        const at = (row + r) * ROW * 4;
        const from = r % clip.rows;
        for (let i = 0; i < count; i++) {
          const t = (from * count + i) * 4;
          const o = at + i * 8;
          const [ax, ay, az, aw] = [turns[t] / TURN, turns[t + 1] / TURN, turns[t + 2] / TURN, turns[t + 3] / TURN];
          const [bx, by, bz, bw] = [-rest[i * 4], -rest[i * 4 + 1], -rest[i * 4 + 2], rest[i * 4 + 3]];
          const q = [
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
            aw * bw - ax * bx - ay * by - az * bz,
          ];
          const was = o - ROW * 4;
          const near = r ? q[0] * data[was] + q[1] * data[was + 1] + q[2] * data[was + 2] + q[3] * data[was + 3] : 1;
          const unit = (near < 0 ? -1 : 1) / Math.hypot(...q);
          for (let k = 0; k < 4; k++) data[o + k] = q[k] * unit;
          const [x, y, z] = [joints[i * 3], joints[i * 3 + 1], joints[i * 3 + 2]];
          const p = parent[i];
          if (p < 0) for (let k = 0; k < 3; k++) place[k] = pelvis[from * 3 + k] / METRE;
          else {
            const step = spun(data, at + p * 8, x - joints[p * 3], y - joints[p * 3 + 1], z - joints[p * 3 + 2]);
            for (let k = 0; k < 3; k++) place[i * 3 + k] = place[p * 3 + k] + step[k];
          }
          const turned = spun(data, o, x, y, z);
          for (let k = 0; k < 3; k++) data[o + 4 + k] = place[i * 3 + k] - turned[k];
        }
        data.copyWithin(at + hair * 8, at + skull * 8, at + skull * 8 + 8);
        for (let k = hair + 1 + held; k < bones.length; k++) data[at + k * 8 + 3] = 1;
        if (extra)
          for (let k = 0; k < held; k++) {
            const e = (r * held + k) * 7;
            const o = at + (hair + 1 + k) * 8;
            for (let j = 0; j < 4; j++) data[o + j] = extra[e + j] / 4096;
            for (let j = 0; j < 3; j++) data[o + 4 + j] = extra[e + 4 + j] / METRE;
          }
        const toe = bones.indexOf('L Toe0') * 3 + 2;
        if (r < clip.rows && place[toe] - place[2] > most) [lead, most] = [r, place[toe] - place[2]];
      }
      clips[name] = { row, rows: clip.rows, fps: clip.fps, stride: clip.stride, lead, prop: Boolean(extra) };
      row += clip.rows + 1;
    }
    const skin = about.skin.reduce((all, light) => all * 256 + Math.round(Math.sqrt(light) * 255), 0);
    return { about, clips, skin, joints };
  });
  return { data, high, cast, rows: high * across };
}
