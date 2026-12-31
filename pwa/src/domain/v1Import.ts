import { isDateStr } from './date';
import type { BodyPart, Exercise, Session } from './types';

export interface V1Row {
  date: string;
  exercise: string;
  category: string;
  weight: number;
  reps: number;
  setNo: number;
  memo: string;
  /** エポックミリ秒 */
  createdAt: number;
}
export interface V1Totals {
  sets: number;
  /** 重量×回数の合計 */
  volume: number;
  dates: string[];
}
export interface V1Export {
  format: 'phisilog-v1';
  rows: V1Row[];
  totals: V1Totals;
}

const PARTS: Record<string, BodyPart> = {
  胸: 'chest',
  背中: 'back',
  脚: 'legs',
  肩: 'shoulders',
  腕: 'arms',
  腹: 'abs',
  腹筋: 'abs',
};

export function parseV1(text: string): V1Export {
  const invalid = new Error('PhisiLog の移行ファイルではないか、内容が壊れています');
  let d: V1Export;
  try {
    d = JSON.parse(text) as V1Export;
  } catch {
    throw invalid;
  }
  const ok =
    d?.format === 'phisilog-v1' &&
    Array.isArray(d.rows) &&
    d.rows.length > 0 &&
    d.rows.every(
      (r) =>
        isDateStr(r.date) &&
        typeof r.exercise === 'string' &&
        r.exercise !== '' &&
        Number.isFinite(r.weight) &&
        Number.isInteger(r.reps) &&
        Number.isFinite(r.createdAt),
    );
  if (!ok || !sameTotals(totalsOfRows(d.rows), d.totals)) throw invalid;
  return d;
}

const round = (n: number): number => Math.round(n * 100) / 100;
const uniq = (a: string[]): string[] => [...new Set(a)].sort();

export function totalsOfRows(rows: V1Row[]): V1Totals {
  return {
    sets: rows.length,
    volume: round(rows.reduce((t, r) => t + r.weight * r.reps, 0)),
    dates: uniq(rows.map((r) => r.date)),
  };
}
export function totalsOfSessions(sessions: Session[]): V1Totals {
  const sets = sessions.flatMap((s) => s.sets);
  return {
    sets: sets.length,
    volume: round(sets.reduce((t, x) => t + x.weight * x.reps, 0)),
    dates: uniq(sessions.map((s) => s.date)),
  };
}
export const sameTotals = (a: V1Totals, b: V1Totals | undefined): boolean =>
  !!b && a.sets === b.sets && a.volume === b.volume && JSON.stringify(a.dates) === JSON.stringify(b.dates);

/** 同じ日・同じ種目を1つの記録にまとめる。ID を固定し、2回取り込んでも増えないようにする */
export function buildFromV1(data: V1Export, exercises: Exercise[]): { sessions: Session[]; newExercises: Exercise[] } {
  const byName = new Map(exercises.map((e) => [e.name, e]));
  const newExercises: Exercise[] = [];
  const groups = new Map<string, Session>();
  const rows = [...data.rows].sort((a, b) => a.createdAt - b.createdAt || a.setNo - b.setNo);
  for (const r of rows) {
    let e = byName.get(r.exercise);
    if (!e) {
      e = {
        id: `v1-ex-${newExercises.length + 1}`,
        name: r.exercise,
        bodyPart: PARTS[r.category] ?? 'arms',
        equipment: 'dumbbell',
        big3: null,
        unit: 'reps',
        perSide: false,
        archived: false,
        order: exercises.length + newExercises.length,
      };
      newExercises.push(e);
      byName.set(e.name, e);
    }
    const id = `v1-${r.date}-${e.id}`;
    let s = groups.get(id);
    if (!s) {
      s = {
        id,
        date: r.date,
        place: 'home',
        exerciseId: e.id,
        sets: [],
        memo: r.memo,
        shoulder: null,
        target: null,
        source: 'v1',
        createdAt: r.createdAt,
        updatedAt: r.createdAt,
      };
      groups.set(id, s);
    }
    s.sets.push({ weight: r.weight, reps: r.reps, done: true });
  }
  return { sessions: [...groups.values()], newExercises };
}
