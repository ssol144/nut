import { describe, expect, it } from 'vitest';
import { REWARDS } from '../src/config/balance';
import { applyRunResult, myPower, powerGrade, recommendedPower, survivalPercent } from '../src/core/progression';
import { createDefaultSave, stageRecord } from '../src/core/save';

const rng0 = () => 0;

describe('판 결과 반영', () => {
  it('생존 기록 %는 내림', () => {
    expect(survivalPercent(0, 30)).toBe(0);
    expect(survivalPercent(29, 30)).toBe(96);
    expect(survivalPercent(30, 30)).toBe(100);
    expect(survivalPercent(5, 0)).toBe(0);
  });

  it('첫 클리어: 기본 코인 + 첫 클리어 너트 + 상자 3개 + 다음 스테이지 열림', () => {
    const { save, rewards } = applyRunResult(createDefaultSave(), { stage: 3, isBoss: false, destroyed: 34, total: 34, cleared: true }, rng0);
    expect(rewards.clearCoins).toBe(60);
    expect(rewards.firstClearNuts).toBe(REWARDS.firstClearNuts);
    expect(rewards.chestsOpened).toEqual([0, 1, 2]);
    expect(rewards.chestCoins).toBe(50 * 3 + 100 * 3);
    expect(rewards.shards).toEqual([
      { weapon: 'laser', amount: 3 },
      { weapon: 'laser', amount: 6 },
    ]);
    expect(save.coins).toBe(60 + 450);
    expect(save.goldNuts).toBe(10);
    expect(save.cards.laser.shards).toBe(9);
    expect(save.clearedStage).toBe(3);
    expect(rewards.newStageUnlocked).toBe(4);
  });

  it('반복 클리어: 기본 코인만', () => {
    const first = applyRunResult(createDefaultSave(), { stage: 1, isBoss: false, destroyed: 30, total: 30, cleared: true }, rng0).save;
    const { save, rewards } = applyRunResult(first, { stage: 1, isBoss: false, destroyed: 30, total: 30, cleared: true }, rng0);
    expect(rewards.totalCoins).toBe(20);
    expect(rewards.totalNuts).toBe(0);
    expect(rewards.chestsOpened).toEqual([]);
    expect(save.coins).toBe(first.coins + 20);
  });

  it('패배해도 최고 기록과 상자는 남고, 스테이지는 열리지 않음', () => {
    const { save, rewards } = applyRunResult(createDefaultSave(), { stage: 1, isBoss: false, destroyed: 16, total: 30, cleared: false }, rng0);
    expect(rewards.percent).toBe(53);
    expect(rewards.chestsOpened).toEqual([0, 1]);
    expect(rewards.clearCoins).toBe(0);
    expect(save.clearedStage).toBe(0);
    expect(stageRecord(save, 1).bestPercent).toBe(53);
    // 더 낮은 기록은 최고 기록을 바꾸지 않음
    const again = applyRunResult(save, { stage: 1, isBoss: false, destroyed: 3, total: 30, cleared: false }, rng0);
    expect(stageRecord(again.save, 1).bestPercent).toBe(53);
    expect(again.rewards.newBest).toBe(false);
  });

  it('보스 첫 클리어는 황금 너트 50, 월드 1 클리어로 전기 체인 해금', () => {
    const s = createDefaultSave();
    s.clearedStage = 9;
    const { save, rewards } = applyRunResult(s, { stage: 10, isBoss: true, destroyed: 48, total: 48, cleared: true }, () => 0.99);
    expect(rewards.firstClearNuts).toBe(REWARDS.firstClearBossNuts);
    expect(rewards.unlocked).toEqual(['chain']);
    expect(save.cards.chain.unlocked).toBe(true);
    // 해금 직후 상자 조각에 새 무기도 나올 수 있음 (rng 0.99 → 목록 마지막)
    expect(rewards.shards[0].weapon).toBe('chain');
  });

  it('원래 데이터는 바뀌지 않음', () => {
    const s = createDefaultSave();
    applyRunResult(s, { stage: 1, isBoss: false, destroyed: 30, total: 30, cleared: true }, rng0);
    expect(s.coins).toBe(0);
    expect(s.stageRecords).toEqual({});
  });
});

describe('전투력 (8-3)', () => {
  it('카드 레벨 → 전투력, 권장 전투력, 등급', () => {
    expect(recommendedPower(1)).toBe(100);
    // 3-4 = 24스테이지: 기준 카드 Lv7.9 → 1.15^6.9 ≈ 2.62
    expect(recommendedPower(24)).toBe(262);
    expect(powerGrade(262, 262)).toBe('good');
    expect(powerGrade(230, 262)).toBe('warn');
    expect(powerGrade(200, 262)).toBe('low');
  });
});

describe('내 전투력', () => {
  it('열린 카드 중 높은 4장 평균', () => {
    const s = createDefaultSave();
    expect(myPower(s)).toBe(100);
    for (const [w, lv] of [['laser', 5], ['drone', 5], ['missile', 7], ['pulse', 8], ['chain', 7], ['frost', 5]] as const) {
      s.cards[w] = { unlocked: true, level: lv, shards: 0 };
    }
    // 8,7,7 + 5 → (1.15^7 + 2×1.15^6 + 1.15^4)/4
    const exp = (Math.pow(1.15, 7) + 2 * Math.pow(1.15, 6) + Math.pow(1.15, 4)) / 4;
    expect(myPower(s)).toBe(Math.round(exp * 100));
  });
});
