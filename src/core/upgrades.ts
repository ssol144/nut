/**
 * 판 안 성장: 경험치, 3장 선택, 강화 적용, 무기 수치 계산 (5-4장, 7장).
 * 테마·Phaser와 무관한 순수 로직.
 */
import {
  CARD_CHOICES,
  CHAIN_LIGHTNING,
  DRONE,
  FROST,
  LASER,
  MAX_WEAPONS,
  MISSILE,
  PULSE,
  RAILGUN,
  ROLLER,
  UPGRADES,
  XP,
} from '../config/balance';
import { WEAPONS, type Rarity, type WeaponId } from '../config/weapons';

export type UpgradeId = keyof typeof UPGRADES;
export type NewWeaponCard = `new:${WeaponId}`;
export type CardId = UpgradeId | NewWeaponCard;

export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

/** 강화가 속한 무기. 공통 강화는 null */
export function upgradeWeapon(id: UpgradeId): WeaponId | null {
  const head = id.split('.')[0];
  return head === 'common' ? null : (head as WeaponId);
}

export interface RunBuild {
  /** 장착한 무기 (얻은 순서) */
  weapons: WeaponId[];
  levels: Partial<Record<UpgradeId, number>>;
}

export function newBuild(): RunBuild {
  return { weapons: ['laser'], levels: {} };
}

export function levelOf(build: RunBuild, id: UpgradeId): number {
  return build.levels[id] ?? 0;
}

export function isNewWeaponCard(card: CardId): card is NewWeaponCard {
  return card.startsWith('new:');
}

export function cardWeapon(card: CardId): WeaponId | null {
  return isNewWeaponCard(card) ? (card.slice(4) as WeaponId) : upgradeWeapon(card);
}

export function cardRarity(card: CardId): Rarity {
  const w = cardWeapon(card);
  return w ? WEAPONS[w].rarity : 'common';
}

/** 지금 뽑을 수 있는 카드 전체 */
export function cardPool(build: RunBuild, available: readonly WeaponId[]): CardId[] {
  const pool: CardId[] = [];
  if (build.weapons.length < MAX_WEAPONS) {
    for (const w of available) {
      if (!build.weapons.includes(w) && !WEAPONS[w].always) pool.push(`new:${w}`);
    }
  }
  for (const id of UPGRADE_IDS) {
    const w = upgradeWeapon(id);
    if (w !== null && !build.weapons.includes(w)) continue;
    if (levelOf(build, id) >= UPGRADES[id].max) continue;
    pool.push(id);
  }
  return pool;
}

/**
 * 서로 다른 카드 최대 n장 (풀이 모자라면 있는 만큼).
 * weight를 주면 가중치만큼 더 잘 뽑힌다 (기본 1).
 */
export function drawCards(
  build: RunBuild,
  available: readonly WeaponId[],
  rng: () => number = Math.random,
  n: number = CARD_CHOICES,
  weight: (card: CardId) => number = () => 1,
): CardId[] {
  const pool = cardPool(build, available);
  const out: CardId[] = [];
  while (out.length < n && pool.length > 0) {
    const ws = pool.map((c) => Math.max(0, weight(c)));
    const sum = ws.reduce((a, b) => a + b, 0);
    let pick = pool.length - 1;
    if (sum > 0) {
      let r = rng() * sum;
      for (let i = 0; i < pool.length; i++) {
        r -= ws[i];
        if (r < 0) {
          pick = i;
          break;
        }
      }
    } else {
      pick = Math.floor(rng() * pool.length);
    }
    out.push(pool[pick]);
    pool.splice(pick, 1);
  }
  return out;
}

/** 카드를 적용한 새 빌드 (원본은 바꾸지 않음) */
export function applyCard(build: RunBuild, card: CardId): RunBuild {
  if (isNewWeaponCard(card)) {
    const w = cardWeapon(card)!;
    if (build.weapons.includes(w) || build.weapons.length >= MAX_WEAPONS) return build;
    return { weapons: [...build.weapons, w], levels: { ...build.levels } };
  }
  const lv = Math.min(UPGRADES[card].max, levelOf(build, card) + 1);
  return { weapons: [...build.weapons], levels: { ...build.levels, [card]: lv } };
}

export interface BuildStats {
  damageMul: number;
  /** 연사 배율: 발사 간격은 ÷, 회전 속도는 × */
  rateMul: number;
  critChance: number;
  laser: { streams: number; fireRate: number };
  drone: { count: number; angularSpeed: number };
  railgun: { pierce: number; interval: number };
  chain: { bounces: number; interval: number };
  frost: { slow: number; interval: number };
  roller: { bounces: number; interval: number };
  missile: { count: number; interval: number };
  pulse: { radius: number; interval: number };
}

export function computeStats(build: RunBuild): BuildStats {
  const lv = (id: UpgradeId) => levelOf(build, id) * UPGRADES[id].perLevel;
  const rateMul = 1 + lv('common.rate');
  return {
    damageMul: 1 + lv('common.attack'),
    rateMul,
    critChance: Math.min(1, lv('common.crit')),
    laser: { streams: 1 + lv('laser.streams'), fireRate: LASER.fireRate * rateMul },
    drone: { count: DRONE.count + lv('drone.count'), angularSpeed: DRONE.angularSpeed * rateMul },
    railgun: { pierce: RAILGUN.pierce + lv('railgun.pierce'), interval: RAILGUN.interval / rateMul },
    chain: { bounces: CHAIN_LIGHTNING.bounces + lv('chain.bounce'), interval: CHAIN_LIGHTNING.interval / rateMul },
    frost: { slow: Math.min(0.9, FROST.slow + lv('frost.slow')), interval: FROST.interval / rateMul },
    roller: { bounces: ROLLER.bounces + lv('roller.bounce'), interval: ROLLER.interval / rateMul },
    missile: { count: MISSILE.count + lv('missile.count'), interval: MISSILE.interval / rateMul },
    pulse: { radius: PULSE.radius + lv('pulse.radius'), interval: PULSE.interval / rateMul },
  };
}

/** 카드에 보여줄 변화량. 새 무기 카드는 null */
export interface CardEffect {
  from: number;
  to: number;
  /** count: 개수, percent: %, 그대로 표시 */
  unit: 'count' | 'percent';
  level: number;
  max: number;
}

export function cardEffect(build: RunBuild, card: CardId): CardEffect | null {
  if (isNewWeaponCard(card)) return null;
  const before = computeStats(build);
  const after = computeStats(applyCard(build, card));
  const level = levelOf(build, card);
  const max = UPGRADES[card].max;
  const pct = (x: number) => Math.round(x * 100);
  switch (card) {
    case 'laser.streams':
      return { from: before.laser.streams, to: after.laser.streams, unit: 'count', level, max };
    case 'drone.count':
      return { from: before.drone.count, to: after.drone.count, unit: 'count', level, max };
    case 'railgun.pierce':
      return { from: before.railgun.pierce, to: after.railgun.pierce, unit: 'count', level, max };
    case 'chain.bounce':
      return { from: before.chain.bounces, to: after.chain.bounces, unit: 'count', level, max };
    case 'frost.slow':
      return { from: pct(before.frost.slow), to: pct(after.frost.slow), unit: 'percent', level, max };
    case 'roller.bounce':
      return { from: before.roller.bounces, to: after.roller.bounces, unit: 'count', level, max };
    case 'missile.count':
      return { from: before.missile.count, to: after.missile.count, unit: 'count', level, max };
    case 'pulse.radius':
      return { from: before.pulse.radius, to: after.pulse.radius, unit: 'count', level, max };
    case 'common.attack':
      return { from: pct(before.damageMul - 1), to: pct(after.damageMul - 1), unit: 'percent', level, max };
    case 'common.rate':
      return { from: pct(before.rateMul - 1), to: pct(after.rateMul - 1), unit: 'percent', level, max };
    case 'common.crit':
      return { from: pct(before.critChance), to: pct(after.critChance), unit: 'percent', level, max };
  }
}

// ───────────────────────── 경험치 ─────────────────────────

export interface XpState {
  /** 현재 레벨 (1부터) */
  level: number;
  xp: number;
}

export function xpToNext(level: number): number {
  return XP.base + XP.perLevel * (level - 1);
}

/** 경험치를 더하고, 오른 레벨 수를 돌려준다 */
export function addXp(state: XpState, amount: number): { state: XpState; levelsGained: number } {
  let { level, xp } = state;
  xp += amount;
  let gained = 0;
  while (xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level++;
    gained++;
  }
  return { state: { level, xp }, levelsGained: gained };
}

export function xpForSegment(type: 'normal' | 'supply' | 'head' | 'boss'): number {
  return XP[type];
}
