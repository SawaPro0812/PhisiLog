import { describe, expect, it } from 'vitest';
import { setGroups, showsWeight } from '@/domain/format';
import { ex } from './helpers';

describe('セットのまとめ', () => {
  it('同じ重量が続くところでまとめ、終えていないセットは入れない', () => {
    const s = (weight: number, reps: number, done = true) => ({ weight, reps, done });
    expect(setGroups([s(13, 10), s(13, 9), s(8.5, 10), s(8.5, 10, false)])).toEqual([
      { weight: 13, reps: [10, 9] },
      { weight: 8.5, reps: [10] },
    ]);
  });
  it('自重の種目は、重りがあるときだけ重量を出す', () => {
    expect(showsWeight(ex('plank'), 0)).toBe(false);
    expect(showsWeight(ex('plank'), 5)).toBe(true);
    expect(showsWeight(ex('squat'), 0)).toBe(true);
  });
});
