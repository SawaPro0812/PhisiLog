import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { DEFAULT_EXERCISES } from '@/domain/defaultExercises';

const ME = { uid: 'me', email: 'me@example.com' };
const FRIEND = { uid: 'friend', email: 'friend@example.com' };
const STRANGER = { uid: 'stranger', email: 'stranger@example.com' };
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8182').split(':');

let env: RulesTestEnvironment;
const as = (u: typeof ME, verified = true): Firestore =>
  env.authenticatedContext(u.uid, { email: u.email, email_verified: verified }).firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

const user = {
  displayName: '自分',
  heightCm: null,
  weightKg: null,
  goal: { totalKg: 430, deadline: '2027-12-31', isProvisional: true },
  monthlyOverride: null,
  nextGymDate: null,
  shoulderNow: null,
};
const session = {
  date: '2027-01-01',
  place: 'home',
  exerciseId: 'one-hand-row',
  sets: [{ weight: 17.5, reps: 10, done: true }],
  memo: '',
  shoulder: null,
  target: { weight: 17.5, reps: 10, sets: 4 },
  source: 'app',
  createdAt: 1,
  updatedAt: 1,
};
const rival = {
  displayName: '友達',
  heightCm: 170,
  weightKg: 70,
  linkedUid: null,
  records: [{ lift: 'bench', weightKg: 100, date: '2027-01-01' }],
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-phisilog',
    firestore: { rules: readFileSync('firestore.rules', 'utf-8'), host, port: Number(port) },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'config/app'), { allowedEmails: [ME.email, FRIEND.email] });
    await setDoc(doc(db, 'users/me'), user);
    await setDoc(doc(db, 'users/me/sessions/s1'), session);
    await setDoc(doc(db, 'users/me/rivals/main'), rival);
  });
});

describe('本人', () => {
  it('自分のデータを読み書きできる', async () => {
    const db = as(ME);
    await assertSucceeds(getDoc(doc(db, 'users/me')));
    await assertSucceeds(updateDoc(doc(db, 'users/me'), { nextGymDate: '2027-01-10' }));
    await assertSucceeds(
      updateDoc(doc(db, 'users/me'), { shoulderNow: { status: 'pain', date: '2027-01-01', since: '2027-01-01' } }),
    );
    await assertSucceeds(getDocs(collection(db, 'users/me/sessions')));
    await assertSucceeds(setDoc(doc(db, 'users/me/sessions/s2'), session));
    await assertSucceeds(setDoc(doc(db, 'users/me/sessions/s3'), { ...session, target: null, source: 'v1' }));
    await assertSucceeds(deleteDoc(doc(db, 'users/me/sessions/s1')));
    await assertSucceeds(setDoc(doc(db, 'users/me/rivals/main'), rival));
  });
  it('標準の種目をすべて保存できる。種目は消せない', async () => {
    const db = as(ME);
    for (const { id, ...e } of DEFAULT_EXERCISES) await assertSucceeds(setDoc(doc(db, 'users/me/exercises', id), e));
    await assertFails(deleteDoc(doc(db, 'users/me/exercises/squat')));
  });
  it('おかしな値は保存できない', async () => {
    const db = as(ME);
    const s = doc(db, 'users/me/sessions/x');
    await assertFails(setDoc(s, { ...session, date: '2027/01/01' }));
    await assertFails(setDoc(s, { ...session, sets: [] }));
    await assertFails(setDoc(s, { ...session, shoulder: 'broken' }));
    await assertFails(setDoc(s, { ...session, extra: 1 }));
    await assertFails(updateDoc(doc(db, 'users/me'), { 'goal.totalKg': -1 }));
    await assertFails(setDoc(doc(db, 'users/me/rivals/main'), { ...rival, linkedUid: 'friend' }));
  });
});

describe('本人以外', () => {
  it.each([
    ['許可リストにいる別の人', () => as(FRIEND)],
    ['許可リストにいない人', () => as(STRANGER)],
    ['ログインしていない人', anon],
  ])('%sは、読むことも書くこともできない', async (_n, get) => {
    const db = get();
    await assertFails(getDoc(doc(db, 'users/me')));
    await assertFails(getDocs(collection(db, 'users/me/sessions')));
    await assertFails(getDocs(collection(db, 'users/me/rivals')));
    await assertFails(setDoc(doc(db, 'users/me/sessions/s1'), session));
    await assertFails(deleteDoc(doc(db, 'users/me/sessions/s1')));
    await assertFails(getDocs(collection(db, 'users')));
  });
  it('許可リストにいない人・メール未確認の人は、自分の場所にも書けない', async () => {
    await assertFails(setDoc(doc(as(STRANGER), 'users/stranger'), user));
    await assertFails(setDoc(doc(as(FRIEND, false), 'users/friend'), user));
    await assertSucceeds(setDoc(doc(as(FRIEND), 'users/friend'), user));
  });
  it('許可リストが無ければ誰も使えない。リストはアプリから読み書きできない', async () => {
    await assertFails(getDoc(doc(as(ME), 'config/app')));
    await assertFails(setDoc(doc(as(ME), 'config/app'), { allowedEmails: [STRANGER.email] }));
    await env.withSecurityRulesDisabled((c) => deleteDoc(doc(c.firestore() as unknown as Firestore, 'config/app')));
    await assertFails(getDoc(doc(as(ME), 'users/me')));
  });
});
