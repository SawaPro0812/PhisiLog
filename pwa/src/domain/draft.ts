import type { DateStr, Place, SetRecord, ShoulderStatus, Target } from './types';

/** 記録の途中でアプリが閉じても続けられるよう、端末に残す下書き */
export interface Draft {
  exerciseId: string;
  date: DateStr;
  place: Place;
  sets: SetRecord[];
  target: Target | null;
  shoulder: ShoulderStatus | null;
  memo: string;
}
export interface SavedDraft {
  draft: Draft;
  /** 記録画面を開いたときの日付。画面の中で日付を変えても、同じ下書きとして扱うために使う */
  openedOn: DateStr;
  savedAt: number;
}

const KEY = 'phisilog:drafts';
const keyOf = (exerciseId: string, openedOn: DateStr): string => `${openedOn}|${exerciseId}`;

function readAll(): Record<string, SavedDraft> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, SavedDraft> | null;
    return Object.fromEntries(Object.entries(all ?? {}).filter(([, v]) => Array.isArray(v?.draft?.sets)));
  } catch {
    return {};
  }
}
function writeAll(all: Record<string, SavedDraft>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // 保存できなくても記録は続けられる
  }
}
const started = (d: Draft): boolean => d.sets.some((s) => s.done);

export function loadDraft(exerciseId: string, openedOn: DateStr): Draft | null {
  return readAll()[keyOf(exerciseId, openedOn)]?.draft ?? null;
}
/** 種目と日付ごとに残す。別の種目を始めても、途中の記録は消えない */
export function saveDraft(draft: Draft, openedOn: DateStr, now = Date.now()): void {
  // 1セットも終えていない古い下書きは、たまらないように捨てる
  const kept = Object.entries(readAll()).filter(([, v]) => started(v.draft) || v.openedOn >= openedOn);
  writeAll({ ...Object.fromEntries(kept), [keyOf(draft.exerciseId, openedOn)]: { draft, openedOn, savedAt: now } });
}
export function clearDraft(exerciseId: string, openedOn: DateStr): void {
  const all = readAll();
  delete all[keyOf(exerciseId, openedOn)];
  writeAll(all);
}
/** 1セット以上終えた、途中の記録。新しい順 */
export function unfinishedDrafts(): SavedDraft[] {
  return Object.values(readAll())
    .filter((v) => started(v.draft))
    .sort((a, b) => b.savedAt - a.savedAt);
}
