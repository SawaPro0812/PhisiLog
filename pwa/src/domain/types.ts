export type BodyPart = 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'abs';
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'bodyweight';
export type Lift = 'squat' | 'bench' | 'deadlift';
export type Place = 'home' | 'gym';
export type ShoulderStatus = 'ok' | 'uneasy' | 'pain';
/** 'YYYY-MM-DD'(日本時間) */
export type DateStr = string;

export interface Exercise {
  id: string;
  name: string;
  bodyPart: BodyPart;
  equipment: Equipment;
  big3: Lift | null;
  /** プランクのような時間で測る種目は seconds */
  unit: 'reps' | 'seconds';
  /** 左右それぞれ行う種目 */
  perSide: boolean;
  archived: boolean;
  order: number;
}

export interface SetRecord {
  /** ダンベルは片方の重量 */
  weight: number;
  reps: number;
  done: boolean;
}

export interface Target {
  weight: number;
  reps: number;
  sets: number;
}

export interface Session {
  id: string;
  date: DateStr;
  place: Place;
  exerciseId: string;
  sets: SetRecord[];
  memo: string;
  shoulder: ShoulderStatus | null;
  /** 記録時の目標。計測の日と移行データは null */
  target: Target | null;
  source: 'app' | 'v1';
  /** ミリ秒。同じ日の中の順番に使う */
  createdAt: number;
  updatedAt: number;
}

export interface Goal {
  totalKg: number;
  deadline: DateStr;
  isProvisional: boolean;
}

export interface ShoulderNow {
  status: ShoulderStatus;
  date: DateStr;
  /** 今の状態がいつから続いているか */
  since: DateStr;
}

export interface Profile {
  displayName: string;
  heightCm: number | null;
  weightKg: number | null;
  goal: Goal;
  /** 今月の目標を手で変えたとき */
  monthlyOverride: { month: string; totalKg: number } | null;
  nextGymDate: DateStr | null;
  shoulderNow: ShoulderNow | null;
}

export interface RivalRecord {
  lift: Lift;
  weightKg: number;
  date: DateStr;
}

export interface Rival {
  id: string;
  displayName: string;
  heightCm: number | null;
  weightKg: number | null;
  linkedUid: string | null;
  records: RivalRecord[];
}

export const LIFTS: readonly Lift[] = ['squat', 'bench', 'deadlift'];
export const LIFT_LABEL: Record<Lift, string> = {
  squat: 'スクワット',
  bench: 'ベンチプレス',
  deadlift: 'デッドリフト',
};
export const BODY_PARTS: readonly BodyPart[] = ['chest', 'back', 'legs', 'shoulders', 'arms', 'abs'];
export const BODY_PART_LABEL: Record<BodyPart, string> = {
  chest: '胸',
  back: '背中',
  legs: '脚',
  shoulders: '肩',
  arms: '腕',
  abs: '腹',
};
export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'バーベル',
  dumbbell: 'ダンベル',
  machine: 'マシン',
  bodyweight: '自重',
};
export const SHOULDER_LABEL: Record<ShoulderStatus, string> = { ok: '問題なし', uneasy: '違和感', pain: '痛い' };
