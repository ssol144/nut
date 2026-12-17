/**
 * 스테이지 배치: 경로, 로봇 위치, 방어선 모양, 조준 방식 (5-7장).
 * 테마·Phaser와 무관한 순수 계산.
 */
import {
  CENTER,
  CLIMB_PATH,
  COLUMN_PATH,
  DIVE_PATH,
  LAYOUT,
  PATH,
  PLAYER,
  SCREEN,
  SIDE_PATH,
  STAGE_FORMULA,
  TWIN,
} from '../config/balance';
import type { StageDef } from '../config/stages';
import {
  ChainPath,
  appendRounded,
  buildColumnPath,
  dedupe,
  rowPoints,
  buildSpiralPath,
  buildZigzagPath,
  mirrorX,
  mirrorY,
  type Vec,
} from './chainPath';
import { buildTwinPaths, isTwinStage } from './twin';

export type LayoutKind = 'bottom' | 'center';

/** 하단형 10종 (5가지 모양 × 좌우), 중앙형 4종 */
export type PathVariant =
  | 'rowsLeft'
  | 'rowsRight'
  | 'columnsLeft'
  | 'columnsRight'
  | 'sideLeft'
  | 'sideRight'
  | 'climbLeft'
  | 'climbRight'
  | 'diveLeft'
  | 'diveRight'
  | 'spiralTopCw'
  | 'spiralTopCcw'
  | 'spiralBottomCw'
  | 'spiralBottomCcw';

/**
 * 하단형 순서 (8-1, 사용자 결정: 무작위가 아니라 스테이지마다 정해진 경로).
 * 바로 앞 판과 모양도 등장 쪽(왼쪽/오른쪽)도 겹치지 않게 섞었다.
 */
export const BOTTOM_VARIANTS: PathVariant[] = [
  'rowsLeft',
  'sideRight',
  'diveLeft',
  'columnsRight',
  'climbLeft',
  'rowsRight',
  'sideLeft',
  'diveRight',
  'columnsLeft',
  'climbRight',
];
export const CENTER_VARIANTS: PathVariant[] = ['spiralTopCw', 'spiralTopCcw', 'spiralBottomCw', 'spiralBottomCcw'];

export type Defense = { kind: 'line'; y: number } | { kind: 'circle'; x: number; y: number; r: number };

/** 로봇 배치. mirror = 1번 로봇과 좌우 반대로 움직임, fixed = 고정 */
export interface RobotSlot {
  x: number;
  y: number;
  mode: 'drag' | 'mirror' | 'fixed';
  /** 피해 배율 (1번 로봇 1) */
  damageScale: number;
}

export interface Layout {
  kind: LayoutKind;
  variant: PathVariant;
  path: ChainPath;
  defense: Defense;
  /** 하단형: 위로만 발사, 중앙형: 자동 조준 */
  aim: 'up' | 'auto';
  robots: RobotSlot[];
  /**
   * 8-2 열차 두 대 (해당 판만). paths = 왼쪽·오른쪽 열차 경로,
   * speedMuls = 열차마다 곱하는 속도 배수: 방어선까지 걸리는 시간이 한 대일 때 ÷ 속도 추가 배수(TWIN)가 되게
   * (경로 길이가 달라도 두 열차가 같은 때에 닿음)
   */
  twin?: { paths: [ChainPath, ChainPath]; speedMuls: [number, number] };
}

export function layoutKindFor(indexInWorld: number): LayoutKind {
  return (LAYOUT.centerIndices as readonly number[]).includes(indexInWorld) ? 'center' : 'bottom';
}

/** 스테이지마다 다가오는 방향이 바뀌도록 정해진 순서로 돌림 */
export function variantFor(stage: number, world: number, kind: LayoutKind): PathVariant {
  if (kind === 'bottom') {
    // 월드 안 하단형 판 순번 (중앙형 판은 건너뜀) → 월드를 넘어 이어지는 순서로 돌림
    const index = stage - (world - 1) * STAGE_FORMULA.stagesPerWorld;
    const centers = LAYOUT.centerIndices as readonly number[];
    let j = 0;
    for (let i = 1; i < index; i++) if (!centers.includes(i)) j++;
    const perWorld = STAGE_FORMULA.stagesPerWorld - centers.length;
    return BOTTOM_VARIANTS[((world - 1) * perWorld + j) % BOTTOM_VARIANTS.length];
  }
  // 중앙형은 월드당 2번(5, 10번째): 월드와 순서로 돌림
  const idx = ((world - 1) * 2 + (stage % 10 === 0 ? 1 : 0)) % CENTER_VARIANTS.length;
  return CENTER_VARIANTS[idx];
}

export function robotCountFor(world: number): number {
  return LAYOUT.robotsByWorld[world - 1] ?? 1;
}

export function buildPath(variant: PathVariant): ChainPath {
  const midX = SCREEN.width / 2;
  switch (variant) {
    case 'rowsLeft':
    case 'rowsRight': {
      const p = buildZigzagPath({
        left: PATH.left,
        right: PATH.right,
        topY: PATH.topY,
        bottomY: PATH.bottomY,
        rows: PATH.rows,
        arcSteps: PATH.arcSteps,
        endY: PATH.defenseY,
        entryY: PATH.entryY,
      });
      return variant === 'rowsLeft' ? p : mirrorX(p, midX);
    }
    case 'columnsLeft':
    case 'columnsRight': {
      const p = buildColumnPath({
        ...COLUMN_PATH,
        arcSteps: PATH.arcSteps,
        entryY: PATH.entryY,
        endY: PATH.defenseY,
      });
      return variant === 'columnsLeft' ? p : mirrorX(p, midX);
    }
    case 'sideLeft':
    case 'sideRight': {
      const o = SIDE_PATH;
      const ys = Array.from({ length: o.rows }, (_, i) => o.topY + ((o.bottomY - o.topY) * i) / (o.rows - 1));
      const pts: Vec[] = [{ x: o.entryX, y: o.topY }, ...rowPoints(ys, o.left, o.right, true, PATH.arcSteps)];
      const last = pts[pts.length - 1];
      pts.push({ x: last.x, y: PATH.defenseY });
      const p = new ChainPath(dedupe(pts));
      return variant === 'sideLeft' ? p : mirrorX(p, midX);
    }
    case 'climbLeft':
    case 'climbRight': {
      const o = CLIMB_PATH;
      const ys = Array.from({ length: o.rows }, (_, i) => o.bottomY - ((o.bottomY - o.topY) * i) / (o.rows - 1));
      let pts: Vec[] = [{ x: o.entryX, y: o.bottomY }, ...rowPoints(ys, o.left, o.right, true, PATH.arcSteps)];
      pts = appendRounded(pts, [{ x: o.dropX, y: o.topY }, { x: o.dropX, y: PATH.defenseY }], o.cornerRadius);
      const p = new ChainPath(dedupe(pts));
      return variant === 'climbLeft' ? p : mirrorX(p, midX);
    }
    case 'diveLeft':
    case 'diveRight': {
      const o = DIVE_PATH;
      // 왼쪽 위에서 바닥 근처까지 쭉 내려와 반원으로 돌아 다시 올라감
      const r = (o.climbX - o.diveX) / 2;
      let pts: Vec[] = [
        { x: o.diveX, y: PATH.entryY },
        { x: o.diveX, y: o.bottomY },
      ];
      for (let k = 1; k < PATH.arcSteps; k++) {
        const t = Math.PI - (Math.PI * k) / PATH.arcSteps;
        pts.push({ x: o.diveX + r + r * Math.cos(t), y: o.bottomY + r * Math.sin(t) });
      }
      pts.push({ x: o.climbX, y: o.bottomY });
      // 위 끝에서 오른쪽으로 꺾어 넓은 칸을 지그재그로
      const ys = Array.from({ length: o.rows }, (_, i) => o.topY + ((o.rowsBottomY - o.topY) * i) / (o.rows - 1));
      const rows = rowPoints(ys, o.rowsLeft, o.rowsRight, true, PATH.arcSteps, o.climbX);
      pts = appendRounded(pts, [rows[0], rows[1]], o.cornerRadius);
      pts.push(...rows.slice(2));
      const last = pts[pts.length - 1];
      pts.push({ x: last.x, y: PATH.defenseY });
      const p = new ChainPath(dedupe(pts));
      return variant === 'diveLeft' ? p : mirrorX(p, midX);
    }
    default: {
      let p = buildSpiralPath({
        cx: CENTER.x,
        cy: CENTER.y,
        halfW: CENTER.halfW,
        halfH: CENTER.halfH,
        gap: CENTER.gap,
        cornerRadius: CENTER.cornerRadius,
        defenseRadius: CENTER.defenseRadius,
        entryY: CENTER.entryY,
      });
      if (variant === 'spiralTopCcw' || variant === 'spiralBottomCcw') p = mirrorX(p, CENTER.x);
      if (variant === 'spiralBottomCw' || variant === 'spiralBottomCcw') p = mirrorY(p, CENTER.y);
      return p;
    }
  }
}

function robotSlots(kind: LayoutKind, count: number): RobotSlot[] {
  const scale = (i: number) => (i === 0 ? 1 : (LAYOUT.extraRobotDamage[i - 1] ?? 0.4));
  if (kind === 'bottom') {
    const slots: RobotSlot[] = [{ x: SCREEN.width / 2, y: PLAYER.y, mode: 'drag', damageScale: 1 }];
    if (count >= 2) slots.push({ x: SCREEN.width / 2, y: PLAYER.y, mode: 'mirror', damageScale: scale(1) });
    if (count >= 3)
      slots.push({ x: SCREEN.width / 2, y: PLAYER.y + LAYOUT.thirdRobotOffsetY, mode: 'fixed', damageScale: scale(2) });
    return slots;
  }
  // 중앙형: 1대면 정중앙, 여러 대면 중심 둘레에 고르게
  if (count === 1) return [{ x: CENTER.x, y: CENTER.y, mode: 'fixed', damageScale: 1 }];
  return Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / count;
    return {
      x: CENTER.x + Math.cos(a) * CENTER.robotRing,
      y: CENTER.y + Math.sin(a) * CENTER.robotRing,
      mode: 'fixed' as const,
      damageScale: scale(i),
    };
  });
}

/** forceVariant: 경로 종류를 직접 정함 (레이드는 가로 지그재그 고정) */
export function buildLayout(stage: StageDef, forceVariant?: PathVariant): Layout {
  const kind = layoutKindFor(stage.indexInWorld);
  const variant = forceVariant ?? variantFor(stage.id, stage.world, kind);
  const path = buildPath(variant);
  const end = path.points[path.points.length - 1];
  return {
    kind,
    variant,
    path,
    defense:
      kind === 'bottom'
        ? { kind: 'line', y: PATH.defenseY }
        : { kind: 'circle', x: CENTER.x, y: CENTER.y, r: Math.hypot(end.x - CENTER.x, end.y - CENTER.y) },
    aim: kind === 'bottom' ? 'up' : 'auto',
    robots: robotSlots(kind, robotCountFor(stage.world)),
    twin: kind === 'bottom' && !stage.isBoss && isTwinStage(stage.world, stage.indexInWorld) ? twinOf(stage, path) : undefined,
  };
}

function twinOf(stage: StageDef, single: ChainPath): Layout['twin'] {
  const paths = buildTwinPaths(stage.world, stage.indexInWorld);
  const mul = (p: ChainPath) => (p.length / single.length) * TWIN.speedBoost;
  return { paths, speedMuls: [mul(paths[0]), mul(paths[1])] };
}
