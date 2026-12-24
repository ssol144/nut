import { describe, expect, it } from 'vitest';
import { createDefaultSave, maxPlayableStage, parseSave, serializeSave, unlockedWeapons } from '../src/core/save';

describe('저장 데이터', () => {
  it('기본값: 기본 무기 4종만 해금, 1스테이지만 도전 가능', () => {
    const s = createDefaultSave();
    expect(s.version).toBe(2);
    expect(unlockedWeapons(s)).toEqual(['laser', 'drone', 'missile', 'pulse']);
    expect(maxPlayableStage(s)).toBe(1);
  });

  it('저장 → 읽기 하면 같은 값', () => {
    const s = createDefaultSave(123);
    s.coins = 500;
    s.clearedStage = 7;
    s.stageRecords['3'] = { bestPercent: 64, chests: [true, true, false], firstClearClaimed: true };
    expect(parseSave(serializeSave(s))).toEqual(s);
  });

  it('깨진 문자열·이상한 값이어도 멈추지 않고 기본값', () => {
    for (const bad of ['{abc', 'null', '42', '[]', '', undefined, null]) {
      expect(parseSave(bad).clearedStage).toBe(0);
    }
  });

  it('빠지거나 잘못된 칸은 기본값/범위로 바로잡음', () => {
    const s = parseSave({
      version: 1,
      coins: -50,
      goldNuts: 'many',
      clearedStage: 999,
      stageRecords: { '0': { bestPercent: 50 }, '2': { bestPercent: 250, chests: [true] }, x: 1 },
      cards: { laser: { unlocked: false, level: 0 }, hacker: { unlocked: true } },
      settings: { sound: false },
    });
    expect(s.coins).toBe(0);
    expect(s.goldNuts).toBe(0);
    expect(s.clearedStage).toBe(50);
    expect(Object.keys(s.stageRecords)).toEqual(['2']);
    expect(s.stageRecords['2']).toEqual({ bestPercent: 100, chests: [true, false, false], firstClearClaimed: false });
    expect(s.cards.laser).toEqual({ unlocked: true, level: 1, shards: 0 }); // 기본 무기는 잠기지 않음
    expect('hacker' in s.cards).toBe(false);
    expect(s.settings).toEqual({ speed2x: false, sound: false, music: true, vibration: true, lowSpec: false });
  });

  it('버전 1 → 2: 레일건 카드를 유도 미사일 카드로 합침 (레벨은 높은 쪽, 조각은 합침)', () => {
    const s = parseSave({
      version: 1,
      cards: { railgun: { unlocked: true, level: 6, shards: 7 }, missile: { unlocked: true, level: 3, shards: 4 } },
    });
    expect(s.version).toBe(2);
    expect(s.cards.missile).toEqual({ unlocked: true, level: 6, shards: 11 });
    expect('railgun' in s.cards).toBe(false);
    // 미사일 기록이 없던 옛 저장
    const t = parseSave({ version: 1, cards: { railgun: { unlocked: true, level: 2, shards: 5 } } });
    expect(t.cards.missile).toEqual({ unlocked: true, level: 2, shards: 5 });
    // 버전 2 저장은 그대로
    const u = parseSave({ version: 2, cards: { missile: { unlocked: true, level: 4, shards: 1 } } });
    expect(u.cards.missile).toEqual({ unlocked: true, level: 4, shards: 1 });
  });

  it('도전 가능 스테이지는 50을 넘지 않음', () => {
    const s = createDefaultSave();
    s.clearedStage = 50;
    expect(maxPlayableStage(s)).toBe(50);
  });
});
