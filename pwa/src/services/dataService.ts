import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { DEFAULT_EXERCISES } from '@/domain/defaultExercises';
import type { Exercise, Profile, Rival, Session } from '@/domain/types';
import { db } from '@/firebase';

const userRef = (uid: string) => doc(db, 'users', uid);
const col = (uid: string, name: 'exercises' | 'sessions' | 'rivals') => collection(db, 'users', uid, name);

const withId = <T extends { id: string }>(d: QueryDocumentSnapshot): T =>
  ({ ...(d.data() as Omit<T, 'id'>), id: d.id }) as T;
/** id はドキュメント名に使うので、中身には入れない。Vue の Proxy も外す */
function toData<T extends { id: string }>(v: T): DocumentData {
  const { id: _id, ...rest } = JSON.parse(JSON.stringify(v)) as T;
  return rest;
}

export const initialProfile = (displayName: string, year: string): Profile => ({
  displayName: displayName.slice(0, 20) || '自分',
  heightCm: null,
  weightKg: null,
  goal: { totalKg: 430, deadline: `${year}-12-31`, isProvisional: true },
  monthlyOverride: null,
  nextGymDate: null,
  shoulderNow: null,
});

/** はじめてのログインで、プロフィールと標準の種目を作る */
export async function createInitialData(uid: string, profile: Profile): Promise<void> {
  const b = writeBatch(db);
  b.set(userRef(uid), profile);
  for (const e of DEFAULT_EXERCISES) b.set(doc(col(uid, 'exercises'), e.id), toData(e));
  await b.commit();
}

/** missing は「サーバーに無いと確認できた」ときだけ呼ぶ(圏外で読めないだけの場合と区別する) */
export function watchProfile(
  uid: string,
  on: { data: (p: Profile) => void; missing: () => void; error: (e: unknown) => void },
): () => void {
  return onSnapshot(
    userRef(uid),
    { includeMetadataChanges: true },
    (s) => {
      if (s.exists()) on.data(s.data() as Profile);
      else if (!s.metadata.fromCache) on.missing();
    },
    on.error,
  );
}

function watch<T extends { id: string }>(name: 'exercises' | 'sessions' | 'rivals') {
  return (uid: string, next: (v: T[]) => void, error: (e: unknown) => void): (() => void) =>
    onSnapshot(col(uid, name), (s) => next(s.docs.map((d) => withId<T>(d))), error);
}
export const watchExercises = watch<Exercise>('exercises');
export const watchRivals = watch<Rival>('rivals');

export function watchSessions(
  uid: string,
  next: (v: Session[], pending: boolean) => void,
  error: (e: unknown) => void,
): () => void {
  return onSnapshot(
    col(uid, 'sessions'),
    { includeMetadataChanges: true },
    (s) =>
      next(
        s.docs.map((d) => withId<Session>(d)),
        s.metadata.hasPendingWrites,
      ),
    error,
  );
}

export const newSessionId = (uid: string): string => doc(col(uid, 'sessions')).id;
export const newExerciseId = (uid: string): string => doc(col(uid, 'exercises')).id;

// 圏外では、以下の Promise はつながるまで完了しない。画面側では待たずに進める
export const updateProfile = (uid: string, patch: Partial<Profile>): Promise<void> =>
  updateDoc(userRef(uid), JSON.parse(JSON.stringify(patch)) as DocumentData);
export const saveExercise = (uid: string, e: Exercise): Promise<void> =>
  setDoc(doc(col(uid, 'exercises'), e.id), toData(e));
export const saveRival = (uid: string, r: Rival): Promise<void> => setDoc(doc(col(uid, 'rivals'), r.id), toData(r));
export const deleteSession = (uid: string, id: string): Promise<void> => deleteDoc(doc(col(uid, 'sessions'), id));

export function saveSession(uid: string, s: Session, profilePatch: Partial<Profile> | null): Promise<void> {
  const b = writeBatch(db);
  b.set(doc(col(uid, 'sessions'), s.id), toData(s));
  if (profilePatch) b.update(userRef(uid), JSON.parse(JSON.stringify(profilePatch)) as DocumentData);
  return b.commit();
}

/** 移行データを書き込み、サーバーから読み直した結果を返す(照合用) */
export async function importV1(uid: string, sessions: Session[], exercises: Exercise[]): Promise<Session[]> {
  const b = writeBatch(db);
  for (const e of exercises) b.set(doc(col(uid, 'exercises'), e.id), toData(e));
  for (const s of sessions) b.set(doc(col(uid, 'sessions'), s.id), toData(s));
  await b.commit();
  return fetchV1(uid);
}
export async function fetchV1(uid: string): Promise<Session[]> {
  const r = await getDocsFromServer(query(col(uid, 'sessions'), where('source', '==', 'v1')));
  return r.docs.map((d) => withId<Session>(d));
}
