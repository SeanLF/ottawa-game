/** @typedef {import('./people.js').Cast} Cast */
/** @typedef {import('./people.js').Clip} Clip */
/** @typedef {import('./wardrobe.js').Look} Look */

const FADE = 0.28;
/** @type {Record<string, string>} */
const INSTEAD = {
  stroll: 'walk',
  run: 'walk',
  skate: 'walk',
  talk: 'idle',
  phone: 'idle',
  hold: 'idle',
  wave: 'idle',
  ride: 'sit',
  sit: 'idle',
};
const GLIDE = 3.4;

/** @param {number} speed */
export const gait = (speed) => (speed < 0.12 ? 'idle' : speed < 0.98 ? 'stroll' : speed < 2.3 ? 'walk' : 'run');

/** @param {number} x */
const whole = (x) => x - Math.floor(x);

export class Actor {
  /**
   * @param {Cast[]} cast
   * @param {Look} look
   */
  constructor(cast, look) {
    this.look = look;
    this.about = cast[look.who].about;
    this.clips = cast[look.who].clips;
    this.x = this.y = this.z = this.yaw = this.lean = 0;
    this.scale = look.scale;
    this.phase = whole(look.top * 0.377 + look.who * 0.61);
    this.clock = this.phase * 20;
    this.shown = 1;
    this.fade = 1;
    this.name = '';
    this.from = 0;
    this.rowA = this.rowB = this.mix = 0;
    this.prop = false;
    this.over = 0;
    this.overMix = 0;
    this.speed = 0;
    this.gaze = 0;
    this.pose('idle', 0);
  }

  /** @param {string} name */
  clip(name) {
    let found = name;
    while (!this.clips[found]) found = INSTEAD[found];
    return this.clips[found];
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} yaw
   * @param {number} [lean]
   */
  stand(x, y, z, yaw, lean = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.lean = lean;
    return this;
  }

  /**
   * @param {string} name
   * @param {number} at
   * @param {number} [dt]
   */
  pose(name, at, dt = FADE) {
    const clip = this.clip(name);
    if (name !== this.name) {
      this.from = Math.round(this.rowA + (this.rowB - this.rowA) * this.mix);
      this.fade = this.name ? 0 : 1;
      this.name = name;
    }
    const row = clip.row + whole(at) * clip.rows;
    this.prop = clip.prop;
    this.fade = Math.min(1, this.fade + dt / FADE);
    if (this.fade < 1) {
      this.rowA = this.from;
      this.rowB = Math.round(row);
      this.mix = this.fade * this.fade * (3 - 2 * this.fade);
    } else {
      this.rowA = Math.floor(row);
      this.rowB = this.rowA + 1;
      this.mix = row - this.rowA;
    }
    return this;
  }

  /**
   * @param {number} dt
   * @param {number} row
   */
  follow(dt, row) {
    if (this.name !== 'limp') {
      this.from = Math.round(this.rowA + (this.rowB - this.rowA) * this.mix);
      this.fade = 0;
      this.name = 'limp';
      this.prop = false;
      this.overMix = 0;
    }
    this.fade = Math.min(1, this.fade + dt / FADE);
    this.rowA = this.fade < 1 ? this.from : row;
    this.rowB = row;
    this.mix = this.fade;
    return this;
  }

  /**
   * @param {number} dt
   * @param {number} metres
   * @param {string} [name]
   */
  walk(dt, metres, name = gait(Math.abs(metres) / Math.max(dt, 0.001))) {
    if (name === 'idle') return this.play(dt, 'idle');
    const clip = this.clip(name);
    const stride = (name === 'skate' ? GLIDE : clip.stride) * this.scale;
    this.phase = whole(this.phase + metres / stride);
    return this.pose(name, this.phase + clip.lead / clip.rows, dt);
  }

  /**
   * @param {number} dt
   * @param {string} name
   */
  play(dt, name) {
    const clip = this.clip(name);
    this.clock += dt;
    return this.pose(name, (this.clock * clip.fps) / clip.rows, dt);
  }

  /**
   * @param {number} dt
   * @param {string} [name]
   * @param {number} [at]
   */
  gesture(dt, name, at) {
    const clip = name && this.clip(name);
    if (clip && clip !== this.clips.idle) {
      this.clock += dt;
      this.over = clip.row + Math.round(whole(at ?? (this.clock * clip.fps) / clip.rows) * clip.rows);
      this.overMix = Math.min(1, this.overMix + dt / FADE);
    } else this.overMix = Math.max(0, this.overMix - dt / FADE);
    return this;
  }

  /**
   * @param {number} dt
   * @param {number} x
   * @param {number} z
   * @param {number} yaw
   * @param {() => number} ground
   */
  update(dt, x, z, yaw, ground) {
    const [dx, dz] = [x - this.x, z - this.z];
    const metres = Math.hypot(dx, dz);
    const back = dx * Math.sin(yaw) + dz * Math.cos(yaw) < metres * -0.4;
    const speed = metres > 3 ? 0 : metres / Math.max(dt, 0.001);
    this.speed += (speed - this.speed) * Math.min(1, dt * 9);
    this.stand(x, ground(), z, yaw);
    return this.walk(dt, speed * dt * (back ? -1 : 1), gait(this.speed));
  }

  /**
   * @param {number} x
   * @param {number} z
   * @param {number} yaw
   * @param {() => number} ground
   */
  reset(x, z, yaw, ground) {
    this.stand(x, ground(), z, yaw);
    this.speed = 0;
    return this.play(1 / 60, 'idle');
  }
}
