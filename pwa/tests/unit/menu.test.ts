import { describe, expect, it } from 'vitest';
import { addDays } from '@/domain/date';
import { planToday, shouldSeeDoctor, updateShoulder } from '@/domain/menu';
import type { Session, ShoulderStatus } from '@/domain/types';
import { EX, ses } from './helpers';

const plan = (today: string, sessions: Session[], o: { gym?: string; shoulder?: ShoulderStatus } = {}) =>
  planToday({ today, sessions, exercises: EX, nextGymDate: o.gym ?? null, shoulder: o.shoulder ?? null });
const id = (p: ReturnType<typeof plan>) => p.next?.exercise.id;
const one = (d: string, e: string, o: Partial<Session> = {}) => ses(d, e, [[10, 10]], o);

describe('自宅の順番', () => {
  it('背中→胸→脚→肩→腕・腹(2種目)→背中 と回り、肩は種目が交互になる', () => {
    const log: Session[] = [];
    const seen: string[] = [];
    let day = '2027-01-01';
    for (let i = 0; i < 12; i++) {
      const p = plan(day, log);
      seen.push(id(p)!);
      log.push(one(day, id(p)!));
      if (plan(day, log).done) day = addDays(day, 1);
    }
    expect(seen).toEqual([
      'one-hand-row',
      'dumbbell-press',
      'bulgarian-squat',
      'shoulder-press',
      'triceps-extension',
      'plank',
      'one-hand-row',
      'dumbbell-press',
      'bulgarian-squat',
      'side-raise',
      'triceps-extension',
      'plank',
    ]);
  });
  it('何日休んでも、続きから始まる', () => {
    const log = [one('2027-01-01', 'one-hand-row'), one('2027-01-02', 'dumbbell-press')];
    expect(id(plan('2027-01-03', log))).toBe('bulgarian-squat');
    expect(id(plan('2027-02-20', log))).toBe('bulgarian-squat');
  });
  it('1種目で今日は完了。「もう1種目」用に次の部位も返す', () => {
    const p = plan('2027-01-01', [one('2027-01-01', 'one-hand-row')]);
    expect(p.done).toBe(true);
    expect(id(p)).toBe('dumbbell-press');
  });
});

describe('ジムとの重なり', () => {
  const log = [one('2027-01-01', 'one-hand-row')];
  it('前日は胸・脚を避け、避けた部位は後で出る', () => {
    expect(id(plan('2027-01-02', log, { gym: '2027-01-03' }))).toBe('shoulder-press');
    const after = [...log, one('2027-01-02', 'shoulder-press')];
    expect(id(plan('2027-01-03', after))).toBe('dumbbell-press');
  });
  it('翌日も避ける。2日後には戻る', () => {
    const gym = [one('2027-01-01', 'squat', { place: 'gym' }), one('2027-01-01', 'bench-press', { place: 'gym' })];
    expect(['dumbbell-press', 'bulgarian-squat']).not.toContain(id(plan('2027-01-02', gym)));
    const more = [
      ...gym,
      one('2027-01-02', 'one-hand-row'),
      one('2027-01-02', 'shoulder-press'),
      one('2027-01-02', 'triceps-extension'),
      one('2027-01-02', 'plank'),
    ];
    expect(id(plan('2027-01-03', more))).toBe('bulgarian-squat');
  });
});

describe('ジムの日', () => {
  const G = { place: 'gym' as const };
  it('今日の場所を選ぶと予定日より優先し、予定日は次の判定に残る', () => {
    const base = { today: '2027-01-10', sessions: [], exercises: EX, shoulder: null };
    expect(id(planToday({ ...base, nextGymDate: '2027-01-12', gymToday: true }))).toBe('squat');
    expect(id(planToday({ ...base, nextGymDate: '2027-01-10', gymToday: false }))).toBe('one-hand-row');
    const back = [one('2027-01-09', 'one-hand-row')];
    expect(id(planToday({ ...base, sessions: back, nextGymDate: '2027-01-11', gymToday: false }))).toBe(
      'shoulder-press',
    );
  });
  it('初回はスクワットとデッドリフトを計測し、3つ終えたら完了', () => {
    const d = '2027-01-10';
    const log: Session[] = [];
    const p1 = plan(d, log, { gym: d });
    expect(id(p1)).toBe('squat');
    expect(p1.next?.calibration?.[0]).toEqual({ weight: 20, reps: 5, done: false });
    log.push(ses(d, 'squat', [[100, 5]], G));
    const p2 = plan(d, log, { gym: d });
    expect(id(p2)).toBe('bench-press');
    expect(p2.next?.calibration).toBeNull();
    expect(p2.next?.prescription).toMatchObject({ weight: 75, reps: 5, sets: 3 });
    log.push(ses(d, 'bench-press', [[75, 5]], G));
    expect(id(plan(d, log, { gym: d }))).toBe('deadlift');
    log.push(ses(d, 'deadlift', [[120, 5]], G));
    expect(plan(d, log, { gym: d })).toEqual({ done: true, next: null });
  });
  it('スクワットとベンチプレスの順番は毎回入れ替わる', () => {
    const log = [ses('2027-01-10', 'squat', [[100, 5]], G), ses('2027-01-10', 'bench-press', [[75, 5]], G)];
    expect(id(plan('2027-01-17', log, { gym: '2027-01-17' }))).toBe('bench-press');
    log.push(ses('2027-01-17', 'bench-press', [[75, 5]], G), ses('2027-01-17', 'squat', [[100, 5]], G));
    const p = plan('2027-01-24', log, { gym: '2027-01-24' });
    expect(id(p)).toBe('squat');
    expect(p.next?.calibration).toBeNull();
  });
});

describe('肩', () => {
  it('痛い間は胸・肩・腕を出さない', () => {
    const log: Session[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const d = addDays('2027-01-01', i);
      const e = id(plan(d, log, { shoulder: 'pain' }))!;
      seen.add(e);
      log.push(one(d, e));
    }
    expect([...seen].sort()).toEqual(['bulgarian-squat', 'one-hand-row', 'plank']);
    const gym = [one('2027-01-20', 'squat')];
    expect(id(plan('2027-01-20', gym, { gym: '2027-01-20', shoulder: 'pain' }))).toBe('deadlift');
  });
  it('同じ状態が続けば開始日を保ち、2週間で受診を勧める', () => {
    const a = updateShoulder(null, 'pain', '2027-01-01');
    const b = updateShoulder(a, 'pain', '2027-01-10');
    expect(b.since).toBe('2027-01-01');
    expect(shouldSeeDoctor(b, '2027-01-14')).toBe(false);
    expect(shouldSeeDoctor(b, '2027-01-15')).toBe(true);
    expect(updateShoulder(b, 'ok', '2027-01-16').since).toBe('2027-01-16');
    expect(updateShoulder(b, 'ok', '2027-01-05')).toBe(b);
  });
});
