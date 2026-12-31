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
const KEY = 'phisilog:draft';

export function loadDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Draft | null;
    return d && Array.isArray(d.sets) ? d : null;
  } catch {
    return null;
  }
}
export function saveDraft(d: Draft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // 保存できなくても記録は続けられる
  }
}
export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 同上
  }
}
