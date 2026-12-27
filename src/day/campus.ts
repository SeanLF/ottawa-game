import { curve } from "./busy.ts";
import { away, type Day } from "./date.ts";
import { table } from "./shape.ts";

const { campus } = table,
  { change } = campus,
  dated = ([month, day]: readonly number[]): number => month * 100 + day;
const grounds = campus.grounds.map(({ ring }) => {
  const xs = ring.filter((_, k) => k % 2 === 0),
    ys = ring.filter((_, k) => k % 2 === 1);
  return { xs, ys, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
});
/** Whether a spot lies on the ground of a university. */
export const onCampus = (x: number, y: number): boolean =>
  grounds.some(({ xs, ys, box: [a, b, c, d] }) => {
    if (x < a || x > c || y < b || y > d) return false;
    let odd = false;
    for (let k = 0, q = xs.length - 1; k < xs.length; q = k, k += 1)
      if (ys[k] > y !== ys[q] > y && x < ((xs[q] - xs[k]) * (y - ys[k])) / (ys[q] - ys[k]) + xs[k]) odd = !odd;
    return odd;
  });
/** Lectures are held on working days of both terms, not in the reading weeks. */
const lectures = (d: Day): boolean =>
  d.kind === "work" &&
  campus.terms.some(({ from, to }) => dated([d.month, d.day]) >= dated(from) && dated([d.month, d.day]) <= dated(to)) &&
  !away(d);
/** The minutes in which one lecture ends and the next begins. */
export const changing = (hour: number): boolean => {
  const next = change.from + Math.max(0, Math.ceil((hour - change.from) / change.every)) * change.every;
  return next <= change.to && next - hour <= change.before;
};
/** How many people a campus draws, as many times the best ordinary hour of its paths; 0 leaves it to the houses around. */
export const pull = (d: Day, hour: number): number =>
  lectures(d) ? curve(campus.hours, hour) * (changing(hour) ? campus.rush : campus.usual) : 0;
/** Which share of those who come to a campus are students. */
export const students = (d: Day, hour: number): number =>
  campus.students[lectures(d) && hour >= change.from - 1 && hour < change.to + 1 ? "term" : "rest"];
