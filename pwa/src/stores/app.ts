import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { todayJst } from '@/domain/date';
import { planToday, updateShoulder } from '@/domain/menu';
import { gapView, monthlyTarget, totalOf } from '@/domain/strength';
import type { DateStr, Exercise, Place, Profile, Rival, Session, ShoulderNow, ShoulderStatus } from '@/domain/types';
import { auth } from '@/firebase';
import * as authService from '@/services/authService';
import * as data from '@/services/dataService';
import { useUiStore } from './ui';

export type Status = 'loading' | 'signedOut' | 'noAccess' | 'ready';
const RIVAL_ID = 'main';
const PLACE_KEY = 'phisilog:place';

/** 今日の場所。その日だけの選択なので端末に置き、次のジムの予定日とは分ける */
interface PlaceToday {
  date: DateStr;
  place: Place;
}
function loadPlace(): PlaceToday | null {
  try {
    return JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as PlaceToday | null;
  } catch {
    return null;
  }
}

export const useAppStore = defineStore('app', () => {
  const ui = useUiStore();
  const status = ref<Status>('loading');
  const user = shallowRef<User | null>(null);
  const loginError = ref<string | null>(null);
  const bootError = ref<string | null>(null);

  const profile = ref<Profile | null>(null);
  const exercises = ref<Exercise[]>([]);
  const sessions = ref<Session[]>([]);
  const rivals = ref<Rival[]>([]);
  /** まだサーバーに届いていない記録がある */
  const pending = ref(false);
  const today = ref(todayJst());
  const placeToday = ref(loadPlace());

  /** 端末内への保存を待っている記録 */
  const waiting = new Set<{ id: string; updatedAt: number; resolve: (ok: boolean) => void }>();
  let stops: (() => void)[] = [];
  let bootTimer: ReturnType<typeof setTimeout> | undefined;

  function stop(): void {
    clearTimeout(bootTimer);
    stops.forEach((f) => f());
    stops = [];
    profile.value = null;
    exercises.value = [];
    sessions.value = [];
    rivals.value = [];
  }

  function onError(e: unknown): void {
    console.error('[firestore]', e);
    if ((e as { code?: string })?.code === 'permission-denied') {
      stop();
      status.value = 'noAccess';
    } else bootError.value = 'データを読み込めませんでした';
  }

  function start(u: User): void {
    stop();
    status.value = 'loading';
    bootError.value = null;
    let creating = false;
    const loaded = { exercises: false, sessions: false, rivals: false };
    // 4つそろってから表示する(「未計測」が一瞬出るのを防ぐ)
    const check = () => {
      if (!profile.value || !Object.values(loaded).every(Boolean)) return;
      clearTimeout(bootTimer);
      bootError.value = null;
      status.value = 'ready';
    };
    bootTimer = setTimeout(() => {
      bootError.value = navigator.onLine
        ? '読み込みに時間がかかっています'
        : '圏外です。はじめて使う端末では、一度通信が必要です';
    }, 10_000);

    stops = [
      data.watchProfile(u.uid, {
        data: (p) => {
          profile.value = p;
          check();
        },
        missing: () => {
          if (creating) return;
          creating = true;
          data.createInitialData(u.uid, data.initialProfile(u.displayName ?? '', '2027')).catch(onError);
        },
        error: onError,
      }),
      data.watchExercises(
        u.uid,
        (v) => {
          exercises.value = v.sort((a, b) => a.order - b.order);
          loaded.exercises = v.length > 0;
          check();
        },
        onError,
      ),
      data.watchSessions(
        u.uid,
        (v, p) => {
          sessions.value = v;
          for (const w of [...waiting])
            if (v.some((s) => s.id === w.id && s.updatedAt === w.updatedAt)) {
              waiting.delete(w);
              w.resolve(true);
            }
          pending.value = p;
          loaded.sessions = true;
          check();
        },
        onError,
      ),
      data.watchRivals(
        u.uid,
        (v) => {
          rivals.value = v;
          loaded.rivals = true;
          check();
        },
        onError,
      ),
    ];
  }

  let initialized: Promise<void> | null = null;
  function init(): Promise<void> {
    return (initialized ??= new Promise((resolve) => {
      void authService.redirectError().then((m) => (loginError.value = m ?? loginError.value));
      const refresh = () => (today.value = todayJst());
      document.addEventListener('visibilitychange', refresh);
      setInterval(refresh, 60_000);
      onAuthStateChanged(auth, (u) => {
        user.value = u;
        if (u) start(u);
        else {
          stop();
          status.value = 'signedOut';
        }
        resolve();
      });
    }));
  }

  const retry = (): void => {
    if (user.value) start(user.value);
  };
  async function signOut(): Promise<void> {
    stop();
    await authService.signOut();
  }

  // ---- 表示用の計算 ----
  const rival = computed(() => rivals.value.find((r) => r.id === RIVAL_ID) ?? null);
  const exerciseById = computed(() => new Map(exercises.value.map((e) => [e.id, e])));
  const gap = computed(() => gapView(sessions.value, exercises.value, rival.value, today.value));
  const total = computed(() => totalOf(gap.value.mine));
  const monthly = computed(() =>
    profile.value
      ? monthlyTarget(sessions.value, exercises.value, profile.value.goal, profile.value.monthlyOverride, today.value)
      : null,
  );
  const shoulder = computed(() => profile.value?.shoulderNow?.status ?? null);
  const isGym = computed(() =>
    placeToday.value?.date === today.value
      ? placeToday.value.place === 'gym'
      : profile.value?.nextGymDate === today.value,
  );
  const plan = computed(() =>
    planToday({
      today: today.value,
      sessions: sessions.value,
      exercises: exercises.value,
      nextGymDate: profile.value?.nextGymDate ?? null,
      gymToday: isGym.value,
      shoulder: shoulder.value,
    }),
  );

  // ---- 書き込み。圏外でも進めるよう完了は待たず、失敗だけ知らせる ----
  function write(p: Promise<void>): void {
    p.catch((e: unknown) => {
      console.error('[write]', e);
      ui.toast('保存できませんでした。もう一度お試しください', { kind: 'error' });
    });
  }
  const uid = (): string => {
    if (!user.value) throw new Error('not signed in');
    return user.value.uid;
  };

  const updateProfile = (patch: Partial<Profile>): void => write(data.updateProfile(uid(), patch));
  const saveExercise = (e: Exercise): void => write(data.saveExercise(uid(), e));
  const saveRival = (r: Omit<Rival, 'id'>): void => write(data.saveRival(uid(), { ...r, id: RIVAL_ID }));
  const deleteSession = (id: string): void => write(data.deleteSession(uid(), id));
  /** 変える前の状態を返す。押し間違えたときに、始まった日ごと戻すため */
  function setShoulder(s: ShoulderStatus): ShoulderNow | null {
    const before = profile.value?.shoulderNow ?? null;
    updateProfile({ shoulderNow: updateShoulder(before, s, today.value) });
    return before && { ...before };
  }
  function setPlace(place: Place): void {
    placeToday.value = { date: today.value, place };
    try {
      localStorage.setItem(PLACE_KEY, JSON.stringify(placeToday.value));
    } catch {
      // 残せなくても、開いている間は効く
    }
  }

  /**
   * 端末内に保存できたら true。圏外でも、ここまで来ればアプリを閉じても消えない
   * (サーバーへの送信は待たない)。
   */
  function saveSession(s: Session): Promise<boolean> {
    const prev = sessions.value.find((x) => x.id === s.id);
    // 肩の状態を新しく付けた・変えたときだけ、今の状態にも反映する
    const patch =
      s.shoulder && s.shoulder !== prev?.shoulder
        ? { shoulderNow: updateShoulder(profile.value?.shoulderNow ?? null, s.shoulder, s.date) }
        : null;
    return new Promise((resolve) => {
      const w = { id: s.id, updatedAt: s.updatedAt, resolve };
      waiting.add(w);
      setTimeout(() => waiting.delete(w) && resolve(false), 5000);
      data.saveSession(uid(), s, patch).catch((e: unknown) => {
        console.error('[write]', e);
        waiting.delete(w);
        resolve(false);
        ui.toast('保存できませんでした。もう一度お試しください', { kind: 'error' });
      });
    });
  }

  return {
    status,
    user,
    loginError,
    bootError,
    profile,
    exercises,
    sessions,
    rival,
    pending,
    today,
    exerciseById,
    gap,
    total,
    monthly,
    shoulder,
    isGym,
    plan,
    init,
    retry,
    signOut,
    updateProfile,
    saveExercise,
    saveRival,
    saveSession,
    deleteSession,
    setShoulder,
    setPlace,
    newSessionId: () => data.newSessionId(uid()),
    newExerciseId: () => data.newExerciseId(uid()),
  };
});
