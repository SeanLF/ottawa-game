import { expect, test } from 'vitest';
import {
  cellsNear,
  direction,
  distanceText,
  gridIndex,
  nearestStation,
  onRim,
  placeAt,
  stationLine,
  viewRadius,
} from '../site/js/core/minimap.js';

const NORTH = Math.PI;
const EAST = Math.PI / 2;

test('every block lands in exactly one 500 m cell, west of the origin too', () => {
  const at = [
    [10, 10],
    [499, 499],
    [-1, 10],
    [1200, -700],
  ];
  const cells = gridIndex(at.length, (i) => at[i]);
  expect(cells.get('0,0')).toEqual([0, 1]);
  expect(cells.get('-1,0')).toEqual([2]);
  expect(cells.get('2,-2')).toEqual([3]);
  expect([...cells.values()].flat()).toHaveLength(at.length);
});

test('the cells near a rider cover the whole circle and little else', () => {
  const near = new Set(cellsNear(250, 250, 450));
  for (const key of ['0,0', '-1,0', '1,0', '0,-1', '0,1']) expect(near).toContain(key);
  expect(near).not.toContain('3,0');
  expect(near.size).toBeLessThanOrEqual(25);
});

test('the map shows 450 m at cycling pace and more when going fast', () => {
  expect(viewRadius(0)).toBe(450);
  expect(viewRadius(7.5)).toBe(450);
  expect(viewRadius(12)).toBeGreaterThan(600);
  expect(viewRadius(60)).toBe(viewRadius(20));
});

test('direction words are relative to where you look', () => {
  expect(direction(0, -100, NORTH)).toBe('ahead');
  expect(direction(0, 100, NORTH)).toBe('behind');
  expect(direction(100, 0, NORTH)).toBe('right');
  expect(direction(-100, 0, NORTH)).toBe('left');
  expect(direction(100, 0, EAST)).toBe('ahead');
  expect(direction(0, -100, EAST)).toBe('left');
  expect(direction(100, -100, NORTH)).toBe('ahead right');
  expect(direction(-100, 100, NORTH)).toBe('back left');
  expect(direction(0, -100, NORTH + 4 * Math.PI)).toBe('ahead');
});

test('distances are rounded to what a rider can use', () => {
  expect(distanceText(243)).toBe('240 m');
  expect(distanceText(996)).toBe('1 km');
  expect(distanceText(1240)).toBe('1.2 km');
  expect(distanceText(12400)).toBe('12 km');
});

const HUBS = /** @type {[string, number, number][]} */ ([
  ['Bank', 0, -240],
  ['Elgin', 900, 0],
]);

test('the station line names the nearest station, how far and which way', () => {
  expect(nearestStation(HUBS, 0, 0)?.[0]).toBe('Bank');
  expect(stationLine(HUBS, 0, 0, NORTH)).toEqual({ name: 'Bank', where: '240 m ahead' });
  expect(stationLine(HUBS, 1000, 0, NORTH)).toEqual({ name: 'Elgin', where: '100 m left' });
  expect(stationLine(HUBS, 5, -240, NORTH)).toEqual({ name: 'Bank', where: 'here' });
  expect(stationLine([], 0, 0, NORTH)).toBeNull();
});

test('the district changes only once you are clearly in the next one', () => {
  const places = /** @type {[string, number, number][]} */ ([
    ['Glebe', 0, 0],
    ['Vanier', 1000, 0],
  ]);
  expect(placeAt(places, 100, 0, null)).toBe('Glebe');
  expect(placeAt(places, 520, 0, 'Glebe')).toBe('Glebe');
  expect(placeAt(places, 600, 0, 'Glebe')).toBe('Vanier');
  expect(placeAt(places, 480, 0, 'Vanier')).toBe('Vanier');
  expect(placeAt(places, 520, 0, 'Gone')).toBe('Vanier');
  expect(placeAt([], 0, 0, null)).toBeNull();
});

test('a target inside the circle is drawn where it is, turned so ahead is up', () => {
  const ahead = onRim(100, 0, EAST, 0.2, 80);
  expect(ahead.off).toBe(false);
  expect(ahead.x).toBeCloseTo(0);
  expect(ahead.y).toBeCloseTo(-20);
  const right = onRim(100, 0, NORTH, 0.2, 80);
  expect(right.x).toBeCloseTo(20);
  expect(right.y).toBeCloseTo(0);
});

test('a target outside the circle sits on the rim, towards it', () => {
  const behind = onRim(0, 5000, NORTH, 0.2, 80);
  expect(behind.off).toBe(true);
  expect(behind.x).toBeCloseTo(0);
  expect(behind.y).toBeCloseTo(80);
  const left = onRim(-3000, 0, NORTH, 0.2, 80);
  expect(left.x).toBeCloseTo(-80);
});
