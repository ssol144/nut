/**
 * 공동 레이드 (13장). 순수 함수.
 *   - 매주 월요일 05:00 (weekKey가 바뀔 때) 그룹 전용 보스 1마리. 월드 보스 5종을 주마다 순환
 *   - 레이드 레벨 = 그룹원 도전 스테이지 평균 → 호위칸 체력·속도·보스 체력의 기준
 *   - 그룹원 각자 하루 3회, 한 판 90초. 보스에게 넣은 피해가 그룹 합계에 더해진다
 *   - 처치하면 전원 보상 + 기여도 1~3위 추가. 주가 끝날 때까지 못 잡으면 깎은 비율만큼
 */
import { RAID, STAGE_FORMULA } from '../config/balance';
import { baseHp, stageSpeed, type SegmentSpec, type StageDef } from '../config/stages';
import type { PathVariant } from './layouts';
import { addQuestProgress } from './quests';
import type { SaveData } from './save';
import { dayKey } from './time';

const WORLDS = STAGE_FORMULA.worlds;
const PER_WORLD = STAGE_FORMULA.stagesPerWorld;

/** groups/{gid}/raids/{week} */
export interface RaidDoc {
  week: string;
  /** 보스 모양 (월드 1~5) */
  bossWorld: number;
  /** 레이드 레벨 (스테이지 번호 기준 1~50) */
  level: number;
  /** 만들 때 그룹 인원 */
  members: number;
  maxHp: number;
  damageTotal: number;
}

/** groups/{gid}/raids/{week}/hits/{uid} */
export interface RaidHit {
  uid: string;
  nickname: string;
  /** 이번 주 누적 피해 */
  damage: number;
  /** 도전 횟수를 센 날 */
  dayKey: string;
  triesToday: number;
  updatedAt: number;
}

/** "2026-W51" → 주마다 월드 1~5 순환 */
export function raidBossWorld(week: string): number {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!m) return 1;
  const n = Number(m[1]) * 53 + Number(m[2]);
  return (n % WORLDS) + 1;
}

/** 그룹원 클리어 스테이지 목록 → 레이드 레벨 (도전 스테이지 평균, 반올림) */
export function raidLevel(clearedStages: number[]): number {
  if (clearedStages.length === 0) return RAID.minLevel;
  const avg = clearedStages.reduce((a, s) => a + Math.min(s + 1, RAID.maxLevel), 0) / clearedStages.length;
  return Math.min(RAID.maxLevel, Math.max(RAID.minLevel, Math.round(avg)));
}

/** 그 레벨에서 한 사람이 한 판(90초)에 보스에게 넣을 것으로 보는 피해 */
export function expectedRunDamage(level: number): number {
  const world = Math.min(WORLDS, Math.max(1, Math.ceil(level / PER_WORLD)));
  return baseHp(level) * RAID.expectedDamageMulByWorld[world - 1];
}

/** 보스 체력 = 예상 1판 데미지 × 인원 × 하루 도전 × 4일 */
export function raidMaxHp(level: number, members: number): number {
  return Math.round(expectedRunDamage(level) * Math.max(1, members) * RAID.triesPerDay * RAID.daysToKill);
}

export function newRaid(week: string, clearedStages: number[], members: number): RaidDoc {
  const level = raidLevel(clearedStages);
  return { week, bossWorld: raidBossWorld(week), level, members, maxHp: raidMaxHp(level, members), damageTotal: 0 };
}

/** 깎은 비율 0~1 */
export function raidRatio(r: Pick<RaidDoc, 'maxHp' | 'damageTotal'>): number {
  return r.maxHp > 0 ? Math.min(1, Math.max(0, r.damageTotal / r.maxHp)) : 0;
}

export function isRaidKilled(r: Pick<RaidDoc, 'maxHp' | 'damageTotal'>): boolean {
  return r.maxHp > 0 && r.damageTotal >= r.maxHp;
}

export function raidRemainingHp(r: Pick<RaidDoc, 'maxHp' | 'damageTotal'>): number {
  return Math.max(0, r.maxHp - r.damageTotal);
}

/** 오늘 남은 도전 횟수 */
export function triesLeft(hit: Pick<RaidHit, 'dayKey' | 'triesToday'> | null, today: string): number {
  if (!hit || hit.dayKey !== today) return RAID.triesPerDay;
  return Math.max(0, RAID.triesPerDay - hit.triesToday);
}

/** 도전 1회를 쓴 뒤의 값. 남은 횟수가 없으면 null */
export function useTry(
  hit: Pick<RaidHit, 'dayKey' | 'triesToday'> | null,
  today: string,
): { dayKey: string; triesToday: number } | null {
  if (triesLeft(hit, today) <= 0) return null;
  const used = hit && hit.dayKey === today ? hit.triesToday : 0;
  return { dayKey: today, triesToday: used + 1 };
}

/** 기여도 순: 피해 → 먼저 넣은 사람. 피해 0은 뺀다 */
export function sortHits<H extends Pick<RaidHit, 'damage' | 'updatedAt'>>(list: H[]): H[] {
  return [...list].filter((h) => h.damage > 0).sort((a, b) => b.damage - a.damage || a.updatedAt - b.updatedAt);
}

/** 보상을 받을 수 있는 때: 보스를 잡았거나 그 주가 끝났을 때 */
export function isRaidRewardReady(r: RaidDoc, currentWeek: string): boolean {
  return isRaidKilled(r) || r.week < currentWeek;
}

/**
 * 내 보상 (황금 너트). 한 번이라도 피해를 넣은 사람만.
 * (처치 보상 + 순위 보너스) × 깎은 비율 (처치면 1)
 */
export function raidRewardNuts(r: RaidDoc, hits: RaidHit[], uid: string): number {
  const sorted = sortHits(hits);
  const i = sorted.findIndex((h) => h.uid === uid);
  if (i < 0) return 0;
  const bonus = RAID.rankBonusNuts[i] ?? 0;
  return Math.round((RAID.killNuts + bonus) * raidRatio(r));
}

/** 판 시작 t초 뒤 호위칸 체력 배수 (판 안 성장보다 빨리 약해지지 않게) */
export function raidEscortGrowth(t: number): number {
  return Math.pow(RAID.escortGrowMul, Math.max(0, t) / RAID.escortGrowEvery);
}

/** index번째 칸 (0 = 보스). 보스 체력은 그룹 보스의 남은 체력. t = 판 시작 뒤 초 (호위칸 체력 증가) */
export function raidSegment(index: number, level: number, bossHp: number, t = 0): SegmentSpec {
  if (index === 0) return { type: 'boss', hp: Math.max(1, Math.round(bossHp)) };
  const hp = Math.max(1, Math.round(baseHp(level) * RAID.escortHpMul * raidEscortGrowth(t)));
  return { type: index % RAID.supplyEvery === 0 ? 'supply' : 'normal', hp };
}

export function raidSegments(firstIndex: number, count: number, level: number, bossHp: number, t = 0): SegmentSpec[] {
  const out: SegmentSpec[] = [];
  for (let i = 0; i < count; i++) out.push(raidSegment(firstIndex + i, level, bossHp, t));
  return out;
}

export function raidEscortHp(level: number, t = 0): number {
  return raidSegment(1, level, 1, t).hp;
}

/**
 * 레이드 경로: 보스가 위에서 내려오는 가로 지그재그 고정, 주마다 시작 쪽만 바뀜.
 * 8-3 사용자 요청 "레이드 화면이 이상하다": 스테이지 경로(아래서 올라오기 등)를 쓰면 보스가 로봇 바로 위를
 * 지나 금방 화면 위로 사라져서, 같은 레벨에서도 주에 따라 넣는 피해가 10배까지 차이 남
 */
export function raidPathVariant(bossWorld: number): PathVariant {
  return RAID.pathVariants[(bossWorld - 1) % RAID.pathVariants.length];
}

/** 하단형 스테이지만 (중앙형은 5·10번째) */
const BOTTOM_SLOTS = [1, 2, 3, 4, 6, 7, 8, 9];

/**
 * 전투 화면용 정의. 배치·로봇 수·호위칸 모양은 레이드 레벨이 속한 월드의 하단형 스테이지
 * (주마다 경로 종류가 바뀌게 보스 월드로 고름). 보스 그림·배경은 bossWorld로 따로 정한다.
 */
export function raidStageDef(r: Pick<RaidDoc, 'bossWorld' | 'level'>, bossHp: number): StageDef {
  const world = Math.ceil(r.level / PER_WORLD);
  const indexInWorld = BOTTOM_SLOTS[(r.bossWorld - 1) % BOTTOM_SLOTS.length];
  return {
    id: (world - 1) * PER_WORLD + indexInWorld,
    world,
    indexInWorld,
    isBoss: true,
    speed: stageSpeed(r.level) * RAID.speedMul,
    segments: raidSegments(0, RAID.initialSegments, r.level, bossHp),
  };
}

/** 판 결과를 내 저장에 반영: 통계, 일일 퀘스트 (보스 또는 무한 모드 1회) */
export function applyRaidRunLocal(save: SaveData, destroyed: number, now: number): SaveData {
  const s: SaveData = {
    ...save,
    stats: {
      ...save.stats,
      runs: save.stats.runs + 1,
      segmentsDestroyed: save.stats.segmentsDestroyed + destroyed,
    },
    updatedAt: now,
  };
  return addQuestProgress(s, dayKey(now), { destroy500: destroyed, bossOrEndless1: 1 });
}

/** 레이드 보상 받기 (한 주에 한 번) */
export function applyRaidReward(save: SaveData, week: string, nuts: number): SaveData {
  if (save.raidRewardsClaimed.includes(week)) return save;
  return {
    ...save,
    goldNuts: save.goldNuts + nuts,
    raidRewardsClaimed: [...save.raidRewardsClaimed, week].slice(-20),
  };
}
