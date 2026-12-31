import { formatKg } from './strength';
import type { Exercise, SetRecord, Target } from './types';

export const repUnit = (e: Exercise): string => (e.unit === 'seconds' ? '秒' : '回');

const weightText = (e: Exercise, kg: number): string =>
  kg === 0 && e.equipment === 'bodyweight' ? '' : `${e.equipment === 'dumbbell' ? '片方' : ''}${formatKg(kg)}kg`;

/** 例: 片方17.5kg × 左右10回 × 4セット */
export function targetText(e: Exercise, t: Target): string {
  return [weightText(e, t.weight), `${e.perSide ? '左右' : ''}${t.reps}${repUnit(e)}`, `${t.sets}セット`]
    .filter(Boolean)
    .join(' × ');
}

/** 例: 片方13kg 10・10・10回 / 片方8.5kg 10回 */
export function setsText(e: Exercise, sets: SetRecord[]): string {
  const groups: { weight: number; reps: number[] }[] = [];
  for (const s of sets) {
    if (!s.done) continue;
    const g = groups.at(-1);
    if (g?.weight === s.weight) g.reps.push(s.reps);
    else groups.push({ weight: s.weight, reps: [s.reps] });
  }
  return groups.map((g) => `${weightText(e, g.weight)} ${g.reps.join('・')}${repUnit(e)}`.trim()).join(' / ');
}
