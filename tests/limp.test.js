import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Actor } from '../site/js/core/actor.js';
import { openPeople, poseTable, ROW } from '../site/js/core/people.js';
import { dress } from '../site/js/core/wardrobe.js';
import { bodyOf, ownPoints, placed, writeRow } from '../site/js/render/limp.js';
import { Ragdoll } from '../site/js/vendor/slop/ragdoll.js';

const file = readFileSync(new URL('../site/models/people.bin', import.meta.url));
const pack = openPeople(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const { data, cast } = poseTable(pack);
const flat = { ground: () => 0 };

function falling(seconds) {
  const actor = new Actor(cast, dress(cast, 41.7, { who: 'adult' })).stand(12, 0, -7, 2.1).pose('run', 0.3);
  const person = cast[actor.look.who];
  const { points, bind } = bodyOf(person, data, actor);
  const body = new Ragdoll();
  body.start(points, bind, (person.about.tall * actor.scale) / 1.75, 3, 0, 1);
  for (let t = 0; t < seconds; t += 1 / 60) body.step(1 / 60, flat, []);
  return { actor, person, body };
}

test('a fall starts from the pose the person had and every joint stays where the ragdoll puts it', () => {
  for (const seconds of [0, 0.2, 0.6, 2]) {
    const { actor, person, body } = falling(seconds);
    const own = ownPoints(body.x, actor);
    const row = new Float32Array(ROW * 4);
    writeRow(person, own, row, 0);
    for (const [i, joint] of placed(row, 0, person).entries()) expect(joint.distanceTo(own[i])).toBeLessThan(0.02);
  }
});

test('somebody who fell lies on the ground', () => {
  const { body } = falling(3);
  for (let i = 0; i < 17; i++) expect(body.x[i * 3 + 1]).toBeLessThan(0.6);
});
