/**
 * 진동. 지금은 브라우저 진동(안드로이드 크롬)만 쓴다.
 * 5단계(APK)에서 Capacitor Haptics로 바꾸고, 3단계에서 설정 끄기를 연결한다.
 * 아이폰 사파리와 claude.ai 미리보기 화면 안에서는 동작하지 않는다.
 */
let enabled = true;

export function setHapticsEnabled(on: boolean): void {
  enabled = on;
}

export function vibrate(ms: number): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    // 지원하지 않는 환경은 조용히 무시
  }
}
