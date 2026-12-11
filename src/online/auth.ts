/**
 * 구글 로그인 (12-1장).
 * 웹: 팝업으로 로그인, 팝업이 막히면 페이지 이동(redirect) 방식.
 * Android APK(5단계): WebView에서는 웹 방식이 안 되므로 네이티브 플러그인으로 분기한다 (여기에 추가).
 */
import { Capacitor } from '@capacitor/core';
import type { Auth, User } from 'firebase/auth';
import { getFirebaseApp, isOnlineConfigured, useEmulator } from './firebase';

export interface Account {
  uid: string;
  name: string;
}

const GUEST_KEY = 'nutcracker-guest';

let auth: Auth | null = null;
let current: Account | null = null;
let ready = false;
const listeners = new Set<(a: Account | null) => void>();

const toAccount = (u: User | null): Account | null => (u ? { uid: u.uid, name: u.displayName ?? '' } : null);

async function getAuthInstance(): Promise<Auth> {
  if (auth) return auth;
  const app = await getFirebaseApp();
  const m = await import('firebase/auth');
  auth = m.getAuth(app);
  if (useEmulator) {
    m.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    // 자동 테스트용: 가짜 구글 계정으로 로그인
    const a = auth;
    (window as unknown as Record<string, unknown>).__testSignIn = async (sub: string, name: string) => {
      const cred = m.GoogleAuthProvider.credential(JSON.stringify({ sub, email: `${sub}@example.com`, name }));
      const r = await m.signInWithCredential(a, cred);
      current = toAccount(r.user);
      setGuest(false);
      listeners.forEach((fn) => fn(current));
      return current;
    };
  }
  await m.setPersistence(auth, m.browserLocalPersistence);
  return auth;
}

/**
 * 앱 시작 때 한 번: 이전 로그인 상태를 되살린다 (최대 timeoutMs 기다림).
 * 설정값이 없거나 실패하면 로그인 안 된 상태로 진행.
 */
export async function initAuth(timeoutMs = 4000): Promise<Account | null> {
  if (!isOnlineConfigured()) {
    ready = true;
    return null;
  }
  try {
    const a = await getAuthInstance();
    const m = await import('firebase/auth');
    // redirect 로그인에서 돌아온 경우 결과 처리 (오류는 무시)
    await m.getRedirectResult(a).catch(() => null);
    const first = new Promise<Account | null>((resolve) => {
      let done = false;
      m.onAuthStateChanged(a, (u) => {
        current = toAccount(u);
        if (current) setGuest(false);
        listeners.forEach((fn) => fn(current));
        if (!done) {
          done = true;
          resolve(current);
        }
      });
    });
    const timeout = new Promise<Account | null>((resolve) => setTimeout(() => resolve(current), timeoutMs));
    return await Promise.race([first, timeout]);
  } catch {
    return null;
  } finally {
    ready = true;
  }
}

export function isAuthReady(): boolean {
  return ready;
}

export function currentAccount(): Account | null {
  return current;
}

export function onAccountChanged(fn: (a: Account | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** 로그인 성공 시 계정, 취소·실패 시 오류 코드를 던진다 */
export async function signInWithGoogle(): Promise<Account | null> {
  // 앱(APK) 안의 WebView에서는 웹 방식 구글 로그인이 안 된다 (12-1장). 앱 전용 로그인은 5-2에서
  if (Capacitor.isNativePlatform()) throw Object.assign(new Error('native login pending'), { code: 'app/native-login-pending' });
  const a = await getAuthInstance();
  const m = await import('firebase/auth');
  const provider = new m.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const r = await m.signInWithPopup(a, provider);
    current = toAccount(r.user);
    setGuest(false);
    return current;
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    // 팝업이 막히거나 지원되지 않는 환경 → 페이지 이동 방식 (돌아오면 initAuth가 처리)
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await m.signInWithRedirect(a, provider);
      return null;
    }
    throw e;
  }
}

export async function signOutAccount(): Promise<void> {
  if (!auth) return;
  const m = await import('firebase/auth');
  await m.signOut(auth);
  current = null;
}

/** "로그인 없이 하기"를 골랐는지 (다음부터 로그인 화면을 건너뜀) */
export function isGuest(): boolean {
  try {
    return localStorage.getItem(GUEST_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuest(on: boolean): void {
  try {
    if (on) localStorage.setItem(GUEST_KEY, '1');
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    // 저장 실패는 무시
  }
}
