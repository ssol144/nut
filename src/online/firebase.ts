/**
 * Firebase 초기화 (12장). 설정값은 .env (VITE_FIREBASE_*)에서 읽는다.
 * 값이 없으면 온라인 기능을 끄고 게임은 오프라인으로 동작한다.
 * Firebase 코드는 필요할 때만 불러온다 (오프라인이면 내려받지 않음).
 */
import type { FirebaseApp } from 'firebase/app';

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
};

/** 설정값이 채워져 있으면 true */
export function isOnlineConfigured(): boolean {
  return !!(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
}

let appPromise: Promise<FirebaseApp> | null = null;

export function getFirebaseApp(): Promise<FirebaseApp> {
  if (!isOnlineConfigured()) return Promise.reject(new Error('firebase-not-configured'));
  appPromise ??= import('firebase/app').then(({ initializeApp }) => initializeApp(firebaseConfig));
  return appPromise;
}
