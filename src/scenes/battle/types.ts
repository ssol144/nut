import type Phaser from 'phaser';
import type { Segment } from '../../core/chain';
import type { WeaponId } from '../../config/weapons';
import type { BuildStats } from '../../core/upgrades';

export type TintKey = 'none' | 'flash' | 'danger' | 'frost';

export interface SegView {
  seg: Segment;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  shownHp: number;
  flashUntil: number;
  radius: number;
  tint: TintKey;
}

/** 이번 프레임에 맞을 수 있는 마디 (화면 안, 원형 충돌) */
export interface Target {
  x: number;
  y: number;
  r: number;
  view: SegView;
}

/** 무기가 전투 화면에 요청하는 것들 */
export interface WeaponHost {
  readonly targets: Target[];
  readonly stats: BuildStats;
  /** 전투 시작 후 흐른 게임 시간 (초, 배속 반영) */
  readonly now: number;
  playerX(): number;
  has(weapon: WeaponId): boolean;
  /** 피해를 주고 연출까지 처리 */
  hitTarget(t: Target, baseDamage: number): void;
  /** (x, y) 반경 안 마디를 느리게 */
  slowAround(x: number, y: number, radius: number, slow: number, duration: number): void;
}
