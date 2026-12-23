import { abs, ceil, floor, max, min, mix, mod, select, step, uint } from 'three/tsl';
import { DOORS_AT, FACES } from '../../core/facade.js';
import { not } from './frame.js';

const same = (a, b) => step(abs(a.sub(b)), 0.5);
const both = (...all) => all.reduce((a, b) => a.mul(b));

export function unitIn(lot, at, { front, bays, bay, inner, index }) {
  const isFront = (s) => same(lot.num(`face${s}`), FACES.indexOf('front'));
  const [right, rear, left] = [1, 2, 3].map(isFront);
  const flank = mod(at.side, 2).toVar();
  const isRear = same(at.side, 2);
  const isLeft = same(at.side, 3);
  const flip = step(at.side, 1.5);
  const rows = lot.num('rows');
  const [ahead, middle, behind] = ['front', 'middle', 'back'].map((name) => lot.num(`${name}Units`));

  const slot = mix(index, bays.sub(1).sub(index), flip).toVar();
  const count = mix(1, mix(mix(ahead, behind, isRear), rows, flank), front).toVar();
  const k = ceil(slot.add(1).mul(count).div(bays).sub(0.001)).sub(1).toVar();
  const edge = (n) => floor(n.mul(bays).div(count).add(0.001));
  const from = edge(k).toVar();
  const to = edge(k.add(1)).toVar();

  const row = mix(mix(0, rows.sub(1), isRear), k, flank).toVar();
  const lastRow = same(row, rows.sub(1));
  const columns = select(row.lessThan(0.5), ahead, mix(middle, behind, lastRow)).toVar();
  const column = mix(k, columns.sub(1).mul(not(isLeft)), flank);

  const use = lot.whole('use');
  const trades = select(use.greaterThan(uint(0)).and(use.lessThan(uint(4))), 1, 0);
  const low = both(mix(left, 1, flank), trades, same(k, 0));
  const high = both(mix(right, rear, flank), trades, same(k, count.sub(1)));
  const wanted = lot.num('doorsAt');
  const middling = from.add(floor(to.sub(from).mul(0.5)));
  const usual = select(
    same(wanted, DOORS_AT.indexOf('low')).greaterThan(0.5),
    from,
    select(same(wanted, DOORS_AT.indexOf('high')).greaterThan(0.5), to.sub(1), middling),
  );
  const cornered = select(low.greaterThan(0.5), from, select(high.greaterThan(0.5), to.sub(1), usual));
  const door = mix(lot.num('courtDoor'), cornered, front).toVar();

  const enclosed = both(isLeft, right, same(columns, 1));
  const ownDoor = both(step(0.5, row), not(both(lastRow, rear)), not(enclosed));
  const opens = both(mix(mix(1, step(1.5, rows), isRear), ownDoor, flank), not(same(wanted, DOORS_AT.indexOf('none'))));

  const flat = lot.num('flatBay').toVar();
  const hasFlat = same(lot.num('flatSide'), at.side).toVar();
  const splits = both(hasFlat, step(from, flat), step(flat.add(1), to)).toVar();
  const start = mix(from, max(from, flat.add(1)), both(splits, step(flat, slot))).toVar();
  const end = mix(to, min(to, flat), both(splits, step(slot, flat))).toVar();
  const place = (n) => mix(n, bays.sub(n), flip).mul(bay);
  const hasDoor = both(mix(1, opens, front), step(start, door), step(door.add(1), end)).toVar();
  return {
    shop: row.mul(16).add(column).toVar(),
    rank: select(
      row.lessThan(0.5),
      mix(column, ahead.sub(1).sub(column), right.mul(not(left))),
      ahead.add(row.sub(1).mul(middle)).add(column),
    ).toVar(),
    x: inner.sub(place(start).add(place(end)).mul(0.5)).toVar(),
    wide: end.sub(start).mul(bay).toVar(),
    doorX: inner.sub(place(door.add(0.5))).toVar(),
    hasDoor,
    isDoorBay: both(hasDoor, same(slot, door)).toVar(),
    isFlat: both(hasFlat, same(slot, flat)).toVar(),
  };
}
