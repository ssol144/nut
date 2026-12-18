import { describe, expect, it } from 'vitest';
import { CAPSULE, REFRESH, SHOP, SKILL_CARD } from '../src/config/balance';
import { WEAPONS } from '../src/config/weapons';
import {
  buyShopItem,
  canLevelUp,
  cardDamageMul,
  cardLevelUpCost,
  dailyShopItems,
  ensureDay,
  levelUpCard,
  openCapsules,
  refreshPrice,
  rollCapsule,
} from '../src/core/economy';
import { createDefaultSave } from '../src/core/save';
import { seededRng } from '../src/core/time';

describe('스킬 카드', () => {
  it('레벨 n → n+1 비용: 조각 2n + 코인 100n', () => {
    expect(cardLevelUpCost(1)).toEqual({ shards: 2, coins: 100 });
    expect(cardLevelUpCost(5)).toEqual({ shards: 10, coins: 500 });
  });
  it('레벨당 피해 복리', () => {
    const r = 1 + SKILL_CARD.damagePerLevel;
    expect(cardDamageMul(1)).toBe(1);
    expect(cardDamageMul(6)).toBeCloseTo(Math.pow(r, 5));
    expect(cardDamageMul(7) / cardDamageMul(6)).toBeCloseTo(r);
  });
  it('조각·코인이 모자라면 못 올리고, 충분하면 차감 후 레벨 +1', () => {
    const s = createDefaultSave();
    expect(levelUpCard(s, 'laser')).toBeNull();
    s.coins = 150;
    s.cards.laser.shards = 3;
    expect(canLevelUp(s, 'laser')).toBe(true);
    const n = levelUpCard(s, 'laser')!;
    expect(n.cards.laser).toEqual({ unlocked: true, level: 2, shards: 1 });
    expect(n.coins).toBe(50);
    expect(s.cards.laser.level).toBe(1); // 원본 유지
  });
  it('잠긴 무기는 레벨업 불가', () => {
    const s = createDefaultSave();
    s.coins = 1e6;
    s.cards.chain.shards = 100;
    expect(levelUpCard(s, 'chain')).toBeNull();
  });
});

describe('새로고침 가격', () => {
  it('10 → 20 → 40 → 이후 40', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(refreshPrice)).toEqual([0, 0, 10, 20, 40, 40, 40]);
    expect(REFRESH.prices.at(-1)).toBe(40);
  });
});

describe('일일 상점', () => {
  const day = '2026-12-10';
  it('해금된 무기 중 3개, 같은 날이면 같은 목록, 가격은 등급별', () => {
    const s = createDefaultSave();
    const a = dailyShopItems(s, day);
    expect(a).toHaveLength(SHOP.items);
    expect(dailyShopItems(s, day)).toEqual(a);
    for (const it of a) {
      expect(s.cards[it.weapon].unlocked).toBe(true);
      expect(it.price).toBe(SHOP.prices[WEAPONS[it.weapon].rarity]);
    }
    expect(new Set(a.map((x) => x.weapon)).size).toBe(3);
  });
  it('하루 1회만 구매, 다음 날 다시 살 수 있음', () => {
    let s = createDefaultSave();
    s.coins = 10_000;
    const w = dailyShopItems(s, day)[0].weapon;
    s = buyShopItem(s, day, w)!;
    expect(s.cards[w].shards).toBe(SHOP.shardsPerItem);
    expect(buyShopItem(s, day, w)).toBeNull();
    const next = '2026-12-11';
    const w2 = dailyShopItems(s, next)[0].weapon;
    expect(buyShopItem(s, next, w2)).not.toBeNull();
  });
  it('코인이 모자라면 구매 불가', () => {
    const s = createDefaultSave();
    expect(buyShopItem(s, day, dailyShopItems(s, day)[0].weapon)).toBeNull();
  });
  it('날짜가 바뀌면 일일 데이터 초기화', () => {
    const s = createDefaultSave();
    s.daily = { dayKey: '2026-12-09', quests: { a: { progress: 3, claimed: true } }, allClaimed: true, shopBought: ['laser'] };
    expect(ensureDay(s, '2026-12-10').daily).toEqual({ dayKey: '2026-12-10', quests: {}, allClaimed: false, shopBought: [] });
    expect(ensureDay(s, '2026-12-09')).toBe(s);
  });
});

describe('보급 캡슐', () => {
  it('황금 너트가 모자라면 못 뽑음', () => {
    expect(openCapsules(createDefaultSave(), 1)).toBeNull();
  });
  it('1회: 100 차감, 조각 5개', () => {
    const s = createDefaultSave();
    s.goldNuts = 150;
    const r = openCapsules(s, 1, seededRng('x'))!;
    expect(r.save.goldNuts).toBe(50);
    expect(r.results).toHaveLength(1);
    expect(r.save.cards[r.results[0].weapon].shards).toBe(CAPSULE.shardsPerDraw);
  });
  it('10회: 900 차감, 영웅 이상 최소 1개 보장 (일반만 나오는 난수여도)', () => {
    const s = createDefaultSave();
    s.goldNuts = 900;
    const r = openCapsules(s, 10, () => 0)!; // 0이면 항상 일반 등급
    expect(r.save.goldNuts).toBe(0);
    expect(r.results).toHaveLength(10);
    expect(r.results.some((g) => WEAPONS[g.weapon].rarity === 'epic')).toBe(true);
  });
  it('해금된 무기만 나오고, 등급 확률은 대략 45/40/15', () => {
    const s = createDefaultSave();
    const rng = seededRng('dist');
    const count = { common: 0, rare: 0, epic: 0, legendary: 0 };
    const N = 6000;
    for (let i = 0; i < N; i++) {
      const g = rollCapsule(s, rng);
      expect(s.cards[g.weapon].unlocked).toBe(true);
      count[WEAPONS[g.weapon].rarity]++;
    }
    expect(count.common / N).toBeGreaterThan(0.41);
    expect(count.common / N).toBeLessThan(0.49);
    expect(count.epic / N).toBeGreaterThan(0.12);
    expect(count.epic / N).toBeLessThan(0.18);
    expect(count.legendary).toBe(0);
  });
});

describe('freeRefreshesLeft', () => {
  it('판 시작 2회 무료, 그 뒤 0', async () => {
    const { freeRefreshesLeft } = await import('../src/core/economy');
    expect(freeRefreshesLeft(0)).toBe(2);
    expect(freeRefreshesLeft(1)).toBe(1);
    expect(freeRefreshesLeft(2)).toBe(0);
    expect(freeRefreshesLeft(9)).toBe(0);
  });
});
