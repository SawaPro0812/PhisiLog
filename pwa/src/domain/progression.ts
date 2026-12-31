import { baseOf, type Base } from './defaultExercises';
import type { Exercise, Session, SetRecord, ShoulderStatus, Target } from './types';

/** 自宅の可変式ダンベルで実際に作れる重量(片方) */
export const DUMBBELL_STEP = 4.5;
export const DUMBBELL_WEIGHTS: readonly number[] = Array.from({ length: 9 }, (_, i) => 4 + i * DUMBBELL_STEP);
export const BARBELL_STEP = 2.5;
const REP_BONUS = 2;
const SECONDS_STEP = 5;
const SECONDS_MAX = 120;

/** ± ボタン1回分。ダンベルは必ず実在する重量に止まる */
export function stepWeight(e: Exercise, weight: number, dir: 1 | -1): number {
  if (e.equipment === 'dumbbell') {
    const list = dir === 1 ? DUMBBELL_WEIGHTS : [...DUMBBELL_WEIGHTS].reverse();
    return list.find((w) => (dir === 1 ? w > weight : w < weight)) ?? list[list.length - 1];
  }
  return Math.max(0, weight + dir * BARBELL_STEP);
}

const isLowerBody = (e: Exercise): boolean => e.bodyPart === 'legs' || e.big3 === 'deadlift';
const floorTo = (v: number, step: number): number => Math.floor(v / step + 1e-9) * step;

/**
 * 限界に挑んだセット(目標より重い重量を、少ない回数だけ)は次回の重量の基準にしない。
 * 例: 90kg×1回を記録しても、次回を 90kg×5回 にはしない
 */
function withoutMaxAttempts(s: Session, base: Base): Session {
  const isMaxAttempt = (x: SetRecord): boolean =>
    x.reps < base.reps * 0.6 && !(s.target && x.weight <= s.target.weight);
  return { ...s, sets: s.sets.filter((x) => x.done && !isMaxAttempt(x)) };
}

/** 一番多く行った重量。同数なら重いほう */
function workingWeight(s: Session): number {
  const count = new Map<number, number>();
  for (const x of s.sets) if (x.done) count.set(x.weight, (count.get(x.weight) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
}

interface Outcome {
  weight: number;
  reps: number;
  result: 'hit' | 'miss' | 'unknown';
}

function outcomeOf(s: Session, base: Base): Outcome {
  const weight = workingWeight(s);
  const reps = s.target?.reps ?? base.reps;
  const sets = s.target?.sets ?? base.sets;
  const cleared = s.sets.filter((x) => x.done && x.weight >= weight && x.reps >= reps).length;
  // 目標なしの記録(計測の日・移行データ)は、未達でも失敗とは数えない
  return { weight, reps, result: cleared >= sets ? 'hit' : s.target ? 'miss' : 'unknown' };
}

export interface Prescription extends Target {
  reason: string;
}

function increase(e: Exercise, base: Base, o: Outcome): Prescription {
  const { sets } = base;
  if (e.unit === 'seconds') {
    const reps = Math.min(SECONDS_MAX, o.reps + SECONDS_STEP);
    return { weight: o.weight, reps, sets, reason: reps > o.reps ? '前回達成 → 5秒のばす' : '前回と同じ' };
  }
  if (e.equipment === 'bodyweight') {
    return { weight: o.weight, reps: o.reps + REP_BONUS, sets, reason: '前回達成 → 回数を+2' };
  }
  if (e.equipment === 'dumbbell') {
    // 1段が4.5kgと大きいので、先に回数を増やしてから重量を上げる
    if (o.reps < base.reps + REP_BONUS)
      return { weight: o.weight, reps: base.reps + REP_BONUS, sets, reason: '前回達成 → 回数を+2' };
    const weight = stepWeight(e, o.weight, 1);
    if (weight <= o.weight) return { weight: o.weight, reps: o.reps, sets, reason: '最大の重量を維持' };
    return { weight, reps: base.reps, sets, reason: `前回達成 → 片方 +${weight - o.weight}kg` };
  }
  const inc = isLowerBody(e) ? 5 : 2.5;
  return { weight: o.weight + inc, reps: o.reps, sets, reason: `前回達成 → +${inc}kg` };
}

function decrease(e: Exercise, base: Base, o: Outcome): Prescription {
  const { sets } = base;
  if (e.equipment === 'dumbbell' && o.reps > base.reps)
    return { weight: o.weight, reps: base.reps, sets, reason: '2回続けて未達 → 回数を戻す' };
  if (e.equipment === 'dumbbell')
    return { weight: stepWeight(e, o.weight, -1), reps: base.reps, sets, reason: '2回続けて未達 → 1段下げる' };
  if (e.equipment === 'bodyweight') {
    const step = e.unit === 'seconds' ? SECONDS_STEP : REP_BONUS;
    return { weight: o.weight, reps: Math.max(step, o.reps - step), sets, reason: '2回続けて未達 → 少し減らす' };
  }
  const weight = Math.max(0, Math.min(floorTo(o.weight * 0.95, BARBELL_STEP), o.weight - BARBELL_STEP));
  return { weight, reps: o.reps, sets, reason: '2回続けて未達 → 約5%下げる' };
}

export const byNewest = (a: Session, b: Session): number =>
  a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1;

/** 次回の重量・回数・セット数。sessions は全種目が混ざっていてよい */
export function prescribe(e: Exercise, sessions: Session[], shoulder: ShoulderStatus | null): Prescription {
  const base = baseOf(e);
  const history = sessions
    .filter((s) => s.exerciseId === e.id)
    .map((s) => withoutMaxAttempts(s, base))
    .filter((s) => s.sets.length > 0)
    .sort(byNewest);
  if (!history.length) return { weight: base.weight, reps: base.reps, sets: base.sets, reason: 'はじめての種目' };

  const last = outcomeOf(history[0], base);
  const keep: Prescription = { weight: last.weight, reps: last.reps, sets: base.sets, reason: '前回と同じ' };
  if (last.result === 'hit') {
    const shoulderWork = e.bodyPart === 'chest' || e.bodyPart === 'shoulders';
    if (shoulderWork && shoulder && shoulder !== 'ok') return { ...keep, reason: '肩の様子を見て据え置き' };
    return increase(e, base, last);
  }
  const before = history[1] && outcomeOf(history[1], base);
  if (last.result === 'miss' && before?.result === 'miss' && before.weight === last.weight && before.reps === last.reps)
    return decrease(e, base, last);
  return last.result === 'miss' ? { ...keep, reason: '前回未達 → もう一度' } : keep;
}
