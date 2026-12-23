import { describe, expect, it } from 'vitest';
import { makeDeliveries } from '../site/js/core/jobs.js';

const office = () =>
  makeDeliveries({
    random: Math.random,
    doors: 50,
    door: (i) => [i * 40, 0],
    blocked: () => false,
    placeName: () => 'Vanier',
  });
const here = { x: 0, z: 0 };

describe('deliveries hear what happened and keep the book', () => {
  it('starts with a job, counts it when you arrive in time, and says so', () => {
    const { book, on } = office();
    expect(on({ type: 'started', ...here })).toContain('Vanier');
    const { x, z } = book.job;
    on({ type: 'waited', seconds: 3 });
    expect(on({ type: 'arrived', x, z })).toBe('Delivered on time.');
    expect(book).toMatchObject({ done: 1, job: null });
  });

  it('is late when the time is up', () => {
    const { on } = office();
    on({ type: 'started', ...here });
    on({ type: 'waited', seconds: 9999 });
    expect(on({ type: 'arrived', ...here })).toContain('late');
  });

  it('offers a bigger load to someone who takes a cargo bike, worth three', () => {
    const { book, on } = office();
    on({ type: 'started', ...here });
    expect(on({ type: 'took', cargo: false, ...here })).toBeNull();
    expect(on({ type: 'took', cargo: true, ...here })).toContain('Vanier');
    on({ type: 'arrived', ...here });
    expect(book.done).toBe(3);
  });
});
