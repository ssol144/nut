import { describe, expect, it } from 'vitest';
import { MAX_WEAPONS, UPGRADES, XP } from '../src/config/balance';
import { FIRST_WAVE_WEAPONS } from '../src/config/weapons';
import {
  addXp,
  applyCard,
  cardEffect,
  cardPool,
  cardRarity,
  computeStats,
  drawCards,
  isRareCard,
  rareWeight,
  newBuild,
  xpToNext,
  type CardId,
} from '../src/core/upgrades';

const ALL = FIRST_WAVE_WEAPONS; // 1차 무기 기준 시험 (2차는 weapons2.test.ts)

describe('카드 풀', () => {
  it('처음에는 새 무기 6종 + 레이저 강화 2종(연발·관통) + 공통 강화 3종', () => {
    const pool = cardPool(newBuild(), ALL);
    expect(pool).toContain('new:drone');
    expect(pool).not.toContain('new:laser');
    expect(pool).toContain('laser.streams');
    expect(pool).not.toContain('drone.count'); // 드론이 없으면 드론 강화는 안 나옴
    expect(pool).toContain('common.attack');
    expect(pool).toHaveLength(6 + 2 + 3);
  });

  it('해금된 무기만 새 무기 카드로 나온다', () => {
    const pool = cardPool(newBuild(), ['laser', 'drone']);
    expect(pool.filter((c) => c.startsWith('new:'))).toEqual(['new:drone']);
  });

  it('무기 4종(레이저 포함)이 차면 새 무기 카드가 안 나온다', () => {
    let b = newBuild();
    for (const c of ['new:drone', 'new:missile', 'new:chain'] as CardId[]) b = applyCard(b, c);
    expect(b.weapons).toHaveLength(MAX_WEAPONS);
    const pool = cardPool(b, ALL);
    expect(pool.some((c) => c.startsWith('new:'))).toBe(false);
    expect(pool).toContain('drone.count');
    expect(applyCard(b, 'new:frost')).toBe(b); // 이미 가득 차면 변화 없음
  });

  it('최대 단계에 도달한 강화는 빠진다', () => {
    let b = newBuild();
    for (let i = 0; i < UPGRADES['laser.streams'].max; i++) b = applyCard(b, 'laser.streams');
    expect(cardPool(b, ALL)).not.toContain('laser.streams');
    expect(applyCard(b, 'laser.streams').levels['laser.streams']).toBe(UPGRADES['laser.streams'].max);
  });

  it('3장은 서로 다르고, 풀이 모자라면 있는 만큼만', () => {
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 50; k++) {
      const cards = drawCards(newBuild(), ALL, rng);
      expect(cards).toHaveLength(3);
      expect(new Set(cards).size).toBe(3);
    }
    let b = newBuild();
    for (const id of ['laser.streams', 'laser.pierce', 'common.attack', 'common.rate', 'common.crit'] as const) {
      for (let i = 0; i < UPGRADES[id].max; i++) b = applyCard(b, id);
    }
    expect(drawCards(b, ['laser'], rng)).toEqual([]);
  });

  it('적용은 원본 빌드를 바꾸지 않는다', () => {
    const b = newBuild();
    const b2 = applyCard(b, 'common.attack');
    expect(b.levels['common.attack']).toBeUndefined();
    expect(b2.levels['common.attack']).toBe(1);
  });

  it('등급: 무기 카드는 무기 등급, 공통은 일반', () => {
    expect(cardRarity('new:frost')).toBe('epic');
    expect(cardRarity('drone.count')).toBe('rare');
    expect(cardRarity('common.crit')).toBe('common');
  });
});

describe('수치 계산', () => {
  it('공통 강화', () => {
    let b = newBuild();
    b = applyCard(applyCard(b, 'common.attack'), 'common.attack');
    b = applyCard(b, 'common.rate');
    b = applyCard(b, 'common.crit');
    const s = computeStats(b);
    expect(s.damageMul).toBeCloseTo(1.4);
    expect(s.rateMul).toBeCloseTo(1.15);
    expect(s.critChance).toBeCloseTo(0.1);
    expect(s.laser.fireRate).toBeCloseTo(9 * 1.15);
    expect(s.missile.interval).toBeCloseTo(1.8 / 1.15);
    expect(s.missile.pierce).toBe(2);
  });

  it('카드 효과 문구용 변화량', () => {
    const b = newBuild();
    expect(cardEffect(b, 'laser.streams')).toMatchObject({ from: 1, to: 2, unit: 'count', level: 0 });
    expect(cardEffect(b, 'common.attack')).toMatchObject({ from: 0, to: 20, unit: 'percent' });
    expect(cardEffect(b, 'frost.slow')).toMatchObject({ from: 30, to: 40 });
    expect(cardEffect(b, 'new:drone')).toBeNull();
  });
});

describe('경험치', () => {
  it('필요량은 레벨마다 증가', () => {
    expect(xpToNext(1)).toBe(XP.base);
    expect(xpToNext(2)).toBe(XP.base + XP.perLevel);
  });

  it('한 번에 여러 레벨이 오를 수 있다', () => {
    const r = addXp({ level: 1, xp: 0 }, XP.base + XP.base + XP.perLevel + 1);
    expect(r.levelsGained).toBe(2);
    expect(r.state).toEqual({ level: 3, xp: 1 });
    expect(addXp({ level: 1, xp: 0 }, XP.base - 1).levelsGained).toBe(0);
  });
});

describe('가중치 뽑기', () => {
  it('가중치 0인 카드는 뽑히지 않음', () => {
    for (let k = 0; k < 30; k++) {
      const cards = drawCards(newBuild(), ALL, Math.random, 3, (c) => (c.startsWith('common') ? 0 : 1));
      expect(cards.some((c) => c.startsWith('common'))).toBe(false);
      expect(new Set(cards).size).toBe(3);
    }
  });

  it('가중치가 높은 카드가 더 자주 나옴', () => {
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let hits = 0;
    const N = 2000;
    for (let k = 0; k < N; k++) {
      const [c] = drawCards(newBuild(), ALL, rng, 1, (c) => (c === 'new:pulse' ? 5 : 1));
      if (c === 'new:pulse') hits++;
    }
    // 풀 11장 중 가중치 5 → 확률 5/15 ≈ 33%
    expect(hits / N).toBeGreaterThan(0.28);
    expect(hits / N).toBeLessThan(0.39);
  });
});

describe('특별 카드 (레이저 관통)', () => {
  it('레벨업 뽑기에는 안 나오고, 보급 상자·새로고침에서는 보통 카드와 같은 확률', () => {
    for (let i = 0; i < 300; i++) {
      const cards = drawCards(newBuild(), ALL, Math.random, 3, (c) => rareWeight(c, false));
      expect(cards).not.toContain('laser.pierce');
    }
    expect(rareWeight('laser.pierce', true)).toBe(1);
    expect(rareWeight('laser.streams', false)).toBe(1);
    expect(isRareCard('laser.pierce')).toBe(true);
  });

  it('관통 단계가 레이저 관통 수, 미사일 관통은 기본 2칸 고정', () => {
    let b = newBuild();
    expect(cardEffect(b, 'laser.pierce')).toMatchObject({ from: 1, to: 2, unit: 'count', level: 0, max: 3 });
    for (let i = 0; i < 5; i++) b = applyCard(b, 'laser.pierce');
    const s = computeStats(b);
    expect(s.laser.pierce).toBe(3);
    expect(s.missile.pierce).toBe(2);
  });
});
