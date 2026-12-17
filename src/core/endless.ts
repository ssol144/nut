/**
 * 무한 모드 (5-6장): 시간이 지날수록 체력·속도가 오르는 끝없는 열차. 순수 함수.
 */
import { ENDLESS as E } from '../config/balance';
import { baseHp, stageSpeed, type SegmentSpec, type StageDef } from '../config/stages';
import type { WeaponId } from '../config/weapons';
import { applyUnlocks } from './progression';
import { addQuestProgress } from './quests';
import type { SaveData } from './save';
import { dayKey, weekKey } from './time';


/** 체력 배수 (0초 = 1) */
export function endlessHpMul(seconds: number): number {
  return Math.pow(E.hpGrowth, Math.max(0, seconds) / E.growthEverySec);
}

/** 속도 배수 (0초 = 1, 최대 maxSpeedMul) */
export function endlessSpeedMul(seconds: number): number {
  return Math.min(E.maxSpeedMul, 1 + (E.speedGrowth * Math.max(0, seconds)) / E.growthEverySec);
}

/** index번째 칸 (머리 = 0)을 seconds초에 만들 때 */
export function endlessSegment(index: number, seconds: number): SegmentSpec {
  const base = baseHp(E.startStage) * endlessHpMul(seconds);
  if (index === 0) return { type: 'head', hp: Math.round(base * E.normalHpMul * E.headHpMul) };
  const supply = index % E.supplyEvery === 0;
  return { type: supply ? 'supply' : 'normal', hp: Math.max(1, Math.round(base * E.normalHpMul)) };
}

/** firstIndex부터 count개 */
export function endlessSegments(firstIndex: number, count: number, seconds: number): SegmentSpec[] {
  const out: SegmentSpec[] = [];
  for (let i = 0; i < count; i++) out.push(endlessSegment(firstIndex + i, seconds));
  return out;
}

/** 전투 화면용 정의: 배치·모양은 layoutStage, 속도는 startStage */
export function endlessStageDef(): StageDef {
  const id = E.layoutStage;
  const world = Math.ceil(id / 10);
  return {
    id,
    world,
    indexInWorld: id - (world - 1) * 10,
    isBoss: false,
    speed: stageSpeed(E.startStage),
    segments: endlessSegments(0, E.initialSegments, 0),
  };
}

export interface EndlessRunResult {
  score: number;
  destroyed: number;
}

export interface EndlessRewards {
  score: number;
  prevBest: number;
  newBest: boolean;
  /** 이번 주 최고 (이번 판 반영 후) */
  weekBest: number;
  newWeekBest: boolean;
  weekKey: string;
  /** 이번 판으로 새로 열린 무기 (블랙홀 탄, 7-2) */
  unlocked: WeaponId[];
}

/** 판 결과 반영: 최고 점수, 이번 주 최고, 통계, 일일 퀘스트 */
export function applyEndlessResult(
  save: SaveData,
  r: EndlessRunResult,
  now: number,
): { save: SaveData; rewards: EndlessRewards } {
  const score = Math.max(0, Math.floor(r.score));
  const wk = weekKey(now);
  const prevWeek = save.endless.weekKey === wk ? save.endless.weekBest : 0;
  const rewards: EndlessRewards = {
    score,
    prevBest: save.endless.bestScore,
    newBest: score > save.endless.bestScore,
    weekBest: Math.max(prevWeek, score),
    newWeekBest: score > prevWeek,
    weekKey: wk,
    unlocked: [],
  };
  let s: SaveData = {
    ...save,
    endless: { bestScore: Math.max(save.endless.bestScore, score), weekKey: wk, weekBest: rewards.weekBest },
    stats: {
      ...save.stats,
      runs: save.stats.runs + 1,
      segmentsDestroyed: save.stats.segmentsDestroyed + r.destroyed,
    },
    updatedAt: now,
  };
  s = addQuestProgress(s, dayKey(now), { destroy500: r.destroyed, bossOrEndless1: 1 });
  const u = applyUnlocks(s);
  rewards.unlocked = u.unlocked;
  return { save: u.save, rewards };
}

/** 50스테이지를 깨면 열린다 */
export function isEndlessUnlocked(s: SaveData): boolean {
  return s.clearedStage >= E.startStage;
}
