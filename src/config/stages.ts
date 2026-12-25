/**
 * 스테이지 정의를 공식으로 만든다 (10장).
 * 계수는 balance.ts의 STAGE_FORMULA에 있다.
 */
import { layoutKindFor, variantFor } from '../core/layouts';
import { STAGE_FORMULA as F, WORLD_TUNE } from './balance';

function tuneOf(stage: number): { speedMul: number; segmentMul: number; hpMul: number } {
  const world = Math.ceil(stage / F.stagesPerWorld);
  const t = WORLD_TUNE[world];
  if (!t) return { speedMul: 1, segmentMul: 1, hpMul: 1 };
  if (t.hpExceptVariants) {
    const indexInWorld = stage - (world - 1) * F.stagesPerWorld;
    const variant = variantFor(stage, world, layoutKindFor(indexInWorld));
    if (t.hpExceptVariants.includes(variant)) return { ...t, hpMul: 1 };
  }
  return t;
}

export type SegmentType = 'normal' | 'supply' | 'head' | 'boss';

export interface SegmentSpec {
  type: SegmentType;
  hp: number;
}

export interface StageDef {
  /** 1~50 */
  id: number;
  /** 1~5 */
  world: number;
  /** 월드 안 번호 1~10 */
  indexInWorld: number;
  isBoss: boolean;
  /** 이동 속도 (px/초) */
  speed: number;
  /** 머리(또는 보스)부터 꼬리까지 순서대로. 길이 = 전체 마디 수 */
  segments: SegmentSpec[];
}

export interface StageOptions {
  /** 보급 상자 마디를 넣을지 (1단계 시제품에서는 끔) */
  withSupply?: boolean;
  /** 난이도 측정용: 체력 증가율·칸 번호별 증가 덮어쓰기 (#sim) */
  hpGrowth?: number;
  perIndexHp?: number;
  /** 난이도 측정용: 체력 전체 배수 (#sim hm=) */
  hpMul?: number;
}

export function segmentCount(stage: number): number {
  const n = Math.min(F.maxSegments, F.baseSegments + F.segmentsPerStage * (stage - 1));
  return Math.min(F.maxSegments, Math.round(n * tuneOf(stage).segmentMul));
}

export function baseHp(stage: number, growth: number = F.hpGrowth): number {
  return F.baseHp * Math.pow(growth, stage - 1);
}

export function stageSpeed(stage: number): number {
  return Math.min(F.maxSpeed, F.baseSpeed + F.speedPerStage * stage);
}

/**
 * 마디 수에는 머리(보스)가 포함된다.
 * 머리 뒤 첫 마디가 i = 1, 체력 = 기본 체력 × (1 + perIndexHp × i).
 */
export function buildStage(stage: number, opts: StageOptions = {}): StageDef {
  const world = Math.ceil(stage / F.stagesPerWorld);
  const indexInWorld = stage - (world - 1) * F.stagesPerWorld;
  const isBoss = indexInWorld === F.stagesPerWorld;
  const base = baseHp(stage, opts.hpGrowth) * tuneOf(stage).hpMul * (opts.hpMul ?? 1);
  const perIndex = opts.perIndexHp ?? F.perIndexHp;
  const total = segmentCount(stage);

  const segments: SegmentSpec[] = [];
  segments.push(
    isBoss
      ? { type: 'boss', hp: Math.round(base * F.bossHpMultiplier) }
      : { type: 'head', hp: Math.round(base * F.headHpMultiplier) },
  );
  for (let i = 1; i < total; i++) {
    const supply = opts.withSupply === true && i % F.supplyEvery === 0;
    segments.push({
      type: supply ? 'supply' : 'normal',
      hp: Math.max(1, Math.round(base * (1 + perIndex * i))),
    });
  }

  return { id: stage, world, indexInWorld, isBoss, speed: Math.min(F.maxSpeed, stageSpeed(stage) * tuneOf(stage).speedMul), segments };
}
