const EYES = { day: 15, night: 9 };

export const makeEyes = ({ folk, sees }) => ({
  near(me, reach) {
    return folk
      .near()
      .map((p) => ({ ...p, d: Math.hypot(p.x - me.x, p.z - me.z) }))
      .filter((p) => p.d < reach && sees(me, p))
      .sort((a, b) => a.d - b.d);
  },
  count(me, dark) {
    return this.near(me, dark ? EYES.night : EYES.day).length;
  },
});
