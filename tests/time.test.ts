import { describe, expect, it } from 'vitest';
import { dayKey, msUntilReset, weekKey } from '../src/core/time';

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('하루 초기화 (05:00)', () => {
  it('05:00 전은 전날, 05:00부터 오늘', () => {
    expect(dayKey(at(2026, 12, 10, 4, 59))).toBe('2026-12-09');
    expect(dayKey(at(2026, 12, 10, 5, 0))).toBe('2026-12-10');
    expect(dayKey(at(2027, 1, 1, 3))).toBe('2026-12-31');
  });
  it('다음 초기화까지 남은 시간', () => {
    expect(msUntilReset(at(2026, 12, 10, 4, 0))).toBe(3600_000);
    expect(msUntilReset(at(2026, 12, 10, 5, 0))).toBe(24 * 3600_000);
  });
});

describe('주간 id (월요일 05:00)', () => {
  it('ISO 주 번호', () => {
    expect(weekKey(at(2026, 12, 14, 12))).toBe('2026-W51'); // 월요일
    expect(weekKey(at(2026, 12, 20, 23))).toBe('2026-W51'); // 일요일
    expect(weekKey(at(2026, 12, 21, 4, 59))).toBe('2026-W51'); // 월요일 05:00 전
    expect(weekKey(at(2026, 12, 21, 5))).toBe('2026-W52');
    expect(weekKey(at(2027, 1, 1, 12))).toBe('2026-W53');
    expect(weekKey(at(2027, 1, 4, 6))).toBe('2027-W01');
  });
});
