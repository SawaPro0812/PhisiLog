import { formatKg } from './strength';
import type { Exercise, SetRecord, Target } from './types';

/** 自重の種目で重りが無ければ、重量を出さない */
export const showsWeight = (e: Exercise, kg: number): boolean => kg > 0 || e.equipment !== 'bodyweight';

export const repUnit = (e: Exercise): string => (e.unit === 'seconds' ? '秒' : '回');

const weightText = (e: Exercise, kg: number): string =>
  !showsWeight(e, kg) ? '' : `${e.equipment === 'dumbbell' ? '片方' : ''}${formatKg(kg)}kg`;

/** 例: 片方17.5kg × 左右10回 × 4セット */
export function targetText(e: Exercise, t: Target): string {
  return [weightText(e, t.weight), `${e.perSide ? '左右' : ''}${t.reps}${repUnit(e)}`, `${t.sets}セット`]
    .filter(Boolean)
    .join(' × ');
}

export interface SetGroup {
  weight: number;
  reps: number[];
}
/** 終えたセットを、同じ重量が続くところでまとめる */
export function setGroups(sets: SetRecord[]): SetGroup[] {
  const groups: SetGroup[] = [];
  for (const s of sets) {
    if (!s.done) continue;
    const g = groups.at(-1);
    if (g?.weight === s.weight) g.reps.push(s.reps);
    else groups.push({ weight: s.weight, reps: [s.reps] });
  }
  return groups;
}
