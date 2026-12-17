/**
 * 판 밖 성장 (9장): 판 결과 반영, 상자, 조각, 무기 해금.
 * 순수 함수. 저장 데이터를 바꾸지 않고 새 데이터를 돌려준다.
 */
import { BLACKHOLE, POWER, REWARDS, SKILL_CARD, STAGE_FORMULA } from '../config/balance';
import { ALL_WEAPONS, WEAPONS, type WeaponId } from '../config/weapons';
import { addQuestProgress } from './quests';
import { stageRecord, unlockedWeapons, type SaveData } from './save';
import { dayKey } from './time';

export interface RunResult {
  stage: number;
  isBoss: boolean;
  destroyed: number;
  total: number;
  cleared: boolean;
}

export interface ShardGain {
  weapon: WeaponId;
  amount: number;
}

export interface RunRewards {
  percent: number;
  newBest: boolean;
  prevBest: number;
  /** 클리어 기본 보상 */
  clearCoins: number;
  /** 첫 클리어 황금 너트 */
  firstClearNuts: number;
  /** 이번에 처음 연 상자 (0: 25%, 1: 50%, 2: 100%) */
  chestsOpened: number[];
  chestCoins: number;
  shards: ShardGain[];
  /** 이번 판으로 새로 해금된 무기 */
  unlocked: WeaponId[];
  /** 새로 열린 스테이지 (없으면 0) */
  newStageUnlocked: number;
  totalCoins: number;
  totalNuts: number;
}

/** 보상 없음 (무한 모드 결과 화면용) */
export function emptyRunRewards(): RunRewards {
  return {
    percent: 0,
    newBest: false,
    prevBest: 0,
    clearCoins: 0,
    firstClearNuts: 0,
    chestsOpened: [],
    chestCoins: 0,
    shards: [],
    unlocked: [],
    newStageUnlocked: 0,
    totalCoins: 0,
    totalNuts: 0,
  };
}

export function survivalPercent(destroyed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((destroyed / total) * 100)));
}

/** 해금 조건 충족 여부 (6장) */
export function meetsUnlock(s: SaveData, w: WeaponId): boolean {
  const u = WEAPONS[w].unlock;
  switch (u.kind) {
    case 'default':
      return true;
    case 'world':
      return s.clearedStage >= u.world * STAGE_FORMULA.stagesPerWorld;
    case 'stage':
      return s.clearedStage >= u.stage;
    case 'endless':
      return s.endless.bestScore > 0 && s.endless.bestScore >= BLACKHOLE.unlockScore;
  }
}

/** 카드 레벨의 피해 배수 → 전투력 */
function powerOfLevel(level: number): number {
  return Math.pow(1 + SKILL_CARD.damagePerLevel, level - 1);
}

/** 내 전투력: 열린 카드 중 높은 몇 장의 피해 배수 평균 × base */
export function myPower(s: SaveData): number {
  const levels = ALL_WEAPONS.filter((w) => s.cards[w]?.unlocked)
    .map((w) => s.cards[w].level)
    .sort((a, b) => b - a)
    .slice(0, POWER.topCards);
  if (!levels.length) return POWER.base;
  const avg = levels.reduce((a, l) => a + powerOfLevel(l), 0) / levels.length;
  return Math.round(avg * POWER.base);
}

/** 권장 전투력: 10-1 난이도 기준 카드 레벨의 피해 배수 × base */
export function recommendedPower(stage: number): number {
  return Math.round(powerOfLevel(1 + POWER.levelPerStage * (stage - 1)) * POWER.base);
}

/** 권장 대비 내 전투력 등급 */
export function powerGrade(mine: number, recommended: number): 'good' | 'warn' | 'low' {
  const r = mine / recommended;
  return r >= POWER.good ? 'good' : r >= POWER.warn ? 'warn' : 'low';
}

/** 새로 열리는 무기의 시작 레벨: 이미 열린 카드 중 높은 몇 장 평균 − 간격 (최소 1) */
export function unlockStartLevel(s: SaveData): number {
  const levels = ALL_WEAPONS.filter((w) => s.cards[w]?.unlocked)
    .map((w) => s.cards[w].level)
    .sort((a, b) => b - a)
    .slice(0, SKILL_CARD.unlockTopCards);
  if (!levels.length) return 1;
  const avg = levels.reduce((a, b) => a + b, 0) / levels.length;
  return Math.max(1, Math.round(avg) - SKILL_CARD.unlockLevelGap);
}

/** 조건을 채웠는데 아직 안 열린 무기를 연다. 시작 레벨은 unlockStartLevel (이미 더 높으면 그대로) */
export function applyUnlocks(s: SaveData): { save: SaveData; unlocked: WeaponId[] } {
  const unlocked: WeaponId[] = [];
  const start = unlockStartLevel(s); // 이번에 함께 열리는 무기는 평균에 넣지 않음
  const cards = { ...s.cards };
  for (const w of ALL_WEAPONS) {
    if (!cards[w]?.unlocked && meetsUnlock(s, w)) {
      const prev = cards[w] ?? { level: 1, shards: 0 };
      cards[w] = { ...prev, level: Math.max(prev.level, start), unlocked: true };
      unlocked.push(w);
    }
  }
  return { save: unlocked.length ? { ...s, cards } : s, unlocked };
}

/** 해금된 무기 중 하나를 골라 조각 n개 */
export function rollShards(s: SaveData, amount: number, rng: () => number): ShardGain {
  const pool = unlockedWeapons(s);
  const weapon = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))] ?? 'laser';
  return { weapon, amount };
}

function addShards(s: SaveData, g: ShardGain): SaveData {
  const c = s.cards[g.weapon];
  return { ...s, cards: { ...s.cards, [g.weapon]: { ...c, shards: c.shards + g.amount } } };
}

/** 판 결과를 저장 데이터에 반영하고 받은 보상을 돌려준다 */
export function applyRunResult(
  save: SaveData,
  r: RunResult,
  rng: () => number = Math.random,
  now = Date.now(),
): { save: SaveData; rewards: RunRewards } {
  const percent = r.cleared ? 100 : survivalPercent(r.destroyed, r.total);
  const key = String(r.stage);
  const prev = stageRecord(save, r.stage);
  const rec = { ...prev, chests: [...prev.chests] as [boolean, boolean, boolean] };
  const rewards: RunRewards = {
    percent,
    newBest: percent > prev.bestPercent,
    prevBest: prev.bestPercent,
    clearCoins: 0,
    firstClearNuts: 0,
    chestsOpened: [],
    chestCoins: 0,
    shards: [],
    unlocked: [],
    newStageUnlocked: 0,
    totalCoins: 0,
    totalNuts: 0,
  };
  rec.bestPercent = Math.max(prev.bestPercent, percent);

  let s: SaveData = {
    ...save,
    stats: {
      ...save.stats,
      runs: save.stats.runs + 1,
      clears: save.stats.clears + (r.cleared ? 1 : 0),
      segmentsDestroyed: save.stats.segmentsDestroyed + r.destroyed,
      perfectClears: save.stats.perfectClears + (r.cleared ? 1 : 0),
    },
  };

  if (r.cleared) {
    rewards.clearCoins = REWARDS.clearCoinsPerStage * r.stage;
    if (!prev.firstClearClaimed) {
      rewards.firstClearNuts = r.isBoss ? REWARDS.firstClearBossNuts : REWARDS.firstClearNuts;
      rec.firstClearClaimed = true;
    }
    if (r.stage > s.clearedStage) {
      s = { ...s, clearedStage: r.stage };
      const maxStage = STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;
      if (r.stage < maxStage) rewards.newStageUnlocked = r.stage + 1;
    }
  }

  // 상자: 최고 기록이 기준을 처음 넘으면
  REWARDS.chestThresholds.forEach((th, i) => {
    if (rec.chests[i] || rec.bestPercent < th) return;
    rec.chests[i] = true;
    rewards.chestsOpened.push(i);
  });
  s = { ...s, stageRecords: { ...s.stageRecords, [key]: rec } };

  // 무기 해금을 먼저 반영해야 새 무기 조각도 나올 수 있다
  const u = applyUnlocks(s);
  s = u.save;
  rewards.unlocked = u.unlocked;

  for (const i of rewards.chestsOpened) {
    if (i === 0) rewards.chestCoins += REWARDS.chest25CoinsPerStage * r.stage;
    if (i === 1) rewards.shards.push(rollShards(s, REWARDS.chest50Shards, rng));
    if (i === 2) {
      rewards.shards.push(rollShards(s, REWARDS.chest100Shards, rng));
      rewards.chestCoins += REWARDS.chest100CoinsPerStage * r.stage;
    }
  }
  for (const g of rewards.shards) s = addShards(s, g);

  rewards.totalCoins = rewards.clearCoins + rewards.chestCoins;
  rewards.totalNuts = rewards.firstClearNuts;
  s = { ...s, coins: s.coins + rewards.totalCoins, goldNuts: s.goldNuts + rewards.totalNuts, updatedAt: now };
  // 일일 퀘스트 진행 (클리어, 칸 파괴, 보스 도전)
  s = addQuestProgress(s, dayKey(now), {
    clear3: r.cleared ? 1 : 0,
    destroy500: r.destroyed,
    bossOrEndless1: r.isBoss ? 1 : 0,
  });
  return { save: s, rewards };
}
