const COUNT = 6;
const REACH = 1.9;
const { hypot, sin, cos, PI } = Math;
const LINES = {
  chairs: [
    'Seats up, legs down. Comme ça.',
    'My father folded chairs. He hated folding chairs.',
    'That one is broken. Stack it anyway, it is loved.',
    'You lift with your knees! On n’a pas toutes cette chance.',
    'Straighter. Bon. Less straight. Bon.',
    'Last one. There is soup, if you like. No? There is soup.',
  ],
  snow: [
    'Off the ice, not onto the neighbour.',
    'Pas de sel. We have dogs.',
    'My uncle shovelled for forty years. Then spring came.',
    'You are good at this. Do not tell anyone.',
    'A bit left. That was my foot.',
    'Voilà. A rink. It was always a rink, you just could not see.',
  ],
};

export function makeChore({ at, snowy, cast, random, tell, worked, left }) {
  const kind = snowy ? 'snow' : 'chairs';
  const boss = cast.put('boss', {
    ...{ name: snowy ? 'Madame Pilon, rink' : 'Madame Pilon, chairs', look: 19.13, coat: '#8a3b5c' },
    ...{ x: at.x + 2.6, z: at.z + 1.2, yaw: PI, pointed: true },
  });
  const items = Array.from({ length: left }, (_, i) => {
    const a = (i / COUNT) * 2 * PI + random() * 0.6;
    const r = 5 + random() * 3.5;
    return { x: at.x + sin(a) * r, z: at.z + cos(a) * r, yaw: random() * 6, state: 'out' };
  });
  let held = null;
  let stacked = COUNT - left;
  let swing = 0;
  cast.say(
    'boss',
    snowy
      ? 'The rink is under there. Somewhere. Go on.'
      : 'Six chairs. The committee has been arguing about them since May.',
  );

  const nearest = (me) =>
    items
      .filter((i) => i.state === 'out')
      .map((i) => ({ i, d: hypot(i.x - me.x, i.z - me.z) }))
      .sort((a, b) => a.d - b.d)[0];
  function done() {
    cast.say('boss', LINES[kind][stacked % COUNT]);
    stacked++;
    worked();
  }
  return {
    kind,
    at,
    items,
    get stacked() {
      return stacked;
    },
    get held() {
      return held;
    },
    get swing() {
      return swing;
    },
    get target() {
      return held ? at : (items.find((i) => i.state === 'out') ?? at);
    },
    get text() {
      const what = snowy ? 'heaps to shovel' : held ? 'to the stack' : 'chairs to stack';
      return held ? `Carry it ${what}` : `${COUNT - stacked} ${what}`;
    },
    offers(me) {
      if (held)
        return hypot(at.x - me.x, at.z - me.z) < REACH
          ? [
              [
                'e',
                'stack it',
                () => {
                  held.state = 'stacked';
                  held = null;
                  done();
                },
              ],
            ]
          : [];
      const near = nearest(me);
      if (!near || near.d > REACH) return [];
      if (!snowy)
        return [
          [
            'e',
            'pick up the chair',
            () => {
              held = near.i;
              held.state = 'held';
            },
          ],
        ];
      return [
        [
          'e',
          'shovel',
          () => {
            if (swing > 0) return;
            swing = 0.55;
            near.i.size = (near.i.size ?? 1) - 0.34;
            if (near.i.size > 0.1) return;
            near.i.state = 'gone';
            done();
          },
        ],
      ];
    },
    update(dt, me) {
      swing = Math.max(0, swing - dt);
      if (hypot(at.x - me.x, at.z - me.z) > 40) {
        tell('Madame Pilon clears her throat. You hear it from here.');
        return false;
      }
      return true;
    },
    end() {
      cast.say('boss', 'You can go. You can also stay. People do.');
      setTimeout(() => cast.get('boss') === boss && cast.drop('boss'), 20000);
    },
    drop: () => cast.drop('boss'),
  };
}
