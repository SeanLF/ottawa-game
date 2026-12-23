import * as THREE from 'three/webgpu';

const LINES = {
  slow: {
    en: ['Easy.', 'Watch it.', 'You have a bell.', 'Nice brakes. Use them.', 'It is a street, not a track.', 'Hey!'],
    fr: ['Doucement.', 'Attention.', 'La sonnette, c’est là pour ça.', 'On marche, ici.', 'Hé, tranquille.', 'Hé!'],
  },
  bump: {
    en: ['Sorry.', 'Oh, sorry.', 'Excuse me.', 'After you.', 'My fault, I was standing here.'],
    fr: ['Pardon.', 'Excusez.', 'Désolé.', 'Après vous.', 'C’est moi, j’étais là.'],
  },
  fright: {
    en: ['What was that?', 'Are you all right?', 'That sounded expensive.', 'I saw nothing.', 'Somebody will fix it.'],
    fr: ['C’était quoi, ça?', 'Ça va?', 'Ça, ça coûte cher.', 'J’ai rien vu.', 'Quelqu’un va réparer.'],
  },
  bell: { en: ['Coming through.', 'On your left.', 'Bike!'], fr: ['Je passe.', 'À gauche.', 'Vélo!'] },
  call: { en: ['Hey!', 'There!', 'Over here!'], fr: ['Hé!', 'Là!', 'Par ici!'] },
};
const WORDS = { slow: 'hey', call: 'hey', bump: 'oh', fright: 'eh' };
const MOST = 4;
const LASTS = 2.2;
const FAR = 26;
const HEAD = { walks: 1.98, sits: 1.12, rides: 2.2 };
const HULL = { x: 150, z: -350, french: 0.85 };
const OTTAWA = 0.38;
const { hypot, max, min, random } = Math;

export function makeChatter({ host, cam, sound }) {
  const said = [];
  const last = {};
  const at = new THREE.Vector3();

  function pick(kind, french) {
    const lines = LINES[kind][french ? 'fr' : 'en'].filter((line) => line !== last[kind]);
    last[kind] = lines[(random() * lines.length) | 0];
    return last[kind];
  }
  function drop(one) {
    one.tag.remove();
    said.splice(said.indexOf(one), 1);
  }
  return {
    hear(heard) {
      for (const { who, said: kind } of heard) {
        if (hypot(who.x - cam.position.x, who.z - cam.position.z) > FAR) continue;
        if (said.some((s) => s.who === who)) continue;
        if (said.length >= MOST) drop(said[0]);
        const there = who.x < HULL.x && who.z < HULL.z ? HULL.french : OTTAWA;
        const text = pick(kind, (who.seed * 7.7) % 1 < there);
        const tag = document.createElement('span');
        tag.className = 'says';
        tag.textContent = text;
        host.append(tag);
        said.push({ who, tag, left: LASTS + text.length / 26 });
        if (kind === 'bell') sound.play('bell', who, { loud: 0.7 });
        else sound.play('shout', who, { word: WORDS[kind], loud: kind === 'bump' ? 0.4 : 0.8 });
      }
    },
    frame(dt) {
      for (const one of [...said]) {
        const { who, tag } = one;
        one.left -= dt;
        if (one.left <= 0) {
          drop(one);
          continue;
        }
        const up = who.bike ? HEAD.rides : who.pose === 'sit' ? HEAD.sits : HEAD.walks;
        at.set(who.x, who.y + up, who.z).project(cam);
        const on = at.z < 1 && Math.abs(at.x) < 1.1 && Math.abs(at.y) < 1.1;
        tag.style.opacity = on ? min(1, one.left * 5) : 0;
        one.half ??= tag.offsetWidth / 2 + 8;
        const x = max(one.half, min(innerWidth - one.half, ((at.x + 1) / 2) * innerWidth));
        const y = max(100, ((1 - at.y) / 2) * innerHeight);
        tag.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`;
      }
    },
    hush() {
      for (const one of [...said]) drop(one);
    },
  };
}
