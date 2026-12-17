import { describe, expect, it } from 'vitest';
import { SKILL_CARD } from '../src/config/balance';
import { applyUnlocks, unlockStartLevel } from '../src/core/progression';
import { createDefaultSave, type SaveData } from '../src/core/save';

/** 클리어 stage까지의 무기를 열고, 열린 카드 레벨을 지정 */
function saveWith(cleared: number, levels: Record<string, number>): SaveData {
  const s = applyUnlocks({ ...createDefaultSave(), clearedStage: cleared }).save;
  const cards = { ...s.cards };
  for (const [w, lv] of Object.entries(levels)) cards[w as keyof typeof cards] = { ...cards[w as keyof typeof cards], level: lv };
  return { ...s, cards };
}

describe('새 무기 시작 레벨 (7단계 뒤)', () => {
  it('열린 카드 중 높은 4장 평균 − 3', () => {
    expect(SKILL_CARD.unlockTopCards).toBe(4);
    expect(SKILL_CARD.unlockLevelGap).toBe(3);
    // 주력 4장 Lv13, 나머지 Lv1 → 안 쓰는 카드는 평균에 안 들어감
    const s = saveWith(39, { laser: 13, drone: 13, missile: 13, pulse: 13 });
    expect(unlockStartLevel(s)).toBe(10);
  });
  it('월드 4를 깨면 블레이드가 Lv10으로 열린다', () => {
    const s = saveWith(39, { laser: 14, drone: 13, missile: 13, pulse: 12 });
    const r = applyUnlocks({ ...s, clearedStage: 40 });
    expect(r.unlocked).toEqual(['blade']);
    expect(r.save.cards.blade.level).toBe(10);
    expect(r.save.cards.blade.unlocked).toBe(true);
  });
  it('처음엔 Lv1, 최소 Lv1', () => {
    expect(applyUnlocks({ ...createDefaultSave(), clearedStage: 10 }).save.cards.chain.level).toBe(1);
    expect(unlockStartLevel(saveWith(9, { laser: 3, drone: 2 }))).toBe(1);
  });
  it('이미 더 높으면 그대로, 같이 열리는 무기는 평균에 안 넣음, 이미 열린 무기는 안 바뀜', () => {
    const s = saveWith(0, { laser: 9, drone: 9, missile: 9, pulse: 9 });
    const high = { ...s, cards: { ...s.cards, chain: { ...s.cards.chain, level: 12 } } };
    const r = applyUnlocks({ ...high, clearedStage: 30 });
    expect(r.unlocked).toEqual(['chain', 'frost', 'roller']);
    expect(r.save.cards.chain.level).toBe(12);
    expect(r.save.cards.frost.level).toBe(6);
    expect(r.save.cards.roller.level).toBe(6);
    expect(r.save.cards.laser.level).toBe(9);
  });
});
