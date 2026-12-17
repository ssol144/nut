import { describe, expect, it } from 'vitest';
import { ENDLESS } from '../src/config/balance';
import { baseHp } from '../src/config/stages';
import {
  applyEndlessResult,
  endlessHpMul,
  endlessSegment,
  endlessSpeedMul,
  endlessStageDef,
  isEndlessUnlocked,
} from '../src/core/endless';
import { createDefaultSave } from '../src/core/save';
import { weekKey } from '../src/core/time';

describe('무한 모드 난이도', () => {
  it('30초마다 체력 ×1.6', () => {
    expect(endlessHpMul(0)).toBe(1);
    expect(endlessHpMul(30)).toBeCloseTo(1.6);
    expect(endlessHpMul(300)).toBeCloseTo(Math.pow(1.6, 10)); // 5분 ≈ 110배
  });
  it('속도는 30초마다 +3%, 최대 2배', () => {
    expect(endlessSpeedMul(0)).toBe(1);
    expect(endlessSpeedMul(30)).toBeCloseTo(1.03);
    expect(endlessSpeedMul(100000)).toBe(ENDLESS.maxSpeedMul);
  });
  it('칸 종류와 체력', () => {
    const base = baseHp(ENDLESS.startStage);
    expect(endlessSegment(0, 0)).toEqual({ type: 'head', hp: Math.round(base * 1.5 * 8) });
    expect(endlessSegment(1, 0).type).toBe('normal');
    expect(endlessSegment(12, 0).type).toBe('supply');
    expect(endlessSegment(5, 60).hp).toBe(Math.round(base * 1.5 * 1.6 * 1.6));
  });
  it('시작 정의', () => {
    const d = endlessStageDef();
    expect(d.segments).toHaveLength(ENDLESS.initialSegments);
    expect(d.world).toBe(5);
    expect(d.isBoss).toBe(false);
  });
});

describe('무한 모드 결과', () => {
  const now = new Date(2026, 11, 10, 12).getTime();
  it('최고 점수와 이번 주 최고', () => {
    const s0 = createDefaultSave(1);
    const a = applyEndlessResult(s0, { score: 1000, destroyed: 40 }, now);
    expect(a.rewards.newBest).toBe(true);
    expect(a.save.endless).toEqual({ bestScore: 1000, weekKey: weekKey(now), weekBest: 1000 });
    const b = applyEndlessResult(a.save, { score: 600, destroyed: 20 }, now);
    expect(b.rewards.newBest).toBe(false);
    expect(b.save.endless.weekBest).toBe(1000);
    expect(b.save.stats.segmentsDestroyed).toBe(60);
  });
  it('새 주가 되면 이번 주 최고는 새로', () => {
    const a = applyEndlessResult(createDefaultSave(1), { score: 1000, destroyed: 1 }, now);
    const later = now + 8 * 86400_000;
    const b = applyEndlessResult(a.save, { score: 300, destroyed: 1 }, later);
    expect(b.rewards.newWeekBest).toBe(true);
    expect(b.save.endless.weekBest).toBe(300);
    expect(b.save.endless.bestScore).toBe(1000);
  });
  it('일일 퀘스트 "보스 또는 무한 모드"', () => {
    const a = applyEndlessResult(createDefaultSave(1), { score: 1, destroyed: 3 }, now);
    const q = Object.values(a.save.daily.quests);
    expect(q.length).toBeGreaterThan(0);
  });
  it('50스테이지 클리어 후 해금', () => {
    expect(isEndlessUnlocked({ ...createDefaultSave(), clearedStage: 49 })).toBe(false);
    expect(isEndlessUnlocked({ ...createDefaultSave(), clearedStage: 50 })).toBe(true);
  });
});
