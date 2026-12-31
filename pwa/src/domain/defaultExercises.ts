import type { BodyPart, Exercise, Lift, SetRecord } from './types';

const ex = (
  id: string,
  name: string,
  bodyPart: BodyPart,
  equipment: Exercise['equipment'],
  o: { big3?: Lift; unit?: 'seconds'; perSide?: boolean } = {},
): Omit<Exercise, 'order'> => ({
  id,
  name,
  bodyPart,
  equipment,
  big3: o.big3 ?? null,
  unit: o.unit ?? 'reps',
  perSide: o.perSide ?? false,
  archived: false,
});

export const DEFAULT_EXERCISES: readonly Exercise[] = [
  ex('squat', 'スクワット', 'legs', 'barbell', { big3: 'squat' }),
  ex('bench-press', 'ベンチプレス', 'chest', 'barbell', { big3: 'bench' }),
  ex('deadlift', 'デッドリフト', 'back', 'barbell', { big3: 'deadlift' }),
  ex('one-hand-row', 'ワンハンドロウ', 'back', 'dumbbell', { perSide: true }),
  ex('dumbbell-press', 'ダンベルプレス', 'chest', 'dumbbell'),
  ex('bulgarian-squat', 'ブルガリアンスクワット', 'legs', 'dumbbell', { perSide: true }),
  ex('shoulder-press', 'ショルダープレス', 'shoulders', 'dumbbell'),
  ex('side-raise', 'サイドレイズ', 'shoulders', 'dumbbell'),
  ex('triceps-extension', 'ダンベルエクステンション', 'arms', 'dumbbell'),
  ex('dumbbell-curl', 'ダンベルカール', 'arms', 'dumbbell'),
  ex('plank', 'プランク', 'abs', 'bodyweight', { unit: 'seconds' }),
].map((e, order) => ({ ...e, order }));

export interface Base {
  sets: number;
  reps: number;
  /** 記録が1つも無いときの重量 */
  weight: number;
}

const BASES: Record<string, Base> = {
  squat: { sets: 3, reps: 5, weight: 60 },
  'bench-press': { sets: 3, reps: 5, weight: 75 },
  deadlift: { sets: 2, reps: 5, weight: 60 },
  'one-hand-row': { sets: 4, reps: 10, weight: 17.5 },
  'dumbbell-press': { sets: 3, reps: 10, weight: 17.5 },
  'bulgarian-squat': { sets: 3, reps: 8, weight: 8.5 },
  'shoulder-press': { sets: 3, reps: 10, weight: 13 },
  'side-raise': { sets: 3, reps: 10, weight: 8.5 },
  'triceps-extension': { sets: 3, reps: 10, weight: 8.5 },
  'dumbbell-curl': { sets: 3, reps: 10, weight: 13 },
  plank: { sets: 3, reps: 30, weight: 0 },
};
const FALLBACK: Record<Exercise['equipment'], number> = { barbell: 20, dumbbell: 8.5, machine: 20, bodyweight: 0 };

export function baseOf(e: Exercise): Base {
  return BASES[e.id] ?? { sets: 3, reps: e.unit === 'seconds' ? 30 : 10, weight: FALLBACK[e.equipment] };
}

/** 計測の日: 軽い重量から上げていき、余裕を残して止める。挙げなかったセットは記録しない */
const CALIBRATION: Partial<Record<Lift, number[]>> = {
  squat: [20, 40, 60, 80, 100],
  deadlift: [40, 60, 80, 100, 120],
};
export function calibrationSets(lift: Lift | null): SetRecord[] | null {
  const w = lift && CALIBRATION[lift];
  return w ? w.map((weight) => ({ weight, reps: 5, done: false })) : null;
}
