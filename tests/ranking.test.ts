import { describe, expect, it } from 'vitest';
import { createDefaultSave } from '../src/core/save';
import {
  msUntilWeekEnd,
  previousWeekKey,
  rankOf,
  rankWith,
  sortEndless,
  sortStage,
  stageEntryFromSave,
  weeklyRewardNuts,
  type StageEntry,
} from '../src/core/ranking';
import { weekKey } from '../src/core/time';

const e = (uid: string, c: number, p: number, at: number): StageEntry => ({
  uid,
  nickname: uid,
  clearedStage: c,
  bestPercent: p,
  weapons: [],
  achievedAt: at,
});

describe('진행 랭킹', () => {
  it('클리어 스테이지 → 생존 % → 먼저 달성', () => {
    const s = sortStage([e('a', 5, 10, 3), e('b', 7, 0, 9), e('c', 5, 40, 5), e('d', 5, 40, 1)]);
    expect(s.map((x) => x.uid)).toEqual(['b', 'd', 'c', 'a']);
    expect(rankOf(s, 'c')).toBe(3);
    expect(rankOf(s, 'z')).toBe(0);
  });
  it('내 기록이 오르면 순위 변화', () => {
    const list = [e('a', 5, 10, 3), e('b', 7, 0, 9), e('me', 4, 0, 1)];
    expect(rankWith(list, list[2], sortStage)).toBe(3);
    expect(rankWith(list, e('me', 8, 0, 20), sortStage)).toBe(1);
  });
  it('저장 데이터에서 항목 만들기: 그대로면 달성 시각 유지', () => {
    const s = { ...createDefaultSave(1), clearedStage: 3, stageRecords: { '4': { bestPercent: 35, chests: [true, false, false] as [boolean, boolean, boolean], firstClearClaimed: false } } };
    const a = stageEntryFromSave(s, 'me', '나', ['laser'], null, 100);
    expect(a).toMatchObject({ clearedStage: 3, bestPercent: 35, achievedAt: 100, weapons: ['laser'] });
    const b = stageEntryFromSave(s, 'me', '나', ['drone'], a, 200);
    expect(b.achievedAt).toBe(100);
    expect(b.weapons).toEqual(['laser']);
    const done = stageEntryFromSave({ ...s, clearedStage: 50 }, 'me', '나', [], null, 1);
    expect(done.bestPercent).toBe(100);
  });
});

describe('주간 무한 모드', () => {
  it('점수 0은 빼고 높은 순', () => {
    const s = sortEndless([
      { uid: 'a', nickname: 'a', score: 0, updatedAt: 1 },
      { uid: 'b', nickname: 'b', score: 50, updatedAt: 2 },
      { uid: 'c', nickname: 'c', score: 80, updatedAt: 3 },
    ]);
    expect(s.map((x) => x.uid)).toEqual(['c', 'b']);
  });
  it('보상 150 / 100 / 70 / 참가 30', () => {
    expect([1, 2, 3, 4, 9, 0].map(weeklyRewardNuts)).toEqual([150, 100, 70, 30, 30, 0]);
  });
  it('지난주 키와 주 끝까지 남은 시간', () => {
    const wed = new Date(2026, 11, 9, 12, 0).getTime(); // 수요일 12:00
    expect(previousWeekKey(wed)).not.toBe(weekKey(wed));
    const left = msUntilWeekEnd(wed);
    const mon5 = new Date(2026, 11, 14, 5, 0).getTime();
    expect(Math.abs(wed + left - mon5)).toBeLessThanOrEqual(60_000);
  });
});
