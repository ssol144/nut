/**
 * 날짜 계산 (8-5장). 하루는 기기 시간 05:00에 바뀐다.
 * 날짜 키 "2026-12-10", 주간 키 "2026-W50" (ISO 주, 월요일 05:00 시작).
 */
import { DAY } from '../config/balance';

const pad = (n: number) => String(n).padStart(2, '0');

/** 05:00 기준으로 당긴 기기 시간 날짜 */
function shifted(nowMs: number): Date {
  return new Date(nowMs - DAY.resetHour * 3600_000);
}

export function dayKey(nowMs: number): string {
  const d = shifted(nowMs);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function weekKey(nowMs: number): string {
  const d = shifted(nowMs);
  // ISO 주: 그 주의 목요일이 속한 해
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (t.getDay() + 6) % 7; // 월요일 0
  t.setDate(t.getDate() - dow + 3);
  const firstThu = new Date(t.getFullYear(), 0, 4);
  const firstDow = (firstThu.getDay() + 6) % 7;
  firstThu.setDate(firstThu.getDate() - firstDow + 3);
  const week = 1 + Math.round((t.getTime() - firstThu.getTime()) / (7 * 86400_000));
  return `${t.getFullYear()}-W${pad(week)}`;
}

/** 다음 05:00까지 남은 시간 (ms) */
export function msUntilReset(nowMs: number): number {
  const now = new Date(nowMs);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), DAY.resetHour, 0, 0, 0);
  if (next.getTime() <= nowMs) next.setDate(next.getDate() + 1);
  return next.getTime() - nowMs;
}

/** 문자열에서 만든 고정 난수 (같은 날이면 같은 상점 목록) */
export function seededRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1_000_000) / 1_000_000;
  };
}
