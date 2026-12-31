import { addDays, monthOf, monthsInclusive, prevMonthEnd } from './date';
import {
  LIFTS,
  type DateStr,
  type Exercise,
  type Goal,
  type Lift,
  type Profile,
  type Rival,
  type Session,
  type SetRecord,
} from './types';

export const WINDOW_DAYS = 90;
export const MAX_REPS_FOR_ESTIMATE = 10;

/** Epley。1回は実測なので重量そのまま。10回を超えるセットは精度が落ちるため使わない */
export function estimateMax(weight: number, reps: number): number | null {
  if (!(weight > 0) || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS_FOR_ESTIMATE) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

export interface LiftMax {
  kg: number;
  /** false なら1回を実際に挙げた実測値 */
  estimated: boolean;
  date: DateStr;
}

export function bestOfSets(sets: SetRecord[]): Omit<LiftMax, 'date'> | null {
  let best: Omit<LiftMax, 'date'> | null = null;
  for (const s of sets) {
    if (!s.done) continue;
    const kg = estimateMax(s.weight, s.reps);
    if (kg === null) continue;
    const estimated = s.reps !== 1;
    // 同じ値なら実測を優先する
    if (!best || kg > best.kg || (kg === best.kg && !estimated)) best = { kg, estimated };
  }
  return best;
}

export type LiftMaxes = Record<Lift, LiftMax | null>;

/** asOf 時点での、直近90日の種目別の最大値。バーベル以外は BIG3 に数えない */
export function liftMaxes(sessions: Session[], exercises: Exercise[], asOf: DateStr): LiftMaxes {
  const liftOf = new Map(exercises.filter((e) => e.big3 && e.equipment === 'barbell').map((e) => [e.id, e.big3!]));
  const from = addDays(asOf, -(WINDOW_DAYS - 1));
  const out: LiftMaxes = { squat: null, bench: null, deadlift: null };
  for (const s of sessions) {
    const lift = liftOf.get(s.exerciseId);
    if (!lift || s.date < from || s.date > asOf) continue;
    const b = bestOfSets(s.sets);
    if (b && (!out[lift] || b.kg > out[lift].kg)) out[lift] = { ...b, date: s.date };
  }
  return out;
}

/** 1種目でも欠けていれば null(未計測) */
export function totalOf(m: Record<Lift, { kg: number } | null>): number | null {
  let sum = 0;
  for (const l of LIFTS) {
    const v = m[l];
    if (!v) return null;
    sum += v.kg;
  }
  return sum;
}

/** asOf 時点での友達の種目別の値(種目ごとに一番新しい記録) */
export function rivalMaxes(rival: Rival | null, asOf: DateStr): Record<Lift, { kg: number; date: DateStr } | null> {
  const out: Record<Lift, { kg: number; date: DateStr } | null> = { squat: null, bench: null, deadlift: null };
  for (const r of rival?.records ?? []) {
    if (r.date > asOf) continue;
    const cur = out[r.lift];
    if (!cur || r.date >= cur.date) out[r.lift] = { kg: r.weightKg, date: r.date };
  }
  return out;
}

export interface GapView {
  mine: LiftMaxes;
  theirs: Record<Lift, { kg: number; date: DateStr } | null>;
  /** 自分 - 友達。どちらかの合計が無ければ null */
  diff: number | null;
  /** 前月末と比べて差が何kg縮まったか(広がれば負)。前月末の合計が無ければ null */
  closed: number | null;
}

export function gapView(sessions: Session[], exercises: Exercise[], rival: Rival | null, today: DateStr): GapView {
  const at = (d: DateStr) => {
    const me = totalOf(liftMaxes(sessions, exercises, d));
    const you = totalOf(rivalMaxes(rival, d));
    return me === null || you === null ? null : me - you;
  };
  const diff = at(today);
  const prev = at(prevMonthEnd(today));
  return {
    mine: liftMaxes(sessions, exercises, today),
    theirs: rivalMaxes(rival, today),
    diff,
    closed: diff === null || prev === null ? null : diff - prev,
  };
}

/**
 * 今月の目標。前月末の合計(無ければ今月はじめて測れた合計)から、期限の月までの残りを均等に割る。
 * 手で変えた値があればそれを使う。
 */
export function monthlyTarget(
  sessions: Session[],
  exercises: Exercise[],
  goal: Goal,
  override: Profile['monthlyOverride'],
  today: DateStr,
): { kg: number; manual: boolean } | null {
  if (override?.month === monthOf(today)) return { kg: override.totalKg, manual: true };
  let start: number | null = null;
  for (let d = prevMonthEnd(today); d <= today && start === null; d = addDays(d, 1)) {
    start = totalOf(liftMaxes(sessions, exercises, d));
  }
  if (start === null) return null;
  if (start >= goal.totalKg) return { kg: goal.totalKg, manual: false };
  const months = Math.max(1, monthsInclusive(today, goal.deadline));
  return { kg: Math.ceil(start + (goal.totalKg - start) / months), manual: false };
}

/** 小数は1桁まで。整数なら小数点を出さない */
export const formatKg = (kg: number): string => String(Math.round(kg * 10) / 10);
