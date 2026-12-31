import { describe, expect, it } from 'vitest';
import { estimateMax, bestOfSets, formatKg, gapView, liftMaxes, monthlyTarget, totalOf } from '@/domain/strength';
import type { Rival } from '@/domain/types';
import { EX, ses } from './helpers';

const big3 = (date: string, s: number, b: number, d: number) => [
  ses(date, 'squat', [[s, 1]]),
  ses(date, 'bench-press', [[b, 1]]),
  ses(date, 'deadlift', [[d, 1]]),
];
const rival = (records: Rival['records']): Rival => ({
  id: 'r',
  displayName: '友達',
  heightCm: 170,
  weightKg: 70,
  linkedUid: null,
  records,
});
const goal = { totalKg: 430, deadline: '2027-12-31', isProvisional: true };

describe('推定MAX', () => {
  it('Epley で計算し、1回は重量そのまま', () => {
    expect(estimateMax(75, 5)).toBeCloseTo(87.5);
    expect(estimateMax(90, 1)).toBe(90);
  });
  it('10回を超えるセットと無効な値は使わない', () => {
    expect(estimateMax(60, 10)).toBeCloseTo(80);
    expect(estimateMax(60, 11)).toBeNull();
    expect(estimateMax(0, 5)).toBeNull();
    expect(estimateMax(60, 0)).toBeNull();
  });
  it('実測か推定かを区別し、終えていないセットは数えない', () => {
    expect(bestOfSets([{ weight: 90, reps: 1, done: true }])).toEqual({ kg: 90, estimated: false });
    expect(
      bestOfSets([
        { weight: 75, reps: 5, done: true },
        { weight: 200, reps: 5, done: false },
      ]),
    ).toEqual({ kg: 87.5, estimated: true });
  });
});

describe('BIG3合計', () => {
  it('1種目でも欠けたら未計測', () => {
    const m = liftMaxes(
      [ses('2027-01-10', 'squat', [[100, 5]]), ses('2027-01-10', 'bench-press', [[75, 5]])],
      EX,
      '2027-01-10',
    );
    expect(m.deadlift).toBeNull();
    expect(totalOf(m)).toBeNull();
  });
  it('直近90日だけを見る(90日目は含み、91日目は含まない)', () => {
    const s = [ses('2027-01-01', 'squat', [[100, 1]])];
    expect(liftMaxes(s, EX, '2027-03-31').squat?.kg).toBe(100);
    expect(liftMaxes(s, EX, '2027-04-01').squat).toBeNull();
  });
  it('ダンベルプレスはベンチプレスに換算しない', () => {
    expect(liftMaxes([ses('2027-01-10', 'dumbbell-press', [[40, 5]])], EX, '2027-01-10').bench).toBeNull();
  });
});

describe('友達との差', () => {
  const full = rival([
    { lift: 'squat', weightKg: 130, date: '2027-01-01' },
    { lift: 'bench', weightKg: 140, date: '2027-01-01' },
    { lift: 'deadlift', weightKg: 160, date: '2027-01-01' },
  ]);
  it('差と、前月末からの縮まり幅を出す', () => {
    const s = [...big3('2027-01-20', 100, 90, 120), ...big3('2027-02-10', 105, 90, 125)];
    const g = gapView(s, EX, full, '2027-02-15');
    expect(g.diff).toBe(320 - 430);
    expect(g.closed).toBe(10);
  });
  it('友達の未入力の値は補完せず、差を出さない', () => {
    const g = gapView(big3('2027-01-20', 100, 90, 120), EX, rival([full.records[1]]), '2027-01-25');
    expect(g.diff).toBeNull();
    expect(g.theirs.bench?.kg).toBe(140);
    expect(g.theirs.squat).toBeNull();
  });
  it('友達の値は一番新しい記録を使う', () => {
    const r = rival([...full.records, { lift: 'bench', weightKg: 145, date: '2027-02-01' }]);
    expect(gapView([], EX, r, '2027-02-15').theirs.bench?.kg).toBe(145);
    expect(gapView([], EX, r, '2027-01-31').theirs.bench?.kg).toBe(140);
  });
});

describe('今月の目標', () => {
  it('前月末の合計から期限までの残り月数で割る', () => {
    const s = big3('2027-01-20', 100, 90, 120); // 310
    // 残り120kg、2月〜12月で11か月 → 310 + 10.9
    expect(monthlyTarget(s, EX, goal, null, '2027-02-10')).toEqual({ kg: 321, manual: false });
  });
  it('はじめて測った月は、その合計を出発点にする', () => {
    const s = big3('2027-01-20', 100, 90, 120);
    expect(monthlyTarget(s, EX, goal, null, '2027-01-25')).toEqual({ kg: 320, manual: false });
  });
  it('未計測なら出さず、手で変えた値はその月だけ優先する', () => {
    expect(monthlyTarget([], EX, goal, null, '2027-01-25')).toBeNull();
    const o = { month: '2027-01', totalKg: 300 };
    expect(monthlyTarget([], EX, goal, o, '2027-01-25')).toEqual({ kg: 300, manual: true });
    expect(monthlyTarget([], EX, goal, o, '2027-02-01')).toBeNull();
  });
  it('期限を過ぎていても壊れない', () => {
    expect(monthlyTarget(big3('2028-01-05', 100, 90, 120), EX, goal, null, '2028-01-10')?.kg).toBe(430);
  });
});

it('kg は小数1桁まで', () => {
  expect(formatKg(87.5)).toBe('87.5');
  expect(formatKg(316.6667)).toBe('316.7');
  expect(formatKg(90)).toBe('90');
});
