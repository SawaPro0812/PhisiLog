import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
} from 'firebase/auth';
import { env } from '@/env';
import { auth } from '@/firebase';

function needsRedirect(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
  return standalone || /iPhone|iPad|iPod/.test(navigator.userAgent);
}

export async function signIn(): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  if (needsRedirect()) await signInWithRedirect(auth, provider);
  else await signInWithPopup(auth, provider);
}

/** 開発専用: エミュレータに、指定したメールの Google アカウントとして入る */
export async function signInEmulator(email: string): Promise<void> {
  if (!env.useEmulator) throw new Error('emulator only');
  const name = email.split('@')[0];
  const token = JSON.stringify({ sub: `google-${name}`, email, email_verified: true, name });
  await signInWithCredential(auth, GoogleAuthProvider.credential(token));
}

export async function redirectError(): Promise<string | null> {
  try {
    await getRedirectResult(auth);
    return null;
  } catch (e) {
    return authErrorMessage(e);
  }
}

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const known: Record<string, string> = {
    'auth/popup-closed-by-user': 'ログインを中断しました',
    'auth/cancelled-popup-request': 'ログインを中断しました',
    'auth/popup-blocked': 'ポップアップがブロックされました。ブラウザの設定を確認してください',
    'auth/network-request-failed': '通信できません。電波のよい場所でもう一度お試しください',
    'auth/operation-not-allowed': 'Firebase コンソールで Google ログインを有効にしてください',
    'auth/unauthorized-domain': 'Firebase コンソールの承認済みドメインに、このアドレスを追加してください',
  };
  return known[code] ?? `ログインできませんでした(${code || 'unknown'})`;
}

export const signOut = (): Promise<void> => fbSignOut(auth);
