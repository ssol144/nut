/** 현재 시각. 개발자 메뉴의 "하루 넘기기"는 여기에 시간을 더한다 (저장하지 않음) */
let offsetMs = 0;

export function now(): number {
  return Date.now() + offsetMs;
}

export function addDevOffset(ms: number): void {
  offsetMs += ms;
}
