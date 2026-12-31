import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearDraft, loadDraft, saveDraft, unfinishedDrafts, type Draft } from '@/domain/draft';

const D = '2027-01-10';
const draft = (exerciseId: string, done: number, date = D): Draft => ({
  exerciseId,
  date,
  place: 'home',
  sets: [0, 1, 2].map((i) => ({ weight: 13, reps: 10, done: i < done })),
  target: null,
  shoulder: null,
  memo: '',
});

describe('途中の記録', () => {
  beforeEach(() => {
    const box = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => box.get(k) ?? null,
      setItem: (k: string, v: string) => void box.set(k, v),
    });
  });
  it('別の種目を始めても、前の途中の記録は消えない', () => {
    saveDraft(draft('dumbbell-curl', 2), D, 1);
    saveDraft(draft('side-raise', 1), D, 2);
    expect(loadDraft('dumbbell-curl', D)?.sets.filter((s) => s.done)).toHaveLength(2);
    expect(unfinishedDrafts().map((d) => d.draft.exerciseId)).toEqual(['side-raise', 'dumbbell-curl']);
  });
  it('画面の中で日付を変えても、開いたときの日付で見つかる', () => {
    saveDraft(draft('dumbbell-curl', 1, '2027-01-08'), D);
    expect(loadDraft('dumbbell-curl', D)?.date).toBe('2027-01-08');
    expect(unfinishedDrafts()).toHaveLength(1);
  });
  it('終えたら、その種目の分だけ消える', () => {
    saveDraft(draft('dumbbell-curl', 2), D);
    saveDraft(draft('side-raise', 1), D);
    clearDraft('side-raise', D);
    expect(unfinishedDrafts().map((d) => d.draft.exerciseId)).toEqual(['dumbbell-curl']);
  });
  it('1セットも終えていない下書きは続きに出さず、日が変われば捨てる', () => {
    saveDraft(draft('plank', 0), D);
    expect(unfinishedDrafts()).toEqual([]);
    saveDraft(draft('side-raise', 1), '2027-01-11');
    expect(loadDraft('plank', D)).toBeNull();
  });
  it('壊れた値があっても読める', () => {
    localStorage.setItem('phisilog:drafts', '{"a":null,"b":{"draft":{}}}');
    expect(unfinishedDrafts()).toEqual([]);
  });
});
