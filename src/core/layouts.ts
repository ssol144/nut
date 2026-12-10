/**
 * 스테이지 배치: 경로, 로봇 위치, 방어선 모양, 조준 방식 (5-7장).
 * 테마·Phaser와 무관한 순수 계산.
 */
import { CENTER, COLUMN_PATH, LAYOUT, PATH, PLAYER, SCREEN } from '../config/balance';
import type { StageDef } from '../config/stages';
import {
  buildColumnPath,
  buildSpiralPath,
  buildZigzagPath,
  mirrorX,
  mirrorY,
  type ChainPath,
} from './chainPath';

export type LayoutKind = 'bottom' | 'center';

/** 하단형 4종, 중앙형 4종 */
export type PathVariant =
  | 'rowsLeft'
  | 'rowsRight'
  | 'columnsLeft'
  | 'columnsRight'
  | 'spiralTopCw'
  | 'spiralTopCcw'
  | 'spiralBottomCw'
  | 'spiralBottomCcw';

export const BOTTOM_VARIANTS: PathVariant[] = ['rowsLeft', 'rowsRight', 'columnsLeft', 'columnsRight'];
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
}

export function layoutKindFor(indexInWorld: number): LayoutKind {
  return (LAYOUT.centerIndices as readonly number[]).includes(indexInWorld) ? 'center' : 'bottom';
}

/** 스테이지마다 다가오는 방향이 바뀌도록 정해진 순서로 돌림 */
export function variantFor(stage: number, world: number, kind: LayoutKind): PathVariant {
  if (kind === 'bottom') return BOTTOM_VARIANTS[(stage - 1) % BOTTOM_VARIANTS.length];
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

export function buildLayout(stage: StageDef): Layout {
  const kind = layoutKindFor(stage.indexInWorld);
  const variant = variantFor(stage.id, stage.world, kind);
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
  };
}
