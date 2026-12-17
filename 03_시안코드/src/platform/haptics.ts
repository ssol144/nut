/**
 * 진동 (14장). 앱(APK)에서는 Capacitor Haptics, 웹에서는 브라우저 진동(안드로이드 크롬).
 * 설정에서 끌 수 있다. 아이폰 사파리에서는 동작하지 않는다.
 */
import { Capacitor } from '@capacitor/core';

let enabled = true;

export function setHapticsEnabled(on: boolean): void {
  enabled = on;
}

/** 앱 안인지 (Android APK) */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function vibrate(ms: number): void {
  if (!enabled) return;
  if (isNativeApp()) {
    // 앱 안에서는 네이티브 진동 (필요할 때만 불러옴)
    void import('@capacitor/haptics').then(({ Haptics }) => Haptics.vibrate({ duration: ms })).catch(() => null);
    return;
  }
  try {
    navigator.vibrate?.(ms);
  } catch {
    // 지원하지 않는 환경은 조용히 무시
  }
}
