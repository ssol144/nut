/**
 * 경제 (8장): 스킬 카드 레벨업, 카드 새로고침·부활 가격, 일일 상점, 보급 캡슐.
 * 순수 함수. 돈이 모자라거나 할 수 없으면 null을 돌려준다.
 */
import { CAPSULE, REFRESH, REVIVE, SHOP, SKILL_CARD } from '../config/balance';
import { WEAPONS, type Rarity, type WeaponId } from '../config/weapons';
import type { ShardGain } from './progression';
import { unlockedWeapons, type SaveData } from './save';
import { seededRng } from './time';

// ── 스킬 카드 ──

export function cardLevelUpCost(level: number): { shards: number; coins: number } {
  return { shards: SKILL_CARD.shardsPerLevel * level, coins: SKILL_CARD.coinsPerLevel * level };
}

/** 카드 레벨에 따른 무기 피해 배율 (레벨 1 = 1배) */
/** 레벨당 피해 ×(1 + 8%) 복리. Lv1 = 1배, Lv10 ≈ 2배, Lv20 ≈ 4.3배 */
export function cardDamageMul(level: number): number {
  return Math.pow(1 + SKILL_CARD.damagePerLevel, Math.max(0, level - 1));
}

export function canLevelUp(s: SaveData, w: WeaponId): boolean {
  const c = s.cards[w];
  if (!c?.unlocked) return false;
  const cost = cardLevelUpCost(c.level);
  return c.shards >= cost.shards && s.coins >= cost.coins;
}

export function levelUpCard(s: SaveData, w: WeaponId): SaveData | null {
  if (!canLevelUp(s, w)) return null;
  const c = s.cards[w];
  const cost = cardLevelUpCost(c.level);
  return {
    ...s,
    coins: s.coins - cost.coins,
    cards: { ...s.cards, [w]: { ...c, level: c.level + 1, shards: c.shards - cost.shards } },
  };
}

/** 레벨업할 수 있는 카드가 하나라도 있으면 (탭 빨간 점) */
export function anyCardUpgradable(s: SaveData): boolean {
  return unlockedWeapons(s).some((w) => canLevelUp(s, w));
}

// ── 판 안 비용 ──

/** n = 이번 판에서 이미 새로고침한 횟수 */
export function refreshPrice(n: number): number {
  const p = REFRESH.prices;
  return p[Math.min(n, p.length - 1)];
}

/** 이번 판에 남은 무료 새로고침 횟수 (n = 이미 한 횟수) */
export function freeRefreshesLeft(n: number): number {
  let left = 0;
  for (let i = n; i < REFRESH.prices.length && REFRESH.prices[i] === 0; i++) left++;
  return left;
}

export function spendNuts(s: SaveData, amount: number): SaveData | null {
  if (amount < 0 || s.goldNuts < amount) return null;
  return { ...s, goldNuts: s.goldNuts - amount };
}

export function canRevive(s: SaveData, revivesUsed: number): boolean {
  return revivesUsed < REVIVE.perRun && s.goldNuts >= REVIVE.price;
}

// ── 하루 데이터 ──

/** 날짜가 바뀌었으면 일일 데이터(상점 구매, 퀘스트)를 초기화 */
export function ensureDay(s: SaveData, day: string): SaveData {
  if (s.daily.dayKey === day) return s;
  return { ...s, daily: { dayKey: day, quests: {}, allClaimed: false, shopBought: [] } };
}

// ── 일일 상점 ──

export interface ShopItem {
  weapon: WeaponId;
  shards: number;
  price: number;
}

/** 그날의 상품 3개 (해금된 무기 중, 날짜로 고정) */
export function dailyShopItems(s: SaveData, day: string): ShopItem[] {
  const pool = [...unlockedWeapons(s)];
  const rng = seededRng(`shop:${day}`);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, SHOP.items).map((w) => ({
    weapon: w,
    shards: SHOP.shardsPerItem,
    price: SHOP.prices[WEAPONS[w].rarity],
  }));
}

export function buyShopItem(s: SaveData, day: string, w: WeaponId): SaveData | null {
  const d = ensureDay(s, day);
  const item = dailyShopItems(d, day).find((x) => x.weapon === w);
  if (!item || d.daily.shopBought.includes(w) || d.coins < item.price) return null;
  const c = d.cards[w];
  return {
    ...d,
    coins: d.coins - item.price,
    cards: { ...d.cards, [w]: { ...c, shards: c.shards + item.shards } },
    daily: { ...d.daily, shopBought: [...d.daily.shopBought, w] },
  };
}

// ── 보급 캡슐 ──

const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

/** 등급을 먼저 뽑고(해금된 무기가 있는 등급만), 그 등급 안에서 무기를 고른다 */
export function rollCapsule(s: SaveData, rng: () => number, minRarity: Rarity = 'common'): ShardGain {
  const unlocked = unlockedWeapons(s);
  const minIdx = RARITY_ORDER.indexOf(minRarity);
  const byRarity = RARITY_ORDER.map((r) => unlocked.filter((w) => WEAPONS[w].rarity === r));
  let total = 0;
  const weights = RARITY_ORDER.map((r, i) => {
    const w = i >= minIdx && byRarity[i].length > 0 ? CAPSULE.rarityWeights[r] : 0;
    total += w;
    return w;
  });
  let pool: WeaponId[];
  if (total <= 0) {
    // 조건에 맞는 등급이 없으면 해금된 무기 전체에서
    pool = unlocked.length ? unlocked : ['laser'];
  } else {
    let x = rng() * total;
    let idx = weights.length - 1;
    for (let i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x < 0 && weights[i] > 0) {
        idx = i;
        break;
      }
    }
    pool = byRarity[idx];
  }
  const weapon = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  return { weapon, amount: CAPSULE.shardsPerDraw };
}

/** 1회 또는 10회 뽑기. 10회는 영웅 이상 최소 1개 보장 */
export function openCapsules(
  s: SaveData,
  count: 1 | 10,
  rng: () => number = Math.random,
): { save: SaveData; results: ShardGain[] } | null {
  const price = count === 1 ? CAPSULE.singlePrice : CAPSULE.tenPrice;
  const paid = spendNuts(s, price);
  if (!paid) return null;
  const results: ShardGain[] = [];
  for (let i = 0; i < count; i++) results.push(rollCapsule(paid, rng));
  if (count === 10) {
    const epicIdx = RARITY_ORDER.indexOf('epic');
    const hasEpic = results.some((g) => RARITY_ORDER.indexOf(WEAPONS[g.weapon].rarity) >= epicIdx);
    if (!hasEpic) results[results.length - 1] = rollCapsule(paid, rng, 'epic');
  }
  const cards = { ...paid.cards };
  for (const g of results) cards[g.weapon] = { ...cards[g.weapon], shards: cards[g.weapon].shards + g.amount };
  return { save: { ...paid, cards }, results };
}
