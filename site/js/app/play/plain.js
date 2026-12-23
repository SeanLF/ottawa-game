const STEP = 0.7;

export function makePlain({ blocked, ground }) {
  return {
    solid: false,
    stream() {},
    trams() {},
    reground() {},
    stats: () => null,
    move(me, how, dt) {
      if (how === 'sit') return;
      const free = (x, z) => !blocked(x, z, 0.45) && ground(x, z) - me.y < STEP;
      const x = me.x + me.vx * dt;
      const z = me.z + me.vz * dt;
      if (free(x, z)) Object.assign(me, { x, z });
      else if (free(x, me.z)) Object.assign(me, { x, vz: 0 });
      else if (free(me.x, z)) Object.assign(me, { z, vx: 0 });
      else Object.assign(me, { vx: me.vx * -0.2, vz: me.vz * -0.2 });
      if (how === 'walk') me.y = ground(me.x, me.z);
    },
  };
}
