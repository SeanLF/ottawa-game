import { layoutOf, shopsOf } from './facade.js';
import { chance } from './lots.js';

/** @typedef {import('./lots.js').Lots} Lots */
/** @typedef {import('./facade.js').Fabric} Fabric */
/** @typedef {import('./facade.js').Layout} Layout */
/** @typedef {'board' | 'letters' | 'gilt' | 'neon' | 'banner'} SignKind */
/** @typedef {'serif' | 'slab' | 'script' | 'sans' | 'hand' | 'poster'} Lettering */
/**
 * @typedef {object} Trade
 * @property {string} id
 * @property {string} use
 * @property {number} per
 * @property {string} en
 * @property {string} fr
 * @property {[string, string]} call
 * @property {string[]} owners
 * @property {SignKind[]} signs
 * @property {Lettering[]} letters
 * @property {string} goods
 * @property {boolean} awake
 * @property {[string, string][]} jokes
 */
/** @typedef {[name: string, x: number, z: number]} Place */
/** @typedef {{ trade: number, name: string, line: string, french: boolean }} Business */

/** @type {Record<string, [firsts: string, lasts: string]>} */
const PEOPLE = {
  french: [
    'Odile Marguerite Réjean Yvon Thérèse Gisèle Normand Ginette Fernand Solange Rolande Aurèle Lucille Gaétan Huguette Jocelyne',
    'Tremblay Gagnon Bélanger Lavoie Charbonneau Séguin Lalonde Villeneuve Brisebois Desjardins Laframboise Racine Sabourin Lafleur Beauchamp Chénier Dagenais Émard Fortier Guindon Joanisse Labelle Ménard Ouellette Parisien Quesnel Rochon Thibault Vachon Whissell Bissonnette Cousineau Dufresne Larocque Martel Prudhomme',
  ],
  irish: [
    'Maeve Fergus Nora Declan Bridget Cormac Una Colm Sheila Brendan',
    'Kehoe Tierney Dunphy Mulvihill Gorman Heney Rafferty Sloan Corrigan Delaney Foley Hanratty Kilbride Lafferty McGrath Nolan Quigley Whelan',
  ],
  scots: [
    'Morag Hamish Isla Ewan Elspeth Angus Fiona Gordon',
    'McLeod Buchanan Drummond Galbraith Kinnaird Lockhart Munro Rennie Sinclair Urquhart Farquhar Ogilvy',
  ],
  lebanese: [
    'Samira Elias Nadia Georges Hoda Fadi Rima Tony Salma Karim',
    'Haddad Khoury Saikaley Nassar Gemayel Farah Boushey Chahine Daher Kassab Maalouf Rahal Sarkis Tannous Zakaria Abboud',
  ],
  italian: [
    'Rosa Enzo Carmela Gino Pina Aldo Lidia Vito Franca Nino',
    'Bellini Carbone DeLuca Ferrante Giustini Iannucci Lombardo Marchetti Pellegrino Rinaldi Santoro Tedesco Valente Zanetti Colasante Battista',
  ],
  vietnamese: [
    'Linh Tuan Hoa Minh Mai Duc Lan Quang Thuy Binh',
    'Nguyen Tran Pham Huynh Vo Dang Bui Ngo Duong Ly Truong Dinh Lam Trinh',
  ],
  chinese: [
    'Mei Wing Suk Kam Lily Hoi Jun Fong Winnie Ping',
    'Chan Wong Leung Cheung Kwan Lau Yip Tsang Mak Poon Szeto Hum Joe Eng Kwong Fung',
  ],
  somali: [
    'Hodan Abdi Faduma Yusuf Amina Liban Sahra Warsame',
    'Farah-Ali Hersi Jama Warfa Guled Egal Samatar Duale Roble Nur Aden Gedi',
  ],
  haitian: [
    'Marlène Jean-Robert Guerda Wilner Nadège Frantz Yolette Dieudonné',
    'Baptiste Toussaint Désir Pierre-Louis Jean-Baptiste Estimé Laguerre Cadet Duvivier Hyppolite Mésidor Saint-Fleur',
  ],
  polish: [
    'Halina Zbigniew Wanda Jerzy Krystyna Tadeusz Basia Marek',
    'Kowalski Nowak Wójcik Zielinski Dombrowski Pilarski Sadowski Jankowski Mazur Kaminski Witek Barański',
  ],
  indian: [
    'Lakshmi Harpreet Anand Sunita Gurdeep Meena Ravi Jaswinder Kavita Prakash',
    'Patel Singh Sharma Gill Iyer Dhillon Menon Chaudhry Bhatt Sandhu Nair Kapoor Grewal Rao Desai Banerjee',
  ],
  portuguese: [
    'Fátima Joaquim Graça Manuel Lurdes Armando Natália Américo',
    'Ferreira Medeiros Pacheco Tavares Carvalho Moniz Raposo Botelho Arruda Cordeiro Furtado Machado Silveira Teixeira',
  ],
  ethiopian: [
    'Almaz Dawit Tigist Bekele Selam Hailu Marta Girma',
    'Tesfaye Kebede Alemu Haile Mekonnen Desta Woldu Abebe Tadesse Gebre Asfaw Negash',
  ],
  latin: [
    'Consuelo Ramiro Pilar Hernán Ximena Rubén Inés Aníbal',
    'Morales Fuentes Quintero Salazar Ibarra Cárdenas Rojas Villalobos Escobedo Paredes Bustos Montoya',
  ],
  jewish: [
    'Miriam Saul Golda Abe Esther Morris Ruth Izzy',
    'Rosenberg Greenblatt Feldman Zagerman Shinder Lieff Kizell Torontow Baskin Cantor Bronfeld Petigorsky',
  ],
  balkan: ['Dragana Milan Vesna Goran Ljiljana Zoran', 'Petrović Marković Horvat Babić Kovač Jurić Novaković Lukić'],
};
const FAMILY = [
  ['& Daughters', 'et filles'],
  ['& Sons', 'et fils'],
  ['Brothers', 'frères'],
  ['& Sister', 'et sœur'],
  ['& Nephew', 'et neveu'],
];
const THINGS = [
  'Blue Door/de la Porte bleue',
  'Second Bridge/du Deuxième Pont',
  'Tin Roof/du Toit de tôle',
  'Wet Mitten/de la Mitaine mouillée',
  'Three Crows/des Trois Corneilles',
  'Slow Tram/du Tram lent',
  'Snowbank/du Banc de neige',
  'Lost Glove/du Gant perdu',
  'Heron/du Héron',
  'Red Canoe/du Canot rouge',
  'Low Bridge/du Pont bas',
  'Last Lock/de la Dernière Écluse',
  'Copper Kettle/de la Bouilloire de cuivre',
  'Old Mill/du Vieux Moulin',
  'Short Winter/de l’Hiver court',
  'Long Winter/de l’Hiver long',
  'Crooked Stair/de l’Escalier croche',
  'Muskrat/du Rat musqué',
  'Sugar Maple/de l’Érable à sucre',
  'Good Neighbour/du Bon Voisin',
  'Fourth Floor/du Quatrième',
  'Side Door/de la Porte de côté',
  'Loon/du Huard',
  'Lamplighter/de l’Allumeur',
  'Open Window/de la Fenêtre ouverte',
  'Black Squirrel’s/de l’Écureuil noir',
  'Raft/du Radeau',
  'Log Driver’s/de la Drave',
  'Thaw/du Dégel',
  'First Frost/du Premier Gel',
  'Green Stove/du Poêle vert',
  'Back Lane/de la Ruelle',
  'Two Rivers/des Deux Rivières',
  'White Horse/du Cheval blanc',
  'Clothesline/de la Corde à linge',
  'Iron Bench/du Banc de fer',
  'Borrowed Ladder/de l’Échelle empruntée',
  'Mosquito/du Maringouin',
  'Lighthouse/du Phare',
  'Half Moon/de la Demi-lune',
  'Quiet Goose/de l’Oie tranquille',
  'Rubber Boot/de la Botte de pluie',
  'Tulip/de la Tulipe',
  'Night Owl/du Hibou',
  'Tall Pine/du Grand Pin',
  'Little Dam/du Petit Barrage',
  'Pike/du Brochet',
  'North Wind/du Vent du nord',
  'Warm Brick/de la Brique chaude',
  'Sleepy Fox/du Renard endormi',
];
const WORDS =
  'Bobine Marmalade Plywood Février Tuesday Moineau Kindling Tuque Rhubarb Virgule Zinc Pantoufle Sawdust Boréal Ditto Confetti Magpie Noroît Pickle Ficelle Parsnip Cardigan Mardi Turnip Bavette Lantern Gribouille Thimble Granite Bidule Woodsmoke Escargot Umbrella Tournesol Gravel Placard Sorrel Pamplemousse Hinge Verglas Biscotte Teacup Carousel Boussole Paperclip Cornichon Driftwood Babillard Mitten Réglisse Harmonica Tirelire Anvil Papillon Burlap Soucoupe Gazebo Bretelles Mustard Cartable Cinder Trombone Mortar Balcon Raccoon Casserole Juniper Tabouret Ballast Chandail Fennel Grenouille Slush Quenouille Bobcat Flanelle Trellis Pissenlit Crumpet Bricole Pumice Girouette Vestibule Limonade Tinfoil Moustique Barley Grelot Shoelace Citrouille'
    .split(' ')
    .filter((word, i, all) => all.indexOf(word) === i);
const LINES = ['Since 1974/Depuis 1974', 'Since last week/Depuis la semaine passée', 'Ring twice/Sonnez deux fois'];
const SKIP =
  /[&\d]|wanaki|navaho|kichi|z[iī]b|algon|anish|m[iī]k|pimisi|p[iì]d|odaw|ottaw|outaou|kanat|manit|ashin|abin/i;
const RIVER = [
  -15500, 6300, -7900, 4420, -4530, 1980, -1640, 480, -430, -580, 234, -1856, 2656, -3912, 7735, -5580, 14000, -7250,
];
const CELL = 1000;
const STOP_REACH = 320;
const STAMP = 7919;
export const MOST_SHOPS = 4;

const pairs = (/** @type {string[]} */ list) => list.map((both) => both.split('/'));
const [things, lines] = [THINGS, LINES].map(pairs);
/** @type {Map<string, [string[], string[]]>} */
const people = new Map(Object.entries(PEOPLE).map(([k, [a, b]]) => [k, [a.split(' '), b.split(' ')]]));
const everyFirst = [...people.values()].flatMap(([firsts]) => firsts);

/**
 * @param {string} name
 */
const possessive = (name) => `${name}’s`;

/**
 * @param {Trade} trade
 * @returns {[en: string, fr: string][]}
 */
export function namesFor(trade) {
  const [noun, nom] = trade.call;
  const known = trade.owners.filter((group) => people.has(group));
  const all = trade.owners.includes('place') ? [] : [...people.keys()];
  const groups = (known.length ? known : all).map((g) => /** @type {[string[], string[]]} */ (people.get(g)));
  /** @type {[string, string][]} */
  const out = trade.jokes.map(([en, fr]) => [en, fr]);
  for (const [en, fr] of things) out.push([`${en} ${noun}`, `${nom} ${fr}`]);
  for (const [firsts, lasts] of groups) {
    for (const first of firsts) out.push([`${possessive(first)} ${noun}`, `${nom} chez ${first}`]);
    lasts.forEach((last, i) => {
      const [kin, parents] = FAMILY[i % FAMILY.length];
      out.push([`${last} ${noun}`, `${nom} ${last}`], [`${last} ${kin} ${noun}`, `${nom} ${last} ${parents}`]);
    });
  }
  const few = groups.length < 5 ? 99 : 5;
  for (const [firsts, lasts] of groups)
    lasts.forEach((last, i) => {
      for (let k = 0; k < Math.min(few, firsts.length); k++) {
        const first = firsts[(i * 3 + k) % firsts.length];
        out.push([`${first} ${last} ${noun}`, `${nom} ${first} ${last}`]);
      }
    });
  return out;
}

/** @type {[string, string][]} */
const SHORT = [
  ...WORDS.map((word) => /** @type {[string, string]} */ ([word, word])),
  ...everyFirst.map((first) => /** @type {[string, string]} */ ([`Chez ${first}`, `Chez ${first}`])),
];

/**
 * @template T
 * @param {T[]} pool
 * @param {number} serial
 * @param {number} shift
 */
const dealt = (pool, serial, shift) => pool[(serial * STAMP + shift) % pool.length];

/**
 * @param {number} x
 * @param {number} z
 */
export function northOfRiver(x, z) {
  for (let k = 0; k < RIVER.length - 2; k += 2) {
    const [x0, z0, x1, z1] = RIVER.slice(k, k + 4);
    if (x < x1 || k === RIVER.length - 4) return z < z0 + ((x - x0) / (x1 - x0)) * (z1 - z0);
  }
  return false;
}

/**
 * @param {Layout} b
 */
export const roomsOf = (b) =>
  b.use === 'workshop' || b.use === 'shared' ? 1 : Math.min(MOST_SHOPS, shopsOf(b).length);

/**
 * @param {Trade[]} trades
 */
function makeTrades(trades) {
  /** @type {Map<string, number[]>} */
  const byUse = new Map();
  trades.forEach(({ use }, t) => {
    byUse.set(use, [...(byUse.get(use) ?? []), t]);
  });
  /**
   * @param {number[]} list
   * @param {number} u
   */
  const pick = (list, u) => {
    let left = u * list.reduce((sum, t) => sum + 1 / trades[t].per, 0);
    for (const t of list) {
      left -= 1 / trades[t].per;
      if (left < 0) return t;
    }
    return list[list.length - 1];
  };
  /**
   * @param {Lots} lots
   * @param {number} i
   * @param {Layout} b
   * @returns {number[]}
   */
  return (lots, i, b) => {
    /** @type {number[]} */
    const found = [];
    const rooms = roomsOf(b);
    if (!rooms) return found;
    const given = lots.trade?.[i] ?? 0;
    const like = byUse.get(b.use) ?? [];
    for (let k = 0; k < rooms; k++) {
      if (k === 0 && given) found.push(given - 1);
      else {
        const free = like.filter((t) => !found.includes(t));
        found.push(pick(free.length ? free : like, chance(b.seed, 900 + k)));
      }
    }
    return found;
  };
}

/**
 * @param {{ lots: Lots, fabrics: Fabric[], trades: Trade[], places: Place[] }} city
 */
export function makeNames({ lots, fabrics, trades, places }) {
  const tradesIn = makeTrades(trades);
  const vacant = trades.findIndex(({ id }) => id === 'empty');
  /** @type {[string, string][][]} */
  const pools = [];
  const stops = places.filter(
    ([name], k) => name.length < 16 && !SKIP.test(name) && places.findIndex(([other]) => other === name) === k,
  );
  const vanier = places.filter(([name]) => name.includes('Vanier'));
  /** @type {Map<number, Map<number, Business[]>>} */
  const cells = new Map();
  const [ox, oz] = lots.origin;

  /**
   * @param {number} x
   * @param {number} z
   */
  const isFrench = (x, z) => northOfRiver(x, z) || vanier.some(([, px, pz]) => Math.hypot(x - px, z - pz) < 850);

  /**
   * @param {{ i: number, trade: number }[]} shops
   * @param {Place[]} here
   */
  const byStop = (shops, here) => {
    /** @type {Map<{ i: number, trade: number }, string>} */
    const named = new Map();
    for (const [name, x, z] of here) {
      /** @type {Map<number, [{ i: number, trade: number }, number]>} */
      const best = new Map();
      for (const shop of shops) {
        const d = Math.hypot(lots.x[shop.i] - x, lots.z[shop.i] - z);
        if (d < Math.min(STOP_REACH, best.get(shop.trade)?.[1] ?? STOP_REACH)) best.set(shop.trade, [shop, d]);
      }
      for (const [trade, [shop]] of best)
        if (chance(shop.i, 77 + trade) < 0.4 && !named.has(shop)) named.set(shop, name);
    }
    return named;
  };

  /**
   * @param {number[]} cell
   */
  const nameCell = ([key, from, n]) => {
    const column = Math.floor(key / 64);
    const row = key % 64;
    const colour = (column % 2) + (row % 2) * 2;
    /** @type {{ i: number, trade: number }[]} */
    const shops = [];
    for (let i = from; i < from + n; i++)
      for (const trade of tradesIn(lots, i, layoutOf(lots, i, fabrics))) shops.push({ i, trade });
    const inside = stops.filter(
      ([, x, z]) => Math.floor((x - ox) / CELL) === column && Math.floor((z - oz) / CELL) === row,
    );
    const stopNames = byStop(shops, inside);
    const dealtTo = trades.map(() => 0);
    let short = 0;
    /** @type {Map<number, Business[]>} */
    const out = new Map();
    for (const shop of shops) {
      const { i, trade } = shop;
      const { call, en, fr } = trades[trade];
      const french = isFrench(lots.x[i], lots.z[i]);
      const tongue = french ? 1 : 0;
      const [own, other] = french ? [fr, en] : [en, fr];
      const u = chance(i, 300 + trade);
      const stop = stopNames.get(shop);
      let name = own;
      let line = en === fr ? lines[Math.floor(u * lines.length)][1 - tongue] : other;
      if (trade !== vacant) {
        if (stop) name = french ? `${call[1]} de l’arrêt ${stop}` : `${stop} Stop ${call[0]}`;
        else if (u < 0.2 && short * 4 + colour < SHORT.length) {
          name = dealt(SHORT, short++ * 4 + colour, 0)[tongue];
          line = en === fr ? en : `${own} · ${other}`;
        } else {
          pools[trade] ??= namesFor(trades[trade]);
          const serial = dealtTo[trade]++ * 4 + colour;
          const branch = Math.floor(serial / pools[trade].length);
          name =
            dealt(pools[trade], serial, trade * 131)[tongue] +
            (branch ? ` ${french ? 'nº' : 'No.'} ${branch + 1}` : '');
        }
      }
      const rooms = out.get(i) ?? [];
      rooms.push({ trade, name, line, french });
      out.set(i, rooms);
    }
    return out;
  };

  return {
    tradesIn,
    /**
     * @param {number} i
     * @returns {Business[]}
     */
    at(i) {
      const cell = lots.cells.find(([, from, n]) => i >= from && i < from + n);
      if (!cell) return [];
      const known = cells.get(cell[0]) ?? nameCell(cell);
      cells.set(cell[0], known);
      return known.get(i) ?? [];
    },
  };
}
