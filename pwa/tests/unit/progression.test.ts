import { describe, expect, it } from 'vitest';
import { DUMBBELL_WEIGHTS, prescribe, stepWeight } from '@/domain/progression';
import { ex, rep, ses, target } from './helpers';

const press = ex('dumbbell-press');
const bench = ex('bench-press');
const pick = (p: { weight: number; reps: number; sets: number }) => [p.weight, p.reps, p.sets];

describe('ダンベルの刻み', () => {
  it('4〜40kg を 4.5kg 刻みで動き、端で止まる', () => {
    expect(DUMBBELL_WEIGHTS).toEqual([4, 8.5, 13, 17.5, 22, 26.5, 31, 35.5, 40]);
    expect(stepWeight(press, 17.5, 1)).toBe(22);
    expect(stepWeight(press, 17.5, -1)).toBe(13);
    expect(stepWeight(press, 40, 1)).toBe(40);
    expect(stepWeight(press, 4, -1)).toBe(4);
  });
  it('刻みから外れた値からは、隣の実在する重量へ動く', () => {
    expect(stepWeight(press, 20, 1)).toBe(22);
    expect(stepWeight(press, 20, -1)).toBe(17.5);
  });
});

describe('重量の増減', () => {
  it('記録が無ければ初期値', () => {
    expect(pick(prescribe(press, [], null))).toEqual([17.5, 10, 3]);
    expect(pick(prescribe(bench, [], null))).toEqual([75, 5, 3]);
  });
  it('ダンベル: 達成 → 回数+2 → それも達成 → 1段上げて回数を戻す', () => {
    const a = ses('2027-01-01', press.id, rep(3, [17.5, 10]), target(17.5, 10, 3));
    expect(pick(prescribe(press, [a], null))).toEqual([17.5, 12, 3]);
    const b = ses('2027-01-06', press.id, rep(3, [17.5, 12]), target(17.5, 12, 3));
    expect(pick(prescribe(press, [a, b], null))).toEqual([22, 10, 3]);
  });
  it('ダンベル: 2回続けて未達なら回数を戻し、それでも続けば1段下げる', () => {
    const miss = (d: string, r: number) => ses(d, press.id, rep(3, [22, r - 1]), target(22, r, 3));
    expect(pick(prescribe(press, [miss('2027-01-01', 12)], null))).toEqual([22, 12, 3]);
    expect(pick(prescribe(press, [miss('2027-01-01', 12), miss('2027-01-06', 12)], null))).toEqual([22, 10, 3]);
    expect(pick(prescribe(press, [miss('2027-01-01', 10), miss('2027-01-06', 10)], null))).toEqual([17.5, 10, 3]);
  });
  it('バーベル: 上半身 +2.5kg、下半身 +5kg', () => {
    const hit = (id: string, w: number, n: number) => ses('2027-01-01', id, rep(n, [w, 5]), target(w, 5, n));
    expect(prescribe(bench, [hit('bench-press', 75, 3)], null).weight).toBe(77.5);
    expect(prescribe(ex('squat'), [hit('squat', 100, 3)], null).weight).toBe(105);
    expect(prescribe(ex('deadlift'), [hit('deadlift', 120, 2)], null).weight).toBe(125);
  });
  it('バーベル: 2回続けて未達なら約5%下げ、2.5kg刻みにそろえる', () => {
    const miss = (d: string) => ses(d, bench.id, rep(3, [80, 4]), target(80, 5, 3));
    expect(prescribe(bench, [miss('2027-01-01')], null).weight).toBe(80);
    expect(prescribe(bench, [miss('2027-01-01'), miss('2027-01-08')], null).weight).toBe(75);
  });
  it('肩に違和感があれば胸・肩は上げない。ほかの部位は上げる', () => {
    const a = ses('2027-01-01', press.id, rep(3, [17.5, 10]), target(17.5, 10, 3));
    expect(pick(prescribe(press, [a], 'uneasy'))).toEqual([17.5, 10, 3]);
    const row = ses('2027-01-01', 'one-hand-row', rep(4, [17.5, 10]), target(17.5, 10, 4));
    expect(prescribe(ex('one-hand-row'), [row], 'uneasy').reps).toBe(12);
  });
  it('目標なしの記録は、セット数が足りなくても失敗と数えない', () => {
    const cal = ses('2027-01-01', 'squat', [
      [60, 5],
      [80, 5],
      [100, 5],
    ]);
    expect(pick(prescribe(ex('squat'), [cal], null))).toEqual([100, 5, 3]);
    const miss = ses('2027-01-08', 'squat', rep(3, [100, 4]), target(100, 5, 3));
    expect(prescribe(ex('squat'), [cal, miss], null).weight).toBe(100);
  });
  it('90kg×1回のような限界への挑戦は、次回の重量の基準にしない', () => {
    const max = ses('2026-12-28', bench.id, [[90, 1]], target(75, 5, 3));
    expect(pick(prescribe(bench, [max], null))).toEqual([75, 5, 3]);
    const normal = ses('2026-12-20', bench.id, rep(3, [75, 5]), target(75, 5, 3));
    expect(prescribe(bench, [normal, max], null).weight).toBe(77.5);
    // 目標の重量で回数が落ちたのは、挑戦ではなく未達
    const fail = (d: string) => ses(d, bench.id, rep(3, [80, 2]), target(80, 5, 3));
    expect(prescribe(bench, [fail('2027-01-01'), fail('2027-01-08')], null).weight).toBe(75);
  });
  it('プランクは5秒ずつのばす', () => {
    const a = ses('2027-01-01', 'plank', rep(3, [0, 30]), target(0, 30, 3));
    expect(pick(prescribe(ex('plank'), [a], null))).toEqual([0, 35, 3]);
  });
  it('v1 の記録(17.5kg で全セット10回以上)から次を決められる', () => {
    const v1 = ses(
      '2026-09-25',
      press.id,
      [
        [17.5, 10],
        [17.5, 12],
        [17.5, 16],
        [17.5, 15],
      ],
      { source: 'v1' },
    );
    expect(pick(prescribe(press, [v1], null))).toEqual([17.5, 12, 3]);
  });
});
