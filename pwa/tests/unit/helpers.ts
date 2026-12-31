import { DEFAULT_EXERCISES } from '@/domain/defaultExercises';
import type { Exercise, Session, SetRecord, Target } from '@/domain/types';

export const EX: Exercise[] = [...DEFAULT_EXERCISES];
export const ex = (id: string): Exercise => EX.find((e) => e.id === id)!;

let n = 0;
export function ses(date: string, exerciseId: string, sets: [number, number][], o: Partial<Session> = {}): Session {
  n++;
  return {
    id: `s${n}`,
    date,
    place: 'home',
    exerciseId,
    sets: sets.map(([weight, reps]): SetRecord => ({ weight, reps, done: true })),
    memo: '',
    shoulder: null,
    target: null,
    source: 'app',
    createdAt: n,
    updatedAt: n,
    ...o,
  };
}
export const target = (weight: number, reps: number, sets: number): { target: Target } => ({
  target: { weight, reps, sets },
});
export const rep = (n: number, s: [number, number]): [number, number][] => Array.from({ length: n }, () => s);
