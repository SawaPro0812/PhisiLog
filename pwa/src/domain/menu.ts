import { addDays, diffDays } from './date';
import { calibrationSets } from './defaultExercises';
import { byNewest, prescribe, type Prescription } from './progression';
import { liftMaxes } from './strength';
import type { BodyPart, DateStr, Exercise, Session, SetRecord, ShoulderNow, ShoulderStatus } from './types';

interface Slot {
  key: string;
  label: string;
  parts: BodyPart[];
  exerciseIds: string[];
  /** both: 両方やって1日分 / rotate: 1日1つを交互に */
  mode: 'both' | 'rotate';
}

export const HOME_SLOTS: readonly Slot[] = [
  { key: 'back', label: '背中', parts: ['back'], exerciseIds: ['one-hand-row'], mode: 'rotate' },
  { key: 'chest', label: '胸', parts: ['chest'], exerciseIds: ['dumbbell-press'], mode: 'rotate' },
  { key: 'legs', label: '脚', parts: ['legs'], exerciseIds: ['bulgarian-squat'], mode: 'rotate' },
  {
    key: 'shoulders',
    label: '肩',
    parts: ['shoulders'],
    exerciseIds: ['shoulder-press', 'side-raise'],
    mode: 'rotate',
  },
  {
    key: 'arms-abs',
    label: '腕・腹',
    parts: ['arms', 'abs'],
    exerciseIds: ['triceps-extension', 'plank'],
    mode: 'both',
  },
];

export interface Plan {
  place: 'home' | 'gym';
  label: string;
  exercise: Exercise;
  prescription: Prescription;
  /** 計測の日だけ入る。軽い重量から並んだセット */
  calibration: SetRecord[] | null;
}

export interface TodayPlan {
  /** 今日の分は終わったか(終わっていても next には次の候補が入る) */
  done: boolean;
  next: Plan | null;
}

interface Input {
  today: DateStr;
  sessions: Session[];
  exercises: Exercise[];
  nextGymDate: DateStr | null;
  /** 今日の場所を選んだとき。選んでいなければ予定日で決める */
  gymToday?: boolean;
  shoulder: ShoulderStatus | null;
}

export function planToday(input: Input): TodayPlan {
  const past = input.sessions.filter((s) => s.date <= input.today).sort(byNewest);
  const ctx = { ...input, sessions: past };
  return (input.gymToday ?? input.nextGymDate === input.today) ? planGym(ctx) : planHome(ctx);
}

function planGym({ today, sessions, exercises, shoulder }: Input): TodayPlan {
  const byLift = new Map(exercises.filter((e) => e.big3 && !e.archived).map((e) => [e.big3!, e]));
  const squat = byLift.get('squat');
  const bench = byLift.get('bench');
  const deadlift = byLift.get('deadlift');

  // 前回のジムで先にやったほうを、今回は後にする
  const before = sessions.filter((s) => s.date < today && (s.exerciseId === squat?.id || s.exerciseId === bench?.id));
  const first = before.filter((s) => s.date === before[0]?.date).at(-1);
  const pair = first && first.exerciseId === squat?.id ? [bench, squat] : [squat, bench];

  const doneIds = new Set(sessions.filter((s) => s.date === today).map((s) => s.exerciseId));
  const menu = [...pair, deadlift].filter((e): e is Exercise => !!e && !(shoulder === 'pain' && e.big3 === 'bench'));
  const next = menu.find((e) => !doneIds.has(e.id));
  if (!next) return { done: true, next: null };

  const measured = liftMaxes(sessions, exercises, today)[next.big3!];
  const calibration = measured ? null : calibrationSets(next.big3);
  return {
    done: false,
    next: {
      place: 'gym',
      label: `ジム ${menu.indexOf(next) + 1}/${menu.length}`,
      exercise: next,
      prescription: prescribe(next, sessions, shoulder),
      calibration,
    },
  };
}

function planHome({ today, sessions, exercises, nextGymDate, shoulder }: Input): TodayPlan {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const usable = (id: string): boolean => {
    const e = byId.get(id);
    if (!e || e.archived) return false;
    // 肩が痛い間は背中・脚・腹だけにする
    return !(shoulder === 'pain' && !['back', 'legs', 'abs'].includes(e.bodyPart));
  };
  const lastOf = (test: (s: Session) => boolean): Session | undefined => sessions.find(test);
  const make = (slot: Slot, id: string): Plan => {
    const exercise = byId.get(id)!;
    return {
      place: 'home',
      label: slot.label,
      exercise,
      prescription: prescribe(exercise, sessions, shoulder),
      calibration: null,
    };
  };

  const todays = sessions.filter((s) => s.date === today);
  const doneIds = new Set(todays.map((s) => s.exerciseId));

  // 「腕・腹」は2つで1日分。片方だけ済んでいれば残りを出す
  for (const slot of HOME_SLOTS) {
    if (slot.mode !== 'both') continue;
    const ids = slot.exerciseIds.filter(usable);
    const rest = ids.filter((id) => !doneIds.has(id));
    if (rest.length && rest.length < ids.length) return { done: false, next: make(slot, rest[0]) };
  }

  // ジムの前日・当日・翌日は、ジムと重なる胸と脚を避ける
  const nearGym =
    nextGymDate === addDays(today, 1) ||
    sessions.some((s) => s.place === 'gym' && (s.date === today || s.date === addDays(today, -1)));

  const candidates = HOME_SLOTS.filter((slot) => slot.exerciseIds.some(usable))
    .filter((slot) => !(nearGym && (slot.key === 'chest' || slot.key === 'legs')))
    .map((slot, order) => ({
      slot,
      order,
      last: lastOf((s) => slot.parts.includes(byId.get(s.exerciseId)?.bodyPart as BodyPart)),
    }));
  // いちばん間が空いた部位を選ぶ。順番どおり続けていれば、前回の続きと同じになる
  candidates.sort((a, b) => {
    if (!a.last || !b.last) return a.last ? 1 : b.last ? -1 : a.order - b.order;
    return byNewest(b.last, a.last) || a.order - b.order;
  });
  const slot = candidates[0]?.slot;
  if (!slot) return { done: todays.length > 0, next: null };

  const ids = slot.exerciseIds.filter(usable);
  const id =
    slot.mode === 'both'
      ? ids[0]
      : [...ids].sort((a, b) => {
          const la = lastOf((s) => s.exerciseId === a);
          const lb = lastOf((s) => s.exerciseId === b);
          if (!la || !lb) return la ? 1 : lb ? -1 : 0;
          return byNewest(lb, la);
        })[0];
  return { done: todays.length > 0, next: make(slot, id) };
}

/** 肩の状態を更新する。同じ状態が続いていれば開始日を引き継ぐ */
export function updateShoulder(prev: ShoulderNow | null, status: ShoulderStatus, date: DateStr): ShoulderNow {
  if (prev && prev.date > date) return prev; // 過去の記録の編集では今の状態を変えない
  return { status, date, since: prev?.status === status ? prev.since : date };
}

/** 痛みが2週間続いているか */
export const shouldSeeDoctor = (s: ShoulderNow | null, today: DateStr): boolean =>
  s?.status === 'pain' && diffDays(s.since, today) >= 14;
